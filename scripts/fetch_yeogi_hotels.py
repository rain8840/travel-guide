"""Verify direct Yeogi-eottae (yeogi.com) domestic accommodation pages and collect
exact date-matched KRW stay prices (strictly excluding 대실/day-use & sold-out rooms).

Robots.txt compliance:
  - Only accesses `https://www.yeogi.com/domestic-accommodations/<id>` (`Allow: /`).
  - NEVER requests `/*?keyword=` or `/_next/data/` or `/api/gateway/...`.
  - NEVER bypasses CAPTCHA/WAF; if blocked or non-200, marks `ok: false` honestly.

Also consumes ZERO SerpApi credits.
"""
import json
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CUR_PATH = ROOT / "data" / "domestic_curated_20261216.json"
SEED_PATH = ROOT / "data" / "seed_20261204.json"
OUT_PATH = ROOT / "data" / "yeogi_live.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
KST = timezone(timedelta(hours=9))

# Verified via web search (strictly direct /domestic-accommodations/<id> URLs)
CURATED_YEOGI_IDS = {
    "제주 신라호텔": 8593,
    "WE호텔 제주 (WE Hotel Jeju)": 6612,
    "히든클리프 호텔 & 네이쳐": 9888,
    "시그니엘 부산": 66020,
    "아난티 앳 부산 코브": 46240,
    "아난티 앳 부산 빌라쥬": 74836,
    "그랩 디 오션 송도": 62876,
    "씨마크 호텔 (SEAMARQ)": 45239,
    "스카이베이호텔 경포": 49688,
    "썬크루즈 호텔 & 리조트": 67769,
    "서울신라호텔": 70163,
    "포시즌스 호텔 서울": 56936,
    "시그니엘 서울": 59067,
    "파크로쉬 리조트앤웰니스": 49977,
    "하이원 그랜드호텔 컨벤션타워": 51753,
    "호텔 드몽드 (Hotel De'Monde)": 69681,
    "소아르 호텔 (Soar Hotel)": 79721,
    "담양 리조트 스파 & 호텔": 9952,
    "라한셀렉트 경주": 6900,
    "힐튼 경주": 9854,
    "라한호텔 전주": 64806,
    "전주 왕의지밀 한옥호텔": 69826,
    "소노캄 여수": 6607,
    "유탑마리나 호텔&리조트": 59268,
    "여수 해미리온 풀빌라 & 리조트": 85516,
    "롯데리조트 속초": 47406,
    "카시아 속초 (Cassia Sokcho)": 79662,
    "아난티 남해": 78899,
    "이제 남해 (IJE Namhae)": 73998,
    "인터컨티넨탈 알펜시아 평창 리조트": 6770,
    "켄싱턴호텔 평창": 6518,
    "마이다스 호텔 & 리조트": 53770,
    "가평 리버웨이브 풀빌라": 74080,
    "낙산비치호텔": 91573,
    "포타라카 낙산비치웰니스 (구 낙산비치호텔)": 91573,
    "더앤리조트 양양": 65748,
    "오색그린야드호텔": 7362,
    "스탠포드 호텔 앤 리조트 통영": 49850,
    "통영 엔초비 관광호텔": 6790,
    "무주덕유산리조트": 92562,
    "파라다이스시티": 45684,
    "경원재 바이 워커힐 (경원재 앰배서더)": 56478,
    "엘리시안 강촌 리조트": 75829,
    "레고랜드 호텔 코리아": 71485,
    "KT&G 상상마당 춘천 스테이": 6869,
    "대구 메리어트 호텔": 67159,
    "호텔 인터불고 대구": 63188,
    "온양관광호텔": 6669,
    "수안보 파크호텔": 6671,
    "라마다 바이 윈덤 수안보": 46881,
    "화천 봉오리 통나무집 펜션": 92126,
}

NEXT_RE = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9가-힣]", "", (s or "").lower())


