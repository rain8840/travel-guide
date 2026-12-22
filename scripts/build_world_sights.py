"""해외 도시(세계 카탈로그)의 명소를 '유명한 순'으로 다시 만들고, 식당·숙소의 잘못 번역된 이름과 잘린 설명을 바로잡는다.

사용법: python build_world_sights.py <자료 폴더> [--write] [도시 id ...]
  자료 폴더: raw2/<도시 id>.json 주변 장소 {q, l(언어판 수), la, ln, ko, en, ty} · lab.json 종류 이름표
            koname.json 한국어 이름이 없는 곳의 한글 표기 {QID 또는 'W:영문명': 이름} · info.json 설명·현지어 이름·폐관 여부
대표 명소: scripts/world_must.txt(사람이 고른 목록, 앞에 있을수록 먼저) → 좌표를 붙인 scripts/world_must.json. 나머지 자리는 언어판 수로 채운다
출처: Wikidata(CC0) 이름·좌표·종류·설명, Wikivoyage(CC BY-SA 4.0) 식당·숙소
가격·평점은 만들지 않는다. 시점을 알 수 없는 요금은 싣지 않는다.
"""
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WG = ROOT / "data" / "world_guides"

# 종류(P31) 영어 라벨 → 화면에 보일 종류. 위에서부터 먼저 맞는 것
KIND = [
    ("테마파크", r"amusement park|theme park|water park|safari park|studio tour|ski (area|slope|resort)|indoor ski"),
    ("동물원·수족관", r"\bzoo\b|aquarium|oceanarium"),
    ("박물관·미술관", r"museum|art gallery|planetarium|science cent|cultural cent|historic house"),
    ("궁전·성", r"palace|castle|fort\b|fortress|fortif|citadel|kremlin|hirajiro|hirayamajiro|umijiro|yamajiro|ch[aâ]teau|alc[aá]zar|alcazaba|kasbah|presidio|star fort|royal residence|imperial residence|hisar"),
    ("성당·교회", r"cathedral|basilica|church|chapel|abbey|catholic|baptistery|synagogue|convent\b"),
    ("모스크", r"mosque|madrasa"),
    ("사원·신사", r"temple|shrine|jing[uū]|taisha|pagoda|stupa|\bwat\b|monastery|chokugan|vihara|candi|\bpura\b|buddhist|hindu|gompa|dzong"),
    ("전망대·타워", r"observation|ferris|lookout|viewpoint|minaret|(?<!cooling )(?<!water )(?<!control )tower(?! block)|skyscraper|high-rise"),
    ("다리", r"bridge"),
    ("유적", r"archaeolog|ruins?\b|ancient|roman |amphitheat|\btomb|mausole|necropolis|pyramid|catacomb|\bforum|aqueduct|hypogeum|megalith|geoglyph|historic site|castra|colosseum|circus|acropolis|triumphal"),
    ("광장", r"square|plaza|piazza"),
    ("시장·쇼핑", r"market|bazaar|souq|souk|shopping|department store|mall\b|arcade|galleria"),
    ("거리·동네", r"(?<!railway )street|neighbou?rhood|quarter|boulevard|avenue|promenade|chinatown|historic district|entertainment district|kagai|waterfront|old town|geisha|red-light|esplanade|medina|\bpier\b|boardwalk|wharf|canal"),
    ("해변", r"beach|seaside|cove\b"),
    ("온천", r"onsen|hot spring|thermal|spa\b|geyser|springs"),
    ("폭포", r"waterfall|falls"),
    ("호수", r"\blake\b|reservoir|pond|lagoon"),
    ("산·계곡", r"mountain|volcan|\bhill\b|canyon|gorge|\bvalley\b|massif|peak|butte|mesa|glacier|cliff|rock formation|dune|desert|fjord|cirque|karst"),
    ("동굴", r"\bcave|grotto|cenote"),
    ("공원·정원", r"park\b|garden|arboretum|forest|nature reserve|protected area|wildlife|geopark"),
    ("섬·해안", r"island|\bcape\b|peninsula|\bbay\b|headland|coast|reef|atoll|archipelago|sea stack"),
    ("공연장", r"theat|opera|concert|music venue|performing arts|cabaret"),
    ("케이블카", r"aerial tramway|cable car|ropeway|gondola|funicular|heritage railway|scenic railway"),
    ("기념물", r"monument|memorial|statue|sculpture|fountain|\bgate\b|\barch\b|obelisk|column|lighthouse|clock|landmark|sphinx|city wall|defensive wall|public art|artwork|mural"),
    ("명소", r"tourist attraction|heritage|library|harbou?r|marina|winery|brewery|distillery|museum ship|villa|mansion|manor|architectural|cemetery|observatory|parliament|town hall|house\b"),
]
KIND = [(k, re.compile(r, re.I)) for k, r in KIND]
VILLAGE = re.compile(r"village|\btown\b|comune|settlement|municipal|resort town|hill town|commune", re.I)
# 관광지가 아닌 것: 역·학교·행정구역·사건·기업 등
NOT = re.compile(
    r"station|airport|aerodrome|universit|college|school|academy|hospital|embassy|ministry|company|business|enterprise|corporation|organi[sz]ation|agency|bank\b|"
    r"battle|siege|\bwar\b|treaty|attack|bombing|bombardment|earthquake|accident|crash|disaster|massacre|murder|riot|protest|revolution|strike|fire\b|occurrence|event|"
    r"country|state\b|province|prefecture|county|region|capital|metropol|municipality|subdistrict|borough|\bward\b|administrative|big city|\bcity\b|urban area|agglomeration|canton|arrondissement|governorate|"
    r"language|currency|\briver\b|stream|\broad\b|highway|motorway|railway line|rapid transit|metro\b|tram|transport|bus\b|line\b|newspaper|magazine|publisher|broadcast|television|radio|"
    r"football club|team|season|championship|olympic|tournament|competition|grand prix|election|dynasty|empire|kingdom|historical|diocese|patriarch|parish|order\b|"
    r"supercomputer|power station|nuclear|prison|military|air base|naval base|barracks|laborator|research|institute|stock exchange|hotel|film|song|album|painting|fresco|manuscript|book|play\b|"
    r"mountain range|strait|\bsea\b|ocean|watershed|geologic|fault|tectonic|species|treaty|law\b|constitution|government|court|legislat|police|union|party|group of|ethnic|people|human|deity|legend|myth|"
    r"hospital|shipyard|factory|racing|racetrack|circuit|golf|golf course|cruise line|airline|shopping street under|planned|proposed|demolished|former building|destroyed|dissolved", re.I)
