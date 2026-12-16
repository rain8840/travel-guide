"""
Domestic Korea Curated & Regional Hotel Live Multi-OTA Rate Collector (Keyless, Official Free APIs)
- Hotel live OTA rates: Xotelo API (TripAdvisor-backed: Booking.com, Agoda, Trip.com, Expedia, Vio.com)
- FX rates: ExchangeRate-API Open Access (https://open.er-api.com/v6/latest/USD)
Covers all 22 domestic regions (curated luxury/unique stays + extra value stays for Jeongseon/Damyang/Muju).
"""

import json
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
        d = fetch_json(url, timeout=12)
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

    with ThreadPoolExecutor(max_workers=10) as ex:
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

    result = {
        "meta": {
            "collected_at": NOW_KST.strftime("%Y-%m-%d %H:%M KST"),
            "chk_in": chk_in,
            "chk_out": chk_out,
            "fx": fx,
            "source": "Xotelo API (TripAdvisor 기반 Booking.com·Agoda·Trip.com·Vio.com 실시간 비교)",
            "note": "1박 기준 세전 참고가(매일 07:13 KST 자동 갱신). 실제 예약 시 날짜·인원에 따라 각 OTA에서 최종 요금을 확인하세요.",
            "priced_count": len(by_key),
            "total_count": len(keys),
        },
        "by_key": by_key,
        "extra_value": extra_value,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_PATH}: {len(by_key)}/{len(keys)} priced.")
    if missing:
        print("Missing rates:")
        for hk, label in sorted(missing, key=lambda x: x[1]):
            print(f"  - {label} ({hk})")


if __name__ == "__main__":
    main()
