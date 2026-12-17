"""
Domestic Korea Curated & Regional Hotel Live Multi-OTA Rate Collector (Keyless, Official Free APIs)
- Hotel live OTA rates: Xotelo API (TripAdvisor-backed: Booking.com, Agoda, Trip.com, Expedia, Vio.com)
- FX rates: ExchangeRate-API Open Access (https://open.er-api.com/v6/latest/USD)
Covers all 22 domestic regions (curated luxury/unique stays + extra value stays for Jeongseon/Damyang/Muju).
"""

import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT / "data" / "domestic_curated_20261216.json"
OUT_PATH = ROOT / "data" / "domestic_hotels_live.json"

KST = timezone(timedelta(hours=9))
NOW_KST = datetime.now(KST)

# Extra value stay candidates for regions without Yeogi seed entries (정선, 담양, 무주)
EXTRA_VALUE_CANDIDATES = {
    "정선": [
        {"key": "g2018513-d2333510", "name": "하이밸리 호텔", "loc": "정선 고한읍 · 하이원 인근", "rating": 8.8, "cnt": 9},
        {"key": "g2018513-d15354626", "name": "인투라온 호텔", "loc": "정선 사북읍", "rating": 8.6, "cnt": 3},
        {"key": "g2018513-d2537535", "name": "메이힐스 리조트", "loc": "정선 고한읍 · 하이원 밸리콘도 인근", "rating": 7.6, "cnt": 45},
        {"key": "g2018513-d13358628", "name": "파크로쉬 리조트앤웰니스", "loc": "정선 북평면 · 가리왕산", "rating": 8.6, "cnt": 51},
        {"key": "g2018513-d2331542", "name": "하이원 그랜드호텔 컨벤션타워", "loc": "정선 사북읍 · 하이원리조트", "rating": 8.6, "cnt": 108},
    ],
    "담양": [
        {"key": "g2024831-d34504283", "name": "하운드 호텔 담양", "loc": "담양읍", "rating": 0, "cnt": 0},
        {"key": "g2024831-d17722601", "name": "소아르 호텔 (Soar Hotel)", "loc": "담양 담양읍 · 부티크", "rating": 9.0, "cnt": 1},
        {"key": "g2024831-d1790875", "name": "담양 리조트 스파 & 호텔", "loc": "담양 금성면 · 담양호 인근", "rating": 8.6, "cnt": 19},
        {"key": "g2024831-d34450476", "name": "호텔 드몽드 (Hotel De'Monde)", "loc": "담양 용면 · 담양호", "rating": 0, "cnt": 0},
    ],
    "무주": [
        {"key": "g2024816-d34667449", "name": "무주 소풍 펜션", "loc": "무주 설천면", "rating": 0, "cnt": 0},
        {"key": "g2024816-d1953934", "name": "무주덕유산리조트", "loc": "무주 설천면 · 스키장·곤돌라 직결", "rating": 7.4, "cnt": 42},
    ],
}

DOM_EXCLUDE_RE = re.compile(r"hostel|guesthouse|guest house|dorm|capsule|backpacker|motel|love hotel|minbak", re.I)
DOM_LUX_RE = re.compile(
    r"signiel|shilla|four seasons|park hyatt|grand hyatt|grand josun|westin josun|josun palace|"
    r"paradise|ananti|banyan tree|jw marriott|conrad|fairmont|intercontinental|lotte hotel|lotte resort|"
    r"seamarq|park roche|sol beach|kensington|sonocalm|sono feliche|haevichi|parnas|lahan select|"
    r"hilton|l'escape|monogram|inspire|nest hotel|alpensia|yongpyong|phoenix|high1|st\.?\s*john|skybay|"
    r"ramada plaza|hyatt|novotel|pullman|andaz|sofitel|mondrian|ambassador|grand mercure|marriott",
    re.I,
)
DOM_THEME_RULES = [
    ("relax", re.compile(r"spa|onsen|hot spring|thermal|wellness|park roche|suanbo|onyang|dogo|asan|paradise|cimer|waterpark|bath|healing|retreat|forest|sono|resom|splas", re.I)),
    ("ocean", re.compile(r"ocean|sea|beach|bay|marina|haeundae|gwangalli|songdo|gyeongpo|anmok|gangmun|jeongdongjin|jungmun|hamdeok|hyeopjae|seongsan|yeosu|sokcho|yangyang|namhae|tongyeong|incheon|eulwangni|sol beach|coastal|seamarq|skybay|st\.?\s*john|lamer|harbor|port|maritime", re.I)),
    ("ski", re.compile(r"ski|alpensia|yongpyong|phoenix|high1|elysian|vivaldi|welli hilli|oak valley|deogyusan|muju|pyeongchang|jeongseon|mountain|valley|resort|condo", re.I)),
    ("unique", re.compile(r"hanok|ryokan|boutique|glamping|pension|pool villa|villa|l'escape|ryse|moxy|mondrian|ananti|uh suite|stay|design|private|heritage|traditional|cottage|cabin|village", re.I)),
    ("family", re.compile(r"resort|condo|suite|residence|family|kids|world|aqua|water|lotte|sono|hanwha|kensington|shinhwa|ramada|parnas|phoenix|alpensia|yongpyong|high1|sol beach|grand", re.I)),
    ("city", re.compile(r"station|myeongdong|gangnam|jongno|hongdae|seomyeon|nampo|dongseongno|insadong|jamsil|yeouido|centum|songdo|city|downtown|central|shilla stay|nine tree|l7|glad|fairfield|ibis|courtyard|four points|toyoko|sotetsu|stanford|lavalse|asti", re.I)),
]
DOM_OCEAN_REGS = {"제주", "부산", "강릉", "여수", "속초", "남해", "양양", "통영", "인천"}
DOM_SKI_REGS = {"평창", "정선", "무주"}
DOM_RELAX_REGS = {"아산", "충주", "정선", "담양", "가평"}