STRONG = re.compile(r"tourist attraction|palace|castle|cathedral|basilica|temple|shrine|mosque|museum|archaeolog|theme park|amusement park|world heritage|landmark|observation|statue|monument|national park|ruins|square|fortress|citadel|abbey|monastery|pagoda|stupa|garden|market|waterfall|beach|opera", re.I)
BAD_NAME = re.compile(r"^\d{4}년|\d{4}년|사건|전투|지진|테러|참사|조약|협정|협약|올림픽|월드컵|의 난$|의 변$|정벌|포위|함락|학살|화재|폭동|폭발|추락|납치|전쟁|혁명|공성전|선언|회의$|대학교|대학$|캠퍼스|고등학교|병원|방송국|철도|지하철|메트로|국제공항|공항$|대사관|경기장$|스타디움|아레나|구단|구치소|교도소|형무소|역$|항공|은행|거래소|증권|주식회사|그룹$|재단|협회|연맹|본부$|사령부|부대$|공화국|왕국|제국|시대$|문화재$|콜레주|작전$|방어선|북해 운하|셰이크 자이드|도서관$|사도궁|수도권|광역시|관구$|의회$|시청사?$|법원|정부|총독부|교구|강$|해협|산맥|만의|매춘|홍등가|섹스|대마초")
BAD_EN = re.compile(r"universit|college|\bschool|hospital|stadium|\barena\b|airport|railway|\bstation\b|metro\b|embassy|headquarters|\bprison|\bF\.?C\.?\b|battle of|siege of|massacre|attack|bombing|earthquake|treaty|festival|championship|province|district$|county$|prefecture|power plant|sex |strip club|boyztown|roller coaster|dreamland|cannabis|racecourse|racetrack|speedway|circuit$|golf|exhibition cent|convention cent|^operation |headquarter|\\btown hall\\b|\\bsports?\\b|seminary|\\bfab\\b|water treatment|landfill|crematori", re.I)
BAD_BUILD = re.compile(r"호텔$|오피스|주메이라 에미리트|로즈 타워|본사|센터$")
CAP = {"성당·교회": 4, "박물관·미술관": 4, "사원·신사": 6, "궁전·성": 4, "전망대·타워": 3, "광장": 3, "거리·동네": 4, "유적": 5, "공원·정원": 4, "기념물": 3, "명소": 3, "공연장": 2, "다리": 2, "시장·쇼핑": 3, "섬·해안": 4, "산·계곡": 4, "마을": 4, "해변": 4, "호수": 3, "온천": 3, "동물원·수족관": 2}


def km(a, b, c, d):
    r = math.pi / 180
    x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def kind_of(labels):
    """라벨 묶음에서 (종류, 관광지로 볼 확실함)을 정한다."""
    good = [x for x in labels if not NOT.search(x) or STRONG.search(x)]
    bad = [x for x in labels if NOT.search(x) and not STRONG.search(x)]
    for k, rx in KIND:
        if any(rx.search(x) for x in good):
            # 역·행정구역 등이 섞여 있으면 확실한 관광 종류가 있을 때만 인정한다
            if bad and not any(STRONG.search(x) for x in good):
                return None
            return k
    if labels and all(VILLAGE.search(x) for x in labels):
        return "마을"
    return None


# 라벨로 종류를 알 수 없을 때 이름으로 정한다
KIND_NAME = [
    ("광장", r"광장$|광장\("), ("시장·쇼핑", r"(?<!노예)시장|바자르?$|바자르\(|수크|두바이 몰|쇼핑|마켓|갤러리아|백화점|아케이드"), ("테마파크", r"디즈니|유니버설|레고랜드|월드$|파크랜즈|테마"), ("동물원·수족관", r"동물원|수족관|아쿠아|사파리|보호구역|생추어리|보호소"),
    ("박물관·미술관", r"박물관|미술관|기념관|뮤지엄|전시"), ("폭포", r"폭포"), ("해변", r"해변|비치|해안"), ("온천", r"온천|라군|간헐천"), ("호수", r"호수|호$|연못"), ("동굴", r"동굴"),
    ("섬·해안", r"섬|제도|만$|베이|곶|아일랜드|환초|산호"), ("산·계곡", r"산$|산\(|언덕|협곡|계곡|캐니언|캐년|사구|샌듄|사막|봉|빙하|바위"), ("다리", r"다리|교$"), ("거리·동네", r"거리|동네|지구|마을|올드타운|빌리지|구시가지|길$|상점가|스트리트|운하|항구|워프"),
    ("전망대·타워", r"전망대|타워|탑$"), ("광장", r"광장"), ("사원·신사", r"사원|신사|신궁|절$|왓 |사$"), ("성당·교회", r"성당|교회|수도원"), ("모스크", r"모스크"), ("궁전·성", r"궁전|왕궁|성$|요새|포대"),
    ("유적", r"유적|능$|묘$|신전|피라미드"), ("공원·정원", r"공원|정원|식물원|숲|국립"), ("공연장", r"극장|오페라|콘서트"), ("기념물", r"동상|기념|문$|분수|벽$"), ("케이블카", r"케이블카|곤돌라|로프웨이|열차"),
]
KIND_NAME = [(k, re.compile(r)) for k, r in KIND_NAME]
KIND_FIX = {k: v.split(",") for k, v in {
    "거리·동네": "님만해민,스미냑,짐바란,시즈완,선농제,심계신촌,왕푸징,난뤄구샹,콴자이샹쯔,춘시루,허팡제,수허 고진,홍야동,해방비,츠치커우 고진,중앙대가,중산루,쩡춰안,미코노스 타운,리틀 베니스,스파카나폴리,알파마,바이루 알투,비외 리옹,템플 바,오션 드라이브,개스타운,캐나다 플레이스,더 록스,서큘러 키,달링 하버,호시어 레인,시카고 리버워크,서퍼스 파라다이스,벌리 헤즈,세인트 킬다,스톤 타운,마라케시 메디나,가라판,코로르,노스쇼어,미라플로레스,바랑코,코요아칸,후이민제(이슬람 거리),하치만자카,거니 드라이브,제셀톤 포인트,보니파시오 글로벌 시티,라호야,디스틸러리 디스트릭트,올드 포트,뒤프랭 테라스,그라벤,시내 산책로,셀라론 계단,스타벅스 1호점,렐루 서점,엘 아테네오 서점,상 벤투역,체크포인트 찰리,미려도역,칼라 거리,인트라무로스,임디나,고딕 지구,몽마르트르,플라야 델 카르멘,파이아,훌루말레,말레,하이라인,홍등가",
    "광장": "그랑플라스,구시가지 시장광장", "산·계곡": "사 칼로브라,트레치메 디 라바레도,라스하이,리마커블스,탬버린 마운틴,울루루,노보리베쓰 지고쿠다니,오이라세 계류,돌 나무,비마 싱크홀,세븐 컬러드 어스(샤마렐),와이오타푸,데블스 브리지,오우나스바라,골든 트라이앵글",
    "마을": "마나롤라,코르닐리아,마르사실로크 어촌,생폴드방스,바트 이슐,라우터브루넨,뮈렌,몽생미셸,양숴,룽징촌,위르귀프,나가르코트,휘슬러,애로타운,글레노키,발파라이소,피삭,오얀타이탐보,라부안바조,시라카와고 합장촌,오시노핫카이,사이코 이야시노사토,팜 코브,아이트벤하두,플리캉플라크,체스케부데요비체,데본포트,꾸따 만달리카",
    "해변": "뉴 브라이턴 피어,이나라한 자연풀,블루 코너", "섬·해안": "더 펄 카타르,카사블랑카", "공원·정원": "고미습지,뜨갈랄랑 계단식 논,룽지 티티엔(계단식 논),쓰차오 녹색터널,팜 도미타,내셔널 몰,가든 오브 더 슬리핑 자이언트,청두 판다기지,와카레와레와 숲,몬주익,돗토리 하나카이로,마라스 염전,진스탄",
    "테마파크": "빈원더스 나트랑,빈원더스 푸꾸옥,노보리베쓰 다테 지다이무라,도부 월드 스퀘어,폴리네시안 문화센터,해리포터 스튜디오", "동물원·수족관": "마우이 오션 센터,기린 센터,청두 판다기지",
    "박물관·미술관": "COPE 방문자 센터,헤이다르 알리예프 센터,제인 오스틴 센터,에곤 실레 아트센터,게티 센터,국제 남극 센터,프린스 오브 웨일스 헤리티지 센터,선멧세 니치난(모아이),아오야마 고쇼 후루사토관,구찌 터널,푸꾸옥 수용소,뤼순 감옥(안중근 의사),페를란,의회도서관,내셔널 갤러리",
    "성당·교회": "옛 노예시장 성공회 성당,그로스뮌스터,프라우뮌스터(샤갈 스테인드글라스),트리니티 칼리지(켈스의 서)", "궁전·성": "카스르 알 와탄,카스르 알 호슨,목부,카사 로사다,다카야마 진야,앵발리드,샤토 프롱트낙", "공원·정원 ": "",
    "전망대·타워": "두바이 프레임,부르즈 알 아랍,유레카 스카이덱,록펠러 센터(탑 오브 더 록),그리피스 천문대,다흐슈타인(5핑거스 전망대)", "다리": "하버 브리지,스토리 브리지,브루클린 브리지", "유적": "하트셉수트 장제전,파테푸르 시크리,잔타르 만타르,고부스탄 암각화,사르나트,아프라바시 가트,시안 성벽,원폭 돔",
    "기념물": "빠뚜싸이,인디아 게이트,힌타 힌야이,하얼빈 빙설대세계,후버댐,군주의 행렬,기차 무덤,미코노스 풍차", "거리·동네 ": "", "시장·쇼핑": "펑자 야시장,디즈니 스프링스,이중제", "공연장": "스피어", "케이블카": "스카이레일", "모스크": ""}.items()}
