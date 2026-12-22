# -*- coding: utf-8 -*-
"""해외 도시 숙소 목록을 다시 만든다. 대표 명소와 가까운 곳을 먼저 고르고, 지도(OpenStreetMap)에 지금도 있는지 확인한다.

  python -I -X utf8 scripts/world_stay.py <자료폴더> names       # 후보를 고른다
  python -I -X utf8 scripts/world_stay.py <자료폴더> osm [초]    # 후보 이름을 지도에서 확인한다 (이어서 실행 가능)
  python -I -X utf8 scripts/world_stay.py <자료폴더> fill [초]   # 후보가 모자란 도시 주변의 지도 등록 호텔을 받는다
  python -I -X utf8 scripts/world_stay.py <자료폴더> final       # stay_new.json 을 만든다
"""
import importlib.util
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_sp = importlib.util.spec_from_file_location("world_food", ROOT / "scripts" / "world_food.py")
wf = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(wf)
km, key, SHUT = wf.km, wf.key, wf.SHUT
SKIP = re.compile(r"\bcamp(ing|site|ground|er)?s?\b|caravan|rv park|holiday park|trailer|university|dormitor(y|ies)$|residence hall|college|\brentals?\b|vacation (home|rental|propert)|realty|agency|property management|couchsurf|homestays?$|houseboat|monaster|convent|temple stay|ashram|sober|airport hotel|love hotel|capsule|나이트|\d ?(br|bhk|bdr|bed)\b|private pool|entire (home|villa|flat|apartment)|\bw/|for rent|to let|\bflats?\b|villas? (with|for)", re.I)
HOSTEL = re.compile(r"hostel|backpack|guest ?house|dorm|pension|b ?& ?b\b|bed (and|&) breakfast|lodge|homestay|minshuku|riad", re.I)
LUX = re.compile(r"ritz|four seasons|mandarin oriental|peninsula|st\.? regis|waldorf|park hyatt|grand hyatt|intercontinental|shangri|raffles|aman\b|kempinski|fairmont|sofitel|conrad|w hotel|rosewood|jumeirah|banyan tree|six senses|anantara|bulgari|jw marriott|andaz|chateau marmont|le meridien|belmond|six star|five[- ]star|5[- ]star|luxur", re.I)
FEAT = [("해변 앞", r"beach ?front|on the beach|private beach|beachside"), ("수영장", r"swimming pool|\bpools?\b"), ("스파", r"\bspa\b|sauna|onsen|hot spring|hammam|turkish bath"), ("루프탑", r"rooftop|roof terrace"), ("전망 좋은 곳", r"\bviews?\b|overlook"), ("조식 포함", r"breakfast (is )?includ|includ\w+ (a )?(\w+ ){0,3}breakfast|free breakfast"),
        ("도미토리", r"\bdorms?\b|dormitor"), ("주방 있음", r"kitchen"), ("역 가까움", r"(near|next to|close to|opposite|from) (the )?(\w+ ){0,3}station"), ("구시가지", r"old town|old city|historic cent"), ("역사 건물", r"historic|built in 1[0-9]{3}|\b1[5-9]th[- ]century|colonial"), ("부티크", r"boutique"), ("가족 운영", r"family[- ]run|family[- ]owned"), ("정원", r"garden|courtyard"), ("공항 셔틀", r"airport (shuttle|pick)")]


def ask(q, t=60):
    r = urllib.request.Request("https://qlever.dev/api/osm-planet", data=urllib.parse.urlencode({"query": q}).encode(), headers={"User-Agent": "place-data-build/1.0", "Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded"})
    return json.load(urllib.request.urlopen(r, timeout=t))["results"]["bindings"]


def sights(g, rec):
    s = [(x["la"], x["ln"]) for x in rec["sp"] if km(g["lat"], g["lng"], x["la"], x["ln"]) <= 22][:8]
    return s or [(g["lat"], g["lng"])]