def infer_dom_themes(reg: str, name: str, atype: str, url: str, price_krw: int, p_high: int, p_low: int) -> list:
    blob = " ".join([name or "", atype or "", (url or "").replace("-", " ").replace("_", " ")])
    out = []
    if DOM_LUX_RE.search(name or "") or (p_high > 0 and price_krw >= p_high and price_krw >= 180000):
        out.append("luxury")
    if p_low > 0 and price_krw <= p_low:
        out.append("value")
    for tid, rx in DOM_THEME_RULES:
        if rx.search(blob) and tid not in out:
            out.append(tid)
    if reg in DOM_OCEAN_REGS and "ocean" not in out and ("city" not in out or "resort" in blob.lower() or "beach" in blob.lower()):
        out.append("ocean")
    if reg in DOM_SKI_REGS and "ski" not in out:
        out.append("ski")
    if reg in DOM_RELAX_REGS and "relax" not in out and re.search(r"resort|spa|hotel|hanok|pension|villa", blob, re.I):
        out.append("relax")
    if not any(t in out for t in ("relax", "ocean", "ski", "unique", "family", "city")):
        out.append("ocean" if reg in DOM_OCEAN_REGS else "city")
    return out[:4]


def fetch_regional_list(reg: str, loc_key: str, existing_keys: set) -> list:
    raw = {}
    small_town = reg in {"화천", "무주", "담양", "충주", "아산", "남해", "양양", "가평"}
    min_cnt = 1 if small_town else 12
    min_rating = 3.0 if small_town else 3.6
    for sort_mode in ("best_value", "popularity"):
        url = f"https://data.xotelo.com/api/list?location_key={loc_key}&offset=0&limit=20&sort={sort_mode}"
        try:
            d = fetch_json(url, timeout=12)
            for h in (d.get("result") or {}).get("list") or []:
                hk = h.get("key")
                hname = (h.get("name") or "").strip()
                if not hk or not hname or hk in existing_keys:
                    continue
                if DOM_EXCLUDE_RE.search(hname) and not small_town:
                    continue
                atype = (h.get("accommodation_type") or "").lower()
                if atype and atype not in ("hotel", "resort", "inn", "ryokan", "specialty lodging", "bed and breakfast", "condominium") and not small_town:
                    continue
                rev = h.get("review_summary") or {}
                rating = float(rev.get("rating") or 0)
                cnt = int(rev.get("count") or 0)
                if rating < min_rating or cnt < min_cnt:
                    continue
                if hk not in raw:
                    raw[hk] = {
                        "key": hk,
                        "name": hname,
                        "type": h.get("accommodation_type") or "Hotel",
                        "ta_rating": round(rating, 1),
                        "cnt": cnt,
                        "image": h.get("image") or "",
                        "_url": h.get("url") or "",
                    }
        except Exception as e:
            print(f"[WARN] {reg} ({loc_key}, {sort_mode}) list failed: {e}")
    # Pick up to 10 diverse candidates per region (keeps daily refresh fast & within Xotelo rate limits)
    lst = list(raw.values())
    lst.sort(key=lambda x: (1 if DOM_LUX_RE.search(x["name"]) else 0, x["ta_rating"], x["cnt"]), reverse=True)
    return lst[:10]


