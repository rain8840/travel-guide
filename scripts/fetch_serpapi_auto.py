"""Automated daily SerpApi snapshot collector (system-scheduled ONLY).

Runs once daily via GitHub Actions (`.github/workflows/refresh-data.yml`, 07:13 KST).
Never embeds or logs SERPAPI_KEY — calls the deployed Cloudflare Worker proxy where
SERPAPI_KEY is isolated in Cloudflare Worker Secrets.

Strict safety guards:
  - HARD_DAILY_CAP = 7 calls/day (max ~217/month, safely inside 250/month Free Plan)
  - RESERVE = 10 calls (stops automatically when remaining credits <= 10)
  - Same-day guard (skips if already ran today KST, unless --force is passed)
  - Auto-detects Worker v1 (flights/hotels) vs v2.0 (+explore/places)
  - Preserves prior snapshot entries on network errors and exits 0 so free daily
    datasets (Xotelo, FX, holidays) still deploy cleanly.
"""
import argparse
import calendar
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "serpapi_snapshot.json"
WORKER_BASE = "https://travel-guide-live.rain8840.workers.dev"
UA = "TravelGuideAutoBatch/5.4 (https://rain8840.github.io/travel-guide/)"
KST = timezone(timedelta(hours=9))

HARD_DAILY_CAP = 7
RESERVE = 10
SIGNUP_RESET_DAY = 17
FRESH_HOURS = 20
MAX_AGE_DAYS = 45

CORE_FLIGHTS = [
    ("TYO", "NRT", "도쿄"),
    ("OSA", "KIX", "오사카"),
    ("FUK", "FUK", "후쿠오카"),
    ("SPK", "CTS", "삿포로"),
    ("OKA", "OKA", "오키나와"),
    ("TPE", "TPE", "타이베이"),
    ("DAD", "DAD", "다낭"),
    ("BKK", "BKK", "방콕"),
    ("CEB", "CEB", "세부"),
    ("HKG", "HKG", "홍콩"),
    ("SIN", "SIN", "싱가포르"),
    ("SHA", "PVG", "상하이"),
    ("TAO", "TAO", "칭다오"),
]

CORE_HOTELS = [
    ("TYO", "도쿄 일본 호텔"),
    ("OSA", "오사카 일본 호텔"),
    ("FUK", "후쿠오카 일본 호텔"),
    ("SPK", "삿포로 일본 호텔"),
    ("OKA", "오키나와 일본 호텔"),
    ("TPE", "타이베이 대만 호텔"),
    ("DAD", "다낭 베트남 호텔"),
    ("BKK", "방콕 태국 호텔"),
    ("CEB", "세부 필리핀 호텔"),
    ("HKG", "홍콩 호텔"),
    ("SIN", "싱가포르 호텔"),
    ("SHA", "상하이 중국 호텔"),
    ("TAO", "칭다오 중국 호텔"),
    ("제주", "제주 호텔"),
    ("부산", "부산 호텔"),
    ("강릉", "강릉 호텔"),
    ("서울", "서울 호텔"),
    ("속초", "속초 호텔"),
    ("경주", "경주 호텔"),
    ("여수", "여수 호텔"),
    ("전주", "전주 호텔"),
]

