"""Collect verified attractions, restaurants, stays, coordinates, and Korean
summaries/landmarks for all destinations in data/world_catalog.json using
official, keyless, public Wikimedia APIs:
- English Wikivoyage (CC BY-SA 4.0): structured See/Do/Eat/Drink/Sleep listings
  with automatic district/sub-city expansion for huge cities & islands.
- Korean Wikipedia (CC BY-SA 4.0): 1-2 sentence Korean intro + nearby landmarks.

Outputs compact regional JSON shards in data/world_guides/<shard>.json.
"""
import argparse
import json
import math
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "data" / "world_catalog.json"
OUT_DIR = ROOT / "data" / "world_guides"
UA = "TravelGuideApp/4.8 (https://rain8840.github.io/travel-guide/; personal-noncommercial)"
KST = timezone(timedelta(hours=9))

PREF_DIST_RE = re.compile(
    r"central|centre|center|old\s|downtown|historic|midtown|manhattan|westminster|soho|"
    r"covent|south bank|shinjuku|gion|arashiyama|higashiyama|vatican|colosseo|"
    r"1st\s|2nd\s|4th\s|5th\s|6th\s|7th\s|18th\s|le marais|ciutat vella|eixample|"
    r"oia|fira|firostefani|imerovigli|ubud|seminyak|kuta|canggu|nusa dua|"
    r"old quarter|hoan kiem|district 1|sultanahmet|beyo|beyoğlu|gamla stan|"
    r"malá strana|staré město|innere stadt|altstadt|centro|sol|gràcia|"
    r"waikiki|tumon|strip|patong|old town|kata|karon|hotel zone|zona hotelera|"
    r"mykonos town|chora|valletta|taormina|palermo|positano|amalfi|sorrento|"
    r"monterosso|vernazza|manarola|st\.? mark|san marco|duomo|sydney city|"
    r"city centre|inner city|french quarter|old montreal|old quebec|vieux|"
    r"miraflores|barranco|recoleta|palermo|copacabana|ipanema|dongcheng|"
    r"namba|nakagyo|shimogyo|hakata|susukino|plaka|alfama|baixa|ribeira|"
    r"george town|bukit bintang|panglao|alona|duong dong|long beach|"
    r"chaweng|bo phut|ao nang|railay|cortina|ortisei|nadi|denarau|"
    r"vaitape|matira|stone town|medina|giza|waterfront|city bowl",
    re.I,
)

SKIP_LINK_RE = re.compile(
    r"^(category|file|image|template|wikipedia|commons|w|special|help|portal|wikivoyage|talk):",
    re.I,
)
SKIP_DIST_TITLE_RE = re.compile(
    r"airport|get in|get around|get out|go next|stay safe|understand|climate|history|"
    r"outer\s|suburb|industrial|metro|transit|rail|highway|district|region|province|"
    r"prefecture|disambiguation|list of|national park service|ferry|port$",
    re.I,
)
KO_SKIP_RE = re.compile(
    r"(^|\s).*(시청|구청|군청|도청|읍사무소|면사무소|주민센터|우체국|경찰서|소방서|"
    r"초등학교|중학교|고등학교|대학교|대학원|여고|공고|상고|병원|의료원|보건소|"
    r"선거구|전투|사건|사고|지진|태풍|기후|인구|행정구역|고속도로|국도|지방도|"
    r"인터체인지|분기점|휴게소|터미널|버스|지하철|전철|노선|철도|항구|공항|"
    r"비행장|방송국|신문사|은행|교회|성당$|학교$|역$|구$|동$|읍$|면$|리$|군$|시$|현$|주$|도$|"
    r"정류장|교차로|터널|대교$|운동장$|경기장$|체육관$|도서관$|교도소|법원|검찰청|세무서|"
    r"대사관|영사관|파출소|지구대|기상대|발전소|공장|조선소|제철소|아파트|주택단지|"
    r"의회|교육청|상공회의소|박람회$|선거|학살|폭동|봉기|조약|협정|회의$|"
    r"프로축구|축구단|야구단|농구단|배구단|FC|SC|CF|AC|AS)$"
)


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def fetch_json(url, timeout=14, retries=2):
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < retries:
                time.sleep(0.8 * (attempt + 1))
                continue
            return None
        except Exception:
            if attempt < retries:
                time.sleep(0.6 * (attempt + 1))
                continue
            return None
    return None