KIND_FIX = {n: k.strip() for k, v in KIND_FIX.items() for n in v if n}
KIND_FIX.update({n: k for k, v in {
    "유적": "콜로세움,판테온,팔라티노 언덕,스톤헨지,로만 바스,데보드 신전,타오르미나 고대 극장,아그리젠토 신전의 계곡,낙소스,아우슈비츠 강제수용소,병마용(진시황릉),만리장성(무톈위),만리장성(팔달령),천단공원,태평양 전쟁 국립역사공원",
    "기념물": "9/11 메모리얼", "박물관·미술관": "진주만(USS 애리조나 기념관)", "모스크": "아야 소피아", "호수·강": "블레드 호수,송네 피오르,밀퍼드 사운드", "섬·해안": "블레드섬", "산·계곡": "몽블랑,드라크 동굴",
    "광장": "캄피돌리오", "거리·동네": "보얼 예술특구,무제움스크바르티어,심플라 케르트(루인 바),스차하이", "공원·정원": "레티로 공원,미라벨 정원,와지엔키 공원,시벨리우스 공원", "시장·쇼핑": "나슈마르크트,오타루 오르골당", "전망대·타워": "홀멘콜렌 스키점프대,니스 성터 언덕",
}.items() for n in v.split(",")})
# 2026-12-22 목록 전체를 훑어 바로잡은 종류
KIND_LAST = {n: k for k, v in {
    "산·계곡": "침블락,그라우스 마운틴,사이프러스 마운틴,알타 바디아,알페 디 시우시,침간산,후라노 스키장,니세코 모이와 스키 리조트,에귀 베르트,에귀유 데 그랑 몽테,리틀 솔즈베리 힐,마르몰라다산,텐구산,남송강 튜빙,울루루 자전거 한 바퀴",
    "마을": "생제르베레뱅,바트 고이제른,차부신,로우톨림,찬도르,무이네 어촌 마을", "거리·동네": "헬리오폴리스", "해변": "산타모니카 피어", "섬·해안": "미니록섬(빅 라군),마틴록섬,카들라오섬,발리카삭섬,그로토",
    "유적": "미선 유적,아테슈가,예레바탄 지하 저수조,구찌 터널", "사원·신사": "백마용담사,진리의 성전", "전망대·타워": "랑카위 국립 천문대", "호수·강": "대운하",
    "박물관·미술관": "서누사틍가라 주립 박물관,전통예술·민족학 센터,크리스탈 박물관 - Espace Tairraz,오리엔탈 피시본 갤러리,철도 박물관 및 인류학 고고학 박물관,네이처스 노스 야생동물 갤러리,빅풋 박물관,호 프라깨우,하키 명예의 전당,BMW 벨트",
    "성당·교회": "신제 교회,제로니무스 수도원,몽생미셸 수도원,므츠헤타 즈바리 수도원,즐라타 코루나 수도원,카르투하 수도원,산 헤로니모 수도원,천사의 성모 트라피스틴 수도원,류크 수도원,다프니 수도원,원죄 없이 잉태되신 성모 국립 대성당",
    "기념물": "라스베이거스 웰컴 사인,베를린 장벽 이스트사이드 갤러리,바람의 빗", "시장·쇼핑": "디몰,베네시안 마카오,후라노 치즈 공방", "공원·정원": "시애틀 센터,구라바엔(글로버 가든),선멧세 니치난(모아이),두보초당,시코쿠무라,우에노도이쓰분카무라,나용 필리피노 클락,방비엥 오가닉 팜",
    "궁전·성": "시타델,카사 로마,시티 팰리스,타만 사리(물의 궁전)", "폭포": "라스 엘 마", "호수": "오이케 용수군,에메랄드 풀", "케이블카": "백룡 엘리베이터", "다리": "내원교(일본교)", "공연장": "푸켓 판타시,필드 오브 라이트",
    "동물원·수족관": "팔라우 국제 산호초 센터,규슈 자연동물공원 아프리칸 사파리,타이거 비치 해양공원", "명소": "하이델베르크 대학교",
}.items() for n in v.split(",")}


def fix_kind(n, c):
    """이름으로 분명한 궁·성·성당이 '박물관'으로 분류된 것을 바로잡는다 (소장품이 있어 자료에 박물관으로도 적힌 곳)."""
    b = re.sub(r"\s*\([^)]*\)", "", n)
    if n in KIND_FIX:
        return KIND_FIX[n]
    if c in ("박물관·미술관", "유적", "산·계곡", "공원·정원") and not re.search(r"박물관|미술관|뮤지엄", b):
        if re.search(r"(궁전|왕궁|[가-힣]성|요새|레지덴츠)$", b):
            return "궁전·성"
        if re.search(r"(성당|교회|예배당|수도원|두오모|대성전)$", b):
            return "성당·교회"
    return c

# 언어판은 많지만 여행지로 권할 곳이 아닌 것(상·행사·기업·작품·경기장·군사시설 등)
DROP = re.compile(r"래즈베리|UCF Arb|퐁피두|몽파르나스 타워|산타주스타|산타 주스타|글로리아 푸니쿨라|비카 푸니쿨라|라브라 푸니쿨라|^카 쇼$|^러브$|그랑프리|하이드로 퀘벡|미그로|노티시아스|격침|피에타|알프레드의 보석|설법을 하는|^더 발런$|캄 노우|다 루스|가든 아레나|상트르 벨|와카 그라운드|스튜디오 시티$|군사|기지$|훈련소|사이언스 파크|^제도$|군도$|열도$|교황|총대주교|상$|콘클라베|동성애|게이|카지노(?!.*몬테카를로)|^중난하이$|블랙 나자렌|북부 묘지|^앙코르 유적$|^타이파섬$|^장안$|^라자 사바$|에톤 플레이스|^대담도$|이모털 월드 투어|^펜타곤$|아메리카 정교회|^엘리제궁$|슈트리첼마르크트|알 누르 모스크|린우드 이슬람|스파이럴 섬|트럼프|^Aon 센터$|기자 네크로폴리스|카프레의 피라미드|기자의 대피라미드|^시스티나 성당$|데르 엘 바하리|^숭고한 문$|틸라푸시|훌훌레|카푸 환초|푸타이시|^뵈르센$|바이킹 배 박물관|산페르난도|성기 박물관|체낭 해변|후아이 몽콘|라시하이|대보적궁|시볼론|칼루야|비치레부섬|나고야 모스크|모더니즘 주택단지|콘야알트|제브뤼헤|^아론의 무덤$|데시마섬|^TD 가든$|^케인셤$|홀리 랜드|가렌코 신사|안순랑교$^")
DROP_TYPE = re.compile(r"stadium|\barena\b|sports (venue|complex)|ballpark|velodrome|eparchy|archdiocese|\bsee\b|award|science park|technology park|military|archipelago|jewel|company|enterprise|business|newspaper|political|ship\b(?!.*museum)|submarine|aircraft|locomotive", re.I)
# 계절에만 여는 곳의 운영 월(공식 안내·운영일 기준, 2026-12 확인)
SEASON = {("interlaken", "하더쿨름"): range(4, 12), ("interlaken", "쉬니게 플라테"): range(6, 11), ("interlaken", "트뤼멜바흐 폭포"): range(4, 11), ("banff", "모레인 호수"): range(6, 11), ("hallstatt", "다흐슈타인 얼음동굴"): range(5, 11),
          ("bled", "빈트가르 협곡"): range(4, 11), ("dubai", "미라클 가든"): (1, 2, 3, 4, 5, 10, 11, 12), ("copenhagen", "티볼리 공원"): range(4, 13), ("harbin", "하얼빈 빙설대세계"): (1, 2, 12)}
