"""Automated daily SerpApi snapshot collector (system-scheduled ONLY).

Runs once daily via GitHub Actions (`.github/workflows/refresh-data.yml`, 07:13 KST).
Never embeds or logs SERPAPI_KEY — calls the deployed Cloudflare Worker proxy where
SERPAPI_KEY is isolated in Cloudflare Worker Secrets.

Architecture (v2, schema=2 — 6-month fixed-date Explore engine):
  - Uses `GET /explore?dep=ICN&d1=YYYY-MM-DD&d2=YYYY-MM-DD` (exact 3-night dates).
    Flexible `/explore?month=M&dur=1` returned HTTP 502 for ICN, whereas fixed-date
    `/explore` returns up to 40 live overseas round-trip KRW fares (airline, stops,
    duration, airport code) in 1 single SerpApi credit on Worker v3.0.
  - Covers a rolling 6-month window (current month .. +5 months), up to 6 canonical
    3-night departure windows per month (alternating Fri->Mon weekend & Tue->Fri
    weekday, plus `today + 3d` in the current month to match the app's default date).
  - Hotels are NOT queried via SerpApi because Xotelo (362 overseas) and Yeogi/Xotelo
    (259 domestic) refresh daily for 0 SerpApi credits.
  - Normal daily run allocates 6 calls to `/explore` (up to 240 live fares/day,
    refreshing ~33 windows every ~5.5 days) + 1 call to `/places` (Google Maps food).

Strict safety guards:
  - HARD_DAILY_CAP = 7 calls/day in normal runs (max ~217/mo inside 250/mo Free Plan)
  - Optional `--max-calls N` (hard-capped at 20) strictly for manual initial bootstrap
  - RESERVE = 10 calls (stops automatically when remaining credits <= 10)
  - Consecutive-error circuit breaker (stops `/explore` after 3 upstream failures)
  - Same-day guard (skips if already ran today KST, unless `--force` is passed)
  - Preserves prior snapshot entries on network errors and exits 0 so free daily
    datasets (Xotelo, Yeogi, FX, holidays) still deploy cleanly.
"""
import argparse
import calendar
import json
import os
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
UA = "TravelGuideAutoBatch/7.1 (https://rain8840.github.io/travel-guide/)"
KST = timezone(timedelta(hours=9))

HARD_DAILY_CAP = 7
BOOTSTRAP_MAX_CAP = 20
RESERVE = 10
SIGNUP_RESET_DAY = 17
MONTHS_AHEAD = 6
DEFAULT_NIGHTS = 3
MIN_EXPLORE_LEAD_DAYS = 5   # D+3 returned empty for ICN; D+5+ avoids wasted credits
MAX_EXPLORE_LEAD_DAYS = 130 # D+141+ returned empty for ICN; May auto-fills as it rolls inside D+130
EXPLORE_FRESH_HOURS = 120   # 5 days — refreshes all active windows on a rolling basis
FAIL_COOLDOWN_HOURS = 48    # Avoid retrying the exact same 502 date window for 48h
PLACE_FRESH_HOURS = 168     # 7 days
MAX_AGE_DAYS = 45
MAX_CONSECUTIVE_ERRORS = 3

AP_TO_CORE = {
    "NRT": "TYO", "HND": "TYO", "TYO": "TYO",
    "KIX": "OSA", "ITM": "OSA", "OSA": "OSA",
    "FUK": "FUK",
    "CTS": "SPK", "SPK": "SPK",
    "OKA": "OKA",
    "TPE": "TPE", "TSA": "TPE",
    "DAD": "DAD",
    "BKK": "BKK", "DMK": "BKK",
    "CEB": "CEB",
    "HKG": "HKG",
    "SIN": "SIN",
    "PVG": "SHA", "SHA": "SHA",
    "TAO": "TAO",
}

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


def add_months(y: int, m: int, offset: int):
    idx = (y * 12 + (m - 1)) + offset
    return idx // 12, (idx % 12) + 1


def target_months(today: date, count: int = MONTHS_AHEAD):
    out = []
    for off in range(count):
        y, m = add_months(today.year, today.month, off)
        out.append(f"{y:04d}-{m:02d}")
    return out


