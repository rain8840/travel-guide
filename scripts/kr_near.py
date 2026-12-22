# 국내 시·군 가이드(kr*.json)의 식당·숙소를 명소와 가까운 곳으로 다시 고른다. 가격·평점은 만들지 않는다.
# 사용법: python kr_near.py <osm 추출 json> <행정구역 경계 geojson> [--write]
# 출처: OpenStreetMap(ODbL), 통계청 행정구역 경계(2018)
#   숙소: 이름난 명소와 읍내까지의 거리 + 호텔·연락처 등 확인 가능한 표시로 순위를 매긴다
#   식당: 숙소·읍내·명소 하나하나에서 가까운 곳을 돌아가며 채운다 (직접 고른 맛집은 맨 앞에 그대로 둔다)
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WG = ROOT / "data" / "world_guides"
MOTEL = re.compile(r"모텔|motel", re.I)
BAD_ST = re.compile(r"무인텔|여인숙|고시|원룸|러브|기숙|수련원|연수원|청소년|캠핑|야영|글램핑|카라반|아파트|빌라$|임대|부동산|공사중|폐업|사택|생활관|키즈", re.I)
BAD_FD = re.compile(r"맥도날드|롯데리아|버거킹|김밥|써브웨이|맘스터치|구내식당|휴게소|피자|도미노|파파존스|노브랜드|kfc|본죽|한솥|보신탕|영양탕|개고기|급식|학생식당|직원식당|카지노|스타벅스|이디야|투썸|빽다방|메가|배스킨|던킨|바게|뚜레쥬르|"
                    r"커피|카페|coffee|cafe|호프|치킨|통닭|노래|주점|포차|술집|bbq|bhc|교촌|굽네|놀부|김가네|토스트|버거|떡볶이|분식|도시락|뷔페식당|마트|편의점|삼성웰스토리|아워홈|현대그린푸드|cj프레시|신세계푸드|한식뷔페|함바|웨딩|장례|출장|배달|다방|찻집|제과|베이커리|아이스크림|폐업|펍|pub|\bbar\b|PC방", re.I)
CUI = {"korean": "한식", "seafood": "해산물", "fish": "생선·회", "barbecue": "고기구이", "noodle": "국수·면", "chicken": "닭요리", "chinese": "중식", "japanese": "일식", "sushi": "초밥", "italian": "이탈리안",
       "regional": "향토음식", "beef": "소고기", "pork": "돼지고기", "soup": "국·탕", "steak_house": "스테이크", "bibimbap": "비빔밥", "dumpling": "만두"}
TYPE = {"hotel": "호텔", "resort": "리조트", "guest_house": "게스트하우스·민박", "hostel": "호스텔", "chalet": "펜션", "motel": "모텔"}
METRO = {"11": "서울", "21": "부산", "22": "대구", "23": "인천", "24": "광주", "25": "대전", "26": "울산", "29": "세종"}