def clean_wiki(text, max_len=140):
    if not text:
        return ""
    s = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    # Unwrap simple {{convert|...}} or currency/etc templates
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    # External links [url label] -> label
    s = re.sub(r"\[https?://[^\s\]]+\s+([^\]]+)\]", r"\1", s)
    s = re.sub(r"\[https?://[^\s\]]+\]", "", s)
    # Internal links [[target|label]] -> label, [[target]] -> target
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", s)
    s = s.replace("'''", "").replace("''", "")
    s = re.sub(r"\s+", " ", s).strip(" \t\r\n·-,;:")
    if len(s) > max_len:
        cut = s[: max_len - 1].rsplit(" ", 1)[0]
        if len(cut) < max_len * 0.6:
            cut = s[: max_len - 1]
        s = cut.rstrip(".,;:- ") + "…"
    return s


def iter_templates(wikitext):
    """Yield (start_pos, tpl_name_lower, params_dict) for Wikivoyage listing/marker templates."""
    pat = re.compile(r"\{\{\s*(see|do|eat|drink|sleep|buy|listing|marker)\s*\|", re.I)
    n = len(wikitext)
    for m in pat.finditer(wikitext):
        tname = m.group(1).lower()
        i = m.end()
        depth = 2
        while i < n and depth > 0:
            ch = wikitext[i]
            if ch == "{" and i + 1 < n and wikitext[i + 1] == "{":
                depth += 2
                i += 2
            elif ch == "}" and i + 1 < n and wikitext[i + 1] == "}":
                depth -= 2
                i += 2
            else:
                i += 1
        if depth != 0:
            continue
        inner = wikitext[m.end() : i - 2]
        # Split inner by top-level '|' (not inside [[...]] or {{...}})
        parts = []
        buf = []
        bd = 0  # [[]]
        cd = 0  # {{}}
        j = 0
        ln = len(inner)
        while j < ln:
            c2 = inner[j : j + 2]
            if c2 == "[[":
                bd += 1
                buf.append(c2)
                j += 2
            elif c2 == "]]" and bd > 0:
                bd -= 1
                buf.append(c2)
                j += 2
            elif c2 == "{{":
                cd += 1
                buf.append(c2)
                j += 2
            elif c2 == "}}" and cd > 0:
                cd -= 1
                buf.append(c2)
                j += 2
            elif inner[j] == "|" and bd == 0 and cd == 0:
                parts.append("".join(buf))
                buf = []
                j += 1
            else:
                buf.append(inner[j])
                j += 1
        parts.append("".join(buf))
        params = {}
        for p in parts:
            if "=" in p:
                k, v = p.split("=", 1)
                k = k.strip().lower()
                if k:
                    params[k] = v.strip()
        yield m.start(), tname, params


def build_section_index(wikitext):
    """Return sorted list of (pos, level, heading_lower)."""
    out = []
    for m in re.finditer(r"^(={2,4})\s*([^=\n]+?)\s*\1\s*$", wikitext, re.M):
        out.append((m.start(), len(m.group(1)), m.group(2).strip().lower()))
    return out


def section_at(sec_idx, pos):
    h2 = ""
    h3 = ""
    for sp, lvl, txt in sec_idx:
        if sp > pos:
            break
        if lvl == 2:
            h2 = txt
            h3 = ""
        elif lvl == 3:
            h3 = txt
    return h2, h3


def tier_from_h3(h3):
    if re.search(r"splurge|luxury|expensive|upscale|high[- ]end", h3):
        return "L"
    if re.search(r"budget|cheap|backpacker|inexpensive|low[- ]end|hostel", h3):
        return "V"
    return "M"


