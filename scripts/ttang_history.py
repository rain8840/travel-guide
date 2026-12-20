"""
Seat & price tracker for verified clearance deals ("좌석·가격 추적").

Called by fetch_ttang_flights.py after every successful collection run. It never
talks to the network; it only compares the run that was just collected with the
previous runs stored in data/ttang_track_state.json.

Files
  data/ttang_track_state.json  private tracker state (every verified row of every
                               detail table we observed). NOT embedded in the app.
  data/ttang_history.json      compact summary embedded into the app by build.py:
                               first-seen time and seat/price change points of the
                               showcased deals, rows that ended, per-route lowest
                               price series and per-run counters.

Accuracy rules (the app must never claim more than these two snapshots prove)
  * A row is reported as ENDED only when the very same detail table (masterId +
    gubun) was observed again within 30 hours and that date pair is no longer
    listed with a confirmed seat count. A table we did not re-observe (candidate
    list churn, rate limit, parse returning zero rows) proves nothing, so its
    rows are carried forward untouched.
  * "First seen" is unknown (0) for everything that already existed when full
    tracking started. Only rows that appear afterwards get a first-seen time.
  * Snapshots replayed from git history hold only the showcased subset, so they
    can set first-shown times and price series but never produce ENDED events.

Times are stored as minutes since the Unix epoch (UTC).
"""

import json
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_PATH = ROOT / "data" / "ttang_flights_live.json"
STATE_PATH = ROOT / "data" / "ttang_track_state.json"
HIST_PATH = ROOT / "data" / "ttang_history.json"

KST = timezone(timedelta(hours=9))
AT_RE = re.compile(r"(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})")
MID_RE = re.compile(r"[?&]masterId=([^&]+)")
GUBUN_RE = re.compile(r"[?&]gubun=([A-Za-z]+)")

MAX_CHANGE_POINTS = 6          # per row, most recent kept
ENDED_MAX_GAP_MIN = 30 * 60    # a table must be re-observed within 30h to prove a row ended
ENDED_KEEP_MIN = 72 * 60       # ended rows stay in the app summary for 72h
ENDED_PER_RUN = 20             # cheapest ended rows kept per run
ENDED_MAX = 60
ROUTE_POINTS_MAX = 60
RUN_LOG_MAX = 60
MASTER_IDLE_DROP_MIN = 14 * 24 * 60


