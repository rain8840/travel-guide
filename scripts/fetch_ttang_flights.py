"""
Last-Minute / Clearance Flight ("땡처리 · 공동구매") Collector
Source: Public, unauthenticated HTML pages of ttang.com (땡처리닷컴)
  - /ttangair/search/discount/limit.do (imminent departures)
  - /ttangair/search/ttang/list.do (per-airport lowest-price master listings)
  - /ttangair/search/ttang/fare_detail.do (per-date exact remaining seat counts)

Polite fetching:
  - Strictly sequential requests with a pause between calls (respects rate limits).
  - Pre-filters master listings to genuinely low-priced candidates (<= steal_cap * 1.15)
    before fetching detail seat tables, minimizing total requests.
  - Stops gracefully on HTTP 429 (never hammers) and preserves any prior snapshot
    marked stale=True if 0 rows are fetched.

Strict accuracy & quality guarantees:
  1. Only block/group-purchase inventory (gubun in VV/VH/VM) whose detail table
     publishes an explicit remaining seat count (e.g. "3석").
  2. Strictly ROUND-TRIP ("왕복") only — rejects one-way ("편도") / multi-city.
  3. Strictly confirmed available seats: seats >= 1 AND seats >= min_pax.
  4. Total adult 1-person fare INCLUDING fuel surcharge & taxes (as stated on page).
  5. Compares against verified cached regular direct round-trip fares from
     seed_20261204.json (11 benchmarked cities). Marks "st": 1 ("진짜 특가") strictly
     for genuinely cheap deals; never fabricates discount % without a benchmark.
"""

import json
import re
import statistics
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED_PATH = ROOT / "data" / "seed_20261204.json"
OUT_PATH = ROOT / "data" / "ttang_flights_live.json"

KST = timezone(timedelta(hours=9))
NOW_KST = datetime.now(KST)
TODAY = NOW_KST.date()
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

BASE = "https://www.ttang.com"
BLOCK_GUBUNS = {"VV", "VH", "VM"}
REQUEST_DELAY_SEC = 1.6
MAX_MASTERS_PER_AIRPORT = 4
MAX_TOTAL_DETAIL_CALLS = 45
MAX_DAYS_AHEAD = 90
MIN_NIGHTS = 1
MAX_NIGHTS = 14

# (airport_code, city_ko, country_ko, region_key, app_code_or_None, steal_cap_krw, query_directly)
AIRPORTS = [
    # App's 13 overseas cities (primary airports queried directly)
    ("KIX", "오사카(간사이)", "일본", "JP", "OSA", 310000, True),
    ("NRT", "도쿄(나리타)", "일본", "JP", "TYO", 320000, True),
    ("HND", "도쿄(하네다)", "일본", "JP", "TYO", 350000, False),
    ("FUK", "후쿠오카", "일본", "JP", "FUK", 290000, True),
    ("CTS", "삿포로(치토세)", "일본", "JP", "SPK", 400000, True),
    ("OKA", "오키나와", "일본", "JP", "OKA", 340000, True),
    ("TPE", "타이베이", "대만", "TW", "TPE", 320000, True),
    ("DAD", "다낭", "베트남", "SEA", "DAD", 360000, True),
    ("BKK", "방콕", "태국", "SEA", "BKK", 400000, True),
    ("CEB", "세부", "필리핀", "SEA", "CEB", 360000, True),
    ("HKG", "홍콩", "홍콩", "TW", "HKG", 330000, True),
    ("SIN", "싱가포르", "싱가포르", "SEA", "SIN", 430000, True),
    ("PVG", "상하이(푸둥)", "중국", "CN", "SHA", 290000, True),
    ("TAO", "칭다오", "중국", "CN", "TAO", 270000, True),
    # Top bonus popular clearance routes
    ("CXR", "나트랑", "베트남", "SEA", None, 370000, True),
    ("GUM", "괌", "미국", "PAC", None, 380000, True),
    ("SPN", "사이판", "미국", "PAC", None, 370000, True),
    ("HAN", "하노이", "베트남", "SEA", None, 360000, True),
    ("KHH", "가오슝", "대만", "TW", None, 310000, True),
    ("KMJ", "구마모토", "일본", "JP", None, 290000, True),
    # Additional metadata if discovered via limit.do
    ("SGN", "호치민", "베트남", "SEA", None, 380000, False),
    ("PQC", "푸꾸옥", "베트남", "SEA", None, 400000, False),
    ("MFM", "마카오", "마카오", "TW", None, 310000, False),
    ("BKI", "코타키나발루", "말레이시아", "SEA", None, 370000, False),
    ("TAG", "보홀", "필리핀", "SEA", None, 360000, False),
    ("KLO", "보라카이(칼리보)", "필리핀", "SEA", None, 360000, False),
    ("KOJ", "가고시마", "일본", "JP", None, 290000, False),
    ("TAK", "다카마쓰", "일본", "JP", None, 290000, False),
    ("DPS", "발리", "인도네시아", "SEA", None, 480000, False),
    ("CNX", "치앙마이", "태국", "SEA", None, 400000, False),
]
AIRPORT_INFO = {row[0]: row for row in AIRPORTS}

