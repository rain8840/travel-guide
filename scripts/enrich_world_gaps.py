"""One-time / repeatable gap-filler for data/world_guides/*.json (0 SerpApi credits).

Targets catalog cities where stays < 4 or foods < 5, using strictly free,
keyless, verified public sources:
  1. English Wikivoyage subpages/districts (CC BY-SA 4.0)
  2. Japanese Wikivoyage for JP cities (CC BY-SA 4.0)
  3. OpenStreetMap Nominatim bounded viewbox (ODbL, polite >=1.15s delay, extratags=1)

Never fabricates prices, ratings, or names. Marks OSM-sourced entries with `s: "osm"`.
"""
import json
import math
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAT_PATH = ROOT / "data" / "world_catalog.json"
WG_DIR = ROOT / "data" / "world_guides"
UA = "TravelGuidePWA/5.4 (https://rain8840.github.io/travel-guide/; personal-noncommercial)"

BAD_NAME_RE = re.compile(
    r"dog\s*meat|보신탕|개고기|영양탕|love\s*hotel|러브호텔|성인|adult|casino|카지노|병원|hospital|school|학교|church|교회|temple|mart$|마트$|편의점|gs25|cu$|세븐일레븐|7-eleven|emart24|parking|주차장|bank|은행|police|경찰",
    re.I,
)

EXTRA_WV_PAGES = {
    "frankfurt": ["Frankfurt/Innenstadt", "Frankfurt/Bahnhofsviertel", "Frankfurt/Sachsenhausen"],
    "malta": ["Valletta", "Sliema", "St. Julian's"],
    "cinque-terre": ["Monterosso", "Vernazza", "Manarola", "Riomaggiore"],
    "fiji": ["Nadi", "Suva", "Denarau Island"],
}

CUISINE_KO = {
    "korean": "한식", "japanese": "일식", "ramen": "라멘", "sushi": "스시",
    "noodle": "면요리", "soba": "소바", "udon": "우동", "chinese": "중식",
    "italian": "이탈리안", "pizza": "피자", "pasta": "파스타", "french": "프렌치",
    "german": "독일식", "regional": "향토요리", "seafood": "해산물", "fish": "생선·회",
    "steak_house": "스테이크", "barbecue": "바베큐·구이", "grill": "그릴",
    "burger": "버거", "chicken": "치킨", "coffee_shop": "카페", "cafe": "카페",
    "bakery": "베이커리", "asian": "아시안", "thai": "태국식", "vietnamese": "베트남식",
    "indian": "인도식", "mexican": "멕시칸", "international": "인터내셔널",
    "izakaya": "이자카야", "curry": "카레", "local": "로컬식당", "soup": "국물요리",
}


def norm_key(s: str) -> str:
    return re.sub(r"[^a-z0-9가-힣ぁ-んァ-ン一-龥]", "", (s or "").lower())