PLACE_FOOD_TARGETS = [
    ("TYO", "도쿄 인기 맛집"),
    ("OSA", "오사카 인기 맛집"),
    ("FUK", "후쿠오카 인기 맛집"),
    ("SPK", "삿포로 인기 맛집"),
    ("OKA", "오키나와 인기 맛집"),
    ("TPE", "타이베이 인기 맛집"),
    ("DAD", "다낭 인기 맛집"),
    ("BKK", "방콕 인기 맛집"),
    ("CEB", "세부 인기 맛집"),
    ("HKG", "홍콩 인기 맛집"),
    ("SIN", "싱가포르 인기 맛집"),
    ("SHA", "상하이 인기 맛집"),
    ("TAO", "칭다오 인기 맛집"),
    ("제주", "제주 인기 맛집"),
    ("부산", "부산 인기 맛집"),
    ("강릉", "강릉 인기 맛집"),
    ("서울", "서울 인기 맛집"),
    ("속초", "속초 인기 맛집"),
    ("경주", "경주 인기 맛집"),
    ("전주", "전주 인기 맛집"),
    ("여수", "여수 인기 맛집"),
    ("통영", "통영 인기 맛집"),
    ("춘천", "춘천 인기 맛집"),
    ("대구", "대구 인기 맛집"),
    ("인천", "인천 인기 맛집"),
    ("kyoto", "교토 인기 맛집"),
    ("miyakojima", "미야코지마 맛집"),
    ("phu-quoc", "푸꾸옥 맛집"),
    ("nha-trang", "나트랑 맛집"),
    ("hanoi", "하노이 맛집"),
    ("bali", "발리 인기 맛집"),
    ("guam", "괌 맛집"),
    ("honolulu", "하와이 호놀룰루 맛집"),
    ("paris", "파리 인기 맛집"),
    ("rome", "로마 인기 맛집"),
    ("barcelona", "바르셀로나 인기 맛집"),
    ("london", "런던 인기 맛집"),
    ("prague", "프라하 인기 맛집"),
]


def default_snapshot():
    return {
        "meta": {
            "schema": 1,
            "updated_at": "",
            "last_run_date": "",
            "worker_version": "pending",
            "endpoints": ["flights", "hotels"],
            "schedule": f"매일 07:13 KST 자동 (일 최대 {HARD_DAILY_CAP}회 · 비상 예비 {RESERVE}회 보호)",
            "daily_cap": HARD_DAILY_CAP,
            "reserve": RESERVE,
            "reset_day": SIGNUP_RESET_DAY,
            "calls_made": 0,
            "edge_hits": 0,
            "account": {"plan": "Free Plan", "limit": 250, "used": None, "left": None, "next_reset": ""},
            "cursors": {"flight": 0, "hotel": 0, "place": 0, "explore": 0},
        },
        "explore": None,
        "flights": {},
        "hotels": {},
        "places": {},
        "events": {},
    }


def load_snapshot():
    if OUT_PATH.exists():
        try:
            d = json.loads(OUT_PATH.read_text(encoding="utf-8"))
            if isinstance(d, dict) and isinstance(d.get("meta"), dict):
                base = default_snapshot()
                base["meta"].update(d["meta"])
                base["meta"]["cursors"] = {**base["meta"]["cursors"], **(d["meta"].get("cursors") or {})}
                for k in ("flights", "hotels", "places", "events"):
                    if isinstance(d.get(k), dict):
                        base[k] = d[k]
                if isinstance(d.get("explore"), dict):
                    base["explore"] = d["explore"]
                return base
        except Exception as e:
            print(f"[warn] Could not parse existing snapshot, starting fresh: {e}")
    return default_snapshot()


def http_get(path: str, params=None, timeout: int = 35):
    url = f"{WORKER_BASE}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            hit = str(resp.headers.get("X-TG-Cache") or "").upper() == "HIT"
            return resp.status, data, hit
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "ignore")[:200]
        print(f"  [http {e.code}] {path}: {body}")
        return e.code, None, False
    except Exception as e:
        print(f"  [err] {path}: {e}")
        return 0, None, False


def parse_iso_dt(s: str):
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None


def is_fresh(entry, now_utc: datetime, hours: int = FRESH_HOURS) -> bool:
    if not isinstance(entry, dict):
        return False
    dt = parse_iso_dt(entry.get("at", ""))
    if not dt:
        return False
    return (now_utc - dt.astimezone(timezone.utc)).total_seconds() < hours * 3600


