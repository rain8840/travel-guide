import json
import math
import re
import shutil
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
SRC_DIR = ROOT / "src"
DIST_DIR = ROOT / "dist"


def make_png_icon(path: Path, size: int):
    """Generate a crisp rounded-square gradient app icon PNG without external dependencies."""
    raw = bytearray()
    r_corner = size * 0.22
    cx = cy = size / 2.0

    for y in range(size):
        raw.append(0)  # filter type 0
        for x in range(size):
            # Rounded square alpha mask
            dx = max(0.0, abs(x + 0.5 - cx) - (size / 2.0 - r_corner))
            dy = max(0.0, abs(y + 0.5 - cy) - (size / 2.0 - r_corner))
            dist = math.hypot(dx, dy)
            if dist > r_corner + 0.8:
                raw.extend((0, 0, 0, 0))
                continue
            alpha = 255 if dist <= r_corner - 0.8 else int(max(0, min(255, (r_corner + 0.8 - dist) / 1.6 * 255)))

            # Diagonal blue-to-cyan gradient (#2563eb -> #06b6d4)
            t = (x + y) / (2.0 * size)
            r = int(37 + (6 - 37) * t)
            g = int(99 + (182 - 99) * t)
            b = int(235 + (212 - 235) * t)

            # White compass/plane emblem in center (normalized -1..1)
            nx = (x + 0.5 - cx) / (size * 0.34)
            ny = (y + 0.5 - cy) / (size * 0.34)
            # Rotate 45 deg for sleek airplane/compass needle shape
            rx = (nx + ny) * 0.7071
            ry = (-nx + ny) * 0.7071
            in_diamond = (abs(rx) * 1.15 + abs(ry) * 2.2 <= 1.0) or (abs(ry) * 1.15 + abs(rx) * 2.2 <= 1.0)
            in_ring = 0.78 <= math.hypot(nx, ny) <= 0.94
            if in_diamond or in_ring:
                r, g, b = 255, 255, 255

            raw.extend((r, g, b, alpha))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def build():
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    seed = json.loads((DATA_DIR / "seed_20261204.json").read_text(encoding="utf-8"))
    climate_raw = json.loads((DATA_DIR / "climate_1991_2020.json").read_text(encoding="utf-8"))
    ovs_food_raw = json.loads((DATA_DIR / "overseas_food_20261216.json").read_text(encoding="utf-8"))
    ovs_spots_raw = json.loads((DATA_DIR / "overseas_spots_20261216.json").read_text(encoding="utf-8"))
    dom_curated = json.loads((DATA_DIR / "domestic_curated_20261216.json").read_text(encoding="utf-8"))
    dom_seasons = json.loads((DATA_DIR / "domestic_seasons_20261216.json").read_text(encoding="utf-8"))
    dom_spots_path = DATA_DIR / "domestic_spots_20261216.json"
    dom_spots = json.loads(dom_spots_path.read_text(encoding="utf-8")) if dom_spots_path.exists() else {"meta": {}, "cities": {}}
    jeju_rental_path = DATA_DIR / "jeju_rental_20261216.json"
    jeju_rental = json.loads(jeju_rental_path.read_text(encoding="utf-8")) if jeju_rental_path.exists() else {}
    world_cat_path = DATA_DIR / "world_catalog.json"
    world_catalog = json.loads(world_cat_path.read_text(encoding="utf-8")) if world_cat_path.exists() else []
    ovs_costs = json.loads((DATA_DIR / "overseas_costs_20261216.json").read_text(encoding="utf-8"))

    hotels_path = DATA_DIR / "overseas_hotels_live.json"
    ovs_hotels = json.loads(hotels_path.read_text(encoding="utf-8")) if hotels_path.exists() else {"meta": {}, "cities": {}}
    dom_hotels_path = DATA_DIR / "domestic_hotels_live.json"
    dom_hotels = json.loads(dom_hotels_path.read_text(encoding="utf-8")) if dom_hotels_path.exists() else {"meta": {}, "by_key": {}, "extra_value": {}}
    extras_path = DATA_DIR / "travel_extras.json"
    travel_extras = json.loads(extras_path.read_text(encoding="utf-8")) if extras_path.exists() else {}
    ttang_path = DATA_DIR / "ttang_flights_live.json"
    ttang_flights = json.loads(ttang_path.read_text(encoding="utf-8")) if ttang_path.exists() else {"meta": {}, "deals": []}
    ttang_hist_path = DATA_DIR / "ttang_history.json"
    ttang_history = json.loads(ttang_hist_path.read_text(encoding="utf-8")) if ttang_hist_path.exists() else {"meta": {}, "k": {}, "ended": [], "routes": {}, "log": []}
    serp_path = DATA_DIR / "serpapi_snapshot.json"
    serp_snap = json.loads(serp_path.read_text(encoding="utf-8")) if serp_path.exists() else {"meta": {}, "flights": {}, "hotels": {}, "places": {}, "events": {}, "explore": None}
    yeogi_path = DATA_DIR / "yeogi_live.json"
    yeogi_live = json.loads(yeogi_path.read_text(encoding="utf-8")) if yeogi_path.exists() else {"meta": {}, "by_id": {}}

    stay_ko_path = DATA_DIR / "stay_ko.json"
    seed["stay_ko"] = json.loads(stay_ko_path.read_text(encoding="utf-8")) if stay_ko_path.exists() else {}
    seed["climate"] = climate_raw["cities"]
    seed["climate_meta"] = climate_raw["meta"]
    seed["ovs_food"] = ovs_food_raw["cities"]
    seed["ovs_food_meta"] = ovs_food_raw["meta"]
    seed["ovs_spots"] = ovs_spots_raw["cities"]
    seed["ovs_spots_meta"] = ovs_spots_raw["meta"]
    seed["ovs_costs"] = ovs_costs["cities"]
    seed["ovs_costs_meta"] = ovs_costs["meta"]
    seed["ovs_hotels"] = ovs_hotels.get("cities", {})
    seed["ovs_hotels_meta"] = ovs_hotels.get("meta", {})
    seed["ovs_hotels_samples"] = ovs_hotels.get("samples_by_win", {})
    seed["dom_hotels_live"] = dom_hotels
    seed["travel_extras"] = travel_extras
    seed["ttang_flights"] = ttang_flights
    seed["ttang_history"] = ttang_history
    seed["dom_curated"] = dom_curated
    seed["dom_seasons"] = dom_seasons
    seed["dom_spots"] = dom_spots.get("cities", {})
    seed["dom_spots_meta"] = dom_spots.get("meta", {})
    fill_path = DATA_DIR / "domestic_fill.json"
    seed["dom_fill"] = json.loads(fill_path.read_text(encoding="utf-8"))["cities"] if fill_path.exists() else {}
    xy_path = DATA_DIR / "place_xy.json"
    seed["place_xy"] = json.loads(xy_path.read_text(encoding="utf-8"))["xy"] if xy_path.exists() else {}
    ap_path = DATA_DIR / "airports_xy.json"
    seed["airports_xy"] = json.loads(ap_path.read_text(encoding="utf-8"))["xy"] if ap_path.exists() else {}
    hours_path = DATA_DIR / "open_hours.json"
    seed["open_hours"] = json.loads(hours_path.read_text(encoding="utf-8"))["hours"] if hours_path.exists() else {}
    seed["jeju_rental"] = jeju_rental
    # 전국 시·군 검색 목록(scripts/build_kr_towns.js)
    kr_towns_path = DATA_DIR / "kr_towns.json"
    if kr_towns_path.exists():
        world_catalog = world_catalog + json.loads(kr_towns_path.read_text(encoding="utf-8"))
    seed["world_catalog"] = world_catalog
    # 홈 추천 목록 자료(scripts/build_rec_meta.py)
    rec_path = DATA_DIR / "rec_meta.json"
    seed["rec_meta"] = json.loads(rec_path.read_text(encoding="utf-8"))["p"] if rec_path.exists() else {}
    seed["serpapi_snapshot"] = serp_snap
    seed["yeogi_live"] = yeogi_live

    # Expand each domestic winter theme from 3 -> 5 regions (including wellness/healing spots)
    extra_regs = dom_curated.get("extra_regions", {})
    additions = dom_curated.get("theme_additions", {})
    for th in seed.get("themes", []):
        tid = th.get("id")
        if tid == "relax":
            th["sub"] = "온천·바다·심신휴양지에서 온전히 쉬어가기"
        existing_r = {r.get("r") for r in th.get("regions", [])}
        for add in additions.get(tid, []):
            if add["r"] not in existing_r:
                item = {k: v for k, v in add.items() if k != "prepend"}
                if add["r"] in extra_regs:
                    item.setdefault("act", extra_regs[add["r"]].get("act", []))
                    item.setdefault("park", extra_regs[add["r"]].get("park", []))
                if add.get("prepend"):
                    th["regions"].insert(0, item)
                else:
                    th["regions"].append(item)
                existing_r.add(add["r"])

    template = (SRC_DIR / "template.html").read_text(encoding="utf-8")
    css_raw = (SRC_DIR / "styles.css").read_text(encoding="utf-8")
    # Safe CSS minification for smaller inline HTML payload (strips comments & excess whitespace)
    css = re.sub(r"/\*[\s\S]*?\*/", "", css_raw)
    css = re.sub(r"\s*([{}:;,>~])\s*", r"\1", css)
    css = re.sub(r";}", "}", css)
    css = re.sub(r"\s{2,}", " ", css).strip()
    js = (SRC_DIR / "app.js").read_text(encoding="utf-8")

    data_json = json.dumps(seed, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    html = (
        template
        .replace("/*__INLINE_CSS__*/", css)
        .replace("/*__INLINE_DATA__*/", data_json)
        .replace("/*__INLINE_JS__*/", js)
    )

    out_html = DIST_DIR / "index.html"
    out_html.write_text(html, encoding="utf-8")
    shutil.copy2(out_html, DIST_DIR / "travel-guide.html")

    # Copy PWA assets & generate PNG icons
    for fname in ("manifest.webmanifest", "sw.js", "icon.svg"):
        shutil.copy2(SRC_DIR / fname, DIST_DIR / fname)
    # Copy lazy-loaded regional world guide shards (Wikivoyage + ko.Wikipedia)
    wg_src = DATA_DIR / "world_guides"
    wg_dst = DIST_DIR / "world_guides"
    if wg_src.exists():
        wg_dst.mkdir(parents=True, exist_ok=True)
        food_idx = []
        for jf in sorted(wg_src.glob("*.json")):
            if jf.name.endswith("_idx.json"):
                continue
            shutil.copy2(jf, wg_dst / jf.name)
            try:
                shard_data = json.loads(jf.read_text(encoding="utf-8"))
                for cid, rec in (shard_data.get("cities") or {}).items():
                    for f in (rec.get("fd") or []):
                        name = str(f.get("n") or "").strip()
                        if not name or len(name) > 60:  # 설명문이 이름에 섞인 항목 제외
                            continue
                        row = [cid, name, str(f.get("a") or "")[:28], str(f.get("t") or "M"), str(f.get("d") or "")[:90]]
                        if f.get("en"):  # 원래 이름으로도 찾게 한다
                            row.append(str(f["en"])[:60])
                        food_idx.append(row)
            except Exception:
                pass
        (wg_dst / "food_idx.json").write_text(
            json.dumps(food_idx, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    make_png_icon(DIST_DIR / "icon-192.png", 192)
    make_png_icon(DIST_DIR / "icon-512.png", 512)

    live_js = DIST_DIR / "live.js"
    if not live_js.exists():
        live_js.write_text(
            "// Auto-refresh override slot (window.__LIVE = {meta:{at,months}, fares, wk:{p,meta}})\n"
            "// Leave undefined to use embedded verified dataset.\n",
            encoding="utf-8",
        )

    print(f"Built PWA bundle in {DIST_DIR}:")
    for p in sorted(DIST_DIR.iterdir()):
        print(f"  - {p.name} ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