def to_min(at_str: str) -> int:
    """'2026-12-18 18:03 KST' -> minutes since epoch."""
    m = AT_RE.search(at_str or "")
    if not m:
        raise ValueError(f"bad collection time: {at_str!r}")
    y, mo, d, hh, mm = (int(x) for x in m.groups())
    return int(datetime(y, mo, d, hh, mm, tzinfo=KST).timestamp() // 60)


def kst_date(at_min: int) -> str:
    return datetime.fromtimestamp(at_min * 60, KST).strftime("%Y-%m-%d")


def master_key(url: str) -> str:
    m = MID_RE.search(url or "")
    g = GUBUN_RE.search(url or "")
    if not m or not g:
        return ""
    return f"{m.group(1)}|{g.group(1).upper()}"


def norm(d: dict):
    """Accepts a full collector record or a compact app row; returns one shape."""
    mk = master_key(d.get("url", ""))
    d1 = d.get("dep_d") or d.get("d1")
    d2 = d.get("ret_d") or d.get("d2")
    seats = d.get("seats", d.get("s"))
    price = d.get("price", d.get("p"))
    if not mk or not d1 or not d2 or seats is None or price is None:
        return None
    return {
        "mk": mk,
        "dk": f"{d1}|{d2}",
        "d1": d1,
        "d2": d2,
        "s": int(seats),
        "p": int(price),
        "dep": d.get("dep", ""),
        "dep_ko": d.get("dep_ko", ""),
        "arr": d.get("arr", ""),
        "city": d.get("city", ""),
        "air": d.get("air", ""),
        "app": d.get("app") or "",
    }


def empty_state() -> dict:
    return {"v": 1, "since": 0, "at": 0, "full_from": 0, "runs": 0, "m": {}, "routes": {}, "ended": [], "log": []}


def load_state(path: Path = STATE_PATH) -> dict:
    try:
        st = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(st, dict) and st.get("v") == 1 and isinstance(st.get("m"), dict):
            for k, v in empty_state().items():
                st.setdefault(k, v)
            return st
    except Exception:
        pass
    return empty_state()


def apply_run(state: dict, rows: list, at_min: int, full: bool = True) -> dict:
    """Fold one collection run into the tracker state. Returns the run counters."""
    if state["at"] and at_min <= state["at"]:
        return {}  # same or older run: nothing to learn
    today = kst_date(at_min)
    first_run = state["runs"] == 0
    first_full = full and not state["full_from"]

    cur = {}
    for r in rows:
        if not r:
            continue
        slot = cur.setdefault(r["mk"], {})
        prev = slot.get(r["dk"])
        if prev is None or r["p"] < prev["p"] or (r["p"] == prev["p"] and r["s"] > prev["s"]):
            slot[r["dk"]] = r

    cnt = {"new": 0, "seat_dn": 0, "seat_up": 0, "price_dn": 0, "price_up": 0, "ended": 0, "rows": 0}
    ended_now = []
    for mk, table in cur.items():
        mst = state["m"].setdefault(mk, {"fo": 0, "seen": 0, "i": [], "r": {}})
        any_row = next(iter(table.values()))
        mst["i"] = [any_row["dep"], any_row["dep_ko"], any_row["arr"], any_row["city"], any_row["air"], any_row["app"]]
        prev_full = mst.get("fo", 0)

        if full:
            provable = bool(prev_full) and (at_min - prev_full) <= ENDED_MAX_GAP_MIN
            for dk in [k for k in mst["r"] if k not in table]:
                row = mst["r"].pop(dk)
                d1, d2 = dk.split("|")
                if provable and d1 >= today and row["h"]:
                    last = row["h"][-1]
                    ended_now.append({
                        "t1": at_min, "t0": row["l"], "f": row["f"], "mk": mk,
                        "d1": d1, "d2": d2, "s": last[1], "p": last[2],
                        "dep": mst["i"][0], "dep_ko": mst["i"][1], "arr": mst["i"][2],
                        "city": mst["i"][3], "air": mst["i"][4], "app": mst["i"][5],
                    })

        for dk, r in table.items():
            cnt["rows"] += 1
            row = mst["r"].get(dk)
            if row is None:
                known_before = first_run or first_full
                mst["r"][dk] = {"f": 0 if known_before else at_min, "l": at_min, "h": [[at_min, r["s"], r["p"]]]}
                if not known_before:
                    cnt["new"] += 1
                continue
            last = row["h"][-1]
            if r["s"] != last[1] or r["p"] != last[2]:
                if r["s"] < last[1]:
                    cnt["seat_dn"] += 1
                elif r["s"] > last[1]:
                    cnt["seat_up"] += 1
                if r["p"] < last[2]:
                    cnt["price_dn"] += 1
                elif r["p"] > last[2]:
                    cnt["price_up"] += 1
                row["h"].append([at_min, r["s"], r["p"]])
                row["h"] = row["h"][-MAX_CHANGE_POINTS:]
            row["l"] = at_min

        mst["seen"] = at_min
        if full:
            mst["fo"] = at_min

    # Housekeeping: departed rows and long-idle empty tables
    for mk in list(state["m"]):
        mst = state["m"][mk]
        for dk in [k for k in mst["r"] if k.split("|")[0] < today]:
            mst["r"].pop(dk)
        if not mst["r"] and (at_min - mst.get("seen", 0)) > MASTER_IDLE_DROP_MIN:
            state["m"].pop(mk)

    # Per-route lowest price (piecewise-constant series: one point per change)
    route_min = {}
    for table in cur.values():
        for r in table.values():
            rk = f"{r['dep']}|{r['arr']}"
            if rk not in route_min or r["p"] < route_min[rk]:
                route_min[rk] = r["p"]
    for rk, p in route_min.items():
        series = state["routes"].setdefault(rk, [])
        if not series or series[-1][1] != p:
            series.append([at_min, p])
            del series[:-ROUTE_POINTS_MAX]

    ended_now.sort(key=lambda e: (e["p"], e["d1"]))
    cnt["ended"] = len(ended_now)
    state["ended"] = [e for e in state["ended"] if at_min - e["t1"] <= ENDED_KEEP_MIN]
    state["ended"] = (ended_now[:ENDED_PER_RUN] + state["ended"])[:ENDED_MAX]

    state["log"].append([at_min, 1 if full else 0, cnt["rows"], cnt["new"], cnt["seat_dn"], cnt["price_dn"], cnt["price_up"], cnt["ended"]])
    del state["log"][:-RUN_LOG_MAX]
    if not state["since"]:
        state["since"] = at_min
    if first_full:
        state["full_from"] = at_min
    state["at"] = at_min
    state["runs"] += 1
    return cnt


def build_history(state: dict, showcased: list) -> dict:
    """Compact, app-facing summary for the deals currently shown in the app."""
    keys = {}
    for r in showcased:
        if not r:
            continue
        row = state["m"].get(r["mk"], {}).get("r", {}).get(r["dk"])
        if not row:
            continue
        if row["f"] or len(row["h"]) > 1:
            keys[f"{r['mk']}|{r['dk']}"] = [row["f"], row["h"]]
    return {
        "meta": {
            "v": 1,
            "at": state["at"],
            "since": state["since"],
            "full_from": state["full_from"],
            "runs": state["runs"],
        },
        "k": keys,
        "ended": [
            [e["t1"], e["t0"], e["f"], e["dep_ko"], e["city"], e["air"], e["d1"], e["d2"], e["s"], e["p"], e["app"], e["dep"], e["arr"]]
            for e in state["ended"]
        ],
        "routes": state["routes"],
        "log": state["log"],
    }


def write_json(path: Path, obj: dict):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def update_from_run(full_deals: list, compact_rows: list, meta: dict,
                    state_path: Path = STATE_PATH, hist_path: Path = HIST_PATH) -> dict:
    """Entry point used by the collector."""
    at_min = to_min(meta.get("at", ""))
    state = load_state(state_path)
    cnt = apply_run(state, [norm(d) for d in full_deals], at_min, full=True)
    hist = build_history(state, [norm(d) for d in compact_rows])
    write_json(state_path, state)
    write_json(hist_path, hist)
    tracked = sum(len(m["r"]) for m in state["m"].values())
    print(f"History: tracked={tracked} rows in {len(state['m'])} tables | run counters={cnt} | app keys={len(hist['k'])} ended={len(hist['ended'])}")
    return cnt


def seed_from_git(state_path: Path = STATE_PATH, hist_path: Path = HIST_PATH):
    """One-off local bootstrap: replay showcased snapshots kept in git history."""
    rel = "data/ttang_flights_live.json"
    revs = subprocess.run(["git", "log", "--format=%H", "--reverse", "--", rel],
                          cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    state = empty_state()
    last_rows = []
    used = 0
    for rev in revs:
        raw = subprocess.run(["git", "show", f"{rev}:{rel}"], cwd=ROOT, capture_output=True, check=True).stdout
        try:
            snap = json.loads(raw.decode("utf-8"))
            at_min = to_min(snap["meta"]["at"])
        except Exception as e:
            print(f"skip {rev[:7]}: {e}")
            continue
        if snap["meta"].get("stale"):
            continue
        rows = [norm(d) for d in snap.get("deals", [])]
        if apply_run(state, rows, at_min, full=False):
            last_rows = rows
            used += 1
    if LIVE_PATH.exists():
        live = json.loads(LIVE_PATH.read_text(encoding="utf-8"))
        rows = [norm(d) for d in live.get("deals", [])]
        if apply_run(state, rows, to_min(live["meta"]["at"]), full=False):
            used += 1
        last_rows = rows
    write_json(state_path, state)
    hist = build_history(state, last_rows)
    write_json(hist_path, hist)
    print(f"Seeded from {used} snapshots: tables={len(state['m'])} app keys={len(hist['k'])} routes={len(hist['routes'])}")


if __name__ == "__main__":
    if "--seed-from-git" in sys.argv:
        seed_from_git()
    else:
        print("usage: python scripts/ttang_history.py --seed-from-git")