def dist_km(la1, ln1, la2, ln2):
    r = 6371.0
    p1, p2 = math.radians(la1), math.radians(la2)
    dp, dl = math.radians(la2 - la1), math.radians(ln2 - ln1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def get_json(url: str, timeout: int = 12):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko,en;q=0.8"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        print(f"    [warn] {url[:70]} -> {e}")
        return None


def clean_wiki(text: str, max_len: int = 120) -> str:
    if not text:
        return ""
    s = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\[https?://[^\s\]]+\s+([^\]]+)\]", r"\1", s)
    s = re.sub(r"\[https?://[^\s\]]+\]", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", s)
    s = s.replace("'''", "").replace("''", "")
    s = re.sub(r"\s+", " ", s).strip(" \t\r\n·-,;:")
    return (s[: max_len - 1].rstrip(".,;:- ") + "…") if len(s) > max_len else s


def parse_wv(wt: str, clat: float, clng: float, max_km: float = 40.0):
    secs = []
    for m in re.finditer(r"^(={2,3})\s*([^=\n]+?)\s*\1\s*$", wt, flags=re.M):
        secs.append((m.start(), len(m.group(1)), m.group(2).strip().lower()))

    def sec_at(pos):
        h2 = h3 = ""
        for sp, lv, t in secs:
            if sp > pos:
                break
            if lv == 2:
                h2, h3 = t, ""
            else:
                h3 = t
        return h2, h3

    def tier_of(h3):
        if re.search(r"splurge|luxury|expensive|upscale|高級|ラグジュアリー", h3, re.I):
            return "L"
        if re.search(r"budget|cheap|backpacker|inexpensive|安宿|格安|安め", h3, re.I):
            return "V"
        return "M"

    foods, stays = [], []
    n = len(wt)
    for m in re.finditer(r"\{\{\s*(eat|drink|sleep|listing)\s*\|", wt, flags=re.I):
        tname = m.group(1).lower()
        i = m.end()
        depth = 2
        while i < n and depth > 0:
            if wt[i : i + 2] == "{{":
                depth += 2
                i += 2
            elif wt[i : i + 2] == "}}":
                depth -= 2
                i += 2
            else:
                i += 1
        if depth != 0:
            continue
        inner = wt[m.end() : i - 2]
        params = {}
        buf, bd, cd = [], 0, 0
        j = 0
        while j < len(inner):
            c2 = inner[j : j + 2]
            if c2 == "[[":
                bd += 1; buf.append(c2); j += 2
            elif c2 == "]]" and bd > 0:
                bd -= 1; buf.append(c2); j += 2
            elif c2 == "{{":
                cd += 1; buf.append(c2); j += 2
            elif c2 == "}}" and cd > 0:
                cd -= 1; buf.append(c2); j += 2
            elif inner[j] == "|" and bd == 0 and cd == 0:
                part = "".join(buf)
                if "=" in part:
                    k, v = part.split("=", 1)
                    params[k.strip().lower()] = v.strip()
                buf = []; j += 1
            else:
                buf.append(inner[j]); j += 1
        part = "".join(buf)
        if "=" in part:
            k, v = part.split("=", 1)
            params[k.strip().lower()] = v.strip()

        name = clean_wiki(params.get("name", ""), 70)
        if len(name) < 2 or BAD_NAME_RE.search(name):
            continue
        h2, h3 = sec_at(m.start())
        pt = params.get("type", "").lower()
        if tname in ("eat", "drink") or pt in ("eat", "drink") or re.search(r"eat|drink|食べる|飲む", h2):
            kind = "fd"
        elif tname == "sleep" or pt == "sleep" or re.search(r"sleep|stay|泊まる", h2):
            kind = "st"
        else:
            continue
        it = {"n": name, "t": tier_of(h3)}
        alt = clean_wiki(params.get("alt", ""), 40)
        if alt and alt.lower() != name.lower():
            it["a"] = alt
        try:
            fla = float(params.get("lat", ""))
            fln = float(params.get("long") or params.get("lon") or "")
            if dist_km(clat, clng, fla, fln) <= max_km:
                it["la"] = round(fla, 4)
                it["ln"] = round(fln, 4)
        except Exception:
            pass
        d = clean_wiki(params.get("content", ""), 130)
        if d:
            it["d"] = d
        pr = clean_wiki(params.get("price", ""), 26)
        if pr:
            it["p"] = pr
        hr = clean_wiki(params.get("hours", ""), 42)
        if hr:
            it["h"] = hr
        ad = clean_wiki(params.get("address") or params.get("directions") or "", 60)
        if ad:
            it["ad"] = ad
        u = params.get("url", "").strip()
        if re.match(r"^https?://\S{4,140}$", u):
            it["u"] = u
        (foods if kind == "fd" else stays).append(it)
    return stays, foods


def fetch_wv_page(lang: str, title: str, clat: float, clng: float):
    u = f"https://{lang}.wikivoyage.org/w/api.php?action=parse&page={urllib.parse.quote(title)}&prop=wikitext&redirects=1&format=json"
    d = get_json(u, 12)
    wt = (d or {}).get("parse", {}).get("wikitext", {}).get("*", "")
    if not wt:
        return [], []
    return parse_wv(wt, clat, clng)


def fetch_nominatim_pois(kind: str, clat: float, clng: float, delta: float = 0.08, cc: str = ""):
    # viewbox: left,top,right,bottom (lon_min, lat_max, lon_max, lat_min)
    vb = f"{clng - delta:.4f},{clat + delta:.4f},{clng + delta:.4f},{clat - delta:.4f}"
    queries = (
        ["hotel", "resort", "guest house"] if kind == "st" else ["restaurant", "cafe"]
    )
    if cc == "KR":
        queries = ["호텔", "리조트", "펜션", "hotel"] if kind == "st" else ["식당", "restaurant", "횟집", "카페"]
    out = []
    seen = set()
    for q in queries:
        time.sleep(1.15)
        u = (
            "https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1"
            f"&bounded=1&viewbox={vb}&limit=12&q={urllib.parse.quote(q)}"
        )
        rows = get_json(u, 12) or []
        if not isinstance(rows, list):
            continue
        for r in rows:
            cls = str(r.get("category") or r.get("class") or "")
            tp = str(r.get("type") or "")
            if kind == "st" and not (cls == "tourism" and tp in ("hotel", "resort", "guest_house", "motel", "hostel", "chalet", "apartment")):
                continue
            if kind == "fd" and not (cls == "amenity" and tp in ("restaurant", "cafe", "fast_food", "pub", "bar", "food_court")):
                continue
            name = str(r.get("name") or "").strip()
            if len(name) < 2 or BAD_NAME_RE.search(name):
                continue
            nk = norm_key(name)
            if not nk or nk in seen:
                continue
            seen.add(nk)
            et = r.get("extratags") or {}
            addr = r.get("address") or {}
            try:
                la = round(float(r["lat"]), 4)
                ln = round(float(r["lon"]), 4)
            except Exception:
                continue
            if dist_km(clat, clng, la, ln) > 25:
                continue
            it = {"n": name[:68], "la": la, "ln": ln, "s": "osm"}
            if kind == "st":
                stars = 0
                try:
                    stars = int(re.sub(r"[^0-9]", "", str(et.get("stars") or "0"))[:1] or 0)
                except Exception:
                    stars = 0
                if stars >= 5 or re.search(r"grand|그랜드|파라다이스|신라|롯데|하얏트|메리어트|인터컨티|리조트|소노|한화|라마다|스탠포드|힐튼|resort|hilton|marriott|hyatt|kempinski", name, re.I):
                    it["t"] = "L" if (stars >= 5 or re.search(r"파라다이스|신라|하얏트|메리어트|소노캄|그랜드|hilton|marriott|hyatt|kempinski|steigenberger", name, re.I)) else "M"
                elif tp in ("hostel", "motel") or re.search(r"게스트하우스|guesthouse|hostel|모텔|여관|민박", name, re.I):
                    it["t"] = "V"
                else:
                    it["t"] = "M"
                tp_ko = {"hotel": "호텔", "resort": "리조트", "guest_house": "게스트하우스·펜션", "motel": "모텔·숙박", "hostel": "호스텔", "chalet": "산장·독채", "apartment": "레지던스"}.get(tp, "숙소")
                desc_parts = [f"{stars}성급" if stars else "", tp_ko]
                it["d"] = " · ".join([x for x in desc_parts if x]) + " (OpenStreetMap)"
            else:
                it["t"] = "V" if tp in ("fast_food", "cafe", "food_court") else "M"
                c_raw = str(et.get("cuisine") or "").lower().replace(";", ",")
                c_tags = [CUISINE_KO.get(x.strip(), x.strip()) for x in c_raw.split(",") if x.strip()][:2]
                if not c_tags and tp == "cafe":
                    c_tags = ["카페"]
                if not c_tags:
                    c_tags = ["음식점"]
                it["d"] = " · ".join(c_tags) + " (OpenStreetMap)"
            if et.get("opening_hours"):
                it["h"] = str(et["opening_hours"])[:42]
            ad_parts = [addr.get("suburb") or addr.get("borough") or addr.get("town") or addr.get("village") or "", addr.get("road") or ""]
            ad = " ".join([x for x in ad_parts if x]).strip()
            if ad:
                it["ad"] = ad[:58]
            if et.get("website") and re.match(r"^https?://", str(et["website"])):
                it["u"] = str(et["website"])[:138]
            out.append(it)
        if len(out) >= 7:
            break
    # Prefer entries with cuisine/hours/address
    out.sort(key=lambda x: (1 if x.get("h") else 0) + (1 if x.get("ad") else 0) + (1 if "음식점" not in x.get("d", "") else 0), reverse=True)
    return out


def merge_unique(existing, incoming, limit=10):
    seen = {norm_key(x.get("n", "")) for x in existing}
    res = list(existing)
    for it in incoming:
        nk = norm_key(it.get("n", ""))
        if not nk or nk in seen:
            continue
        seen.add(nk)
        res.append(it)
        if len(res) >= limit:
            break
    return res


def main():
    cat = {x["id"]: x for x in json.loads(CAT_PATH.read_text(encoding="utf-8"))}
    modified_shards = {}
    shards_cache = {}

    for p in sorted(WG_DIR.glob("*.json")):
        if p.name.endswith("_idx.json"):
            continue
        sh = p.stem
        shards_cache[sh] = (p, json.loads(p.read_text(encoding="utf-8")))

    for sh, (p, data) in shards_cache.items():
        cities = data.get("cities") or {}
        for cid, rec in cities.items():
            st = rec.get("st") or []
            fd = rec.get("fd") or []
            if len(st) >= 3 and len(fd) >= 4:
                continue
            c = cat.get(cid)
            if not c or c.get("lat") is None:
                continue
            cc = c.get("cc", "")
            lat, lng = float(c["lat"]), float(c["lng"])
            before = (len(st), len(fd))
            print(f"[{sh}/{cid}] {c['name']} ({cc}) before st={len(st)} fd={len(fd)}")

            # 1. Extra English Wikivoyage subpages
            for title in EXTRA_WV_PAGES.get(cid, []):
                if len(st) >= 6 and len(fd) >= 6:
                    break
                wst, wfd = fetch_wv_page("en", title, lat, lng)
                if len(st) < 6 and wst:
                    st = merge_unique(st, wst, 8)
                if len(fd) < 6 and wfd:
                    fd = merge_unique(fd, wfd, 8)

            # 2. Japanese Wikivoyage for JP cities
            if cc == "JP" and (len(st) < 3 or len(fd) < 4):
                geo = get_json(f"https://ja.wikivoyage.org/w/api.php?action=query&list=geosearch&gscoord={lat}|{lng}&gsradius=10000&gslimit=2&format=json")
                for h in (geo or {}).get("query", {}).get("geosearch", []) or []:
                    wst, wfd = fetch_wv_page("ja", h["title"], lat, lng)
                    if len(st) < 5 and wst:
                        st = merge_unique(st, wst, 7)
                    if len(fd) < 6 and wfd:
                        fd = merge_unique(fd, wfd, 8)

            # 3. Nominatim bounded viewbox fallback (wider delta for spread-out rural regions)
            delta = 0.14 if cc == "KR" or cid in ("fiji", "cinque-terre", "uyuni") else 0.08
            if len(st) < 3:
                nst = fetch_nominatim_pois("st", lat, lng, delta=delta, cc=cc)
                st = merge_unique(st, nst, 7)
            if len(fd) < 4:
                nfd = fetch_nominatim_pois("fd", lat, lng, delta=delta, cc=cc)
                fd = merge_unique(fd, nfd, 7)

            if (len(st), len(fd)) != before:
                rec["st"] = st
                rec["fd"] = fd
                modified_shards[sh] = True
                print(f"    -> after st={len(st)} fd={len(fd)} (+{len(st)-before[0]} st, +{len(fd)-before[1]} fd)")
            else:
                print("    -> unchanged")

    for sh in modified_shards:
        p, data = shards_cache[sh]
        p.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Saved {p.name}")

    # Final verification summary
    tot = es = ef = ts = tf = 0
    for sh, (p, data) in shards_cache.items():
        for cid, rec in (data.get("cities") or {}).items():
            tot += 1
            ns, nf = len(rec.get("st") or []), len(rec.get("fd") or [])
            ts += ns; tf += nf
            if ns == 0: es += 1; print(f"  STILL EMPTY ST: {cid}")
            if nf == 0: ef += 1; print(f"  STILL EMPTY FD: {cid}")
    print(f"DONE: {tot} cities | stays={ts} (empty={es}) | foods={tf} (empty={ef})")


if __name__ == "__main__":
    main()