def parse_wv_page(wikitext, clat, clng, allow_marker=True):
    sec_idx = build_section_index(wikitext)
    spots, foods, stays = [], [], []
    for pos, tname, params in iter_templates(wikitext):
        name = clean_wiki(params.get("name", ""), 70)
        if not name or len(name) < 2:
            continue
        h2, h3 = section_at(sec_idx, pos)
        # Skip non-destination sections
        if any(x in h2 for x in ("get in", "get around", "go next", "get out", "stay safe", "cope", "connect", "learn", "work", "respect", "stay healthy")):
            continue
        if tname == "marker" and not allow_marker:
            continue

        kind = None
        sub = ""
        if tname == "see" or (tname in ("listing", "marker") and params.get("type", "").lower() == "see"):
            kind, sub = "sp", "S"
        elif tname == "do" or (tname in ("listing", "marker") and params.get("type", "").lower() == "do"):
            kind, sub = "sp", "D"
        elif tname in ("eat", "drink") or (tname in ("listing", "marker") and params.get("type", "").lower() in ("eat", "drink")):
            kind, sub = "fd", tier_from_h3(h3)
        elif tname == "sleep" or (tname in ("listing", "marker") and params.get("type", "").lower() == "sleep"):
            kind, sub = "st", tier_from_h3(h3)
        elif tname in ("listing", "marker"):
            if "see" in h2 or "sight" in h2 or "landmark" in h2:
                kind, sub = "sp", "S"
            elif "do" in h2 or "activit" in h2 or "beach" in h2:
                kind, sub = "sp", "D"
            elif "eat" in h2 or "drink" in h2 or "food" in h2 or "cafe" in h2:
                kind, sub = "fd", tier_from_h3(h3)
            elif "sleep" in h2 or "stay" in h2 or "hotel" in h2 or "resort" in h2:
                kind, sub = "st", tier_from_h3(h3)
        if not kind:
            continue

        # Parse optional coordinates (sanity check within 90 km of city)
        la = ln = None
        try:
            fla = float(params.get("lat", ""))
            fln = float(params.get("long", "") or params.get("lon", ""))
            if -90 <= fla <= 90 and -180 <= fln <= 180 and haversine_km(clat, clng, fla, fln) <= 90:
                la, ln = round(fla, 4), round(fln, 4)
        except Exception:
            pass

        item = {"n": name, "t": sub}
        alt = clean_wiki(params.get("alt", ""), 42)
        if alt and alt.lower() != name.lower():
            item["a"] = alt
        if la is not None:
            item["la"] = la
            item["ln"] = ln
        desc = clean_wiki(params.get("content", ""), 135)
        if desc:
            item["d"] = desc
        elif tname == "marker":
            # Grab trailing sentence on the same line after marker template if brief
            item["d"] = ""
        price = clean_wiki(params.get("price", ""), 26)
        if price:
            item["p"] = price
        url = (params.get("url", "") or "").strip()
        if url.startswith("http://") or url.startswith("https://"):
            if len(url) <= 140 and " " not in url:
                item["u"] = url

        if kind == "sp":
            spots.append(item)
        elif kind == "fd":
            foods.append(item)
        else:
            stays.append(item)

    # Bullet fallback inside ==See==/==Do== if very few structured spots
    if len(spots) < 3:
        for m in re.finditer(r"^\*\s+(?:\{\{[^}]*\}\}\s*)?(?:'''([^'\n]{2,60})'''|\[\[([^|\]]{2,60})(?:\|([^\]]{2,60}))?\]\])\s*(?:[-–—:]\s*([^\n]{0,180}))?", wikitext, re.M):
            h2, _ = section_at(sec_idx, m.start())
            if not any(x in h2 for x in ("see", "do", "sight", "beach", "other destination")):
                continue
            raw_n = m.group(1) or m.group(3) or m.group(2) or ""
            if m.group(2) and SKIP_LINK_RE.match(m.group(2)):
                continue
            name = clean_wiki(raw_n, 60)
            if not name or len(name) < 2 or name.lower() in ("see", "do", "map", "note", "warning", "tip", "budget", "mid-range", "splurge"):
                continue
            desc = clean_wiki(m.group(4) or "", 130)
            spots.append({"n": name, "t": "D" if "do" in h2 else "S", "d": desc})
            if len(spots) >= 8:
                break

    return spots, foods, stays


def extract_child_pages(page_title, wikitext):
    """Find top district / sub-city Wikivoyage page titles for huge cities or islands."""
    cands = []
    seen = {page_title.lower()}

    def add(raw, boost=0):
        t = raw.split("#", 1)[0].strip().replace("_", " ")
        if not t or len(t) < 2 or SKIP_LINK_RE.match(t) or SKIP_DIST_TITLE_RE.search(t):
            return
        kl = t.lower()
        if kl in seen:
            return
        seen.add(kl)
        sc = boost
        if t.startswith(page_title + "/"):
            sc += 40
        if PREF_DIST_RE.search(t):
            sc += 50
        cands.append((sc, t))

    # 1) Regionlist regionNname = [[...]]
    for m in re.finditer(r"region\d+name\s*=\s*\[\[([^|\]]+)(?:\|[^\]]+)?\]\]", wikitext, re.I):
        add(m.group(1), boost=25)

    # 2) Subpage links [[City/District]]
    esc_t = re.escape(page_title)
    for m in re.finditer(r"\[\[\s*(" + esc_t + r"/[^|\]]+)", wikitext):
        add(m.group(1), boost=30)

    # 3) Bullet links in ==Districts==, ==Cities==, ==Towns==, ==Villages==, ==Islands==, ==Regions==
    sec_idx = build_section_index(wikitext)
    for m in re.finditer(r"^\*\s*(?:\{\{[^}]*\}\}\s*)?(?:''')?\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", wikitext, re.M):
        h2, _ = section_at(sec_idx, m.start())
        if any(x in h2 for x in ("district", "cit", "town", "village", "island", "other destination", "resort", "borough", "region", "neighbourhood", "neighborhood")):
            add(m.group(1), boost=20)

    cands.sort(key=lambda x: -x[0])
    return [t for _, t in cands[:6]]