def parse_yeogi_page(aid: int, d1: str, d2: str, pax: int = 2):
    url = f"https://www.yeogi.com/domestic-accommodations/{aid}?checkIn={d1}&checkOut={d2}&personal={pax}"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"})
    try:
        with urllib.request.urlopen(req, timeout=14) as resp:
            status = resp.status
            html = resp.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return {"ok": False, "http": e.code, "id": aid, "err": f"HTTP {e.code}"}
    except Exception as e:
        return {"ok": False, "http": 0, "id": aid, "err": str(e)[:80]}

    if status != 200:
        return {"ok": False, "http": status, "id": aid}
    m = NEXT_RE.search(html)
    if not m:
        return {"ok": False, "http": status, "id": aid, "err": "no_next_data"}
    try:
        nd = json.loads(m.group(1))
    except Exception:
        return {"ok": False, "http": status, "id": aid, "err": "bad_json"}

    ai = (nd.get("props") or {}).get("pageProps", {}).get("accommodationInfo") or {}
    meta = ai.get("meta") or {}
    name = str(meta.get("name") or "").strip()
    if not name:
        return {"ok": False, "http": status, "id": aid, "err": "empty_meta"}
    grade = str(meta.get("grade") or "").strip()
    if not grade:
        cat = meta.get("category")
        grade = {1: "모텔", 2: "호텔·리조트", 3: "펜션", 5: "게스트하우스", 6: "캠핑·글램핑"}.get(cat, "")
    rev = meta.get("review") or {}
    rate = float(rev.get("rate") or 0)
    cnt = int(rev.get("count") or 0)
    rooms = ai.get("rooms") or []

    dayuse_re = re.compile(r"숙박\s*불가|대실|데이\s*유즈|day\s*-?\s*use|당일\s*\d+\s*[-~]\s*\d+\s*시|시간\s*이용권", re.I)
    avail_rooms = []
    for rm in rooms:
        stay = rm.get("stay")
        if not isinstance(stay, dict):
            continue
        if stay.get("soldOut") or not stay.get("price"):
            continue
        raw_room = str(rm.get("name") or stay.get("name") or "").strip()
        if dayuse_re.search(raw_room):
            continue
        px = stay.get("price") or {}
        sale = int(px.get("salePrice") or px.get("strikePrice") or 0)
        disc = int(px.get("discountPrice") or 0)
        eff = disc if (disc > 0 and (sale == 0 or disc <= sale)) else sale
        tot_sale = int(px.get("totalPrice") or sale or 0)
        tot_disc = int(px.get("discountTotalPrice") or 0)
        eff_tot = tot_disc if (tot_disc > 0 and (tot_sale == 0 or tot_disc <= tot_sale)) else tot_sale
        if eff <= 0:
            continue
        lbl = stay.get("label") or {}
        badges = [str(b.get("text") or "").strip() for b in (stay.get("badges") or []) if isinstance(b, dict) and b.get("text")]
        avail_rooms.append({
            "eff": eff,
            "sale": sale or eff,
            "disc": disc if disc > 0 else eff,
            "tot": eff_tot or eff,
            "totSale": tot_sale or eff_tot or eff,
            "room": str(rm.get("name") or stay.get("name") or "").strip()[:48],
            "remain": str(lbl.get("remain") or "").strip()[:40],
            "cancel": str(lbl.get("cancel") or "").strip()[:44],
            "badge": " · ".join(badges[:2])[:44],
        })
    avail_rooms.sort(key=lambda x: (x["eff"], x["sale"]))
    cheapest = avail_rooms[0] if avail_rooms else None
    return {
        "ok": True,
        "http": 200,
        "id": aid,
        "name": name,
        "grade": grade,
        "rate": round(rate, 1) if rate else 0,
        "cnt": cnt,
        "totalRooms": len(rooms),
        "saleRooms": len(avail_rooms),
        "available": len(avail_rooms) > 0,
        "cheapest": cheapest,
    }


