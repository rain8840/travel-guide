"""홈 '추천 여행지' 목록이 쓰는 자료(data/rec_meta.json)를 만든다.

입력(원자료 폴더 = 첫 인자)
  clim.json      월평균 최고기온·강수량. WMO worldweather.wmo.int(각국 기상청 평년값) 45km 안 관측 도시,
                 없으면 NASA POWER 2006~2025 값을 가까운 관측 도시와의 차이로 보정
  top100.json    2025~2026 한국관광 100선(문체부 2025-01-20 보도자료 붙임 1)
  wiki_ov.json / wiki_dom.json  위키백과 대표 사진
  img_pick.json  눈으로 보고 바꾸거나 뺀 사진
인기 등급·테마·여행경보 표는 아래에 직접 적는다. 여행경보는 외교부(0404.go.kr) 2026-12-24 확인.
"""
import json
import re
import sys
from pathlib import Path

RAW = Path(sys.argv[1])
DATA = Path(__file__).resolve().parent.parent / "data"
rd = lambda p: json.loads(p.read_text(encoding="utf-8"))

# 추천에서 뺌: 3단계 출국권고 전역(UAE·카타르·오만), 특별여행주의보(요르단·네팔 바그마티주·볼리비아)
ADV_OUT = "dubai abu-dhabi doha muscat petra kathmandu uyuni".split()
# 2단계 여행자제: 목록에는 두고 표시한다
ADV_2 = ("manila clark el-nido coron pokhara tbilisi mexico-city cancun lima cusco buenos-aires rio cape-town nairobi "
         "zanzibar").split()

# 한국 여행자가 많이 찾는 순(3 많음 · 2 보통 · 1 적음)
TIER3 = """교토 고베 나라 나고야 미야코지마 이시가키 유후인 벳푸 구마모토 가고시마 다카마쓰 마쓰야마 히로시마 하코네 가마쿠라 하코다테 오타루 후라노
푸꾸옥 나트랑 달랏 하노이 하롱베이 호치민 호이안 치앙마이 푸켓 코사무이 파타야 발리 우붓 코타키나발루 쿠알라룸푸르 보홀 보라카이 시엠립 마카오 가오슝 타이중
베이징 시안 청두 충칭 장가계 하얼빈 싼야 울란바토르 몰디브 괌 사이판 하와이(호놀룰루) 파리 런던 로마 피렌체 베네치아 바르셀로나 마드리드 프라하 부다페스트 빈
인터라켄 이스탄불 카파도키아 뉴욕 LA 샌프란시스코 라스베이거스 밴쿠버 칸쿤 시드니 멜버른 리스본 포르투""".split()
TIER1 = """나오시마 오카야마 닛코 가루이자와 아오모리 돗토리 미야자키 무이네 후에 빠이 치앙라이 후아힌 롬복 욕야카르타 코모도 페낭 클락 마닐라 코론 비엔티안 타이난 화롄 샤먼 항저우 다롄
알마티 타슈켄트 사마르칸트 뉴델리 아그라 자이푸르 바라나시 고아 포카라 콜롬보 모리셔스 트빌리시 바쿠 리옹 마르세유 보르도 바스 더블린 브뤼셀 브뤼헤 밀라노 시칠리아
말라가 산세바스티안 몰타 안탈리아 프랑크푸르트 하이델베르크 드레스덴 크라쿠프 바르샤바 자그레브 블레드 코펜하겐 스톡홀름 오슬로 베르겐 헬싱키 탈린 마이애미 올랜도 샌디에이고
시카고 보스턴 워싱턴 토론토 퀘벡시티 몬트리올 멕시코시티 리마 부에노스아이레스 리우데자네이루 산티아고 브리즈번 퍼스 울룰루 크라이스트처치 로토루아 피지 보라보라 팔라우 카이로
룩소르 마라케시 셰프샤우엔 케이프타운 나이로비 잔지바르""".split()