# 매주 쉬는 날(공식 안내로 확인한 곳만, 2026-12)
WEEKLY_OFF = {"paris": {"루브르 박물관": "Tu", "오르세 미술관": "Mo", "베르사유 궁전": "Mo"}, "rome": {"바티칸 박물관(시스티나 예배당)": "Su", "보르게세 미술관": "Mo"}, "florence": {"우피치 미술관": "Mo", "아카데미아 미술관(다비드상)": "Mo"},
              "istanbul": {"톱카프 궁전": "Tu", "돌마바흐체 궁전": "Mo", "그랜드 바자르": "Su"}, "new-york": {"메트로폴리탄 미술관": "We"}, "chicago": {"시카고 미술관": "Tu"}, "naoshima": {"지추 미술관": "Mo"},
              "agra": {"타지마할": "Fr"}, "delhi": {"연꽃 사원": "Mo", "악샤르담 사원": "Mo"}, "madrid": {"레이나 소피아 미술관(게르니카)": "Tu"}, "barcelona": {"피카소 미술관": "Mo", "카탈루냐 국립미술관": "Mo"},
              "los-angeles": {"더 브로드": "Mo", "게티 센터": "Mo"}, "san-francisco": {"샌프란시스코 현대미술관": "We"}, "munich": {"알테 피나코테크": "Mo"}, "milan": {"산타 마리아 델레 그라치에(최후의 만찬)": "Mo"}, "beijing": {"자금성": "Mo"}, "samarkand": {"시욥 시장": "Mo"}, "honolulu": {"하나우마 베이": "Mo,Tu"}, "lisbon": {"벨렝 탑": "Mo"}, "kanazawa": {"가나자와 21세기 미술관": "Mo"}}
# 공사 등으로 기간을 정해 닫는 곳 [부터, 까지]
# 시장 운영시간 (2026-12 확인: 각 시장·시 관광 누리집, 프리맨틀·하코다테는 여행 안내 사이트)
HOURS = {("perth", "프리맨틀 마켓"): "Fr 09:00-20:00; Sa,Su 09:00-18:00; Mo-Th off", ("london", "버러 마켓"): "Tu-Fr 10:00-17:00; Sa 09:00-17:00; Su 10:00-16:00; Mo off", ("porto", "볼량 시장"): "Mo-Fr 08:00-20:00; Sa 08:00-18:00; Su off", ("zagreb", "돌라츠 시장"): "Mo-Sa 07:00-15:00; Su 07:00-13:00", ("toronto", "세인트 로렌스 마켓"): "Tu-Fr 09:00-19:00; Sa 07:00-17:00; Su 10:00-17:00; Mo off", ("hakodate", "하코다테 아침시장"): "Mo-Su 06:00-14:00", ("melbourne", "퀸 빅토리아 마켓"): "Tu,Th,Fr 06:00-15:00; Sa 06:00-16:00; Su 09:00-16:00; Mo,We off"}
WEEKLY_SOFT = {("budapest", "중앙시장"): [0]}  # 일요일은 문 닫는 가게가 많음
CLOSED = {("kanazawa", "가나자와 21세기 미술관"): ["2027-05-06", "2028-03-31"], ("los-angeles", "게티 센터"): ["2027-03-15", "2028-04-30"], ("dubai", "미래 박물관"): ["2026-09-01", "2027-03-31"], ("helsinki", "핀란드 국립박물관"): ["2023-10-01", "2027-04-02"]}
GONE = {("beijing", "천안문"), ("christchurch", "캔터베리 박물관"), ("antalya", "안탈리아 고고학 박물관"),
        # 휴관 중이고 다시 여는 날이 정해지지 않은 곳, 일반 관람이 되지 않는 곳 (2026-12 확인)
        ("tashkent", "우즈베키스탄 국립미술관"), ("kota-kinabalu", "사바 주립 박물관"), ("zanzibar", "경이의 집"), ("cappadocia", "네브셰히르 박물관"), ("los-angeles", "U.S. 뱅크 타워"), ("nairobi", "지라프 매너"), ("lyon", "푸르비에르 철탑")}
NOTE = {("tbilisi", "나리칼라 요새"): "성벽 안은 복원 공사로 출입 제한 중 (2026년 기준), 옆 언덕 전망은 가능", ("los-angeles", "라브레아 타르 웅덩이"): "박물관은 2028년까지 휴관, 공원의 타르 웅덩이는 볼 수 있음", ("ho-chi-minh", "사이공 노트르담 성당"): "붉은 벽돌 성당 (2027년까지 보수 중, 외관 위주)",
        ("dubai", "부르즈 알 아랍"): "돛 모양 7성급 호텔 (2027년 10월까지 보수 휴업, 외관만)", ("hiroshima", "히로시마성"): "천수각은 2026년 3월 폐관, 성터와 해자 산책",
        ("hualien", "타이루거 협곡"): "2024년 지진으로 주요 탐방로 폐쇄 중 (복구 예정 2031년)"}