def build_target_windows(today: date, count: int = MONTHS_AHEAD):
    """Return list of (tier, month_off, ym, d1_iso, d2_iso, kind) sorted by priority."""
    min_dep = today + timedelta(days=MIN_EXPLORE_LEAD_DAYS)
    max_dep = today + timedelta(days=MAX_EXPLORE_LEAD_DAYS)
    windows = []
    for off in range(count):
        y, m = add_months(today.year, today.month, off)
        ym = f"{y:04d}-{m:02d}"
        last_day = calendar.monthrange(y, m)[1]
        fris = [date(y, m, d) for d in range(1, last_day + 1) if date(y, m, d).weekday() == 4 and min_dep <= date(y, m, d) <= max_dep]
        tues = [date(y, m, d) for d in range(1, last_day + 1) if date(y, m, d).weekday() == 1 and min_dep <= date(y, m, d) <= max_dep]
        picks = []
        seen = set()

        def push(dt: date, kind: str):
            iso = dt.isoformat()
            if iso in seen or dt < min_dep or dt > max_dep:
                return
            seen.add(iso)
            picks.append((dt, kind))

        if off == 0:
            # Always include today+3 (app's default departure date in current month)
            push(min_dep, "default")
            if fris:
                push(fris[0], "wknd")
            if tues:
                push(tues[0], "wkdy")
            if len(fris) >= 2:
                push(fris[1], "wknd")
            if len(tues) >= 2:
                push(tues[1], "wkdy")
            if len(picks) < 2 and last_day >= 28:
                push(date(y, m, min(last_day, 28)), "late")
        else:
            # Mid-month Fri first (tier 1), then mid-month Tue (tier 2), then spread across month
            mid_fri = min(fris, key=lambda d: abs(d.day - 15)) if fris else None
            mid_tue = min(tues, key=lambda d: abs(d.day - 12)) if tues else None
            if mid_fri:
                push(mid_fri, "wknd")
            if mid_tue:
                push(mid_tue, "wkdy")
            if fris:
                push(fris[0], "wknd")
                push(fris[-1], "wknd")
            if tues:
                push(tues[-1], "wkdy")
                push(tues[0], "wkdy")

        for tier, (dt, kind) in enumerate(picks[:6], start=1):
            d2 = dt + timedelta(days=DEFAULT_NIGHTS)
            windows.append((tier, off, ym, dt.isoformat(), d2.isoformat(), kind))

    windows.sort(key=lambda x: (x[0], x[1], x[3]))
    return windows


def default_snapshot():
    return {
        "meta": {
            "schema": 2,
            "updated_at": "",
            "flights_updated_at": "",
            "last_run_date": "",
            "worker_version": "pending",
            "endpoints": ["flights", "hotels"],
            "schedule": f"매일 07:13 KST 자동 (일 최대 {HARD_DAILY_CAP}회 · 6개월 항공 우선 · 예비 {RESERVE}회 보호)",
            "daily_cap": HARD_DAILY_CAP,
            "reserve": RESERVE,
            "reset_day": SIGNUP_RESET_DAY,
            "months": [],
            "window_count": 0,
            "fare_count": 0,
            "core_coverage": {},
            "calls_made": 0,
            "failed_calls": 0,
            "edge_hits": 0,
            "recent_failures": {},
            "account": {"plan": "Free Plan", "limit": 250, "used": None, "left": None, "next_reset": ""},
            "cursors": {"flight": 0, "hotel": 0, "place": 0, "explore": 0},
        },
        "explore": None,
        "explore_by_date": {},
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
                base["meta"]["schema"] = 2
                base["meta"]["cursors"] = {**base["meta"]["cursors"], **(d["meta"].get("cursors") or {})}
                for k in ("explore_by_date", "flights", "hotels", "places", "events"):
                    if isinstance(d.get(k), dict):
                        base[k] = d[k]
                if isinstance(d.get("explore"), dict):
                    base["explore"] = d["explore"]
                return base
        except Exception as e:
            print(f"[warn] Could not parse existing snapshot, starting fresh: {e}")
    return default_snapshot()


def http_get(path: str, params=None, timeout: int = 40):
    url = f"{WORKER_BASE}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "X-TG-Key": os.environ.get("TG_BATCH_KEY", "")})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            hit = str(resp.headers.get("X-TG-Cache") or "").upper() == "HIT"
            return resp.status, data, hit
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "ignore")[:220]
        print(f"  [http {e.code}] {path} {params or ''}: {body}")
        return e.code, None, False
    except Exception as e:
        print(f"  [err] {path} {params or ''}: {e}")
        return 0, None, False


def parse_iso_dt(s: str):
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None


def age_hours(entry, now_utc: datetime) -> float:
    if not isinstance(entry, dict):
        return 1e9
    dt = parse_iso_dt(entry.get("at", ""))
    if not dt:
        return 1e9
    return max(0.0, (now_utc - dt.astimezone(timezone.utc)).total_seconds() / 3600.0)


def is_fresh(entry, now_utc: datetime, hours: int) -> bool:
    return age_hours(entry, now_utc) < hours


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


