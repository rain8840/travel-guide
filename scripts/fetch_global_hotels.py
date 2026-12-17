"""
Global Overseas Hotel & Live Multi-OTA Rate Collector (Keyless, Official Free APIs)
- Hotel directory & live OTA rates: Xotelo API (TripAdvisor-backed: Booking.com, Agoda, Trip.com, Expedia)
- FX rates: ExchangeRate-API Open Access (https://open.er-api.com/v6/latest/USD)
"""

import argparse
import calendar
import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "overseas_hotels_live.json"
SERP_PATH = ROOT / "data" / "serpapi_snapshot.json"

KST = timezone(timedelta(hours=9))
NOW_KST = datetime.now(KST)

CITIES = {
    "TYO": ("도쿄", "g298184"),
    "OSA": ("오사카", "g298566"),
    "FUK": ("후쿠오카", "g298207"),
    "SPK": ("삿포로", "g298560"),
    "OKA": ("오키나와", "g298224"),
    "TPE": ("타이베이", "g293913"),
    "DAD": ("다낭", "g298085"),
    "BKK": ("방콕", "g293916"),
    "CEB": ("세부", "g294261"),
    "HKG": ("홍콩", "g294217"),
    "SIN": ("싱가포르", "g294265"),
    "SHA": ("상하이", "g308272"),
    "TAO": ("칭다오", "g297458"),
}

EXCLUDE_RE = re.compile(
    r"hostel|guesthouse|guest house|capsule|dorm|b&b|homestay|minshuku|cabin|pod|motel|backpacker",
    re.I,
)

LUX_BRAND_RE = re.compile(
    r"intercontinental|imperial hotel|autograph|vignette|ritz|four seasons|park hyatt|grand hyatt|"
    r"mandarin|conrad|waldorf|st\.?\s*regis|peninsula|shangri-la|palais de chine|centara grand|"
    r"chatrium|the grand hotel|banyan tree|aman|bulgari|hoshinoya|okura|new otani|capella|raffles|"
    r"marina bay sands|fullerton|kempinski|fairmont|sofitel|jw marriott|edition|andaz|w hotel|w taipei|w singapore|"
    r"w osaka|w hong kong|rosewood|kimpton|regent|westin|hilton|pullman|sheraton|ana intercontinental|palace hotel|"
    r"bellustar|cerulean tower|swissotel|halekulani|busena|ritz-carlton",
    re.I,
)

THEME_RULES = [
    ("relax", re.compile(r"onsen|ryokan|spa|hot spring|wellness|bath|thermal|retreat|jozankei|beitou|wulai|dormy inn|onyado|super hotel premier|solaria|mitsui garden|candeo|hakone|arashiyama", re.I)),
    ("ocean", re.compile(r"beach|ocean|sea|bay|marina|island|coast|seaside|lagoon|harbour|harbor|waterfront|sentosa|my khe|non nuoc|mactan|nago|onna|chatan|odaiba|tsim sha tsui|victoria|oceanfront|resort|bayfront|seaview", re.I)),
    ("family", re.compile(r"universal|disney|resort|apart|suite|residence|family|kids|villa|club|mimaru|monday apart|fraser|oakwood|ascott|somerset|citadines|intercontinental|hilton|marriott|hyatt|sheraton|westin|holiday inn", re.I)),
    ("unique", re.compile(r"boutique|ryokan|design|lively|art|heritage|historic|moxy|aloft|indigo|andaz|edition|trunk|hoshinoya|muji|knot|sequence|cross|kanra|palais|loft|maison|curio|tribute|voco|yotel|groove|lyf|atelier|hundred stay|candeo|koko|muzik|lifestyle", re.I)),
    ("city", re.compile(r"station|central|center|downtown|shinjuku|shibuya|ginza|nihonbashi|asakusa|ueno|ikebukuro|roppongi|shinagawa|namba|umeda|shinsaibashi|honmachi|hakata|tenjin|susukino|odori|sapporo|ximen|xinyi|taipei main|zhongshan|da'an|siam|sukhumvit|silom|asok|pratunam|riverside|orchard|bugis|clarke|bund|nanjing|pudong|lujiazui|causeway|mong kok|wan chai|may fourth|midtown|plaza|city|express", re.I)),
]

