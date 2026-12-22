# -*- coding: utf-8 -*-
"""해외 도시 식당 목록을 다시 만든다.

위키보이지 공식 덤프에서 뽑은 목록(wv_list.json) 중 최근에 확인된 곳을 고르고,
OpenStreetMap에 같은 이름이 가까이 등록돼 있는지로 한 번 더 확인한다.

  python -I -X utf8 scripts/world_food.py <자료폴더> names      # 후보를 고르고 이름 목록을 남긴다
  python -I -X utf8 scripts/world_food.py <자료폴더> osm [초]   # 이름으로 지도 자료를 묻는다 (여러 번 이어서)
  python -I -X utf8 scripts/world_food.py <자료폴더> final      # food_new.json 을 만든다
  python -I -X utf8 scripts/world_food.py <자료폴더> fill [초]  # 12곳이 안 되는 도시 주변의 지도 등록 식당을 받는다 (다음 final 때 쓰인다)
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
YEAR = 2022
DAY = {"monday": 0, "mon": 0, "m": 0, "tuesday": 1, "tues": 1, "tue": 1, "tu": 1, "wednesday": 2, "wed": 2, "w": 2, "thursday": 3, "thurs": 3, "thur": 3, "thu": 3, "th": 3,
       "friday": 4, "fri": 4, "f": 4, "saturday": 5, "sat": 5, "sa": 5, "sunday": 6, "sun": 6, "su": 6}
OH = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
_D = r"(?:mondays?|mon|m|tuesdays?|tues?|tu|wednesdays?|wed|w|thursdays?|thurs?|thu|th|fridays?|fri|f|saturdays?|sat|sa|sundays?|sun|su)"
TOK = re.compile(rf"(?P<dr>\b{_D}\b\s*-\s*\b{_D}\b)|(?P<d>\b{_D}\b)|(?P<all>\b(?:daily|every ?day)\b)|(?P<t>(?P<h1>\d{{1,2}})(?:[:.](?P<m1>\d{{2}}))?\s*(?P<a1>am|pm)?\s*-\s*(?P<h2>\d{{1,2}})(?:[:.](?P<m2>\d{{2}}))?\s*(?P<a2>am|pm)?)|(?P<c>\bclosed\b)|(?P<x>[a-z]{{3,}})", re.I)


def km(a, b, c, d):
    r = math.radians
    x = math.sin(r(c - a) / 2) ** 2 + math.cos(r(a)) * math.cos(r(c)) * math.sin(r(d - b) / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def _t(h, m, ap):
    h, m = int(h), int(m or 0)
    if ap:
        h = h % 12 + (12 if ap.lower() == "pm" else 0)
    return h * 60 + m


def to_oh(text):
    """'Mon-Thu 6-8PM, Fri-Sun noon-2PM' → 'Mo-Th 18:00-20:00; Fr-Su 12:00-14:00'. 확실히 읽히지 않으면 빈 문자열."""
    s = re.sub(r"[–—−]", "-", str(text or "")).lower()
    s = re.sub(r"\([^)]*\)", "", s)
    if not s or re.search(r"\b(from|until|till|by|appointment|reservation|season|winter|summer|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|break|last|weekday|weekend|holiday|except|varies|check|late|dawn|sunset|sunrise|only|some|usually)", s):
        return ""
    s = re.sub(r"\bnoon\b", "12pm", re.sub(r"\bmidnight\b", "12am", s)).replace("a.m.", "am").replace("p.m.", "pm")
    if re.fullmatch(r"\s*(daily|every ?day)?\s*(24/7|24 ?h(ou)?rs?)( daily| a day)?\s*", s):
        return "24/7"
    rules, cur, tf = [], None, False
    for m in TOK.finditer(s):
        if m.group("x"):
            if m.group("x") in ("and", "lunch", "dinner", "open", "hrs", "hours", "kitchen"):
                continue
            return ""
        if m.group("dr") or m.group("d") or m.group("all"):
            if m.group("all"):
                ds = list(range(7))
            elif m.group("dr"):
                a, b = (DAY[x.strip().rstrip("s") if x.strip() not in DAY else x.strip()] for x in m.group("dr").split("-"))
                ds = [(a + i) % 7 for i in range((b - a) % 7 + 1)]
            else:
                x = m.group("d")
                ds = [DAY[x if x in DAY else x.rstrip("s")]]
            if cur and cur["t"] and not cur["d"]:
                cur["d"], tf = ds, True
            elif cur and not cur["t"] and not cur.get("c"):
                cur["d"] += ds
            elif cur and tf and cur["t"] and m.start() and not re.search(r"\d", s[cur["e"]:m.start()]):
                cur["d"] += ds
            elif cur and cur.get("c") and not cur["d"]:
                cur["d"] = ds
            else:
                cur = {"d": ds, "t": [], "e": m.end()}
                rules.append(cur)
        elif m.group("t"):
            a1, a2 = m.group("a1"), m.group("a2")
            if a2 and not a1:
                h1, h2 = int(m.group("h1")), int(m.group("h2"))
                a1 = a2 if (h1 % 12) < (h2 % 12) or h2 == 12 and a2 == "am" and h1 < 12 else ("am" if a2 == "pm" else "pm")
                if h2 == 12 and a2 == "am":
                    a1 = "pm"
            if (a1 is None and a2 is None) and int(m.group("h1")) < 5 and int(m.group("h2")) <= 12:
                return ""
            x, y = _t(m.group("h1"), m.group("m1"), a1), _t(m.group("h2"), m.group("m2"), a2)
            if x > 1440 or y > 1440 or x == y:
                return ""
            if not cur or (tf and cur["d"]) or cur.get("c"):
                cur = {"d": [], "t": [], "e": m.end()}
                rules.append(cur)
            cur["t"].append((x, y))
            cur["e"] = m.end()
        elif m.group("c"):
            cur = {"d": [], "t": [], "c": 1, "e": m.end()}
            rules.append(cur)
    day, off = {}, set()
    for r in rules:
        if r.get("c"):
            if not r["d"]:
                return ""
            off |= set(r["d"])
            continue
        if not r["t"]:
            return ""
        for d in r["d"] or range(7):
            day.setdefault(d, [])
            day[d] += [t for t in r["t"] if t not in day[d]]
    for d in off:
        day.pop(d, None)
    if not day or len(day) < 3:
        return ""
    f = lambda v: f"{v // 60:02d}:{v % 60:02d}"
    val = {d: ",".join(f"{f(a)}-{f(b)}" for a, b in sorted(ts)) for d, ts in day.items()}
    out, d = [], 0
    while d < 7:
        if d not in val:
            out.append((OH[d], "off"))
            d += 1
            continue
        e = d
        while e + 1 < 7 and val.get(e + 1) == val[d]:
            e += 1
        out.append((OH[d] if e == d else f"{OH[d]}-{OH[e]}", val[d]))
        d = e + 1
    return "; ".join(f"{a} {b}" for a, b in out)


TAGS = [("미쉐린", r"michelin"), ("스시", r"\bsushi|sashimi"), ("라멘", r"\bramen"), ("우동", r"\budon"), ("소바", r"\bsoba"), ("이자카야", r"izakaya"), ("야키토리", r"yakitori"), ("오코노미야키", r"okonomiyaki"), ("장어덮밥", r"\bunagi|\beel\b"), ("야키니쿠", r"yakiniku"),
        ("돈카츠", r"tonkatsu"), ("덴푸라", r"tempura"), ("딤섬", r"dim ?sum"), ("훠궈", r"hot ?pot|huoguo"), ("북경오리", r"peking duck|roast duck|beijing duck"), ("만두", r"dumpling|jiaozi|gyoza|pierogi|khinkali|momo\b"), ("국수", r"noodle|pho\b|laksa"), ("쌀국수", r"\bpho\b|rice noodle"),
        ("카레", r"\bcurry|curries"), ("케밥", r"kebab|kebap|shawarma|döner|doner"), ("팔라펠", r"falafel"), ("피자", r"pizz"), ("파스타", r"\bpasta|spaghetti|gnocchi|ravioli"), ("리소토", r"risotto"), ("파에야", r"paella"), ("타파스", r"tapas|pintxo"), ("스테이크", r"steak"), ("버거", r"burger"),
        ("바비큐", r"barbecue|\bbbq\b|grill(ed)? meat|asado|parrilla"), ("타코", r"\btaco|burrito|quesadilla"), ("세비체", r"ceviche"), ("피시앤칩스", r"fish (and|&|n) chips"), ("해산물", r"seafood|\bfish\b|oyster|lobster|prawn|shrimp|crab|squid|octopus"), ("퐁뒤", r"fondue|raclette"), ("슈니첼", r"schnitzel"),
        ("소시지", r"sausage|bratwurst|wurst"), ("굴라시", r"goulash|gulyás"), ("샌드위치", r"sandwich|panini|bagel|bánh mì|banh mi"), ("브런치", r"brunch"), ("뷔페", r"buffet"), ("크레페", r"crêpe|crepe|galette"), ("수프", r"\bsoup"), ("비건", r"\bvegan"), ("채식", r"vegetarian"),
        ("전통 음식", r"traditional|home-?style|authentic|local (dish|cuisine|food|special)|regional|typical")]
CUIS = [("한식", r"\bkorean"), ("일식", r"\bjapanese"), ("중식", r"\bchinese|cantonese|sichuan|szechuan|hunan"), ("태국 음식", r"\bthai\b"), ("베트남 음식", r"vietnamese"), ("인도 음식", r"\bindian|tandoor|punjabi|biryani"), ("네팔 음식", r"nepal|newari"), ("말레이 음식", r"\bmalay|nyonya|peranakan"),
        ("인도네시아 음식", r"indonesian|balinese|nasi goreng"), ("필리핀 음식", r"filipino|philippine"), ("이탈리아 음식", r"italian|trattoria|osteria|roman cuisine|sicilian|neapolitan|venetian|tuscan"), ("프랑스 음식", r"french|bistro|brasserie|provençal"), ("스페인 음식", r"\bspanish|catalan|basque|andalus"),
        ("포르투갈 음식", r"portuguese|bacalhau"), ("그리스 음식", r"\bgreek|taverna|souvlaki|gyros"), ("터키 음식", r"turkish|\bmeze|ottoman"), ("중동 음식", r"middle eastern|lebanese|arab|persian|iranian|syrian|yemeni|emirati"), ("이스라엘 음식", r"israeli|kosher"), ("독일 음식", r"\bgerman|bavarian|swabian"),
        ("오스트리아 음식", r"austrian|viennese"), ("스위스 음식", r"\bswiss"), ("체코 음식", r"\bczech|bohemian"), ("헝가리 음식", r"hungarian"), ("폴란드 음식", r"\bpolish"), ("러시아 음식", r"russian|ukrain"), ("북유럽 음식", r"nordic|swedish|danish|norwegian|finnish|icelandic|scandinav"),
        ("영국 음식", r"\bbritish|english breakfast|scottish"), ("아일랜드 음식", r"\birish"), ("멕시코 음식", r"mexican"), ("페루 음식", r"peruvian"), ("브라질 음식", r"brazilian|churrasc"), ("아르헨티나 음식", r"argentin"), ("미국 음식", r"american|soul food|cajun|creole|tex-mex|diner"), ("모로코 음식", r"moroccan|tagine|tajine|couscous"),
        ("에티오피아 음식", r"ethiopian|eritrean"), ("아프리카 음식", r"\bafrican"), ("스리랑카 음식", r"sri lankan"), ("지중해 음식", r"mediterranean"), ("하와이 음식", r"hawaiian|\bpoke\b"), ("퓨전", r"fusion"), ("세계 음식", r"international")]
FEAT = [("전망 좋은 곳", r"\bviews?\b|overlook|panoram"), ("루프탑", r"rooftop|roof terrace"), ("야외석", r"terrace|outdoor|garden|patio|courtyard"), ("예약 권장", r"reserv|book ahead|booking (is )?recommend"), ("줄 서는 집", r"\bqueue|long line|line up|popular with"), ("현지인 많은 곳", r"locals\b"), ("늦게까지", r"late[- ]night|24 hours")]
CAFE = re.compile(r"\bcaf[eé]s?\b|caff[eè]\b|coffee|bakery|bak(?:ery|eries|ehouse)|tea ?(room|house|shop)|ice ?cream|gelat|dessert|pastr|patisserie|pasticceria|chocolat|donut|doughnut|juice|smoothie|cake|cupcake|creperie", re.I)
BAR = re.compile(r"\b(pub|bar|brewery|brewpub|taproom|cocktails?|night ?club|lounge)\b", re.I)
FAST = re.compile(r"mcdonald|\bkfc\b|burger king|subway\b|starbucks|domino|pizza hut|wendy|taco bell|dunkin|costa coffee|pret a manger|five guys|food ?court|supermarket|grocery|convenience|7-eleven|market\b(?!.*restaurant)|vending|self-catering|cooking (class|school)", re.I)
SHUT = re.compile(r"permanently closed|now closed|closed (down|permanently|its doors|in 20\d\d|as of|since|for good|until further)|(has|have|had) (been )?closed|no longer (open|exist|operat)|out of business|temporarily closed|shut down|under renovation|closed for renovation", re.I)


# 나라별 현지 음식(지도에서 채울 때 먼저 고른다). 없는 나라는 가리지 않는다.
LOCAL = {"JP": "일식 스시 라멘 우동 소바 국수 이자카야 야키토리 오코노미야키 야키니쿠 돈카츠 덴푸라 카레 해산물 오키나와 전통 닭요리", "CN": "중식 국수 훠궈 딤섬 만두 전통 바비큐 해산물", "TW": "중식 국수 훠궈 딤섬 만두 전통 해산물 채식", "MO": "포르투갈 중식 국수 딤섬 전통 해산물", "HK": "중식 국수 딤섬 전통 해산물",
         "VN": "베트남 국수 전통 해산물 쌀국수", "TH": "태국 국수 전통 해산물 그릴", "LA": "라오스 국수 전통 태국", "KH": "캄보디아 전통 국수", "PH": "필리핀 해산물 바비큐 그릴 전통 닭요리", "ID": "인도네시아 발리 해산물 전통", "MY": "말레이 중식 인도 해산물 국수 전통", "IN": "인도 채식 카레 전통 해산물", "NP": "네팔 인도 만두 전통",
         "LK": "스리랑카 카레 해산물 전통", "MV": "해산물 전통 인도", "KZ": "전통 우즈베크 그릴 바비큐 만두 조지아", "UZ": "우즈베크 전통 그릴 바비큐 케밥", "MN": "전통 바비큐 훠궈 몽골", "TR": "터키 케밥 전통 그릴 바비큐 해산물 지중해", "GR": "그리스 해산물 지중해 전통 그릴", "IT": "이탈리아 피자 파스타 전통 해산물", "ES": "스페인 타파스 해산물 전통 지중해",
         "FR": "프랑스 크레페 전통 해산물", "CH": "스위스 전통 이탈리아 프랑스", "JO": "중동 케밥 전통 그릴", "QA": "중동 케밥 전통 해산물", "EG": "중동 케밥 전통 해산물 그릴", "MA": "모로코 전통 해산물 그릴", "AZ": "전통 케밥 그릴 중동", "TZ": "아프리카 해산물 전통 인도", "MU": "인도 해산물 전통 프랑스", "BO": "전통 피자 그릴", "PE": "페루 해산물 전통 닭요리",
         "US": "미국 버거 스테이크 해산물 바비큐 하와이 그릴 전통"}


# 현지 글자로만 등록된 이름의 한글 읽기. 읽는 법이 확실하지 않은 이름은 원래 글자 그대로 둔다.
KO = {"億品鍋": "이핀궈", "金吉利麵館": "진지리 면관", "大眾扁食店": "다중 볜스뎬", "車頭虱目魚店": "처터우 스무위뎬", "鄧師傅功夫菜": "덩스푸 궁푸차이", "清祺素食點心部": "칭치 채식 딤섬", "秋福米线": "추푸 미셴", "平乐面馆": "핑러 면관", "外婆家（西湖断桥店）": "와이포자 시후 돤차오점",
      "包笼天下": "바오룽톈샤", "云中鱼蒸汽石锅鱼·腊排骨": "윈중위 스궈위", "香香牛肉坊·高原鲜切酸汤牦牛肉火塘火锅花园餐厅": "샹샹 야크 훠궈", "桥香园": "차오샹위안", "土鸡石锅米线": "투지 스궈 미셴", "玉将麵": "위장몐", "正黄旗海鲜烧烤大排档": "정황치 해산물 구이", "碰海·海鲜小馆(星海广场店)": "펑하이 해산물관 싱하이광장점",
      "品海楼(老虎滩·渔人码头店)": "핀하이러우 위런마터우점", "天天渔港": "톈톈 위강", "心悦饺子馆": "신웨 교자관", "宏达烧烤": "훙다 구이", "李先生牛肉麪大王": "리셴성 우육면", "百味沙滩烧烤": "바이웨이 해변 구이", "开禾沙茶面": "카이허 사차몐", "割烹竹": "갓포 다케", "伊良部食堂ちゃんぷる": "이라부 식당 찬푸루",
      "資さんうどん": "스케산 우동", "油そば専門店　兎": "아부라소바 우사기", "東京油総本店　熊本組": "도쿄 아부라 총본점 구마모토구미", "三八ラーメン住吉店": "산파치 라멘 스미요시점", "割烹浜乃瀬": "갓포 하마노세", "大淀河畔 みやちく": "오요도카한 미야치쿠", "辛麵屋 桝元 宮崎中央通店": "가라멘야 마스모토 미야자키 주오도리점",
      "道後いなり ゆのや": "도고 이나리 유노야", "壽司花": "스시 하나", "壽ゑ廣餃子 立町店": "스에히로 교자 다테마치점", "鳥勝商店": "도리카쓰 상점", "雲丹 まるひら": "우니 마루히라", "閻魔軒": "엔마켄", "えんま坂": "엔마자카", "やきとり一平 登別店": "야키토리 잇페이 노보리베쓰점",
      "鳥さく イオンモール鳥取北店": "도리사쿠 이온몰 돗토리키타점", "焼き鳥のこころ屋": "야키토리 고코로야", "富良野侘助": "후라노 와비스케", "アペカムイ": "아페카무이", "กระบี่สินโอชาเบเกอรี่": "끄라비 신오차 베이커리"}
SKIP = re.compile(r"^\d{5,}$|躺营露营|陳家雙寶|札幌海鮮丸|^1001$|food bank|푸드뱅크", re.I)


def is_local(cc, kinds):
    loc = LOCAL.get(cc, "").split()
    return not loc or any(k.replace(" 음식", "") in loc for k in kinds)


def desc_ko(name, d):
    txt = f"{name} . {d}"
    a = [k for k, rx in CUIS if re.search(rx, txt, re.I)][:1]
    b = [k for k, rx in TAGS if re.search(rx, txt, re.I)]
    if "비건" in b and "채식" in b:
        b.remove("채식")
    if "쌀국수" in b and "국수" in b:
        b.remove("국수")
    if a and a[0] == "세계 음식" and b:
        a = []
    if a and "전통 음식" in b:
        b.remove("전통 음식")
    c = [k for k, rx in FEAT if re.search(rx, d, re.I)][:1]
    if not a and not b and CAFE.search(txt):
        a = ["카페"]
    return " · ".join((a + b[:2] + c)[:4])


CUI = {"korean": "한식", "japanese": "일식", "sushi": "스시", "ramen": "라멘", "udon": "우동", "soba": "소바", "noodle": "국수", "izakaya": "이자카야", "yakitori": "야키토리", "okonomiyaki": "오코노미야키", "yakiniku": "야키니쿠", "tonkatsu": "돈카츠", "tempura": "덴푸라", "curry": "카레",
       "chinese": "중식", "dim_sum": "딤섬", "hotpot": "훠궈", "hot_pot": "훠궈", "dumpling": "만두", "dumplings": "만두", "thai": "태국 음식", "vietnamese": "베트남 음식", "indian": "인도 음식", "nepalese": "네팔 음식", "malay": "말레이 음식", "malaysian": "말레이 음식", "indonesian": "인도네시아 음식",
       "filipino": "필리핀 음식", "italian": "이탈리아 음식", "pizza": "피자", "pasta": "파스타", "french": "프랑스 음식", "spanish": "스페인 음식", "tapas": "타파스", "portuguese": "포르투갈 음식", "greek": "그리스 음식", "turkish": "터키 음식", "kebab": "케밥", "arab": "중동 음식", "lebanese": "중동 음식",
       "mexican": "멕시코 음식", "peruvian": "페루 음식", "american": "미국 음식", "burger": "버거", "steak_house": "스테이크", "steak": "스테이크", "barbecue": "바비큐", "bbq": "바비큐", "seafood": "해산물", "fish": "해산물", "fish_and_chips": "피시앤칩스", "vegetarian": "채식", "vegan": "비건", "asian": "아시아 음식",
       "international": "세계 음식", "regional": "전통 음식", "local": "전통 음식", "mediterranean": "지중해 음식", "crepe": "크레페", "german": "독일 음식", "polynesian": "폴리네시아 음식", "hawaiian": "하와이 음식", "moroccan": "모로코 음식", "african": "아프리카 음식", "russian": "러시아 음식",
       "georgian": "조지아 음식", "uzbek": "우즈베크 음식", "lao": "라오스 음식", "laotian": "라오스 음식", "khmer": "캄보디아 음식", "balinese": "발리 음식", "okinawan": "오키나와 음식", "chicken": "닭요리", "grill": "그릴", "soup": "수프", "swiss": "스위스 음식", "austrian": "오스트리아 음식"}
key = lambda s: re.sub(r"[^0-9a-zà-ɏ぀-ヿ一-鿿가-힣฀-๿Ѐ-ӿͰ-Ͽ؀-ۿ]", "", str(s or "").lower())


def tier(x):
    s = x.get("s", "")
    if re.search(r"budget|cheap|street food|hawker|fast", s):
        return "V"
    if re.search(r"splurge|upscale|expensive|fine dining", s):
        return "L"
    return "V" if re.search(r"\bcheap|inexpensive|budget\b", x["d"], re.I) else ("L" if re.search(r"fine dining|michelin|upscale|splurge", x["d"], re.I) else "M")


def load(W):
    cat = {c["id"]: c for c in json.loads((ROOT / "data" / "world_catalog.json").read_text(encoding="utf-8"))}
    cur = {}
    for f in (ROOT / "data" / "world_guides").glob("*.json"):
        if f.name.startswith("kr") or "food" in f.name:
            continue
        cur.update(json.loads(f.read_text(encoding="utf-8"))["cities"])
        b = W / "wg_before" / f.name   # 이름·숙소는 처음 상태의 자료에서 읽어 여러 번 돌려도 결과가 같게 한다
        if b.exists():
            for c, r in json.loads(b.read_text(encoding="utf-8"))["cities"].items():
                if c in cur:
                    cur[c].update(fd=r.get("fd", []), st=r.get("st", []))
    pages = json.loads((W / "wv_list.json").read_text(encoding="utf-8"))["pages"]
    eats, grid = {}, {}
    for t, v in pages.items():
        for x in v:
            if x["k"] != "eat":
                continue
            x["pg"] = t
            y = re.match(r"(20\d\d)", x["e"] or "")
            x["y"] = int(y.group(1)) if y else 0
            try:
                x["la"], x["ln"] = round(float(x["la"]), 5), round(float(x["ln"]), 5)
            except (TypeError, ValueError):
                x["la"] = x["ln"] = None
                eats.setdefault(t.split("/")[0], []).append(x)
                continue
            grid.setdefault((math.floor(x["la"]), math.floor(x["ln"])), []).append(x)
    return cat, cur, eats, grid


def near(grid, la, ln, r):
    dy, dx = r / 111, r / max(20, 111 * math.cos(math.radians(la)))
    out = []
    for a in range(math.floor(la - dy), math.floor(la + dy) + 1):
        for b in range(math.floor(ln - dx), math.floor(ln + dx) + 1):
            for x in grid.get((a, b), []):
                k = km(la, ln, x["la"], x["ln"])
                if k <= r:
                    out.append((k, x))
    return out


def base_score(k, x):
    age = {2026: 0, 2025: 1, 2024: 2, 2023: 3.5, 2022: 6, 2021: 9, 2020: 12}.get(x["y"], 16 if x["y"] else 13)
    txt = f"{x['n']} {x['d']}"
    s = age + k * .45 - (1.5 if x["h"] else 0) - (1 if len(x["d"]) > 60 else 0)
    s += 9 if FAST.search(txt) else 0
    s += 5 if CAFE.search(x["n"]) or (CAFE.search(x["d"][:60]) and not re.search("restaurant", x["d"], re.I)) else 0
    s += 5 if BAR.search(x["n"]) else 0
    return s


def candidates(cid, cat, cur, grid, eats, n=70):
    g, rec = cat[cid], cur[cid]
    pts = [(g["lat"], g["lng"])] + [(x["la"], x["ln"]) for x in rec["sp"][:6] if km(g["lat"], g["lng"], x["la"], x["ln"]) < 15]
    for r in (6, 12, 25, 45):
        c = {}
        for i, (a, b) in enumerate(pts if r <= 12 else pts[:1]):
            for k, x in near(grid, a, b, r if i == 0 else min(r, 3)):
                kk = key(x["n"])
                if not kk or SHUT.search(x["d"]):
                    continue
                k0 = min(k, km(g["lat"], g["lng"], x["la"], x["ln"]))
                if kk not in c or c[kk][1]["y"] < x["y"]:
                    c[kk] = (k0, x)
        if sum(1 for k, x in c.values() if x["y"] >= YEAR) >= 28:
            break
    out = sorted(((base_score(k, x), k, x) for k, x in c.values()), key=lambda z: z[0])[:n]
    for x in eats.get((rec.get("wv") or "").replace("_", " "), []):
        kk = key(x["n"])
        if kk and kk not in c and not SHUT.search(x["d"]):
            c[kk] = (3, x)
            out.append((base_score(3, x), 3, x))
    return out


def gone_hotels(W, cur):
    """앱의 숙소 가운데 원문에 문을 닫았다고 적힌 곳(2025년 이후에 고친 글만)."""
    ix = {}
    for v in json.loads((W / "wv_list.json").read_text(encoding="utf-8"))["pages"].values():
        for x in v:
            if x["k"] == "sleep" and SHUT.search(x["d"]) and (x["e"] or "") >= "2025":
                for n in (x["n"], x["alt"]):
                    if n:
                        ix.setdefault(key(n), []).append(x)
    out = {}
    for cid, rec in cur.items():
        for x in rec["st"]:
            for y in ix.get(key(x.get("en", x["n"])), []):
                try:
                    if km(x["la"], x["ln"], float(y["la"]), float(y["ln"])) < 3:
                        out.setdefault(cid, []).append(key(x.get("en", x["n"])))
                        break
                except (TypeError, ValueError):   # 좌표가 없으면 이름이 충분히 길 때만 같은 곳으로 본다
                    if len(key(y["n"])) >= 14:
                        out.setdefault(cid, []).append(key(x.get("en", x["n"])))
                        break
    return out


def main():
    W, mode = Path(sys.argv[1]), sys.argv[2]
    cat, cur, eats, grid = load(W)
    f_c, f_o = W / "food_cand.json", W / "food_osm.json"
    if mode == "names":
        out = {c: [[round(s, 1), round(k, 2), x] for s, k, x in candidates(c, cat, cur, grid, eats)] for c in cur}
        f_c.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
        ns = {n for v in out.values() for _, _, x in v for n in (x["n"], x["alt"]) if n}
        print("도시", len(out), "후보", sum(len(v) for v in out.values()), "이름", len(ns), "후보 16곳 미만", [cat[c]["name"] for c, v in out.items() if len(v) < 16])
        return
    cand = json.loads(f_c.read_text(encoding="utf-8"))
    if mode == "osm":
        limit, t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 50, time.time()
        done = json.loads(f_o.read_text(encoding="utf-8")) if f_o.exists() else {}
        names = sorted({n for v in cand.values() for _, _, x in v for n in (x["n"], x["alt"]) if n and '"' not in n and "\\" not in n} - set(done))
        print("남은 이름", len(names), flush=True)
        for i in range(0, len(names), 400):
            if time.time() - t0 > limit:
                break
            b = names[i:i + 400]
            q = ("PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> SELECT ?n ?w ?oh ?am ?cu WHERE { VALUES ?n { " + " ".join(f'"{n}"' for n in b)
                 + " } ?s osmkey:name ?n . ?s osmkey:amenity ?am . VALUES ?am { \"restaurant\" \"cafe\" \"fast_food\" \"bar\" \"pub\" \"food_court\" \"ice_cream\" \"biergarten\" } ?s geo:hasGeometry/geo:asWKT ?w . OPTIONAL { ?s osmkey:opening_hours ?oh } OPTIONAL { ?s osmkey:cuisine ?cu } }")
            try:
                r = urllib.request.Request("https://qlever.dev/api/osm-planet", data=urllib.parse.urlencode({"query": q}).encode(), headers={"User-Agent": "place-data-build/1.0", "Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded"})
                d = json.load(urllib.request.urlopen(r, timeout=60))
            except Exception as e:  # noqa: BLE001
                print(i, repr(e)[:120], (e.read()[:200] if hasattr(e, "read") else ""), flush=True)
                break
            for n in b:
                done[n] = []
            for x in d["results"]["bindings"]:
                m = re.search(r"(-?\d+\.\d+) (-?\d+\.\d+)", x["w"]["value"])
                if m:
                    done[x["n"]["value"]].append([round(float(m.group(2)), 5), round(float(m.group(1)), 5), x.get("oh", {}).get("value", ""), x["am"]["value"], x.get("cu", {}).get("value", "")])
            f_o.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8")
            print(i, sum(1 for n in b if done[n]), round(time.time() - t0), "초", flush=True)
            time.sleep(.6)
        return
    f_f = W / "food_fill.json"
    if mode == "fill":
        limit, t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 50, time.time()
        new = json.loads((W / "food_new.json").read_text(encoding="utf-8"))
        fill = json.loads(f_f.read_text(encoding="utf-8")) if f_f.exists() else {}
        todo = [c for c, v in new.items() if len(v) < 14 and c not in fill]
        print("채울 도시", len(todo), flush=True)
        for i in range(0, len(todo), 6):
            if time.time() - t0 > limit:
                break
            b, pts = todo[i:i + 6], {}
            for c in b:
                g = cat[c]
                for la, ln in [(g["lat"], g["lng"])] + [(x["la"], x["ln"]) for x in cur[c]["sp"][:8] if km(g["lat"], g["lng"], x["la"], x["ln"]) < 25]:
                    pts[f"POINT({ln:.4f} {la:.4f})"] = c
            q = ("PREFIX k: <https://www.openstreetmap.org/wiki/Key:> PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX qlss: <https://qlever.cs.uni-freiburg.de/spatialSearch/> SELECT * WHERE { VALUES ?c { "
                 + " ".join(f'"{p}"^^geo:wktLiteral' for p in pts) + " } SERVICE qlss: { _:config qlss:algorithm qlss:s2 ; qlss:left ?c ; qlss:right ?g ; qlss:maxDistance 3000 ; qlss:payload qlss:all . { ?s k:amenity \"restaurant\" . ?s k:name ?n . ?s geo:hasGeometry/geo:asWKT ?g . "
                 "OPTIONAL { ?s k:cuisine ?cu } OPTIONAL { ?s k:opening_hours ?oh } OPTIONAL { ?s <https://www.openstreetmap.org/wiki/Key:name:en> ?en } OPTIONAL { ?s <https://www.openstreetmap.org/wiki/Key:name:ko> ?ko } OPTIONAL { ?s k:website ?web } OPTIONAL { ?s k:phone ?ph } OPTIONAL { ?s k:brand ?br } OPTIONAL { ?s k:check_date ?cd } OPTIONAL { ?s k:wikidata ?wd } } } }")
            try:
                r = urllib.request.Request("https://qlever.dev/api/osm-planet", data=urllib.parse.urlencode({"query": q}).encode(), headers={"User-Agent": "place-data-build/1.0", "Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded"})
                d = json.load(urllib.request.urlopen(r, timeout=60))
            except Exception as e:  # noqa: BLE001
                print(i, repr(e)[:120], (e.read()[:300] if hasattr(e, "read") else ""), flush=True)
                break
            for c in b:
                fill[c] = {}
            norm = {tuple(round(float(v), 3) for v in re.findall(r"-?\d+\.\d+", p)): c for p, c in pts.items()}
            for x in d["results"]["bindings"]:
                v = {k: y["value"] for k, y in x.items()}
                c = norm.get(tuple(round(float(z), 3) for z in re.findall(r"-?\d+\.\d+", v["c"])))
                m = re.search(r"(-?\d+\.\d+) (-?\d+\.\d+)", v["g"])
                if c and m and not v.get("br"):
                    fill[c][v["s"]] = [v["n"], v.get("en", ""), v.get("ko", ""), round(float(m.group(2)), 5), round(float(m.group(1)), 5), v.get("cu", ""), v.get("oh", ""), sum(bool(v.get(k)) for k in ("web", "ph")), v.get("cd", ""), v.get("wd", "")]
            f_f.write_text(json.dumps(fill, ensure_ascii=False), encoding="utf-8")
            print(i, {c: len(fill[c]) for c in b}, round(time.time() - t0), "초", flush=True)
        return
    osm = json.loads(f_o.read_text(encoding="utf-8")) if f_o.exists() else {}
    fill = json.loads(f_f.read_text(encoding="utf-8")) if f_f.exists() else {}
    out, C = {}, {"식당": 0, "지도 확인": 0, "2024년 이후": 0, "2022년 이후": 0, "여는 시간": 0, "설명 없음": 0}
    for cid, v in cand.items():
        rec = cur[cid]
        pool = []
        for s, k, x in v:
            g = cat[cid]
            if x["la"] is None:
                hit = sorted((o for n in (x["n"], x["alt"]) for o in osm.get(n, []) if km(g["lat"], g["lng"], o[0], o[1]) < 15), key=lambda o: km(g["lat"], g["lng"], o[0], o[1]))
                if not hit:
                    continue
                x["la"], x["ln"] = hit[0][:2]
                k = km(g["lat"], g["lng"], x["la"], x["ln"])
                s += (k - 3) * .45
            else:
                hit = [o for n in (x["n"], x["alt"]) for o in osm.get(n, []) if km(x["la"], x["ln"], o[0], o[1]) < .5]
            pool.append((s - (6 if hit else 0), k, x, hit))
        # 도심 12km 안이거나 이 도시 명소 4km 안에 있는 곳만 (다른 도시가 더 가까운 곳은 명소 바로 곁일 때만)
        g, sp10 = cat[cid], [(z["la"], z["ln"]) for z in rec["sp"][:14]]

        def fits(la, ln):
            k0, ks = km(g["lat"], g["lng"], la, ln), min((km(a, b, la, ln) for a, b in sp10), default=99)
            other = min((km(o["lat"], o["lng"], la, ln) for o in cat.values() if o["id"] != cid and abs(o["lat"] - la) < 1 and abs(o["lng"] - ln) < 1.5), default=999)
            return ks <= 2 or (other >= k0 and (k0 <= 12 or ks <= 4))
        pool = sorted((z for z in pool if fits(z[2]["la"], z[2]["ln"])), key=lambda z: z[0])
        res, cafe, seen = [], 0, set()

        def usable(x):
            return not (SKIP.search(x["n"]) or FAST.search(f"{x['n']} {x['d'][:80]}") or len(x["n"]) > 60 or re.search(r"\b(hotel|hostel|guest ?house|resort)s?$", x["n"], re.I))
        pool = [z for z in pool if usable(z[2])]
        # 명소마다 걸어서 갈 만한 곳을 먼저 두 곳씩, 나머지는 점수순
        first, got = [], set()
        for _ in range(2):
            for a0, b0 in sp10[:12]:
                z = next((z for z in pool if id(z[2]) not in got and not CAFE.search(z[2]["n"]) and not BAR.search(z[2]["n"]) and (z[2]["y"] >= YEAR or z[3]) and km(a0, b0, z[2]["la"], z[2]["ln"]) < 1.3), None)
                if z:
                    got.add(id(z[2]))
                    first.append(z)
        for s, k, x, hit in sorted(first, key=lambda z: z[0])[:14] + [z for z in pool if id(z[2]) not in got] + sorted(first, key=lambda z: z[0])[14:]:
            if len(res) >= 18:
                break
            is_cafe = bool(CAFE.search(x["n"])) or bool(BAR.search(x["n"]))
            nk = key(x["n"])
            if nk in seen or (is_cafe and cafe >= 2):
                continue
            if x["y"] < YEAR and not hit and len(res) >= 8:
                continue
            r = {"n": x["n"], "t": tier(x), "la": round(x["la"], 4), "ln": round(x["ln"], 4)}
            d = desc_ko(x["n"], x["d"] + " " + " ".join(h[4].replace(";", " ").replace("_", " ") for h in hit))
            if d:
                r["d"] = d
            else:
                C["설명 없음"] += 1
            if x["alt"] and re.search(r"[぀-ヿ一-鿿฀-๿Ѐ-ӿͰ-Ͽ؀-ۿ가-힣]", x["alt"]) and len(x["alt"]) <= 40:
                r["a"] = x["alt"]
            h = next((o[2] for o in hit if o[2] and len(o[2]) <= 90 and re.search(r"\d:\d\d", o[2])), "") or to_oh(x["h"])
            if h:
                r["h"] = h
                C["여는 시간"] += 1
            res.append(r)
            seen.add(nk)
            cafe += is_cafe
            C["식당"] += 1
            C["지도 확인"] += bool(hit)
            C["2024년 이후"] += x["y"] >= 2024
            C["2022년 이후"] += x["y"] >= 2022
        if len(res) < 14 and fill.get(cid):
            more = []
            spots = [(g["lat"], g["lng"])] + [(x["la"], x["ln"]) for x in rec["sp"][:8]]
            for n, en, kn, la, ln, cu, oh, web, cd, wd in fill[cid].values():
                d = [CUI[c] for c in re.split(r"[;,]\s*", cu.lower()) if c in CUI]
                lat = en or (n if re.search("[A-Za-z]", n) and not re.search(r"[぀-ヿ一-鿿฀-๿؀-ۿЀ-ӿ]", n) else "")
                if not d or not fits(la, ln) or SKIP.search(n) or not (lat or kn or re.search(r"[぀-ヿ一-鿿]", n)) or FAST.search(f"{n} {en}") or CAFE.search(f"{n} {en}") or len(n) > 45:
                    continue
                s = min(km(la, ln, a, b) for a, b in spots) * .8 + km(la, ln, *spots[0]) * .12 - 3 * bool(oh) - 1.2 * web - 2 * bool(kn or lat) - 2 * (cd[:4] >= "2023") - 2 * bool(wd) + (0 if is_local(g["cc"], d) else 6)
                more.append((s, n, lat, kn, la, ln, d, oh))
            kinds, foreign = {}, 0
            for s, n, lat, kn, la, ln, d, oh in sorted(more, key=lambda z: z[0]):
                if not is_local(g["cc"], d):
                    foreign += 1
                    if foreign > 2 or len(res) >= 9:
                        continue
                nk = key(lat or n)
                if len(res) >= 14:
                    break
                if nk in seen or key(n) in seen or kinds.get(d[0], 0) >= 4 or any(km(la, ln, r["la"], r["ln"]) < .03 for r in res):
                    continue
                kinds[d[0]] = kinds.get(d[0], 0) + 1
                r = {"n": kn or lat or n, "t": "M", "la": round(la, 4), "ln": round(ln, 4), "d": " · ".join(dict.fromkeys(d[:2]))}
                if lat and r["n"] != lat:
                    r["en"] = lat
                if n not in (r["n"], lat):
                    r["a"] = n
                if oh and len(oh) <= 90 and re.search(r"\d:\d\d", oh):
                    r["h"] = oh
                    C["여는 시간"] += 1
                res.append(r)
                seen |= {nk, key(n)}
                C["지도에서 채움"] = C.get("지도에서 채움", 0) + 1
        for r in res:
            if r["n"] in KO:
                r["a"], r["n"] = r["n"], KO[r["n"]]
        out[cid] = res
    gh = gone_hotels(W, cur)
    (W / "st_gone.json").write_text(json.dumps(gh, ensure_ascii=False), encoding="utf-8")
    print("문 닫은 숙소", gh)
    (W / "food_new.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(C, "8곳 미만:", [f"{cat[c]['name']}{len(v)}" for c, v in out.items() if len(v) < 8])


if __name__ == "__main__":
    main()
