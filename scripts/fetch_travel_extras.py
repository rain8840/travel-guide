"""
Travel Extras Collector (Keyless, Official Free APIs)
1. Frankfurter API (api.frankfurter.dev, ECB official rates): 30-day KRW history for 8 supported currencies
   (USD, JPY, EUR, CNY, THB, HKD, SGD, PHP — VND and TWD are not published by ECB).
2. Nager.Date Public Holidays API (date.nager.at): 2026-2027 public holidays for KR + JP, CN, VN, PH, HK, SG
   (TW and TH return 204 in Nager.Date).
Safe against transient network errors: preserves prior values if a specific upstream call times out.
"""

import json
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "travel_extras.json"

KST = timezone(timedelta(hours=9))
NOW_KST = datetime.now(KST)

FX_CODES = [
    ("USD", 1),
    ("JPY", 100),
    ("EUR", 1),
    ("CNY", 1),
    ("THB", 1),
    ("HKD", 1),
    ("SGD", 1),
    ("PHP", 1),
]

HOLIDAY_COUNTRIES = ["KR", "JP", "CN", "VN", "PH", "HK", "SG"]


def fetch_json(url: str, timeout: int = 18, retries: int = 2):
    last_err = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "TravelGuide/4.3 (personal-planner)"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status == 204:
                    return []
                body = r.read().decode("utf-8")
                return json.loads(body) if body.strip() else []
        except Exception as e:
            last_err = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise last_err


def collect_fx_30d(prev: dict):
    end_dt = NOW_KST.date()
    start_dt = end_dt - timedelta(days=35)
    url = (
        f"https://api.frankfurter.dev/v1/{start_dt.isoformat()}..{end_dt.isoformat()}"
        f"?base=EUR&symbols=KRW,USD,JPY,CNY,THB,HKD,SGD,PHP"
    )
    print(f"Fetching Frankfurter 30d FX series ({start_dt}..{end_dt})...")
    try:
        d = fetch_json(url, timeout=20, retries=2)
    except Exception as e:
        print(f"[WARN] Frankfurter fetch failed: {e}")
        return prev or {}

    rates_by_date = d.get("rates") or {}
    dates = sorted(rates_by_date.keys())
    if not dates:
        return prev or {}

    # Cross-compute each currency -> KRW per unit from single EUR-based ECB response (1 HTTP call!)
    series = {}
    for code, unit in FX_CODES:
        pts = []
        for dt in dates:
            row = rates_by_date[dt]
            krw_per_eur = row.get("KRW")
            if not krw_per_eur:
                continue
            if code == "EUR":
                val = krw_per_eur * unit
            else:
                c_per_eur = row.get(code)
                if not c_per_eur:
                    continue
                val = (krw_per_eur / c_per_eur) * unit
            pts.append((dt, round(val, 2)))
        if len(pts) < 5:
            continue
        vals = [v for _, v in pts]
        lo, hi = min(vals), max(vals)
        avg = round(sum(vals) / len(vals), 2)
        cur = vals[-1]
        pos = int(round(((cur - lo) / (hi - lo)) * 100)) if hi > lo else 50
        signal = "low" if pos <= 30 else ("high" if pos >= 70 else "mid")
        series[code] = {
            "unit": unit,
            "start": pts[0][0],
            "end": pts[-1][0],
            "cur": cur,
            "min": lo,
            "max": hi,
            "avg": avg,
            "pos": pos,
            "signal": signal,
            "vals": vals,
        }
        print(f"  [OK] {code}({unit}): cur={cur}, min={lo}, max={hi}, pos={pos}% ({signal})")

    return {
        "source": "Frankfurter API (ECB 유럽중앙은행 공식 기준환율)",
        "start": dates[0],
        "end": dates[-1],
        "days": len(dates),
        "unsupported": ["VND", "TWD"],
        "series": series,
    }


def collect_holidays(prev: dict):
    years = sorted({NOW_KST.year, NOW_KST.year + 1})
    out = {}
    for cc in HOLIDAY_COUNTRIES:
        items = {}
        for y in years:
            url = f"https://date.nager.at/api/v3/PublicHolidays/{y}/{cc}"
            try:
                rows = fetch_json(url, timeout=12, retries=2)
                for r in rows or []:
                    dt = r.get("date")
                    if not dt:
                        continue
                    # Keep global public holidays only (avoid regional-only clutter)
                    if r.get("global") is False:
                        continue
                    name = (r.get("localName") or r.get("name") or "").strip()
                    if dt not in items and name:
                        items[dt] = name
            except Exception as e:
                print(f"[WARN] Nager {cc} {y} failed: {e}")
        if items:
            out[cc] = [{"d": dt, "n": items[dt]} for dt in sorted(items.keys())]
            print(f"  [OK] Holidays {cc}: {len(out[cc])} ({years[0]}~{years[-1]})")
        elif prev and cc in (prev.get("countries") or {}):
            out[cc] = prev["countries"][cc]

    return {
        "source": "Nager.Date Public Holidays API (date.nager.at)",
        "years": years,
        "unsupported": ["TW", "TH"],
        "countries": out,
    }


def main():
    prev = json.loads(OUT_PATH.read_text(encoding="utf-8")) if OUT_PATH.exists() else {}
    fx_30d = collect_fx_30d(prev.get("fx_30d"))
    holidays = collect_holidays(prev.get("holidays"))

    result = {
        "meta": {
            "collected_at": NOW_KST.strftime("%Y-%m-%d %H:%M KST"),
        },
        "fx_30d": fx_30d,
        "holidays": holidays,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_PATH}.")


if __name__ == "__main__":
    main()