RESORT_CITIES = {"OKA", "DAD", "CEB"}
ONSEN_CITIES = {"SPK", "FUK", "TPE"}


def infer_themes(code: str, name: str, atype: str, url: str, mentions: list, min_usd: float, p_low: float, p_high: float) -> list:
    blob = " ".join([name or "", atype or "", (url or "").replace("-", " ").replace("_", " "), " ".join(mentions or [])])
    out = []
    if LUX_BRAND_RE.search(name or "") or (p_high > 0 and min_usd >= p_high):
        out.append("luxury")
    if p_low > 0 and min_usd <= p_low:
        out.append("value")
    for tid, rx in THEME_RULES:
        if rx.search(blob) and tid not in out:
            out.append(tid)
    if code in RESORT_CITIES and ("resort" in blob.lower() or "beach" in blob.lower() or "ocean" not in out and not any(t in out for t in ("city",))):
        if "ocean" not in out:
            out.append("ocean")
    if not any(t in out for t in ("relax", "ocean", "family", "unique", "city")):
        out.append("ocean" if code in RESORT_CITIES else "city")
    return out[:4]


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
                "rates": {k: float(rates[k]) for k in ("KRW", "EUR", "JPY", "TWD", "HKD", "SGD", "THB", "PHP", "VND", "CNY") if k in rates},
                "source": "ExchangeRate-API (open.er-api.com)",
            }
    except Exception as e:
        print(f"[WARN] FX fetch failed: {e}")
    return {"usd_krw": 1340.71, "updated": "fallback", "rates": {}, "source": "fallback"}


def get_rates_status(hotel_key: str, chk_in: str, chk_out: str):
    url = f"https://data.xotelo.com/api/rates?hotel_key={hotel_key}&chk_in={chk_in}&chk_out={chk_out}&currency=USD"
    try:
        d = fetch_json(url, timeout=14)
        if d.get("error"):
            return "err", None
        rates = (d.get("result") or {}).get("rates") or []
        clean = []
        for r in rates:
            val = r.get("rate")
            if isinstance(val, (int, float)) and val > 10:
                clean.append({"ota": r.get("name") or r.get("code"), "usd": float(val)})
        clean.sort(key=lambda x: x["usd"])
        if clean:
            return "ok", clean
        return "sold", []
    except Exception:
        return "err", None


def get_rates_for_hotel(hotel_key: str, chk_in: str, chk_out: str):
    st, clean = get_rates_status(hotel_key, chk_in, chk_out)
    return clean if st == "ok" else []


def pick_stratified(items: list, target_count: int = 5) -> list:
    if len(items) <= target_count:
        return list(items)
    out = []
    used = set()
    for i in range(target_count):
        idx = round((i * (len(items) - 1)) / (target_count - 1))
        if idx not in used:
            used.add(idx)
            out.append(items[idx])
    return out