def fetch_wv_wikitext(title):
    url = (
        "https://en.wikivoyage.org/w/api.php?action=parse&page="
        + urllib.parse.quote(title)
        + "&prop=wikitext&redirects=1&format=json"
    )
    d = fetch_json(url)
    if not d or "error" in d or "parse" not in d:
        return None, None
    return d["parse"].get("title", title), (d["parse"].get("wikitext") or {}).get("*", "")


def geosearch_wv(lat, lng):
    url = (
        f"https://en.wikivoyage.org/w/api.php?action=query&list=geosearch"
        f"&gscoord={lat}|{lng}&gsradius=10000&gslimit=3&format=json"
    )
    d = fetch_json(url)
    hits = ((d or {}).get("query") or {}).get("geosearch") or []
    return hits[0]["title"] if hits else None


def fetch_ko_wiki(city):
    """Fetch 1-2 sentence Korean summary + nearby Korean Wikipedia landmarks."""
    base_name = re.sub(r"\s*\([^)]*\)", "", city["name"]).split("·")[0].strip()
    sum_txt = ""
    # Intro query
    url_sum = (
        "https://ko.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1"
        "&explaintext=1&exsentences=2&redirects=1&titles="
        + urllib.parse.quote(base_name)
        + "&format=json"
    )
    d = fetch_json(url_sum, timeout=10)
    pages = ((d or {}).get("query") or {}).get("pages") or {}
    for pid, po in pages.items():
        if pid == "-1":
            continue
        ext = (po.get("extract") or "").strip()
        if ext and "동음이의" not in ext and "다음과 같은" not in ext and len(ext) >= 15:
            ext = re.sub(r"\s+", " ", ext)
            if len(ext) > 165:
                ext = ext[:164].rsplit(" ", 1)[0].rstrip(".,; ") + "…"
            sum_txt = ext
            break

    # Nearby landmarks geosearch
    ks = []
    rad = 10000 if city.get("dom") else 8000
    url_geo = (
        f"https://ko.wikipedia.org/w/api.php?action=query&list=geosearch"
        f"&gscoord={city['lat']}|{city['lng']}&gsradius={rad}&gslimit=16&format=json"
    )
    dg = fetch_json(url_geo, timeout=10)
    hits = ((dg or {}).get("query") or {}).get("geosearch") or []
    seen = {base_name.lower()}
    for h in hits:
        t = (h.get("title") or "").strip()
        if not t or t.lower() in seen or len(t) > 36:
            continue
        if KO_SKIP_RE.search(t):
            continue
        seen.add(t.lower())
        ks.append({"n": t, "la": round(float(h["lat"]), 4), "ln": round(float(h["lon"]), 4)})
        if len(ks) >= 6:
            break
    return sum_txt, ks


def dedupe_and_rank(items, limit, balance_tiers=False):
    seen = {}
    for it in items:
        k = re.sub(r"[^a-z0-9가-힣]", "", it["n"].lower())
        if not k:
            continue
        sc = (3 if "la" in it else 0) + (2 if it.get("d") else 0) + (1 if it.get("p") else 0) + (1 if it.get("u") else 0)
        if k not in seen or sc > seen[k][0]:
            # Strip empty d to save bytes
            clean_it = {kk: vv for kk, vv in it.items() if vv != "" and vv is not None}
            seen[k] = (sc, clean_it)
    ranked = [v for _, v in sorted(seen.values(), key=lambda x: -x[0])]
    if not balance_tiers:
        return ranked[:limit]
    # Balance stays across L (3), M (4), V (3), then fill remainder
    picked = []
    used = set()
    for tier, quota in (("L", 3), ("M", 4), ("V", 3)):
        cnt = 0
        for i, it in enumerate(ranked):
            if i in used or it.get("t") != tier:
                continue
            picked.append(it)
            used.add(i)
            cnt += 1
            if cnt >= quota:
                break
    for i, it in enumerate(ranked):
        if len(picked) >= limit:
            break
        if i not in used:
            picked.append(it)
    return picked[:limit]