def compact_explore_window(res: dict, d1: str, d2: str):
    dests = []
    for x in (res.get("destinations") or [])[:40]:
        fp = int(x.get("flightPrice") or 0)
        hp = int(x.get("hotelPrice") or 0)
        ap = str(x.get("ap") or "").strip().upper()
        name = str(x.get("name") or "").strip()
        if not name or fp <= 0:
            continue
        item = {
            "ap": ap,
            "name": name,
            "country": str(x.get("country") or "").strip(),
            "flightPrice": fp,
            "stops": int(x.get("stops") or 0),
            "airline": str(x.get("airline") or "").strip(),
            "durMin": int(x.get("durMin") or 0),
            "startDate": str(x.get("startDate") or d1),
            "endDate": str(x.get("endDate") or d2),
        }
        if hp > 0:
            item["hotelPrice"] = hp
        if x.get("lat") is not None and x.get("lng") is not None:
            item["lat"] = x["lat"]
            item["lng"] = x["lng"]
        dests.append(item)
    dests.sort(key=lambda r: r["flightPrice"])
    try:
        nights = max(1, (date.fromisoformat(d2) - date.fromisoformat(d1)).days)
    except Exception:
        nights = DEFAULT_NIGHTS
    return {
        "at": res.get("at") or datetime.now(timezone.utc).isoformat(),
        "dep": res.get("dep", "ICN"),
        "d1": d1,
        "d2": d2,
        "nights": nights,
        "destinations": dests,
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


def rebuild_mirrors_and_stats(snap: dict, today_str: str, months_list):
    ebd = snap.get("explore_by_date") or {}
    # Prune past departure dates
    for k in list(ebd.keys()):
        if not isinstance(ebd[k], dict) or str(k) < today_str or not ebd[k].get("destinations"):
            del ebd[k]
    snap["explore_by_date"] = dict(sorted(ebd.items()))

    # Legacy `explore` mirror -> earliest upcoming window
    keys = list(snap["explore_by_date"].keys())
    if keys:
        first_w = snap["explore_by_date"][keys[0]]
        snap["explore"] = {
            "at": first_w.get("at", ""),
            "dep": first_w.get("dep", "ICN"),
            "d1": first_w.get("d1", ""),
            "d2": first_w.get("d2", ""),
            "month": str(int(first_w["d1"][5:7])) if len(first_w.get("d1", "")) >= 7 else "",
            "destinations": first_w.get("destinations", [])[:32],
        }
    else:
        snap["explore"] = None

    # Mirror nearest upcoming fare per airport into `flights` (keeps compatibility)
    mirrored = {}
    fare_count = 0
    core_cov = {ym: set() for ym in months_list}
    latest_at = ""
    for d1, win in snap["explore_by_date"].items():
        at = str(win.get("at") or "")
        if at > latest_at:
            latest_at = at
        ym = d1[:7]
        for x in win.get("destinations") or []:
            fp = int(x.get("flightPrice") or 0)
            ap = str(x.get("ap") or "").upper()
            if fp <= 0 or not ap:
                continue
            fare_count += 1
            core = AP_TO_CORE.get(ap)
            if core and ym in core_cov:
                core_cov[ym].add(core)
            if ap not in mirrored:
                mirrored[ap] = {
                    "at": at,
                    "dep": win.get("dep", "ICN"),
                    "arr": ap,
                    "d1": x.get("startDate") or d1,
                    "d2": x.get("endDate") or win.get("d2", ""),
                    "pax": 1,
                    "lowestTotal": fp,
                    "lowestPerPax": fp,
                    "stops": int(x.get("stops") or 0),
                    "airline": x.get("airline") or "",
                    "source": "explore",
                    "best": [{"airline": x.get("airline") or "", "price": fp, "stops": int(x.get("stops") or 0)}],
                    "other": [],
                }
    # Preserve any direct `/flights` entries that are still upcoming and newer
    for ap, old in (snap.get("flights") or {}).items():
        if isinstance(old, dict) and old.get("source") != "explore" and str(old.get("d1") or "") >= today_str:
            cur = mirrored.get(ap)
            if not cur or str(old.get("at") or "") > str(cur.get("at") or ""):
                mirrored[ap] = old
    snap["flights"] = mirrored

    meta = snap["meta"]
    meta["months"] = months_list
    meta["window_count"] = len(snap["explore_by_date"])
    meta["fare_count"] = fare_count
    meta["core_coverage"] = {ym: sorted(core_cov[ym]) for ym in months_list}
    if latest_at:
        meta["flights_updated_at"] = latest_at


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="Plan calls without consuming SerpApi credits")
    ap.add_argument("--force", action="store_true", help="Ignore same-day guard")
    ap.add_argument("--max-calls", type=int, default=0, help="One-time override cap (strictly <= 20, for initial bootstrap)")
    ap.add_argument("--import-explore", action="append", default=[], help="Import an already-fetched Worker /explore JSON file (0 credits)")
    args = ap.parse_args()

    now_utc = datetime.now(timezone.utc)
    now_kst = now_utc.astimezone(KST)
    today_kst = now_kst.date()
    today_str = today_kst.isoformat()
    months_list = target_months(today_kst, MONTHS_AHEAD)

    snap = load_snapshot()
    meta = snap["meta"]

    imported = 0
    for fp_str in args.import_explore:
        p = Path(fp_str)
        if not p.exists():
            print(f"[warn] import file not found: {p}")
            continue
        raw = json.loads(p.read_text(encoding="utf-8"))
        d1 = str(raw.get("d1") or "").strip()
        d2 = str(raw.get("d2") or "").strip()
        if raw.get("ok") and len(d1) == 10 and len(d2) == 10 and raw.get("destinations"):
            win = compact_explore_window(raw, d1, d2)
            if win["destinations"]:
                snap["explore_by_date"][d1] = win
                imported += 1
                print(f"[import] explore {d1}~{d2}: {len(win['destinations'])} destinations (0 credits)")

    if meta.get("last_run_date") == today_str and not args.force and not args.dry_run:
        if imported:
            rebuild_mirrors_and_stats(snap, today_str, months_list)
            OUT_PATH.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"[skip] Already ran today ({today_str} KST). Use --force to override.")
        return 0

    st_h, health, _ = http_get("/health", timeout=10)
    if st_h != 200 or not health or not health.get("ok"):
        print("[skip] Worker /health unreachable or unhealthy; keeping prior snapshot.")
        return 0
    if not health.get("hasKey"):
        print("[skip] Worker SERPAPI_KEY secret missing; keeping prior snapshot.")
        return 0

    eps = health.get("endpoints") if isinstance(health.get("endpoints"), list) else []
    has_explore = "explore" in eps
    has_places = "places" in eps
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
    is_bootstrap = args.max_calls > 0
    if is_bootstrap:
        cap = min(BOOTSTRAP_MAX_CAP, max(1, args.max_calls))
        budget = min(cap, spendable)
    else:
        budget = min(HARD_DAILY_CAP, spendable // max(1, days_left)) if spendable > 0 else 0

    meta["account"] = {"plan": acct.get("plan", "Free Plan"), "limit": limit, "used": used, "left": left, "next_reset": next_reset}
    print(f"[info] Worker v{meta['worker_version']} (explore={has_explore}) | left={left}/{limit} (used={used}) | days_left={days_left} | budget={budget}{' [bootstrap]' if is_bootstrap else ''}")

    if left <= RESERVE or budget <= 0:
        print(f"[stop] Reserve protection active (left={left}, reserve={RESERVE}). 0 calls made.")
        if not args.dry_run and imported:
            rebuild_mirrors_and_stats(snap, today_str, months_list)
            meta["updated_at"] = now_kst.strftime("%Y-%m-%d %H:%M KST")
            OUT_PATH.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return 0

    ebd = snap["explore_by_date"]
    recent_fail = meta.get("recent_failures") if isinstance(meta.get("recent_failures"), dict) else {}
    # Prune expired failure cooldowns
    recent_fail = {
        k: v for k, v in recent_fail.items()
        if isinstance(v, str) and parse_iso_dt(v) and (now_utc - parse_iso_dt(v).astimezone(timezone.utc)).total_seconds() < FAIL_COOLDOWN_HOURS * 3600
    }
    meta["recent_failures"] = recent_fail
    all_windows = build_target_windows(today_kst, MONTHS_AHEAD)
    stale_windows = [w for w in all_windows if not is_fresh(ebd.get(w[3]), now_utc, EXPLORE_FRESH_HOURS)]
    # Missing windows first (by tier, skipping recently-failed 502 dates), then oldest stale windows
    stale_windows.sort(key=lambda w: (
        1 if w[3] in recent_fail else 0,
        0 if w[3] not in ebd else 1,
        w[0],
        -age_hours(ebd.get(w[3]), now_utc),
        w[1],
    ))

    n_place_target = 0 if is_bootstrap else (1 if (has_places and budget >= 2) else 0)
    n_exp_target = budget - n_place_target if has_explore else 0

    plan = []
    for w in stale_windows[:n_exp_target]:
        tier, off, ym, d1, d2, kind = w
        plan.append(("explore", f"{d1}~{d2}", "/explore", {"dep": "ICN", "d1": d1, "d2": d2}, d1, d2, f"T{tier}/{kind}"))

    # Spill remaining unused budget into places (max 2 extra in normal run)
    if not is_bootstrap and has_places:
        rem_places = min(n_place_target + max(0, n_exp_target - len(plan)), 3, budget - len(plan))
        cursors = meta["cursors"]
        tried = 0
        added_p = 0
        while added_p < rem_places and tried < len(PLACE_FOOD_TARGETS):
            idx = cursors["place"] % len(PLACE_FOOD_TARGETS)
            cursors["place"] = (idx + 1) % len(PLACE_FOOD_TARGETS)
            tried += 1
            cid, q = PLACE_FOOD_TARGETS[idx]
            pk = f"food:{cid}"
            if is_fresh(snap["places"].get(pk), now_utc, hours=PLACE_FRESH_HOURS):
                continue
            plan.append(("place", pk, "/places", {"q": q}, "", "", "food"))
            added_p += 1

    print(f"[plan] months={months_list[0]}..{months_list[-1]} | target_windows={len(all_windows)} (stale={len(stale_windows)}) | {len(plan)} call(s):")
    for kind, key, ep, params, _, _, tag in plan:
        print(f"  - [{tag}] {kind}:{key} -> {ep} {params}")

    if args.dry_run:
        print("[dry-run] Exiting with 0 credits consumed and no file written.")
        return 0

    calls_made = 0
    failed_calls = 0
    edge_hits = 0
    consec_exp_err = 0
    for kind, key, ep, params, d1, d2, tag in plan:
        if calls_made >= budget:
            break
        if kind == "explore" and consec_exp_err >= MAX_CONSECUTIVE_ERRORS:
            print(f"[circuit-breaker] Skipping remaining /explore calls after {consec_exp_err} consecutive failures.")
            continue
        st, data, hit = http_get(ep, params=params, timeout=45)
        if st != 200 or not data or not data.get("ok"):
            # SerpApi still bills on HTTP 200 empty-result responses wrapped as Worker 502
            if not hit and st in (502, 500, 400):
                calls_made += 1
                failed_calls += 1
            if kind == "explore":
                consec_exp_err += 1
                if d1:
                    recent_fail[d1] = now_utc.isoformat()
            if st == 429:
                print("[stop] Rate limited (429); aborting remaining calls.")
                break
            time.sleep(2.0)
            continue
        if kind == "explore":
            consec_exp_err = 0
            recent_fail.pop(d1, None)
        if hit:
            edge_hits += 1
        else:
            calls_made += 1

        if kind == "explore":
            win = compact_explore_window(data, d1, d2)
            if win["destinations"]:
                snap["explore_by_date"][d1] = win
                cores = sorted({AP_TO_CORE[x["ap"]] for x in win["destinations"] if x.get("ap") in AP_TO_CORE})
                print(f"  [ok] [{tag}] explore {d1}~{d2}: {len(win['destinations'])} cities (core {len(cores)}/13: {','.join(cores)}) hit={hit}")
            else:
                print(f"  [empty] [{tag}] explore {d1}~{d2}: 0 priced destinations (hit={hit})")
        elif kind == "place":
            cp = compact_places(data)
            snap["places"][key] = cp
            print(f"  [ok] place {key}: {len(cp['places'])} places (hit={hit})")
        time.sleep(2.0)

    prune_old(snap["hotels"], now_utc)
    prune_old(snap["places"], now_utc)
    prune_old(snap["events"], now_utc)
    rebuild_mirrors_and_stats(snap, today_str, months_list)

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
    if calls_made > 0 or edge_hits > 0:
        meta["last_run_date"] = today_str
    meta["calls_made"] = calls_made
    meta["failed_calls"] = failed_calls
    meta["edge_hits"] = edge_hits
    meta["daily_cap"] = HARD_DAILY_CAP
    meta["reserve"] = RESERVE
    meta["schedule"] = f"매일 07:13 KST 자동 (일 최대 {HARD_DAILY_CAP}회 · 6개월 항공 우선 · 예비 {RESERVE}회 보호)"

    OUT_PATH.write_text(json.dumps(snap, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[done] Saved {OUT_PATH.name} ({OUT_PATH.stat().st_size:,} bytes) | windows={meta['window_count']} | fares={meta['fare_count']} | calls={calls_made} (hits={edge_hits}) | left={meta['account']['left']}")
    for ym in months_list:
        cc = meta["core_coverage"].get(ym, [])
        print(f"  {ym}: core {len(cc)}/13 {cc}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