# 마지막 손질 (2026-12-22 목록 전체를 눈으로 확인하고 지도와 대조)
# 한글 이름이 없던 곳
SIGHT_KO = {
    "orlando": {"UCF Arboretum": "UCF 수목원"}, "lijiang": {"Lashihai Lake Wetland Park": "라시하이 습지공원"}, "bath": {"American Museum and Gardens": "아메리칸 박물관 & 정원"},
    "yufuin": {"Oike Yuusuigun": "오이케 용수군"}, "hiroshima": {"Fukuro-machi Elementary School Museum": "후쿠로마치 초등학교 평화자료관"}, "karuizawa": {"Karuizawa Sengataki Onsen": "센가타키 온천"},
    "sendai": {"Yagiyama Zoo": "야기야마 동물공원", "The Museum of the Forest of Depths of the Earth": "지저의 숲 뮤지엄"}, "otaru": {"The Bank of Japan Otaru Museum": "일본은행 구 오타루지점 금융자료관"},
    "furano": {"Furano Cheese Factory": "후라노 치즈 공방"}, "niseko": {"Chise Nupuri": "치세누푸리"}, "petra": {"Street of Facades": "파사드 거리"},
    "uluru": {"Field of Light": "필드 오브 라이트", "Imalung Lookout": "이말룽 전망대", "Pioneer Lookout": "파이오니어 전망대", "아웃백 사이클링: 울루루 자전거 타기": "울루루 자전거 한 바퀴"},
    "zanzibar": {"Palace Museum": "팰리스 박물관"}, "fiji": {"Treasure Island": "트레저 아일랜드"}, "palau": {"Palau International Coral Reef Center": "팔라우 국제 산호초 센터"},
    "chefchaouen": {"Ecomuseum of Talassemtane National Park": "탈라셈탄 국립공원 에코뮤지엄", "힐 오브 더 호텔 아틀라스": "아틀라스 호텔 언덕 전망"}, "nairobi": {"August 7 Memorial Park": "8월 7일 추모공원", "Nairobi National Museum": "나이로비 국립박물관"},
    "phu-quoc": {"Suoi Tranh Waterfalls": "수오이짠 폭포"}, "mui-ne": {"Fishing harbor": "무이네 어촌 마을"}, "pai": {"Bamboo Bridge": "대나무 다리"},
    "vang-vieng": {"Organic Farm": "방비엥 오가닉 팜", "Tubing": "남송강 튜빙", "선셋 힐 / 파응언": "파응언 전망대(선셋 힐)"}, "luang-prabang": {"Traditional Arts and Ethnology Centre": "전통예술·민족학 센터"},
}
# 앞의 명소와 같은 곳이거나 볼거리가 아닌 곳
SIGHT_DROP = {
    "uyuni": ["Secretaria De Turismo"], "bled": ["Church of the Assumption"], "niseko": ["Mt. Yotei"], "chefchaouen": ["Petit cascades"], "pai": ["Village Farm", "파이 캐년"],
    "vang-vieng": ["Bicycle drink stop towards Blue Lagoon"], "ha-long": ["National Park"], "mui-ne": ["White Sand Dunes"], "boracay": ["푸카 비치", "이슬라 카이트서핑 학교"], "coron": ["친도난 아일랜드 리조트 & 다이브센터"],
    "sanya": ["남산사"], "nikko": ["닛코의 신사와 사원"], "chiang-mai": ["도이 수텝 푸이 국립공원"], "hue": ["태화전"], "uluru": ["울룰루 세그웨이 투어"], "maui": ["할리아칼라 천문대", "카호올라웨섬", "판스타스"],
    "kota-kinabalu": ["마누칸섬", "사피섬", "가야섬"],
    # 업체·숙소·지역 이름이거나 일반 관람이 되지 않는 곳 (2026-12-22)
    "phu-quoc": ["베트남 탐험가", "체즈 캐롤 리조트"], "el-nido": ["다이빙"], "brussels": ["스토클레 궁전"], "frankfurt": ["코메 르 타워", "메세투름"], "miami": ["퐁텐블로 마이애미 비치"],
    "santorini": ["남에게 화산호", "아스프로니시"], "quebec-city": ["스타다코나"], "naples": ["파피루스 별장"], "lisbon": ["유로넥스트 리스본"], "copenhagen": ["페버홀름", "살트홀름섬"], "baku": ["압셰론반도"],
    "madrid": ["스페인 왕립 학술원"], "kathmandu": ["싱하 더르바르"], "florence": ["아르체트리 천문대"], "cinque-terre": ["몬테 비세지 천문대"], "mallorca": ["마요르카 천문대", "라이게르", "플라 데 마요르카"],
    "heidelberg": ["하이델베르크 천문대"], "strasbourg": ["스트라스부르 천문대"], "marseille": ["마르세유 천문대"], "gold-coast": ["리디 크릭 천문대"], "santiago": ["국립 천문대"], "ko-samui": ["통살라"],
    "bora-bora": ["우투로아"], "dubrovnik": ["닥사 섬"], "milan": ["메디올라눔"], "montreal": ["플라스 빌 마리"], "aomori": ["아오모리 현립 박물관"],
}
# 다른 곳의 좌표가 들어 있던 명소 (OSM 좌표)
SIGHT_XY = {
    "el-nido": {"미니록섬(빅 라군)": (11.1515, 119.3188, "Miniloc Island"), "마틴록섬": (11.1782, 119.2819, "Matinloc Island"), "카들라오섬": (11.2249, 119.3541, "Cadlao Island")},
    "lombok": {"길리 트라왕안": (-8.3497, 116.0361, "Gili Trawangan"), "길리 메노": (-8.3503, 116.0573, "Gili Meno"), "길리 아이르": (-8.3584, 116.0818, "Gili Air")},
    "bled": {"블레드섬": (46.3623, 14.09, "Bled Island")}, "cinque-terre": {"마나롤라": (44.1063, 9.7275, "Manarola"), "리오마조레": (44.099, 9.7387, "Riomaggiore")},
    "cappadocia": {"괴레메 야외 박물관": (38.6393, 34.8456, "Göreme Open Air Museum")}, "bohol": {"발리카삭섬": (9.5177, 123.684, "Balicasag Island"), "초콜릿 힐스": (9.7983, 124.1684, "Chocolate Hills")},
    "tashkent": {"하스트 이맘 광장": (41.3373, 69.2401, "Hazrati Imam Complex")}, "zhangjiajie": {"톈쯔산(천자산)": (29.3941, 110.4948, "Tianzi Mountain"), "황룡동굴": (29.368, 110.6147, "Huanglong Cave")},
    "rovaniemi": {"산타파크": (66.5392, 25.7972, "SantaPark")}, "antalya": {"콘얄트 해변": (36.8726, 30.6504, "Konyaaltı Beach")}, "miami": {"페레즈 미술관": (25.786, -80.1863, "Pérez Art Museum Miami")},
    "phu-quoc": {"푸꾸옥 야시장": (10.2163, 103.9588, "Phu Quoc Night Market")}, "ulaanbaatar": {"테를지 국립공원": (47.891, 107.4248, "Gorkhi-Terelj National Park")}, "bergen": {"플롬 산악열차": (60.8631, 7.1145, "Flåm Railway")},
    "ha-long": {"하롱베이": (20.9084, 107.0683, "Hạ Long Bay")}, "okayama": {"후쿠야마성": (34.491, 133.3611, "Fukuyama Castle")},
    "cesky-krumlov": {"에곤 실레 아트센터": (None, None, "Egon Schiele Art Centrum")},
}
# 배로 가야 해서 오전부터 시간을 잡아야 하는 곳
BOAT = set(("다케토미섬,이리오모테섬,야에야마 제도,가야마섬,가비라완쿠지마,하시마(군함도),사쿠라지마,나오시마,쇼도시마,메기지마,오기지마,데시마,이누지마,오기섬,이시마,에타지마섬,니노시마섬,사루시마,"
            "혼땀섬,혼쩨섬,혼미우 섬,혼도 섬,혼라오 섬,혼응에 섬,하롱베이,티톱섬,승솟 동굴,깟바섬,깟바 국립공원,짬섬,피피섬,팡아만(제임스 본드섬),포다섬,홍섬,밤부 섬,탑 섬,야오야이섬,코팡안,코탄 섬,앙통 국립해상공원,"
            "산호섬(꼬란),꼬삭섬,꼬크록섬,누사 페니다,길리 트라왕안,길리 메노,길리 아이르,파다르섬,코모도섬,린차섬,칼롱섬,길리 모탕,툰쿠 압둘 라만 해양공원,티가 섬,베라스 바사 섬,발리카삭섬,버진 아일랜드,카빌라오 섬,카바한 섬,카라바오 섬,"
            "엘니도 바쿠잇만,미니록섬(빅 라군),마틴록섬,카들라오섬,카그다나오 섬,칼리방 섬,딜루마카드 섬,코론섬,카양안 호수,상갓 섬,친도난 섬,칼라미안 제도,구랑위,우즈저우다오,마푸시섬,굴히 섬,아리 환초,일로셰프,일 드 라 파스,바나나 섬,"
            "이프섬,부라노섬,토르첼로 섬,카프리섬,시레누세 제도,네아 카메니 화산섬,티라시아섬,델로스섬,리니아 섬,델로스 고고학 박물관,델로스 시나고그,로크룸섬,로푸드섬,콜로체프섬,닥사 섬,흐바르섬,살트홀름섬,아에그나섬,비데이섬,산파울섬,수오멘린나 요새,"
            "마나가하섬,티니안섬,몰로키니,카호올라웨섬,알카트라즈섬,자유의 여신상,이슬라 무헤레스,코수멜섬,모튼섬,그레이트 배리어 리프,그린 아일랜드,피츠로이섬,로트네스트섬(쿼카),와이헤케섬,랑기토토섬,모코이아섬,마마누다 제도,야사와 제도,트레저 아일랜드,"
            "투파이섬,타하아섬,록 아일랜드,밀키웨이,펠렐리우섬,젤리피시 레이크,로벤섬,프리즌 아일랜드,음넴바섬").split(","))