# 테마: b 바다 · o 온천 · s 눈·스키 · a 오로라 · h 역사 · n 자연
TAG = {
    "b": """미야코지마 이시가키 미야자키 가마쿠라 푸꾸옥 나트랑 무이네 호이안 푸켓 끄라비 코사무이 파타야 후아힌 발리 롬복 코모도 코타키나발루 랑카위 페낭 보홀 보라카이 팔라완 코론 하롱베이 싼야 고아
      몰디브 모리셔스 콜롬보 니스 아말피 친퀘테레 시칠리아 바르셀로나 말라가 마요르카 산세바스티안 산토리니 미코노스 몰타 안탈리아 두브로브니크 스플리트 괌 사이판 하와이(호놀룰루) 하와이(마우이)
      마이애미 샌디에이고 칸쿤 리우데자네이루 시드니 골드코스트 브리즈번 케언즈 퍼스 피지 보라보라 팔라우 케이프타운 잔지바르
      울릉도 거제 포항 태안 보령 고성(강원) 영덕 강화도 옹진 울산 울주 화성 동해 삼척 당진 서천 고창 부안 고흥 해남 완도 진도 신안 울진 사천 목포 여수 부산 제주 강릉 속초 양양 남해 통영 인천 고성(경남)
      시흥 안산 창원 무안 영광""",
    "o": """고베 유후인 벳푸 구마모토 가고시마 마쓰야마 하코네 후지산 아오모리 하코다테 노보리베쓰 니세코 돗토리 다카야마 닛코 부다페스트 레이캬비크 로토루아
      아산 충주 예산 속초 울진 창녕 포천 이천 화성 양양 대전 강화도 제천 담양 경주 고성(강원) 안성 거창 구례 화순""",
    "s": """오타루 후라노 니세코 하코다테 노보리베쓰 아오모리 다카야마 가루이자와 하얼빈 샤모니 돌로미티 인터라켄 체르마트 루체른 할슈타트 잘츠부르크 로바니에미 트롬쇠 레이캬비크 밴프 퀘벡시티 옐로나이프
      평창 정선 무주 홍천 횡성 태백 인제 화천 속초 원주 춘천 철원 포천 제천 진안 광주(경기) 이천 양산 단양 영월 울릉도 제주""",
    "a": "로바니에미 트롬쇠 레이캬비크 옐로나이프",
    "h": """교토 나라 히로시마 가나자와 다카야마 닛코 가마쿠라 나가사키 후에 호이안 하노이 치앙마이 욕야카르타 시엠립 루앙프라방 타이난 베이징 시안 리장 사마르칸트 아그라 자이푸르 바라나시 파리 런던 로마 피렌체
      베네치아 아테네 이스탄불 프라하 빈 부다페스트 크라쿠프 그라나다 세비야 드레스덴 카이로 룩소르 쿠스코 에든버러 두브로브니크
      안동 경주 공주 부여 수원 전주 서울 강화도 논산 영주 남원 익산 김해 고령 진주 순천 나주 고창 홍성 서산 합천 양산 군산 목포""",
    "n": """장가계 구이린 화롄 사파 달랏 하롱베이 방비엥 울란바토르 알마티 후라노 후지산 다카야마 인터라켄 체르마트 루체른 샤모니 돌로미티 블레드 베르겐 레이캬비크 밴프 세도나 퀸스타운 울룰루 카파도키아 포카라 나이로비 우유니
      단양 영월 제천 순천 보성 하동 울릉도 가평 양평 평창 정선 인제 태백 진안 정읍 순창 완주 무주 담양 광양 곡성 구례 장흥 청송 봉화 창녕 산청 울주 괴산 보은 문경 거창 함양 합천 영양 홍천 화천 양구 철원 포천 춘천 청도 남해 장성""",
}
AREA_REG = {"일본": "jp", "베트남": "sea", "태국": "sea", "필리핀": "sea", "인도네시아": "sea", "말레이시아": "sea", "인도차이나": "sea",
            "중국": "cn", "대만": "cn", "홍콩": "cn", "유럽": "eu", "미주": "am", "중남미": "am", "괌·사이판·하와이": "oc", "호주·뉴질랜드": "oc"}
AREA_KR = {
    "gg": "강화도 수원 가평 서울 인천", "gw": "영월 고성(강원) 강릉 속초 양양 정선 춘천 평창 화천", "cc": "태안 단양 제천 공주 부여 보령 대전 아산 충주",
    "jl": "목포 순천 군산 보성 광주 담양 무주 여수 전주", "gs": "울릉도 거제 포항 안동 영덕 하동 경주 남해 대구 부산 통영", "jj": "제주",
}
CORE = {"TYO": "도쿄", "OSA": "오사카", "FUK": "후쿠오카", "SPK": "삿포로", "OKA": "오키나와", "TPE": "타이베이", "DAD": "다낭",
        "BKK": "방콕", "CEB": "세부", "HKG": "홍콩", "SIN": "싱가포르", "SHA": "상하이", "TAO": "칭다오"}