def build_popular_sample_windows(today: date, default_win: str, max_windows: int = 10) -> list:
    """Build up to 10 high-traffic 3-night windows (month-15 defaults, upcoming weekends, flight dates)."""
    out = []
    seen = {default_win}

    def add_win(d1_s: str, d2_s: str):
        wk = f"{d1_s}~{d2_s}"
        if wk in seen or len(out) >= max_windows:
            return
        seen.add(wk)
        out.append((d1_s, d2_s))

    # 1. Next 4 months' 15th (matches app defaultDatesForMonth when clicking 1월~4월 chips -> 0ms instant!)
    for off in range(1, 5):
        idx = today.year * 12 + (today.month - 1) + off
        y, m = idx // 12, (idx % 12) + 1
        d1 = date(y, m, 15)
        add_win(d1.isoformat(), (d1 + timedelta(days=3)).isoformat())

    # 2. Next 3 upcoming Fri->Mon 3-night weekends (min D+4)
    base = today + timedelta(days=4)
    to_fri = (4 - base.weekday()) % 7
    fri = base + timedelta(days=to_fri)
    for k in range(3):
        d1 = fri + timedelta(days=7 * k)
        add_win(d1.isoformat(), (d1 + timedelta(days=3)).isoformat())

    # 3. Remaining slots from live SerpApi flight Explore windows (matches cheapest flight calendar clicks!)
    if SERP_PATH.exists():
        try:
            snap = json.loads(SERP_PATH.read_text(encoding="utf-8"))
            ebd = snap.get("explore_by_date") or {}
            today_s = today.isoformat()
            # Pick 1 distinct window per upcoming month first, then fill remainder
            by_mo = {}
            for d1_s, w in sorted(ebd.items()):
                if str(d1_s) < today_s or not isinstance(w, dict) or not w.get("d2"):
                    continue
                by_mo.setdefault(str(d1_s)[:7], []).append((str(d1_s), str(w["d2"])))
            for ym in sorted(by_mo.keys()):
                for d1_s, d2_s in by_mo[ym]:
                    if f"{d1_s}~{d2_s}" not in seen:
                        add_win(d1_s, d2_s)
                        break
            for ym in sorted(by_mo.keys()):
                for d1_s, d2_s in by_mo[ym]:
                    add_win(d1_s, d2_s)
        except Exception as e:
            print(f"[WARN] Could not read serpapi_snapshot.json windows: {e}")

    return out


def collect_extra_samples(cities_dict: dict, today: date, default_win: str, max_windows: int = 10):
    windows = build_popular_sample_windows(today, default_win, max_windows=max_windows)
    jobs = []
    for cd, hotels in cities_dict.items():
        if not isinstance(hotels, list) or not hotels:
            continue
        sorted_h = sorted([h for h in hotels if h.get("key") and h.get("min_usd", 0) > 0], key=lambda x: x["min_usd"])
        reps = pick_stratified(sorted_h, 5)
        for d1, d2 in windows:
            wk = f"{d1}~{d2}"
            for h in reps:
                jobs.append((wk, d1, d2, h["key"]))

    print(f"Collecting stratified 5-hotel samples across {len(windows)} popular windows ({len(jobs)} Xotelo calls)...")
    samples_by_win = {f"{d1}~{d2}": {} for d1, d2 in windows}
    ok_cnt = 0
    sold_cnt = 0
    err_cnt = 0
    t0 = time.perf_counter()

    def run_one(job):
        wk, d1, d2, hkey = job
        st, clean = get_rates_status(hkey, d1, d2)
        return wk, hkey, st, clean

    # Cap at 8 workers so data.xotelo.com does not queue/throttle
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(run_one, j) for j in jobs]
        for fut in as_completed(futs):
            wk, hkey, st, clean = fut.result()
            if st == "ok" and clean:
                samples_by_win[wk][hkey] = [round(clean[0]["usd"], 1), str(clean[0]["ota"] or "OTA")[:24]]
                ok_cnt += 1
            elif st == "sold":
                samples_by_win[wk][hkey] = 0
                sold_cnt += 1
            else:
                err_cnt += 1

    # Drop any completely empty windows
    samples_by_win = {wk: mp for wk, mp in samples_by_win.items() if mp}
    elapsed = time.perf_counter() - t0
    print(f"  [SAMPLES DONE] {len(samples_by_win)} windows in {elapsed:.1f}s | ok={ok_cnt}, sold={sold_cnt}, err={err_cnt}")
    return samples_by_win