BOAT_IN = {("takamatsu", "지추 미술관"), ("malta", "코미노 블루 라군"), ("malta", "고조섬 주간티아 신전"), ("maldives", "하니파루 베이"), ("toronto", "토론토 아일랜드")}
SEASON_LAST = {("seville", "이슬라 마히카"): range(4, 11)}


def polish(cid, sights):
    res, seen = [], set()
    for r in sights:
        if r["n"] in SIGHT_DROP.get(cid, []):
            continue
        if r["n"] in SIGHT_XY.get(cid, {}):
            la, ln, en = SIGHT_XY[cid][r["n"]]
            r["en"] = en
            if la is not None:
                r["la"], r["ln"] = la, ln
        if r["n"] in SIGHT_KO.get(cid, {}):
            if not r.get("en") and not re.search("[가-힣]", r["n"]):
                r["en"] = r["n"]
            r["n"] = SIGHT_KO[cid][r["n"]]
        if name_key(r["n"]) in seen:
            continue
        seen.add(name_key(r["n"]))
        if r["n"] in BOAT or (cid, r["n"]) in BOAT_IN:
            r["b"] = 1
        if r["n"] in KIND_LAST:
            r["c"] = KIND_LAST[r["n"]]
        if (cid, r["n"]) in SEASON_LAST:
            r["mo"] = list(SEASON_LAST[(cid, r["n"])])
        res.append(r)
    return res


VILLAGE_LAB = re.compile(r"suburb|village|\btown\b|census|commune|municipality|settlement|locality|unincorporated|residential|cadastral|ortsteil|civil parish|deelgemeente", re.I)
SIGHT_LAB = re.compile(r"historic|old town|entertainment|shopping|street|square|medina|chinatown|castle|palace|museum|church|island|beach|temple|ruins|archaeolog|mountain|lake|park\b|attraction|waterfront|cathedral|monastery", re.I)
NEAR_ONLY = {"phu-quoc": 26, "langkawi": 24, "naoshima": 14, "uyuni": 40}


def key(n):
    return re.sub(r"[^0-9a-z가-힣]", "", re.sub(r"\([^)]*\)", "", n.lower()))


def name_key(n):   # world_food.py 의 key 와 같은 규칙(글자·숫자만)
    return re.sub(r"[^0-9a-zà-ɏ぀-ヿ一-鿿가-힣฀-๿Ѐ-ӿͰ-Ͽ؀-ۿ]", "", str(n or "").lower())


def pick(city, rec, lab, limit=16, ko=None):
    """유명도(언어판 수)와 거리로 점수를 매겨 종류별 상한 안에서 고른다. ko = 한국어 이름이 없는 곳의 이름표 {QID: 이름}"""
    ko = ko or {}
    out, cap = [], {}
    museums = [(x["la"], x["ln"]) for x in rec["it"] if x["l"] >= 25 and any("museum" in lab.get(t, [""])[0].lower() for t in x["ty"])]
    base = key(re.sub(r"\s*\(.*\)", "", city["name"]))
    for x in rec["it"]:
        name = re.sub(r"\s*\([^)]*\)$", "", x["ko"] or ko.get(x["q"], "")).strip()
        en = x.get("en", "")
        if not name and not en:
            continue
        if DROP.search(name) or DROP.search(en) or km(city["lat"], city["lng"], x["la"], x["ln"]) > NEAR_ONLY.get(city["id"], 999):
            continue
        if name and (BAD_NAME.search(name) or len(key(name)) < 2 or key(name) in (base, base + "시", base + "섬", base + "주", base + "제도")):
            continue
        if BAD_EN.search(en) or key(en) == key(re.sub(r"\s*\(.*\)", "", city["en"])):
            continue
        labels = [lab.get(t, [""])[0] for t in x["ty"] if lab.get(t, [""])[0]]
        txt = " ".join(labels)
        if re.search(r"proposed|planned|unfinished|cancelled|demolished|destroyed|former (building|entity|structure)|fictional|lost (work|sculpture)|fresco|painting|fashion house|brand|red-light|roller coaster|municipality of the Philippines|village of Japan|submarine volcano|seamount", txt, re.I):
            continue
        if city["cc"] in ("JP", "TW", "CN", "LA", "TH", "VN", "PH", "MO") and re.search(r"mosque", txt, re.I) and x["l"] < 34:
            continue
        if DROP_TYPE.search(txt) and not re.search(r"museum|ancient|roman|amphitheat", txt, re.I):
            continue
        k = kind_of(labels)
        # 이름난 건물(카사 밀라, 부르즈 알 아랍 등)은 주거·호텔이어도 볼거리다
        if (not k or k == "전망대·타워") and x["l"] >= 34 and x["ko"] and not BAD_BUILD.search(name) and re.search(r"residential building|multifamily|tower block|office building|building complex|hotel|built structure|architectural structure|group", txt, re.I) and not re.search(r"organi[sz]ation|company|business|enterprise|airline|event|ethnic|political|terror", txt, re.I):
            k = "명소"
        if not k and x["l"] >= 20 and re.search(r"built structure|work of art|architectural", txt, re.I) and re.search(r"프레임|아치|탑|기념|구조물", name):
            k = "기념물"
        if not k:
            continue
        # 박물관 안의 조각상은 따로 세우지 않는다
        if k in ("기념물", "유적") and re.search(r"sculpture|statue|stele|relief", txt, re.I) and not re.search(r"monument|memorial|colossal|landmark|tourist", txt, re.I) and any(km(x["la"], x["ln"], a, o) < .25 for a, o in museums):
            continue
        attraction = any(re.search(r"tourist attraction|observation|landmark|world heritage", z, re.I) for z in labels)
        # 이름난 고층빌딩만 남기고, 넓은 만·반도, 일본의 정·촌은 뺀다
        if k == "전망대·타워" and not attraction and all(re.search(r"skyscraper|high-rise|office|building|commercial|mixed|tower block|twin tower|residential|hotel|apartment", z, re.I) for z in labels) and x["l"] < 40:
            continue
        if k == "섬·해안" and not attraction and x["l"] < 45 and re.search(r"\b(bay|peninsula|gulf|coast)\b", " ".join(labels), re.I) and not re.search(r"island|cape|reef|atoll", " ".join(labels), re.I):
            continue
        if city["cc"] == "JP" and re.search(r"(정|촌|시|군)$", name) and re.search(r"village|town|city|municipal", txt, re.I):
            continue
        if k == "마을" and (city["cc"] in ("JP", "PH") or re.search(r"(정|촌|시|군|구)$", name) or (rec["rad"] <= 16 and x["l"] < 30) or (x["l"] < 8 and not x["ko"])):
            continue
        # 주택가·도서관·동네 쇼핑몰은 널리 알려진 곳만
        if k == "거리·동네" and not attraction and x["l"] < 20 and not x["ko"] and not re.search(r"street|historic|entertainment|chinatown|waterfront|promenade|old town|medina|boardwalk|wharf|esplanade|kagai|geisha|canal|boulevard|avenue|\bpier\b", txt, re.I):
            continue
        if re.search(r"library", txt, re.I) and x["l"] < 30:
            continue
        if k == "시장·쇼핑" and x["l"] < 8 and re.search(r"shopping|mall|department", txt, re.I) and not re.search(r"market|bazaar|souq|souk|arcade", txt, re.I):
            continue
        if k == "박물관·미술관" and re.search(r"(성|궁|궁전|요새)$", name) and re.search(r"castle|palace|fort", txt, re.I):
            k = "궁전·성"
        d = km(city["lat"], city["lng"], x["la"], x["ln"])
        wide = rec["rad"] > 16
        score = x["l"] * (1 if d <= 10 else max(.35, 1 - (d - 10) / (90 if wide else 30)))
        if k == "마을":
            score *= .5 if wide else .15
        out.append((score, k, name, x, d, en))
    out.sort(key=lambda r: -r[0])
    res = []
    for sc, k, name, x, d, en in out:
        if len(res) >= limit or (len(res) >= 10 and sc < 4):
            break
        if cap.get(k, 0) >= CAP.get(k, 3) + (2 if x["l"] >= 50 else 0):
            continue
        nk = key(name or en)
        rk = [key(r["n"] or r["en"]) for r in res]
        if any(nk == z or (len(nk) > 2 and len(z) > 2 and (nk in z or z in nk)) for z in rk) or any(km(r["la"], r["ln"], x["la"], x["ln"]) < .07 for r in res):
            continue
        # 볼거리가 많은 대도시에서는 둘레 마을을 넣지 않는다
        if k == "마을" and sum(r["_l"] >= 25 for r in res) >= 10:
            continue
        cap[k] = cap.get(k, 0) + 1
        txt2 = " ".join(lab.get(t, [""])[0] for t in x["ty"])
        res.append({"n": name, "t": "S", "en": en, "la": round(x["la"], 4), "ln": round(x["ln"], 4), "c": k, "_q": x["q"], "_l": x["l"], "_d": round(d, 1), "_v": bool(VILLAGE_LAB.search(txt2)) and not SIGHT_LAB.search(txt2)})
    return res