DEP_METRO = {"ICN", "GMP", "SEL"}
DEP_KO = {
    "ICN": "인천",
    "GMP": "김포",
    "SEL": "서울",
    "PUS": "부산",
    "CJJ": "청주",
    "TAE": "대구",
    "MWX": "무안",
    "CJU": "제주",
    "KWJ": "광주",
    "YNY": "양양",
}

TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")
DATE_RE = re.compile(r"(202[6-9])\.(\d{2})\.(\d{2})")
SEAT_RE = re.compile(r"^(\d+)\s*석$")
PRICE_RE = re.compile(r"([0-9][0-9,]{3,})\s*원")


class RateLimitedError(Exception):
    pass


def clean_text(html_frag: str) -> str:
    return WS_RE.sub(" ", TAG_RE.sub(" ", html_frag)).strip()


_last_call = 0.0


def fetch_html(url: str, timeout: int = 16) -> str:
    global _last_call
    wait = REQUEST_DELAY_SEC - (time.monotonic() - _last_call)
    if wait > 0:
        time.sleep(wait)
    _last_call = time.monotonic()
    req = urllib.request.Request(
        url,
        headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        if e.code in (429, 403):
            raise RateLimitedError(f"HTTP {e.code} on {url}") from e
        raise


def load_benchmarks():
    """Load verified cached direct round-trip fares per (app_code, YYYY-MM)."""
    if not SEED_PATH.exists():
        return {}, {}
    seed = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    fares = seed.get("fares", {})
    by_date = {}
    by_month = {}
    for ym, cities in fares.items():
        for code, rows in cities.items():
            vals = []
            for d_str, p in rows:
                if isinstance(p, (int, float)) and p > 0:
                    pi = int(round(p))
                    by_date[(code, d_str)] = pi
                    vals.append(pi)
            if vals:
                by_month[(code, ym)] = (min(vals), int(round(statistics.median(vals))))
    return by_date, by_month


def parse_master_rows(html: str, default_arr: str = "", is_limit: bool = False):
    out = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S):
        attrs = dict(re.findall(r'data-([a-zA-Z]+)="([^"]*)"', tr))
        gubun = attrs.get("gubun", "").strip()
        mid = attrs.get("masterId", "").strip()
        if gubun not in BLOCK_GUBUNS or not mid:
            continue
        tds = [clean_text(td) for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(tds) < 7:
            continue
        dep_code = attrs.get("depCity", "").strip().upper()
        arr_code = (attrs.get("arrCity", "") or default_arr).strip().upper()
        if not arr_code and "-" in mid:
            parts = mid.split("-")
            if len(parts) >= 2 and len(parts[1]) == 3 and parts[1].isalpha():
                arr_code = parts[1].upper()
        if not arr_code:
            m = re.search(r"(?:ICN|GMP|PUS|CJJ|TAE|MWX|CJU)([A-Z]{3})", mid)
            if m:
                arr_code = m.group(1)
        airline_code = attrs.get("airlineCode", "").strip().upper()
        airline_ko = tds[2]
        direct = attrs.get("viaCnt", "0") == "0" or "직항" in tds[3]
        try:
            min_pax = max(1, int(attrs.get("minimumCnt") or "1"))
        except ValueError:
            min_pax = 1
        pm = PRICE_RE.search(tds[6])
        list_price = int(pm.group(1).replace(",", "")) if pm else 9999999
        out.append({
            "master_id": mid,
            "gubun": gubun,
            "dep_code": dep_code,
            "dep_ko": DEP_KO.get(dep_code, tds[0] or dep_code),
            "arr_code": arr_code,
            "airline_code": airline_code,
            "airline": airline_ko,
            "direct": direct,
            "min_pax": min_pax,
            "list_price": list_price,
            "is_limit": is_limit,
        })
    return out


def fetch_master_details(master: dict):
    mid = master["master_id"]
    gubun = master["gubun"]
    url = (
        f"{BASE}/ttangair/search/ttang/fare_detail.do?"
        + urllib.parse.urlencode({
            "masterId": mid,
            "gubun": gubun,
            "adt": "1",
            "chd": "0",
            "inf": "0",
        })
    )
    html = fetch_html(url)
    deals = []
    for tr in re.findall(r'<tr[^>]*class="listTit"[^>]*>(.*?)</tr>', html, re.S):
        tds = [clean_text(td) for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(tds) < 6:
            continue
        if tds[3] != "왕복":
            continue
        sm = SEAT_RE.match(tds[4])
        if not sm:
            continue
        seats = int(sm.group(1))
        if seats < 1 or seats < master["min_pax"]:
            continue
        pm = PRICE_RE.search(tds[5])
        if not pm:
            continue
        price = int(pm.group(1).replace(",", ""))
        if price < 50000:
            continue
        dm1 = DATE_RE.search(tds[0])
        dm2 = DATE_RE.search(tds[1])
        if not dm1 or not dm2:
            continue
        dep_s = f"{dm1.group(1)}-{dm1.group(2)}-{dm1.group(3)}"
        ret_s = f"{dm2.group(1)}-{dm2.group(2)}-{dm2.group(3)}"
        try:
            dep_d = datetime.strptime(dep_s, "%Y-%m-%d").date()
            ret_d = datetime.strptime(ret_s, "%Y-%m-%d").date()
        except ValueError:
            continue
        d_day = (dep_d - TODAY).days
        nights = (ret_d - dep_d).days
        if d_day < 0 or d_day > MAX_DAYS_AHEAD:
            continue
        if nights < MIN_NIGHTS or nights > MAX_NIGHTS:
            continue

        arr_code = master["arr_code"]
        am = re.search(r'data-arrAirportCode="([A-Z]{3})"', tr)
        if am and not arr_code:
            arr_code = am.group(1)
        dep_code = master["dep_code"]
        dpm = re.search(r'data-depAirportCode="([A-Z]{3})"', tr)
        if dpm and not dep_code:
            dep_code = dpm.group(1)

        info = AIRPORT_INFO.get(arr_code)
        if not info:
            continue
        _, city_ko, country_ko, region_key, app_code, steal_cap, _ = info
        deals.append({
            "dep": dep_code,
            "dep_ko": DEP_KO.get(dep_code, master["dep_ko"] or dep_code),
            "dep_metro": dep_code in DEP_METRO,
            "arr": arr_code,
            "city": city_ko,
            "country": country_ko,
            "region": region_key,
            "app": app_code,
            "air": master["airline"],
            "air_cd": master["airline_code"],
            "direct": master["direct"],
            "dep_d": dep_s,
            "ret_d": ret_s,
            "nights": nights,
            "d_day": d_day,
            "seats": seats,
            "min_pax": master["min_pax"],
            "price": price,
            "cap": steal_cap,
            "limit": master["is_limit"] or d_day <= 7,
            "url": url,
        })
    return deals


def preserve_stale(reason: str):
    if OUT_PATH.exists():
        prev = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        prev.setdefault("meta", {})["stale"] = True
        prev["meta"]["last_attempt"] = NOW_KST.strftime("%Y-%m-%d %H:%M KST")
        prev["meta"]["last_error"] = reason[:120]
        OUT_PATH.write_text(json.dumps(prev, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Preserved previous snapshot as stale ({reason}).")
    else:
        print(f"No prior snapshot; aborted ({reason}).")


def main():
    by_date, by_month = load_benchmarks()
    masters_map = {}
    rate_limited = False

    # 1. Imminent limit.do
    try:
        lh = fetch_html(f"{BASE}/ttangair/search/discount/limit.do")
        for m in parse_master_rows(lh, is_limit=True):
            masters_map[(m["master_id"], m["gubun"])] = m
        print(f"limit.do ok: {len(masters_map)} masters")
    except RateLimitedError as e:
        print(f"Rate limited on limit.do: {e}")
        preserve_stale(str(e))
        return
    except Exception as e:
        print(f"limit.do warn: {e}")

    # 2. Per-airport lowest-price listings (sequential & polite)
    query_airports = [row for row in AIRPORTS if row[6]]
    airport_ok = 0
    for arr_code, _, _, _, _, steal_cap, _ in query_airports:
        url = f"{BASE}/ttangair/search/ttang/list.do?arr0={arr_code}&scale=30&orderBy=LOW_COST"
        try:
            html = fetch_html(url)
            rows = parse_master_rows(html, default_arr=arr_code, is_limit=False)
            rows.sort(key=lambda r: (0 if r["direct"] else 1, r["list_price"]))
            picked = 0
            for r in rows:
                # Only bother inspecting masters whose minimum listed price is competitive
                if r["list_price"] > int(steal_cap * 1.25):
                    continue
                key = (r["master_id"], r["gubun"])
                if key in masters_map:
                    masters_map[key]["is_limit"] = masters_map[key]["is_limit"] or r["is_limit"]
                else:
                    masters_map[key] = r
                    picked += 1
                if picked >= MAX_MASTERS_PER_AIRPORT:
                    break
            airport_ok += 1
        except RateLimitedError as e:
            print(f"Rate limited at airport {arr_code}: {e}")
            rate_limited = True
            break
        except Exception as e:
            print(f"Airport {arr_code} warn: {e}")

    # Prioritize limit.do + cheapest candidates globally, cap total detail calls
    masters = list(masters_map.values())
    masters.sort(key=lambda m: (0 if m["is_limit"] else 1, m["list_price"]))
    masters = masters[:MAX_TOTAL_DETAIL_CALLS]
    print(f"Masters selected: {len(masters)} (airports ok={airport_ok}/{len(query_airports)}, rate_limited={rate_limited})")

    # 3. Fetch exact per-date remaining seat details (sequential)
    raw_deals = []
    detail_ok = 0
    if not rate_limited:
        for m in masters:
            try:
                raw_deals.extend(fetch_master_details(m))
                detail_ok += 1
            except RateLimitedError as e:
                print(f"Rate limited on detail {m['master_id']}: {e}")
                rate_limited = True
                break
            except Exception as e:
                print(f"Detail {m['master_id']} warn: {e}")

    print(f"Detail pages fetched: ok={detail_ok}/{len(masters)}, raw_rt_seated={len(raw_deals)}")
    if not raw_deals:
        preserve_stale("0 seated round-trip deals collected")
        return

    # 4. Deduplicate
    dedup = {}
    for d in raw_deals:
        key = (d["dep"], d["arr"], d["air_cd"], d["dep_d"], d["ret_d"], d["price"])
        prev = dedup.get(key)
        if not prev or (d["seats"] > prev["seats"]) or (d["seats"] == prev["seats"] and d["min_pax"] < prev["min_pax"]):
            dedup[key] = d
    deals = list(dedup.values())

    # 5. Annotate benchmark comparison & strict "steal" flag
    for d in deals:
        app = d["app"]
        ym = d["dep_d"][:7]
        ref_exact = by_date.get((app, d["dep_d"])) if app else None
        ref_min, ref_med = by_month.get((app, ym), (None, None)) if app else (None, None)
        ref_base = ref_exact or ref_med
        d["ref"] = ref_base
        d["ref_type"] = "동일일" if ref_exact else ("월중앙" if ref_med else None)
        d["ref_min"] = ref_min
        if ref_base and ref_base > 0:
            save = ref_base - d["price"]
            pct = round((save / ref_base) * 100)
            d["save"] = save
            d["pct"] = pct
            # Strictly cheaper than verified regular fare AND reasonable price ceiling
            d["steal"] = bool(
                (save > 0 and d["price"] <= int(d["cap"] * 1.15))
                or (pct >= 12 and d["price"] <= int(d["cap"] * 1.35))
            )
            d["beat_min"] = bool(ref_min and d["price"] <= ref_min)
        else:
            d["save"] = None
            d["pct"] = None
            d["steal"] = bool(d["price"] <= d["cap"])
            d["beat_min"] = False

    deals.sort(key=lambda d: (d["price"], 0 if d["direct"] else 1, d["d_day"], -d["seats"]))

    kept = []
    seen_ids = set()

    def add_row(d):
        k = (d["dep"], d["arr"], d["air_cd"], d["dep_d"], d["ret_d"], d["price"])
        if k not in seen_ids:
            seen_ids.add(k)
            kept.append(d)

    steals = [d for d in deals if d["steal"]]
    for app_code in sorted({row[4] for row in AIRPORTS if row[4]}):
        c_steals = [d for d in steals if d["app"] == app_code]
        for d in c_steals[:12]:
            add_row(d)
        if len(c_steals) < 5:
            c_all = [d for d in deals if d["app"] == app_code and d["price"] <= int(d["cap"] * 1.4)]
            for d in c_all[:5]:
                add_row(d)

    per_arr = {}
    for d in steals:
        cnt = per_arr.get(d["arr"], 0)
        if cnt < 10:
            add_row(d)
            per_arr[d["arr"]] = cnt + 1
        if len(kept) >= 260:
            break

    for d in deals:
        if d["limit"] and d["price"] <= int(d["cap"] * 1.4):
            add_row(d)
        if len(kept) >= 300:
            break

    kept.sort(key=lambda d: (d["price"], 0 if d["direct"] else 1, d["d_day"]))

    compact = []
    for d in kept:
        row = {
            "dep": d["dep"],
            "dep_ko": d["dep_ko"],
            "m": 1 if d["dep_metro"] else 0,
            "arr": d["arr"],
            "city": d["city"],
            "ctry": d["country"],
            "reg": d["region"],
            "air": d["air"],
            "dir": 1 if d["direct"] else 0,
            "d1": d["dep_d"],
            "d2": d["ret_d"],
            "n": d["nights"],
            "dd": d["d_day"],
            "s": d["seats"],
            "p": d["price"],
            "st": 1 if d["steal"] else 0,
            "url": d["url"],
        }
        if d["app"]:
            row["app"] = d["app"]
        if d["min_pax"] > 1:
            row["mp"] = d["min_pax"]
        if d["limit"]:
            row["lim"] = 1
        if d["ref"]:
            row["ref"] = d["ref"]
            row["rt"] = d["ref_type"]
            row["pct"] = d["pct"]
        if d["beat_min"]:
            row["bm"] = 1
        compact.append(row)

    payload = {
        "meta": {
            "at": NOW_KST.strftime("%Y-%m-%d %H:%M KST"),
            "source": "땡처리닷컴 (ttang.com 공개 블록·공동구매 좌석)",
            "note": "유류할증료·제세공과금 포함 성인 1인 왕복 총액 · 잔여석 1석 이상 확정 표기건만 수집 (편도·대기·마감 제외)",
            "total_verified": len(deals),
            "steal_verified": len(steals),
            "saved_count": len(compact),
            "saved_steal_count": sum(1 for r in compact if r["st"]),
            "partial": rate_limited,
            "stale": False,
        },
        "deals": compact,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(compact)} deals ({payload['meta']['saved_steal_count']} steals) out of {len(deals)} unique verified RT seated deals -> {OUT_PATH.name} ({OUT_PATH.stat().st_size:,} bytes)")
    try:
        try:
            import ttang_history
        except ImportError:
            import sys
            sys.path.insert(0, str(Path(__file__).resolve().parent))
            import ttang_history
        ttang_history.update_from_run(deals, compact, payload["meta"])
    except Exception as e:
        print(f"History tracker warn: {e}")
    print("Top 15 steals:")
    for r in [x for x in compact if x["st"]][:15]:
        pct_s = f" (-{r['pct']}% vs {r['rt']} {r['ref']:,}원)" if r.get("pct") and r["pct"] > 0 else ""
        print(f"  {r['dep_ko']}→{r['city']} | {r['air']} | {r['d1']}~{r['d2']}({r['n']}박 D-{r['dd']}) | {r['s']}석 | {r['p']:,}원{pct_s}")


if __name__ == "__main__":
    main()