def km(a, b, c, d):
    r = math.radians
    x = math.sin(r(c - a) / 2) ** 2 + math.cos(r(a)) * math.cos(r(c)) * math.sin(r(d - b) / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def load_muni(path):
    res = []
    for f in json.loads(Path(path).read_text(encoding="utf-8"))["features"]:
        g, p = f["geometry"], f["properties"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        n = p["name"]
        m = re.match(r"(.+시)(.+구)$", n)
        n = f"{METRO[p['code'][:2]]} {n}" if p["code"][:2] in METRO and p["code"][:2] != "29" else (m[1] if m else n)
        for poly in polys:
            r = poly[0]
            res.append((min(x for x, y in r), max(x for x, y in r), min(y for x, y in r), max(y for x, y in r), r, n))
    return res


def where(muni, la, ln):   # 좌표가 들어 있는 시·군·구 이름
    for x0, x1, y0, y1, r, n in muni:
        if not (x0 <= ln <= x1 and y0 <= la <= y1):
            continue
        c, j = False, len(r) - 1
        for i in range(len(r)):
            (xi, yi), (xj, yj) = r[i], r[j]
            if (yi > la) != (yj > la) and ln < (xj - xi) * (la - yi) / (yj - yi) + xi:
                c = not c
            j = i
        if c:
            return n
    return ""


key = lambda n: re.sub(r"[^a-z0-9가-힣]", "", n.lower())


def trim(n):   # '극락사 Geungnak-sa' → '극락사'
    n = re.sub(r"\s*\([A-Za-z0-9 &'.,-]+\)$", "", n.strip())
    m = re.match(r"(.*[가-힣)\d])\s+[A-Za-z][A-Za-z\-'. ]+$", n)
    return m[1] if m and len(re.findall("[가-힣]", m[1])) >= 2 else n


name_of = lambda o: trim(o.get("name:ko") or o.get("name") or "")


def fd_score(o):
    n, c = o["n"], o.get("cuisine", "")
    s = 3 if re.search("korean|seafood|regional|fish|barbecue|noodle|beef|pork|soup|bibimbap", c) else (1 if c else 0)
    s += 2 if re.search("횟집|회관|식당|국밥|칼국수|막국수|냉면|갈비|한우|한정식|게장|순두부|매운탕|장어|쌈밥|가든|밥상|물회|조개|낙지|꼬막|굴밥|해장국|곰탕|설렁탕|찜닭|닭갈비|불고기|산채|비빔밥|손두부|옹심이|추어탕|민물|한식", n) else 0
    s += 1 if o.get("website") else 0
    s += 1 if o.get("phone") or o.get("contact:phone") else 0
    s += 1 if o.get("opening_hours") else 0
    s += .5 if o.get("name:en") else 0
    return s + (3 if o.get("wikidata") else 0) - (3 if re.search("chinese|pizza|burger|fast", c) else 0) - (2 if re.search(r"점$", n) and not re.search("본점|반점$", n) else 0)


def st_score(o):
    n = o["n"]
    s = {"resort": 3, "hotel": 3, "chalet": 1.5, "guest_house": 1.5, "hostel": 1}.get(o.get("tourism"), 0) - (2 if MOTEL.search(n) else 0)
    s += float(o["stars"][0]) if re.match(r"[1-5]", o.get("stars", "")) else 0
    s += 2 if re.search("리조트|호텔|콘도|한옥", n) else 0
    return s + (1.5 if o.get("website") else 0) + (1 if o.get("phone") or o.get("contact:phone") else 0) + (.5 if o.get("name:en") else 0)


def item(o, d, tier):
    x = {"n": o["n"], "t": tier, "la": round(o["la"], 4), "ln": round(o["ln"], 4), "d": d}
    ad = " ".join(v for v in (o.get("addr:street"), o.get("addr:housenumber")) if v)
    if ad:
        x["ad"] = ad
    if o.get("opening_hours") and len(o["opening_hours"]) <= 60:
        x["h"] = o["opening_hours"]
    x["s"] = "osm"
    return x


def main():
    osm = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    muni = load_muni(sys.argv[2])
    fd, st = [], []
    for o in osm:
        if o["k"] not in ("fd", "st"):
            continue
        n = name_of(o)
        if not re.search("[가-힣]", n) or len(n) > 24:
            continue
        o["n"] = n
        if o["k"] == "fd" and o.get("amenity") == "restaurant" and not o.get("brand") and not BAD_FD.search(n + " " + o.get("cuisine", "")):
            o["q"] = fd_score(o)
            fd.append(o)
        elif o["k"] == "st" and o.get("tourism") in TYPE and not BAD_ST.search(n):
            o["q"] = st_score(o)
            st.append(o)
    print("쓸 수 있는 식당", len(fd), "숙소", len(st))
    cat = {c["id"]: c for c in json.loads((ROOT / "data" / "world_catalog.json").read_text(encoding="utf-8"))}
    cat.update({c["id"]: c for c in json.loads((ROOT / "data" / "kr_towns.json").read_text(encoding="utf-8"))})
    picks = json.loads((ROOT / "scripts" / "dom_fill_pick.json").read_text(encoding="utf-8")).get("맛집", {})
    thin = []
    for f in sorted(WG.glob("kr*.json")):
        doc = json.loads(f.read_text(encoding="utf-8"))
        for cid, g in doc["cities"].items():
            c = cat[cid]
            base = c["name"].split(" ")[0]
            for x in g["sp"]:
                x["n"] = trim(x["n"])
            sp = [(x["la"], x["ln"]) for x in g["sp"] if x.get("la") is not None]
            # 명소가 가장 많이 모인 쪽을 중심으로 본다 (섬이 흩어진 신안·옹진 등)
            w = [1 / (1 + i / 3) for i in range(len(sp))]
            box = [(a, b) for a, b in sp] + [(c["lat"], c["lng"])]
            la0, la1, ln0, ln1 = min(a for a, b in box) - .12, max(a for a, b in box) + .12, min(b for a, b in box) - .15, max(b for a, b in box) + .15
            near = lambda L: [o for o in L if la0 < o["la"] < la1 and ln0 < o["ln"] < ln1]
            nfd, nst = near(fd), near(st)

            def far(o):
                ds = [min(60, km(o["la"], o["ln"], a, b)) for a, b in sp]
                eat = sum(1 for x in nfd if abs(x["la"] - o["la"]) < .03 and abs(x["ln"] - o["ln"]) < .036)
                return sum(d * v for d, v in zip(ds, w)) / sum(w) + min(30, km(o["la"], o["ln"], c["lat"], c["lng"])) * .3 + (4 if eat < 4 else 0)

            # 가까운 호텔·펜션이 없는 군 지역만 모텔까지 넓혀 본다
            good = [o for o in nst if o["tourism"] != "motel" and not MOTEL.search(o["n"])]
            pool = good if sum(1 for o in good if km(o["la"], o["ln"], c["lat"], c["lng"]) < 18) >= 2 else nst
            seen, stays = set(), []
            for o in sorted(pool, key=lambda o: far(o) * .6 - min(8, o["q"])):
                k = key(o["n"])
                if k in seen or any(km(o["la"], o["ln"], x["la"], x["ln"]) < .03 for x in stays):
                    continue
                seen.add(k)
                stays.append(o)
                if len(stays) == 8:
                    break
            tier = lambda o: "L" if o["tourism"] == "resort" or re.match("[45]", o.get("stars", "")) or "리조트" in o["n"] else ("V" if o["tourism"] in ("hostel", "guest_house") else "M")
            new_st = [item(o, " · ".join(v for v in ("모텔" if MOTEL.search(o["n"]) else TYPE[o["tourism"]], where(muni, o["la"], o["ln"])) if v), tier(o)) for o in stays]
            home = next((x for x in new_st if x["t"] == "M"), new_st[0] if new_st else {"la": c["lat"], "ln": c["lng"]})
            # 직접 고른 맛집
            keep = [x for x in g["fd"] if key(x["n"]) in {key(p.split("|")[0]) for p in picks.get(base, [])}]
            res, used = list(keep), {key(x["n"]) for x in keep}
            anchors = [(home["la"], home["ln"], 5)] * 3 + [(c["lat"], c["lng"], 4)] * 2 + [(a, b, 6) for a, b in sp[:9]]
            for rnd in range(2):
                for a, b, r in (anchors if not rnd else anchors[:1] + anchors[3:4] + anchors[5:9]):
                    if len(res) >= 18:
                        break
                    best = None
                    for o in nfd:
                        if abs(o["la"] - a) > .06 or abs(o["ln"] - b) > .075 or key(o["n"]) in used:
                            continue
                        d = km(a, b, o["la"], o["ln"])
                        if d <= r and (best is None or o["q"] - d * .8 > best[0]):
                            best = (o["q"] - d * .8, o)
                    if best:
                        o = best[1]
                        used.add(key(o["n"]))
                        kind = "·".join([CUI[z.strip()] for z in re.split("[;,]", o.get("cuisine", "")) if z.strip() in CUI][:2]) or "음식점"
                        res.append(item(o, " · ".join(v for v in (kind, where(muni, o["la"], o["ln"])) if v), "V" if re.search("국수|국밥|만두|noodle|해장국|칼국수", o["n"] + o.get("cuisine", "")) else "M"))
            if len(res) < 6:
                res += [x for x in g["fd"] if key(x["n"]) not in used][:8 - len(res)]
            if len(res) < 6 or len(new_st) < 3:
                thin.append(f"{c['name']} 식당 {len(res)} 숙소 {len(new_st)}")
            g["fd"] = res
            if new_st:
                g["st"] = new_st
        if "--write" in sys.argv:
            f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("적은 곳:", ", ".join(thin) or "없음")


if __name__ == "__main__":
    main()