def loc(la, ln, pts):
    """이름난 순서로 무게를 둔 명소까지의 평균 거리(km). 한 곳이 아주 멀어도 전체를 흔들지 않게 15km로 자른다."""
    w = [1 / (1 + .3 * i) for i in range(len(pts))]
    return sum(a * min(15, km(la, ln, *p)) for a, p in zip(w, pts)) / sum(w)


def load(W):
    cat, cur, _, _ = wf.load(W)
    grid = {}
    for t, v in json.loads((W / "wv_list.json").read_text(encoding="utf-8"))["pages"].items():
        for x in v:
            if x["k"] != "sleep":
                continue
            try:
                x["la"], x["ln"] = round(float(x["la"]), 5), round(float(x["ln"]), 5)
            except (TypeError, ValueError):
                continue
            x["pg"] = t
            y = re.match(r"(20\d\d)", x["e"] or "")
            x["y"] = int(y.group(1)) if y else 0
            grid.setdefault((math.floor(x["la"]), math.floor(x["ln"])), []).append(x)
    return cat, cur, grid


def score(la, ln, y, pts):
    return loc(la, ln, pts) * 2 + {2026: 0, 2025: .5, 2024: 1, 2023: 1.6, 2022: 2.4, 2021: 3.2, 2020: 4}.get(y, 6 if y else 5)


def tier(x):
    s, t = x.get("s", ""), f"{x['n']} {x['d']}"
    m = re.search(r"(?:US\$|\$|€|£)\s?(\d{2,4})\b", x.get("p") or "")
    v = int(m.group(1)) if m else 0
    if v >= 260 or (0 < v < 45 and not re.search("mid|splurge", s)):
        return "L" if v >= 260 else "V"
    if LUX.search(t) or re.search(r"splurge|upscale|luxury|expensive|high-end", s):
        return "L"
    if re.search(r"budget|cheap|hostel|backpack", s) or (HOSTEL.search(t) and not re.search("mid", s)):
        return "V"
    return "M"


def desc_ko(t):
    return " · ".join([k for k, rx in FEAT if re.search(rx, t, re.I)][:3])