# ---- 식당·숙소 이름: 소리를 옮긴 한글은 두고, 뜻을 번역한 것은 원래 이름으로 되돌린다
CHO = ["g", "k", "n", "d", "t", "r", "m", "b", "p", "s", "s", "", "j", "j", "c", "k", "t", "p", "h"]
JONG = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "n", "t", "t", "k", "t", "p", "t"]
LAT = [("sch", "s"), ("tch", "c"), ("ch", "c"), ("sh", "s"), ("ph", "p"), ("th", "t"), ("ck", "k"), ("qu", "kw"), ("gh", "g"), ("wh", "w"), ("x", "ks"), ("q", "k"), ("z", "j"), ("v", "b"), ("f", "p"), ("c", "k")]
KO_GEN = re.compile("레스토랑|식당|호텔|카페|비스트로|리조트|스파|게스트하우스|유스호스텔|호스텔|아파트먼트|아파트|빌라|하우스|시장|베이커리|제과점|빵집|커피|그릴|키친|주방|클럽|라운지|여관|모텔|롯지|스위트룸?|앤|더|및|&|거리|광장|센터|국제|그랜드|플라자|가든|정원|비치|해변|온천|료칸|바|펍|인")
EN_GEN = re.compile(r"\b(restaurants?|ristorante|trattoria|osteria|hotels?|cafe|caf[eé]|bar|pub|bistro|resort|spa|guest ?house|hostel|apartments?|villas?|house|market|bakery|coffee|grill|kitchen|club|lounge|inn|motel|lodge|youth hostel|suites?|and|the|by|street|square|center|centre|international|grand|plaza|garden|beach|onsen|ryokan|la|le|el|il|al|les|los|las|de|di|da|du|del|della|dos|das)\b", re.I)


def _norm(t):
    t = re.sub("[aeiouyw]", "", t).translate(str.maketrans({"g": "k", "d": "t", "b": "p", "j": "s", "c": "s", "r": "l"}))
    return re.sub(r"(.)\1+", r"\1", t)


