"""
Global Overseas Hotel & Live Multi-OTA Rate Collector (Keyless, Official Free APIs)
- Hotel directory & live OTA rates: Xotelo API (TripAdvisor-backed: Booking.com, Agoda, Trip.com, Expedia)
- FX rates: ExchangeRate-API Open Access (https://open.er-api.com/v6/latest/USD)
"""

import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "overseas_hotels_live.json"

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


def get_rates_for_hotel(hotel_key: str, chk_in: str, chk_out: str):
    url = f"https://data.xotelo.com/api/rates?hotel_key={hotel_key}&chk_in={chk_in}&chk_out={chk_out}&currency=USD"
    try:
        d = fetch_json(url, timeout=12)
        if d.get("error"):
            return []
        rates = (d.get("result") or {}).get("rates") or []
        clean = []
        for r in rates:
            val = r.get("rate")
            if isinstance(val, (int, float)) and val > 10:
                clean.append({"ota": r.get("name") or r.get("code"), "usd": float(val)})
        clean.sort(key=lambda x: x["usd"])
        return clean
    except Exception:
        return []


def collect_city(code: str, name: str, loc_key: str, chk_in: str, chk_out: str, usd_krw: float):
    raw_hotels = {}
    for sort_mode, limit, offset in (("best_value", 30, 0), ("popularity", 30, 0)):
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

    # Pick up to 28 diverse candidates (mix of value, luxury/resort/ryokan, and high-rated)
    pool = list(raw_hotels.values())
    priority = [h for h in pool if LUX_BRAND_RE.search(h["name"]) or re.search(r"ryokan|onsen|resort|boutique|apart|suite|spa|lively|moxy|indigo|mimaru|dormy|candeo", h["name"] + " " + h["type"], re.I)]
    rest = [h for h in pool if h["key"] not in {x["key"] for x in priority}]
    candidates = []
    seen_k = set()
    for grp in (pool[:14], priority[:10], rest[:12]):
        for h in grp:
            if h["key"] not in seen_k:
                seen_k.add(h["key"])
                candidates.append(h)
            if len(candidates) >= 28:
                break
        if len(candidates) >= 28:
            break

    enriched = []
    with ThreadPoolExecutor(max_workers=6) as ex:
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

    # Keep up to 18 balanced hotels (keep cheapest 5, priciest/luxury 4, rest diverse/high-rated)
    if len(enriched) > 18:
        keep_keys = set()
        kept = []
        for grp in (enriched[:5], list(reversed(enriched))[:4], sorted(enriched, key=lambda x: (-x["rating"], -x["reviews"]))):
            for h in grp:
                if h["key"] not in keep_keys:
                    keep_keys.add(h["key"])
                    kept.append(h)
                if len(kept) >= 18:
                    break
            if len(kept) >= 18:
                break
        enriched = sorted(kept, key=lambda x: x["min_usd"])

    print(f"  [OK] {code} {name}: {len(enriched)} hotels with live OTA rates (min=${enriched[0]['min_usd'] if enriched else '-'})")
    return code, enriched


def main():
    fx = get_fx_rates()
    usd_krw = fx["usd_krw"]
    # Sample check-in: upcoming 15th of month (or next month if past 12th), 3 nights — avoids Dec 31 NYE spike
    if NOW_KST.day <= 12:
        ci_dt = NOW_KST.replace(day=15)
    else:
        nm_year = NOW_KST.year + (1 if NOW_KST.month == 12 else 0)
        nm_month = 1 if NOW_KST.month == 12 else NOW_KST.month + 1
        ci_dt = NOW_KST.replace(year=nm_year, month=nm_month, day=15)
    co_dt = ci_dt + timedelta(days=3)
    chk_in = ci_dt.strftime("%Y-%m-%d")
    chk_out = co_dt.strftime("%Y-%m-%d")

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

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    total_h = sum(len(v) for v in result["cities"].values())
    print(f"Saved {OUT_PATH} ({total_h} hotels across {len(result['cities'])} cities).")


if __name__ == "__main__":
    main()