def prune_old(bucket: dict, now_utc: datetime):
    cutoff = MAX_AGE_DAYS * 86400
    for k in list(bucket.keys()):
        dt = parse_iso_dt((bucket[k] or {}).get("at", ""))
        if dt and (now_utc - dt.astimezone(timezone.utc)).total_seconds() > cutoff:
            del bucket[k]


def next_reset_days(today: date, next_reset_str: str) -> int:
    if next_reset_str and len(next_reset_str) >= 10:
        try:
            rd = date.fromisoformat(next_reset_str[:10])
            diff = (rd - today).days
            if 1 <= diff <= 35:
                return diff
        except Exception:
            pass
    y, m = today.year, today.month
    last_day = calendar.monthrange(y, m)[1]
    cand = date(y, m, min(SIGNUP_RESET_DAY, last_day))
    if cand <= today:
        m += 1
        if m > 12:
            m = 1
            y += 1
        last_day = calendar.monthrange(y, m)[1]
        cand = date(y, m, min(SIGNUP_RESET_DAY, last_day))
    return max(1, (cand - today).days)


def upcoming_sample_dates(today: date):
    # Next Friday at least 14 days ahead, 3-night trip (Fri -> Mon)
    base = today + timedelta(days=14)
    days_to_fri = (4 - base.weekday()) % 7
    d1 = base + timedelta(days=days_to_fri)
    d2 = d1 + timedelta(days=3)
    return d1.isoformat(), d2.isoformat()


def compact_flight(res: dict):
    return {
        "at": res.get("at") or datetime.now(timezone.utc).isoformat(),
        "dep": res.get("dep", "ICN"),
        "arr": res.get("arr", ""),
        "d1": res.get("d1", ""),
        "d2": res.get("d2", ""),
        "pax": res.get("pax", 1),
        "lowestTotal": res.get("lowestTotal", 0),
        "lowestPerPax": res.get("lowestPerPax", 0),
        "priceLevel": res.get("priceLevel", ""),
        "googleUrl": res.get("googleUrl", ""),
        "best": (res.get("best") or [])[:4],
        "other": (res.get("other") or [])[:2],
    }


def compact_hotels(res: dict):
    hotels = []
    for h in (res.get("hotels") or [])[:12]:
        hotels.append({
            "name": h.get("name", ""),
            "type": h.get("type", ""),
            "stars": h.get("stars", 0),
            "rating": h.get("rating", 0),
            "reviews": h.get("reviews", 0),
            "perNight": h.get("perNight", 0),
            "perNightTaxIncl": bool(h.get("perNightTaxIncl")),
            "total": h.get("total", 0),
            "totalTaxIncl": bool(h.get("totalTaxIncl")),
            "deal": h.get("deal", ""),
            "lat": h.get("lat"),
            "lng": h.get("lng"),
            "link": h.get("link", ""),
            "prices": (h.get("prices") or [])[:2],
        })
    return {
        "at": res.get("at") or datetime.now(timezone.utc).isoformat(),
        "q": res.get("q", ""),
        "d1": res.get("d1", ""),
        "d2": res.get("d2", ""),
        "pax": res.get("pax", 2),
        "googleUrl": res.get("googleUrl", ""),
        "hotels": hotels,
    }