def main():
    now_kst = datetime.now(KST)
    today = now_kst.date()
    # Default 3-night window matching app's defaultDatesForMonth (today + 3d ~ +6d)
    d1_def = (today + timedelta(days=3)).isoformat()
    d2_def = (today + timedelta(days=6)).isoformat()
    win_def = f"{d1_def}~{d2_def}"

    # Next 3 Saturday 1-night windows (so upcoming weekends open in 0ms & never mix with weekday!)
    days_to_sat = (5 - today.weekday()) % 7
    if days_to_sat == 0:
        days_to_sat = 7
    windows = [(win_def, d1_def, d2_def)]
    weekend_wins = []
    for wk in range(3):
        ds = today + timedelta(days=days_to_sat + 7 * wk)
        de = ds + timedelta(days=1)
        wk_win = f"{ds.isoformat()}~{de.isoformat()}"
        weekend_wins.append(wk_win)
        windows.append((wk_win, ds.isoformat(), de.isoformat()))
    win_sat = weekend_wins[0]

    cur = json.loads(CUR_PATH.read_text(encoding="utf-8"))
    seed = json.loads(SEED_PATH.read_text(encoding="utf-8"))

    # Collect unique yeogi IDs to verify
    targets = {}  # aid -> expected_name
    for reg, obj in (cur.get("stay_curated") or {}).items():
        for tier in ("luxury", "unique"):
            for s in obj.get(tier) or []:
                aid = s.get("yeogi_id") or CURATED_YEOGI_IDS.get(s.get("name"))
                if aid:
                    targets[int(aid)] = (reg, s["name"], "curated")

    for bucket_name in ("stay", "tstay"):
        for reg, obj in (seed.get(bucket_name) or {}).items():
            if not isinstance(obj, dict):
                continue
            for s in obj.get("list") or []:
                u = str(s.get("url") or "")
                m = re.search(r"/domestic-accommodations/(\d+)", u)
                if m:
                    aid = int(m.group(1))
                    if aid not in targets:
                        targets[aid] = (reg, s.get("name", ""), "seed")

    print(f"Verifying {len(targets)} direct Yeogi-eottae pages for {', '.join(w[0] for w in windows)}...")
    results = {}
    blocked_cnt = 0

    def work(item):
        aid, (reg, exp_name, src) = item
        r_map = {}
        for idx, (wkey, d1, d2) in enumerate(windows):
            if idx > 0:
                time.sleep(0.25)
            rr = parse_yeogi_page(aid, d1, d2, 2)
            r_map[wkey] = rr
            if idx == 0 and not rr.get("ok"):
                break
        return aid, reg, exp_name, src, r_map

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(work, it) for it in targets.items()]
        done = 0
        for fut in as_completed(futs):
            aid, reg, exp_name, src, r_map = fut.result()
            r_def = r_map.get(win_def) or {}
            done += 1
            if not r_def.get("ok"):
                if r_def.get("http") in (403, 429, 503):
                    blocked_cnt += 1
                print(f"  [{done}/{len(targets)}] FAIL {aid} ({exp_name}): {r_def.get('err') or r_def.get('http')}")
                continue
            entry = {
                "name": r_def["name"],
                "grade": r_def["grade"],
                "rate": r_def["rate"],
                "cnt": r_def["cnt"],
                "samples": {},
            }
            for wkey, _, _ in windows:
                rr = r_map.get(wkey)
                if rr and rr.get("ok"):
                    ch = rr.get("cheapest")
                    entry["samples"][wkey] = {
                        "av": rr["available"],
                        "sr": rr["saleRooms"],
                        "tr": rr["totalRooms"],
                        "p": ch["eff"] if ch else 0,
                        "sp": ch["sale"] if ch else 0,
                        "tot": ch["tot"] if ch else 0,
                        "rm": ch["room"] if ch else "",
                        "rem": ch["remain"] if ch else "",
                        "cn": ch["cancel"] if ch else "",
                    }
            results[str(aid)] = entry
            if src == "curated":
                en, an = norm(exp_name), norm(r_def["name"])
                ok_match = any(tok in an for tok in re.split(r"[\s()&·]+", exp_name) if len(tok) >= 2)
                flag = "OK" if ok_match else "CHECK!!"
                print(f"  [{done}/{len(targets)}] {flag} {aid}: '{exp_name}' -> '{r_def['name']}' [{r_def['grade']}] av={r_def['available']} p={entry['samples'][win_def]['p']}")

    # Persist verified yeogi_id into domestic_curated_20261216.json (skip clear mismatches)
    cur_updated = 0
    for reg, obj in (cur.get("stay_curated") or {}).items():
        for tier in ("luxury", "unique"):
            for s in obj.get(tier) or []:
                aid = s.get("yeogi_id") or CURATED_YEOGI_IDS.get(s.get("name"))
                if not aid or str(aid) not in results:
                    continue
                actual_name = results[str(aid)]["name"]
                # Guard against wrong-region homonyms (e.g. 락고재 안동 vs 락고재 서울)
                if "서울" in s["name"] and "안동" in actual_name:
                    print(f"  [skip homonym] {s['name']} != {actual_name} ({aid})")
                    continue
                if s.get("yeogi_id") != int(aid):
                    s["yeogi_id"] = int(aid)
                    cur_updated += 1
                if s["name"] == "낙산비치호텔" and "포타라카" in actual_name:
                    s["name"] = "포타라카 낙산비치웰니스 (구 낙산비치호텔)"
                    cur_updated += 1

    if cur_updated:
        CUR_PATH.write_text(json.dumps(cur, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Updated {CUR_PATH.name} ({cur_updated} fields)")

    payload = {
        "meta": {
            "collected_at": now_kst.strftime("%Y-%m-%d %H:%M KST"),
            "source": "여기어때 직접 상세페이지 (robots.txt Allow · 세금포함 · 숙박전용/대실제외)",
            "default_win": win_def,
            "weekend_win": win_sat,
            "weekend_wins": weekend_wins,
            "verified_count": len(results),
            "total_targets": len(targets),
            "blocked_count": blocked_cnt,
        },
        "by_id": results,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"DONE: saved {OUT_PATH.name} ({len(results)}/{len(targets)} verified, blocked={blocked_cnt})")


if __name__ == "__main__":
    main()