def main():
    W, mode = Path(sys.argv[1]), sys.argv[2]
    limit, t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 50, time.time()
    cat, cur, grid = load(W)
    fc, fo, ff = W / "stay_cand.json", W / "stay_osm.json", W / "stay_fill.json"
    rd = lambda p: json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    if mode == "names":
        out = {}
        for cid, rec in cur.items():
            g, pts, c = cat[cid], sights(cat[cid], rec), {}
            for a, b in [(g["lat"], g["lng"])] + pts[:5]:
                for _, x in wf.near(grid, a, b, 8):
                    k = key(x["n"])
                    if k and not SKIP.search(f"{x['n']}") and not SHUT.search(x["d"]) and (k not in c or c[k]["y"] < x["y"]):
                        c[k] = x
            v = sorted(((score(x["la"], x["ln"], x["y"], pts), x) for x in c.values()), key=lambda z: z[0])
            by = {"V": [], "M": [], "L": []}
            for s, x in v:
                by[tier(x)].append([round(s, 2), x])
            out[cid] = [z for t in by.values() for z in t[:16]]
        fc.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
        print("도시", len(out), "후보", sum(map(len, out.values())), "12곳 미만", sum(len(v) < 12 for v in out.values()))
        return
    cand = rd(fc)
    if mode == "osm":
        done = rd(fo)
        names = sorted({n for v in cand.values() for _, x in v for n in (x["n"], x["alt"]) if n and '"' not in n and "\\" not in n} - set(done))
        print("남은 이름", len(names), flush=True)
        for i in range(0, len(names), 400):
            if time.time() - t0 > limit:
                break
            b = names[i:i + 400]
            try:
                rows = ask("PREFIX k: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> SELECT ?n ?w ?st WHERE { VALUES ?n { " + " ".join(f'"{n}"' for n in b)
                           + " } ?s k:name ?n . ?s k:tourism ?tt . VALUES ?tt { \"hotel\" \"hostel\" \"guest_house\" \"motel\" \"resort\" \"apartment\" \"chalet\" } ?s geo:hasGeometry/geo:asWKT ?w . OPTIONAL { ?s k:stars ?st } }")
            except Exception as e:  # noqa: BLE001
                print(i, repr(e)[:120], flush=True)
                break
            for n in b:
                done[n] = []
            for x in rows:
                m = re.search(r"(-?\d+\.\d+) (-?\d+\.\d+)", x["w"]["value"])
                if m:
                    done[x["n"]["value"]].append([round(float(m.group(2)), 5), round(float(m.group(1)), 5), x.get("st", {}).get("value", "")])
            fo.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8")
            print(i, sum(1 for n in b if done[n]), round(time.time() - t0), "초", flush=True)
            time.sleep(.5)
        return
    osm, fill = rd(fo), rd(ff)
    if mode == "fill":
        todo = [c for c, v in rd(W / "stay_new.json").items() if (len(v) < 9 or sum(x["t"] == "M" for x in v) < 3) and c not in fill]
        print("채울 도시", len(todo), flush=True)
        for i in range(0, len(todo), 8):
            if time.time() - t0 > limit:
                break
            b, pts = todo[i:i + 8], {}
            for c in b:
                for la, ln in [(cat[c]["lat"], cat[c]["lng"])] + sights(cat[c], cur[c])[:6]:
                    pts[f"POINT({ln:.4f} {la:.4f})"] = c
            q = ("PREFIX k: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX qlss: <https://qlever.cs.uni-freiburg.de/spatialSearch/> SELECT * WHERE { VALUES ?c { " + " ".join(f'"{p}"^^geo:wktLiteral' for p in pts)
                 + " } SERVICE qlss: { _:config qlss:algorithm qlss:s2 ; qlss:left ?c ; qlss:right ?g ; qlss:maxDistance 5000 ; qlss:payload qlss:all . { ?s k:tourism ?tt . VALUES ?tt { \"hotel\" \"resort\" \"guest_house\" } ?s k:name ?n . ?s geo:hasGeometry/geo:asWKT ?g . OPTIONAL { ?s k:stars ?st } "
                 "OPTIONAL { ?s <https://www.openstreetmap.org/wiki/Key:name:en> ?en } OPTIONAL { ?s <https://www.openstreetmap.org/wiki/Key:name:ko> ?ko } OPTIONAL { ?s k:website ?web } OPTIONAL { ?s k:phone ?ph } OPTIONAL { ?s k:rooms ?rm } OPTIONAL { ?s k:wikidata ?wd } } } }")
            try:
                rows = ask(q)
            except Exception as e:  # noqa: BLE001
                print(i, repr(e)[:120], (e.read()[:200] if hasattr(e, "read") else ""), flush=True)
                break
            for c in b:
                fill[c] = {}
            norm = {tuple(round(float(v), 3) for v in re.findall(r"-?\d+\.\d+", p)): c for p, c in pts.items()}
            for x in rows:
                v = {k: y["value"] for k, y in x.items()}
                c, m = norm.get(tuple(round(float(z), 3) for z in re.findall(r"-?\d+\.\d+", v["c"]))), re.search(r"(-?\d+\.\d+) (-?\d+\.\d+)", v["g"])
                if c and m:
                    fill[c][v["s"]] = [v["n"], v.get("en", ""), v.get("ko", ""), round(float(m.group(2)), 5), round(float(m.group(1)), 5), v["tt"], v.get("st", ""), sum(bool(v.get(k)) for k in ("web", "ph", "rm", "wd"))]
            ff.write_text(json.dumps(fill, ensure_ascii=False), encoding="utf-8")
            print(i, {c: len(fill[c]) for c in b}, round(time.time() - t0), "초", flush=True)
        return
    out, C = {}, {"숙소": 0, "지도 확인": 0, "2022년 이후": 0, "지도에서 채움": 0}
    for cid, v in cand.items():
        g, rec = cat[cid], cur[cid]
        pts, ko = sights(g, rec), {}
        for x in rec["st"]:
            for n in (x.get("en"), x["n"]):
                if n and re.search("[가-힣]", x["n"]) and "\n" not in x["n"]:
                    ko[key(n)] = x["n"]
        pool, seen = {"L": [], "M": [], "V": []}, set()
        for s, x in v:
            hit = [o for n in (x["n"], x["alt"]) for o in osm.get(n, []) if km(x["la"], x["ln"], o[0], o[1]) < .5]
            if not hit and x["y"] < 2022:
                continue
            stars = next((o[2] for o in hit if re.match(r"[1-5]", o[2])), "")
            t = "L" if stars[:1] == "5" else tier(x)
            pool[t].append((s - (3 if hit else 0) + (0 if x["d"] else .5), x, hit))
        res = []
        for t, n in (("L", 4), ("M", 5), ("V", 4)):
            k = 0
            for s, x, hit in sorted(pool[t], key=lambda z: z[0]):
                nk = key(x["n"])
                if k >= n or nk in seen or len(x["n"]) > 60:
                    continue
                seen.add(nk)
                r = {"n": x["n"], "t": t, "la": round(x["la"], 4), "ln": round(x["ln"], 4)}
                d = desc_ko(x["d"])
                if d:
                    r["d"] = d
                if x["alt"] and re.search(r"[぀-ヿ一-鿿฀-๿Ѐ-ӿͰ-Ͽ؀-ۿ가-힣]", x["alt"]) and len(x["alt"]) <= 40:
                    r["a"] = x["alt"]
                res.append((s, r))
                k += 1
                C["숙소"] += 1
                C["지도 확인"] += bool(hit)
                C["2022년 이후"] += x["y"] >= 2022
        more = []
        for n, en, kn, la, ln, tt, st, web in fill.get(cid, {}).values():
            lat = en or (n if re.search("[A-Za-z]", n) else "")
            if not (lat or kn) or SKIP.search(f"{n} {en}") or len(n) > 50:
                continue
            star = int(st[0]) if re.match(r"[1-5]", st) else 0
            t = "L" if star >= 5 or LUX.search(f"{n} {en}") else ("V" if tt == "guest_house" or star in (1, 2) or HOSTEL.search(f"{n} {en}") else "M")
            more.append((loc(la, ln, pts) * 2 + 3 - web - bool(star), t, n, lat, kn, la, ln))
        for t, n in (("M", 5), ("L", 3), ("V", 3)):
            have = sum(r["t"] == t for _, r in res)
            for s, tt, nm, lat, kn, la, ln in sorted(more, key=lambda z: z[0]):
                if have >= n or len(res) >= 13:
                    break
                nk = key(lat or nm)
                if tt != t or nk in seen or key(nm) in seen or any(km(la, ln, r["la"], r["ln"]) < .03 for _, r in res):
                    continue
                seen |= {nk, key(nm)}
                r = {"n": kn or lat, "t": t, "la": round(la, 4), "ln": round(ln, 4)}
                if lat and lat != r["n"]:
                    r["en"] = lat
                if nm not in (r["n"], lat):
                    r["a"] = nm
                res.append((s, r))
                have += 1
                C["숙소"] += 1
                C["지도에서 채움"] += 1
        out[cid] = [r for t in "LMV" for s, r in sorted((z for z in res if z[1]["t"] == t), key=lambda z: z[0])]
    (W / "stay_new.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(C, "8곳 미만:", [f"{cat[c]['name']}{len(v)}" for c, v in out.items() if len(v) < 8], "M 없음:", [cat[c]["name"] for c, v in out.items() if not any(x["t"] == "M" for x in v)])


if __name__ == "__main__":
    main()