def compact_places(res: dict):
    places = []
    for p in (res.get("places") or [])[:12]:
        places.append({
            "title": p.get("title", ""),
            "rating": p.get("rating", 0),
            "reviews": p.get("reviews", 0),
            "price": p.get("price", ""),
            "type": p.get("type", ""),
            "openState": p.get("openState", ""),
            "address": p.get("address", ""),
            "lat": p.get("lat"),
            "lng": p.get("lng"),
            "link": p.get("link", ""),
        })
    return {
        "at": res.get("at") or datetime.now(timezone.utc).isoformat(),
        "q": res.get("q", ""),
        "places": places,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="Plan calls without consuming SerpApi credits")
    ap.add_argument("--force", action="store_true", help="Ignore same-day guard")
    args = ap.parse_args()

    now_utc = datetime.now(timezone.utc)
    now_kst = now_utc.astimezone(KST)
    today_kst = now_kst.date()
    today_str = today_kst.isoformat()

    snap = load_snapshot()
    meta = snap["meta"]

    if meta.get("last_run_date") == today_str and not args.force and not args.dry_run:
        print(f"[skip] Already ran today ({today_str} KST). Use --force to override.")
        return 0

    st_h, health, _ = http_get("/health", timeout=10)
    if st_h != 200 or not health or not health.get("ok"):
        print("[skip] Worker /health unreachable or unhealthy; keeping prior snapshot.")
        return 0
    if not health.get("hasKey"):
        print("[skip] Worker SERPAPI_KEY secret missing; keeping prior snapshot.")
        return 0

    eps = health.get("endpoints") if isinstance(health.get("endpoints"), list) else ["flights", "hotels"]
    has_v2 = ("explore" in eps) and ("places" in eps)
    meta["worker_version"] = str(health.get("version") or "1.0")
    meta["endpoints"] = eps

    st_a, acct, _ = http_get("/account", timeout=12)
    if st_a != 200 or not acct or not acct.get("ok"):
        print("[skip] Worker /account failed; keeping prior snapshot.")
        return 0

    limit = int(acct.get("monthlyLimit") or 250)
    used = int(acct.get("used") or 0)
    left = int(acct.get("left") or 0)
    next_reset = str(acct.get("nextReset") or "")[:10]
    days_left = next_reset_days(today_kst, next_reset)
    spendable = max(0, left - RESERVE)
    budget = min(HARD_DAILY_CAP, spendable // max(1, days_left)) if spendable > 0 else 0

    meta["account"] = {"plan": acct.get("plan", "Free Plan"), "limit": limit, "used": used, "left": left, "next_reset": next_reset}
    print(f"[info] Worker v{meta['worker_version']} (v2={has_v2}) | left={left}/{limit} (used={used}) | days_left={days_left} | budget={budget}")

    if left <= RESERVE or budget <= 0:
        print(f"[stop] Reserve protection active (left={left}, reserve={RESERVE}). 0 calls made.")
        if not args.dry_run:
            meta["updated_at"] = now_kst.strftime("%Y-%m-%d %H:%M KST")
            OUT_PATH.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return 0

    d1, d2 = upcoming_sample_dates(today_kst)
    cursors = meta["cursors"]
    plan = []

    if has_v2:
        n_exp = 1 if budget >= 1 else 0
        rem = budget - n_exp
        n_flt = min(2, rem); rem -= n_flt
        n_htl = min(2, rem); rem -= n_htl
        n_plc = min(2, rem)
    else:
        n_exp = 0
        n_plc = 0
        n_flt = min(4, budget)
        n_htl = min(3, max(0, budget - n_flt))

    if n_exp:
        m_off = 1 if (cursors["explore"] % 2 == 0) else 2
        tgt_m = ((today_kst.month - 1 + m_off) % 12) + 1
        plan.append(("explore", str(tgt_m), "/explore", {"dep": "ICN", "month": str(tgt_m), "dur": "1"}))
        cursors["explore"] = (cursors["explore"] + 1) % 2

    tried = 0
    while sum(1 for x in plan if x[0] == "flight") < n_flt and tried < len(CORE_FLIGHTS):
        idx = cursors["flight"] % len(CORE_FLIGHTS)
        cursors["flight"] = (idx + 1) % len(CORE_FLIGHTS)
        tried += 1
        code, ap_code, ko = CORE_FLIGHTS[idx]
        if is_fresh(snap["flights"].get(ap_code), now_utc):
            continue
        plan.append(("flight", ap_code, "/flights", {"dep": "ICN", "arr": ap_code, "d1": d1, "d2": d2, "pax": "1"}))

    tried = 0
    while sum(1 for x in plan if x[0] == "hotel") < n_htl and tried < len(CORE_HOTELS):
        idx = cursors["hotel"] % len(CORE_HOTELS)
        cursors["hotel"] = (idx + 1) % len(CORE_HOTELS)
        tried += 1
        cid, q = CORE_HOTELS[idx]
        if is_fresh(snap["hotels"].get(cid), now_utc):
            continue
        plan.append(("hotel", cid, "/hotels", {"q": q, "d1": d1, "d2": d2, "pax": "2"}))

    tried = 0
    while sum(1 for x in plan if x[0] == "place") < n_plc and tried < len(PLACE_FOOD_TARGETS):
        idx = cursors["place"] % len(PLACE_FOOD_TARGETS)
        cursors["place"] = (idx + 1) % len(PLACE_FOOD_TARGETS)
        tried += 1
        cid, q = PLACE_FOOD_TARGETS[idx]
        pk = f"food:{cid}"
        if is_fresh(snap["places"].get(pk), now_utc, hours=72):
            continue
        plan.append(("place", pk, "/places", {"q": q}))

    print(f"[plan] sample={d1}~{d2} | {len(plan)} call(s):")
    for kind, key, ep, params in plan:
        print(f"  - {kind}:{key} -> {ep} {params}")

    if args.dry_run:
        print("[dry-run] Exiting with 0 credits consumed and no file written.")
        return 0

    calls_made = 0
    edge_hits = 0
    for kind, key, ep, params in plan:
        if calls_made >= budget:
            break
        st, data, hit = http_get(ep, params=params, timeout=35)
        if st != 200 or not data or not data.get("ok"):
            continue
        if hit:
            edge_hits += 1
        else:
            calls_made += 1
        if kind == "explore":
            dests = (data.get("destinations") or [])[:32]
            snap["explore"] = {
                "at": data.get("at") or now_utc.isoformat(),
                "dep": data.get("dep", "ICN"),
                "month": data.get("month", key),
                "destinations": dests,
            }
            print(f"  [ok] explore month={key}: {len(dests)} destinations (hit={hit})")
        elif kind == "flight":
            cf = compact_flight(data)
            snap["flights"][key] = cf
            print(f"  [ok] flight {key}: low={cf['lowestPerPax']} (hit={hit})")
        elif kind == "hotel":
            ch = compact_hotels(data)
            snap["hotels"][key] = ch
            print(f"  [ok] hotel {key}: {len(ch['hotels'])} hotels (hit={hit})")
        elif kind == "place":
            cp = compact_places(data)
            snap["places"][key] = cp
            print(f"  [ok] place {key}: {len(cp['places'])} places (hit={hit})")
        time.sleep(0.6)

    prune_old(snap["flights"], now_utc)
    prune_old(snap["hotels"], now_utc)
    prune_old(snap["places"], now_utc)
    prune_old(snap["events"], now_utc)

    # Refresh remaining quota snapshot (0 credits)
    st_a2, acct2, _ = http_get("/account", timeout=10)
    if st_a2 == 200 and acct2 and acct2.get("ok"):
        meta["account"] = {
            "plan": acct2.get("plan", "Free Plan"),
            "limit": int(acct2.get("monthlyLimit") or limit),
            "used": int(acct2.get("used") or used),
            "left": int(acct2.get("left") or left),
            "next_reset": str(acct2.get("nextReset") or next_reset)[:10],
        }

    meta["updated_at"] = now_kst.strftime("%Y-%m-%d %H:%M KST")
    meta["last_run_date"] = today_str
    meta["calls_made"] = calls_made
    meta["edge_hits"] = edge_hits
    meta["daily_cap"] = HARD_DAILY_CAP
    meta["reserve"] = RESERVE

    OUT_PATH.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[done] Saved {OUT_PATH.name} | calls_made={calls_made}, edge_hits={edge_hits}, left={meta['account']['left']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