CORE_TAG = {"OKA": "b", "DAD": "b", "CEB": "b", "SPK": "os", "TAO": "b"}
# 앱의 핵심 국내 여행지(이름이 곧 id)와 좌표가 가장 가까운 시군의 기후를 빌려 쓴다
CORE_DOM = "가평 강릉 경주 남해 담양 대구 무주 부산 서울 속초 아산 양양 여수 인천 전주 정선 제주 춘천 충주 통영 평창 화천".split()
CORE_DOM_POP = {"제주": 3, "부산": 3, "강릉": 3, "서울": 3, "경주": 3, "여수": 3, "속초": 3, "전주": 3}


def short(n):
    n = n.replace("(호놀룰루)", "").strip() if n.startswith("LA") else n
    m = re.match(r"(하와이|고성|광주) \((.+?)\)", n)
    if m:
        return f"{m[1]}({m[2]})"
    return re.sub(r"\s*\([^)]*\)", "", n).split("·")[0].strip().replace(" D.C.", "")


def main():
    cat = rd(DATA / "world_catalog.json") + rd(DATA / "kr_towns.json")
    clim = rd(RAW / "clim.json")
    t100 = rd(RAW / "top100.json")["t"]
    ov, dom = rd(RAW / "wiki_ov.json"), rd(RAW / "wiki_dom.json")
    pick = rd(RAW / "img_pick.json") if (RAW / "img_pick.json").exists() else {}
    tag = {k: set(v.split()) for k, v in TAG.items()}
    names = {short(x["name"]) for x in cat} | set(CORE_DOM)
    miss = [n for v in list(tag.values()) + [set(TIER3), set(TIER1)] for n in v if n not in names]
    ids = {x["id"] for x in cat}
    miss += [i for i in ADV_OUT + ADV_2 if i not in ids]
    print("이름 안 맞음:", miss)
    bad = re.compile(r"\.svg|flag|logo|seal|emblem|symbol|coat|map[_ .]|location|locator|montage?_map|지도|로고|상징|휘장", re.I)

    def img(url):
        # thumb 주소에서 'a/ab/파일명'만 남긴다
        m = re.search(r"/wikipedia/(commons|ko|en)/thumb/(./../[^/]+)/", url or "")
        return m[2] if m and m[1] == "commons" and not bad.search(m[2]) else ""

    kr_area = {n: a for a, v in AREA_KR.items() for n in v.split()}

    def area(x, s):
        return (x["sh"][3:] if x["sh"].startswith("kr_") else kr_area[s]) if x["cc"] == "KR" else AREA_REG.get(x["reg"], "etc")

    out = {}
    for x in cat:
        i, s = x["id"], short(x["name"])
        if i in ADV_OUT:
            out[i] = {"x": 1}
            continue
        c = clim[i]
        r = {"a": area(x, s), "t": c["t"], "r": c["r"], "g": "".join(k for k in "bosahn" if s in tag[k])}
        if x["cc"] == "KR":
            r["p"] = 2 if i in t100 else 1
            src = [d[1] for d in dom.get(i, [])]
        else:
            r["p"] = 3 if s in TIER3 else (1 if s in TIER1 else 2)
            src = [ov.get(i, {}).get("im_en"), ov.get(i, {}).get("im_ko")]
        r["i"] = pick[i] if i in pick else next((img(u) for u in src if img(u)), "")
        if i in ADV_2:
            r["v"] = 2
        if i in t100:
            r["k"] = t100[i]
        out[i] = r
    near = rd(RAW / "clim_core.json")
    for n in CORE_DOM:
        k = f"dom:{n}"
        r = {"a": kr_area[n], "t": near[n]["t"], "r": near[n]["r"], "g": "".join(z for z in "bosahn" if n in tag[z]), "p": CORE_DOM_POP.get(n, 2)}
        r["i"] = pick[k] if k in pick else next((img(d[1]) for d in dom.get(k, []) if img(d[1])), "")
        if k in t100:
            r["k"] = t100[k]
        out[k] = r
    for c in CORE:
        out[f"ovs:{c}"] = {"a": "jp" if c in ("TYO", "OSA", "FUK", "SPK", "OKA") else "cn" if c in ("TPE", "HKG", "SHA", "TAO") else "sea", "g": CORE_TAG.get(c, ""), "p": 3}
    for r in out.values():
        for f in ("i", "g"):
            if f in r and not r[f]:
                del r[f]
    (DATA / "rec_meta.json").write_text(json.dumps({"adv_at": "2026-12-24", "p": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(out), "곳 · 사진 없음", [next((x["name"] for x in cat if x["id"] == i), i) for i, r in out.items() if not r.get("i") and not r.get("x") and not i.startswith("ovs:")])


main()