def collect_city(code: str, name: str, loc_key: str, chk_in: str, chk_out: str, usd_krw: float):
    raw_hotels = {}
    for sort_mode, limit, offset in (("best_value", 30, 0), ("popularity", 30, 0), ("popularity", 30, 30)):
        url = f"https://data.xotelo.com/api/list?location_key={loc_key}&offset={offset}&limit={limit}&sort={sort_mode}"
        try:
            d = fetch_json(url, timeout=14)
            for h in (d.get("result") or {}).get("list") or []:
                hk = h.get("key")
                hname = h.get("name") or ""
                if not hk or not hname or EXCLUDE_RE.search(hname):
                    continue
                atype = (h.get("accommodation_type") or "").lower()
                if atype and atype not in ("hotel", "resort", "inn", "ryokan", "specialty lodging"):
                    continue
                rev = h.get("review_summary") or {}
                rating = float(rev.get("rating") or 0)
                cnt = int(rev.get("count") or 0)
                if rating < 3.8 or cnt < 80:
                    continue
                geo = h.get("geo") or {}
                if hk not in raw_hotels:
                    raw_hotels[hk] = {
                        "key": hk,
                        "name": hname,
                        "type": h.get("accommodation_type") or "Hotel",
                        "rating": rating,
                        "reviews": cnt,
                        "ta_url": h.get("url") or "",
                        "image": h.get("image") or "",
                        "lat": round(float(geo["latitude"]), 4) if geo.get("latitude") is not None else None,
                        "lng": round(float(geo["longitude"]), 4) if geo.get("longitude") is not None else None,
                        "_mentions": [str(m) for m in (h.get("mentions") or [])[:6]],
                    }
        except Exception as e:
            print(f"[WARN] {code} list ({sort_mode}) failed: {e}")

    # Pick up to 48 diverse candidates (mix of value, luxury/resort/ryokan, and high-rated)
    pool = list(raw_hotels.values())
    priority = [h for h in pool if LUX_BRAND_RE.search(h["name"]) or re.search(r"ryokan|onsen|resort|boutique|apart|suite|spa|lively|moxy|indigo|mimaru|dormy|candeo", h["name"] + " " + h["type"], re.I)]
    rest = [h for h in pool if h["key"] not in {x["key"] for x in priority}]
    candidates = []
    seen_k = set()
    for grp in (pool[:22], priority[:16], rest[:20]):
        for h in grp:
            if h["key"] not in seen_k:
                seen_k.add(h["key"])
                candidates.append(h)
            if len(candidates) >= 48:
                break
        if len(candidates) >= 48:
            break

    enriched = []
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = {ex.submit(get_rates_for_hotel, c["key"], chk_in, chk_out): c for c in candidates}
        for fut in as_completed(futs):
            c = futs[fut]
            ota_rates = fut.result()
            if not ota_rates:
                continue
            best = ota_rates[0]
            c["min_usd"] = best["usd"]
            c["min_krw"] = int(round(best["usd"] * usd_krw / 100.0) * 100)
            c["best_ota"] = best["ota"]
            c["otas"] = [
                {"ota": r["ota"], "usd": r["usd"], "krw": int(round(r["usd"] * usd_krw / 100.0) * 100)}
                for r in ota_rates[:4]
            ]
            enriched.append(c)

    enriched.sort(key=lambda x: x["min_usd"])

    # Assign tier labels and verified theme tags
    if enriched:
        n = len(enriched)
        prices = [h["min_usd"] for h in enriched]
        p_low = prices[min(n - 1, max(0, int(n * 0.30)))]
        p_high = prices[min(n - 1, max(0, int(n * 0.78)))]
        for h in enriched:
            is_lux = LUX_BRAND_RE.search(h["name"]) or (n >= 5 and h["min_usd"] >= p_high and h["min_usd"] >= prices[0] * 1.45)
            is_val = h["min_usd"] <= p_low and h["rating"] >= 4.0
            h["tier"] = "luxury" if is_lux else ("value" if is_val else "popular")
            h["themes"] = infer_themes(code, h["name"], h["type"], h.get("ta_url", ""), h.get("_mentions", []), h["min_usd"], p_low, p_high)
            h.pop("_mentions", None)

    # Keep up to 30 balanced hotels (cheapest 10, priciest/luxury 8, rest diverse/high-rated)
    if len(enriched) > 30:
        keep_keys = set()
        kept = []
        for grp in (enriched[:10], list(reversed(enriched))[:8], sorted(enriched, key=lambda x: (-x["rating"], -x["reviews"]))):
            for h in grp:
                if h["key"] not in keep_keys:
                    keep_keys.add(h["key"])
                    kept.append(h)
                if len(kept) >= 30:
                    break
            if len(kept) >= 30:
                break
        enriched = sorted(kept, key=lambda x: x["min_usd"])

    print(f"  [OK] {code} {name}: {len(enriched)} hotels with live OTA rates (min=${enriched[0]['min_usd'] if enriched else '-'})")
    return code, enriched


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--samples-only", action="store_true", help="Reuse existing city hotel directory and refresh only extra popular-date samples")
    ap.add_argument("--max-windows", type=int, default=10, help="Number of extra popular windows to pre-collect (default 10)")
    args = ap.parse_args()

    today_kst = NOW_KST.date()
    if args.samples_only and OUT_PATH.exists():
        result = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        chk_in = result.get("meta", {}).get("chk_in", "")
        chk_out = result.get("meta", {}).get("chk_out", "")
        default_win = f"{chk_in}~{chk_out}" if (chk_in and chk_out) else ""
        samples = collect_extra_samples(result.get("cities", {}), today_kst, default_win, max_windows=args.max_windows)
        result["samples_by_win"] = samples
        result.setdefault("meta", {})["sample_wins"] = sorted(samples.keys())
        result["meta"]["sample_collected_at"] = NOW_KST.strftime("%Y-%m-%d %H:%M KST")
        OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Updated {OUT_PATH} with {len(samples)} extra sample windows ({OUT_PATH.stat().st_size:,} bytes).")
        return

    fx = get_fx_rates()
    usd_krw = fx["usd_krw"]
    # Match app default window (defaultDatesForMonth: today+3 ~ today+6)
    ci_dt = NOW_KST + timedelta(days=3)
    co_dt = ci_dt + timedelta(days=3)
    chk_in = ci_dt.strftime("%Y-%m-%d")
    chk_out = co_dt.strftime("%Y-%m-%d")
    default_win = f"{chk_in}~{chk_out}"

    print(f"Collecting live multi-OTA hotel rates for 13 cities ({chk_in} ~ {chk_out}), USD={usd_krw:.2f} KRW...")
    result = {
        "meta": {
            "collected_at": NOW_KST.strftime("%Y-%m-%d %H:%M KST"),
            "chk_in": chk_in,
            "chk_out": chk_out,
            "fx": fx,
            "source": "Xotelo API (TripAdvisor 기반 Booking.com·Agoda·Trip.com·Expedia 실시간 비교)",
            "note": "호스텔·게스트하우스·민박·아파트 제외, 평점 3.8↑·후기 100↑ 호텔/리조트 대상. 1박 기준 세전 참고가(실제 예약 시 각 OTA 확인).",
        },
        "cities": {},
    }

    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(collect_city, cd, nm, lk, chk_in, chk_out, usd_krw) for cd, (nm, lk) in CITIES.items()]
        for fut in as_completed(futs):
            cd, hotels = fut.result()
            result["cities"][cd] = hotels

    samples = collect_extra_samples(result["cities"], today_kst, default_win, max_windows=args.max_windows)
    result["samples_by_win"] = samples
    result["meta"]["sample_wins"] = sorted(samples.keys())
    result["meta"]["sample_collected_at"] = NOW_KST.strftime("%Y-%m-%d %H:%M KST")

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total_h = sum(len(v) for v in result["cities"].values())
    print(f"Saved {OUT_PATH} ({total_h} hotels across {len(result['cities'])} cities + {len(samples)} extra windows, {OUT_PATH.stat().st_size:,} bytes).")


if __name__ == "__main__":
    main()