def collect_city(city):
    cid = city["id"]
    clat, clng = city["lat"], city["lng"]
    wv_hint = city.get("wv") or city["en"]
    resolved_title, wt = fetch_wv_wikitext(wv_hint)
    if not wt:
        alt_t = geosearch_wv(clat, clng)
        if alt_t:
            resolved_title, wt = fetch_wv_wikitext(alt_t)

    spots, foods, stays = [], [], []
    if wt:
        sp, fd, st = parse_wv_page(wt, clat, clng)
        spots.extend(sp)
        foods.extend(fd)
        stays.extend(st)
        # Follow child district/sub-city pages if needed
        if len(spots) < 4 or len(foods) < 3 or len(stays) < 4:
            children = extract_child_pages(resolved_title or wv_hint, wt)
            for ch in children:
                if len(spots) >= 10 and len(foods) >= 8 and len(stays) >= 10:
                    break
                _, cwt = fetch_wv_wikitext(ch)
                if not cwt:
                    continue
                csp, cfd, cst = parse_wv_page(cwt, clat, clng)
                spots.extend(csp)
                foods.extend(cfd)
                stays.extend(cst)

    sum_txt, ks = fetch_ko_wiki(city)

    rec = {}
    if resolved_title:
        rec["wv"] = resolved_title
    if sum_txt:
        rec["sum"] = sum_txt
    if ks:
        rec["ks"] = ks
    sp_final = dedupe_and_rank(spots, 10)
    fd_final = dedupe_and_rank(foods, 8)
    st_final = dedupe_and_rank(stays, 10, balance_tiers=True)
    if sp_final:
        rec["sp"] = sp_final
    if fd_final:
        rec["fd"] = fd_final
    if st_final:
        rec["st"] = st_final
    return cid, rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--resume", action="store_true", help="Skip cities already present in shards")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--shard", default="", help="Only collect one shard (optional)")
    args = ap.parse_args()

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    if args.shard:
        catalog = [c for c in catalog if c["sh"] == args.shard]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shards = {}
    for c in catalog:
        sh = c["sh"]
        if sh not in shards:
            p = OUT_DIR / f"{sh}.json"
            if args.resume and p.exists():
                shards[sh] = json.loads(p.read_text(encoding="utf-8")).get("cities", {})
            else:
                shards[sh] = {}

    todo = [c for c in catalog if c["id"] not in shards[c["sh"]]]
    print(f"Total in scope: {len(catalog)}, to fetch: {len(todo)}, workers: {args.workers}", flush=True)

    done = 0
    t0 = time.time()
    city_by_id = {c["id"]: c for c in todo}
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(collect_city, c): c for c in todo}
        for fut in as_completed(futs):
            c = futs[fut]
            try:
                cid, rec = fut.result()
                shards[c["sh"]][cid] = rec
            except Exception as e:
                print(f"[ERR] {c['id']}: {e}", flush=True)
            done += 1
            if done % 25 == 0 or done == len(todo):
                el = time.time() - t0
                print(f"  progress: {done}/{len(todo)} ({el:.1f}s)", flush=True)

    now_str = datetime.now(KST).strftime("%Y-%m-%d")
    tot_bytes = 0
    with_sp = with_fd = with_st = with_any = 0
    for sh, cmap in sorted(shards.items()):
        payload = {
            "meta": {"at": now_str, "sh": sh, "src": "Wikivoyage (CC BY-SA 4.0) · ko.Wikipedia"},
            "cities": cmap,
        }
        p = OUT_DIR / f"{sh}.json"
        p.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        sz = p.stat().st_size
        tot_bytes += sz
        n_sp = sum(1 for v in cmap.values() if v.get("sp"))
        n_fd = sum(1 for v in cmap.values() if v.get("fd"))
        n_st = sum(1 for v in cmap.values() if v.get("st"))
        with_sp += n_sp
        with_fd += n_fd
        with_st += n_st
        with_any += sum(1 for v in cmap.values() if v.get("sp") or v.get("fd") or v.get("st") or v.get("ks"))
        print(f"  shard {sh:6s}: {len(cmap):2d} cities | {sz:7,d} B | sp={n_sp} fd={n_fd} st={n_st}", flush=True)

    print(f"DONE in {time.time()-t0:.1f}s | total={tot_bytes:,d} B | any={with_any}/{len(catalog)} sp={with_sp} fd={with_fd} st={with_st}", flush=True)


if __name__ == "__main__":
    main()