def fetch_json(url: str, timeout: int = 12):
    req = urllib.request.Request(url, headers={"User-Agent": "TravelGuide/2.0 (personal-planner)"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def get_fx_rates():
    try:
        d = fetch_json("https://open.er-api.com/v6/latest/USD", timeout=10)
        rates = d.get("rates", {})
        if rates.get("KRW"):
            return {
                "usd_krw": float(rates["KRW"]),
                "updated": d.get("time_last_update_utc", ""),
                "source": "ExchangeRate-API (open.er-api.com)",
            }
    except Exception as e:
        print(f"[WARN] FX fetch failed: {e}")
    return {"usd_krw": 1340.71, "updated": "fallback", "source": "fallback"}


def get_rates(hotel_key: str, chk_in: str, chk_out: str):
    url = f"https://data.xotelo.com/api/rates?hotel_key={hotel_key}&chk_in={chk_in}&chk_out={chk_out}&currency=USD"
    try:
        d = fetch_json(url, timeout=8)
        if d.get("error"):
            return []
        rates = (d.get("result") or {}).get("rates") or []
        clean = []
        for r in rates:
            val = r.get("rate")
            if isinstance(val, (int, float)) and val > 10:
                clean.append({"ota": r.get("name") or r.get("code") or "OTA", "usd": float(val)})
        clean.sort(key=lambda x: x["usd"])
        return clean
    except Exception:
        return []


def main():
    fx = get_fx_rates()
    usd_krw = fx["usd_krw"]

    # Match overseas sample window: upcoming 15th (or next month if past 12th), 3 nights
    if NOW_KST.day <= 12:
        ci_dt = NOW_KST.replace(day=15)
    else:
        nm_year = NOW_KST.year + (1 if NOW_KST.month == 12 else 0)
        nm_month = 1 if NOW_KST.month == 12 else NOW_KST.month + 1
        ci_dt = NOW_KST.replace(year=nm_year, month=nm_month, day=15)
    co_dt = ci_dt + timedelta(days=3)
    chk_in = ci_dt.strftime("%Y-%m-%d")
    chk_out = co_dt.strftime("%Y-%m-%d")

    curated = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
    keys = {}
    for reg, tiers in curated.get("stay_curated", {}).items():
        for tier in ("luxury", "unique"):
            for st in tiers.get(tier, []):
                hk = st.get("hotel_key")
                if hk:
                    keys[hk] = f"{reg}/{st['name']}"
    for reg, cands in EXTRA_VALUE_CANDIDATES.items():
        for c in cands:
            keys[c["key"]] = f"{reg}/{c['name']}"

    print(f"Fetching live OTA rates for {len(keys)} domestic hotel_keys ({chk_in} ~ {chk_out}), USD={usd_krw:.2f} KRW...")
    by_key = {}
    missing = []

    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(get_rates, hk, chk_in, chk_out): hk for hk in keys}
        for fut in as_completed(futs):
            hk = futs[fut]
            ota_rates = fut.result()
            if not ota_rates:
                missing.append((hk, keys[hk]))
                continue
            best = ota_rates[0]
            by_key[hk] = {
                "min_usd": best["usd"],
                "min_krw": int(round(best["usd"] * usd_krw / 100.0) * 100),
                "best_ota": best["ota"],
                "otas": [
                    {"ota": r["ota"], "usd": r["usd"], "krw": int(round(r["usd"] * usd_krw / 100.0) * 100)}
                    for r in ota_rates[:3]
                ],
            }

    extra_value = {}
    for reg, cands in EXTRA_VALUE_CANDIDATES.items():
        rows = []
        for c in cands:
            r = by_key.get(c["key"])
            if not r:
                continue
            rows.append({
                "name": c["name"],
                "loc": c["loc"],
                "price": r["min_krw"],
                "min_usd": r["min_usd"],
                "ota": r["best_ota"],
                "rating": c["rating"],
                "cnt": c["cnt"],
                "source": "xotelo",
                "url": "",
            })
        rows.sort(key=lambda x: x["price"])
        extra_value[reg] = rows

    # Also discover extra verified themed hotels across all 22 domestic regions (0 SerpApi credits)
    loc_by_reg = {}
    for reg, tiers in curated.get("stay_curated", {}).items():
        for tier in ("luxury", "unique"):
            for st in tiers.get(tier, []):
                hk = st.get("hotel_key", "")
                if hk and reg not in loc_by_reg:
                    loc_by_reg[reg] = hk.split("-")[0]
    existing_keys = set(keys.keys())
    reg_cands = {}
    extra_keys = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(fetch_regional_list, reg, lk, existing_keys): reg for reg, lk in loc_by_reg.items()}
        for fut in as_completed(futs):
            reg = futs[fut]
            cands = fut.result()
            reg_cands[reg] = cands
            for c in cands:
                extra_keys[c["key"]] = f"{reg}/{c['name']}"

    print(f"Fetching live OTA rates for {len(extra_keys)} extra domestic hotel_keys across {len(loc_by_reg)} regions...", flush=True)
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(get_rates, hk, chk_in, chk_out): hk for hk in extra_keys if hk not in by_key}
        for fut in as_completed(futs):
            hk = futs[fut]
            ota_rates = fut.result()
            if not ota_rates:
                continue
            best = ota_rates[0]
            by_key[hk] = {
                "min_usd": best["usd"],
                "min_krw": int(round(best["usd"] * usd_krw / 100.0) * 100),
                "best_ota": best["ota"],
                "otas": [
                    {"ota": r["ota"], "usd": r["usd"], "krw": int(round(r["usd"] * usd_krw / 100.0) * 100)}
                    for r in ota_rates[:3]
                ],
            }

    themed_extra = {}
    total_themed = 0
    for reg, cands in reg_cands.items():
        priced = []
        for c in cands:
            r = by_key.get(c["key"])
            if not r:
                continue
            priced.append((c, r))
        if not priced:
            continue
        prices = sorted(r["min_krw"] for _, r in priced)
        n = len(prices)
        p_low = prices[min(n - 1, int(n * 0.45))]
        p_high = prices[min(n - 1, int(n * 0.72))]
        rows = []
        for c, r in priced:
            p = r["min_krw"]
            themes = infer_dom_themes(reg, c["name"], c["type"], c.get("_url", ""), p, p_high, p_low)
            is_lux = "luxury" in themes and p >= 160000
            is_uniq = "unique" in themes and not is_lux
            rows.append({
                "key": c["key"],
                "name": c["name"],
                "loc": f"{reg} · {c['type']}",
                "price": p,
                "min_usd": r["min_usd"],
                "ota": r["best_ota"],
                "ta_rating": c["ta_rating"],
                "cnt": c["cnt"],
                "image": c["image"],
                "type": c["type"],
                "tier": "luxury" if is_lux else ("unique" if is_uniq else "value"),
                "themes": themes,
                "source": "xotelo",
            })
        rows.sort(key=lambda x: x["price"])
        # Keep up to 10 diverse hotels per region
        if len(rows) > 10:
            keep = []
            seen = set()
            for grp in (rows[:4], list(reversed(rows))[:3], [x for x in rows if x["tier"] == "unique"], sorted(rows, key=lambda x: (-x["ta_rating"], -x["cnt"]))):
                for x in grp:
                    if x["key"] not in seen:
                        seen.add(x["key"])
                        keep.append(x)
                    if len(keep) >= 10:
                        break
                if len(keep) >= 10:
                    break
            rows = sorted(keep, key=lambda x: x["price"])
        themed_extra[reg] = rows
        total_themed += len(rows)

    result = {
        "meta": {
            "collected_at": NOW_KST.strftime("%Y-%m-%d %H:%M KST"),
            "chk_in": chk_in,
            "chk_out": chk_out,
            "fx": fx,
            "source": "Xotelo API (TripAdvisor 기반 Booking.com·Agoda·Trip.com·Vio.com 실시간 비교)",
            "note": "1박 기준 세전 마지막 확인가(매일 07:13 KST 자동 갱신). 실제 예약 시 날짜·인원에 따라 각 OTA에서 최종 요금을 확인하세요.",
            "priced_count": len(by_key),
            "total_count": len(keys) + len(extra_keys),
            "themed_extra_count": total_themed,
        },
        "by_key": by_key,
        "extra_value": extra_value,
        "themed_extra": themed_extra,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_PATH}: {len(by_key)}/{len(keys) + len(extra_keys)} priced (themed_extra={total_themed}).", flush=True)
    if missing:
        print("Missing rates:")
        for hk, label in sorted(missing, key=lambda x: x[1]):
            print(f"  - {label} ({hk})")


if __name__ == "__main__":
    main()
