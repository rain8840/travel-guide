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
    r"hostel|guesthouse|guest house|capsule|dorm|apartment|b&b|homestay|minshuku|cabin|pod|motel|backpacker",
    re.I,
)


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
    for sort_mode, limit in (("best_value", 12), ("popularity", 8)):
        url = f"https://data.xotelo.com/api/list?location_key={loc_key}&offset=0&limit={limit}&sort={sort_mode}"
        try:
            d = fetch_json(url, timeout=12)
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
                if rating < 3.8 or cnt < 100:
                    continue
                if hk not in raw_hotels:
                    raw_hotels[hk] = {
                        "key": hk,
                        "name": hname,
                        "type": h.get("accommodation_type") or "Hotel",
                        "rating": rating,
                        "reviews": cnt,
                        "ta_url": h.get("url") or "",
                        "image": h.get("image") or "",
                    }
        except Exception as e:
            print(f"[WARN] {code} list ({sort_mode}) failed: {e}")

    # Pick top 10 diverse candidates (mix of best_value order + highest rating)
    candidates = list(raw_hotels.values())[:10]
    enriched = []
    with ThreadPoolExecutor(max_workers=5) as ex:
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

    # Assign tier labels: value (lowest price with rating>=4.0), luxury (highest price), popular (rest)
    if enriched:
        good = [h for h in enriched if h["rating"] >= 4.0]
        val_key = good[0]["key"] if good else enriched[0]["key"]
        lux_key = enriched[-1]["key"] if len(enriched) >= 3 and enriched[-1]["min_usd"] >= enriched[0]["min_usd"] * 1.4 else None
        for h in enriched:
            if h["key"] == val_key:
                h["tier"] = "value"
            elif h["key"] == lux_key:
                h["tier"] = "luxury"
            else:
                h["tier"] = "popular"

    print(f"  [OK] {code} {name}: {len(enriched)} hotels with live OTA rates (min=${enriched[0]['min_usd'] if enriched else '-'})")
    return code, enriched[:8]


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