def sound_match(ko, en):
    """한글 이름과 원래 이름의 자음 뼈대가 얼마나 같은지(0~1)."""
    k = ""
    for ch in KO_GEN.sub("", ko):
        c = ord(ch) - 0xAC00
        if 0 <= c < 11172:
            k += CHO[c // 588] + JONG[c % 28]
        elif ch.isascii() and ch.isalnum():
            k += ch.lower()
    e = "".join(c for c in unicodedata.normalize("NFKD", EN_GEN.sub(" ", en).lower()) if not unicodedata.combining(c))
    e = re.sub("[^a-z0-9]", "", e)
    for a, b in LAT:
        e = e.replace(a, b)
    k, e = _norm(k), _norm(e)
    if not k or not e:
        return 1.0 if not k and not e else .5
    p = [0] * (len(e) + 1)
    for x in k:
        q = [0]
        for j, y in enumerate(e):
            q.append(p[j] + 1 if x == y else max(p[j + 1], q[j]))
        p = q
    return 2 * p[-1] / (len(k) + len(e))


BAD_POI = re.compile(r"^후계의 건물|strip ?club|stripper|gentlem[ae]n.?s club|swinger|brothel|hash house harriers|night ?club|나이트 ?클럽|댄스 ?클럽|게이 (댄스 )?클럽|스트립 ?클럽|supermarket|슈퍼마켓|편의점|sex machine|cannabis|marihuana|marijuana|대마", re.I)
BAD_SIGHT = re.compile(r"massage|volunteer|teach |봉사|가르치|\bspa\b|cooking (class|school)|yoga|gym\b|dive (shop|cent)|diving (school|cent)|language|tour(s|ist)? (agency|office|company)|rental|casino|night ?club|\bbar\b|마사지|요리 (교실|학교|수업)|대여점|여행사", re.I)


def tidy(text, limit=110):
    """번역하다 잘린 마지막 문장을 떼고 완결된 문장만 남긴다."""
    t = re.sub(r"[\u200b\u200e\ufeff]", "", str(text or "")).replace("\n", " ").strip()
    if not t:
        return ""
    parts = re.split(r"(?<=[.!?])\s+", t)
    if re.search(r"(…|\.\.\.)$", parts[-1]):
        parts = parts[:-1]
    out = ""
    for p in parts:
        if out and len(out) + len(p) > limit:
            break
        out = f"{out} {p}".strip()
    return out if len(out) <= limit + 60 else ""


def fix_poi(x, stay=False):
    n, en = x["n"], x.get("en", "")
    broken = "\n" in n
    n = n.split("\n")[0].strip()
    if BAD_POI.search(f"{n} {en}" + ("" if stay else " " + re.sub(r"슈퍼마켓|supermarket|hash house harriers", "", x.get("d", "")[:45], flags=re.I))):
        return None
    if en and re.search("[가-힣]", n) and (broken or sound_match(n, en) < .62 or re.search(r"(의|사람|소개|에서|으로|하자|하다|가세요|쉬운 .*)$", n)):
        n = en
    r = {"n": n, "t": x["t"]}
    for k in ("la", "ln", "a", "ad", "h", "s"):
        if x.get(k) not in (None, ""):
            r[k] = x[k]
    d = "" if broken else tidy(x.get("d"))
    if d:
        r["d"] = d
    if en and en != n:
        r["en"] = en
    return r


def clean_sum(t):
    t = str(t or "").replace("\n", " ")
    while re.search(r"\([^()]*\)", t):
        t = re.sub(r"\s*\([^()]*\)", "", t)
    t = re.sub(r"\[[^\]]*\]|듣기\s*,?|[()]", "", t)
    return re.sub(r"\s+([,.])", r"\1", re.sub(r"\s{2,}", " ", t)).strip()


MUST = json.loads((ROOT / "scripts" / "world_must.json").read_text(encoding="utf-8")) if (ROOT / "scripts" / "world_must.json").exists() else {}


def must_of(cid, lab):
    """사람이 고른 대표 명소를 화면용 종류까지 붙여 돌려준다."""
    out = []
    for m in MUST.get(cid, []):
        if (cid, m["n"]) in GONE:
            continue
        labels = [lab.get(t, [""])[0] for t in m.get("ty", []) if lab.get(t, [""])[0]]
        k = m.get("c") or kind_of(labels)
        byname = next((k2 for k2, rx in KIND_NAME if rx.search(re.sub(r"\([^)]*\)", "", m["n"]).strip())), "")
        if m["n"] in KIND_FIX:
            k = KIND_FIX[m["n"]]
        elif not k or k == "명소" or (byname and byname in ("시장·쇼핑", "해변", "테마파크", "동물원·수족관", "거리·동네", "광장", "폭포", "온천", "전망대·타워", "케이블카", "박물관·미술관")):
            k = byname or k or "명소"
        out.append({"n": m["n"], "t": "S", "en": m.get("en", ""), "la": m["la"], "ln": m["ln"], "c": k, "_q": m.get("q", ""), "_l": max(40, m.get("l", 0)), **{f: m[f] for f in ("o", "w") if m.get(f)}})
    return out


def chosen(city, raw, lab, ko, room=20):
    """대표 명소 + 유명한 순으로 고른 명소. 같은 곳은 한 번만."""
    res = must_of(city["id"], lab)
    for x in pick(city, raw, lab, 26, ko) if raw else []:
        nk = key(x["n"] or x["en"])
        if any(x["_q"] == r["_q"] or km(r["la"], r["ln"], x["la"], x["ln"]) < .12 or (nk and key(re.sub(r"\([^)]*\)", "", r["n"])) and (nk in key(r["n"]) or key(re.sub(r"\([^)]*\)", "", r["n"])) in nk)) or (x["en"] and key(x["en"]) == key(r.get("en", ""))) for r in res):
            continue
        n = len(res)
        x["n"] = {"코닥 극장": "돌비 극장", "마이덴 타워": "처녀의 탑"}.get(x["n"], x["n"])
        if n >= 8 and (x["c"] == "마을" or not x["n"] or x.get("_v")):
            continue
        if n >= room or (n >= 12 and x["_l"] < 12) or (n >= 15 and x["_l"] < 28):
            continue
        res.append(x)
    return res


def build_city(city, rec, raw, lab, ko, info, food=None, gone=(), stay=None):
    sights = []
    for x in chosen(city, raw, lab, ko):
        z = info.get(x["_q"], {})
        if x["_l"] != 40 and z.get("x", "") >= "2000" and z["x"][0] != "-" and x["_q"] not in {m.get("q") for m in MUST.get(city["id"], [])}:   # 2000년 이후에 없어졌거나 문을 닫은 곳
            continue
        if (not x["n"] and not x["en"]) or (city["id"], x["n"]) in GONE:
            continue
        r = {"n": x["n"] or x["en"], "t": "S", "c": fix_kind(x["n"], x["c"]), "la": x["la"], "ln": x["ln"]}
        a = z.get("a", "")
        if x["en"] and x["en"] != r["n"]:
            r["en"] = x["en"]
        if a and a not in (r["n"], x["en"]):
            r["a"] = a
        if z.get("d") and len(z["d"]) >= 6:
            r["d"] = z["d"]
        if x.get("o"):
            r["o"] = 1
        if (city["id"], r["n"]) in SEASON:
            r["mo"] = list(SEASON[(city["id"], r["n"])])
        if r["n"] in WEEKLY_OFF.get(city["id"], {}):
            r["h"] = WEEKLY_OFF[city["id"]][r["n"]] + " off"
        elif x.get("w"):   # 지도 자료의 쉬는 요일 (코스를 고를 때만 참고)
            r["w"] = x["w"]
        if (city["id"], r["n"]) in HOURS:
            r["h"] = HOURS[(city["id"], r["n"])]
        if (city["id"], r["n"]) in WEEKLY_SOFT:
            r["w"] = WEEKLY_SOFT[(city["id"], r["n"])]
        if (city["id"], r["n"]) in CLOSED:
            r["cl"] = CLOSED[(city["id"], r["n"])]
        if (city["id"], r["n"]) in NOTE:
            r["d"] = NOTE[(city["id"], r["n"])]
        sights.append(r)
    # 이름난 곳이 적은 도시는 원래 있던 체험·볼거리로 채운다
    for x in rec.get("sp", []):
        if len(sights) >= 12:
            break
        en, n = x.get("en", ""), x["n"].split("\n")[0].strip()
        if x.get("la") is None or BAD_POI.search(f"{n} {en} {x.get('d', '')}") or BAD_SIGHT.search(f"{n} {en}"):
            continue
        if any(km(s["la"], s["ln"], x["la"], x["ln"]) < .15 or (en and key(en) == key(s.get("en", s["n"]))) for s in sights):
            continue
        if en and re.search("[가-힣]", n) and ("\n" in x["n"] or sound_match(n, en) < .55):
            n = ko.get("W:" + en) or en
        k = next((k for k, rx in KIND if rx.search(en or n)), "")
        r = {"n": n, "t": x["t"], "la": x["la"], "ln": x["ln"]}
        if k and k != "명소":
            r["c"] = k
        for f, v in (("en", en if en != n else ""), ("a", x.get("a", "")), ("d", "" if "\n" in x["n"] else tidy(x.get("d")))):
            if v:
                r[f] = v
        sights.append(r)
    sights = polish(city["id"], sights)
    out = {"wv": rec.get("wv", ""), "sum": clean_sum(rec.get("sum")), "ks": [] if len(sights) >= 5 else rec.get("ks", []), "sp": sights}
    for g in ("fd", "st"):
        if g == "fd" and food:   # scripts/world_food.py 가 고른 최근 확인 식당
            out[g] = food
            continue
        res = list(stay or []) if g == "st" else []   # scripts/world_stay.py 가 고른 숙소, 모자라면 원래 목록에서 좌표 있는 곳으로 채운다
        seen = {key(r["n"]) for r in res} | {key(r.get("en", "")) for r in res}
        for x in rec.get(g, []):
            if len(res) >= (10 if stay else 99):
                break
            if stay and (x.get("la") is None or km(city["lat"], city["lng"], x["la"], x["ln"]) > 30 or any(km(x["la"], x["ln"], r["la"], r["ln"]) < .04 for r in res)):
                continue
            r = fix_poi(x, g == "st")
            if r and stay:   # 간판·지도에 나오는 원래 이름으로 통일하고, 기계번역 설명은 쓰지 않는다
                r["n"] = r.pop("en", r["n"])
                r.pop("d", None)
            if r and key(r["n"]) not in seen and name_key(r.get("en", r["n"])) not in gone:
                seen.add(key(r["n"]))
                res.append(r)
        out[g] = res
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    src, only = Path(args[0]), set(args[1:])
    load = lambda n: json.loads((src / n).read_text(encoding="utf-8")) if (src / n).exists() else {}
    lab, ko, info, food, gone = load("lab.json"), load("koname.json"), load("info.json"), load("food_new.json"), load("st_gone.json")
    stays = load("stay_new.json")
    cat = {c["id"]: c for c in json.loads((ROOT / "data" / "world_catalog.json").read_text(encoding="utf-8"))}
    base = Path(src / "wg_before")   # 처음 상태의 자료(여러 번 돌려도 결과가 같게)
    for f in sorted(WG.glob("*.json")):
        if f.name.startswith("kr"):
            continue
        orig = json.loads((base / f.name).read_text(encoding="utf-8"))
        for cid, rec in orig["cities"].items():
            if only and cid not in only:
                continue
            orig["cities"][cid] = build_city(cat[cid], rec, load(f"raw2/{cid}.json"), lab, ko, info, food.get(cid), set(gone.get(cid, [])), stays.get(cid))
        if "--write" in sys.argv:
            f.write_text(json.dumps(orig, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        cs = [orig["cities"][c] for c in orig["cities"] if not only or c in only]
        print(f.name, "도시", len(cs), "명소", sum(len(c["sp"]) for c in cs), "식당", sum(len(c["fd"]) for c in cs), "숙소", sum(len(c["st"]) for c in cs))
    return 0


if __name__ == "__main__":
    sys.exit(main())
