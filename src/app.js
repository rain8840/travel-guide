(() => {
  'use strict';

  /* =========================================================================
     1. DATA BOOTSTRAP & LIVE OVERRIDE (Compatible with live.js)
     ========================================================================= */
  const RAW = JSON.parse(document.getElementById('data').textContent);
  let liveApplied = false;
  if (window.__LIVE && window.__LIVE.meta && window.__LIVE.meta.at) {
    if (!RAW.meta || String(window.__LIVE.meta.at) > String(RAW.meta.at || '')) {
      if (window.__LIVE.fares) RAW.fares = window.__LIVE.fares;
      if (window.__LIVE.wk) RAW.wk = window.__LIVE.wk;
      if (window.__LIVE.meta.months) RAW.meta.months = window.__LIVE.meta.months;
      RAW.meta.at = window.__LIVE.meta.at;
      liveApplied = true;
    }
  }

  const D = RAW;
  const CLIMATE = D.climate || {};
  const MONTHS = (() => {
    const kst = new Date(Date.now() + 9 * 3600000);
    const curYm = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}`;
    const set = new Set();
    for (let i = 0; i < 6; i++) {
      const idx = kst.getUTCFullYear() * 12 + kst.getUTCMonth() + i;
      set.add(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`);
    }
    const snapMonths = D.serpapi_snapshot?.meta?.months;
    if (Array.isArray(snapMonths)) snapMonths.forEach((m) => { if (m >= curYm) set.add(m); });
    const seedMonths = (D.meta && Array.isArray(D.meta.months)) ? D.meta.months : Object.keys(D.fares || {});
    seedMonths.forEach((m) => { if (m >= curYm) set.add(m); });
    return Array.from(set).sort().slice(0, 6);
  })();

  const AIRPORT_MAP = { SHA: 'PVG', TYO: 'NRT', OSA: 'KIX', SPK: 'CTS' };
  const POPULAR_COUNTRIES = [
    { rank: 1, country: '일본', flag: '🇯🇵', share: '38.7% (1위)', codes: ['TYO', 'OSA', 'FUK', 'SPK', 'OKA'] },
    { rank: 2, country: '중국', flag: '🇨🇳', share: '2위', codes: ['SHA', 'TAO'] },
    { rank: 3, country: '베트남', flag: '🇻🇳', share: '3위', codes: ['DAD'] },
  ];

  // Unified Domestic Directory (12 major cities + 7 winter theme regions)
  const DOM_META = {
    강릉: { tag: '동해 바다 · 초당순두부 · 커피거리', theme: ['#0284c7', '#38bdf8'], badge: '바다' },
    부산: { tag: '해운대 · 광안리 · 빛축제 · 돼지국밥', theme: ['#2563eb', '#06b6d4'], badge: '도시·바다' },
    제주: { tag: '오름 · 해안도로 · 흑돼지 · 감귤', theme: ['#ea580c', '#f59e0b'], badge: '섬·휴양' },
    서울: { tag: '청계천 빛초롱 · 고궁 · 미식 · 호캉스', theme: ['#4f46e5', '#818cf8'], badge: '수도권' },
    속초: { tag: '설악산 · 중앙시장 · 동해 오션뷰', theme: ['#0f766e', '#14b8a6'], badge: '산·바다' },
    경주: { tag: '황리단길 · 불국사 · 야경 산책', theme: ['#b45309', '#f59e0b'], badge: '역사' },
    전주: { tag: '한옥마을 · 비빔밥 · 막걸리 골목', theme: ['#be123c', '#fb7185'], badge: '미식·전통' },
    여수: { tag: '여수 밤바다 · 케이블카 · 게장 백반', theme: ['#0369a1', '#0ea5e9'], badge: '남해' },
    통영: { tag: '동피랑 · 루지 · 충무김밥 · 다도해', theme: ['#0e7490', '#22d3ee'], badge: '항구' },
    춘천: { tag: '닭갈비 · 소양강 · 당일/1박 근교', theme: ['#15803d', '#22c55e'], badge: '호수' },
    대구: { tag: '동성로 · 김광석길 · 막창·납작만두', theme: ['#b91c1c', '#ef4444'], badge: '도심' },
    인천: { tag: '차이나타운 · 송도 · 을왕리 드라이브', theme: ['#1d4ed8', '#60a5fa'], badge: '근교' },
    아산: { tag: '온양온천 · 무료 족욕 · KTX 접근', theme: ['#9a3412', '#f97316'], badge: '온천' },
    충주: { tag: '수안보온천 · 월악산 · 한적한 휴식', theme: ['#3f6212', '#84cc16'], badge: '온천' },
    남해: { tag: '독일마을 · 다랭이마을 · 바다 펜션', theme: ['#0369a1', '#38bdf8'], badge: '남해' },
    양양: { tag: '겨울 서핑 · 낙산해변 · 감성 카페', theme: ['#0f766e', '#2dd4bf'], badge: '액티비티' },
    평창: { tag: '스키 리조트 · 대관령 양떼목장', theme: ['#1e40af', '#60a5fa'], badge: '스키' },
    가평: { tag: '글램핑 · 아침고요수목원 빛축제', theme: ['#166534', '#4ade80'], badge: '글램핑' },
    화천: { tag: '화천 산천어축제 · 겨울 얼음낚시', theme: ['#1e3a8a', '#38bdf8'], badge: '겨울축제' },
    정선: { tag: '가리왕산 웰니스 · 파크로쉬 · 정선 5일장', theme: ['#166534', '#10b981'], badge: '심신휴양' },
    담양: { tag: '죽녹원 대나무숲 · 메타세쿼이아길 · 떡갈비', theme: ['#15803d', '#4ade80'], badge: '심신휴양' },
    무주: { tag: '덕유산 스키·곤돌라 설경 · 구천동 계곡', theme: ['#1d4ed8', '#38bdf8'], badge: '스키·설경' },
  };
  const DOM_CUR = D.dom_curated || {};
  const DOM_SEASONS = D.dom_seasons || {};
  const DOM_SPOTS_DATA = D.dom_spots || {};
  const DOM_SPOTS_META = D.dom_spots_meta || {};
  const DOM_LIVE = D.dom_hotels_live || { meta: {}, by_key: {}, extra_value: {} };
  const JEJU_RENTAL = D.jeju_rental || {};
  const EXTRAS = D.travel_extras || { meta: {}, fx_30d: {}, holidays: {} };
  const SERP_SNAP = (D.serpapi_snapshot && typeof D.serpapi_snapshot === 'object')
    ? D.serpapi_snapshot
    : { meta: {}, explore: null, explore_by_date: {}, flights: {}, hotels: {}, places: {}, events: {} };
  const AP_TO_CORE = {
    NRT: 'TYO', HND: 'TYO', TYO: 'TYO',
    KIX: 'OSA', ITM: 'OSA', OSA: 'OSA',
    FUK: 'FUK', CTS: 'SPK', SPK: 'SPK', OKA: 'OKA',
    TPE: 'TPE', TSA: 'TPE', DAD: 'DAD',
    BKK: 'BKK', DMK: 'BKK', CEB: 'CEB',
    HKG: 'HKG', SIN: 'SIN',
    PVG: 'SHA', SHA: 'SHA', TAO: 'TAO',
  };
  let _liveFareIdx = null;
  function getLiveFareIndex() {
    if (_liveFareIdx) return _liveFareIdx;
    const byCore = new Map();
    const byAp = new Map();
    const push = (ap, rec) => {
      if (!ap || !rec.d1 || !(rec.price > 0)) return;
      if (!byAp.has(ap)) byAp.set(ap, new Map());
      const apm = byAp.get(ap);
      const prevA = apm.get(rec.d1);
      if (!prevA || rec.ts > prevA.ts || (rec.ts === prevA.ts && rec.price < prevA.price)) apm.set(rec.d1, rec);
      const core = AP_TO_CORE[ap];
      if (core) {
        if (!byCore.has(core)) byCore.set(core, new Map());
        const cm = byCore.get(core);
        const prevC = cm.get(rec.d1);
        if (!prevC || rec.ts > prevC.ts || (rec.ts === prevC.ts && rec.price < prevC.price)) cm.set(rec.d1, rec);
      }
    };
    const ebd = SERP_SNAP.explore_by_date && typeof SERP_SNAP.explore_by_date === 'object' ? SERP_SNAP.explore_by_date : {};
    for (const [d1, win] of Object.entries(ebd)) {
      if (!win || !Array.isArray(win.destinations)) continue;
      const at = String(win.at || '');
      const ts = at ? (Date.parse(at) || 0) : 0;
      const atMd = fmtShortMd(at.slice(0, 10)) || '자동';
      const d2 = String(win.d2 || '');
      for (const x of win.destinations) {
        const fp = Number(x?.flightPrice) || 0;
        const ap = String(x?.ap || '').trim().toUpperCase();
        if (!ap || fp <= 0) continue;
        push(ap, {
          ap,
          d1: String(x.startDate || d1),
          d2: String(x.endDate || d2),
          price: fp,
          airline: String(x.airline || '').trim(),
          stops: Number.isFinite(Number(x.stops)) ? Math.max(0, Number(x.stops)) : 0,
          durMin: Number(x.durMin) || 0,
          at, atMd, ts,
          src: 'live',
        });
      }
    }
    const fl = SERP_SNAP.flights && typeof SERP_SNAP.flights === 'object' ? SERP_SNAP.flights : {};
    for (const [ap, sf] of Object.entries(fl)) {
      if (!sf || sf.source === 'explore') continue;
      const fp = Number(sf.lowestPerPax) || 0;
      if (!sf.d1 || fp <= 0) continue;
      const at = String(sf.at || '');
      push(String(ap).toUpperCase(), {
        ap: String(ap).toUpperCase(),
        d1: String(sf.d1),
        d2: String(sf.d2 || ''),
        price: fp,
        airline: sf.best?.[0]?.airline || sf.other?.[0]?.airline || sf.airline || '',
        stops: Number.isFinite(Number(sf.best?.[0]?.stops)) ? Number(sf.best[0].stops) : 0,
        durMin: 0,
        at, atMd: fmtShortMd(at.slice(0, 10)) || '자동',
        ts: at ? (Date.parse(at) || 0) : 0,
        src: 'live',
      });
    }
    const latestIso = String(SERP_SNAP.meta?.flights_updated_at || '');
    const latestMd = latestIso ? fmtShortMd(latestIso.slice(0, 10)) : '';
    _liveFareIdx = { byCore, byAp, latestIso, latestMd };
    return _liveFareIdx;
  }
  const YEOGI_LIVE = (D.yeogi_live && typeof D.yeogi_live === 'object')
    ? D.yeogi_live
    : { meta: {}, by_id: {} };

  const DOM_COORDS = {
    강릉: { lat: 37.7519, lng: 128.8761, marine: [37.79, 128.93] },
    부산: { lat: 35.1796, lng: 129.0756, marine: [35.15, 129.16] },
    제주: { lat: 33.4996, lng: 126.5312, marine: [33.51, 126.52] },
    서울: { lat: 37.5665, lng: 126.9780 },
    속초: { lat: 38.2070, lng: 128.5918, marine: [38.20, 128.62] },
    경주: { lat: 35.8562, lng: 129.2247 },
    전주: { lat: 35.8242, lng: 127.1480 },
    여수: { lat: 34.7604, lng: 127.6622, marine: [34.73, 127.76] },
    통영: { lat: 34.8544, lng: 128.4332, marine: [34.81, 128.45] },
    춘천: { lat: 37.8813, lng: 127.7298 },
    대구: { lat: 35.8714, lng: 128.6014 },
    인천: { lat: 37.4563, lng: 126.7052, marine: [37.44, 126.37] },
    아산: { lat: 36.7898, lng: 127.0018 },
    충주: { lat: 36.9910, lng: 127.9259 },
    남해: { lat: 34.8377, lng: 127.8924, marine: [34.72, 127.99] },
    양양: { lat: 38.0754, lng: 128.6189, marine: [38.07, 128.67] },
    평창: { lat: 37.3705, lng: 128.3900 },
    가평: { lat: 37.8315, lng: 127.5095 },
    화천: { lat: 38.1062, lng: 127.7082 },
    정선: { lat: 37.3806, lng: 128.6608 },
    담양: { lat: 35.3211, lng: 126.9882 },
    무주: { lat: 36.0068, lng: 127.6608 },
  };
  const OVS_INFO = {
    TYO: { cc: 'JP', tz: 'Asia/Tokyo', diffH: 0, volt: '100V (A·돼지코 필수)', flight: '약 2시간 20분', emg: '경찰 110 · 구급 119' },
    OSA: { cc: 'JP', tz: 'Asia/Tokyo', diffH: 0, volt: '100V (A·돼지코 필수)', flight: '약 1시간 50분', emg: '경찰 110 · 구급 119' },
    FUK: { cc: 'JP', tz: 'Asia/Tokyo', diffH: 0, volt: '100V (A·돼지코 필수)', flight: '약 1시간 25분', emg: '경찰 110 · 구급 119' },
    SPK: { cc: 'JP', tz: 'Asia/Tokyo', diffH: 0, volt: '100V (A·돼지코 필수)', flight: '약 2시간 45분', emg: '경찰 110 · 구급 119' },
    OKA: { cc: 'JP', tz: 'Asia/Tokyo', diffH: 0, volt: '100V (A·돼지코 필수)', flight: '약 2시간 20분', emg: '경찰 110 · 구급 119', marine: [26.21, 127.65] },
    TPE: { cc: 'TW', tz: 'Asia/Taipei', diffH: -1, volt: '110V (A·돼지코 필수)', flight: '약 2시간 35분', emg: '경찰 110 · 구급 119' },
    DAD: { cc: 'VN', tz: 'Asia/Ho_Chi_Minh', diffH: -2, volt: '220V (대부분 호환)', flight: '약 4시간 40분', emg: '경찰 113 · 구급 115', marine: [16.06, 108.28] },
    BKK: { cc: 'TH', tz: 'Asia/Bangkok', diffH: -2, volt: '220V (대부분 호환)', flight: '약 5시간 45분', emg: '관광경찰 1155 · 구급 1669' },
    CEB: { cc: 'PH', tz: 'Asia/Manila', diffH: -1, volt: '220V (A·C 멀티 권장)', flight: '약 4시간 30분', emg: '긴급 911', marine: [10.29, 124.02] },
    HKG: { cc: 'HK', tz: 'Asia/Hong_Kong', diffH: -1, volt: '220V (G·3구 어댑터 필수)', flight: '약 3시간 40분', emg: '긴급 999' },
    SIN: { cc: 'SG', tz: 'Asia/Singapore', diffH: -1, volt: '230V (G·3구 어댑터 필수)', flight: '약 6시간 20분', emg: '경찰 999 · 구급 995' },
    SHA: { cc: 'CN', tz: 'Asia/Shanghai', diffH: -1, volt: '220V (A·C 멀티 권장)', flight: '약 2시간', emg: '경찰 110 · 구급 120' },
    TAO: { cc: 'CN', tz: 'Asia/Shanghai', diffH: -1, volt: '220V (A·C 멀티 권장)', flight: '약 1시간 30분', emg: '경찰 110 · 구급 120' },
  };
  const DOM_TOP3 = DOM_CUR.popular_top3 || ['제주', '부산', '강릉'];
  const FEST_2050_LIST = DOM_CUR.fest_2050_titles || [];
  const FEST_2050_SET = new Set(FEST_2050_LIST);
  const OVS_COSTS = D.ovs_costs || {};
  const OVS_HOTELS = D.ovs_hotels || {};
  const OVS_HOTELS_META = D.ovs_hotels_meta || {};
  const OVS_HOTELS_SAMPLES = D.ovs_hotels_samples || {};
  const OVS_SPOTS_DATA = D.ovs_spots || {};
  const TTANG_DATA = D.ttang_flights || { meta: {}, deals: [] };
  const TTANG_DEALS = Array.isArray(TTANG_DATA.deals) ? TTANG_DATA.deals : [];
  const TTANG_AGENCIES = [
    { name: '네이버 항공권', sub: '모바일 최저가·항공사 직결', url: 'https://flight.naver.com/' },
    { name: '모두투어 공동구매', sub: '잔여석·최저가순 바로보기', url: 'https://www.modetour.com/flights/discount-flight' },
    { name: '하나투어 공동구매', sub: '블록·땡처리 잔여좌석', url: 'https://www.hanatour.com/trp/air/CHPC0AIR0233M200' },
    { name: '땡처리닷컴 (마감임박)', sub: '3~4일내 · 자동수집 원본', url: 'https://www.ttang.com/ttangair/search/discount/limit.do' },
    { name: '노랑풍선 땡처리', sub: '긴급모객·할인 항공권', url: 'https://mfly.ybtour.co.kr/mobile/fr/booking/findDiscountAirMobile.lts' },
    { name: '참좋은여행 할인항공', sub: '공동구매·전세기 특가', url: 'https://air.verygoodtour.com/air/b2c/AIR/INT/AIRINTSCH0100100090.k1' },
    { name: 'NOL 인터파크 항공', sub: '오늘의 특가·카드할인', url: 'https://tour.yanolja.com/air?channel_from=interpark' },
    { name: '웹투어 땡처리', sub: '해외 긴급모객·알짜석', url: 'https://app.webtour.com/AA/aaList_aw.asp' },
    { name: '온라인투어 (항공)', sub: '메인 → 항공 → 공동구매', url: 'https://www.onlinetour.co.kr/' },
    { name: '땡처리닷컴 (국내선)', sub: '제주 등 국내선 잔여석', url: 'https://www.ttang.com/inair/index.do' },
  ];

  // Extended Global & Extra-Domestic Destinations Directory (loaded from D.world_catalog: 69 countries, 250+ cities)
  const WORLD_INDEX = Array.isArray(D.world_catalog) ? D.world_catalog : [];
  const WORLD_BY_ID = new Map(WORLD_INDEX.map((w) => [w.id, w]));
  const WORLD_DYN = new Map();
  const WORLD_GRAD = {
    jp: ['#0f4c81', '#0284c7'],
    sea: ['#0f766e', '#06b6d4'],
    asia: ['#b45309', '#dc2626'],
    me_sa: ['#92400e', '#d97706'],
    eu_w: ['#1e3a8a', '#4f46e5'],
    eu_s: ['#0369a1', '#0ea5e9'],
    eu_ce: ['#312e81', '#7c3aed'],
    eu_ne: ['#0f172a', '#0284c7'],
    am: ['#1d4ed8', '#2563eb'],
    oc_af: ['#115e59', '#059669'],
    kr: ['#be123c', '#f43f5e'],
  };
  const WG_LS_KEY = 'tg_wg_live_v2';
  const WG_TTL_MS = 7 * 24 * 3600 * 1000;
  const wgShardCache = new Map();
  const wgShardInflight = new Map();
  const wgGuideCache = new Map();
  const wgGuideInflight = new Map();
  const geoSearchCache = new Map();

  // ===== Live Flight & Hotel Price Snapshot Client (System-Scheduled ONLY, v5.4) =====
  // NOTE: Never put SERPAPI_KEY here. API key stays strictly inside Cloudflare Worker Secrets.
  // Credit-deducting SerpApi requests are strictly disabled in the browser; only the daily
  // scheduled GitHub Actions batch (scripts/fetch_serpapi_auto.py) updates data/serpapi_snapshot.json.
  const LIVE_CLIENT_FETCH_ENABLED = false;
  const DEFAULT_LIVE_PROXY = 'https://travel-guide-live.rain8840.workers.dev';
  const LIVE_PROXY_LS = 'tg_live_proxy_url';
  const LIVE_AUTO_LS = 'tg_live_auto_v2';
  const LIVE_TTL_LS = 'tg_live_ttl_h_v1';
  const LIVE_RESET_DAY_LS = 'tg_live_reset_day_v1';
  const LIVE_DAILY_LS = 'tg_live_daily_v1';
  const LIVE_ACCT_LS = 'tg_live_acct_v1'; // cached /account (0 credits)
  const LIVE_API_LS = 'tg_live_api_v1';
  const LIVE_API_MAX = 90;
  const LIVE_RESERVE = 10;
  const LIVE_ACCT_TTL_MS = 15 * 60 * 1000;
  const LIVE_REFRESH_GUARD_MS = 10 * 60 * 1000;
  const liveApiMem = new Map();
  const liveApiInflight = new Map();
  let liveAcctInflight = null;
  const LIVE_FREE_EPS_LS = 'tg_live_free_eps_v1';
  const LIVE_FREE_TTL_MS = 15 * 60 * 1000;
  const VERIFY_STAY_LS = 'tg_verify_stay_v1';
  const VERIFY_STAY_TTL_MS = 60 * 60 * 1000;
  const VERIFY_STAY_MAX = 1000;
  const verifyStayMem = new Map();
  const verifyStayInflight = new Map();
  let _verifyStayStoreRaw = null;
  let _verifyStayStoreObj = {};
  let _verifyFlushTimer = null;
  let _verifyDirty = false;
  let _xotBundleCache = null;
  const cityMedianDone = new Map();
  const cityMedianInflight = new Map();
  let _homeBudgetGen = 0;
  const MEDIAN_HOSTEL_RE = /hostel|guesthouse|guest house|dorm|capsule|backpacker|minbak|게스트하우스|호스텔|민박|도미토리|캡슐/i;
  const MEDIAN_MOTEL_RE = /\bmotel\b|love hotel|모텔/i;
  let freeEpsInflight = null;
  let _verifyRenderSeq = 0;
  let _verifyObserver = null;

  function normProxyUrl(raw) {
    const s = String(raw || '').trim().replace(/\/+$/, '');
    if (!s || !/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/[^\s?#]*)?$/.test(s)) return '';
    return s;
  }
  function getLiveProxyUrl() {
    let saved = '';
    try { saved = localStorage.getItem(LIVE_PROXY_LS) || ''; } catch (_) {}
    return normProxyUrl(saved) || normProxyUrl(window.__LIVE_PROXY) || normProxyUrl(DEFAULT_LIVE_PROXY);
  }
  function isLiveAutoEnabled() {
    return false; // Client-side credit-deducting auto-fetch is disabled (system batch only)
  }
  function getLiveTtlHours() {
    try {
      const h = Number(localStorage.getItem(LIVE_TTL_LS));
      if ([1, 6, 12, 24].includes(h)) return h;
    } catch (_) {}
    return 6;
  }
  function getLiveTtlMs() {
    return getLiveTtlHours() * 3600 * 1000;
  }
  function getLiveResetDay() {
    try {
      const d = Number(localStorage.getItem(LIVE_RESET_DAY_LS));
      if (Number.isInteger(d) && d >= 1 && d <= 28) return d;
    } catch (_) {}
    return 0;
  }
  function getLiveDaily() {
    const today = getTodayKstStr();
    try {
      const obj = JSON.parse(localStorage.getItem(LIVE_DAILY_LS) || '{}');
      if (obj && obj.day === today && Number.isFinite(Number(obj.used))) {
        return { day: today, used: Math.max(0, Math.round(Number(obj.used))) };
      }
    } catch (_) {}
    return { day: today, used: 0 };
  }
  function getLiveAcctCached() {
    const base = getLiveProxyUrl();
    if (!base) return null;
    try {
      const obj = JSON.parse(localStorage.getItem(LIVE_ACCT_LS) || 'null');
      if (obj && obj.base === base && Number.isFinite(Number(obj.monthlyLimit))) return obj;
    } catch (_) {}
    return null;
  }
  function saveLiveAcctCache(base, account, endpoints) {
    if (!base || !account) return;
    try {
      const prev = getLiveAcctCached();
      const eps = Array.isArray(endpoints) ? endpoints : (Array.isArray(prev?.endpoints) ? prev.endpoints : ['flights', 'hotels']);
      localStorage.setItem(LIVE_ACCT_LS, JSON.stringify({
        ts: Date.now(),
        base,
        plan: account.plan || 'Free Plan',
        monthlyLimit: Number(account.monthlyLimit) || 250,
        used: Number(account.used) || 0,
        left: Math.max(0, Number(account.left) || 0),
        nextReset: String(account.nextReset || '').slice(0, 10),
        endpoints: eps,
      }));
    } catch (_) {}
  }
  function getWorkerEndpoints() {
    const a = getLiveAcctCached();
    if (Array.isArray(a?.endpoints) && a.endpoints.length) return a.endpoints;
    const h = getWorkerHealthCached();
    return Array.isArray(h?.endpoints) ? h.endpoints : ['flights', 'hotels'];
  }
  function getWorkerHealthCached() {
    const base = getLiveProxyUrl();
    if (!base) return null;
    try {
      const obj = JSON.parse(localStorage.getItem(LIVE_FREE_EPS_LS) || 'null');
      if (obj && obj.base === base) return obj;
    } catch (_) {}
    return null;
  }
  function saveWorkerHealthCache(base, health) {
    if (!base || !health || typeof health !== 'object') return;
    try {
      const freeEndpoints = Array.isArray(health.freeEndpoints) ? health.freeEndpoints.map(String) : [];
      const endpoints = Array.isArray(health.endpoints) ? health.endpoints.map(String) : [];
      localStorage.setItem(LIVE_FREE_EPS_LS, JSON.stringify({
        ts: Date.now(),
        base,
        version: String(health.version || ''),
        hasKey: Boolean(health.hasKey),
        freeEndpoints,
        endpoints,
      }));
    } catch (_) {}
  }
  function getWorkerFreeEndpoints() {
    const h = getWorkerHealthCached();
    return Array.isArray(h?.freeEndpoints) ? h.freeEndpoints : [];
  }
  async function ensureWorkerFreeEndpoints(force = false) {
    const base = getLiveProxyUrl();
    if (!base) return [];
    const cached = getWorkerHealthCached();
    const hasCachedFree = Array.isArray(cached?.freeEndpoints) && cached.freeEndpoints.length > 0;
    const ttl = hasCachedFree ? LIVE_FREE_TTL_MS : 30 * 1000;
    const isFresh = Boolean(cached && Date.now() - (cached.ts || 0) < ttl);
    if (!force && isFresh) {
      return Array.isArray(cached.freeEndpoints) ? cached.freeEndpoints : [];
    }
    const startRefresh = () => {
      if (freeEpsInflight && !force) return freeEpsInflight;
      freeEpsInflight = liveFetchJson(`${base}/health`, 6000)
        .then((health) => {
          saveWorkerHealthCache(base, health);
          return Array.isArray(health?.freeEndpoints) ? health.freeEndpoints.map(String) : [];
        })
        .catch(() => (Array.isArray(cached?.freeEndpoints) ? cached.freeEndpoints : []))
        .finally(() => { freeEpsInflight = null; });
      return freeEpsInflight;
    };
    const isDefaultProxy = base === normProxyUrl(DEFAULT_LIVE_PROXY);
    if (!force && isDefaultProxy) {
      // Stale-while-revalidate for known v3.0 default Worker: avoid 0.5s serial /health stall before first stay fetch
      startRefresh();
      return hasCachedFree ? cached.freeEndpoints : ['xotelo', 'yeogi'];
    }
    return startRefresh();
  }
  function bumpLiveDaily() {
    const d = getLiveDaily();
    d.used += 1;
    try { localStorage.setItem(LIVE_DAILY_LS, JSON.stringify(d)); } catch (_) {}
    const acct = getLiveAcctCached();
    if (acct) {
      acct.used = (Number(acct.used) || 0) + 1;
      acct.left = Math.max(0, (Number(acct.left) || 0) - 1);
      try { localStorage.setItem(LIVE_ACCT_LS, JSON.stringify(acct)); } catch (_) {}
    }
    refreshVisiblePaceLabels();
  }
  function getLivePace() {
    const todayStr = getTodayKstStr();
    const todayUsed = getLiveDaily().used;
    const acct = getLiveAcctCached();
    const hasAcct = Boolean(acct);
    const limit = acct?.monthlyLimit || 250;
    const left = acct ? acct.left : null;
    const used = acct ? acct.used : null;
    const reserve = Math.min(LIVE_RESERVE, Math.max(0, Math.floor(limit * 0.1)));
    const spendable = left != null ? Math.max(0, left - reserve) : Math.max(0, limit - reserve);
    const rd = getLiveResetDay();
    let daysLeft = 30;
    let hasCycle = false;
    let cycleLabel = '30일 기준 (일 8회×30 + 비상 10)';
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const todayUtc = Date.UTC(ty, tm - 1, td);
    if (acct?.nextReset && /^\d{4}-\d{2}-\d{2}$/.test(acct.nextReset)) {
      const [ry, rm, rdd] = acct.nextReset.split('-').map(Number);
      const diff = Math.round((Date.UTC(ry, rm - 1, rdd) - todayUtc) / 86400000);
      if (diff >= 1 && diff <= 31) {
        daysLeft = diff;
        hasCycle = true;
        cycleLabel = `갱신 ${acct.nextReset.slice(5)} (D-${daysLeft})`;
      }
    }
    if (!hasCycle && rd >= 1 && rd <= 28) {
      let nextUtc = Date.UTC(ty, tm - 1, rd);
      if (nextUtc <= todayUtc) nextUtc = Date.UTC(ty, tm, rd);
      const diff = Math.round((nextUtc - todayUtc) / 86400000);
      if (diff >= 1 && diff <= 31) {
        daysLeft = diff;
        hasCycle = true;
        cycleLabel = `매월 ${rd}일 갱신 (D-${daysLeft})`;
      }
    }
    const startSpendable = spendable + todayUsed;
    const baseDaily = hasCycle
      ? Math.max(1, Math.min(12, Math.floor(startSpendable / daysLeft)))
      : Math.max(1, Math.floor(Math.max(0, limit - reserve) / 30));
    const dailyBudget = spendable <= 0 ? 0 : Math.min(startSpendable, baseDaily);
    const exhausted = left !== null && left <= 0;
    const inReserve = !exhausted && left !== null && left <= reserve;
    const overDaily = !exhausted && !inReserve && dailyBudget > 0 && todayUsed >= dailyBudget;
    return { todayUsed, daysLeft, hasCycle, cycleLabel, limit, left, used, reserve, spendable, dailyBudget, exhausted, inReserve, overDaily, hasAcct, plan: acct?.plan || 'Free Plan' };
  }
  function shouldAutoFetchNow() {
    return false;
  }
  function fmtPaceSubline(pace) {
    const ttlH = getLiveTtlHours();
    const remTxt = pace.hasAcct ? `잔여 ${pace.left}/${pace.limit}회` : `월 ${pace.limit}회 무료`;
    if (pace.inReserve) return `비상 예비 구간 (${remTxt}) · 실제 예약 직전만 조회 권장`;
    if (pace.overDaily) return `오늘 권장량 도달 (${pace.todayUsed}/${pace.dailyBudget}회) · ${remTxt}`;
    return `스마트 절약 · 오늘 ${pace.todayUsed}/${pace.dailyBudget}회 · ${remTxt} · ${ttlH}시간 캐시`;
  }
  function refreshVisiblePaceLabels() {
    const pace = getLivePace();
    const txt = fmtPaceSubline(pace);
    document.querySelectorAll('[data-lp-pace]').forEach((el) => { el.textContent = txt; });
  }
  function primeLiveAccountBg(onDone) {
    const base = getLiveProxyUrl();
    if (!base) return;
    const cached = getLiveAcctCached();
    if (cached && Date.now() - cached.ts < LIVE_ACCT_TTL_MS) return;
    if (liveAcctInflight) {
      if (onDone) liveAcctInflight.then(onDone).catch(() => {});
      return;
    }
    liveAcctInflight = fetchLiveAccount(base)
      .then((r) => {
        refreshVisiblePaceLabels();
        if (onDone) onDone(r);
        return r;
      })
      .catch(() => null)
      .finally(() => { liveAcctInflight = null; });
  }
  function getLiveCacheCount() {
    const now = Date.now();
    const ttl = getLiveTtlMs();
    const store = readLiveCacheStore();
    return Object.values(store).filter((e) => e && now - e.ts < ttl).length;
  }
  function safeHttpUrl(u, fallback = '') {
    const s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : fallback;
  }
  function fmtKrw(n) {
    const v = Number(n);
    return Number.isFinite(v) && v > 0 ? `₩${Math.round(v).toLocaleString('ko-KR')}` : '';
  }
  function fmtDurKo(min) {
    const m = Math.round(Number(min) || 0);
    if (m <= 0) return '';
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h ? (r ? `${h}시간 ${r}분` : `${h}시간`) : `${r}분`;
  }
  function fmtLiveTime(iso) {
    if (!iso) return '방금';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '방금';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  function readLiveCacheStore() {
    try {
      const obj = JSON.parse(localStorage.getItem(LIVE_API_LS) || '{}');
      return (obj && typeof obj === 'object') ? obj : {};
    } catch (_) { return {}; }
  }
  function getLiveCachedEntry(key, ttlOverrideMs) {
    const now = Date.now();
    const ttl = Number(ttlOverrideMs) > 0 ? Number(ttlOverrideMs) : getLiveTtlMs();
    const m = liveApiMem.get(key);
    if (m && now - m.ts < ttl) return m;
    const store = readLiveCacheStore();
    const e = store[key];
    if (e && now - e.ts < ttl) {
      liveApiMem.set(key, e);
      return e;
    }
    return null;
  }
  function getLiveCached(key) {
    const e = getLiveCachedEntry(key);
    return e ? e.data : null;
  }
  function setLiveCached(key, data) {
    const entry = { ts: Date.now(), data };
    liveApiMem.set(key, entry);
    try {
      const store = readLiveCacheStore();
      store[key] = entry;
      const keys = Object.keys(store);
      if (keys.length > LIVE_API_MAX) {
        keys.sort((a, b) => (store[a]?.ts || 0) - (store[b]?.ts || 0));
        for (const k of keys.slice(0, keys.length - LIVE_API_MAX)) delete store[k];
      }
      localStorage.setItem(LIVE_API_LS, JSON.stringify(store));
    } catch (_) {}
  }
  function clearLiveCache() {
    liveApiMem.clear();
    try { localStorage.removeItem(LIVE_API_LS); } catch (_) {}
  }
  function liveFlightKey({ dep = 'ICN', arr, d1, d2, pax }) {
    return `f|${getLiveProxyUrl()}|${String(dep).toUpperCase()}|${String(arr).toUpperCase()}|${d1}|${d2}|${pax}`;
  }
  function liveHotelKey({ q, d1, d2, pax }) {
    return `h|${getLiveProxyUrl()}|${String(q || '').trim().toLowerCase()}|${d1}|${d2}|${pax}`;
  }
  async function liveFetchJsonWithMeta(url, timeoutMs = 30000) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        const msg = data?.error || `HTTP ${resp.status}`;
        const err = new Error(msg);
        err.status = resp.status;
        throw err;
      }
      const edgeHit = String(resp.headers.get('X-TG-Cache') || '').toUpperCase() === 'HIT';
      return { data, edgeHit };
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('응답 시간 초과 (30초)');
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  async function liveFetchJson(url, timeoutMs = 30000) {
    const { data } = await liveFetchJsonWithMeta(url, timeoutMs);
    return data;
  }
  // ===== Persistent Last-Confirmed Price Store (30 days, v5.3) =====
  const LIVE_LAST_H_LS = 'tg_last_hotel_px_v1';
  const LIVE_LAST_F_LS = 'tg_last_flight_px_v1';
  const LIVE_LAST_TTL_MS = 30 * 24 * 3600 * 1000;
  function readLastStore(lsKey) {
    try {
      const o = JSON.parse(localStorage.getItem(lsKey) || '{}');
      return (o && typeof o === 'object') ? o : {};
    } catch (_) { return {}; }
  }
  function writeLastStore(lsKey, obj, maxLen = 350) {
    try {
      const ks = Object.keys(obj);
      if (ks.length > maxLen) {
        ks.sort((a, b) => (obj[a]?.ts || 0) - (obj[b]?.ts || 0));
        for (const k of ks.slice(0, ks.length - maxLen)) delete obj[k];
      }
      localStorage.setItem(lsKey, JSON.stringify(obj));
    } catch (_) {}
  }
  function recordLastHotelPrices(hotels, { d1 = '', d2 = '' } = {}) {
    if (!Array.isArray(hotels) || !hotels.length) return;
    const store = readLastStore(LIVE_LAST_H_LS);
    const now = Date.now();
    const at = getTodayKstStr().slice(5).replace('-', '/');
    const nights = (d1 && d2 && d2 > d1) ? Math.max(1, Math.round((new Date(`${d2}T00:00:00Z`) - new Date(`${d1}T00:00:00Z`)) / 86400000)) : 1;
    let changed = false;
    for (const h of hotels) {
      if (!h || !h.name) continue;
      const pn = Number(h.perNight) || (h.total ? Math.round(Number(h.total) / nights) : 0);
      if (pn <= 0) continue;
      const nk = normHotelName(h.name).strict;
      if (!nk) continue;
      const ota = (Array.isArray(h.prices) && h.prices[0]?.ota) || (Array.isArray(h.otas) && h.otas[0]?.ota) || 'Google 호텔';
      store[nk] = { ts: now, at, pn, tot: Number(h.total) || pn * nights, d1, d2, taxIncl: !!(h.perNightTaxIncl || h.totalTaxIncl), ota };
      changed = true;
    }
    if (changed) writeLastStore(LIVE_LAST_H_LS, store, 400);
  }
  let _snapHotelMap = null;
  function getSnapHotelMap() {
    if (_snapHotelMap) return _snapHotelMap;
    _snapHotelMap = new Map();
    const bucket = SERP_SNAP.hotels || {};
    for (const entry of Object.values(bucket)) {
      if (!entry || !Array.isArray(entry.hotels)) continue;
      const ts = entry.at ? (Date.parse(entry.at) || 0) : 0;
      const at = fmtShortMd(String(entry.at || '').slice(0, 10)) || '자동';
      for (const h of entry.hotels) {
        if (!h || !h.name) continue;
        const pn = Number(h.perNight) || 0;
        if (pn <= 0) continue;
        const nk = normHotelName(h.name).strict;
        if (!nk) continue;
        const prev = _snapHotelMap.get(nk);
        if (!prev || ts >= prev.ts) {
          const ota = (Array.isArray(h.prices) && h.prices[0]?.ota) || 'Google 호텔';
          _snapHotelMap.set(nk, { ts, at, pn, tot: Number(h.total) || pn, d1: entry.d1 || '', d2: entry.d2 || '', taxIncl: !!h.perNightTaxIncl, ota, snap: true });
        }
      }
    }
    return _snapHotelMap;
  }
  function getLastKnownHotelPrice(name) {
    const nk = normHotelName(name).strict;
    if (!nk) return null;
    const e = readLastStore(LIVE_LAST_H_LS)[nk];
    const loc = (e && e.pn && Date.now() - (e.ts || 0) <= LIVE_LAST_TTL_MS) ? e : null;
    const sn = getSnapHotelMap().get(nk) || null;
    if (loc && sn) return (sn.ts > (loc.ts || 0)) ? sn : loc;
    return loc || sn;
  }
  function recordLastFlightPrice(arr, { d1 = '', d2 = '', pax = 1, total = 0, perPax = 0, airline = '' } = {}) {
    const ap = String(arr || '').trim().toUpperCase();
    const pp = Number(perPax) || (total > 0 ? Math.round(Number(total) / Math.max(1, Number(pax) || 1)) : 0);
    if (!ap || pp <= 0) return;
    const store = readLastStore(LIVE_LAST_F_LS);
    store[ap] = {
      ts: Date.now(),
      at: getTodayKstStr().slice(5).replace('-', '/'),
      d1, d2,
      pax: Math.max(1, Number(pax) || 1),
      total: Number(total) || pp,
      perPax: pp,
      airline: String(airline || '').slice(0, 28),
    };
    writeLastStore(LIVE_LAST_F_LS, store, 140);
  }
  function getLastKnownFlightPrice(arr, prefYm = '') {
    const ap = String(arr || '').trim().toUpperCase();
    if (!ap) return null;
    const today = getTodayKstStr();
    const e = readLastStore(LIVE_LAST_F_LS)[ap];
    let best = (e && e.perPax && Date.now() - (e.ts || 0) <= LIVE_LAST_TTL_MS && (!prefYm || !e.d1 || e.d1.startsWith(prefYm))) ? e : null;
    const idx = getLiveFareIndex();
    const apMap = idx.byAp.get(ap);
    if (apMap && apMap.size) {
      const all = Array.from(apMap.values()).filter((r) => r.d1 >= today).sort((a, b) => a.d1.localeCompare(b.d1));
      const inMo = prefYm ? all.filter((r) => r.d1.startsWith(prefYm)) : all;
      const pick = inMo[0] || (!prefYm ? all[0] : null);
      if (pick && (!best || pick.ts > (best.ts || 0))) {
        best = {
          ts: pick.ts,
          at: pick.atMd,
          d1: pick.d1,
          d2: pick.d2,
          pax: 1,
          total: pick.price,
          perPax: pick.price,
          airline: pick.airline,
          stops: pick.stops,
          snap: true,
        };
      }
    }
    return best;
  }
  function fmtShortMd(iso) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '';
  }

  // ===== Stay Themes (v5.3) =====
  const STAY_THEMES = [
    { id: 'all', lbl: '전체 테마' },
    { id: 'relax', lbl: '♨️ 온천·스파' },
    { id: 'ocean', lbl: '🌊 오션·휴양' },
    { id: 'city', lbl: '🏙️ 시티·쇼핑' },
    { id: 'unique', lbl: '🏡 감성·부티크' },
    { id: 'family', lbl: '👨‍👩‍👧 가족·리조트' },
    { id: 'ski', lbl: '🎿 스키·자연', domOnly: true },
  ];
  const STAY_THEME_MAP = new Map(STAY_THEMES.map((t) => [t.id, t.lbl]));
  function inferStayThemesJs(item, isDom, codeOrReg) {
    if (Array.isArray(item?.themes) && item.themes.length) return item.themes;
    const blob = `${item?.name || ''} ${item?.type || ''} ${item?.area || ''} ${item?.loc || ''} ${item?.desc || ''}`;
    const out = [];
    if (/온천|스파|사우나|노천|힐링|웰니스|수안보|온양|도고|아산|리트리트|onsen|ryokan|spa|wellness|dormy|candeo|hot spring|forest|숲/i.test(blob)) out.push('relax');
    if (/오션|바다|해변|해운대|광안리|송도|경포|강문|안목|정동진|중문|협재|함덕|성산|여수|속초|남해|양양|통영|beach|ocean|sea|bay|marina|resort|mactan|sentosa|my khe|island/i.test(blob)) out.push('ocean');
    if (isDom && /스키|알펜시아|용평|휘닉스|하이원|덕유산|가리왕산|설악산|오대산|한라산|지리산|무주|평창|정선|곤돌라|마운틴|산악|산장|계곡|ski|mountain/i.test(blob)) out.push('ski');
    if (/한옥|료칸|부티크|글램핑|펜션|독채|풀빌라|감성|이색|디자인|카라반|캠핑|hanok|boutique|ryokan|glamping|villa|lively|moxy|indigo|knot|sequence|cross|design/i.test(blob)) out.push('unique');
    if (/리조트|가족|키즈|스위트|레지던스|콘도|수영장|워터|파크|신화|롯데|소노|한화|켄싱턴|resort|family|kids|suite|apart|mimaru|universal|disney|residence/i.test(blob)) out.push('family');
    if (/역|시내|도심|명동|강남|종로|홍대|서면|남포|동성로|신주쿠|시부야|긴자|난바|우메다|하카타|텐진|스스키노|시먼|시암|오차드|와이탄|신라스테이|나인트리|L7|station|central|downtown|shinjuku|namba|hakata/i.test(blob)) out.push('city');
    if (!out.length) {
      if (isDom) {
        if (['제주', '부산', '강릉', '여수', '속초', '남해', '양양', '통영', '인천'].includes(codeOrReg)) out.push('ocean');
        else if (['평창', '정선', '무주'].includes(codeOrReg)) out.push('ski');
        else if (['아산', '충주', '담양', '가평'].includes(codeOrReg)) out.push('relax');
        else out.push('city');
      } else {
        out.push(['OKA', 'DAD', 'CEB'].includes(codeOrReg) ? 'ocean' : 'city');
      }
    }
    return out;
  }
  function stayThemeTagsHtml(themes) {
    return (themes || [])
      .filter((t) => STAY_THEME_MAP.has(t) && t !== 'all')
      .slice(0, 2)
      .map((t) => `<span class="stay-th-tag">${esc(STAY_THEME_MAP.get(t))}</span>`)
      .join('');
  }
  function getDomesticThemedExtras(key) {
    const raw = (DOM_LIVE.themed_extra && Array.isArray(DOM_LIVE.themed_extra[key])) ? DOM_LIVE.themed_extra[key] : [];
    if (!raw.length) return { luxury: [], value: [], unique: [], all: [] };
    const usdKrw = FX.rates.KRW || (DOM_LIVE.meta && DOM_LIVE.meta.fx && DOM_LIVE.meta.fx.usd_krw) || 1353.95;
    const out = { luxury: [], value: [], unique: [], all: [] };
    for (const x of raw) {
      const p = x.min_usd ? Math.round((x.min_usd * usdKrw) / 100) * 100 : (x.price || 0);
      const item = {
        ...x,
        hotel_key: x.key,
        area: x.loc || key,
        src: 'TripAdvisor',
        desc: `${x.type || 'Hotel'}${x.ta_rating ? ` · ★ ${Number(x.ta_rating).toFixed(1)}/5` : ''}${x.cnt ? ` (후기 ${Number(x.cnt).toLocaleString()})` : ''}${x.ota ? ` · 최저 ${x.ota}` : ''}`,
        price: p,
        _isExtra: true,
      };
      out.all.push(item);
      if (x.tier === 'luxury') out.luxury.push(item);
      else if (x.tier === 'unique') out.unique.push(item);
      else out.value.push(item);
    }
    return out;
  }

  // ===== Nearest Available Flight Schedule Recommender (anchored to startDate, v5.3) =====
  function findNearestFlightSchedules(code, startDate, nights = S.nights, limit = 3) {
    const today = getTodayKstStr();
    const targetMs = Date.parse(`${startDate}T00:00:00Z`);
    if (Number.isNaN(targetMs)) return [];
    const byKey = new Map();
    for (const ym of MONTHS) {
      for (const row of getMonthFares(code, ym)) {
        const [ds, p] = row;
        if (!ds || ds < today || !p) continue;
        const isLive = row.meta?.src === 'live';
        const rowN = (isLive && row.meta?.d2 > ds) ? Math.min(7, Math.max(1, Math.round((Date.parse(`${row.meta.d2}T00:00:00Z`) - Date.parse(`${ds}T00:00:00Z`)) / 86400000))) : nights;
        const k = `${ds}:${rowN}`;
        const cur = byKey.get(k);
        if (!cur || (isLive && !cur.isLive) || (isLive === !!cur.isLive && p < cur.price)) {
          byKey.set(k, {
            d1: ds,
            d2: addDays(ds, rowN),
            nights: rowN,
            price: p,
            isLive,
            src: isLive ? `${row.meta.atMd} 수집` : `${row.meta?.atMd || '12/4'} 과거 참고`,
          });
        }
      }
    }
    for (const d of getTtangFiltered({ scope: 'group', stealOnly: false, app: code })) {
      if (!d.d1 || d.d1 < today || !d.p) continue;
      const nn = Math.min(7, Math.max(1, Number(d.n) || nights));
      const k = `${d.d1}:${nn}`;
      if (!byKey.has(k) || d.p < byKey.get(k).price) {
        byKey.set(k, { d1: d.d1, d2: addDays(d.d1, nn), nights: nn, price: d.p, src: `땡처리 ${d.s}석` });
      }
    }
    const list = [...byKey.values()].map((x) => {
      const diff = Math.round((Date.parse(`${x.d1}T00:00:00Z`) - targetMs) / 86400000);
      return { ...x, diff, absDiff: Math.abs(diff) };
    });
    list.sort((a, b) => a.absDiff - b.absDiff || (a.diff >= 0 ? 0 : 1) - (b.diff >= 0 ? 0 : 1) || Math.abs(a.nights - nights) - Math.abs(b.nights - nights) || a.price - b.price);
    return list.filter((x) => x.d1 !== startDate || x.src !== '캐시').slice(0, limit);
  }
  function findNearbyHubs(lat, lng, excludeAp = '') {
    if (typeof lat !== 'number' || typeof lng !== 'number') return [];
    const ex = String(excludeAp || '').toUpperCase();
    const out = [];
    for (const cd of OVS_CODES) {
      const c = CLIMATE[cd];
      if (!c || typeof c.lat !== 'number') continue;
      const ap = (AIRPORT_MAP[cd] || c.airport || cd).toUpperCase();
      if (ap === ex || cd === ex) continue;
      const km = distKm(lat, lng, c.lat, c.lng);
      if (km != null && km <= 650) out.push({ code: cd, name: c.name, ap, flag: c.flag, km: Math.round(km) });
    }
    out.sort((a, b) => a.km - b.km);
    return out.slice(0, 2);
  }

  // ===== Detailed Food Search, Cuisine & Sub-Region Helpers (v5.4, 0 SerpApi credits) =====
  const FOOD_CUISINES = [
    { id: 'all', lbl: '전체 음식' },
    { id: 'kr', lbl: '🍚 한식·국밥' },
    { id: 'jp', lbl: '🍣 일식·스시' },
    { id: 'noodle', lbl: '🍜 면·라멘' },
    { id: 'seafood', lbl: '🦀 해산물·회' },
    { id: 'meat', lbl: '🥩 고기·구이' },
    { id: 'cn', lbl: '🥟 중식·딤섬' },
    { id: 'west', lbl: '🍝 양식·피자' },
    { id: 'sea', lbl: '🥢 동남아' },
    { id: 'cafe', lbl: '☕ 카페·디저트' },
    { id: 'pub', lbl: '🍺 이자카야·술' },
    { id: 'local', lbl: '🏮 시장·분식' },
  ];
  const FOOD_CUISINE_MAP = new Map(FOOD_CUISINES.map((c) => [c.id, c.lbl]));
  function inferFoodCuisine(item) {
    const blob = `${item?.cat || ''} ${item?.category || ''} ${item?.menu || ''} ${item?.keyword || ''} ${item?.name || ''} ${item?.n || ''} ${item?.d || ''} ${item?.a || ''} ${item?.badge || ''}`.toLowerCase();
    if (/라멘|ramen|우동|udon|소바|soba|국수|칼국수|냉면|막국수|밀면|쌀국수|pho|우육면|짜장|짬뽕|미꽝|분짜|팟타이|pad thai|noodle|탄탄면|츠케멘|마제소바|츠케/.test(blob)) return 'noodle';
    if (/스시|sushi|초밥|오마카세|omakase|카이센동|규카츠|돈카츠|tonkatsu|텐동|가츠동|히츠마부시|오코노미야키|타코야키|몬자|일식|japanese|가이세키|장어|야키토리|yakitori|카레|curry/.test(blob)) return 'jp';
    if (/카페|cafe|coffee|커피|베이커리|bakery|빵|디저트|dessert|케이크|젤라또|아이스크림|브런치|brunch|도넛|말차|에그타르트|빙수|tea|차집|roast|patisserie|토스트/.test(blob)) return 'cafe';
    if (/이자카야|izakaya|술집|바$|bar\b|pub\b|맥주|beer|와인|wine|칵테일|야키토리|포차|막걸리|호프|brewery|사케|sake/.test(blob)) return 'pub';
    if (/해산물|seafood|횟집|\b회\b|물회|대게|킹크랩|게장|조개|전복|랍스터|생선|갈치|고등어|오징어|낙지|문어|참치|굴|어시장|수산|씨푸드|칠리크랩|푸팟퐁|fish|oyster|crab|shrimp|옥돔|장어|복어/.test(blob)) return 'seafood';
    if (/고기|구이|삼겹|흑돼지|한우|갈비|닭갈비|스테이크|steak|와규|wagyu|야키니쿠|yakiniku|바베큐|bbq|barbecue|막창|곱창|떡갈비|징기스칸|샤브샤브|스키야키|양고기|오리|치킨|chicken|족발|보쌈|불고기|수육|grill|레촌|사테|꼬치|뼈등심|육회/.test(blob)) return 'meat';
    if (/중식|chinese|딤섬|dim sum|만두|교자|gyoza|샤오롱바오|마라|훠궈|hotpot|베이징덕|완탕|우육|탕수육|볶음밥|cantonese|sichuan|양꼬치/.test(blob)) return 'cn';
    if (/쌀국수|반미|banh mi|반쎄오|베트남|vietnamese|태국|thai|똠얌|쏨땀|카레|싱가포르|치킨라이스|락사|호커|바쿠테|필리핀|인도네시아|나시고렝|미고렝|인도|indian|asian|동남아/.test(blob)) return 'sea';
    if (/피자|pizza|파스타|pasta|이탈리안|italian|프렌치|french|버거|burger|타코|taco|멕시칸|mexican|스페인|타파스|tapas|빠에야|그리스|지중해|독일|german|스위스|퐁듀|bistro|trattoria|osteria|샌드위치|양식|파인다이닝|european/.test(blob)) return 'west';
    if (/시장|market|야시장|분식|떡볶이|김밥|순대|튀김|호떡|길거리|street|노포|포장마차|전병|도너츠|충무김밥|닭강정|어묵/.test(blob)) return 'local';
    if (/국밥|한식|korean|비빔밥|순두부|두부|백반|한정식|해장국|설렁탕|곰탕|감자탕|삼계탕|찌개|전골|곤드레|다슬기|추어탕|쌈밥|보리밥|탕\b|국\b|전\b|부대찌개|찜닭|족발|아구찜/.test(blob)) return 'kr';
    return 'local';
  }
  const FOOD_ALIASES = {
    라멘: ['ramen', 'noodle', 'tsukemen'], 스시: ['sushi', 'omakase', '초밥'], 초밥: ['sushi', '스시'],
    우동: ['udon'], 소바: ['soba'], 돈카츠: ['tonkatsu', 'katsu', '돈까스'], 카레: ['curry', '스프카레'],
    야키니쿠: ['yakiniku', 'bbq', '와규'], 이자카야: ['izakaya', '술집', 'bar'], 야키토리: ['yakitori', '꼬치'],
    카페: ['cafe', 'coffee', '커피', 'bakery'], 커피: ['coffee', 'cafe', '카페'], 빵: ['bakery', '베이커리', 'bread'],
    피자: ['pizza'], 파스타: ['pasta', 'italian'], 스테이크: ['steak', 'steakhouse'], 버거: ['burger'],
    쌀국수: ['pho', 'vietnamese'], 반미: ['banh mi'], 팟타이: ['pad thai', 'thai'],
    딤섬: ['dim sum', '샤오롱바오', '만두'], 마라: ['mala', 'sichuan', '훠궈'],
    해산물: ['seafood', '회', 'fish', 'crab', '게', '대게'], 회: ['seafood', 'sashimi', '횟집', '물회'],
    고기: ['bbq', 'steak', 'meat', '구이', '삼겹', '한우', '흑돼지', '갈비'],
    바베큐: ['bbq', 'barbecue', 'grill'], 브런치: ['brunch'], 디저트: ['dessert', 'cake', 'gelato'],
    와인: ['wine'], 맥주: ['beer', 'pub', 'brewery'], 타코: ['taco', 'mexican'],
    타파스: ['tapas', 'spanish'], 젤라또: ['gelato'], 미슐랭: ['michelin', '빕구르망', '스타'],
    국밥: ['돼지국밥', '순대국', '콩나물국밥', '해장국', 'soup'], 국수: ['noodle', '칼국수', '막국수', '밀면', '냉면'],
  };
  const FOOD_INTENT_RE = /(맛집|식당|음식점|먹거리|밥집|레스토랑|restaurant|food|eat|라멘|스시|초밥|국밥|카페|커피|피자|파스타|회|횟집|흑돼지|닭갈비|순두부|비빔밥|딤섬|쌀국수|미슐랭|고기|구이|이자카야|우동|소바|돈카츠|야키니쿠|해산물|디저트|브런치|빵|베이커리|칼국수|냉면|막국수|밀면|떡갈비|게장|대게|물회|곱창|막창|버거|스테이크|카레|야시장|시장)/i;
  const STAY_INTENT_RE = /(숙소|호텔|리조트|펜션|료칸|한옥|풀빌라|글램핑|호캉스|게스트하우스|hotel|resort|stay|ryokan)/i;
  const STRIP_SUFFIX_RE = /^(맛집|식당|음식점|먹거리|숙소|호텔|추천|여행|인기|유명한|근처|주변|best|good|top)$/;
  function tokenizeSearchQuery(rawQ) {
    const clean = String(rawQ || '').trim().toLowerCase();
    const parts = clean.split(/[\s,·/|]+/).filter(Boolean);
    const wantFood = parts.some((p) => /^(맛집|식당|음식점|먹거리|밥집|레스토랑|food|restaurant)$/.test(p));
    const wantStay = parts.some((p) => /^(숙소|호텔|리조트|펜션|료칸|hotel|stay)$/.test(p));
    const stripped = parts.map((p) => p.replace(/(맛집|식당|숙소|호텔|여행)$/, (m) => (p.length > m.length + 1 ? '' : m))).filter(Boolean);
    const core = stripped.filter((p) => !STRIP_SUFFIX_RE.test(p));
    const tokens = core.length ? core : parts;
    return { raw: clean, tokens, wantFood, wantStay, coreText: core.join(' ') };
  }
  function matchesSearchTokens(blobLower, tokens) {
    if (!tokens.length) return true;
    for (const tk of tokens) {
      if (blobLower.includes(tk)) continue;
      const al = FOOD_ALIASES[tk];
      if (al && al.some((a) => blobLower.includes(a))) continue;
      return false;
    }
    return true;
  }
  // Curated domestic & overseas neighborhoods/sub-regions -> parent detail with area priority
  const SUB_REGIONS = [
    // Domestic
    ['dom', '부산', '해운대', 'haeundae 마린시티 달맞이'], ['dom', '부산', '광안리', 'gwangalli 민락'],
    ['dom', '부산', '서면', 'seomyeon 전포'], ['dom', '부산', '남포동', 'nampo 자갈치 깡통시장 영도'],
    ['dom', '부산', '기장', 'gijang 아난티 송정'], ['dom', '부산', '영도', 'yeongdo 흰여울'],
    ['dom', '제주', '서귀포', 'seogwipo 올레시장'], ['dom', '제주', '중문', 'jungmun'],
    ['dom', '제주', '애월', 'aewol 한담'], ['dom', '제주', '협재', 'hyeopjae 한림'],
    ['dom', '제주', '성산', 'seongsan 우도'], ['dom', '제주', '함덕', 'hamdeok 조천'],
    ['dom', '제주', '제주시', '연동 노형 동문시장 탑동'], ['dom', '제주', '월정리', '구좌 세화'],
    ['dom', '서울', '명동', 'myeongdong 을지로 충무로'], ['dom', '서울', '홍대', 'hongdae 연남 합정 망원'],
    ['dom', '서울', '성수', '성수동 seongsu 서울숲'], ['dom', '서울', '강남', 'gangnam 신사 압구정 청담 역삼 삼성 코엑스'],
    ['dom', '서울', '잠실', 'jamsil 송파 석촌'], ['dom', '서울', '종로', 'jongno 익선동 인사동 북촌 삼청동 광장시장 서촌'],
    ['dom', '서울', '이태원', 'itaewon 한남 용산'], ['dom', '서울', '여의도', 'yeouido'],
    ['dom', '강릉', '초당', '초당동 순두부'], ['dom', '강릉', '경포', '경포대 경포호'],
    ['dom', '강릉', '안목', '안목해변 커피거리'], ['dom', '강릉', '주문진', 'jumunjin'],
    ['dom', '경주', '황리단길', '황남동 대릉원'], ['dom', '경주', '보문단지', '보문호 불국사'],
    ['dom', '전주', '한옥마을', '객사 객리단길'], ['dom', '속초', '중앙시장', '속초해변 영랑호 대포항 아바이마을'],
    ['dom', '인천', '송도', 'songdo 센트럴파크'], ['dom', '인천', '차이나타운', '월미도 개항장 을왕리 영종도'],
    ['dom', '여수', '돌산', '이순신광장 낭만포차 웅천'], ['dom', '대구', '동성로', '수성못 교동 김광석길'],
    ['dom', '통영', '동피랑', '중앙시장 서피랑'], ['dom', '춘천', '명동', '남이섬 소양강'],
    // Overseas
    ['ovs', 'TYO', '신주쿠', 'shinjuku 가부키초'], ['ovs', 'TYO', '시부야', 'shibuya 하라주쿠 오모테산도'],
    ['ovs', 'TYO', '긴자', 'ginza 도쿄역 니혼바시 마루노우치'], ['ovs', 'TYO', '아사쿠사', 'asakusa 우에노'],
    ['ovs', 'TYO', '롯폰기', 'roppongi 아카사카 아자부'], ['ovs', 'TYO', '이케부쿠로', 'ikebukuro'],
    ['ovs', 'TYO', '아키하바라', 'akihabara'], ['ovs', 'TYO', '오다이바', 'odaiba 토요스 츠키지'],
    ['ovs', 'OSA', '난바', 'namba 도톤보리 dotonbori 신사이바시 shinsaibashi'],
    ['ovs', 'OSA', '도톤보리', 'dotonbori 난바 namba'], ['ovs', 'OSA', '신사이바시', 'shinsaibashi 난바'],
    ['ovs', 'OSA', '우메다', 'umeda 오사카역 기타'], ['ovs', 'OSA', '텐노지', 'tennoji 신세카이'],
    ['ovs', 'OSA', '유니버설', 'usj 사쿠라지마'], ['ovs', 'FUK', '하카타', 'hakata'],
    ['ovs', 'FUK', '텐진', 'tenjin 다이묘'], ['ovs', 'FUK', '나카스', 'nakasu 캐널시티'],
    ['ovs', 'SPK', '스스키노', 'susukino'], ['ovs', 'SPK', '오도리', 'odori 삿포로역'],
    ['ovs', 'OKA', '국제거리', 'kokusai 나하 naha'], ['ovs', 'OKA', '아메리칸빌리지', '차탄 chatan'],
    ['ovs', 'OKA', '온나손', 'onna 만좌모'], ['ovs', 'TPE', '시먼딩', 'ximen 시먼'],
    ['ovs', 'TPE', '융캉제', 'yongkang 동먼'], ['ovs', 'TPE', '타이베이역', '중산 zhongshan 닝샤'],
    ['ovs', 'TPE', '신이구', 'xinyi 101'], ['ovs', 'DAD', '미케비치', 'my khe 안트엉 an thuong'],
    ['ovs', 'DAD', '한강', 'han river 용다리 다낭시내'], ['ovs', 'BKK', '스쿰빗', 'sukhumvit 아속 asok 프롬퐁 통로 thonglor'],
    ['ovs', 'BKK', '아속', 'asok 터미널21 스쿰빗'], ['ovs', 'BKK', '시암', 'siam 센트럴월드 칫롬'],
    ['ovs', 'BKK', '카오산', 'khao san 왕궁 차이나타운 야오와랏'], ['ovs', 'BKK', '리버사이드', '아이콘시암 iconsiam 사판탁신'],
    ['ovs', 'CEB', '막탄', 'mactan 리조트'], ['ovs', 'CEB', '세부시티', 'it파크 it park 아얄라 ayala'],
    ['ovs', 'HKG', '침사추이', 'tsim sha tsui tst 구룡'], ['ovs', 'HKG', '센트럴', 'central 소호 soho 미드레벨 란콰이퐁'],
    ['ovs', 'HKG', '몽콕', 'mong kok 야우마테이'], ['ovs', 'HKG', '코즈웨이베이', 'causeway bay 완차이'],
    ['ovs', 'SIN', '마리나베이', 'marina bay 시청'], ['ovs', 'SIN', '오차드', 'orchard'],
    ['ovs', 'SIN', '차이나타운', 'chinatown 맥스웰 클락키 clarke quay'], ['ovs', 'SIN', '센토사', 'sentosa'],
    ['ovs', 'SIN', '부기스', 'bugis 아랍스트리트 하지레인'], ['ovs', 'SHA', '와이탄', 'bund 난징동루 nanjing'],
    ['ovs', 'SHA', '신천지', 'xintiandi 티엔즈팡'], ['ovs', 'SHA', '징안', 'jingan 예원 위위안'],
    ['ovs', 'TAO', '54광장', '우쓰광장 may fourth 올림픽요트'], ['ovs', 'TAO', '타이둥', 'taidong 잔교 zhanqiao'],
  ];
  let _worldFoodIdx = null;
  let _worldFoodIdxProm = null;
  function loadWorldFoodIndex() {
    if (_worldFoodIdx) return Promise.resolve(_worldFoodIdx);
    if (location.protocol === 'file:') { _worldFoodIdx = []; return Promise.resolve([]); }
    if (_worldFoodIdxProm) return _worldFoodIdxProm;
    _worldFoodIdxProm = fetchJsonSafe('./world_guides/food_idx.json', 8000).then((arr) => {
      _worldFoodIdx = Array.isArray(arr) ? arr : [];
      return _worldFoodIdx;
    }).catch(() => { _worldFoodIdx = []; return []; });
    return _worldFoodIdxProm;
  }
  const CITY_FOOD_QUICK_KW = {
    TYO: ['라멘', '스시', '야키니쿠', '돈카츠', '이자카야', '카페', '혼밥'],
    OSA: ['오코노미야키', '타코야키', '라멘', '야키니쿠', '스시', '쿠시카츠', '이자카야'],
    FUK: ['돈코츠라멘', '모츠나베', '명란', '스시', '야키토리', '우동', '카페'],
    SPK: ['스프카레', '징기스칸', '미소라멘', '카이센동', '스시', '디저트'],
    OKA: ['오키나와소바', '아구돼지', '타코라이스', '스테이크', '해산물', '오션뷰카페'],
    TPE: ['우육면', '샤오롱바오', '루로우판', '야시장', '훠궈', '밀크티·카페'],
    DAD: ['쌀국수', '반미', '반쎄오', '미꽝', '해산물', '분짜', '카페'],
    BKK: ['팟타이', '똠얌꿍', '푸팟퐁커리', '쏨땀', '미슐랭', '야시장', '루프탑'],
    CEB: ['레촌', '해산물', 'BBQ', '망고디저트', '카페'],
    HKG: ['딤섬', '완탕면', '에그타르트', '차찬탱', '거위구이', '카페'],
    SIN: ['칠리크랩', '치킨라이스', '락사', '바쿠테', '카야토스트', '호커센터'],
    SHA: ['샤오롱바오', '성젠바오', '훠궈', '마라롱샤', '북경오리', '카페'],
    TAO: ['양꼬치', '바지락볶음', '해산물', '만두', '맥주거리'],
    부산: ['돼지국밥', '밀면', '회·물회', '낙곱새', '어묵', '오션뷰카페', '노포'],
    제주: ['흑돼지', '갈치조림', '고기국수', '전복', '고등어회', '카페', '도민맛집'],
    강릉: ['초당순두부', '장칼국수', '물회', '회', '옹심이', '커피·카페', '중앙시장'],
    서울: ['국밥', '삼겹살·한우', '냉면', '칼국수', '이자카야', '카페·브런치', '노포'],
    속초: ['물회', '닭강정', '오징어순대', '대게', '막국수', '아바이순대', '카페'],
    경주: ['황리단길', '한정식', '육회물회', '순두부', '김밥', '한옥카페'],
    전주: ['비빔밥', '콩나물국밥', '칼국수', '막걸리', '피순대', '한옥카페'],
    여수: ['게장백반', '갓김치', '서대회', '돌문어', '장어구이', '오션뷰카페'],
    통영: ['충무김밥', '굴국밥', '멍게비빔밥', '회', '꿀빵', '카페'],
    춘천: ['닭갈비', '막국수', '감자빵·카페', '노포'],
    대구: ['막창', '납작만두', '뭉티기', '따로국밥', '야키우동', '카페'],
  };
  function renderFoodFilterBarHtml({ scope, cityName, isDom, items, q = '', cuisine = 'all', price = 'all', area = 'all', sort = 'rec', areas = [], quickKws = [] }) {
    const cCounts = new Map();
    for (const it of items) {
      const c = it._cuisine || inferFoodCuisine(it);
      cCounts.set(c, (cCounts.get(c) || 0) + 1);
    }
    const visibleCuisines = FOOD_CUISINES.filter((c) => c.id === 'all' || (cCounts.get(c.id) || 0) > 0);
    const kws = quickKws.length ? quickKws : (isDom ? ['한식', '해산물·회', '고기', '국수·면', '카페', '현지인', '노포'] : ['local food', 'ramen/noodle', 'seafood', 'cafe', 'steak/bbq', 'bar', 'michelin']);
    const hasActive = Boolean(q || cuisine !== 'all' || price !== 'all' || area !== 'all' || sort !== 'rec');
    const isSmall = items.length < 10;
    const isOpen = Boolean(S.foodFilterOpen || hasActive);
    const filterBody = isOpen ? `
        <div class="food-filter-search" style="margin-top:6px;">
          <input class="input" type="search" data-ff-input="${esc(scope)}" value="${esc(q)}" placeholder="🔍 메뉴·식당명·동네 검색 (예: ${isDom ? '국밥, 회, 해운대' : '라멘, 스시, 미슐랭'})" autocomplete="off" style="font-size:12px;padding:7px 10px;">
          ${hasActive ? `<button class="mini-btn" type="button" data-ff-reset="${esc(scope)}" style="flex:none;white-space:nowrap;">초기화</button>` : ''}
        </div>
        ${visibleCuisines.length > 2 ? `
          <div class="stay-theme-strip" style="margin-bottom:5px;">
            ${visibleCuisines.map((c) => `<button class="chip ${cuisine === c.id ? (isDom ? 'coral' : 'brand') + ' active' : ''}" type="button" data-ff-cuisine="${c.id}" data-ff-s="${esc(scope)}">${c.lbl}${c.id === 'all' ? '' : ` (${cCounts.get(c.id)})`}</button>`).join('')}
          </div>
        ` : ''}
        <div class="stay-theme-strip" style="margin-bottom:${areas.length > 1 ? '5px' : '2px'};">
          ${[['all', '전체 가격'], ['1', '💰 가성비'], ['2', '🍽 보통'], ['3', '💎 여유']].map(([k, l]) => `<button class="chip ${price === k ? (isDom ? 'coral' : 'brand') + ' active' : ''}" type="button" data-ff-price="${k}" data-ff-s="${esc(scope)}">${l}</button>`).join('')}
          <span style="width:1px;background:var(--line);margin:3px 2px;flex:none;"></span>
          ${[['rec', '추천순'], ['rating', '평점순'], ['price', '가격 낮은순']].map(([k, l]) => `<button class="chip ${sort === k ? 'active' : ''}" type="button" data-ff-sort="${k}" data-ff-s="${esc(scope)}">${l}</button>`).join('')}
        </div>
        ${areas.length > 1 ? `
          <div class="stay-theme-strip" style="margin-bottom:2px;">
            <button class="chip ${area === 'all' ? (isDom ? 'coral' : 'brand') + ' active' : ''}" type="button" data-ff-area="all" data-ff-s="${esc(scope)}">📍 전체 구역</button>
            ${areas.slice(0, 7).map((a) => `<button class="chip ${area === a ? (isDom ? 'coral' : 'brand') + ' active' : ''}" type="button" data-ff-area="${esc(a)}" data-ff-s="${esc(scope)}">${esc(a)}</button>`).join('')}
          </div>
        ` : ''}
        <div class="food-quick-map">
          <span style="font-size:10px;color:var(--muted);font-weight:700;flex:none;">지도 바로검색:</span>
          ${kws.slice(0, 6).map((kw) => `<a href="${isDom ? linkNaverMap(`${cityName} ${kw} 맛집`) : linkGoogleMap(`${cityName} best ${kw}`)}" target="_blank" rel="noopener noreferrer">${esc(kw)} ↗</a>`).join('')}
        </div>
    ` : '';
    return `
      <div class="food-filter-box" data-ff-scope="${esc(scope)}" style="${!isOpen ? 'padding:6px 10px;' : ''}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:11.2px;font-weight:800;color:var(--ink-2);">🍽 추천 맛집 ${items.length}곳${isSmall ? ' · 한눈에 보기' : ''}</span>
          <div style="display:flex;align-items:center;gap:5px;">
            ${hasActive && !isOpen ? `<button class="mini-btn" type="button" data-ff-reset="${esc(scope)}">초기화</button>` : ''}
            <button class="chip ${isOpen ? (isDom ? 'coral' : 'brand') + ' active' : ''}" type="button" data-ff-toggle="${esc(scope)}" style="font-size:10.5px;padding:3px 9px;">⚙️ 필터·검색 ${isOpen ? '▲' : '▾'}</button>
          </div>
        </div>
        ${filterBody}
      </div>
    `;
  }
  function bindFoodFilterEvents(root, scope) {
    if (!root) return;
    const inp = root.querySelector(`[data-ff-input="${scope}"]`);
    if (inp) {
      inp.oninput = () => {
        S.detailFoodQ = inp.value;
        const fn = scope === 'world' ? window.__WORLD_FOOD_RENDER : (scope === 'ovs' ? window.__OVS_FOOD_RENDER : window.__DOM_FOOD_RENDER);
        if (typeof fn === 'function') fn(inp.value);
      };
    }
    const rerender = () => {
      if (scope === 'world' && S.detail) renderWorldDetail(S.detail.id, S.detail.subtab);
      else renderDetail();
    };
    const tog = root.querySelector(`[data-ff-toggle="${scope}"]`);
    if (tog) tog.onclick = () => { S.foodFilterOpen = !S.foodFilterOpen; rerender(); };
    root.querySelectorAll(`[data-ff-cuisine][data-ff-s="${scope}"]`).forEach((b) => {
      b.onclick = () => { S.detailFoodCuisine = b.dataset.ffCuisine; rerender(); };
    });
    root.querySelectorAll(`[data-ff-price][data-ff-s="${scope}"]`).forEach((b) => {
      b.onclick = () => { S.detailFoodPrice = b.dataset.ffPrice; rerender(); };
    });
    root.querySelectorAll(`[data-ff-area][data-ff-s="${scope}"]`).forEach((b) => {
      b.onclick = () => { S.detailFoodArea = b.dataset.ffArea; rerender(); };
    });
    root.querySelectorAll(`[data-ff-sort][data-ff-s="${scope}"]`).forEach((b) => {
      b.onclick = () => { S.detailFoodSort = b.dataset.ffSort; rerender(); };
    });
    const rst = root.querySelector(`[data-ff-reset="${scope}"]`);
    if (rst) {
      rst.onclick = () => {
        S.detailFoodQ = ''; S.detailFoodCuisine = 'all'; S.detailFoodPrice = 'all';
        S.detailFoodArea = 'all'; S.detailFoodSort = 'rec';
        if (scope === 'ovs') S.ovsFoodCat = '전체';
        if (scope === 'dom') S.domFoodTier = 'all';
        rerender();
      };
    }
    if (S.detail?.hiFood) {
      const targetName = S.detail.hiFood;
      const hiEl = Array.from(root.querySelectorAll('[data-food-name]')).find((el) => el.dataset.foodName === targetName);
      if (hiEl) {
        hiEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        S.detail.hiFood = '';
      }
    }
  }

  // ===== Read-Only SerpApi Endpoint Guards (v5.4: no browser-initiated credit calls) =====
  async function fetchLiveEndpoint() { throw new Error('시스템 자동 수집 전용 모드'); }
  async function fetchLiveFlights() { throw new Error('시스템 자동 수집 전용 모드'); }
  async function fetchLiveHotels() { throw new Error('시스템 자동 수집 전용 모드'); }
  async function fetchLiveAccount(urlOverride) {
    const base = normProxyUrl(urlOverride) || getLiveProxyUrl();
    if (!base) throw new Error('프록시 미연결');
    const health = await liveFetchJson(`${base}/health`, 8000);
    saveWorkerHealthCache(base, health);
    if (!health.hasKey) return { health, account: null };
    const account = await liveFetchJson(`${base}/account`, 10000);
    saveLiveAcctCache(base, account, health.endpoints);
    return { health, account };
  }

  // ===== v5.5 Direct Booking, Honest Date-Matched Pricing, Free Verifier & Split-Stay =====
  function diffNights(d1, d2) {
    if (!d1 || !d2) return 1;
    const ms = Date.parse(`${d2}T00:00:00Z`) - Date.parse(`${d1}T00:00:00Z`);
    return Number.isFinite(ms) && ms > 0 ? Math.max(1, Math.round(ms / 86400000)) : 1;
  }
  function fmtWinMd(d1, d2) {
    const a = fmtShortMd(d1);
    const b = fmtShortMd(d2);
    return (a && b) ? `${a}~${b}` : '';
  }
  function extractYeogiId(st) {
    if (!st) return '';
    if (typeof st === 'number' || typeof st === 'string') {
      const s = String(st).trim();
      if (/^\d{1,8}$/.test(s)) return s;
      const m = s.match(/\/domestic-accommodations\/(\d{1,8})/);
      return m ? m[1] : '';
    }
    const rawId = st.yeogi_id ?? st.yeogiId;
    if (rawId != null && /^\d{1,8}$/.test(String(rawId).trim())) return String(rawId).trim();
    const m = String(st.url || '').match(/\/domestic-accommodations\/(\d{1,8})/);
    return m ? m[1] : '';
  }
  function getYeogiBookingInfo(st, d1, d2, pax = S.pax) {
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    const id = extractYeogiId(st);
    if (id) {
      return {
        id,
        direct: true,
        url: `https://www.yeogi.com/domestic-accommodations/${id}?checkIn=${d1}&checkOut=${d2}&personal=${p}`,
      };
    }
    const q = encodeURIComponent(String(st?.name || '').trim());
    return {
      id: '',
      direct: false,
      url: `https://www.yeogi.com/domestic-accommodations?keyword=${q}&checkIn=${d1}&checkOut=${d2}&personal=${p}`,
    };
  }
  function getStayHotelKey(st) {
    const k = String(st?.hotel_key || st?.hotelKey || st?.key || '').trim();
    return /^g\d+-d\d+$/.test(k) ? k : '';
  }
  function getYeogiRecord(stOrId) {
    const id = typeof stOrId === 'string' ? stOrId : extractYeogiId(stOrId);
    return (id && YEOGI_LIVE.by_id && YEOGI_LIVE.by_id[id]) ? YEOGI_LIVE.by_id[id] : null;
  }
  function getYeogiSample(stOrId, d1, d2, pax = 2) {
    const id = typeof stOrId === 'string' ? stOrId : extractYeogiId(stOrId);
    const rec = getYeogiRecord(id);
    const collectedDate = String(YEOGI_LIVE.meta?.collected_at || '').slice(0, 10);
    const collectedMd = fmtShortMd(collectedDate) || '최근';
    if (!rec || !rec.samples) {
      return { id, rec: null, exact: null, fallbackWin: '', fallback: null, collectedDate, collectedMd, paxMismatch: false };
    }
    const win = `${d1}~${d2}`;
    const rawExact = rec.samples[win] || null;
    const paxNum = Math.max(1, Number(pax) || 2);
    const paxMismatch = Boolean(rawExact && paxNum > 2);
    const exact = paxMismatch ? null : rawExact;
    let fallbackWin = '';
    let fallback = null;
    if (!exact) {
      const order = [
        paxMismatch ? win : '',
        YEOGI_LIVE.meta?.default_win || '',
        YEOGI_LIVE.meta?.weekend_win || '',
        ...Object.keys(rec.samples),
      ].filter(Boolean);
      for (const w of order) {
        const s = rec.samples[w];
        if (s && s.av && Number(s.p) > 0) { fallbackWin = w; fallback = s; break; }
      }
    }
    return { id, rec, exact, fallbackWin, fallback, collectedDate, collectedMd, paxMismatch };
  }
  function getOtaBookUrl(otaName, st, cityName, d1, d2, pax, isDom) {
    const low = String(otaName || '').toLowerCase();
    const nm = String(st?.name || '').trim();
    const q = isDom ? nm : `${nm} ${cityName || ''}`.trim();
    if (low.includes('여기어때') || low.includes('yeogi')) return getYeogiBookingInfo(st, d1, d2, pax).url;
    if (low.includes('booking')) return linkBooking(q, d1, d2, pax);
    if (low.includes('trip')) return linkTripCom(`${nm} ${cityName || ''}`.trim(), d1, d2, pax);
    if (low.includes('airbnb')) return linkAirbnb(q, d1, d2, pax);
    return safeHttpUrl(st?.ta_url || st?.taUrl) || linkGoogleHotels(`${nm} ${cityName || ''}`.trim(), d1, d2, pax);
  }
  function gradeBadgeHtml(grade) {
    const g = String(grade || '').trim();
    if (!g) return '';
    if (g === '모텔') return `<span class="badge v-grade-motel">모텔</span>`;
    if (/5성|특1/.test(g)) return `<span class="badge gold">${esc(g)}</span>`;
    return `<span class="badge">${esc(g)}</span>`;
  }
  function fmtYeogiRoomLine(s) {
    if (!s || !s.av) return '';
    const rm = String(s.rm || s.room || '').trim();
    const rem = String(s.rem || s.remain || '').trim();
    const cn = String(s.cn || s.cancel || '').trim();
    if (!rm && !rem && !cn) return '';
    const parts = [];
    if (rm) parts.push(`🛏 ${esc(rm.length > 34 ? `${rm.slice(0, 34)}…` : rm)}`);
    if (rem) parts.push(`<span class="v-rem">${esc(rem)}</span>`);
    else if (cn) parts.push(esc(cn.length > 24 ? `${cn.slice(0, 24)}…` : cn));
    return `<div class="v-room-line">${parts.join(' · ')}</div>`;
  }
  function renderStayPriceInfo({ d1, d2, nights, exactYeogi, exactYeogiMd, exactSerp, exactXot, samplePn, sampleLbl, sampleTaxIncl }) {
    const n = Math.max(1, Number(nights) || diffNights(d1, d2));
    if (exactYeogi && exactYeogi.av && Number(exactYeogi.p) > 0) {
      const p = Number(exactYeogi.p);
      const sp = Number(exactYeogi.sp) || p;
      const tot = Number(exactYeogi.tot) || p * n;
      const strike = sp > p ? `<span class="v-strike">쿠폰전 ${fmtKrw(sp)}</span>` : '';
      return {
        cls: 'lp-last-px is-live',
        html: `<strong><span class="lp-live-tag">✓ 예약가능</span>${fmtKrw(p)}</strong><span>1박 · 세금포함${n > 1 ? ` · 총 ${fmtKrw(tot)}` : ''} · ${esc(exactYeogiMd || '오늘')}</span>${strike}`,
        dispPn: p,
        exactFlag: true,
        soldOut: false,
        otaLbl: `여기어때 확인 ${exactYeogiMd || '오늘'}`,
      };
    }
    if (exactSerp && Number(exactSerp.pn) > 0) {
      const p = Number(exactSerp.pn);
      return {
        cls: 'lp-last-px is-live',
        html: `<strong><span class="lp-live-tag">✓ 예약가능</span>${fmtKrw(p)}</strong><span>1박 · ${exactSerp.taxIncl ? '세금포함' : '세전'} · ${esc(exactSerp.at || '최근')}</span>`,
        dispPn: p,
        exactFlag: true,
        soldOut: false,
        otaLbl: `${exactSerp.ota || 'Google 호텔'} 확인 ${exactSerp.at || ''}`.trim(),
      };
    }
    if (exactXot && Number(exactXot.pn) > 0) {
      const p = Number(exactXot.pn);
      const tot = p * n;
      return {
        cls: 'lp-last-px is-live',
        html: `<strong><span class="lp-live-tag">✓ 예약가능</span>약 ${fmtKrw(p)}</strong><span>1박 · 세전${n > 1 ? ` · 총 약 ${fmtKrw(tot)}` : ''} · ${esc(exactXot.ota || '타 OTA')}</span>`,
        dispPn: p,
        exactFlag: true,
        soldOut: false,
        otaLbl: `${exactXot.ota || '타 OTA'} 확인 ${exactXot.at || ''}`.trim(),
      };
    }
    if (exactYeogi && exactYeogi.av === false) {
      return {
        cls: 'lp-last-px v-px-sold',
        html: `<strong>⛔ 매진</strong><span>${esc(fmtWinMd(d1, d2))} 객실 없음 · ${esc(exactYeogiMd || '오늘')}</span>`,
        dispPn: 0,
        exactFlag: true,
        soldOut: true,
        otaLbl: '여기어때 매진',
      };
    }
    const spn = Number(samplePn) || 0;
    if (spn > 0) {
      return {
        cls: 'lp-last-px v-px-unverified',
        html: `<strong>참고 약 ${fmtKrw(spn)}</strong><span>${esc(sampleLbl || '다른 날짜')} 기준${sampleTaxIncl ? '' : ' · 세전'}</span>`,
        dispPn: spn,
        exactFlag: false,
        soldOut: false,
        otaLbl: sampleLbl ? `참고 ${sampleLbl}` : '참고',
      };
    }
    return {
      cls: 'lp-last-px v-px-unverified',
      html: `<strong>예약처 확인 ↗</strong><span>${esc(fmtWinMd(d1, d2)) || '선택일'} 기준</span>`,
      dispPn: 0,
      exactFlag: false,
      soldOut: false,
      otaLbl: '예약처 확인',
    };
  }
  function buildDomPriceContext(st, d1, d2, pax, { xIn, xOut, xotMd, xSampleMd, seedCi, seedMd, rate, lastH }) {
    const ys = getYeogiSample(st, d1, d2, pax);
    const exactYeogi = ys.exact;
    const exactSerp = (lastH && lastH.d1 === d1 && lastH.d2 === d2 && lastH.pn > 0) ? lastH : null;
    const xPn = rate ? rate.krw : (st._isExtra || st.source === 'xotelo' ? (Number(st.price) || 0) : 0);
    const exactXot = (xIn && xOut && xIn === d1 && xOut === d2 && xPn > 0)
      ? { pn: xPn, at: xotMd, ota: rate?.ota || st.ota || '타 OTA' }
      : null;
    let samplePn = 0;
    let sampleLbl = '';
    let sampleTaxIncl = false;
    if (ys.fallback && Number(ys.fallback.p) > 0) {
      const [fw1, fw2] = ys.fallbackWin.split('~');
      samplePn = Number(ys.fallback.p);
      sampleLbl = `${ys.paxMismatch ? '2인 · ' : ''}${fmtWinMd(fw1, fw2) || ys.collectedMd}`;
      sampleTaxIncl = true;
    } else if (lastH && lastH.pn > 0) {
      samplePn = lastH.pn;
      sampleLbl = (lastH.d1 && lastH.d2) ? fmtWinMd(lastH.d1, lastH.d2) : `확인 ${lastH.at}`;
      sampleTaxIncl = !!lastH.taxIncl;
    } else if (xPn > 0) {
      samplePn = xPn;
      sampleLbl = xSampleMd || `확인 ${xotMd}`;
      sampleTaxIncl = false;
    } else if (Number(st.price) > 0) {
      samplePn = Number(st.price);
      sampleLbl = seedCi ? `${fmtShortMd(seedCi)} 평일` : `확인 ${seedMd}`;
      sampleTaxIncl = true;
    }
    const px = renderStayPriceInfo({
      d1, d2, nights: diffNights(d1, d2),
      exactYeogi, exactYeogiMd: ys.collectedMd,
      exactSerp, exactXot,
      samplePn, sampleLbl, sampleTaxIncl,
    });
    return { ys, px };
  }
  function buildOvsPriceContext(h, d1, d2, { sampleIn, sampleOut, sampleMd, xotMd, perNight, lastH }) {
    const exactSerp = (lastH && lastH.d1 === d1 && lastH.d2 === d2 && lastH.pn > 0) ? lastH : null;
    const exactXot = (sampleIn && sampleOut && sampleIn === d1 && sampleOut === d2 && perNight > 0)
      ? { pn: perNight, at: xotMd, ota: h.otas?.[0]?.ota || '타 OTA' }
      : null;
    let samplePn = 0;
    let sampleLbl = '';
    let sampleTaxIncl = false;
    if (lastH && lastH.pn > 0) {
      samplePn = lastH.pn;
      sampleLbl = (lastH.d1 && lastH.d2) ? fmtWinMd(lastH.d1, lastH.d2) : `확인 ${lastH.at}`;
      sampleTaxIncl = !!lastH.taxIncl;
    } else if (perNight > 0) {
      samplePn = perNight;
      sampleLbl = sampleMd || `확인 ${xotMd}`;
      sampleTaxIncl = false;
    }
    return renderStayPriceInfo({
      d1, d2, nights: diffNights(d1, d2),
      exactYeogi: null, exactYeogiMd: '',
      exactSerp, exactXot,
      samplePn, sampleLbl, sampleTaxIncl,
    });
  }
  function readVerifyStayStore() {
    try {
      const raw = localStorage.getItem(VERIFY_STAY_LS) || '';
      if (raw === _verifyStayStoreRaw && _verifyStayStoreObj) return _verifyStayStoreObj;
      _verifyStayStoreRaw = raw;
      const o = raw ? JSON.parse(raw) : {};
      _verifyStayStoreObj = (o && typeof o === 'object') ? o : {};
      return _verifyStayStoreObj;
    } catch (_) { _verifyStayStoreRaw = ''; _verifyStayStoreObj = {}; return _verifyStayStoreObj; }
  }
  function getVerifyStayCached(key) {
    const now = Date.now();
    const m = verifyStayMem.get(key);
    if (m && now - m.ts < VERIFY_STAY_TTL_MS) return m.data;
    const st = readVerifyStayStore();
    const e = st[key];
    if (e && now - e.ts < VERIFY_STAY_TTL_MS) {
      verifyStayMem.set(key, e);
      return e.data;
    }
    return null;
  }
  function flushVerifyStayStore() {
    if (_verifyFlushTimer) { clearTimeout(_verifyFlushTimer); _verifyFlushTimer = null; }
    if (!_verifyDirty) return;
    _verifyDirty = false;
    try {
      const st = _verifyStayStoreObj || {};
      const ks = Object.keys(st);
      if (ks.length > VERIFY_STAY_MAX) {
        ks.sort((a, b) => (st[a]?.ts || 0) - (st[b]?.ts || 0));
        for (const k of ks.slice(0, ks.length - VERIFY_STAY_MAX)) delete st[k];
      }
      const raw = JSON.stringify(st);
      localStorage.setItem(VERIFY_STAY_LS, raw);
      _verifyStayStoreRaw = raw;
    } catch (_) {}
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushVerifyStayStore);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushVerifyStayStore(); });
  }
  function setVerifyStayCached(key, data) {
    const entry = { ts: Date.now(), data };
    verifyStayMem.set(key, entry);
    if (!_verifyDirty) _verifyStayStoreObj = { ...readVerifyStayStore() };
    _verifyStayStoreObj[key] = entry;
    _verifyDirty = true;
    if (!_verifyFlushTimer) _verifyFlushTimer = setTimeout(flushVerifyStayStore, 250);
  }
  async function fetchFreeYeogi(id, d1, d2, pax) {
    const base = getLiveProxyUrl();
    if (!base || !/^\d{1,8}$/.test(String(id || ''))) return null;
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    try {
      return await liveFetchJson(`${base}/yeogi?id=${encodeURIComponent(id)}&d1=${d1}&d2=${d2}&pax=${p}`, 12000);
    } catch (_) {
      return { ok: true, blocked: true, available: null, httpStatus: 0 };
    }
  }
  async function fetchFreeXotelo(key, d1, d2, timeoutMs = 12000) {
    const base = getLiveProxyUrl();
    if (!base || !/^g\d+-d\d+$/.test(String(key || ''))) return null;
    try {
      return await liveFetchJson(`${base}/xotelo?key=${encodeURIComponent(key)}&d1=${d1}&d2=${d2}`, timeoutMs);
    } catch (_) {
      return { ok: true, blocked: true, available: null, httpStatus: 0, rates: [] };
    }
  }
  function getXoteloBundledSample(hkey, d1, d2) {
    if (!hkey || !d1 || !d2) return null;
    if (!_xotBundleCache) {
      const domMap = new Map();
      const domMeta = DOM_LIVE.meta || {};
      const domWin = (domMeta.chk_in && domMeta.chk_out) ? `${domMeta.chk_in}~${domMeta.chk_out}` : '';
      const domDate = String(domMeta.collected_at || '').slice(0, 10);
      for (const [k, rec] of Object.entries(DOM_LIVE.by_key || {})) {
        if (rec && (Array.isArray(rec.otas) || rec.min_usd > 0)) domMap.set(k, rec);
      }
      for (const lst of Object.values(DOM_LIVE.themed_extra || {})) {
        for (const h of (Array.isArray(lst) ? lst : [])) {
          if (h && h.key && h.min_usd > 0 && !domMap.has(h.key)) {
            domMap.set(h.key, { min_usd: h.min_usd, best_ota: h.ota || 'OTA', otas: [{ ota: h.ota || 'OTA', usd: h.min_usd }] });
          }
        }
      }
      const ovsMap = new Map();
      const ovsMeta = OVS_HOTELS_META || {};
      const ovsWin = (ovsMeta.chk_in && ovsMeta.chk_out) ? `${ovsMeta.chk_in}~${ovsMeta.chk_out}` : '';
      const ovsDate = String(ovsMeta.collected_at || '').slice(0, 10);
      for (const lst of Object.values(OVS_HOTELS || {})) {
        for (const h of (Array.isArray(lst) ? lst : [])) {
          if (h && h.key && (Array.isArray(h.otas) || h.min_usd > 0) && !ovsMap.has(h.key)) {
            ovsMap.set(h.key, h);
          }
        }
      }
      _xotBundleCache = { domMap, domWin, domDate, ovsMap, ovsWin, ovsDate };
    }
    const today = getTodayKstStr();
    const yest = addDays(today, -1);
    const win = `${d1}~${d2}`;
    let rec = null;
    if (_xotBundleCache.domWin === win && (_xotBundleCache.domDate === today || _xotBundleCache.domDate === yest)) rec = _xotBundleCache.domMap.get(hkey) || null;
    if (!rec && _xotBundleCache.ovsWin === win && (_xotBundleCache.ovsDate === today || _xotBundleCache.ovsDate === yest)) rec = _xotBundleCache.ovsMap.get(hkey) || null;
    if (!rec && OVS_HOTELS_SAMPLES && OVS_HOTELS_SAMPLES[win] && Object.prototype.hasOwnProperty.call(OVS_HOTELS_SAMPLES[win], hkey)) {
      const sv = OVS_HOTELS_SAMPLES[win][hkey];
      if (sv === 0) return { ok: true, fromBundle: true, key: hkey, d1, d2, available: false, rates: [] };
      if (Array.isArray(sv) && Number(sv[0]) > 0) {
        return { ok: true, fromBundle: true, key: hkey, d1, d2, available: true, rates: [{ ota: String(sv[1] || 'OTA'), code: '', usd: Number(sv[0]), taxUsd: 0 }] };
      }
    }
    if (!rec) return null;
    const rawOtas = Array.isArray(rec.otas) && rec.otas.length ? rec.otas : (rec.min_usd > 0 ? [{ ota: rec.best_ota || 'OTA', usd: rec.min_usd }] : []);
    const rates = rawOtas.filter((r) => r && r.ota && Number(r.usd) > 0).map((r) => ({ ota: r.ota, code: r.code || '', usd: Number(r.usd), taxUsd: Number(r.taxUsd) || 0 }));
    if (!rates.length) return null;
    return { ok: true, fromBundle: true, key: hkey, d1, d2, available: true, rates };
  }
  function composeVerifyResult(yRes, xRes, { d1, d2, nights, pax, usdKrw, partial = false }) {
    const otas = [];
    if (yRes && !yRes.blocked && yRes.available === true && yRes.cheapest?.eff > 0) {
      otas.push({
        ota: '여기어때',
        krw: Number(yRes.cheapest.eff),
        saleKrw: Number(yRes.cheapest.sale) || Number(yRes.cheapest.eff),
        totKrw: Number(yRes.cheapest.tot) || Number(yRes.cheapest.eff) * nights,
        taxIncl: true,
        direct: true,
        url: safeHttpUrl(yRes.url),
        room: yRes.cheapest.room || '',
        remain: yRes.cheapest.remain || '',
        cancel: yRes.cheapest.cancel || '',
      });
    }
    if (xRes && !xRes.blocked && Array.isArray(xRes.rates)) {
      for (const r of xRes.rates) {
        const usd = Number(r.usd) || 0;
        const krw = usd > 0 ? Math.round((usd * usdKrw) / 100) * 100 : 0;
        if (r.ota && krw > 0) {
          otas.push({
            ota: String(r.ota),
            code: String(r.code || ''),
            krw,
            usd,
            taxUsd: Number(r.taxUsd) || 0,
            totKrw: krw * nights,
            taxIncl: false,
            direct: false,
            url: '',
          });
        }
      }
    }
    otas.sort((a, b) => a.krw - b.krw);
    const states = [];
    if (yRes && !yRes.blocked && typeof yRes.available === 'boolean') states.push(yRes.available);
    if (xRes && !xRes.blocked && typeof xRes.available === 'boolean') states.push(xRes.available);
    let available = null;
    if (states.some((v) => v === true)) available = true;
    else if (states.length > 0 && states.every((v) => v === false)) available = false;
    const blocked = Boolean(available === null && ((yRes && yRes.blocked) || (xRes && xRes.blocked)));
    return {
      ok: true,
      at: new Date().toISOString(),
      d1, d2, nights, pax,
      available,
      blocked,
      partial,
      httpStatus: (yRes?.blocked ? yRes.httpStatus : (xRes?.blocked ? xRes.httpStatus : 200)),
      yeogi: yRes,
      xotelo: xRes,
      otas,
      best: otas[0] || null,
    };
  }
  async function verifyOneStaySpan({ yeogiId = '', hotelKey = '', d1, d2, pax = 2, freeEps = [], allowBundled = true, fastYeogiFirst = false, onPartial = null, xotTimeoutMs = 12000 }) {
    const base = getLiveProxyUrl();
    const yid = /^\d{1,8}$/.test(String(yeogiId || '')) ? String(yeogiId) : '';
    const hkey = /^g\d+-d\d+$/.test(String(hotelKey || '')) ? String(hotelKey) : '';
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    const fullCk = `${base}|${yid}|${hkey}|${d1}|${d2}|${p}`;
    const fyCk = (yid && hkey) ? `${fullCk}|fy` : '';
    const ck = (fastYeogiFirst && fyCk) ? fyCk : fullCk;
    const cachedFull = getVerifyStayCached(fullCk);
    if (cachedFull) return cachedFull;
    const cachedFast = fyCk ? getVerifyStayCached(fyCk) : null;
    if (ck !== fullCk && cachedFast) return cachedFast;
    if (ck === fullCk && cachedFast && cachedFast.available === true && typeof onPartial === 'function') {
      try { onPartial({ ...cachedFast, partial: true }); } catch (_) {}
    }
    if (verifyStayInflight.has(fullCk)) return verifyStayInflight.get(fullCk);
    if (verifyStayInflight.has(ck)) return verifyStayInflight.get(ck);

    const run = (async () => {
      const nights = diffNights(d1, d2);
      const usdKrw = FX.rates.KRW || (DOM_LIVE.meta?.fx?.usd_krw) || 1353.95;
      const isCustomProxy = Boolean(base && base !== normProxyUrl(DEFAULT_LIVE_PROXY));
      const canY = Boolean(yid && freeEps.includes('yeogi'));
      const canX = Boolean(hkey && freeEps.includes('xotelo'));

      let yRes = (cachedFast && cachedFast.yeogi && !cachedFast.yeogi.blocked) ? cachedFast.yeogi : null;
      if (!yRes && allowBundled && yid && !isCustomProxy) {
        const ys = getYeogiSample(yid, d1, d2, p);
        if (ys.exact && ys.collectedDate === getTodayKstStr()) {
          yRes = {
            ok: true,
            fromBundle: true,
            id: yid,
            url: `https://www.yeogi.com/domestic-accommodations/${yid}?checkIn=${d1}&checkOut=${d2}&personal=${p}`,
            grade: ys.rec?.grade || '',
            available: Boolean(ys.exact.av),
            cheapest: ys.exact.av ? {
              eff: Number(ys.exact.p) || 0,
              sale: Number(ys.exact.sp) || Number(ys.exact.p) || 0,
              tot: Number(ys.exact.tot) || (Number(ys.exact.p) || 0) * nights,
              room: ys.exact.rm || '',
              remain: ys.exact.rem || '',
              cancel: ys.exact.cn || '',
            } : null,
          };
        }
      }
      let xRes = null;
      if (allowBundled && hkey && !isCustomProxy) {
        xRes = getXoteloBundledSample(hkey, d1, d2);
      }

      const emitYeogiPartial = (yr) => {
        if (!yr || yr.blocked || !canX || xRes || fastYeogiFirst) return;
        if (yr.available === true && yr.cheapest?.eff > 0) {
          const pOut = composeVerifyResult(yr, null, { d1, d2, nights, pax: p, usdKrw, partial: true });
          if (fyCk) setVerifyStayCached(fyCk, { ...pOut, partial: false });
          if (typeof onPartial === 'function') { try { onPartial(pOut); } catch (_) {} }
        } else if (yr.available === false && typeof onPartial === 'function') {
          try { onPartial({ ok: true, available: null, checkingOtherOta: true, partial: true }); } catch (_) {}
        }
      };

      if (fastYeogiFirst && canY) {
        if (!yRes) yRes = await fetchFreeYeogi(yid, d1, d2, p);
        if (canX && !xRes && !(yRes && !yRes.blocked && yRes.available === true)) {
          xRes = await fetchFreeXotelo(hkey, d1, d2, xotTimeoutMs);
        }
      } else {
        if (yRes && !cachedFast && canX && !xRes) emitYeogiPartial(yRes);
        let xDone = Boolean(xRes);
        const yProm = (!yRes && canY)
          ? fetchFreeYeogi(yid, d1, d2, p).then((yr) => { if (!xDone) emitYeogiPartial(yr); return yr; })
          : Promise.resolve(null);
        const xProm = (!xRes && canX)
          ? fetchFreeXotelo(hkey, d1, d2, xotTimeoutMs).then((xr) => { xDone = true; return xr; })
          : Promise.resolve(null);
        const [liveY, liveX] = await Promise.all([yProm, xProm]);
        if (liveY) yRes = liveY;
        if (liveX) xRes = liveX;
      }

      const out = composeVerifyResult(yRes, xRes, { d1, d2, nights, pax: p, usdKrw, partial: false });
      const hasState = (yRes && !yRes.blocked && typeof yRes.available === 'boolean') || (xRes && !xRes.blocked && typeof xRes.available === 'boolean');
      if (!out.blocked || hasState) setVerifyStayCached(ck, out);
      return out;
    })().finally(() => { verifyStayInflight.delete(ck); });

    verifyStayInflight.set(ck, run);
    return run;
  }
  async function runPool(items, limit, fn) {
    const res = new Array(items.length);
    let idx = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (idx < items.length) {
        const cur = idx++;
        res[cur] = await fn(items[cur], cur);
      }
    });
    await Promise.all(workers);
    return res;
  }
  function computeSplitBlocks(flags, d1) {
    const avail = [];
    const gaps = [];
    let i = 0;
    while (i < flags.length) {
      const isOk = flags[i] === true;
      let j = i + 1;
      while (j < flags.length && (flags[j] === true) === isOk) j++;
      const block = { start: addDays(d1, i), end: addDays(d1, j), nights: j - i, startIdx: i };
      if (isOk) avail.push(block);
      else gaps.push(block);
      i = j;
    }
    return { avail, gaps };
  }
  function buildCityStaySiblings(isDom, id) {
    if (!isDom) {
      return ((OVS_HOTELS && OVS_HOTELS[id]) || []).map((h) => ({
        name: h.name, yeogiId: '', hotelKey: getStayHotelKey(h), taUrl: safeHttpUrl(h.ta_url), tier: h.tier || 'value', grade: '',
      }));
    }
    const curSt = getDomesticStayCurated(id);
    const stays = getDomesticStays(id);
    const extSt = getDomesticThemedExtras(id);
    const mk = (x, tier) => {
      const yid = extractYeogiId(x);
      return {
        name: x.name, yeogiId: yid, hotelKey: getStayHotelKey(x),
        taUrl: safeHttpUrl(x.ta_url), tier, grade: getYeogiRecord(yid)?.grade || '',
      };
    };
    return [
      ...(curSt.luxury || []).map((x) => mk(x, 'luxury')),
      ...(curSt.unique || []).map((x) => mk(x, 'unique')),
      ...stays.map((x) => mk(x, 'value')),
      ...extSt.all.map((x) => mk(x, x.tier || 'value')),
    ];
  }
  function pickSplitCandidates(item, siblings, freeEps, limit = 6) {
    const itemGrade = item.grade || getYeogiRecord(item.yeogiId)?.grade || '';
    const preferNonMotel = item.isDom && (item.tier === 'luxury' || item.tier === 'unique' || (itemGrade && itemGrade !== '모텔'));
    const seen = new Set();
    return (Array.isArray(siblings) ? siblings : [])
      .filter((sb) => {
        if (!sb || !sb.name) return false;
        if (item.yeogiId && sb.yeogiId && String(item.yeogiId) === String(sb.yeogiId)) return false;
        if (item.hotelKey && sb.hotelKey && item.hotelKey === sb.hotelKey) return false;
        if (isSameHotelName(item.name, sb.name)) return false;
        const can = Boolean((sb.yeogiId && freeEps.includes('yeogi')) || (sb.hotelKey && freeEps.includes('xotelo')));
        if (!can) return false;
        const dk = sb.yeogiId || sb.hotelKey || normHotelName(sb.name).strict;
        if (seen.has(dk)) return false;
        seen.add(dk);
        return true;
      })
      .sort((a, b) => {
        const am = (a.grade || getYeogiRecord(a.yeogiId)?.grade || '') === '모텔' ? 1 : 0;
        const bm = (b.grade || getYeogiRecord(b.yeogiId)?.grade || '') === '모텔' ? 1 : 0;
        if (preferNonMotel && am !== bm) return am - bm;
        const at = a.tier === item.tier ? 1 : 0;
        const bt = b.tier === item.tier ? 1 : 0;
        if (bt !== at) return bt - at;
        // Prefer direct Yeogi ID for fast verification & instant booking link
        const ay = a.yeogiId ? 1 : 0;
        const by = b.yeogiId ? 1 : 0;
        return by - ay;
      })
      .slice(0, limit);
  }
  async function findGapAlternatives(item, candPool, start, end, nights, pax, freeEps, isAlive, limit = 3) {
    const checked = await runPool(candPool, 5, async (sb) => {
      if (!isAlive()) return null;
      const r = await verifyOneStaySpan({
        yeogiId: sb.yeogiId, hotelKey: sb.hotelKey, d1: start, d2: end, pax, freeEps,
        allowBundled: true, fastYeogiFirst: true,
      });
      if (!r || r.available !== true) return null;
      const yOta = r.otas.find((o) => o.ota === '여기어때' && o.taxIncl) || null;
      const best = yOta || r.best;
      const directUrl = (item.isDom && sb.yeogiId && yOta)
        ? (yOta.url || getYeogiBookingInfo(sb, start, end, pax).url)
        : '';
      const otaUrl = (r.best && r.best !== yOta)
        ? (r.best.url || getOtaBookUrl(r.best.ota, sb, item.cityName, start, end, pax, item.isDom))
        : (safeHttpUrl(sb.taUrl) || '');
      const url = directUrl || otaUrl || (item.isDom ? getYeogiBookingInfo(sb, start, end, pax).url : linkBooking(`${sb.name} ${item.cityName}`, start, end, pax));
      return {
        name: sb.name,
        yeogiId: sb.yeogiId || '',
        grade: sb.grade || r.yeogi?.grade || getYeogiRecord(sb.yeogiId)?.grade || '',
        tier: sb.tier || 'value',
        best,
        krw: best?.krw || 0,
        totKrw: best?.totKrw || (best?.krw || 0) * nights,
        ota: best?.ota || (item.isDom ? '여기어때' : 'Booking'),
        taxIncl: Boolean(best?.taxIncl),
        cheaperOta: (r.best && yOta && r.best.ota !== '여기어때' && r.best.krw < yOta.krw) ? { ota: r.best.ota, krw: r.best.krw, url: otaUrl } : null,
        url,
        direct: Boolean(directUrl),
      };
    });
    const itemGrade = item.grade || getYeogiRecord(item.yeogiId)?.grade || '';
    const preferNonMotel = item.isDom && (item.tier === 'luxury' || item.tier === 'unique' || (itemGrade && itemGrade !== '모텔'));
    return checked.filter(Boolean).sort((a, b) => {
      if (preferNonMotel) {
        const am = a.grade === '모텔' ? 1 : 0;
        const bm = b.grade === '모텔' ? 1 : 0;
        if (am !== bm) return am - bm;
      }
      return (a.krw || 9e9) - (b.krw || 9e9);
    }).slice(0, limit);
  }
  async function resolveSplitStay(item, d1, d2, pax, siblings, freeEps, isAlive, onProgress) {
    const nights = diffNights(d1, d2);
    if (nights < 2 || nights > 10) return null;
    const canY = Boolean(item.yeogiId && freeEps.includes('yeogi'));
    const canX = Boolean(item.hotelKey && freeEps.includes('xotelo'));
    if (!canY && !canX) return null;

    const nightIndices = Array.from({ length: nights }, (_, i) => i);
    const nightRes = await runPool(nightIndices, 5, async (i) => {
      if (!isAlive()) return null;
      return verifyOneStaySpan({
        yeogiId: item.yeogiId,
        hotelKey: item.hotelKey,
        d1: addDays(d1, i),
        d2: addDays(d1, i + 1),
        pax,
        freeEps,
        allowBundled: true,
        fastYeogiFirst: true,
      });
    });
    if (!isAlive()) return null;
    if (nightRes.every((r) => !r || r.available === null)) return null;

    const candPool = pickSplitCandidates(item, siblings, freeEps, 6);
    const flags = nightRes.map((r) => r?.available === true);
    const { avail, gaps } = computeSplitBlocks(flags, d1);

    if (avail.length === 0) {
      if (typeof onProgress === 'function') {
        onProgress({ kind: 'full_out', nights, d1, d2, avail: [], gaps, alts: null });
      }
      const alts = candPool.length ? await findGapAlternatives(item, candPool, d1, d2, nights, pax, freeEps, isAlive, 3) : [];
      if (!isAlive()) return null;
      return { kind: 'full_out', nights, d1, d2, avail: [], gaps, alts };
    }

    const attachBlockPrice = (blk, br) => {
      const yOta = br?.otas?.find((o) => o.ota === '여기어때' && o.taxIncl) || null;
      const sumNightTot = nightRes.slice(blk.startIdx, blk.startIdx + blk.nights).reduce((acc, r) => acc + (r?.best?.krw || 0), 0);
      const best = yOta || (br && br.available && br.best) || (nightRes[blk.startIdx]?.best || null);
      const directUrl = (item.isDom && item.yeogiId && yOta)
        ? (yOta.url || getYeogiBookingInfo(item, blk.start, blk.end, pax).url)
        : '';
      const otaUrl = (br?.best && br.best !== yOta)
        ? (br.best.url || getOtaBookUrl(br.best.ota, item, item.cityName, blk.start, blk.end, pax, item.isDom))
        : (safeHttpUrl(item.taUrl) || '');
      blk.best = best;
      blk.totKrw = best?.totKrw || (best?.krw ? best.krw * blk.nights : sumNightTot);
      blk.url = directUrl || otaUrl || (item.isDom ? getYeogiBookingInfo(item, blk.start, blk.end, pax).url : linkBooking(`${item.name} ${item.cityName}`, blk.start, blk.end, pax));
      blk.direct = Boolean(directUrl);
      blk.cheaperOta = (br?.best && yOta && br.best.ota !== '여기어때' && br.best.krw < yOta.krw) ? { ota: br.best.ota, krw: br.best.krw, url: otaUrl } : null;
    };

    if (gaps.length === 0) {
      const perNights = nightIndices.map((i) => {
        const blk = { start: addDays(d1, i), end: addDays(d1, i + 1), nights: 1, startIdx: i };
        attachBlockPrice(blk, nightRes[i]);
        return blk;
      });
      return { kind: 'all_in', nights, d1, d2, avail, gaps: [], perNights };
    }

    // Immediate progressive preview using night-by-night prices before gap alt lookups complete
    for (const blk of avail) attachBlockPrice(blk, nightRes[blk.startIdx]);
    const availTotal = avail.reduce((s, b) => s + b.nights, 0);
    const gapTotal = gaps.reduce((s, g) => s + g.nights, 0);
    if (typeof onProgress === 'function') {
      onProgress({ kind: 'partial', nights, d1, d2, avail, gaps: gaps.map((g) => ({ ...g, alts: null })), availTotal, gapTotal });
    }

    // In parallel: verify multi-night available blocks + find gap alternatives
    await Promise.all([
      ...avail.filter((b) => b.nights > 1).map(async (blk) => {
        if (!isAlive()) return;
        const br = await verifyOneStaySpan({
          yeogiId: item.yeogiId, hotelKey: item.hotelKey, d1: blk.start, d2: blk.end, pax, freeEps,
          allowBundled: true, fastYeogiFirst: true,
        });
        if (isAlive()) attachBlockPrice(blk, br);
      }),
      ...gaps.map(async (gap) => {
        if (!isAlive()) return;
        gap.alts = candPool.length ? await findGapAlternatives(item, candPool, gap.start, gap.end, gap.nights, pax, freeEps, isAlive, 3) : [];
      }),
    ]);
    if (!isAlive()) return null;
    return { kind: 'partial', nights, d1, d2, avail, gaps, availTotal, gapTotal };
  }
  function renderSplitStayBoxHtml(item, split, pax) {
    if (!split) return '';
    if (split.kind === 'full_out') {
      if (split.alts === null) {
        return `<div class="split-stay-box is-hint">⛔ ${split.nights}박 기간 내 박수별로도 모두 매진 — 같은 기간(${esc(fmtWinMd(split.d1, split.d2))}) 예약 가능한 다른 숙소를 찾는 중…</div>`;
      }
      if (!split.alts.length) {
        const fbU = item.isDom
          ? `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(item.cityName)}&checkIn=${split.d1}&checkOut=${split.d2}&personal=${pax}`
          : linkBooking(item.cityName, split.d1, split.d2, pax);
        return `<div class="split-stay-box is-hint">⛔ ${split.nights}박 기간 내 박수별로도 모두 매진이며 인근 등록 숙소 빈 방을 찾지 못했습니다. <a href="${esc(fbU)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);font-weight:700;">전체 검색 ↗</a></div>`;
      }
      const rows = split.alts.map((alt) => {
        const payload = esc(JSON.stringify({ cityName: item.cityName, nights: split.nights, pax, legs: [{ start: split.d1, end: split.d2, nights: split.nights, startIdx: 0, name: alt.name, ota: alt.ota, totKrw: alt.totKrw || 0, url: alt.url }] }));
        const pxTxt = alt.krw ? `1박 ${fmtKrw(alt.krw)}${alt.taxIncl ? '(세금포함)' : '(세전)'}${split.nights > 1 && alt.totKrw ? ` · 총 ${fmtKrw(alt.totKrw)}` : ''}` : '예약처 확인';
        return `
          <div class="split-alt-row">
            <div style="min-width:0;">
              <strong>${esc(alt.name)}</strong> ${gradeBadgeHtml(alt.grade)}
              <div style="font-size:9.8px;color:var(--muted);">${esc(pxTxt)} · ${esc(alt.ota)}</div>
            </div>
            <div class="split-alt-acts">
              <a class="mini-btn" href="${esc(alt.url)}" target="_blank" rel="noopener noreferrer">${alt.direct ? '바로 예약 ↗' : '예약 ↗'}</a>
              <button class="mini-btn" type="button" data-add-split-plan="${payload}" style="background:var(--brand);color:#fff;border-color:var(--brand);">✨ 일정 담기</button>
            </div>
          </div>
        `;
      }).join('');
      return `
        <div class="split-stay-box">
          <div class="split-stay-hd">⛔ ${split.nights}박 모두 매진 (박수별 불가) → 같은 기간 예약 가능 추천</div>
          ${rows}
        </div>
      `;
    }
    if (split.kind === 'all_in') {
      const pns = Array.isArray(split.perNights) ? split.perNights : [];
      const rows = pns.map((b) => {
        const pxTxt = b.best?.krw ? `${fmtKrw(b.best.krw)}${b.best.taxIncl ? '(세금포함)' : '(세전)'}` : '예약처 확인';
        return `
          <div class="split-leg is-avail">
            <div style="min-width:0;">
              <strong style="color:#10b981;">Day ${b.startIdx + 1} · ${esc(fmtWinMd(b.start, b.end))} (1박)</strong>
              <span style="font-size:9.8px;color:var(--muted);margin-left:4px;">${esc(pxTxt)}</span>
            </div>
            <a class="mini-btn" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${b.direct ? '바로 예약 ↗' : '예약 ↗'}</a>
          </div>
        `;
      }).join('');
      return `
        <div class="split-stay-box">
          <div class="split-stay-hd" style="color:#10b981;">ℹ️ ${split.nights}박 연박 객실은 없으나 1박씩 나눠 예약 가능</div>
          ${rows}
        </div>
      `;
    }

    const baseLegs = split.avail.map((b) => ({
      start: b.start, end: b.end, nights: b.nights, startIdx: b.startIdx,
      name: item.name, ota: b.best?.ota || '', totKrw: b.totKrw || 0, url: b.url,
    }));
    const defaultGapAlts = split.gaps.map((g) => (Array.isArray(g.alts) && g.alts[0]) || null);
    const timeline = [
      ...split.avail.map((b) => ({ kind: 'avail', startIdx: b.startIdx, data: b })),
      ...split.gaps.map((g, gi) => ({ kind: 'gap', startIdx: g.startIdx, gi, data: g })),
    ].sort((a, b) => a.startIdx - b.startIdx);

    const bodyHtml = timeline.map((seg) => {
      if (seg.kind === 'avail') {
        const b = seg.data;
        const dayLbl = `Day ${b.startIdx + 1}~${b.startIdx + b.nights + 1}`;
        const pxTxt = b.best?.krw
          ? `1박 ${fmtKrw(b.best.krw)}${b.best.taxIncl ? '(세금포함)' : '(세전)'}${b.nights > 1 && b.totKrw ? ` · 총 ${fmtKrw(b.totKrw)}` : ''}`
          : '예약처 확인';
        return `
          <div class="split-leg is-avail">
            <div style="min-width:0;">
              <strong style="color:#10b981;">✓ ${dayLbl} · ${esc(fmtWinMd(b.start, b.end))} (${b.nights}박)</strong> · ${esc(item.name)}
              <div style="font-size:9.8px;color:var(--muted);">${esc(pxTxt)}${b.best?.ota ? ` · ${esc(b.best.ota)}` : ''}</div>
            </div>
            <div class="split-alt-acts">
              <a class="mini-btn" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${b.direct ? '바로 예약 ↗' : '예약 ↗'}</a>
              ${b.cheaperOta?.url ? `<a class="mini-btn" href="${esc(b.cheaperOta.url)}" target="_blank" rel="noopener noreferrer">${esc(b.cheaperOta.ota)} 약 ${fmtKrw(b.cheaperOta.krw)} ↗</a>` : ''}
            </div>
          </div>
        `;
      }
      const g = seg.data;
      const gi = seg.gi;
      const dayLbl = `Day ${g.startIdx + 1}~${g.startIdx + g.nights + 1}`;
      const hd = `<div class="split-gap-hd">🔄 ${dayLbl} · 남은 ${esc(fmtWinMd(g.start, g.end))} (${g.nights}박 ${g.nights + 1}일) — 추천 숙소</div>`;
      if (g.alts === null) {
        return `${hd}<div class="split-alt-row"><span style="color:var(--muted);">⏳ 해당 날짜 예약 가능한 주변 숙소 확인 중…</span></div>`;
      }
      if (!g.alts.length) {
        const fbU = item.isDom
          ? `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(item.cityName)}&checkIn=${g.start}&checkOut=${g.end}&personal=${pax}`
          : linkBooking(item.cityName, g.start, g.end, pax);
        return `${hd}<div class="split-alt-row"><span style="color:var(--muted);">인근 등록 숙소 빈 방 미확인</span><a class="mini-btn" href="${esc(fbU)}" target="_blank" rel="noopener noreferrer">${item.isDom ? '여기어때 검색 ↗' : 'Booking 검색 ↗'}</a></div>`;
      }
      const rows = g.alts.map((alt) => {
        const legs = [...baseLegs];
        split.gaps.forEach((gg, gIdx) => {
          const chosen = gIdx === gi ? alt : defaultGapAlts[gIdx];
          if (chosen) {
            legs.push({
              start: gg.start, end: gg.end, nights: gg.nights, startIdx: gg.startIdx,
              name: chosen.name, ota: chosen.ota, totKrw: chosen.totKrw || 0, url: chosen.url,
            });
          }
        });
        legs.sort((a, b) => a.startIdx - b.startIdx);
        const payload = esc(JSON.stringify({ cityName: item.cityName, nights: split.nights, pax, legs }));
        const pxTxt = alt.krw
          ? `1박 ${fmtKrw(alt.krw)}${alt.taxIncl ? '(세금포함)' : '(세전)'}${g.nights > 1 && alt.totKrw ? ` · 총 ${fmtKrw(alt.totKrw)}` : ''}`
          : '예약처 확인';
        return `
          <div class="split-alt-row">
            <div style="min-width:0;">
              <strong>${esc(alt.name)}</strong> ${gradeBadgeHtml(alt.grade)}
              <div style="font-size:9.8px;color:var(--muted);">${esc(pxTxt)} · ${esc(alt.ota)}</div>
            </div>
            <div class="split-alt-acts">
              <a class="mini-btn" href="${esc(alt.url)}" target="_blank" rel="noopener noreferrer">${alt.direct ? '바로 예약 ↗' : '예약 ↗'}</a>
              <button class="mini-btn" type="button" data-add-split-plan="${payload}" style="background:var(--brand);color:#fff;border-color:var(--brand);">✨ 분할 일정 담기</button>
            </div>
          </div>
        `;
      }).join('');
      return hd + rows;
    }).join('');
    return `
      <div class="split-stay-box">
        <div class="split-stay-hd">⚠️ 전 일정(${split.nights}박) 불가 → ${split.availTotal}박 가능 + 남은 ${split.gapTotal}박 추천</div>
        ${bodyHtml}
      </div>
    `;
  }
  function bindSplitPlanButtons(root, onAdded) {
    root.querySelectorAll('[data-add-split-plan]').forEach((btn) => {
      if (btn.dataset.boundSplit) return;
      btn.dataset.boundSplit = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        let data = null;
        try { data = JSON.parse(btn.dataset.addSplitPlan); } catch (_) { return; }
        if (!data || !Array.isArray(data.legs) || !data.legs.length) return;
        const nights = Math.max(1, Number(data.nights) || S.nights);
        const pax = Math.max(1, Number(data.pax) || S.pax);
        if (!S.plan || !Array.isArray(S.plan.items)) {
          S.plan = { title: `${data.cityName || '여행'} ${nights}박 분할 일정`, dest: data.cityName || '', days: nights + 1, items: [] };
        }
        S.plan.days = Math.max(Number(S.plan.days) || 1, nights + 1);
        for (const leg of data.legs) {
          const day = Math.max(1, (Number(leg.startIdx) || 0) + 1);
          S.plan.items.push({
            id: `ps_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            day,
            time: '15:00',
            cat: 'stay',
            name: String(leg.name || '').trim(),
            note: `[분할숙박 ${fmtWinMd(leg.start, leg.end)} · ${leg.nights}박]${leg.ota ? ` ${leg.ota}` : ''}${leg.totKrw ? ` · 총 ${fmtKrw(leg.totKrw)}` : ''}`,
            cost: leg.totKrw ? Math.round(Number(leg.totKrw) / pax) : 0,
            mapUrl: safeHttpUrl(leg.url),
          });
        }
        S.activePlanDay = 1;
        syncActivePlanToSaved();
        persist();
        updateHeaderBadges();
        btn.disabled = true;
        btn.textContent = '✓ 담김';
        showToast(`✨ 분할 숙박 ${data.legs.length}건을 내 일정에 담았습니다`);
        if (S.tab === 'plan') renderMain();
        if (typeof onAdded === 'function') onAdded(data);
      });
    });
  }
  function applyVerifiedResultToCard(card, item, res, d1, d2, pax) {
    const nights = diffNights(d1, d2);
    const priceEl = card.querySelector('.place-price');
    const metaSlot = card.querySelector('.v-meta-slot');
    const todayMd = fmtShortMd(getTodayKstStr()) || '오늘';

    if (res.available === true && res.best) {
      const yOta = res.otas.find((o) => o.ota === '여기어때' && o.taxIncl);
      const best = res.best;
      if (priceEl) {
        const showTax = best.taxIncl ? '세금포함' : '세전';
        const strike = (best.taxIncl && best.saleKrw && best.saleKrw > best.krw)
          ? `<span class="v-strike">쿠폰전 ${fmtKrw(best.saleKrw)}</span>`
          : '';
        priceEl.className = 'place-price lp-last-px is-live';
        const cmpNote = res.partial ? ' · 타 OTA 비교 중' : '';
        priceEl.innerHTML = `<strong><span class="lp-live-tag">✓ 예약가능</span>${best.taxIncl ? '' : '약 '}${fmtKrw(best.krw)}</strong><span>1박 · ${showTax}${nights > 1 ? ` · 총 ${fmtKrw(best.totKrw)}` : ''} · ${esc(best.ota)}${cmpNote}</span>${strike}`;
      }
      card.setAttribute('data-v-exact', '1');
      if (metaSlot) {
        const showPills = res.otas.length >= 2 || (res.otas.length === 1 && res.otas[0].ota !== '여기어때');
        const pills = showPills ? res.otas.slice(0, 4).map((o, idx) => {
          const u = o.url || getOtaBookUrl(o.ota, item, item.cityName, d1, d2, pax, item.isDom);
          const tag = o.taxIncl ? '세금포함' : '세전';
          return `<a class="v-ota-pill ${idx === 0 ? 'best' : ''}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${idx === 0 ? '🏆 ' : ''}${esc(o.ota)} ${o.taxIncl ? '' : '약 '}${fmtKrw(o.krw)} (${tag})</a>`;
        }).join('') : '';
        const rmLine = yOta ? fmtYeogiRoomLine({ av: true, rm: yOta.room, rem: yOta.remain, cn: yOta.cancel }) : '';
        metaSlot.innerHTML = `${pills ? `<div class="v-ota-row">${pills}</div>` : ''}${rmLine}`;
      }
      const primBtn = card.querySelector('[data-v-primary-book]');
      if (primBtn && item.isDom) {
        const isDirect = Boolean(item.yeogiId);
        const yIsBest = best.ota === '여기어때' && res.otas.length > 1;
        if (yIsBest) primBtn.textContent = isDirect ? '바로 예약 (여기어때·최저) ↗' : '여기어때 검색 (최저) ↗';
        else primBtn.textContent = isDirect ? '바로 예약 (여기어때) ↗' : '여기어때 검색 ↗';
      }
      const planBtn = card.querySelector('[data-plan-stay]');
      if (planBtn) {
        try {
          const p = JSON.parse(planBtn.dataset.planStay);
          p.perNight = best.krw;
          p.ota = `${best.ota} 확인 ${todayMd}`;
          if (best.url) p.url = best.url;
          planBtn.dataset.planStay = JSON.stringify(p);
        } catch (_) {}
      }
      const addBtn = card.querySelector('[data-add-plan]');
      if (addBtn) {
        try {
          const a = JSON.parse(addBtn.dataset.addPlan);
          a.cost = Math.round((best.totKrw || best.krw * nights) / Math.max(1, pax));
          a.note = `${item.cityName} · ${fmtWinMd(d1, d2)} (${nights}박 · ${best.ota} ${best.taxIncl ? '세금포함' : '세전'} 확인 ${todayMd})`;
          if (best.url) a.mapUrl = best.url;
          addBtn.dataset.addPlan = JSON.stringify(a);
        } catch (_) {}
      }
    } else if (res.available === false) {
      if (priceEl) {
        priceEl.className = 'place-price lp-last-px v-px-sold';
        priceEl.innerHTML = `<strong>⛔ 매진</strong><span>${esc(fmtWinMd(d1, d2))} 객실 없음</span>`;
      }
      card.setAttribute('data-v-exact', '1');
      if (metaSlot && nights === 1) {
        metaSlot.innerHTML = `<div class="v-room-line" style="color:#fb7185;">⛔ 선택일(1박) 예약 가능한 객실이 없습니다.</div>`;
      }
    } else if (res.blocked || res.available === null) {
      if (priceEl && card.dataset.vOrigPx && card.getAttribute('data-v-exact') !== '1') {
        priceEl.className = 'place-price lp-last-px v-px-unverified';
        priceEl.innerHTML = card.dataset.vOrigPx;
      }
      if (res.blocked && metaSlot && card.getAttribute('data-v-exact') !== '1') {
        metaSlot.innerHTML = `<div class="v-room-line">⚠️ 자동 확인 일시 제한(HTTP ${esc(res.httpStatus || '-')}) — 아래 예약 버튼에서 직접 확인하세요.</div>`;
      }
    }
  }
  async function hydrateStayVerifications(root, ctx) {
    if (_verifyObserver) { try { _verifyObserver.disconnect(); } catch (_) {} _verifyObserver = null; }
    if (!root || !ctx || !ctx.d1 || !ctx.d2) return;
    const { d1, d2, pax, isDom, cityName, siblings = [] } = ctx;
    const nights = diffNights(d1, d2);
    const seq = S.detail?.seq;
    const sub = S.detail?.subtab;
    const token = ++_verifyRenderSeq;
    const isAlive = () => token === _verifyRenderSeq && S.detail?.seq === seq && S.detail?.subtab === sub && document.body.contains(root);

    const banner = root.querySelector('#stayVerifyBanner');
    const cards = Array.from(root.querySelectorAll('[data-verify-stay]'));
    if (!cards.length) {
      if (banner) banner.style.display = 'none';
      return;
    }

    const freeEps = await ensureWorkerFreeEndpoints();
    if (!isAlive()) return;
    const hasFree = freeEps.includes('yeogi') || freeEps.includes('xotelo');

    if (!hasFree) {
      const defWin = YEOGI_LIVE.meta?.default_win || '';
      const wkWin = YEOGI_LIVE.meta?.weekend_win || '';
      const xIn = (isDom ? DOM_LIVE.meta?.chk_in : OVS_HOTELS_META.chk_in) || '';
      const xOut = (isDom ? DOM_LIVE.meta?.chk_out : OVS_HOTELS_META.chk_out) || '';
      const winSet = new Set();
      if (isDom) {
        if (defWin) { const [a, b] = defWin.split('~'); winSet.add(fmtWinMd(a, b)); }
        if (wkWin) { const [a, b] = wkWin.split('~'); winSet.add(fmtWinMd(a, b)); }
      }
      if (xIn && xOut) winSet.add(fmtWinMd(xIn, xOut));
      const winDesc = [...winSet].filter(Boolean).join(' · ');
      const curWin = fmtWinMd(d1, d2);
      const isBundledMatch = winSet.has(curWin);
      if (banner) {
        banner.className = 'stay-verify-banner is-warn' + (banner.dataset.compact ? ' is-compact' : '');
        banner.innerHTML = isBundledMatch
          ? `<span style="min-width:0;">✓ <strong>${esc(curWin)}</strong> 사전 확인일 · 다른 날짜 실시간 확인은 연결 후 자동으로 켜집니다.</span>`
          : `<span style="min-width:0;">ℹ️ 현재는 <strong>${esc(winDesc || '기본일')}</strong> 사전 확인가만 표시되며, 선택한 날짜 실시간 요금은 예약 버튼에서 바로 확인할 수 있어요.</span>`;
        const b = banner.querySelector('[data-open-live-cfg]');
        if (b) b.onclick = (e) => { e.preventDefault(); openLiveProxyConfig(); };
      }
      if (nights >= 2) {
        for (const card of cards) {
          if (card.dataset.vSold === '1') {
            const slot = card.querySelector('.v-split-slot');
            if (slot && !slot.innerHTML) {
              slot.innerHTML = `<div class="split-stay-box is-hint">⛔ 여기어때 ${esc(curWin)} (${nights}박) 전 일정 매진 · Worker v3.0 적용 시 박수별 가능일과 남은 일정 추천 숙소를 자동 탐색합니다.</div>`;
            }
          }
        }
      }
      return;
    }

    const parsed = cards.map((card) => {
      try {
        const item = JSON.parse(card.dataset.verifyStay);
        return { card, item: { ...item, isDom, cityName }, queued: false };
      } catch (_) { return null; }
    }).filter((x) => x && ((x.item.yeogiId && freeEps.includes('yeogi')) || (x.item.hotelKey && freeEps.includes('xotelo'))));

    if (!parsed.length) {
      if (banner) banner.style.display = 'none';
      return;
    }

    const srcLbl = [
      (isDom && freeEps.includes('yeogi')) ? '여기어때' : '',
      freeEps.includes('xotelo') ? '타 OTA' : '',
    ].filter(Boolean).join('·');

    const totalAll = parsed.length;
    let done = 0;
    let inFlight = 0;
    let cntAvail = 0;
    let cntSold = 0;
    let cntOther = 0;
    const queue = [];

    const markPriceState = (card, label, keepSub = true) => {
      if (card.getAttribute('data-v-exact') === '1') return;
      const priceEl = card.querySelector('.place-price');
      if (!priceEl) return;
      if (!card.dataset.vOrigPx) card.dataset.vOrigPx = priceEl.innerHTML;
      const origStrong = priceEl.querySelector('strong')?.textContent?.trim() || '';
      const origSpan = priceEl.querySelector('span')?.textContent?.trim() || '';
      const refTxt = origStrong.startsWith('참고') ? `${origStrong}${origSpan ? ` (${origSpan.replace(/\s*기준$/, '')})` : ''}` : origSpan;
      priceEl.className = 'place-price lp-last-px v-px-checking';
      priceEl.innerHTML = `<strong>${esc(label)}</strong><span>${keepSub && refTxt ? esc(refTxt) : `${esc(fmtWinMd(d1, d2))} 조회`}</span>`;
    };

    const renderBanner = () => {
      if (!banner || !isAlive()) return;
      banner.className = 'stay-verify-banner' + (banner.dataset.compact ? ' is-compact' : '');
      const busy = inFlight > 0 || queue.length > 0;
      if (busy) {
        banner.innerHTML = `<span>⏳ <strong>${esc(fmtWinMd(d1, d2))}</strong> (${nights}박) 예약가능 여부 확인 중… (${done}/${totalAll} · ${esc(srcLbl)})</span>`;
      } else {
        const rem = totalAll - done;
        banner.innerHTML = `<span>✓ <strong>${esc(fmtWinMd(d1, d2))}</strong> 확인 완료 (${done}/${totalAll}곳 · 가능 ${cntAvail}${cntSold ? ` · 매진 ${cntSold}` : ''}${cntOther ? ` · 제한 ${cntOther}` : ''}${rem > 0 ? ` · 스크롤 시 ${rem}곳 추가` : ''})</span>`;
      }
    };

    const splitQueue = [];
    let splitInFlight = 0;
    const enqueueSplit = (fn) => {
      splitQueue.push(fn);
      const pumpSplit = () => {
        while (splitInFlight < 2 && splitQueue.length > 0 && isAlive()) {
          const job = splitQueue.shift();
          splitInFlight++;
          Promise.resolve().then(job).catch(() => {}).finally(() => { splitInFlight--; pumpSplit(); });
        }
      };
      pumpSplit();
    };

    const processEntry = async (entry) => {
      if (!isAlive()) return;
      const { card, item } = entry;
      markPriceState(card, '⏳ 확인 중…', true);
      const res = await verifyOneStaySpan({
        yeogiId: item.yeogiId,
        hotelKey: item.hotelKey,
        d1, d2, pax, freeEps,
        allowBundled: true,
        onPartial: (pRes) => {
          if (!isAlive() || !pRes) return;
          if (pRes.checkingOtherOta) markPriceState(card, '⏳ 타 OTA 확인 중…', true);
          else if (pRes.available === true) applyVerifiedResultToCard(card, item, pRes, d1, d2, pax);
        },
      });
      if (!isAlive()) return;
      applyVerifiedResultToCard(card, item, res, d1, d2, pax);
      done++;
      if (res.available === true) cntAvail++;
      else if (res.available === false) cntSold++;
      else cntOther++;
      renderBanner();

      if (res.available === false && nights >= 2 && nights <= 10) {
        const splitSlot = card.querySelector('.v-split-slot');
        const paintSplit = (sp) => {
          if (!isAlive() || !splitSlot || !sp) return;
          splitSlot.innerHTML = renderSplitStayBoxHtml(item, sp, pax);
          bindSplitPlanButtons(splitSlot);
          if (sp.kind === 'partial' || sp.kind === 'all_in') {
            const pEl = card.querySelector('.place-price');
            if (pEl) {
              pEl.className = 'place-price lp-last-px v-px-sold';
              pEl.innerHTML = sp.kind === 'partial'
                ? `<strong>⚠️ ${sp.availTotal}/${nights}박 가능</strong><span>남은 ${sp.gapTotal}박 아래 추천 ↓</span>`
                : `<strong>ℹ️ 연박 불가</strong><span>1박씩 분할 가능 ↓</span>`;
            }
          }
        };
        if (splitSlot) {
          splitSlot.innerHTML = `<div class="split-stay-box is-hint">🔍 ${nights}박 전 일정 매진 — 되는 날짜와 남은 일정 추천 숙소 확인 중…</div>`;
        }
        // Throttle split lookups (max 2) so remaining cards never starve behind sold-out multi-night scans
        enqueueSplit(() => resolveSplitStay(item, d1, d2, pax, siblings, freeEps, isAlive, paintSplit).then(paintSplit));
      }
    };

    const pump = () => {
      while (inFlight < 8 && queue.length > 0 && isAlive()) {
        const next = queue.shift();
        inFlight++;
        renderBanner();
        processEntry(next).finally(() => {
          inFlight--;
          renderBanner();
          pump();
        });
      }
    };
    const enqueue = (entry) => {
      if (entry.queued || !isAlive()) return;
      entry.queued = true;
      queue.push(entry);
      pump();
    };

    const immediate = parsed.slice(0, 8);
    const deferred = parsed.slice(8);
    for (const e of immediate) {
      markPriceState(e.card, '⏳ 확인 중…', true);
      enqueue(e);
    }
    if (deferred.length) {
      for (const e of deferred) markPriceState(e.card, '⏳ 대기 중', true);
      if (typeof IntersectionObserver !== 'undefined') {
        const mapByEl = new Map(deferred.map((e) => [e.card, e]));
        const scrollRoot = root.closest('.detail-body') || null;
        _verifyObserver = new IntersectionObserver((entries) => {
          if (!isAlive()) return;
          for (const ie of entries) {
            if (ie.isIntersecting) {
              const entry = mapByEl.get(ie.target);
              if (entry) {
                _verifyObserver?.unobserve(ie.target);
                enqueue(entry);
              }
            }
          }
        }, { root: scrollRoot, rootMargin: '260px 0px' });
        for (const e of deferred) _verifyObserver.observe(e.card);
      } else {
        for (const e of deferred) enqueue(e);
      }
    }
    renderBanner();
  }
  function normHotelName(s) {
    const core = String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ');
    const strict = core.replace(/\bthe\b/g, ' ').replace(/[^a-z0-9가-힣]/g, '');
    const tokens = core
      .replace(/[^a-z0-9가-힣]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((t) => t && t !== 'the');
    return { strict, tokens };
  }
  function isSameHotelName(a, b) {
    const na = normHotelName(a);
    const nb = normHotelName(b);
    if (!na.strict || !nb.strict) return false;
    if (na.strict === nb.strict) return true;
    const minLen = Math.min(na.tokens.length, nb.tokens.length);
    if (minLen >= 2) {
      const sa = new Set(na.tokens);
      const sb = new Set(nb.tokens);
      let inter = 0;
      for (const t of sa) if (sb.has(t)) inter++;
      const union = sa.size + sb.size - inter;
      if (union > 0 && inter / union >= 0.8) return true;
    }
    return false;
  }
  function openLiveProxyConfig() {
    if (S.detail) S.detail.fromWiz = false;
    closeDetail();
    S.tab = 'tools';
    S.toolsSub = 'saved';
    persist();
    renderAll();
    setTimeout(() => {
      const el = $('#liveProxyCard');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }
  function bindLiveSlotCommon(slotEl) {
    slotEl.querySelectorAll('[data-open-live-cfg]').forEach((b) => {
      b.onclick = (e) => { e.preventDefault(); openLiveProxyConfig(); };
    });
    slotEl.querySelectorAll('[data-add-plan]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        try { openAddToPlanModal(JSON.parse(b.dataset.addPlan)); } catch (_) {}
      };
    });
    slotEl.querySelectorAll('[data-apply-trip]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const [nd, nn] = String(btn.dataset.applyTrip || '').split(':');
        if (nd) S.date = nd;
        if (Number(nn) >= 1) S.nights = Number(nn);
        if (S.date && MONTHS.includes(S.date.slice(0, 7))) S.month = S.date.slice(0, 7);
        if (S.plan) S.plan.days = S.nights + 1;
        persist();
        updateSearchPill();
        renderDetail();
        renderMain();
        showToast(`📅 ${fmtDateShort(S.date)} (${S.nights}박 ${S.nights + 1}일) 추천 일정으로 변경했습니다`);
      };
    });
  }
  function renderLiveFlightsBoxHtml(res, ctx) {
    const pax = Number(res.pax || ctx.pax || 2);
    const nights = Math.max(1, Math.round((new Date(`${ctx.d2}T00:00:00Z`) - new Date(`${ctx.d1}T00:00:00Z`)) / 86400000));
    const merged = [...(res.best || []), ...(res.other || [])].filter((x) => x && x.price > 0).sort((a, b) => a.price - b.price);
    const shown = merged.slice(0, 5);
    const lowTot = Number(res.lowestTotal) || (shown[0]?.price || 0);
    const lowPp = Number(res.lowestPerPax) || (lowTot ? Math.round(lowTot / pax) : 0);
    const gUrl = safeHttpUrl(res.googleUrl, ctx.fallbackUrl || linkGoogleFlights(ctx.arr, ctx.d1, ctx.d2, pax));
    const lvlMap = { low: '저렴한 편', typical: '보통 가격대', high: '비싼 편' };
    const lvlTxt = lvlMap[String(res.priceLevel || '').toLowerCase()] || '';
    const rowsHtml = shown.length
      ? shown.map((f) => {
          const stopTxt = f.stops === 0 ? '직항' : `경유 ${f.stops}회`;
          const durTxt = fmtDurKo(f.durMin);
          const timeTxt = (f.depTime && f.arrTime) ? `${f.depTime}→${f.arrTime}` : '';
          const pp = Math.round(f.price / pax);
          return `
            <a class="lp-flt-row" href="${esc(gUrl)}" target="_blank" rel="noopener noreferrer">
              <div style="min-width:0;">
                <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.airline)} <span style="font-size:10px;font-weight:700;color:${f.stops === 0 ? '#10b981' : 'var(--muted)'};">${stopTxt}</span></div>
                <div style="font-size:10.2px;color:var(--muted);margin-top:1px;">${[timeTxt, durTxt, f.flightNo].filter(Boolean).map(esc).join(' · ')}</div>
              </div>
              <div style="text-align:right;flex:none;">
                <div style="font-size:12.8px;font-weight:900;color:#10b981;">${fmtKrw(f.price)}</div>
                <div style="font-size:9.6px;color:var(--muted);">${pax >= 2 ? `1인 약 ${fmtKrw(pp)} · ` : ''}예약 ↗</div>
              </div>
            </a>
          `;
        }).join('')
      : (() => {
          const alts = ctx.code ? findNearestFlightSchedules(ctx.code, ctx.d1, nights, 3) : [];
          const hubs = findNearbyHubs(ctx.lat, ctx.lng, ctx.arr);
          const today = getTodayKstStr();
          const flexChips = [
            nights >= 2 ? { d1: ctx.d1, n: nights - 1, lbl: `${fmtDateShort(ctx.d1)} · ${nights - 1}박` } : null,
            { d1: ctx.d1, n: nights + 1, lbl: `${fmtDateShort(ctx.d1)} · ${nights + 1}박` },
            { d1: addDays(ctx.d1, 1), n: nights, lbl: `${fmtDateShort(addDays(ctx.d1, 1))} (+1일)` },
            addDays(ctx.d1, -1) >= today ? { d1: addDays(ctx.d1, -1), n: nights, lbl: `${fmtDateShort(addDays(ctx.d1, -1))} (-1일)` } : null,
          ].filter(Boolean);
          return `
            <div class="lp-alt-box" style="margin-top:0;">
              <div style="font-size:11px;font-weight:800;color:#f59e0b;">📅 ${fmtDateShort(ctx.d1)}~${fmtDateShort(ctx.d2)} 운임 미수집 · <a href="${linkNaverFlights(ctx.code || ctx.arr, ctx.d1, ctx.d2, pax)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);text-decoration:underline;">실시간 검색 ↗</a></div>
              ${alts.map((a) => `
                <div class="lp-alt-row">
                  <span style="min-width:0;"><strong>${fmtDateShort(a.d1)} → ${fmtDateShort(a.d2)}</strong> (${a.nights}박 · ${esc(a.src)}) · <strong style="color:#10b981;">약 ${fmtKrw(a.price)}</strong></span>
                  <button class="mini-btn" type="button" data-apply-trip="${a.d1}:${a.nights}" style="flex:none;">적용</button>
                </div>
              `).join('')}
              ${hubs.length ? hubs.map((hb) => `
                <div class="lp-alt-row">
                  <span style="min-width:0;">${hb.flag} 인근 허브 <strong>${esc(hb.name)}(${hb.ap})</strong> 경유 (약 ${hb.km}km) · ${fmtDateShort(ctx.d1)} 출발</span>
                  <a class="mini-btn" href="${linkGoogleFlights(hb.ap, ctx.d1, ctx.d2, pax)}" target="_blank" rel="noopener noreferrer" style="flex:none;">조회 ↗</a>
                </div>
              `).join('') : ''}
              ${!alts.length ? `
                <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:2px;">
                  ${flexChips.map((fc) => `<button class="mini-btn" type="button" data-apply-trip="${fc.d1}:${fc.n}">${esc(fc.lbl)}</button>`).join('')}
                </div>
              ` : ''}
            </div>
          `;
        })();
    const addPayload = lowTot ? esc(JSON.stringify({
      cat: 'flight',
      name: `인천(ICN) → ${ctx.cityName || ctx.arr}(${ctx.arr}) 항공편`,
      note: `${ctx.d1}~${ctx.d2} (${nights}박 · ${pax}명 총 ${fmtKrw(lowTot)} · 1인 약 ${fmtKrw(lowPp)} · Google Flights LIVE)`,
      cost: lowPp,
      mapUrl: gUrl,
    })) : '';
    const ts = Number(res._cachedTs) || (res.at ? Date.parse(res.at) : Date.now());
    const ageMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    const isCachedPill = Boolean(res._cached && ageMin >= 15);
    const ageTxt = res._edgeHit
      ? `${fmtLiveTime(res.at)} · 공유캐시(0회)`
      : (res._cached
        ? `${fmtLiveTime(res.at)} · ${ageMin < 1 ? '방금' : (ageMin < 60 ? `${ageMin}분 전` : `${Math.floor(ageMin / 60)}시간 전`)} 캐시`
        : `${fmtLiveTime(res.at)} · 방금`);
    return `
      <div class="lp-box">
        <div class="lp-head">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="lp-dot ${isCachedPill ? 'cached' : ''}">${isCachedPill ? '⚡ 캐시' : '⚡ LIVE'} · Google Flights</span>
            ${lvlTxt ? `<span class="badge" style="font-size:9.5px;">${lvlTxt}</span>` : ''}
            <span style="font-size:9.8px;color:var(--muted);">${ageTxt}</span>
          </div>
        </div>
        ${lowTot ? `
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div>
              <span style="font-size:10.5px;color:var(--muted);font-weight:700;">성인 ${pax}명 왕복 총액 최저</span>
              <div style="font-size:17.5px;font-weight:900;color:#10b981;line-height:1.2;">${fmtKrw(lowTot)}</div>
            </div>
            <div style="text-align:right;font-size:11px;color:var(--ink-2);font-weight:800;">
              1인 약 ${fmtKrw(lowPp)}
              ${addPayload ? `<div style="margin-top:3px;"><button class="mini-btn" type="button" data-add-plan="${addPayload}">+ 1인가 일정 담기</button></div>` : ''}
            </div>
          </div>
        ` : ''}
        ${rowsHtml}
        <div style="font-size:9.8px;color:var(--muted);line-height:1.35;">※ ${esc(ctx.d1)}~${esc(ctx.d2)} · 성인 ${pax}명 · ICN↔${esc(ctx.arr)} 자동 수집 조회가 (참고용). 최종 운임·수하물·좌석은 결제 화면에서 확정됩니다.</div>
      </div>
    `;
  }
  const LIVE_TIER_LABELS = { luxury: '고오오급', L: '고오오급', value: '가성비', V: '가성비', unique: '이색·고평점', M: '추천·중급' };
  function filterLiveHotels(rawHotels, ctx = {}) {
    const valid = (Array.isArray(rawHotels) ? rawHotels : []).filter((h) => h && h.name && (h.perNight > 0 || h.total > 0));
    const tier = ctx.filterTier || 'all';
    const theme = ctx.filterTheme || 'all';
    if (tier === 'all' && theme === 'all') return { list: valid.slice(0, 10), totalRaw: valid.length, filtered: false };
    const nights = (ctx.d1 && ctx.d2 && ctx.d2 > ctx.d1) ? Math.max(1, Math.round((new Date(`${ctx.d2}T00:00:00Z`) - new Date(`${ctx.d1}T00:00:00Z`)) / 86400000)) : 1;
    const pnOf = (h) => Number(h.perNight) || (h.total ? Math.round(h.total / nights) : 0);
    const prices = valid.map(pnOf).filter((p) => p > 0).sort((a, b) => a - b);
    const p45 = prices.length ? prices[Math.min(prices.length - 1, Math.floor(prices.length * 0.45))] : 0;
    const p70 = prices.length ? prices[Math.min(prices.length - 1, Math.floor(prices.length * 0.70))] : 0;
    const luxRe = /signiel|시그니엘|신라|shilla|포시즌|four seasons|파크\s*하얏트|park hyatt|그랜드\s*하얏트|grand hyatt|조선|josun|파라다이스|paradise|아난티|ananti|반얀트리|banyan|메리어트|jw marriott|콘래드|conrad|페어몬트|fairmont|인터컨티넨탈|intercontinental|롯데호텔|리츠칼튼|ritz|만다린|mandarin|월도프|waldorf|세인트레지스|peninsula|페닌슐라|샹그릴라|shangri|씨마크|파크로쉬|해비치|파르나스|마리나 베이|소피텔|sofitel|안다즈|andaz|로즈우드|임페리얼|imperial|아만|aman/i;
    const uniqRe = /한옥|hanok|료칸|ryokan|부티크|boutique|글램핑|glamping|펜션|pension|풀빌라|빌라|villa|독채|리조트|resort|온천|onsen|스파|spa|스테이|lively|moxy|목시|목쉬|라이즈|ryse|레스케이프|l'escape|indigo|인디고|몬드리안|mondrian|디자인|design|감성|카라반|캠핑|apart|스위트|suite|mimaru/i;
    let out = valid;
    if (tier === 'luxury' || tier === 'L') {
      out = out.filter((h) => h.stars >= 5 || luxRe.test(h.name) || (valid.length >= 4 && pnOf(h) >= p70 && pnOf(h) >= (ctx.isDom ? 220000 : 250000)));
      out.sort((a, b) => (b.stars || 0) - (a.stars || 0) || pnOf(b) - pnOf(a));
    } else if (tier === 'value' || tier === 'V') {
      out = out.filter((h) => pnOf(h) <= p45 || (h.stars > 0 && h.stars <= 3));
      out.sort((a, b) => pnOf(a) - pnOf(b));
    } else if (tier === 'unique') {
      out = out.filter((h) => uniqRe.test(`${h.name} ${h.type || ''}`) || (h.rating >= 4.4 && h.stars < 5));
      out.sort((a, b) => (uniqRe.test(b.name) ? 1 : 0) - (uniqRe.test(a.name) ? 1 : 0) || (b.rating || 0) - (a.rating || 0));
    } else if (tier === 'M') {
      out = out.filter((h) => h.stars === 3 || h.stars === 4 || (pnOf(h) > p45 && pnOf(h) < p70));
    }
    if (theme !== 'all') {
      out = out.filter((h) => inferStayThemesJs(h, ctx.isDom, ctx.id).includes(theme));
    }
    return { list: out.slice(0, 10), totalRaw: valid.length, filtered: true };
  }
  function fmtLiveHotelFilterTag(ctx = {}) {
    const parts = [];
    const tl = LIVE_TIER_LABELS[ctx.filterTier];
    if (tl) parts.push(tl);
    const th = ctx.filterTheme && ctx.filterTheme !== 'all' ? (STAY_THEME_MAP.get(ctx.filterTheme) || '').replace(/^[^\s가-힣a-zA-Z0-9]+\s*/, '') : '';
    if (th) parts.push(th);
    return parts.join(' · ');
  }
  function renderLiveHotelsBoxHtml(res, ctx) {
    const pax = Number(res.pax || ctx.pax || 2);
    const nights = Math.max(1, Math.round((new Date(`${ctx.d2}T00:00:00Z`) - new Date(`${ctx.d1}T00:00:00Z`)) / 86400000));
    const { list, filtered } = filterLiveHotels(res.hotels, ctx);
    const filterTag = fmtLiveHotelFilterTag(ctx);
    const initShow = ctx.compact ? 4 : 5;
    const gUrl = safeHttpUrl(res.googleUrl, linkGoogleHotels(ctx.q, ctx.d1, ctx.d2, pax));
    const cardHtml = (h, idx) => {
      const pn = Number(h.perNight) || (h.total ? Math.round(h.total / nights) : 0);
      const tot = Number(h.total) || (pn * nights);
      const taxLbl = h.perNightTaxIncl || h.totalTaxIncl ? '세금포함' : '세전';
      const bestOta = Array.isArray(h.prices) && h.prices[0] ? h.prices[0] : null;
      const bookUrl = safeHttpUrl(bestOta?.link || h.link, ctx.isDom ? `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(h.name)}&checkIn=${ctx.d1}&checkOut=${ctx.d2}&personal=${pax}` : linkBooking(`${h.name} ${ctx.cityName || ''}`, ctx.d1, ctx.d2, pax));
      const bookLbl = bestOta?.ota ? `${bestOta.ota} ↗` : (ctx.isDom ? '여기어때 ↗' : '예약 ↗');
      const imgUrl = safeHttpUrl(h.img);
      const ppCost = Math.round(tot / pax);
      const addPayload = esc(JSON.stringify({
        cat: 'stay',
        name: h.name,
        note: `${ctx.cityName || ''} · ${ctx.d1}~${ctx.d2} (${nights}박 총 ${fmtKrw(tot)} · 1인 약 ${fmtKrw(ppCost)} · ${taxLbl} · Google 호텔 LIVE)`,
        cost: ppCost,
        mapUrl: bookUrl,
      }));
      const planBtn = ctx.tp === 'world'
        ? `<button class="btn sm primary" type="button" data-lp-wplan="${idx}">✨ 이 숙소로 일정</button>`
        : (ctx.tp && ctx.id
          ? `<button class="btn sm primary" type="button" data-lp-plan="${esc(JSON.stringify({ tp: ctx.tp, id: ctx.id, name: h.name, perNight: pn, area: ctx.cityName || '', ota: 'Google 호텔 LIVE', tier: h.stars >= 5 ? 'luxury' : 'value', url: bookUrl }))}">✨ 이 숙소로 일정</button>`
          : '');
      return `
        <div class="lp-htl-card" ${idx >= initShow ? 'data-lp-extra hidden' : ''}>
          ${imgUrl ? `<img class="lp-htl-img" src="${esc(imgUrl)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
          <div class="lp-htl-body">
            <div class="lp-htl-top">
              <div style="min-width:0;">
                <div class="lp-htl-name">${esc(h.name)}</div>
                <div style="font-size:10px;color:var(--muted);margin-top:2px;display:flex;gap:5px;flex-wrap:wrap;">
                  ${h.stars > 0 ? `<span style="color:#f59e0b;font-weight:800;">${h.stars}성급</span>` : ''}
                  ${h.rating > 0 ? `<span>★ ${Number(h.rating).toFixed(1)}${h.reviews ? ` (${Number(h.reviews).toLocaleString()})` : ''}</span>` : ''}
                  ${h.deal ? `<span style="color:#10b981;font-weight:800;">${esc(h.deal)}</span>` : ''}
                </div>
              </div>
              <div class="lp-htl-price">
                <strong>${fmtKrw(pn)}</strong>
                <span>1박 · ${taxLbl}</span>
                ${nights >= 1 && tot ? `<span>${nights}박 총 ${fmtKrw(tot)}</span>` : ''}
              </div>
            </div>
            <div class="lp-htl-acts">
              ${planBtn}
              <a class="btn sm soft" href="${esc(bookUrl)}" target="_blank" rel="noopener noreferrer">${esc(bookLbl)}</a>
              <button class="btn sm" type="button" data-add-plan="${addPayload}">+ 담기</button>
            </div>
          </div>
        </div>
      `;
    };
    const extraCnt = Math.max(0, list.length - initShow);
    const ts = Number(res._cachedTs) || (res.at ? Date.parse(res.at) : Date.now());
    const ageMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    const isCachedPill = Boolean(res._cached && ageMin >= 15);
    const isSnap = Boolean(res._snap);
    const dispD1 = res.d1 || ctx.d1;
    const dispD2 = res.d2 || ctx.d2;
    const ageTxt = isSnap
      ? `자동 수집 ${fmtShortMd(String(res.at || '').slice(0, 10)) || fmtLiveTime(res.at)}`
      : (res._edgeHit
        ? `${fmtLiveTime(res.at)} · 공유캐시`
        : (res._cached
          ? `${fmtLiveTime(res.at)} · ${ageMin < 1 ? '방금' : (ageMin < 60 ? `${ageMin}분 전` : `${Math.floor(ageMin / 60)}시간 전`)} 저장`
          : `${fmtLiveTime(res.at)} · 저장됨`));
    return `
      <div class="lp-box">
        <div class="lp-head">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="lp-dot ${(isCachedPill || isSnap) ? 'cached' : ''}">${isSnap ? '⚡ 자동수집' : (isCachedPill ? '⚡ 저장됨' : '⚡ LIVE')} · Google 호텔${filterTag ? ` (${esc(filterTag)})` : ''}</span>
            <span style="font-size:10px;color:var(--muted);">${fmtDateShort(dispD1)}~${fmtDateShort(dispD2)} · ${nights}박 · ${pax}명</span>
            <span style="font-size:9.8px;color:var(--muted);">${ageTxt}</span>
          </div>
          <div style="display:flex;gap:4px;align-items:center;">
            <a class="mini-btn" href="${esc(gUrl)}" target="_blank" rel="noopener noreferrer">전체 ↗</a>
            <button class="mini-btn" type="button" data-lp-collapse title="Google 호텔 목록 접기">접기 ▲</button>
          </div>
        </div>
        ${list.length ? list.map(cardHtml).join('') : `<div style="font-size:11px;color:var(--muted);">${filtered ? `Google 호텔 결과 중 '${esc(filterTag)}' 조건에 일치하는 숙소가 없습니다. 위 추천 숙소 목록이나 전체 보기를 확인하세요.` : '수집된 요금 숙소가 없습니다. 예약 버튼에서 직접 확인하세요.'}</div>`}
        ${extraCnt > 0 ? `<button class="btn sm full" type="button" data-lp-more="0">Google 호텔 ${extraCnt}곳 더 보기 (총 ${list.length}곳)</button>` : ''}
        <div style="font-size:9.8px;color:var(--muted);line-height:1.35;">※ 시스템 정기 수집 표본 요금입니다. 카드사·회원 쿠폰 및 최종 세금은 예약처 결제 화면에서 확정됩니다.</div>
      </div>
    `;
  }
  function applyLiveHotelsToCards(root, res, ctx) {
    const hotels = (res && Array.isArray(res.hotels)) ? res.hotels.filter((h) => h && h.name && (h.perNight > 0 || h.total > 0)) : [];
    if (!root || !hotels.length) return;
    const nights = Math.max(1, Math.round((new Date(`${ctx.d2}T00:00:00Z`) - new Date(`${ctx.d1}T00:00:00Z`)) / 86400000));
    const pax = Number(res.pax || ctx.pax || 2);
    root.querySelectorAll('[data-live-hname]').forEach((card) => {
      const target = card.getAttribute('data-live-hname') || '';
      const hit = hotels.find((h) => isSameHotelName(target, h.name));
      if (!hit) return;
      const pn = Number(hit.perNight) || Math.round(hit.total / nights);
      const tot = Number(hit.total) || pn * nights;
      const taxLbl = (hit.perNightTaxIncl || hit.totalTaxIncl) ? '세금포함' : '세전';
      const isExactDates = !res._snap || (res.d1 === ctx.d1 && res.d2 === ctx.d2);
      const snapMd = fmtShortMd(String(res.at || '').slice(0, 10)) || '최근';
      const snapRange = (res.d1 && res.d2) ? fmtWinMd(res.d1, res.d2) : `확인 ${snapMd}`;
      if (!isExactDates && card.getAttribute('data-v-exact') === '1') return;
      const priceEl = card.querySelector('.place-price');
      if (priceEl) {
        if (isExactDates) {
          priceEl.className = 'place-price lp-last-px is-live';
          priceEl.innerHTML = `<strong><span class="lp-live-tag">✓ 예약가능</span>${fmtKrw(pn)}</strong><span>1박 · ${taxLbl} · 총 ${fmtKrw(tot)}</span>`;
          card.setAttribute('data-v-exact', '1');
        } else {
          priceEl.className = 'place-price lp-last-px v-px-unverified';
          priceEl.innerHTML = `<strong>참고 약 ${fmtKrw(pn)}</strong><span>${esc(snapRange)} 기준</span>`;
        }
        card.setAttribute('data-live-matched', '1');
      }
      const badgeEl = card.querySelector('[data-live-badge]');
      if (badgeEl) {
        badgeEl.className = 'badge good';
        badgeEl.textContent = isExactDates ? `⚡ LIVE 1박 ${fmtKrw(pn)}` : `⚡ 확인 ${snapMd} · 1박 ${fmtKrw(pn)}`;
        card.setAttribute('data-live-matched', '1');
      }
      const planBtn = card.querySelector('[data-plan-stay]');
      if (planBtn) {
        try {
          const p = JSON.parse(planBtn.dataset.planStay);
          p.perNight = pn;
          p.ota = 'Google 호텔 LIVE';
          planBtn.dataset.planStay = JSON.stringify(p);
        } catch (_) {}
      }
      const addBtn = card.querySelector('[data-add-plan]');
      if (addBtn) {
        try {
          const a = JSON.parse(addBtn.dataset.addPlan);
          a.cost = Math.round(tot / pax);
          a.note = `${ctx.cityName || ''} · ${ctx.d1}~${ctx.d2} (${nights}박 총 ${fmtKrw(tot)} · ${taxLbl} · LIVE)`;
          addBtn.dataset.addPlan = JSON.stringify(a);
        } catch (_) {}
      }
    });
  }
  function confirmLiveRefresh() { return false; }
  function renderLiveFetchButtonHtml() { return ''; }
  function bindLiveFetchStrip() {}
  async function hydrateLiveFlightsSlot(slotEl, ctx) {
    if (!slotEl || !ctx || !ctx.arr || !ctx.d1 || !ctx.d2) return;
    const ap = String(ctx.arr || '').trim().toUpperCase();
    const key = liveFlightKey({ dep: ctx.dep || 'ICN', arr: ap, d1: ctx.d1, d2: ctx.d2, pax: ctx.pax || S.pax });
    const cached = getLiveCachedEntry(key, LIVE_LAST_TTL_MS);
    const reqDep = String(ctx.dep || 'ICN').toUpperCase();
    const reqPax = Math.max(Number(ctx.pax || S.pax) || 1, 1);
    const snap = reqDep === 'ICN' && SERP_SNAP.flights && SERP_SNAP.flights[ap];
    const snapMatches = Boolean(snap && snap.d1 === ctx.d1 && snap.d2 === ctx.d2 && Number(snap.lowestPerPax) > 0);
    const res = cached
      ? { ...cached.data, _cached: true, _cachedTs: cached.ts }
      : (snapMatches ? {
        ...snap,
        pax: reqPax,
        lowestTotal: Math.round(Number(snap.lowestPerPax) * reqPax),
        _cached: true,
        _snap: true,
        _cachedTs: Date.parse(snap.at || '') || Date.now(),
      } : null);
    if (!res) {
      slotEl.innerHTML = '';
      return;
    }
    slotEl.innerHTML = renderLiveFlightsBoxHtml(res, ctx);
    bindLiveSlotCommon(slotEl);
    if (ctx.heroEl && res.lowestTotal > 0 && document.body.contains(ctx.heroEl)) {
      const pax = Number(res.pax || ctx.pax || 2);
      const pp = Number(res.lowestPerPax) || Math.round(res.lowestTotal / pax);
      const tag = res._snap ? '자동' : '저장';
      ctx.heroEl.innerHTML = `<div style="font-size:15.5px;font-weight:900;color:#10b981;line-height:1.15;"><span class="lp-live-tag">${tag}</span>1인 약 ${fmtKrw(pp)}</div><div style="font-size:10.2px;color:var(--muted);margin-top:2px;">${pax > 1 ? `성인 ${pax}명 합계 약 ${fmtKrw(res.lowestTotal)} · ` : ''}왕복 기준</div>`;
      if (safeHttpUrl(res.googleUrl)) ctx.heroEl.href = safeHttpUrl(res.googleUrl);
    }
    if (ctx.addBtnEl && res.lowestTotal > 0 && document.body.contains(ctx.addBtnEl)) {
      try {
        const pax = Number(res.pax || ctx.pax || 2);
        const pp = Number(res.lowestPerPax) || Math.round(res.lowestTotal / pax);
        const p = JSON.parse(ctx.addBtnEl.dataset.addPlan);
        p.cost = pp;
        p.note = `${ctx.d1}~${ctx.d2} (${pax}명 총 ${fmtKrw(res.lowestTotal)} · 1인 약 ${fmtKrw(pp)} · 자동 수집)`;
        ctx.addBtnEl.dataset.addPlan = JSON.stringify(p);
      } catch (_) {}
    }
  }
  async function hydrateLiveHotelsSlot(slotEl, ctx, opts = {}) {
    if (!slotEl || !ctx || !ctx.q || !ctx.d1 || !ctx.d2) return;
    const expand = typeof opts === 'boolean' ? opts : Boolean(opts.expand);
    const key = liveHotelKey({ q: ctx.q, d1: ctx.d1, d2: ctx.d2, pax: ctx.pax || S.pax });
    const cached = getLiveCachedEntry(key, LIVE_LAST_TTL_MS);
    const snapRaw = (SERP_SNAP.hotels && (SERP_SNAP.hotels[ctx.id] || SERP_SNAP.hotels[ctx.cityName])) || null;
    const res = cached
      ? { ...cached.data, _cached: true, _cachedTs: cached.ts }
      : (snapRaw && Array.isArray(snapRaw.hotels) && snapRaw.hotels.length
        ? { ...snapRaw, _cached: true, _snap: true, _cachedTs: Date.parse(snapRaw.at || '') || Date.now() }
        : null);
    if (!res) {
      slotEl.innerHTML = '';
      return;
    }
    const isFilteredView = Boolean((ctx.filterTier && ctx.filterTier !== 'all') || (ctx.filterTheme && ctx.filterTheme !== 'all'));
    applyLiveHotelsToCards(ctx.matchRoot || slotEl.parentElement, res, ctx);
    if (!expand) {
      const { list: fList, totalRaw } = filterLiveHotels(res.hotels, ctx);
      const fTag = fmtLiveHotelFilterTag(ctx);
      if (isFilteredView && fList.length === 0) {
        slotEl.innerHTML = '';
        return;
      }
      const lbl = fTag
        ? `Google 호텔 '${fTag}' 자동 수집 보기 (${fList.length}곳)`
        : `Google 호텔 자동 수집 결과 보기 (${Math.min(10, totalRaw)}곳)`;
      const tStr = res._snap
        ? `확인 ${fmtShortMd(String(res.at || '').slice(0, 10)) || '최근'}${res.d1 ? ` · 표본 ${fmtShortMd(res.d1)}~${fmtShortMd(res.d2)}` : ''}`
        : `${fmtLiveTime(res.at)} 저장됨`;
      slotEl.innerHTML = `
        <button class="lp-setup-strip" type="button" data-lp-expand style="border-style:solid;border-color:rgba(16,185,129,.35);">
          <span style="min-width:0;">
            <span>⚡ ${esc(lbl)}</span>
            <span class="lp-strip-sub">${tStr} · 일치 숙소는 카드 가격에 자동 반영됨</span>
          </span>
          <span class="lp-strip-pill">열기 ▼</span>
        </button>
      `;
      const exBtn = slotEl.querySelector('[data-lp-expand]');
      if (exBtn) exBtn.onclick = () => hydrateLiveHotelsSlot(slotEl, ctx, { expand: true });
      return;
    }
    slotEl.innerHTML = renderLiveHotelsBoxHtml(res, ctx);
    bindLiveSlotCommon(slotEl);
    const colBtn = slotEl.querySelector('[data-lp-collapse]');
    if (colBtn) colBtn.onclick = () => hydrateLiveHotelsSlot(slotEl, ctx, { expand: false });
    const moreBtn = slotEl.querySelector('[data-lp-more]');
    if (moreBtn) {
      moreBtn.onclick = () => {
        const open = moreBtn.getAttribute('data-lp-more') === '1';
        slotEl.querySelectorAll('[data-lp-extra]').forEach((el) => { el.hidden = open; });
        const tot = slotEl.querySelectorAll('.lp-htl-card').length;
        const ext = slotEl.querySelectorAll('[data-lp-extra]').length;
        moreBtn.setAttribute('data-lp-more', open ? '0' : '1');
        moreBtn.textContent = open ? `Google 호텔 ${ext}곳 더 보기 (총 ${tot}곳)` : '접기 ▲';
      };
    }
    slotEl.querySelectorAll('[data-lp-plan]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        try {
          const st = JSON.parse(b.dataset.lpPlan);
          openAutoPlanModal(st.tp, st.id, '', 0, null, st);
        } catch (_) {}
      };
    });
    if (typeof ctx.onPlanWorldStay === 'function') {
      const { list } = filterLiveHotels(res.hotels, ctx);
      slotEl.querySelectorAll('[data-lp-wplan]').forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          const h = list[Number(b.dataset.lpWplan)];
          if (h) ctx.onPlanWorldStay(h);
        };
      });
    }
  }
  function renderLiveQuotaHtml(pace) {
    const sm = SERP_SNAP.meta || {};
    const sa = sm.account || {};
    const limit = pace.hasAcct ? pace.limit : (Number(sa.limit) || 250);
    const left = pace.hasAcct ? pace.left : (sa.left != null ? Number(sa.left) : null);
    const used = pace.hasAcct ? pace.used : (sa.used != null ? Number(sa.used) : null);
    const remPct = (limit > 0 && left != null) ? Math.max(0, Math.min(100, Math.round((left / limit) * 100))) : 100;
    const reserve = Number(sm.reserve) || LIVE_RESERVE;
    const cap = Number(sm.daily_cap) || 7;
    const barCls = (left != null && left <= 0) ? 'low' : (left != null && left <= reserve ? 'low' : (remPct <= 30 ? 'warn' : ''));
    const statusTxt = (left != null && left <= 0)
      ? `<span style="color:#fb7185;font-weight:900;">⛔ 월 한도 도달</span>`
      : ((left != null && left <= reserve)
        ? `<span style="color:#f59e0b;font-weight:900;">🛡️ 예비 보호 대기</span>`
        : `<span style="color:#10b981;font-weight:800;">✓ 자동 수집 가동</span>`);
    const remStr = left != null ? `${left.toLocaleString()} / ${limit.toLocaleString()}회 (${remPct}%)` : `월 ${limit}회`;
    const usedStr = used != null ? `사용 ${used.toLocaleString()}회` : '';
    const autoEps = [
      ['flights', '항공'], ['hotels', '숙소'], ['explore', '전세계탐색'], ['places', '구글맵·맛집'],
    ];
    const activeEps = new Set(pace.hasAcct ? getWorkerEndpoints() : (Array.isArray(sm.endpoints) ? sm.endpoints : getWorkerEndpoints()));
    const freeEpsList = [['yeogi', '여기어때 직행'], ['xotelo', 'Xotelo 멀티OTA']];
    const activeFree = new Set(getWorkerFreeEndpoints());
    const needsUpgrade = activeEps.size < autoEps.length || activeFree.size < freeEpsList.length;
    const nW = Number(sm.window_count) || Object.keys(SERP_SNAP.explore_by_date || {}).length;
    const nF = Number(sm.fare_count) || Object.keys(SERP_SNAP.flights || {}).length;
    const nP = Object.keys(SERP_SNAP.places || {}).length;
    const resetTxt = sa.next_reset ? `갱신 ${sa.next_reset.slice(5)}` : `매월 ${Number(sm.reset_day) || 17}일 갱신`;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <span>${statusTxt} · 무료 잔여 <strong>${remStr}</strong></span>
        <span style="font-size:10px;color:var(--muted);">${esc([usedStr, pace.plan || sa.plan || 'Free Plan'].filter(Boolean).join(' · '))}</span>
      </div>
      <div class="lp-quota-bar ${barCls}"><i style="width:${remPct}%;"></i></div>
      <div style="font-size:10.3px;color:var(--ink-2);display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;">
        <span>일 상한: <strong>시스템 자동 최대 ${cap}회/일</strong> (예비 ${reserve}회 보호)</span>
        <span style="color:var(--muted);">${esc(resetTxt)}</span>
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:3px;">
        최근 배치: <strong>${esc(sm.updated_at || '다음 07:13 KST 실행 예정')}</strong> · 항공 구간 ${nW}개 (운임 ${nF}건) · 맛집 ${nP}
      </div>
      <div class="lp-ep-row">
        ${autoEps.map(([k, lbl]) => `<span class="lp-ep-pill ${activeEps.has(k) ? '' : 'off'}">${activeEps.has(k) ? '✓' : '○'} ${lbl}</span>`).join('')}
        ${freeEpsList.map(([k, lbl]) => `<span class="lp-ep-pill ${activeFree.has(k) ? '' : 'off'}">${activeFree.has(k) ? '✓' : '○'} ${lbl} (0회)</span>`).join('')}
      </div>
      ${needsUpgrade ? `<div style="font-size:9.8px;color:#f59e0b;margin-top:4px;font-weight:700;">※ 선택일 무료 검증(여기어때·Xotelo · 0회 차감) 및 전세계탐색·구글맵 맛집 수집은 Cloudflare Worker <strong>v3.0</strong>(<code>worker/index.js</code>) 적용 시 자동 활성화됩니다.</div>` : ''}
      <div style="font-size:9.8px;color:var(--muted);margin-top:2px;">※ 앱 내 수동 차감 버튼은 모두 제거되었습니다. 잔여량 확인은 0회 차감입니다.</div>
    `;
  }

  // ===== Read-Only Extra SerpApi Hydrators (v5.4: snapshot/cache only, 0 user-triggered credits) =====
  async function openHotelDetailModal() {}
  async function openPlaceReviewsModal() {}
  async function hydrateLiveExploreSlot(slotEl, { dep = 'ICN', month = S.month, d1 = '', d2 = '' } = {}) {
    if (!slotEl) return;
    const mNum = Number(String(month || '').split('-')[1]) || 0;
    const params = (d1 && d2 && d2 > d1) ? { dep, d1, d2 } : { dep, month: String(mNum), dur: S.nights >= 6 ? '2' : '1' };
    const qs = new URLSearchParams(params);
    const cached = getLiveCachedEntry(`ep|${getLiveProxyUrl()}|/explore|${qs.toString()}`, LIVE_LAST_TTL_MS);
    const snap = SERP_SNAP.explore;
    const res = cached
      ? { ...cached.data, _cached: true }
      : (snap && Array.isArray(snap.destinations) && snap.destinations.length ? { ...snap, _cached: true, _snap: true } : null);
    if (!res) {
      slotEl.innerHTML = '';
      return;
    }
    const dests = (res.destinations || []).slice(0, 24);
    const md = fmtShortMd(String(res.at || '').slice(0, 10)) || '최근';
    slotEl.innerHTML = `
      <div class="lp-box">
        <div class="lp-head">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="lp-dot cached">🌍 Google Travel Explore (${dests.length}곳)</span>
            <span style="font-size:9.8px;color:var(--muted);">1인 왕복 · 자동 수집 ${esc(md)}</span>
          </div>
        </div>
        <div class="lp-exp-grid">
          ${dests.map((x, i) => `
            <button class="lp-exp-card" type="button" data-exp-idx="${i}">
              ${safeHttpUrl(x.thumb) ? `<img class="lp-exp-img" src="${esc(x.thumb)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
              <div style="font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(x.name)}${x.ap ? ` <span style="font-size:10px;color:var(--muted);">${esc(x.ap)}</span>` : ''}</div>
              <div style="font-size:9.8px;color:var(--muted);">${esc(x.country)}${x.stops === 0 ? ' · 직항' : ` · 경유${x.stops}`}</div>
              <div style="font-size:12.5px;font-weight:900;color:#10b981;">✈ ${x.flightPrice ? fmtKrw(x.flightPrice) : '-'}</div>
              ${x.hotelPrice ? `<div style="font-size:9.8px;color:var(--ink-2);">🏨 1박 약 ${fmtKrw(x.hotelPrice)}</div>` : ''}
              ${x.startDate ? `<div style="font-size:9.4px;color:var(--muted);">${fmtShortMd(x.startDate)}~${fmtShortMd(x.endDate)}</div>` : ''}
            </button>
          `).join('')}
        </div>
        <div style="font-size:9.6px;color:var(--muted);">※ 시스템 정기 자동 수집 표본입니다. 도시를 누르면 추천 숙소·맛집 화면으로 이동합니다.</div>
      </div>
    `;
    slotEl.querySelectorAll('[data-exp-idx]').forEach((b) => {
      b.onclick = () => {
        const x = dests[Number(b.dataset.expIdx)];
        if (!x) return;
        if (x.startDate && x.endDate && x.endDate > x.startDate) {
          S.date = x.startDate;
          S.nights = Math.min(10, Math.max(1, Math.round((Date.parse(`${x.endDate}T00:00:00Z`) - Date.parse(`${x.startDate}T00:00:00Z`)) / 86400000)));
          persist();
        }
        const core = OVS_CODES.find((cd) => cd === x.ap || (AIRPORT_MAP[cd] || CLIMATE[cd]?.airport) === x.ap || CLIMATE[cd]?.name === x.name);
        if (core) { openDetail('ovs', core, 'summary'); return; }
        const w = WORLD_INDEX.find((it) => !it.dom && ((x.ap && it.ap === x.ap) || it.name === x.name || (it.en && it.en.toLowerCase() === x.name.toLowerCase())));
        if (w) { openGlobalCityModal(w); return; }
        if (safeHttpUrl(x.link)) window.open(x.link, '_blank', 'noopener,noreferrer');
      };
    });
  }
  async function hydrateLivePlacesSlot(slotEl, { q, ll = '', kind = 'food', cityName = '', snapKey = '' }) {
    if (!slotEl) return;
    const params = ll ? { q, ll } : { q };
    const qs = new URLSearchParams(params);
    const cached = q ? getLiveCachedEntry(`ep|${getLiveProxyUrl()}|/places|${qs.toString()}`, LIVE_LAST_TTL_MS) : null;
    const snap = snapKey && SERP_SNAP.places ? SERP_SNAP.places[snapKey] : null;
    const res = cached
      ? { ...cached.data, _cached: true }
      : (snap && Array.isArray(snap.places) && snap.places.length ? { ...snap, _cached: true, _snap: true } : null);
    if (!res) {
      slotEl.innerHTML = '';
      return;
    }
    const list = (res.places || []).slice(0, 10);
    const md = fmtShortMd(String(res.at || '').slice(0, 10)) || '최근';
    slotEl.innerHTML = `
      <div class="lp-box">
        <div class="lp-head">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="lp-dot cached">🗺 Google Maps 자동 수집 (${list.length}곳)</span>
            <span style="font-size:9.8px;color:var(--muted);">확인 ${esc(md)}</span>
          </div>
        </div>
        ${list.map((p) => {
          const mUrl = safeHttpUrl(p.link, linkGoogleMap(`${p.title} ${cityName}`));
          const addP = esc(JSON.stringify({ cat: kind === 'food' ? 'food' : 'act', name: p.title, note: `${cityName} · ${[p.type, p.price, p.openState].filter(Boolean).join(' · ')}`, cost: 0, mapUrl: mUrl }));
          return `
            <div class="lp-plc-card">
              ${safeHttpUrl(p.thumb) ? `<img class="lp-plc-img" src="${esc(p.thumb)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
              <div style="flex:1;min-width:0;">
                <div style="font-size:12.2px;font-weight:800;line-height:1.25;">${esc(p.title)}</div>
                <div style="font-size:10px;color:var(--muted);margin-top:2px;display:flex;gap:5px;flex-wrap:wrap;">
                  ${p.rating ? `<span style="color:#f59e0b;font-weight:800;">★ ${p.rating.toFixed(1)} (${Number(p.reviews || 0).toLocaleString()})</span>` : ''}
                  ${p.type ? `<span>${esc(p.type)}</span>` : ''}
                  ${p.price ? `<span>${esc(p.price)}</span>` : ''}
                </div>
                ${p.address ? `<div style="font-size:9.8px;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📍 ${esc(p.address)}</div>` : ''}
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
                  <a class="mini-btn" href="${esc(mUrl)}" target="_blank" rel="noopener noreferrer">지도·리뷰 ↗</a>
                  <button class="mini-btn" type="button" data-add-plan="${addP}">+ 일정</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    bindLiveSlotCommon(slotEl);
  }
  async function hydrateLiveEventsSlot(slotEl, { q, cityName = '', when = 'date:month', snapKey = '' }) {
    if (!slotEl) return;
    const qs = new URLSearchParams({ q, when });
    const cached = q ? getLiveCachedEntry(`ep|${getLiveProxyUrl()}|/events|${qs.toString()}`, LIVE_LAST_TTL_MS) : null;
    const snap = snapKey && SERP_SNAP.events ? SERP_SNAP.events[snapKey] : null;
    const res = cached
      ? { ...cached.data, _cached: true }
      : (snap && Array.isArray(snap.events) && snap.events.length ? { ...snap, _cached: true, _snap: true } : null);
    if (!res) {
      slotEl.innerHTML = '';
      return;
    }
    const list = (res.events || []).slice(0, 10);
    const md = fmtShortMd(String(res.at || '').slice(0, 10)) || '최근';
    slotEl.innerHTML = `
      <div class="lp-box">
        <div class="lp-head">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="lp-dot cached">🎉 Google Events 자동 수집 (${list.length}건)</span>
            <span style="font-size:9.8px;color:var(--muted);">확인 ${esc(md)}</span>
          </div>
        </div>
        ${list.map((ev) => {
          const addP = esc(JSON.stringify({ cat: 'act', name: ev.title, note: `${cityName} · ${ev.when || ev.startDate} · ${ev.venue || ev.address}`, cost: 0, mapUrl: safeHttpUrl(ev.link, linkGoogleMap(`${ev.venue || ev.title} ${cityName}`)) }));
          return `
            <div class="lp-plc-card">
              ${safeHttpUrl(ev.thumb) ? `<img class="lp-plc-img" src="${esc(ev.thumb)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:800;line-height:1.25;">${esc(ev.title)}</div>
                <div style="font-size:10px;color:#10b981;font-weight:700;margin-top:2px;">📅 ${esc(ev.when || ev.startDate || '일정 확인')}</div>
                ${(ev.venue || ev.address) ? `<div style="font-size:9.8px;color:var(--muted);margin-top:1px;">📍 ${esc(ev.venue || ev.address)}</div>` : ''}
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
                  ${safeHttpUrl(ev.link) ? `<a class="mini-btn" href="${esc(ev.link)}" target="_blank" rel="noopener noreferrer">상세 ↗</a>` : ''}
                  ${(ev.tickets || []).slice(0, 1).map((t) => `<a class="mini-btn" href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">🎟 ${esc(t.src)}</a>`).join('')}
                  <button class="mini-btn" type="button" data-add-plan="${addP}">+ 일정</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    bindLiveSlotCommon(slotEl);
  }
  function bindSingleHotelCheckButtons() {}
  async function refreshLiveQuotaBox(quotaEl, urlOverride) {
    if (!quotaEl) return;
    const base = normProxyUrl(urlOverride) || getLiveProxyUrl();
    if (!base) {
      quotaEl.innerHTML = renderLiveQuotaHtml(getLivePace());
      return false;
    }
    const existing = getLiveAcctCached();
    if (existing && !urlOverride) {
      quotaEl.innerHTML = renderLiveQuotaHtml(getLivePace());
    } else {
      quotaEl.innerHTML = `<span style="color:var(--muted);">⏳ 연결 및 무료 잔여량 확인 중… (차감 0회)</span>`;
    }
    try {
      const { health, account } = await fetchLiveAccount(base);
      if (!document.body.contains(quotaEl)) return true;
      if (!health.hasKey || !account) {
        quotaEl.innerHTML = `<span style="color:#f59e0b;font-weight:800;">⚠️ Worker는 연결됐지만 Cloudflare Secret <code>SERPAPI_KEY</code>가 미등록 상태입니다.</span>`;
        return false;
      }
      quotaEl.innerHTML = renderLiveQuotaHtml(getLivePace());
      return true;
    } catch (err) {
      if (!document.body.contains(quotaEl)) return false;
      quotaEl.innerHTML = `<span style="color:#fb7185;font-weight:800;">✕ 연결 실패: ${esc(err?.message || '주소 또는 CORS 확인')}</span>`;
      return false;
    }
  }
  function bindLiveProxySettings() {
    const card = $('#liveProxyCard');
    if (!card) return;
    const quotaEl = $('#liveProxyQuota');
    if (quotaEl && getLiveProxyUrl()) refreshLiveQuotaBox(quotaEl);
  }

  function ccToFlag(cc) {
    const s = String(cc || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(s)) return '🌐';
    return String.fromCodePoint(0x1f1e6 + s.charCodeAt(0) - 65, 0x1f1e6 + s.charCodeAt(1) - 65);
  }
  function distKm(la1, ln1, la2, ln2) {
    if ([la1, ln1, la2, ln2].some((v) => typeof v !== 'number' || Number.isNaN(v))) return null;
    const R = 6371;
    const toR = (x) => (x * Math.PI) / 180;
    const dLa = toR(la2 - la1);
    const dLn = toR(ln2 - ln1);
    const a = Math.sin(dLa / 2) ** 2 + Math.cos(toR(la1)) * Math.cos(toR(la2)) * Math.sin(dLn / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function nearestAirport(lat, lng, cc) {
    if (String(cc || '').toUpperCase() === 'KR') return '';
    if (typeof lat !== 'number' || typeof lng !== 'number') return '';
    let bestAp = '';
    let bestD = 900;
    for (const c of Object.values(CLIMATE)) {
      if (!c || !c.airport || c.lat == null) continue;
      const d = distKm(lat, lng, c.lat, c.lng);
      if (d != null && d < bestD) { bestD = d; bestAp = c.airport; }
    }
    for (const w of WORLD_INDEX) {
      if (!w.ap || w.lat == null) continue;
      const d = distKm(lat, lng, w.lat, w.lng);
      if (d != null && d < bestD) { bestD = d; bestAp = w.ap; }
    }
    return bestD <= 450 ? bestAp : '';
  }
  const BAD_KO_SUM_RE = /다음을\s*(가리|의미|뜻)|다른\s*뜻은|다음\s*등을|다음과\s*같|동음이의|를\s*가리킨다|을\s*가리킨다|곤충의\s*한\s*종류|성씨이다/;
  function findWorldByName(nm, ap) {
    const clean = String(nm || '').replace(/\s*\([^)]*\)/g, '').split('·')[0].trim().toLowerCase();
    if (clean) {
      const exact = WORLD_INDEX.find((w) => {
        const wn = w.name.replace(/\s*\([^)]*\)/g, '').split('·')[0].trim().toLowerCase();
        const we = String(w.en || '').replace(/\s*\([^)]*\)/g, '').split('·')[0].trim().toLowerCase();
        return wn === clean || w.name.toLowerCase() === clean || we === clean;
      });
      if (exact) return exact;
    }
    if (ap) {
      const byAp = WORLD_INDEX.find((w) => w.ap && w.ap.toUpperCase() === String(ap).toUpperCase());
      if (byAp) return byAp;
    }
    return null;
  }
  function getWorldCity(id, obj) {
    if (id && WORLD_BY_ID.has(id)) return WORLD_BY_ID.get(id);
    if (obj && obj.id && WORLD_BY_ID.has(obj.id)) return WORLD_BY_ID.get(obj.id);
    if (obj && obj.name) {
      // Upgrade stale v4.7 wizResult or dyn fallback objects missing shard `sh` to full catalog entry
      if (!obj.sh) {
        const matched = findWorldByName(obj.name, obj.ap);
        if (matched) return matched;
      }
      const k = obj.id || id || `dyn:${obj.name}`;
      if (!obj.id) obj.id = k;
      if (!obj.flag) obj.flag = ccToFlag(obj.cc);
      WORLD_DYN.set(k, obj);
      return obj;
    }
    if (!id) return null;
    if (WORLD_DYN.has(id)) return WORLD_DYN.get(id);
    const byAp = WORLD_INDEX.find((w) => w.ap && w.ap === id);
    if (byAp) return byAp;
    return null;
  }
  function readWgLs() {
    try { return JSON.parse(localStorage.getItem(WG_LS_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function writeWgLs(id, rec) {
    try {
      const all = readWgLs();
      all[id] = { ts: Date.now(), rec };
      const keys = Object.keys(all);
      if (keys.length > 35) {
        keys.sort((a, b) => (all[a].ts || 0) - (all[b].ts || 0));
        for (const k of keys.slice(0, keys.length - 35)) delete all[k];
      }
      localStorage.setItem(WG_LS_KEY, JSON.stringify(all));
    } catch (_) {}
  }
  async function fetchJsonSafe(url, ms = 11000) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const r = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    } finally {
      if (t) clearTimeout(t);
    }
  }
  function cleanWikiJs(s, maxLen = 135) {
    if (!s) return '';
    let x = String(s)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\{\{[^{}]*\}\}/g, '')
      .replace(/\{\{[^{}]*\}\}/g, '')
      .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1')
      .replace(/\[https?:\/\/[^\s\]]+\]/g, '')
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
      .replace(/'''|''/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s·\-,;:]+|[\s·\-,;:]+$/g, '');
    if (x.length > maxLen) x = x.slice(0, maxLen - 1).replace(/\s+\S*$/, '').replace(/[.,;:\- ]+$/, '') + '…';
    return x;
  }
  function parseWvWikitextJs(wt, clat, clng) {
    const spots = [], foods = [], stays = [];
    if (!wt) return { sp: spots, fd: foods, st: stays };
    const secs = [];
    const hRe = /^(={2,3})\s*([^=\n]+?)\s*\1\s*$/gm;
    let hm;
    while ((hm = hRe.exec(wt)) !== null) secs.push({ p: hm.index, l: hm[1].length, t: hm[2].trim().toLowerCase() });
    const secAt = (pos) => {
      let h2 = '', h3 = '';
      for (const s of secs) {
        if (s.p > pos) break;
        if (s.l === 2) { h2 = s.t; h3 = ''; }
        else if (s.l === 3) h3 = s.t;
      }
      return [h2, h3];
    };
    const tierOf = (h3) => (/splurge|luxury|expensive|upscale/i.test(h3) ? 'L' : (/budget|cheap|backpacker|inexpensive/i.test(h3) ? 'V' : 'M'));
    const tRe = /\{\{\s*(see|do|eat|drink|sleep|listing|marker)\s*\|/gi;
    let tm;
    const n = wt.length;
    while ((tm = tRe.exec(wt)) !== null) {
      const tname = tm[1].toLowerCase();
      let i = tm.index + tm[0].length, depth = 2;
      while (i < n && depth > 0) {
        if (wt[i] === '{' && wt[i + 1] === '{') { depth += 2; i += 2; }
        else if (wt[i] === '}' && wt[i + 1] === '}') { depth -= 2; i += 2; }
        else i += 1;
      }
      if (depth !== 0) continue;
      const inner = wt.slice(tm.index + tm[0].length, i - 2);
      const params = {};
      let buf = '', bd = 0, cd = 0;
      const pushPart = (p) => {
        const eq = p.indexOf('=');
        if (eq > 0) params[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim();
      };
      for (let j = 0; j < inner.length; j++) {
        const c2 = inner.slice(j, j + 2);
        if (c2 === '[[') { bd++; buf += c2; j++; }
        else if (c2 === ']]' && bd > 0) { bd--; buf += c2; j++; }
        else if (c2 === '{{') { cd++; buf += c2; j++; }
        else if (c2 === '}}' && cd > 0) { cd--; buf += c2; j++; }
        else if (inner[j] === '|' && bd === 0 && cd === 0) { pushPart(buf); buf = ''; }
        else buf += inner[j];
      }
      pushPart(buf);
      const name = cleanWikiJs(params.name, 70);
      if (!name || name.length < 2) continue;
      const [h2, h3] = secAt(tm.index);
      if (/get in|get around|go next|get out|stay safe|cope|connect/.test(h2)) continue;
      const pt = (params.type || '').toLowerCase();
      let kind = '', sub = '';
      if (tname === 'see' || pt === 'see') { kind = 'sp'; sub = 'S'; }
      else if (tname === 'do' || pt === 'do') { kind = 'sp'; sub = 'D'; }
      else if (tname === 'eat' || tname === 'drink' || pt === 'eat' || pt === 'drink') { kind = 'fd'; sub = tierOf(h3); }
      else if (tname === 'sleep' || pt === 'sleep') { kind = 'st'; sub = tierOf(h3); }
      else if (h2.includes('see') || h2.includes('sight')) { kind = 'sp'; sub = 'S'; }
      else if (h2.includes('do') || h2.includes('activit')) { kind = 'sp'; sub = 'D'; }
      else if (h2.includes('eat') || h2.includes('drink')) { kind = 'fd'; sub = tierOf(h3); }
      else if (h2.includes('sleep') || h2.includes('stay')) { kind = 'st'; sub = tierOf(h3); }
      if (!kind) continue;
      const it = { n: name, t: sub };
      const alt = cleanWikiJs(params.alt, 40);
      if (alt && alt.toLowerCase() !== name.toLowerCase()) it.a = alt;
      const fla = parseFloat(params.lat || ''), fln = parseFloat(params.long || params.lon || '');
      if (!Number.isNaN(fla) && !Number.isNaN(fln)) {
        const dk = (typeof clat === 'number' && typeof clng === 'number') ? distKm(clat, clng, fla, fln) : 0;
        if (dk == null || dk <= 90) { it.la = Math.round(fla * 1e4) / 1e4; it.ln = Math.round(fln * 1e4) / 1e4; }
      }
      const d = cleanWikiJs(params.content, 130);
      if (d) it.d = d;
      const pr = cleanWikiJs(params.price, 26);
      if (pr) it.p = pr;
      const hr = cleanWikiJs(params.hours, 40);
      if (hr) it.h = hr;
      const ad = cleanWikiJs(params.address || params.directions, 58);
      if (ad) it.ad = ad;
      const u = (params.url || '').trim();
      if (/^https?:\/\/\S{4,140}$/.test(u)) it.u = u;
      if (kind === 'sp') spots.push(it);
      else if (kind === 'fd') foods.push(it);
      else stays.push(it);
    }
    const dedupe = (arr, lim) => {
      const m = new Map();
      for (const it of arr) {
        const k = it.n.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
        if (!k) continue;
        const sc = (it.la != null ? 3 : 0) + (it.d ? 2 : 0) + (it.p ? 1 : 0);
        if (!m.has(k) || sc > m.get(k).sc) m.set(k, { sc, it });
      }
      return [...m.values()].sort((a, b) => b.sc - a.sc).map((x) => x.it).slice(0, lim);
    };
    return { sp: dedupe(spots, 10), fd: dedupe(foods, 8), st: dedupe(stays, 10) };
  }
  async function loadWorldShard(sh) {
    if (!sh || location.protocol === 'file:') return null;
    if (wgShardCache.has(sh)) return wgShardCache.get(sh);
    if (wgShardInflight.has(sh)) return wgShardInflight.get(sh);
    const p = fetchJsonSafe(`./world_guides/${encodeURIComponent(sh)}.json`, 8000).then((d) => {
      const cmap = (d && d.cities) ? d.cities : {};
      wgShardCache.set(sh, cmap);
      wgShardInflight.delete(sh);
      return cmap;
    });
    wgShardInflight.set(sh, p);
    return p;
  }
  async function fetchLiveWorldGuide(g) {
    const cleanQ = String(g.en || g.name || '').replace(/\s*\([^)]*\)/g, '').split('·')[0].trim();
    if (g.lat == null || g.lng == null) {
      let gd = await fetchJsonSafe(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQ)}&count=1&language=ko`, 7000);
      if (!gd || !gd.results || !gd.results.length) {
        gd = await fetchJsonSafe(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQ)}&count=1&language=en`, 7000);
      }
      const hit = gd && gd.results && gd.results[0];
      if (hit) {
        g.lat = Math.round(hit.latitude * 1e4) / 1e4;
        g.lng = Math.round(hit.longitude * 1e4) / 1e4;
        if (!g.cc && hit.country_code) { g.cc = hit.country_code; g.flag = ccToFlag(hit.country_code); }
        if (!g.ctry && hit.country) g.ctry = hit.country;
        if (!g.dom && String(hit.country_code || '').toUpperCase() === 'KR') g.dom = 1;
        if (!g.ap && !g.dom) g.ap = nearestAirport(g.lat, g.lng, g.cc);
        WORLD_DYN.set(g.id, g);
      }
    }
    let wvTitle = g.wv || '';
    if (!wvTitle && g.lat != null && g.lng != null) {
      const wg = await fetchJsonSafe(`https://en.wikivoyage.org/w/api.php?action=query&list=geosearch&gscoord=${g.lat}|${g.lng}&gsradius=10000&gslimit=3&format=json&origin=*`, 8000);
      wvTitle = wg?.query?.geosearch?.[0]?.title || '';
    }
    if (!wvTitle) {
      const ws = await fetchJsonSafe(`https://en.wikivoyage.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&srlimit=1&format=json&origin=*`, 8000);
      wvTitle = ws?.query?.search?.[0]?.title || '';
    }
    let sp = [], fd = [], st = [], resolvedWv = wvTitle;
    if (wvTitle) {
      const wp = await fetchJsonSafe(`https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(wvTitle)}&prop=wikitext&redirects=1&format=json&origin=*`, 10000);
      const wt = wp?.parse?.wikitext?.['*'] || '';
      if (wp?.parse?.title) resolvedWv = wp.parse.title;
      if (wt) {
        const parsed = parseWvWikitextJs(wt, g.lat, g.lng);
        sp = parsed.sp; fd = parsed.fd; st = parsed.st;
        if (sp.length < 3 || fd.length < 2 || st.length < 2) {
          const chs = [];
          const rRe = new RegExp(`\\[\\[(${resolvedWv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^|\\]]+)`, 'g');
          let rm;
          while ((rm = rRe.exec(wt)) !== null && chs.length < 2) {
            const t = rm[1].split('#')[0].trim();
            if (!chs.includes(t)) chs.push(t);
          }
          for (const ch of chs) {
            const cp = await fetchJsonSafe(`https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(ch)}&prop=wikitext&redirects=1&format=json&origin=*`, 8000);
            const cwt = cp?.parse?.wikitext?.['*'] || '';
            if (!cwt) continue;
            const cRes = parseWvWikitextJs(cwt, g.lat, g.lng);
            sp = sp.concat(cRes.sp).slice(0, 10);
            fd = fd.concat(cRes.fd).slice(0, 8);
            st = st.concat(cRes.st).slice(0, 10);
          }
        }
      }
    }
    // Korean Wikipedia intro + nearby landmarks
    const koBase = String(g.name || '').replace(/\s*\([^)]*\)/g, '').split('·')[0].trim();
    let sum = '';
    const ks = [];
    const koIntro = await fetchJsonSafe(`https://ko.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=2&redirects=1&titles=${encodeURIComponent(koBase)}&format=json&origin=*`, 7000);
    const kPages = koIntro?.query?.pages || {};
    for (const [pid, po] of Object.entries(kPages)) {
      if (pid === '-1') continue;
      const ext = String(po.extract || '').replace(/\s+/g, ' ').trim();
      if (ext.length >= 20 && !BAD_KO_SUM_RE.test(ext)) {
        sum = ext.length > 160 ? ext.slice(0, 159).replace(/\s+\S*$/, '') + '…' : ext;
        break;
      }
    }
    if (g.lat != null && g.lng != null) {
      const kGeo = await fetchJsonSafe(`https://ko.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${g.lat}|${g.lng}&gsradius=${g.dom ? 10000 : 8000}&gslimit=14&format=json&origin=*`, 7000);
      const skipRe = /(시청|구청|군청|초등학교|중학교|고등학교|대학교|병원|선거구|전투|역|공항|구|동|읍|면|리|군|시)$/;
      for (const h of (kGeo?.query?.geosearch || [])) {
        const t = String(h.title || '').trim();
        if (!t || t === koBase || t.length > 34 || skipRe.test(t)) continue;
        ks.push({ n: t, la: Math.round(h.lat * 1e4) / 1e4, ln: Math.round(h.lon * 1e4) / 1e4 });
        if (ks.length >= 6) break;
      }
    }
    const badPoiRe = /dog\s*meat|보신탕|개고기|영양탕|love\s*hotel|러브호텔|casino|카지노|병원|학교|주차장|편의점|gs25|cu$|세븐일레븐/i;
    const mergePoi = (base, extra, lim) => {
      const seen = new Set(base.map((x) => String(x.n || '').toLowerCase().replace(/[^a-z0-9가-힣ぁ-んァ-ン一-龥]/g, '')));
      const out = [...base];
      for (const it of extra) {
        const nk = String(it.n || '').toLowerCase().replace(/[^a-z0-9가-힣ぁ-んァ-ン一-龥]/g, '');
        if (!nk || seen.has(nk) || badPoiRe.test(it.n || '')) continue;
        seen.add(nk);
        out.push(it);
        if (out.length >= lim) break;
      }
      return out;
    };
    // For Japan, also try ja.wikivoyage when English Wikivoyage has sparse listings
    if (String(g.cc || '').toUpperCase() === 'JP' && g.lat != null && g.lng != null && (st.length < 3 || fd.length < 4)) {
      const jg = await fetchJsonSafe(`https://ja.wikivoyage.org/w/api.php?action=query&list=geosearch&gscoord=${g.lat}|${g.lng}&gsradius=10000&gslimit=2&format=json&origin=*`, 7000);
      for (const jh of (jg?.query?.geosearch || [])) {
        const jp = await fetchJsonSafe(`https://ja.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(jh.title)}&prop=wikitext&redirects=1&format=json&origin=*`, 8000);
        const jwt = jp?.parse?.wikitext?.['*'] || '';
        if (!jwt) continue;
        const jr = parseWvWikitextJs(jwt, g.lat, g.lng);
        st = mergePoi(st, jr.st, 10);
        fd = mergePoi(fd, jr.fd, 8);
      }
    }
    // Check nearby bundled core city (within 22km) to enrich sub-regions/neighboring towns instantly
    if (g.lat != null && g.lng != null && (st.length < 3 || fd.length < 4)) {
      if (g.dom) {
        let bestDk = '', bestKm = 22;
        for (const [dk, dc] of Object.entries(DOM_COORDS)) {
          const km = distKm(g.lat, g.lng, dc.lat, dc.lng);
          if (km != null && km < bestKm) { bestKm = km; bestDk = dk; }
        }
        if (bestDk) {
          const curSt = getDomesticStayCurated(bestDk);
          const nearSt = [...(curSt.luxury || []), ...(curSt.unique || []), ...getDomesticStays(bestDk)].map((x) => ({
            n: x.name, t: (curSt.luxury || []).includes(x) ? 'L' : (x.price && x.price < 110000 ? 'V' : 'M'),
            d: `${bestDk} 인근 (${x.area || x.loc || ''}) ${x.desc || ''}`.trim().slice(0, 100),
            p: x.price ? `참고 1박 ${fmtMan(x.price)}` : '',
          }));
          const nearFd = [...getDomesticFoodCurated(bestDk).map((x) => ({
            n: x.name, t: classifyFoodTier(x) === 3 ? 'L' : (classifyFoodTier(x) === 1 ? 'V' : 'M'),
            d: `${bestDk} · ${x.menu || x.badge || ''}`.slice(0, 100), ad: x.area || bestDk,
          })), ...getDomesticFoods(bestDk).map((x) => ({
            n: x.place?.title || '', t: x.stats?.price_median >= 25000 ? 'L' : 'V',
            d: `${bestDk} · ${x.keyword || x.place?.category || ''}`.slice(0, 100), ad: x.place?.road_address || bestDk,
          }))];
          st = mergePoi(st, nearSt, 8);
          fd = mergePoi(fd, nearFd, 8);
        }
      } else {
        let bestCode = '', bestKm = 25;
        for (const cd of OVS_CODES) {
          const c = CLIMATE[cd];
          const km = c ? distKm(g.lat, g.lng, c.lat, c.lng) : null;
          if (km != null && km < bestKm) { bestKm = km; bestCode = cd; }
        }
        if (bestCode) {
          const cn = CLIMATE[bestCode]?.name || bestCode;
          const usdKrw = FX.rates.KRW || 1340.71;
          const nearSt = (OVS_HOTELS[bestCode] || []).slice(0, 8).map((x) => ({
            n: x.name, t: x.tier === 'luxury' ? 'L' : (x.tier === 'value' ? 'V' : 'M'),
            d: `${cn} 인근 · ${x.type || '호텔'}${x.rating ? ` ★${x.rating}` : ''}`,
            p: x.min_usd ? `참고 1박 ${fmtMan(Math.round((x.min_usd * usdKrw) / 100) * 100)}` : '',
          }));
          const nearFd = ((D.ovs_food && D.ovs_food[bestCode]) || []).map((x) => ({
            n: x.name, a: x.local || '', t: classifyFoodTier(x) === 3 ? 'L' : (classifyFoodTier(x) === 1 ? 'V' : 'M'),
            d: `${cn} · ${x.menu || x.cat || ''}`.slice(0, 100), ad: x.area || cn,
          }));
          st = mergePoi(st, nearSt, 8);
          fd = mergePoi(fd, nearFd, 8);
        }
      }
    }
    // Free OpenStreetMap Nominatim bounded viewbox fallback when still sparse (0 SerpApi credits, cached 7d)
    if (g.lat != null && g.lng != null && (st.length < 3 || fd.length < 4)) {
      const dl = g.dom ? 0.1 : 0.06;
      const vb = `${(g.lng - dl).toFixed(4)},${(g.lat + dl).toFixed(4)},${(g.lng + dl).toFixed(4)},${(g.lat - dl).toFixed(4)}`;
      if (st.length < 3) {
        const rows = await fetchJsonSafe(`https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&bounded=1&viewbox=${vb}&limit=8&q=${encodeURIComponent(g.dom ? '호텔' : 'hotel')}`, 7000);
        if (Array.isArray(rows)) {
          const mapped = rows.filter((r) => r.category === 'tourism' && r.name).map((r) => ({
            n: String(r.name).slice(0, 64), t: /resort|리조트|grand|그랜드|hilton|marriott|신라|롯데/i.test(r.name) ? 'L' : (/hostel|motel|게스트/i.test(r.name) ? 'V' : 'M'),
            la: Math.round(Number(r.lat) * 1e4) / 1e4, ln: Math.round(Number(r.lon) * 1e4) / 1e4,
            d: `${r.type || '숙소'} (OpenStreetMap)`, ad: r.address?.road || r.address?.suburb || '', s: 'osm',
          }));
          st = mergePoi(st, mapped, 8);
        }
      }
      if (fd.length < 4) {
        const rows = await fetchJsonSafe(`https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&bounded=1&viewbox=${vb}&limit=8&q=restaurant`, 7000);
        if (Array.isArray(rows)) {
          const mapped = rows.filter((r) => r.category === 'amenity' && r.name).map((r) => ({
            n: String(r.name).slice(0, 64), t: r.type === 'fast_food' || r.type === 'cafe' ? 'V' : 'M',
            la: Math.round(Number(r.lat) * 1e4) / 1e4, ln: Math.round(Number(r.lon) * 1e4) / 1e4,
            d: `${r.extratags?.cuisine ? String(r.extratags.cuisine).replace(/;/g, ' · ') : '음식점'} (OpenStreetMap)`,
            h: r.extratags?.opening_hours ? String(r.extratags.opening_hours).slice(0, 40) : '',
            ad: r.address?.road || r.address?.suburb || '', s: 'osm',
          }));
          fd = mergePoi(fd, mapped, 8);
        }
      }
    }
    return { wv: resolvedWv || '', sum, ks, sp, fd, st, live: true };
  }
  async function loadWorldGuide(g) {
    if (!g || !g.id) return { sp: [], fd: [], st: [], ks: [] };
    if (wgGuideCache.has(g.id)) return wgGuideCache.get(g.id);
    if (wgGuideInflight.has(g.id)) return wgGuideInflight.get(g.id);
    const p = (async () => {
      if (g.sh) {
        const shard = await loadWorldShard(g.sh);
        if (shard && shard[g.id]) {
          const rec = shard[g.id];
          if ((rec.sp && rec.sp.length) || (rec.fd && rec.fd.length) || (rec.st && rec.st.length) || (rec.ks && rec.ks.length)) {
            wgGuideCache.set(g.id, rec);
            wgGuideInflight.delete(g.id);
            return rec;
          }
        }
      }
      const ls = readWgLs();
      if (ls[g.id] && Date.now() - (ls[g.id].ts || 0) < WG_TTL_MS && ls[g.id].rec) {
        wgGuideCache.set(g.id, ls[g.id].rec);
        wgGuideInflight.delete(g.id);
        return ls[g.id].rec;
      }
      const liveRec = await fetchLiveWorldGuide(g);
      wgGuideCache.set(g.id, liveRec);
      if (liveRec.sp.length || liveRec.fd.length || liveRec.st.length || liveRec.ks.length || liveRec.sum) {
        writeWgLs(g.id, liveRec);
      }
      wgGuideInflight.delete(g.id);
      return liveRec;
    })();
    wgGuideInflight.set(g.id, p);
    return p;
  }
  async function searchGlobalGeo(q) {
    const k = q.trim().toLowerCase();
    if (k.length < 2) return [];
    if (geoSearchCache.has(k)) return geoSearchCache.get(k);
    const d = await fetchJsonSafe(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=8&language=ko`, 6000);
    const out = [];
    const seen = new Set();
    for (const r of (d?.results || [])) {
      if (!r || !r.name || r.latitude == null) continue;
      const fc = String(r.feature_code || '');
      if (fc === 'PCLI' || fc === 'CONT') continue;
      const cleanN = r.name.replace(/\s*(국제공항|공항|International Airport|Airport)$/i, '').trim();
      const key = `${cleanN.toLowerCase()}:${r.country_code || ''}`;
      if (!cleanN || seen.has(key)) continue;
      seen.add(key);
      const isKr = String(r.country_code || '').toUpperCase() === 'KR';
      const obj = {
        id: `geo_${r.id}`,
        name: cleanN,
        en: cleanN,
        ctry: r.country || r.country_code || '',
        reg: r.country || '글로벌',
        cc: r.country_code || '',
        flag: ccToFlag(r.country_code),
        ap: nearestAirport(r.latitude, r.longitude, r.country_code),
        lat: Math.round(r.latitude * 1e4) / 1e4,
        lng: Math.round(r.longitude * 1e4) / 1e4,
        kw: `${r.admin1 || ''} ${r.country || ''}`,
        th: ['relax', 'act'],
        tag: `${[r.admin1, r.country].filter(Boolean).join(' · ') || '전 세계 실시간 검색 여행지'}`,
        dom: isKr ? 1 : 0,
        isGeo: true,
      };
      out.push(obj);
      if (out.length >= 6) break;
    }
    geoSearchCache.set(k, out);
    return out;
  }
  function computeWorldAiPick(g, guide) {
    const theme = (typeof WIZ !== 'undefined' && WIZ.theme) || 'relax';
    const wallet = (typeof WIZ !== 'undefined' && WIZ.wallet) || 'normal';
    const prefTier = (wallet === 'rich' || theme === 'hocance') ? 'L' : (wallet === 'save' ? 'V' : 'M');
    const stays = (guide && guide.st) || [];
    const foods = (guide && guide.fd) || [];
    const spots = (guide && guide.sp) || [];
    const ks = (guide && guide.ks) || [];
    const pickStay = stays.find((s) => s.t === prefTier) || stays[0] || null;
    const pickFoods = [...foods].sort((a, b) => (b.t === prefTier ? 1 : 0) - (a.t === prefTier ? 1 : 0)).slice(0, 2);
    const pickSpots = spots.length ? spots.slice(0, 2) : ks.slice(0, 2).map((x) => ({ n: x.n, la: x.la, ln: x.ln, t: 'S' }));
    const thArr = Array.isArray(g.th) ? g.th : [];
    const thMatch = thArr.includes(theme);
    let score = thMatch ? (thArr[0] === theme ? 88 : 82) : 72;
    if (spots.length >= 4 && foods.length >= 3 && stays.length >= 3) score += 6;
    else if (spots.length || ks.length) score += 2;
    const tierKo = prefTier === 'L' ? '💎 고오오급' : (prefTier === 'V' ? '💰 가성비' : '✨ 추천·중급');
    const thKo = { relax: '힐링·휴양', act: '액티비티', fest: '축제·야경', food: '미식·맛집', hocance: '호캉스' }[theme] || '맞춤';
    const reason = pickStay
      ? `${thKo} 취향 기준 ${tierKo} 숙소(${pickStay.n})와 핵심 좌표 기반 동선을 우선 매칭했어요.`
      : `${g.name}의 대표 명소와 ${thKo} 포인트를 기준으로 동선을 구성했습니다.`;
    return {
      score: Math.min(96, score),
      prefTier,
      tierKo,
      thKo,
      pickStay,
      pickFoods,
      pickSpots,
      reason,
      pickFoodSet: new Set(pickFoods.map((x) => x.n)),
      pickSpotSet: new Set(pickSpots.map((x) => x.n)),
    };
  }
  function orderByNearest(items, startLa, startLn) {
    if (!items.length || typeof startLa !== 'number' || typeof startLn !== 'number') return [...items];
    const withC = items.filter((x) => typeof x.la === 'number' && typeof x.ln === 'number');
    const noC = items.filter((x) => typeof x.la !== 'number' || typeof x.ln !== 'number');
    const out = [];
    let cLa = startLa, cLn = startLn;
    const rem = [...withC];
    while (rem.length) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < rem.length; i++) {
        const d = distKm(cLa, cLn, rem[i].la, rem[i].ln);
        if (d != null && d < bd) { bd = d; bi = i; }
      }
      const next = rem.splice(bi, 1)[0];
      out.push(next);
      cLa = next.la; cLn = next.ln;
    }
    return out.concat(noC);
  }
  function buildWorldRoute(g, guide, days, presetStay) {
    const nDays = Math.max(1, Math.min(7, Number(days) || 3));
    const ai = computeWorldAiPick(g, guide);
    const stay = presetStay || ai.pickStay;
    const baseLa = stay?.la ?? g.lat;
    const baseLn = stay?.ln ?? g.lng;
    const rawSpots = ((guide && guide.sp) || []).length
      ? [...guide.sp]
      : ((guide && guide.ks) || []).map((k) => ({ n: k.n, la: k.la, ln: k.ln, t: 'S', d: '한국어 위키백과 주변 명소' }));
    const spots = orderByNearest(rawSpots, baseLa, baseLn);
    const foods = orderByNearest([...((guide && guide.fd) || [])], baseLa, baseLn);
    let si = 0, fi = 0;
    const nextSpot = () => (spots.length ? spots[si++ % spots.length] : null);
    const nextFood = () => (foods.length ? foods[fi++ % foods.length] : null);
    const usedSpot = () => (si < spots.length ? spots[si++] : null);
    const usedFood = () => (fi < foods.length ? foods[fi++] : null);
    const planDays = [];
    for (let d = 1; d <= nDays; d++) {
      const steps = [];
      const isFirst = d === 1;
      const isLast = d === nDays;
      if (isFirst) {
        steps.push({ time: '11:00', cat: 'flight', n: g.dom ? `${g.name} 도착` : `${g.name}${g.ap ? `(${g.ap})` : ''} 도착`, d: g.dom ? 'KTX·자차·터미널 이동' : '공항 → 시내 이동 및 짐 보관', la: g.lat, ln: g.lng });
        const s1 = usedSpot() || nextSpot();
        if (s1) steps.push({ time: '13:30', cat: 'act', ...s1 });
        if (stay) steps.push({ time: '15:30', cat: 'stay', n: `${stay.n} 체크인`, rawName: stay.n, d: stay.d || '숙소 휴식 및 짐 정리', la: stay.la, ln: stay.ln });
        const s2 = usedSpot();
        if (s2) steps.push({ time: '17:00', cat: 'act', ...s2 });
        const f1 = usedFood() || nextFood();
        if (f1) steps.push({ time: '19:00', cat: 'food', ...f1 });
      } else if (isLast) {
        const s1 = usedSpot();
        if (s1) steps.push({ time: '10:00', cat: 'act', ...s1 });
        if (stay) steps.push({ time: '11:30', cat: 'stay', n: `${stay.n} 체크아웃`, rawName: stay.n, d: '짐 보관 후 마지막 일정', la: stay.la, ln: stay.ln });
        const f1 = usedFood();
        if (f1) steps.push({ time: '12:30', cat: 'food', ...f1 });
        steps.push({ time: '15:00', cat: 'flight', n: g.dom ? `${g.name} 출발 · 귀가` : `${g.name} → 귀국`, d: g.dom ? '교통편 확인 후 복귀' : '출발 3시간 전 공항 도착 권장', la: g.lat, ln: g.lng });
      } else {
        const s1 = usedSpot() || (spots.length > 2 ? nextSpot() : null);
        if (s1) steps.push({ time: '09:30', cat: 'act', ...s1 });
        const f1 = usedFood() || (foods.length > 1 ? nextFood() : null);
        if (f1) steps.push({ time: '12:30', cat: 'food', ...f1 });
        const s2 = usedSpot();
        if (s2) steps.push({ time: '14:30', cat: 'act', ...s2 });
        const s3 = usedSpot();
        if (s3) steps.push({ time: '17:00', cat: 'act', ...s3 });
        const f2 = usedFood();
        if (f2) steps.push({ time: '19:00', cat: 'food', ...f2 });
        if (steps.length < 2) {
          steps.push({ time: '10:30', cat: 'act', n: `${g.name} 자유 탐색 · 카페`, d: g.dom ? '네이버지도에서 주변 명소 탐색' : '구글맵에서 주변 명소·카페 탐색', la: g.lat, ln: g.lng });
        }
      }
      planDays.push({ day: d, steps });
    }
    return { stay, days: planDays, ai };
  }
  function saveWorldPlanToVault(g, guide, presetStay = null) {
    const { d1 } = defaultDatesForMonth(S.month);
    const start = S.date || d1;
    const end = addDays(start, S.nights);
    const totalDays = S.nights + 1;
    const isDom = !!g.dom;
    const qCity = `${String(g.en || g.name).replace(/\s*\([^)]*\)/g, '')} ${g.ctry || ''}`.trim();
    const { stay, days } = buildWorldRoute(g, guide, Math.min(totalDays, 7), presetStay);
    const items = [];
    let seq = 1;
    for (const dy of days) {
      for (const st of dy.steps) {
        const mapQ = st.rawName ? `${st.rawName} ${g.en || g.name}` : (st.la != null ? `${st.la},${st.ln}` : `${st.n} ${g.en || g.name}`);
        let mapUrl = isDom ? linkNaverMap(`${g.name} ${st.rawName || st.n}`) : linkGoogleMap(mapQ);
        if (st.cat === 'flight' && !isDom && g.ap && dy.day === 1) mapUrl = linkNaverFlights(g.ap, start, end);
        if (st.cat === 'stay' && st.rawName) mapUrl = linkBooking(`${st.rawName} ${qCity}`, start, end, S.pax);
        items.push({
          id: `wg_${Date.now()}_${seq++}`,
          day: dy.day,
          time: st.time,
          cat: st.cat,
          name: st.n,
          note: `${st.d ? st.d.slice(0, 90) + ' · ' : ''}${st.p ? `참고 ${st.p} · ` : ''}실시간 조회`,
          cost: 0,
          mapUrl,
        });
      }
    }
    if (totalDays > 7) {
      for (let d = 8; d <= totalDays; d++) {
        items.push({
          id: `wg_${Date.now()}_${seq++}`,
          day: d,
          time: d === totalDays ? '15:00' : '10:30',
          cat: d === totalDays ? 'flight' : 'act',
          name: d === totalDays ? `${g.name} → 귀국` : `${g.name} 자유 일정`,
          note: '실시간 조회',
          cost: 0,
          mapUrl: isDom ? linkNaverMap(g.name) : linkGoogleMap(qCity),
        });
      }
    }
    const newPlan = {
      title: `${g.flag || '🌏'} ${g.name} ${S.nights}박 ${totalDays}일${presetStay ? ' (숙소기준)' : ''}`,
      dest: g.name,
      days: totalDays,
      date: start,
      items,
      meta: { tp: isDom ? 'dom' : 'ovs', id: g.id, date: start, nights: S.nights, pax: S.pax, style: presetStay?.t === 'L' ? 'luxury' : 'value', stayMode: 'single', isGlobal: true, stayName: stay?.n || '' },
    };
    upsertSavedPlan(newPlan, { setActive: true, idOverride: `global:${g.id}:${start}:${S.nights}` });
    S.planExpandedId = S.activePlanId;
    S.date = start;
    persist();
    updateHeaderBadges();
    if (S.detail) S.detail.fromWiz = false;
    closeModal();
    closeDetail();
    closeOnboard();
    S.tab = 'plan';
    S.planView = 'detail';
    renderMain();
    showToast(`✨ ${g.name} ${totalDays}일 맞춤 동선(${items.length}건)이 내 일정에 저장됐습니다!`);
  }
  function openGlobalCityModal(g, opts = {}) {
    if (!g) return;
    const city = getWorldCity(g.id || g.ap, g);
    if (!city) return;
    const fromWiz = opts.fromWiz != null ? !!opts.fromWiz : $('#onboardOverlay')?.classList.contains('open');
    closeModal();
    if ($('#onboardOverlay')?.classList.contains('open')) closeOnboard();
    openDetail('world', city.id, opts.subtab || 'overview', { worldObj: city, fromWiz, hiFood: opts.hiFood || '' });
  }
  function renderWorldDetail(id, subtab) {
    const g = getWorldCity(id, S.detail?.worldObj);
    if (!g) { closeDetail(); return; }
    const heroEl = $('#detailHero');
    const tabsEl = $('#detailSubtabs');
    const bodyEl = $('#detailBody');
    const isDom = !!g.dom;
    const grad = WORLD_GRAD[g.sh] || (isDom ? WORLD_GRAD.kr : WORLD_GRAD.eu_s);
    const savedFlag = isCitySaved('world', g.id);
    const { d1 } = defaultDatesForMonth(S.month);
    const start = S.date || d1;
    const end = addDays(start, S.nights);
    const days = S.nights + 1;
    const ap = g.ap || '';
    const qEn = `${String(g.en || g.name).replace(/\s*\([^)]*\)/g, '')} ${g.ctry || ''}`.trim();
    const qKo = `${String(g.name).replace(/\s*\([^)]*\)/g, '')} ${g.ctry || ''}`.trim();
    const guide = wgGuideCache.get(g.id) || null;
    const loading = !guide;
    const sp = guide?.sp || [];
    const fd = guide?.fd || [];
    const st = guide?.st || [];
    const ks = guide?.ks || [];
    const ai = computeWorldAiPick(g, guide || {});
    const totalSpots = sp.length || ks.length;
    const tierLbl = (t) => (t === 'L' ? '💎 고오오급' : (t === 'V' ? '💰 가성비' : '✨ 추천·중급'));
    const mapFor = (label, la, ln) => isDom
      ? linkNaverMap(`${g.name} ${label}`)
      : (la != null && ln != null ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${label}`)}&center=${la},${ln}` : linkGoogleMap(`${label} ${g.en || g.name}`));

    heroEl.style.background = `linear-gradient(145deg, ${grad[0]}, ${grad[1]})`;
    heroEl.innerHTML = `
      <div class="detail-hero-inner">
        <div class="detail-nav">
          <button class="detail-back" id="btnCloseDetail" type="button">${S.detail?.fromWiz ? '← 추천 TOP 5' : '← 뒤로'}</button>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge" style="background:rgba(15,23,42,.42);color:#fff;border-color:rgba(255,255,255,.22);font-size:10px;">${isDom ? '국내 확장' : '글로벌 가이드'}</span>
            <button class="detail-back" id="btnDetailSave" type="button">${savedFlag ? '♥ 찜됨' : '♡ 찜'}</button>
          </div>
        </div>
        <div class="detail-hero-title">
          <div style="min-width:0;">
            <h1>${g.flag || '🌏'} ${esc(g.name)} <span style="font-size:13px;font-weight:600;opacity:.88;">${esc(g.ctry || '')}${ap ? ` · ${ap}` : ''}</span></h1>
            <p>“${esc(g.tag || `${g.name} 추천 숙소·맛집·동선`)}”</p>
          </div>
          <div style="text-align:right;flex:none;">
            <div style="font-size:10px;opacity:.85;">✦ AI 매칭</div>
            <div style="font-size:18px;font-weight:900;color:#fde68a;">${ai.score}점</div>
          </div>
        </div>
        <button class="ai-plan-cta" id="btnWorldAutoPlan" type="button">
          <span class="ai-plan-cta-main">
            <span class="ai-plan-cta-title">✨ ${esc(g.name)} ${S.nights}박 ${days}일 자동 일정</span>
            <span class="ai-plan-cta-sub">${loading ? '숙소·맛집·명소 불러오는 중…' : `숙소 ${st.length} · 맛집 ${fd.length} · 명소 ${totalSpots} 기반 최적 동선`}</span>
          </span>
          <span class="ai-plan-cta-pill">AI가 다 해주는 코스 →</span>
        </button>
      </div>
    `;

    const tabs = [
      { k: 'overview', l: '📋 전체' },
      { k: 'stay', l: `🏨 숙소${loading ? '' : `(${st.length})`}` },
      { k: 'food', l: `🍜 맛집${loading ? '' : `(${fd.length})`}` },
      { k: 'spot', l: `⭐ 명소${loading ? '' : `(${totalSpots})`}` },
    ];
    const activeTab = tabs.some((t) => t.k === subtab) ? subtab : 'overview';
    if (S.detail) S.detail.subtab = activeTab;
    tabsEl.innerHTML = tabs.map((t) => `<button class="subtab wg-tab ${activeTab === t.k ? 'active' : ''}" data-subtab="${t.k}" type="button">${t.l}</button>`).join('');

    const stayBookLinks = (name) => isDom ? `
      <a class="btn sm primary" href="${linkYeogi('', start, end, S.pax)}" target="_blank" rel="noopener noreferrer">여기어때 ↗</a>
      <a class="btn sm soft" href="${linkNaverMap(`${g.name} ${name}`)}" target="_blank" rel="noopener noreferrer">네이버지도 ↗</a>
      <a class="btn sm" href="${linkBooking(`${name} ${g.name}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
    ` : `
      <a class="btn sm primary" href="${linkBooking(`${name} ${qEn}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
      <a class="btn sm soft" href="${linkTripCom(`${name} ${qEn}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Trip.com ↗</a>
      <a class="btn sm" href="${linkGoogleHotels(`${name} ${qEn}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer" title="열린 페이지에서 날짜 재확인">Google 호텔 ↗</a>
    `;

    const renderStayCard = (s, origIdx) => {
      const isPick = ai.pickStay && ai.pickStay.n === s.n;
      const km = distKm(g.lat, g.lng, s.la, s.ln);
      const lastH = getLastKnownHotelPrice(s.n);
      const pxBadge = lastH
        ? `<span class="badge good" style="font-size:9.5px;" data-live-badge>확인 1박 ${fmtKrw(lastH.pn)} (${esc(lastH.at)})</span>`
        : (s.p
          ? `<span class="badge" style="font-size:9.5px;" data-live-badge>참고 ${esc(String(s.p).slice(0, 26))}</span>`
          : `<span class="badge" style="font-size:9.5px;" data-live-badge>가격 미확인</span>`);
      const onePayload = esc(JSON.stringify({ name: s.n, q: `${s.n} ${g.name}`, d1: start, d2: end, pax: S.pax, cityName: g.name }));
      return `
        <div class="wg-poi-card ${isPick ? 'is-pick' : ''}" data-live-hname="${esc(s.n)}">
          <div class="wg-poi-head">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px;">
                ${isPick ? `<span class="no1-crown" style="font-size:9px;padding:1px 6px 1px 2px;"><em class="no1-ai-tag" style="font-size:8px;">✦ AI PICK</em> 추천</span>` : ''}
                <span class="badge ${s.t === 'L' ? 'gold' : (s.t === 'V' ? 'good' : 'brand')}" style="font-size:9.8px;">${tierLbl(s.t)}</span>
                ${pxBadge}
                ${km != null ? `<span style="font-size:10px;color:var(--muted);">중심 ${km.toFixed(1)}km</span>` : ''}
              </div>
              <div class="wg-poi-title">${esc(s.n)}</div>
              ${s.a ? `<div class="wg-poi-alt">${esc(s.a)}</div>` : ''}
            </div>
            ${navIcoHtml(mapFor(s.n, s.la, s.ln), isDom, s.n)}
          </div>
          ${s.d ? `<div class="wg-poi-desc">${esc(s.d)}</div>` : ''}
          ${s.p && !lastH ? `<div style="font-size:10px;color:var(--muted);">※ Wikivoyage 기록 참고: ${esc(s.p)}</div>` : ''}
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:2px;">
            <button class="btn sm primary" type="button" data-wstay-plan="${origIdx}">✨ 이 숙소로 일정</button>
            <a class="btn sm soft" href="${isDom ? `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(s.n)}&checkIn=${start}&checkOut=${end}&personal=${S.pax}` : linkBooking(`${s.n} ${qEn}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">${isDom ? '여기어때 ↗' : 'Booking ↗'}</a>
            ${isDom ? `<a class="btn sm" href="${linkBooking(`${s.n} ${g.name}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Booking ↗</a>` : `<a class="btn sm" href="${linkTripCom(`${s.n} ${qEn}`, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Trip.com ↗</a>`}
          </div>
        </div>
      `;
    };
    const renderFoodCard = (f, idx) => {
      const isPick = ai.pickFoodSet.has(f.n);
      const km = distKm(g.lat, g.lng, f.la, f.ln);
      const cLbl = FOOD_CUISINE_MAP.get(inferFoodCuisine(f)) || '';
      const isHi = S.detail?.hiFood && S.detail.hiFood === f.n;
      return `
        <div class="wg-poi-card ${isPick ? 'is-pick' : ''} ${isHi ? 'is-food-hi' : ''}" data-food-name="${esc(f.n)}">
          <div class="wg-poi-head">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px;">
                ${isPick ? `<span class="no1-crown" style="font-size:9px;padding:1px 6px 1px 2px;"><em class="no1-ai-tag" style="font-size:8px;">✦ AI PICK</em></span>` : ''}
                <span class="badge" style="font-size:9.8px;">${f.t === 'L' ? '💎 여유' : (f.t === 'V' ? '💰 가성비' : '🍽 보통')}</span>
                ${cLbl ? `<span class="badge" style="font-size:9.5px;">${esc(cLbl)}</span>` : ''}
                ${crowdBadgeHtml('food', f.n, { cc: g.cc || 'KR' })}
                ${km != null ? `<span style="font-size:10px;color:var(--muted);">중심 ${km.toFixed(1)}km</span>` : ''}
              </div>
              <div class="wg-poi-title">${esc(f.n)}</div>
              ${f.a ? `<div class="wg-poi-alt">${esc(f.a)}</div>` : ''}
            </div>
            ${navIcoHtml(mapFor(f.n, f.la, f.ln), isDom, f.n)}
          </div>
          ${f.d ? `<div class="wg-poi-desc">${esc(f.d)}</div>` : ''}
          ${(f.ad || f.h) ? `<div style="font-size:10.5px;color:var(--muted);line-height:1.4;">${f.ad ? `📍 ${esc(f.ad)}` : ''}${f.ad && f.h ? ' · ' : ''}${f.h ? `🕒 ${esc(f.h)}` : ''}</div>` : ''}
          ${f.p ? `<div style="font-size:10px;color:var(--muted);">※ 참고 가격 (과거 기록): ${esc(f.p)}</div>` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
            <a class="btn sm soft" href="${mapFor(f.n, f.la, f.ln)}" target="_blank" rel="noopener noreferrer">${isDom ? '네이버 리뷰 ↗' : '구글맵 리뷰 ↗'}</a>
            <button class="btn sm" type="button" data-wadd="food:${idx}">+ 내 일정</button>
          </div>
        </div>
      `;
    };
    const renderSpotCard = (s, idx) => {
      const isPick = ai.pickSpotSet.has(s.n);
      const km = distKm(g.lat, g.lng, s.la, s.ln);
      return `
        <div class="wg-poi-card ${isPick ? 'is-pick' : ''}">
          <div class="wg-poi-head">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px;">
                ${isPick ? `<span class="no1-crown" style="font-size:9px;padding:1px 6px 1px 2px;"><em class="no1-ai-tag" style="font-size:8px;">✦ AI PICK</em></span>` : ''}
                <span class="badge ${s.t === 'D' ? 'good' : 'brand'}" style="font-size:9.8px;">${s.t === 'D' ? '🎢 체험·액티비티' : '🏛 명소·볼거리'}</span>
                ${km != null ? `<span style="font-size:10px;color:var(--muted);">중심 ${km.toFixed(1)}km</span>` : ''}
              </div>
              <div class="wg-poi-title">${esc(s.n)}</div>
              ${s.a ? `<div class="wg-poi-alt">${esc(s.a)}</div>` : ''}
            </div>
            ${navIcoHtml(mapFor(s.n, s.la, s.ln), isDom, s.n)}
          </div>
          ${s.d ? `<div class="wg-poi-desc">${esc(s.d)}</div>` : ''}
          ${s.p ? `<div style="font-size:10px;color:var(--muted);">※ Wikivoyage 과거 기록 참고 (선택일 아님): ${esc(s.p)}</div>` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;">
            <a class="btn sm soft" href="${mapFor(s.n, s.la, s.ln)}" target="_blank" rel="noopener noreferrer">${isDom ? '네이버지도 ↗' : '구글맵 ↗'}</a>
            <button class="btn sm" type="button" data-wadd="spot:${idx}">+ 내 일정</button>
          </div>
        </div>
      `;
    };

    let html = '';
    if (activeTab === 'overview') {
      const wxStrip = (g.lat != null && g.lng != null) ? `<div class="wx-strip" data-wx-strip hidden style="margin-top:8px;">${Array.from({ length: Math.min(days, 7) }, (_, i) => {
        const ds = addDays(start, i);
        return `<span class="wx-strip-item" data-wx-item hidden>${Number(ds.slice(5, 7))}/${Number(ds.slice(8, 10))}${wxSlotHtml('world', g.id, ds, 'mini')}</span>`;
      }).join('')}</div>` : '';

      const aiCard = `
        <div class="wg-aipick-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="no1-crown" style="font-size:10px;padding:2px 8px 2px 3px;"><em class="no1-ai-tag" style="font-size:8.8px;">✦ AI PICK</em> ${esc(ai.thKo)} · ${esc(ai.tierKo)}</span>
            <span class="badge brand" style="font-size:10px;">매칭 ${ai.score}점</span>
          </div>
          <div style="font-size:12px;color:var(--ink-2);line-height:1.4;">${esc(ai.reason)}</div>
          ${loading ? `<div style="font-size:11.2px;color:var(--muted);">⏳ 추천 숙소·맛집·명소 데이터를 불러오는 중입니다…</div>` : `
            ${ai.pickStay ? `<button class="wg-aipick-row" type="button" data-go-wtab="stay"><b>🏨 숙소</b><span>${esc(ai.pickStay.n)} (${tierLbl(ai.pickStay.t)})</span><i>›</i></button>` : ''}
            ${ai.pickFoods[0] ? `<button class="wg-aipick-row" type="button" data-go-wtab="food"><b>🍜 맛집</b><span>${esc(ai.pickFoods[0].n)}${ai.pickFoods[1] ? `, ${esc(ai.pickFoods[1].n)}` : ''}</span><i>›</i></button>` : ''}
            ${ai.pickSpots[0] ? `<button class="wg-aipick-row" type="button" data-go-wtab="spot"><b>⭐ 명소</b><span>${esc(ai.pickSpots[0].n)}${ai.pickSpots[1] ? `, ${esc(ai.pickSpots[1].n)}` : ''}</span><i>›</i></button>` : ''}
          `}
        </div>
      `;

      const tripBox = isDom ? `
        <div class="card" style="margin-bottom:10px;">
          <div style="font-size:11.5px;color:var(--muted);font-weight:700;">설정 일정 (${S.nights}박 ${days}일 · 성인 ${S.pax}명)</div>
          <div style="font-size:15.5px;font-weight:900;margin:2px 0 8px;">${fmtDateDot(start)} ~ ${fmtDateDot(end)}</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            <a class="btn primary sm" href="${linkNaverMap(`${g.name} 가볼만한곳`)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">🗺 네이버지도 탐색 ↗</a>
            <a class="btn soft sm" href="${linkYeogi('', start, end, S.pax)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">🏨 여기어때 숙소 ↗</a>
            <a class="btn sm" href="${linkBooking(qKo, start, end, S.pax)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">Booking 숙소 ↗</a>
            <a class="btn sm" href="https://www.letskorail.com/" target="_blank" rel="noopener noreferrer" style="justify-content:center;">🚄 코레일 KTX ↗</a>
          </div>
          ${wxStrip}
        </div>
      ` : `
        <div class="card" style="margin-bottom:10px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="min-width:0;">
              <div style="font-size:11px;color:var(--muted);font-weight:700;">설정 일정 (${S.nights}박 ${days}일 · 성인 ${S.pax}명)${ap ? ` · 최근접 공항 ${ap}` : ''}</div>
              <div style="font-size:15.5px;font-weight:900;margin-top:1px;">${fmtDateDot(start)} ~ ${fmtDateDot(end)}</div>
            </div>
            ${(() => {
              const startYm = String(start || '').slice(0, 7);
              const lf = ap ? (getLastKnownFlightPrice(ap, startYm) || getLastKnownFlightPrice(ap)) : null;
              if (!ap) return '';
              const depDiff = (S.depAirport || 'ICN') !== 'ICN';
              const dtTag = lf && lf.d1 && lf.d1 !== start ? `${fmtShortMd(lf.d1)} 기준` : (lf ? `확인 ${esc(lf.at)}` : '');
              return `<div style="text-align:right;flex:none;">
                ${lf ? `<div style="font-size:13.5px;font-weight:900;color:#38bdf8;">1인 약 ${fmtKrw(lf.perPax)}</div><div style="font-size:9.6px;color:var(--muted);">${S.pax > 1 ? `${S.pax}명 ${fmtKrw(lf.perPax * S.pax)} · ` : ''}${esc(dtTag)}${depDiff ? ' · 인천' : ''}</div>` : `<div style="font-size:11px;font-weight:800;color:var(--muted);">운임 미수집</div>`}
                <div style="display:flex;gap:4px;justify-content:flex-end;margin-top:2px;">
                  <button class="mini-btn" type="button" data-copy-url="${esc(linkNaverFlights(ap, start, end, 1))}">🕵️ 1인링크</button>
                </div>
              </div>`;
            })()}
          </div>
          ${ap && /^[A-Z]{3}$/i.test(ap) ? `<div id="liveWorldFlightSlot" data-arr="${esc(ap.toUpperCase())}" data-d1="${start}" data-d2="${end}" data-pax="${S.pax}"></div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px;">
            ${ap ? `
              <a class="btn primary sm" href="${linkNaverFlights(ap, start, end)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">네이버 항공권 ↗</a>
              <a class="btn soft sm" href="${linkGoogleFlights(ap, start, end)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">구글 항공 ↗</a>
              <a class="btn sm" href="${linkKayak(ap, start, end)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">카약 ↗</a>
              <a class="btn sm" href="${linkSkyscanner(ap, start, end)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">스카이스캐너 ↗</a>
            ` : `
              <a class="btn primary sm" href="https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${qEn} from ICN on ${start} through ${end} for ${Math.max(1, Number(S.pax) || 1)} ${Number(S.pax) === 1 ? 'adult' : 'adults'}`)}&hl=ko&gl=KR&curr=KRW" target="_blank" rel="noopener noreferrer" style="justify-content:center;">구글 항공 ↗</a>
              <a class="btn soft sm" href="https://flight.naver.com/" target="_blank" rel="noopener noreferrer" style="justify-content:center;">네이버 항공권 ↗</a>
            `}
          </div>
          ${wxStrip}
        </div>
      `;

      const safeSum = (guide?.sum && !BAD_KO_SUM_RE.test(guide.sum)) ? guide.sum : '';
      const introBox = safeSum ? `
        <div class="card" style="margin-bottom:10px;font-size:12.2px;color:var(--ink-2);line-height:1.5;">
          <div style="font-size:11px;font-weight:900;color:var(--brand);margin-bottom:3px;">📖 여행지 한눈에 (한국어 위키백과)</div>
          ${esc(safeSum)}
        </div>
      ` : '';

      let inlineHtml = '';
      if (loading) {
        inlineHtml = `<div class="wg-skel">🧭 <strong>${esc(g.name)}</strong>의 검증된 숙소·맛집·명소를 불러와<br>최적 동선과 <strong>✦ AI PICK</strong>을 계산하고 있습니다…</div>`;
      } else {
        // Inline TOP 4 stays & foods right near the top when a searched region opens!
        const stayTop = ai.pickStay ? [ai.pickStay, ...st.filter((x) => x !== ai.pickStay)].slice(0, 4) : st.slice(0, 4);
        const foodTop = ai.pickFoods.length ? [...ai.pickFoods, ...fd.filter((x) => !ai.pickFoodSet.has(x.n))].slice(0, 4) : fd.slice(0, 4);
        const spotTop = sp.slice(0, 3);
        const staysInline = `
          <div class="wg-sec-hd">
            <h2>🏨 ${esc(g.name)} 추천 숙소 ${st.length ? `TOP ${stayTop.length}` : ''}</h2>
            ${st.length > 4 ? `<button class="sec-link" type="button" data-go-wtab="stay">전체 ${st.length}곳 →</button>` : `<a class="sec-link" href="${isDom ? linkYeogi('', start, end, S.pax) : linkBooking(qEn, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">예약 검색 ↗</a>`}
          </div>
          ${stayTop.length ? `<div class="wg-poi-list">${stayTop.map((s) => renderStayCard(s, st.indexOf(s))).join('')}</div>` : `<div class="notice">등록된 숙소가 적어 아래 예약 링크에서 바로 확인하세요. <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${stayBookLinks('')}</div></div>`}
          <div id="liveWorldHotelSlot" data-d1="${start}" data-d2="${end}" data-pax="${S.pax}" style="margin-top:6px;"></div>
        `;
        const foodsInline = `
          <div class="wg-sec-hd">
            <h2>🍜 ${esc(g.name)} 추천 맛집 ${fd.length ? `TOP ${foodTop.length}` : ''}</h2>
            ${fd.length > 4 ? `<button class="sec-link" type="button" data-go-wtab="food">전체 ${fd.length}곳 →</button>` : `<a class="sec-link" href="${isDom ? linkNaverMap(`${g.name} 맛집`) : linkGoogleMap(`${qEn} best restaurants`)}" target="_blank" rel="noopener noreferrer">지도 검색 ↗</a>`}
          </div>
          ${foodTop.length ? `<div class="wg-poi-list">${foodTop.map((f) => renderFoodCard(f, fd.indexOf(f))).join('')}</div>` : `<div class="notice">등록된 맛집이 적어 지도에서 평점순 맛집을 확인하세요. <a class="btn sm primary" style="margin-top:6px;" href="${isDom ? linkNaverMap(`${g.name} 맛집`) : linkGoogleMap(`${qEn} best restaurants`)}" target="_blank" rel="noopener noreferrer">${isDom ? '네이버지도 맛집 ↗' : '구글맵 맛집 ↗'}</a></div>`}
        `;
        const spotsInline = `
          <div class="wg-sec-hd">
            <h2>⭐ 추천 명소·즐길거리 ${sp.length ? `TOP ${spotTop.length}` : (ks.length ? `(${ks.length})` : '')}</h2>
            ${sp.length > 3 ? `<button class="sec-link" type="button" data-go-wtab="spot">전체 ${sp.length}곳 →</button>` : `<a class="sec-link" href="${isDom ? linkNaverMap(`${g.name} 가볼만한곳`) : linkGoogleMap(`${qEn} things to do`)}" target="_blank" rel="noopener noreferrer">지도 검색 ↗</a>`}
          </div>
          ${spotTop.length ? `<div class="wg-poi-list">${spotTop.map((s, i) => renderSpotCard(s, i)).join('')}</div>` : ''}
          ${(!spotTop.length && ks.length) ? `<div class="wg-ko-chips">${ks.map((k) => `<a class="wg-ko-chip" href="${mapFor(k.n, k.la, k.ln)}" target="_blank" rel="noopener noreferrer">📍 ${esc(k.n)}</a>`).join('')}</div>` : ''}
          ${(!spotTop.length && !ks.length) ? `<div class="notice">수집된 명소가 적어 지도에서 바로 확인하세요.</div>` : ''}
        `;

        const previewDays = Math.min(days, 5);
        const rt = buildWorldRoute(g, guide, previewDays, null);
        const catIco = { flight: isDom ? '🚄' : '✈️', stay: '🏨', act: '⭐', food: '🍜' };
        const routeHtml = `
          <div class="wg-sec-hd">
            <h2>🗺 AI 추천 핵심 동선 (${previewDays}일)</h2>
            <span style="font-size:10.5px;color:var(--muted);">좌표 최단거리순</span>
          </div>
          ${rt.days.map((dy) => {
            const ds = addDays(start, dy.day - 1);
            let rows = '';
            for (let i = 0; i < dy.steps.length; i++) {
              const cur = dy.steps[i];
              const mUrl = mapFor(cur.rawName || cur.n, cur.la, cur.ln);
              rows += `
                <div class="wg-route-step">
                  <span class="wg-route-time">${cur.time}</span>
                  <div style="min-width:0;">
                    <div class="wg-route-name">${catIco[cur.cat] || '📍'} ${esc(cur.n)}</div>
                    ${cur.d ? `<div class="wg-route-sub">${esc(cur.d)}</div>` : ''}
                  </div>
                  ${navIcoHtml(mUrl, isDom, cur.rawName || cur.n)}
                </div>
              `;
              if (i < dy.steps.length - 1) {
                const nxt = dy.steps[i + 1];
                const km = distKm(cur.la, cur.ln, nxt.la, nxt.ln);
                const dirU = linkDirections(
                  cur.la != null ? `${cur.la},${cur.ln}` : `${cur.rawName || cur.n} ${g.en || g.name}`,
                  nxt.la != null ? `${nxt.la},${nxt.ln}` : `${nxt.rawName || nxt.n} ${g.en || g.name}`,
                  'transit',
                  isDom
                );
                const etaTxt = km != null ? `직선 약 ${km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`} <small>참고</small>` : `경로 확인`;
                rows += `
                  <div class="transit-hop-wrap" style="margin:3px 0 3px 16px;">
                    <span class="transit-hop-txt">${km != null && km <= 1.2 ? '🚶' : '🚇'} <strong>${esc((cur.rawName || cur.n).slice(0, 10))} → ${esc((nxt.rawName || nxt.n).slice(0, 12))}</strong></span>
                    <span class="transit-hop-right"><span class="transit-hop-eta">${etaTxt}</span>${navIcoHtml(dirU, isDom, '길찾기')}</span>
                  </div>
                `;
              }
            }
            return `
              <div class="wg-route-day">
                <div class="wg-route-day-hd">
                  <span>Day ${dy.day} · ${fmtDateShort(ds)} ${wxSlotHtml('world', g.id, ds, 'icon')}</span>
                  <span class="badge" style="font-size:10px;">${dy.steps.length}곳</span>
                </div>
                ${rows}
              </div>
            `;
          }).join('')}
        `;
        inlineHtml = staysInline + foodsInline + introBox + spotsInline + routeHtml;
      }
      html = aiCard + tripBox + (loading ? introBox : '') + inlineHtml;
    } else if (activeTab === 'stay') {
      const selTier = S.worldStayTier || 'all';
      const filtered = selTier === 'all' ? st : st.filter((x) => x.t === selTier);
      const cntL = st.filter((x) => x.t === 'L').length;
      const cntM = st.filter((x) => x.t === 'M').length;
      const cntV = st.filter((x) => x.t === 'V').length;
      const isWFiltered = selTier !== 'all';
      const wLiveSlotHtml = `<div id="liveWorldHotelSlot" data-d1="${start}" data-d2="${end}" data-pax="${S.pax}"></div>`;
      html = `
        <div class="card" style="margin-bottom:10px;">
          <div style="font-size:12px;font-weight:800;margin-bottom:6px;">🏨 ${esc(g.name)} 숙소 검색 (${fmtDateDot(start)} ~ ${fmtDateDot(end)})</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${stayBookLinks('')}<a class="btn sm" href="${linkAirbnb(isDom ? g.name : qEn, start, end, S.pax)}" target="_blank" rel="noopener noreferrer">Airbnb ↗</a></div>
        </div>
        <div class="chip-strip" style="margin-bottom:10px;">
          ${[
            ['all', `전체 (${st.length})`],
            ['L', `💎 고오오급 (${cntL})`],
            ['M', `✨ 추천·중급 (${cntM})`],
            ['V', `💰 가성비 (${cntV})`],
          ].map(([k, l]) => `<button class="chip ${selTier === k ? 'brand active' : ''}" type="button" data-wtier="${k}">${l}</button>`).join('')}
        </div>
        ${!isWFiltered ? wLiveSlotHtml : ''}
        ${loading ? `<div class="wg-skel">🏨 추천 숙소 목록을 불러오는 중입니다…</div>` : (
          filtered.length ? `<div class="wg-poi-list">${filtered.map((s) => renderStayCard(s, st.indexOf(s))).join('')}</div>` : `<div class="notice">해당 등급의 수집된 숙소가 없습니다. 위 예약 링크에서 ${esc(g.name)} 전체 숙소를 확인하세요.</div>`
        )}
        ${isWFiltered ? `<div style="margin-top:10px;">${wLiveSlotHtml}</div>` : ''}
      `;
    } else if (activeTab === 'food') {
      const wfItems = fd.map((f, idx) => ({
        ...f,
        _idx: idx,
        _cuisine: inferFoodCuisine(f),
        _tier: f.t === 'L' ? 3 : (f.t === 'V' ? 1 : 2),
        _blob: `${f.n || ''} ${f.a || ''} ${f.d || ''} ${f.ad || ''} ${f.h || ''} ${f.p || ''} ${g.name || ''} ${g.en || ''}`.toLowerCase(),
      }));
      const wfFilter = (list, qv) => {
        const { tokens } = tokenizeSearchQuery(qv);
        return list.filter((it) => {
          if (S.detailFoodCuisine !== 'all' && it._cuisine !== S.detailFoodCuisine) return false;
          if (S.detailFoodPrice !== 'all' && String(it._tier) !== S.detailFoodPrice) return false;
          if (tokens.length && !matchesSearchTokens(it._blob, tokens)) return false;
          return true;
        }).sort((a, b) => {
          if (S.detailFoodSort === 'price') return a._tier - b._tier || a._idx - b._idx;
          if (S.detailFoodSort === 'rating') return (ai.pickFoodSet.has(b.n) ? 1 : 0) - (ai.pickFoodSet.has(a.n) ? 1 : 0) || a._idx - b._idx;
          return a._idx - b._idx;
        });
      };
      const wShown = wfFilter(wfItems, S.detailFoodQ || '');
      const wListHtml = loading
        ? `<div class="wg-skel">🍜 추천 맛집 목록을 불러오는 중입니다…</div>`
        : (wShown.length
          ? `<div class="wg-poi-list">${wShown.map((it) => renderFoodCard(fd[it._idx], it._idx)).join('')}</div>`
          : `<div class="notice">조건에 맞는 맛집이 없습니다. <a href="${isDom ? linkNaverMap(`${g.name} ${S.detailFoodQ || ''} 맛집`) : linkGoogleMap(`${qEn} ${S.detailFoodQ || 'best restaurants'}`)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);font-weight:700;">지도에서 상세 검색 ↗</a></div>`);
      window.__WORLD_FOOD_RENDER = (qv) => {
        const res = wfFilter(wfItems, qv);
        const wrap = $('#worldFoodListWrap');
        if (!wrap) return;
        wrap.innerHTML = res.length
          ? `<div class="wg-poi-list">${res.map((it) => renderFoodCard(fd[it._idx], it._idx)).join('')}</div>`
          : `<div class="notice">조건에 맞는 맛집이 없습니다. <a href="${isDom ? linkNaverMap(`${g.name} ${qv || ''} 맛집`) : linkGoogleMap(`${qEn} ${qv || 'best restaurants'}`)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);font-weight:700;">지도에서 상세 검색 ↗</a></div>`;
        wrap.querySelectorAll('[data-wadd]').forEach((b) => {
          b.onclick = () => {
            const [, ix] = b.dataset.wadd.split(':');
            const it = fd[Number(ix)];
            if (!it) return;
            if (!S.plan || !Array.isArray(S.plan.items) || !S.plan.items.length) { saveWorldPlanToVault(g, guide || {}, null); return; }
            S.plan.items.push({ id: `wa_${Date.now()}`, day: 1, time: '18:30', cat: 'food', name: it.n, note: `${g.name} · ${(it.d || '').slice(0, 70)}`, cost: 0, mapUrl: mapFor(it.n, it.la, it.ln) });
            persist(); updateHeaderBadges(); showToast(`+ ${it.n}을(를) 현재 일정에 추가했습니다`);
          };
        });
      };
      html = `
        <div class="card" style="margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 12px;">
          <span style="font-size:12px;font-weight:800;">🍜 ${esc(g.name)} 맛집 (${fd.length}곳)</span>
          <a class="btn sm primary" href="${isDom ? linkNaverMap(`${g.name} 맛집`) : linkGoogleMap(`${qEn} best restaurants`)}" target="_blank" rel="noopener noreferrer">${isDom ? '네이버지도 맛집 ↗' : '구글맵 맛집 ↗'}</a>
        </div>
        ${!loading ? renderFoodFilterBarHtml({ scope: 'world', cityName: isDom ? g.name : (g.en || g.name), isDom, items: wfItems, q: S.detailFoodQ || '', cuisine: S.detailFoodCuisine || 'all', price: S.detailFoodPrice || 'all', sort: S.detailFoodSort || 'rec' }) : ''}
        <div id="worldFoodListWrap">${wListHtml}</div>
        <div id="liveWorldPlacesFoodSlot" style="margin-top:10px;"></div>
      `;
    } else {
      html = `
        <div class="card" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12px;font-weight:800;">⭐ ${esc(g.name)} 명소 · 즐길거리</span>
          <a class="btn sm primary" href="${isDom ? linkNaverMap(`${g.name} 가볼만한곳`) : linkGoogleMap(`${qEn} things to do`)}" target="_blank" rel="noopener noreferrer">${isDom ? '네이버지도 ↗' : '구글맵 명소 ↗'}</a>
        </div>
        <div id="liveWorldPlacesSpotSlot"></div>
        <div id="liveWorldEventsSlot"></div>
        ${loading ? `<div class="wg-skel">⭐ 대표 명소·즐길거리를 불러오는 중입니다…</div>` : (
          sp.length ? `<div class="wg-poi-list">${sp.map((s, idx) => renderSpotCard(s, idx)).join('')}</div>` : `<div class="notice">${esc(g.name)}의 영문 Wikivoyage 등록 명소가 적습니다.${ks.length ? ' 아래 한국어 위키백과 주변 명소와 지도를 함께 확인하세요.' : ''}</div>`
        )}
        ${ks.length ? `
          <div class="card" style="margin-top:10px;">
            <div style="font-size:12px;font-weight:900;margin-bottom:2px;">🇰🇷 한국어 위키백과 주변 명소 (${ks.length})</div>
            <div style="font-size:10.5px;color:var(--muted);">누르면 바로 지도에서 위치·리뷰를 확인합니다.</div>
            <div class="wg-ko-chips">
              ${ks.map((k) => `<a class="wg-ko-chip" href="${mapFor(k.n, k.la, k.ln)}" target="_blank" rel="noopener noreferrer">📍 ${esc(k.n)}</a>`).join('')}
            </div>
          </div>
        ` : ''}
      `;
    }

    html += `
      <div class="notice" style="margin-top:12px;font-size:10.5px;">
        ※ <strong>출처:</strong> Wikivoyage (CC BY-SA 4.0${guide?.wv ? ` · ${esc(guide.wv)}` : ''}) · OpenStreetMap (ODbL) · 한국어 위키백과 · 공개 기상 데이터${guide?.live ? '' : ' (사전 저장)'}.<br>
        ※ 임의 가격을 생성하지 않으며, 표기된 참고 요금 외 실시간 항공·숙소 최저가는 예약 버튼에서 확인하세요.
      </div>
    `;
    bodyEl.innerHTML = html;

    // Bind events
    $('#btnCloseDetail').onclick = () => closeDetail();
    $('#btnDetailSave').onclick = () => toggleSaveCity('world', g.id, g.name);
    const autoBtn = $('#btnWorldAutoPlan');
    if (autoBtn) autoBtn.onclick = async () => {
      const rec = wgGuideCache.get(g.id) || await loadWorldGuide(g);
      saveWorldPlanToVault(g, rec, null);
    };
    tabsEl.querySelectorAll('[data-subtab]').forEach((b) => {
      b.onclick = () => {
        if (!S.detail) return;
        S.detail.subtab = b.dataset.subtab;
        renderDetail();
        const sc = $('.detail-body') || $('#detailBody');
        if (sc) sc.scrollTop = 0;
      };
    });
    bodyEl.querySelectorAll('[data-go-wtab]').forEach((b) => {
      b.onclick = () => {
        if (!S.detail) return;
        S.detail.subtab = b.dataset.goWtab;
        renderDetail();
        const sc = $('.detail-body') || $('#detailBody');
        if (sc) sc.scrollTop = 0;
      };
    });
    bodyEl.querySelectorAll('[data-wtier]').forEach((b) => {
      b.onclick = () => { S.worldStayTier = b.dataset.wtier; renderDetail(); };
    });
    bodyEl.querySelectorAll('[data-wstay-plan]').forEach((b) => {
      b.onclick = () => {
        const s = st[Number(b.dataset.wstayPlan)];
        if (s) saveWorldPlanToVault(g, guide || {}, s);
      };
    });
    bodyEl.querySelectorAll('[data-wadd]').forEach((b) => {
      b.onclick = () => {
        const [kind, ix] = b.dataset.wadd.split(':');
        const it = kind === 'food' ? fd[Number(ix)] : sp[Number(ix)];
        if (!it) return;
        if (!S.plan || !Array.isArray(S.plan.items) || !S.plan.items.length) {
          saveWorldPlanToVault(g, guide || {}, null);
          return;
        }
        S.plan.items.push({
          id: `wa_${Date.now()}`,
          day: Math.min(S.plan.days || 1, 1),
          time: kind === 'food' ? '18:30' : '14:00',
          cat: kind === 'food' ? 'food' : 'act',
          name: it.n,
          note: `${g.name} · ${it.d ? it.d.slice(0, 70) : '실시간 조회'}`,
          cost: 0,
          mapUrl: mapFor(it.n, it.la, it.ln),
        });
        persist();
        updateHeaderBadges();
        showToast(`+ ${it.n}을(를) 현재 일정에 추가했습니다`);
      };
    });
    bodyEl.querySelectorAll('[data-copy-url]').forEach((btn) => {
      btn.onclick = () => {
        const u = btn.dataset.copyUrl;
        if (!u) return;
        const done = () => showToast('🕵️ 1인 조회 링크 복사됨 — 시크릿/비공개 탭에 붙여넣으세요');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(u).then(done).catch(() => copyText(u, '🕵️ 1인 조회 링크 복사됨'));
        } else copyText(u, '🕵️ 1인 조회 링크 복사됨');
      };
    });
    hydrateWeatherSlots(bodyEl);
    bodyEl.querySelectorAll('[data-open-live-cfg]').forEach((b) => {
      b.onclick = (e) => { e.preventDefault(); openLiveProxyConfig(); };
    });
    const wfSlot = $('#liveWorldFlightSlot');
    if (wfSlot && !isDom && ap && /^[A-Z]{3}$/i.test(ap)) {
      const wfCtx = {
        arr: ap.toUpperCase(),
        cityName: g.name,
        lat: g.lat,
        lng: g.lng,
        d1: start,
        d2: end,
        pax: S.pax,
        hideStrip: true,
        fallbackUrl: linkGoogleFlights(ap, start, end, S.pax),
      };
      hydrateLiveFlightsSlot(wfSlot, wfCtx);
    }
    bindLiveSlotCommon(bodyEl);
    const wLl = (typeof g.lat === 'number' && typeof g.lng === 'number') ? `@${g.lat},${g.lng},13z` : '';
    bindFoodFilterEvents(bodyEl, 'world');
    hydrateLivePlacesSlot($('#liveWorldPlacesFoodSlot'), { q: `${g.name} 맛집`, ll: wLl, kind: 'food', cityName: g.name, snapKey: `food:${g.id}` });
    hydrateLivePlacesSlot($('#liveWorldPlacesSpotSlot'), { q: `${g.name} 가볼만한곳`, ll: wLl, kind: 'spot', cityName: g.name, snapKey: `spot:${g.id}` });
    hydrateLiveEventsSlot($('#liveWorldEventsSlot'), { q: `${g.en || g.name} events festival`, cityName: g.name, snapKey: `ev:${g.id}` });
    const whSlot = $('#liveWorldHotelSlot');
    if (whSlot) {
      hydrateLiveHotelsSlot(whSlot, {
        tp: 'world',
        id: g.id,
        isDom,
        cityName: g.name,
        q: isDom ? `${g.name} 호텔` : `${g.name} ${g.ctry || ''} 호텔`.trim(),
        d1: start,
        d2: end,
        pax: S.pax,
        compact: activeTab === 'overview',
        filterTier: activeTab === 'stay' ? (S.worldStayTier || 'all') : 'all',
        matchRoot: bodyEl,
        onPlanWorldStay: (h) => {
          const rec = wgGuideCache.get(g.id) || guide || {};
          saveWorldPlanToVault(g, rec, {
            n: h.name,
            t: h.stars >= 5 ? 'L' : 'M',
            la: h.lat,
            ln: h.lng,
            d: h.rating ? `Google 호텔 ★${Number(h.rating).toFixed(1)}` : 'Google 호텔 LIVE',
            p: h.perNight ? `1박 ${fmtKrw(h.perNight)}` : '',
          });
        },
      });
    }

    if (loading) {
      loadWorldGuide(g).then(() => {
        if (S.detail && S.detail.type === 'world' && S.detail.id === g.id) {
          renderWorldDetail(g.id, S.detail.subtab);
        }
      });
    }
  }

  // Witty editorial one-liners for all 35 destinations (13 overseas + 22 domestic)
  const WIT = {
    // Overseas (13)
    TYO: '지갑은 가벼워지고 캐리어는 무거워지는, 실패 없는 취향 정복',
    OSA: '다이어트는 귀국편 수하물에. 여긴 먹다 쓰러지는 동네',
    FUK: '부산 갈 시간에 여권 도장 하나. 주말이 두 배로 길어집니다',
    SPK: '입김마저 낭만이 되는 곳. 눈 위에서 먹는 스프카레는 반칙',
    OKA: '패딩 꺼낼 때 반팔 챙기는, 겨울만의 소소한 승리감',
    TPE: '우육면 한 그릇에 야시장 세 바퀴. 맛 가성비 가장 성실한 도시',
    DAD: '1박 값으로 누리는 5성급 여유. 월차 효율 끝판왕 휴양지',
    BKK: '낮엔 마사지, 밤엔 루프탑. 겨울 건기 방콕은 반박 불가 정답',
    CEB: '아무 생각 안 하러 가서 진짜 아무 생각 없이 행복해지는 바다',
    HKG: '네온사인 아래 딤섬 한 점. 짧은 연차로 영화 한 편 찍고 옵니다',
    SIN: '깔끔·안전·화려함 삼박자. 누구와 가도 불만 없는 만능 코스',
    SHA: '비행 2시간이면 유럽풍 와이탄 야경. 가장 가까운 초현실 도시',
    TAO: '생맥주 한 잔 마시러 가볍게 넘는 서해. 내일 출근해도 될 거리',
    // Domestic (22)
    제주: '언제 가도 새로워서 문제. 결국 항공권 앱을 다시 켜게 되는 곳',
    부산: '바다와 야경과 돼지국밥을 한 번에. 도시와 휴양의 황금 밸런스',
    강릉: '파도 소리와 모닝커피 한 잔. 월요병을 사흘쯤 미뤄 줍니다',
    서울: '늘 지나치던 동네도 체크인하는 순간 낯선 여행지가 됩니다',
    속초: '오전엔 설악산, 오후엔 동해. 산과 바다 중 고르기 싫을 때',
    경주: '천년 고도에서 마시는 가장 힙한 라떼. 어제와 오늘의 기묘한 공존',
    전주: '한옥 처마 아래 걷다 보면 어느새 양손에 먹거리가 가득한 마법',
    여수: '그 노래가 괜히 1등 한 게 아닙니다. 밤바다 앞에서 무장해제',
    통영: '루지로 스트레스 날리고, 바다 보며 충무김밥으로 완벽 마무리',
    춘천: '가볍게 도망치기 딱 좋은 거리. 숯불 닭갈비는 거들 뿐',
    대구: '막창과 골목 야경이 열일하는 곳. 은근히 중독성 강한 주말 코스',
    인천: '공항만 들르기엔 아까운 개항장 감성과 영종도 바다 뷰 호캉스',
    아산: '전철 타고 가는 1,300년 온천. 퇴근 후에도 가능한 현실 쉼표',
    충주: '왕들이 먼저 찜한 온천과 호수. 시끄러운 일상에 잠시 음소거',
    남해: '길 자체가 목적지. 창문 열고 달리다 보면 한숨이 스르르 풀림',
    양양: '겨울 파도에도 식지 않는 서퍼 감성. 잠깐 발리 다녀온 기분',
    평창: '하얀 슬로프 위를 가르는 짜릿함. 겨울을 즐기는 가장 확실한 법',
    가평: '장비 없이도 완벽한 캠핑 낭만. 서울 한 시간 거리 별빛 충전소',
    화천: '얼음 구멍에 낚싯대 하나. 어른도 동심으로 돌아가는 진짜 겨울',
    정선: '폰은 잠시 비행기 모드. 깊은 숲과 명상이 방전된 마음을 채웁니다',
    담양: '바람에 흔들리는 대나무 소리만으로도 충분한 초록빛 마음 정화',
    무주: '곤돌라 15분 만에 만나는 설국. 등산 없이 훔쳐 보는 겨울 왕국',
  };

  // Witty punchlines exclusively for the AI Number 1 Spotlight Banner
  const NO1_COPY = {
    TPE: '고민하다 연차 날아갑니다. 날씨·가격·야시장 다 챙긴 오늘의 정답!',
    DAD: '통장이 웃고 월차가 박수 치는 곳. 반박 불가 1등 휴양지!',
    OSA: '이 가격이면 안 가는 게 손해. 여권이랑 젓가락만 챙기세요!',
    FUK: '퇴근하고 짐 싸도 늦지 않는, 세상에서 제일 빠른 해외 도피!',
    HKG: '선선한 바람에 딤섬 한 점. 지금이 홍콩 인생샷 찍을 골든타임!',
    OKA: '패딩을 옷장에 봉인하는 가장 합법적이고 완벽한 방법!',
    BKK: '겨울 추위한테 당당하게 사표 쓰는 곳. 건기 방콕은 진리!',
    TYO: '취향이 까다로울수록 정답은 도쿄. 실패 확률 0%에 도전!',
    CEB: '바다에 고민 던져두고 오는 여행. 가성비까지 챙겼습니다!',
    SPK: '추위를 이기는 가장 낭만적인 법, 더 하얀 눈 속으로!',
    SIN: '누구와 가도 “잘 골랐다” 소리 듣는 무결점 1등 코스!',
    SHA: '비행 2시간 만에 만나는 미래 도시 야경. 짧은 연차의 최고 가성비!',
    TAO: '비행 90분, 양꼬치에 맥주 한 잔. 퇴근 후 훌쩍 떠나기 딱!',
    서울: '멀리 갈 필요 있나요? 지금 전국에서 가장 반짝이는 1등!',
    부산: '바다·빛축제·돼지국밥 삼관왕. 반칙 수준의 겨울 1등!',
    춘천: '지갑이 제일 먼저 찬성표를 던진, 가성비 1등 주말 도피처!',
    강릉: '커피 한 잔에 파도 한 스푼. 이번 주말 가장 옳은 선택!',
    제주: '결국 돌고 돌아 제주. 고민할 시간으로 흑돼지 한 점 더!',
    아산: '전철 타고 떠나는 따끈한 1,300년 온천. 가장 착한 쉼표!',
    통영: '가격은 가볍고 바다는 깊다. 알차게 꽉 채운 남해 1등!',
    양양: '겨울 바다 앞에서 잠깐 발리 기분. 가성비까지 완벽!',
    전주: '한옥 야경에 야시장 먹방까지. 배부르고 행복한 1등!',
  };

  const DEP_AIRPORTS = [
    { k: 'ICN', l: '인천', full: '인천 (ICN)', tdep: 'all' },
    { k: 'GMP', l: '김포', full: '김포 (GMP)', tdep: 'metro' },
    { k: 'PUS', l: '부산', full: '부산 (PUS)', tdep: 'local' },
    { k: 'CJJ', l: '청주', full: '청주 (CJJ)', tdep: 'local' },
    { k: 'TAE', l: '대구', full: '대구 (TAE)', tdep: 'local' },
  ];
  // Verified landscape landmark thumbnails (Wikimedia Commons, HTTP 200 checked; gradient fallback on error)
  const OVS_LANDMARK_PHOTOS = {
    TYO: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Shibuya_Crossing%2C_Aerial.jpg/960px-Shibuya_Crossing%2C_Aerial.jpg',
    OSA: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Osaka_Dotonbori_Ebisu_Bridge.jpg/960px-Osaka_Dotonbori_Ebisu_Bridge.jpg',
    FUK: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/20100719_Dazaifu_Tenmangu_Shrine_3328.jpg/960px-20100719_Dazaifu_Tenmangu_Shrine_3328.jpg',
    SPK: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Sapporo-TV-Tower-2025.jpg/960px-Sapporo-TV-Tower-2025.jpg',
    OKA: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Onna_Okinawa_Japan_Cape-Manzamo-01.jpg/960px-Onna_Okinawa_Japan_Cape-Manzamo-01.jpg',
    TPE: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Taipei_Skyline_2022.06.29.jpg/960px-Taipei_Skyline_2022.06.29.jpg',
    DAD: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/Golden_Bridge_Vietnam.jpg/960px-Golden_Bridge_Vietnam.jpg',
    BKK: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/%E0%B9%80%E0%B8%88%E0%B8%94%E0%B8%B5%E0%B8%A2%E0%B9%8C%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%98%E0%B8%B2%E0%B8%99%E0%B8%97%E0%B8%A3%E0%B8%87%E0%B8%9B%E0%B8%A3%E0%B8%B2%E0%B8%87%E0%B8%84%E0%B9%8C%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%AD%E0%B8%A3%E0%B8%B8%E0%B8%932.jpg/960px-%E0%B9%80%E0%B8%88%E0%B8%94%E0%B8%B5%E0%B8%A2%E0%B9%8C%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%98%E0%B8%B2%E0%B8%99%E0%B8%97%E0%B8%A3%E0%B8%87%E0%B8%9B%E0%B8%A3%E0%B8%B2%E0%B8%87%E0%B8%84%E0%B9%8C%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%AD%E0%B8%A3%E0%B8%B8%E0%B8%932.jpg',
    CEB: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Kawasan_Falls_Level_1%2C_Badian%2C_Cebu_in_2026.jpg/960px-Kawasan_Falls_Level_1%2C_Badian%2C_Cebu_in_2026.jpg',
    HKG: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Avenue_of_Stars_201901.jpg/960px-Avenue_of_Stars_201901.jpg',
    SIN: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Marina_Bay_Sands_%28I%29.jpg/960px-Marina_Bay_Sands_%28I%29.jpg',
    SHA: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/The_Bund_2.jpg/960px-The_Bund_2.jpg',
    TAO: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Qingdao_Harbour_51341-Qingdao_%2849055637186%29.jpg/960px-Qingdao_Harbour_51341-Qingdao_%2849055637186%29.jpg',
  };
  function getOvsHeroPhoto(code) {
    return OVS_LANDMARK_PHOTOS[code] || '';
  }

  // Live FX state (seeded from verified 2026-12-16 XE/Open-ER data, auto-refreshed on load)
  const embeddedFx = (OVS_HOTELS_META.fx && OVS_HOTELS_META.fx.rates) || {};
  const FX = {
    isLive: false,
    updated: (OVS_HOTELS_META.fx && OVS_HOTELS_META.fx.updated) || '2026-12-16 기준',
    rates: {
      KRW: embeddedFx.KRW || 1340.71,
      EUR: embeddedFx.EUR || 0.929738,
      JPY: embeddedFx.JPY || 161.88,
      CNY: embeddedFx.CNY || 6.71,
      TWD: embeddedFx.TWD || 33.12,
      HKD: embeddedFx.HKD || 7.83,
      SGD: embeddedFx.SGD || 1.30,
      THB: embeddedFx.THB || 33.96,
      PHP: embeddedFx.PHP || 64.00,
      VND: embeddedFx.VND || 26036.55,
    },
  };
  // Ticker shows the 7 most-visited core currencies; calculator modal exposes all 10
  const FX_TICKER_CODES = new Set(['USD', 'JPY', 'EUR', 'CNY', 'VND', 'THB', 'TWD']);
  const FX_LIST = [
    { code: 'USD', flag: '🇺🇸', name: '미국 달러', unit: 1 },
    { code: 'JPY', flag: '🇯🇵', name: '일본 엔', unit: 100 },
    { code: 'EUR', flag: '🇪🇺', name: '유로', unit: 1 },
    { code: 'CNY', flag: '🇨🇳', name: '중국 위안', unit: 1 },
    { code: 'VND', flag: '🇻🇳', name: '베트남 동', unit: 1000 },
    { code: 'THB', flag: '🇹🇭', name: '태국 바트', unit: 1 },
    { code: 'TWD', flag: '🇹🇼', name: '대만 달러', unit: 1 },
    { code: 'HKD', flag: '🇭🇰', name: '홍콩 달러', unit: 1 },
    { code: 'SGD', flag: '🇸🇬', name: '싱가포르 달러', unit: 1 },
    { code: 'PHP', flag: '🇵🇭', name: '필리핀 페소', unit: 1 },
  ];
  function krwPerUnit(code, unit = 1) {
    const usdKrw = FX.rates.KRW || 1340.71;
    if (code === 'USD') return usdKrw * unit;
    const r = FX.rates[code];
    return r ? (usdKrw / r) * unit : 0;
  }
  const weatherCache = new Map();

  /* =========================================================================
     2. PERSISTENT STATE (localStorage + Share Hash)
     ========================================================================= */
  const STORE_KEY = 'travel_guide_v2_state';
  const DEFAULT_CHECKLIST = {
    ovs: [
      { id: 'o1', text: '여권 (유효기간 6개월 이상 확인)', done: false },
      { id: 'o2', text: '항공권 E-티켓 · 숙소 바우처 오프라인 저장', done: false },
      { id: 'o3', text: '해외 유심 / eSIM / 로밍 신청', done: false },
      { id: 'o4', text: '트래블카드(트래블월렛·트래블로그 등) 및 비상 현금', done: false },
      { id: 'o5', text: '여행자 보험 가입', done: false },
      { id: 'o6', text: '멀티 어댑터(돼지코) · 보조배터리(기내 수하물)', done: false },
      { id: 'o7', text: '상비약(소화제·진통제·밴드) · 개인 세면도구', done: false },
    ],
    dom: [
      { id: 'd1', text: '신분증 · 운전면허증', done: false },
      { id: 'd2', text: '숙소 예약 확인 · 체크인/주차 안내 확인', done: false },
      { id: 'd3', text: '충전기 · 보조배터리', done: false },
      { id: 'd4', text: '계절 외투 · 여벌 옷 · 편한 신발', done: false },
      { id: 'd5', text: '개인 세면도구 · 상비약', done: false },
    ],
  };

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  const saved = loadPersisted();

  const S = {
    tab: 'explore',              // explore | deals | plan | tools
    scope: saved.scope || 'ovs', // ovs | dom
    month: MONTHS.includes(saved.month) ? saved.month : (MONTHS[0] || '2026-12'),
    date: saved.date || '',      // YYYY-MM-DD (optional)
    nights: saved.nights || 3,
    pax: saved.pax || 2,
    ovsSort: 'fare',             // fare | weather | name
    ovsShowAll: false,           // collapse full 13 overseas cities by default
    ovsFoodCat: '전체',
    ovsSpotCat: '전체',
    ovsStayTier: 'all',          // all | luxury | value | unique
    ovsStayTheme: 'all',
    valueWeatherOnly: false,
    valueShowAll: false,
    domValFestOnly: false,
    domValShowAll: false,
    activeDomTheme: 'relax',     // relax | act | fest
    domSeason: null,             // null (follow S.month) | winter | spring | summer | autumn
    activeOvsTheme: 'relax',     // relax | act | fest
    ovsSeason: null,             // null (follow S.month) | winter | spring | summer | autumn
    domFilter: 'all',            // all | theme
    domShowMore: false,          // collapse extra 19 domestic regions by default
    domStayTier: 'all',          // all | luxury | value | unique
    domStayTheme: 'all',
    domFoodTier: 'all',          // all | hidden | pick | review
    detailFoodQ: '',
    detailFoodCuisine: 'all',
    detailFoodPrice: 'all',
    detailFoodArea: 'all',
    detailFoodSort: 'rec',
    jejuRentalClass: 'small',    // small | mid | large | luxury
    festMode: '2050',            // 2050 | all
    festShowMore: false,         // show TOP 3 festivals by default
    staySort: 'value',           // value | price | rating
    festRegion: '전체',
    openFolds: {},               // folded explore BEST sections by default for minimal scroll
    planExpandedId: null,        // null = all saved trip banners collapsed by default
    wizResult: Array.isArray(saved.wizResult) ? saved.wizResult : [],
    wizBudget: Number(saved.wizBudget) > 0 ? Math.round(Number(saved.wizBudget)) : 0,
    depAirport: ['ICN', 'GMP', 'PUS', 'CJJ', 'TAE'].includes(saved.depAirport) ? saved.depAirport : 'ICN',
    ttangFilterOpen: false,
    foodFilterOpen: false,
    planMapOpen: false,
    devDebugOpen: false,
    tcoPlanOpen: false,
    tcoOpts: (saved.tcoOpts && typeof saved.tcoOpts === 'object') ? {
      carryOnOnly: !!saved.tcoOpts.carryOnOnly,
      travelCard: !!saved.tcoOpts.travelCard,
      noEsim: !!saved.tcoOpts.noEsim,
      noIns: !!saved.tcoOpts.noIns,
      taxIncluded: !!saved.tcoOpts.taxIncluded,
      noDomTrans: !!saved.tcoOpts.noDomTrans,
    } : {
      carryOnOnly: false,
      travelCard: false,
      noEsim: false,
      noIns: false,
      taxIncluded: false,
      noDomTrans: false,
    },
    leaveMaxDays: Number(saved.leaveMaxDays) >= 0 && Number(saved.leaveMaxDays) <= 3 ? Number(saved.leaveMaxDays) : 1,
    leaveTarget: saved.leaveTarget || '',
    hotelOptions: Array.isArray(saved.hotelOptions) ? saved.hotelOptions : [],
    compMatch: (saved.compMatch && typeof saved.compMatch === 'object') ? saved.compMatch : {
      a: { name: '나', wake: 4, walk: 4, budget: 2, focus: 4 },
      b: { name: '동행자', wake: 2, walk: 2, budget: 4, focus: 2 },
    },
    themeMode: saved.themeMode || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    savedCities: Array.isArray(saved.savedCities) ? saved.savedCities : [], // [{type:'ovs'|'dom', id, name}]
    savedPlaces: Array.isArray(saved.savedPlaces) ? saved.savedPlaces : [], // [{id, kind, name, city, price, url}]
    compare: Array.isArray(saved.compare) ? saved.compare : [],             // ['TYO','DAD',...]
    plan: saved.plan || {
      title: '나의 다음 여행',
      dest: '',
      days: 3,
      items: [], // [{id, day, time, cat, name, note, cost, mapUrl}]
    },
    activePlanDay: 1,
    planFoodTier: saved.planFoodTier || 'normal', // none | save | normal | rich
    savedPlans: Array.isArray(saved.savedPlans) ? saved.savedPlans : [],
    activePlanId: saved.activePlanId || null,
    planView: 'detail',          // detail | compare
    planRankSort: 'score',       // score | perPax | perPaxDay | quality | climate
    dealsSub: 'ttang',           // ttang | monthly
    ttangScope: 'real',          // real (D-21 진짜 땡처리) | group (D-90 공동구매)
    ttangStealOnly: true,        // default ON: show genuinely cheap deals only
    ttangDep: 'all',             // all | metro | local
    ttangReg: 'all',             // all | lim | JP | SEA | TW | CN | PAC
    ttangPax: 0,                 // 0 | 2 | 4
    ttangShowAll: false,
    toolsSub: saved.toolsSub || 'budget', // budget | split | check | saved
    split: (saved.split && Array.isArray(saved.split.members) && Array.isArray(saved.split.items)) ? saved.split : {
      members: ['나', '친구1'],
      defaultCurr: 'KRW',
      items: [], // [{ id, title, payer, amount, curr, participants, at }]
    },
    checklistMode: saved.checklistMode || 'ovs',
    checklists: saved.checklists || JSON.parse(JSON.stringify(DEFAULT_CHECKLIST)),
    budget: saved.budget || {
      cityKey: 'TYO',
      flightPerPax: 0,
      flightSource: '',
      stayTotal: 0,
      staySource: '',
      foodPerDay: 0,
      transportTotal: 0,
      etcTotal: 0,
    },
    detail: null, // { type:'ovs'|'dom', id, subtab }
  };

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        scope: S.scope,
        month: S.month,
        date: S.date,
        nights: S.nights,
        pax: S.pax,
        themeMode: S.themeMode,
        savedCities: S.savedCities,
        savedPlaces: S.savedPlaces,
        compare: S.compare,
        wizResult: S.wizResult,
        wizBudget: S.wizBudget || 0,
        depAirport: S.depAirport || 'ICN',
        plan: S.plan,
        planFoodTier: S.planFoodTier,
        savedPlans: S.savedPlans,
        activePlanId: S.activePlanId,
        toolsSub: S.toolsSub,
        split: S.split,
        checklistMode: S.checklistMode,
        checklists: S.checklists,
        budget: S.budget,
        tcoOpts: S.tcoOpts,
        leaveMaxDays: S.leaveMaxDays,
        leaveTarget: S.leaveTarget,
        hotelOptions: S.hotelOptions,
        compMatch: S.compMatch,
      }));
    } catch (_) {}
  }

  // Saved Plans Vault helpers (multi-itinerary auto-save & sync)
  function clonePlan(p) {
    return JSON.parse(JSON.stringify(p));
  }
  function makePlanId(p) {
    const m = p && p.meta;
    if (m && m.tp && m.id) return `auto:${m.tp}:${m.id}:${m.nights || 0}:${m.style || 'v'}:${m.stayMode || 'a'}:${m.date || S.date || ''}:${m.ttang ? 'tt' + m.ttang.p : 'r'}${m.presetStay ? ':s' + m.presetStay.slice(0, 10) : ''}`;
    return 'manual:' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  }
  function upsertSavedPlan(plan, { setActive = true, idOverride = null } = {}) {
    if (!plan || !Array.isArray(plan.items)) return null;
    const pid = idOverride || plan.id || makePlanId(plan);
    const rec = {
      ...clonePlan(plan),
      id: pid,
      date: (plan.meta && plan.meta.date) || plan.date || S.date || '',
      foodTier: S.planFoodTier || 'normal',
      savedAt: Date.now(),
    };
    const idx = S.savedPlans.findIndex((x) => x.id === pid);
    if (idx >= 0) S.savedPlans.splice(idx, 1);
    S.savedPlans.unshift(rec);
    if (S.savedPlans.length > 12) {
      // Keep active + newest 12
      S.savedPlans = S.savedPlans.slice(0, 12);
    }
    if (setActive) {
      if (S.planExpandedId && S.planExpandedId === S.activePlanId) S.planExpandedId = pid;
      S.activePlanId = pid;
      S.plan.id = pid;
    }
    return pid;
  }
  function syncActivePlanToSaved() {
    if (!S.plan || !Array.isArray(S.plan.items)) return;
    if (!S.plan.items.length && !S.activePlanId) return;
    const pid = S.activePlanId || S.plan.id || makePlanId(S.plan);
    const rec = {
      ...clonePlan(S.plan),
      id: pid,
      date: (S.plan.meta && S.plan.meta.date) || S.date || '',
      foodTier: S.planFoodTier || 'normal',
      savedAt: Date.now(),
    };
    const idx = S.savedPlans.findIndex((x) => x.id === pid);
    if (idx >= 0) S.savedPlans[idx] = rec;
    else if (S.plan.items.length) S.savedPlans.unshift(rec);
    S.activePlanId = pid;
    S.plan.id = pid;
  }
  function selectSavedPlan(pid) {
    const found = S.savedPlans.find((x) => x.id === pid);
    if (!found) return false;
    S.plan = clonePlan(found);
    S.activePlanId = found.id;
    if (found.date) S.date = found.date;
    if (found.foodTier) S.planFoodTier = found.foodTier;
    if (found.meta) {
      if (found.meta.nights) S.nights = found.meta.nights;
      if (found.meta.pax) S.pax = found.meta.pax;
      S.checklistMode = found.meta.tp === 'ovs' ? 'ovs' : 'dom';
    }
    S.activePlanDay = 1;
    S.planView = 'detail';
    return true;
  }
  function deleteSavedPlan(pid) {
    S.savedPlans = S.savedPlans.filter((x) => x.id !== pid);
    if (S.activePlanId === pid) {
      if (S.savedPlans.length) {
        selectSavedPlan(S.savedPlans[0].id);
      } else {
        S.activePlanId = null;
        S.plan = { title: '나의 다음 여행', dest: '', days: 3, items: [] };
        S.activePlanDay = 1;
        S.planView = 'detail';
      }
    }
    if (S.savedPlans.length < 2 && S.planView === 'compare') S.planView = 'detail';
  }
  // Auto-migrate existing single plan into savedPlans on upgrade
  if (!S.savedPlans.length && S.plan && Array.isArray(S.plan.items) && S.plan.items.length) {
    upsertSavedPlan(S.plan, { setActive: true });
  } else if (S.savedPlans.length && !S.activePlanId) {
    S.activePlanId = S.savedPlans[0].id;
  }

  // Import shared plan from URL hash if present
  function checkShareHash() {
    try {
      const h = location.hash || '';
      if (h.startsWith('#match=')) {
        const b64 = decodeURIComponent(h.slice(7));
        const json = decodeURIComponent(escape(atob(b64)));
        const p = JSON.parse(json);
        if (p && p.a) {
          S.compMatch = { a: p.a, b: p.b || S.compMatch.b };
          persist();
          setTimeout(() => { if (typeof openCompMatchModal === 'function') openCompMatchModal(true); }, 350);
        }
        return;
      }
      if (!h.startsWith('#share=')) return;
      const b64 = decodeURIComponent(h.slice(7));
      const json = decodeURIComponent(escape(atob(b64)));
      const payload = JSON.parse(json);
      if (payload && payload.plan && Array.isArray(payload.plan.items)) {
        S.plan = payload.plan;
        if (payload.date) S.date = payload.date;
        if (payload.nights) S.nights = payload.nights;
        if (payload.pax) S.pax = payload.pax;
        upsertSavedPlan(S.plan, { setActive: true, idOverride: 'shared:' + Date.now() });
        S.planExpandedId = S.activePlanId;
        S.tab = 'plan';
        persist();
        setTimeout(() => showToast('공유받은 여행 일정을 불러왔습니다!'), 300);
      }
    } catch (_) {}
  }

  /* =========================================================================
     3. FORMATTERS, HELPERS & VERIFIED DEEP LINKS
     ========================================================================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtWon = (n) => (typeof n === 'number' && !isNaN(n) && n > 0) ? Math.round(n).toLocaleString('ko-KR') + '원' : '미수집';
  const fmtMan = (n) => {
    if (typeof n !== 'number' || isNaN(n) || n <= 0) return '-';
    const man = Math.round(n / 10000);
    return man + '만';
  };

  function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  }
  function calcNights(d1, d2, fallback = 3, maxN = 10) {
    if (!d1 || !d2) return fallback;
    const diff = Math.round((new Date(`${d2}T00:00:00Z`) - new Date(`${d1}T00:00:00Z`)) / 86400000);
    if (!isFinite(diff) || diff < 1) return 1;
    return Math.min(maxN, diff);
  }
  function fmtDateDot(ds) {
    return ds ? String(ds).replace(/-/g, '.') : '';
  }
  function getCheapestTripTip(tp, id, startDate, curNights, pax = 2) {
    if (!startDate || !id || curNights < 1) return null;
    if (tp === 'ovs') {
      const ym = startDate.slice(0, 7);
      const fs = getCityFareSummary(id, ym, startDate);
      const curFare = (getMonthFares(id, ym).find(([dt]) => dt === startDate) || [])[1] || fs.picked || 0;
      const rooms = Math.max(1, Math.ceil(pax / 2));
      const stayNight = getCityValueBundle(id, ym, 1, pax).stayPerPax || 0;
      // 1) Same start date clearance deal with shorter (or equal) nights that actually beats current fare
      const sameDayTt = getTtangFiltered({ scope: 'group', stealOnly: false, app: id })
        .filter((d) => d.d1 === startDate && d.n >= 1 && d.n <= curNights && d.p > 0)
        .sort((a, b) => a.p - b.p || a.n - b.n);
      if (sameDayTt.length) {
        const best = sameDayTt[0];
        const cutN = curNights - best.n;
        const flightSave = curFare > 0 ? Math.max(0, curFare - best.p) : 0;
        const staySave = cutN > 0 ? stayNight * cutN : 0;
        const totSave = flightSave + staySave;
        if (cutN > 0 && (flightSave >= 15000 || totSave >= 60000)) {
          return {
            date: startDate,
            nights: best.n,
            text: `💡 추천: ${fmtDateShort(startDate)}~${fmtDateShort(addDays(startDate, best.n))} (${best.n}박·-${cutN}박) 땡처리 ${fmtMan(best.p)}${flightSave >= 15000 ? ` · 항공 ${fmtMan(flightSave)}↓` : ''}${staySave >= 10000 ? ` (숙소 포함 ~${fmtMan(totSave)}↓)` : ''}`,
          };
        }
        if (cutN === 0 && flightSave >= 20000) {
          return {
            date: startDate,
            nights: best.n,
            text: `💡 같은 날 땡처리 ${fmtMan(best.p)} (${best.dep_ko}발 · 캐시 대비 ${fmtMan(flightSave)}↓)`,
          };
        }
      }
      // 2) Nearby departure (±1~2 days) with significantly cheaper cached airfare
      if (curFare > 0) {
        const cands = [];
        for (const delta of [-1, 1, -2, 2]) {
          const nd = addDays(startDate, delta);
          if (getTtangLiveDd(nd) < 0) continue;
          const row = getMonthFares(id, nd.slice(0, 7)).find(([dt]) => dt === nd);
          if (row && row[1] > 0 && curFare - row[1] >= 25000) {
            cands.push({ delta, nd, p: row[1], save: curFare - row[1] });
          }
        }
        cands.sort((a, b) => b.save - a.save);
        if (cands.length) {
          const b = cands[0];
          const dir = b.delta < 0 ? `${Math.abs(b.delta)}일 앞당김` : `${b.delta}일 늦춤`;
          return {
            date: b.nd,
            nights: curNights,
            text: `💡 참고: ${fmtDateShort(b.nd)} 출발 (${dir}) · 최근 확인가 ${fmtMan(b.save)}↓`,
          };
        }
      }
      // 3) Shorter stay cost saving (verified stay sample only; note airfare varies by return date)
      if (curNights >= 2 && stayNight >= 20000) {
        const sn = curNights - 1;
        return {
          date: startDate,
          nights: sn,
          text: `💡 1박 줄이면(${sn}박${sn + 1}일) 숙소 1인 ~${fmtMan(stayNight)}↓`,
        };
      }
      return null;
    }
    // Domestic: verified stay savings when trimming 1 night
    if (curNights >= 2) {
      const bun1 = getDomValueBundle(id, 1, pax);
      if (bun1.hasStay && bun1.perPax >= 15000) {
        const sn = curNights - 1;
        return {
          date: startDate,
          nights: sn,
          text: `💡 1박 줄이면(${sn}박${sn + 1}일) 숙소 1인 ~${fmtMan(bun1.perPax)}↓`,
        };
      }
    }
    return null;
  }

  function defaultDatesForMonth(ym) {
    if (S.date && S.date.startsWith(ym)) {
      return { d1: S.date, d2: addDays(S.date, S.nights) };
    }
    const today = getTodayKstStr();
    const fallback = (ym === today.slice(0, 7)) ? addDays(today, 3) : (ym + '-15');
    const base = S.date || fallback;
    return { d1: base, d2: addDays(base, S.nights) };
  }

  function fmtDateShort(ds) {
    if (!ds) return '';
    const [y, m, d] = ds.split('-').map(Number);
    const dow = ['일', '월', '화', '수', '목', '금', '토'][new Date(y, m - 1, d).getDay()];
    return `${m}/${d}(${dow})`;
  }

  function fmtMonthKo(ym) {
    if (!ym) return '';
    const [y, m] = ym.split('-');
    return `${Number(m)}월`;
  }

  function monthIdx(ym) {
    return Number((ym || '2026-12').split('-')[1]) - 1;
  }

  // Verified booking links (Strictly following handoff specification)
  function linkNaverFlights(code, d1, d2, pax = S.pax, dep = S.depAirport || 'ICN') {
    const ap = (AIRPORT_MAP[code] || code).toUpperCase();
    const dp = String(dep || S.depAirport || 'ICN').toUpperCase();
    const f = (s) => String(s || '').replace(/-/g, '');
    return `https://flight.naver.com/flights/international/${dp}-${ap}-${f(d1)}/${ap}-${dp}-${f(d2)}?adult=${Math.max(1, Number(pax) || 1)}&fareType=Y`;
  }
  function linkSkyscanner(code, d1, d2, pax = S.pax, dep = S.depAirport || 'ICN') {
    const ap = (AIRPORT_MAP[code] || code).toLowerCase();
    const dp = String(dep || S.depAirport || 'ICN').toLowerCase();
    const f = (s) => s.replace(/-/g, '').slice(2);
    return `https://www.skyscanner.co.kr/transport/flights/${dp}/${ap}/${f(d1)}/${f(d2)}/?adultsv2=${pax}`;
  }
  function linkGoogleFlights(code, d1, d2, pax = S.pax, dep = S.depAirport || 'ICN') {
    const ap = (AIRPORT_MAP[code] || code).toUpperCase();
    const dp = String(dep || S.depAirport || 'ICN').toUpperCase();
    const n = Math.max(1, Number(pax) || 1);
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${ap} from ${dp} on ${d1} through ${d2} for ${n} ${n === 1 ? 'adult' : 'adults'}`)}&hl=ko&gl=KR&curr=KRW`;
  }
  function linkKayak(code, d1, d2, pax = S.pax, dep = S.depAirport || 'ICN') {
    const ap = (AIRPORT_MAP[code] || code).toUpperCase();
    const dp = String(dep || S.depAirport || 'ICN').toUpperCase();
    const n = Math.max(1, Number(pax) || 1);
    return `https://www.kayak.co.kr/flights/${dp}-${ap}/${d1}/${d2}/${n}adults?currency=KRW`;
  }
  function linkBooking(query, d1, d2, pax = S.pax) {
    return `https://www.booking.com/searchresults.ko.html?ss=${encodeURIComponent(query)}&checkin=${d1}&checkout=${d2}&group_adults=${pax}&no_rooms=${Math.ceil(pax / 2)}&selected_currency=KRW`;
  }
  function linkAirbnb(query, d1, d2, pax = S.pax) {
    return `https://www.airbnb.co.kr/s/${encodeURIComponent(query)}/homes?checkin=${d1}&checkout=${d2}&adults=${pax}`;
  }
  function linkGoogleHotels(query, d1, d2, pax = S.pax) {
    return `https://www.google.com/travel/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&curr=KRW`;
  }
  function linkTripCom(query, d1, d2, pax = S.pax) {
    return `https://kr.trip.com/hotels/list?keyword=${encodeURIComponent(query)}&checkin=${d1.replace(/-/g, '/')}&checkout=${d2.replace(/-/g, '/')}&adult=${pax}&crn=${Math.ceil(pax / 2)}&curr=KRW`;
  }
  function linkAgoda(query, d1, d2, pax = S.pax) {
    // Agoda textToSearch without internal city ID redirects to homepage with reset dates; route to Google Hotels multi-OTA card instead.
    return linkGoogleHotels(query, d1, d2, pax);
  }
  function linkYeogi(baseUrl, d1, d2, pax = S.pax) {
    if (!baseUrl) return `https://www.yeogi.com/domestic-accommodations?checkIn=${d1}&checkOut=${d2}&personal=${pax}`;
    const clean = baseUrl.split('?')[0];
    return `${clean}?checkIn=${d1}&checkOut=${d2}&personal=${pax}`;
  }
  function linkNaverMap(q) {
    return `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
  }
  function linkKakaoMap(q) {
    return linkNaverMap(q);
  }
  function linkGoogleMap(q) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }
  function linkDirections(origin, dest, mode = 'transit', isDom = false) {
    if (isDom) return linkNaverMap(dest || origin || '지도');
    const u = new URL('https://www.google.com/maps/dir/');
    u.searchParams.set('api', '1');
    if (origin) u.searchParams.set('origin', origin);
    if (dest) u.searchParams.set('destination', dest);
    u.searchParams.set('travelmode', mode === 'driving' ? 'driving' : 'transit');
    return u.toString();
  }
  const NAV_ARROW_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 3 3 10.5l7.5 3L13.5 21 21 3z"/></svg>';
  function navIcoHtml(url, isDom = false, label = '') {
    const provider = isDom ? '네이버지도' : '구글맵';
    const tip = label ? `${label} (${provider} 길찾기)` : `${provider} 길찾기`;
    return `<a class="nav-ico-btn ${isDom ? 'dom' : 'ovs'}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(tip)}" aria-label="${esc(tip)}">${NAV_ARROW_SVG}</a>`;
  }
  function getHopSummary(isDom, id, from, to) {
    const f = String(from || '').replace(/\s*도착\s*&\s*주차/, '').slice(0, 10);
    const t = String(to || '').slice(0, 12);
    const pair = (f && t) ? `${f} → ${t}` : (t || f || '다음 장소');
    if (!isDom) return { icon: '🚇', label: `${pair} · 대중교통`, eta: '약 15~25분' };
    if (id === '제주') return { icon: '🚗', label: `${pair} · 자차`, eta: '약 20~40분' };
    if (['서울', '부산', '대구', '인천'].includes(id)) return { icon: '🚇', label: `${pair} · 대중교통`, eta: '약 15~30분' };
    return { icon: '🚗', label: `${pair} · 자차·택시`, eta: '약 10~20분' };
  }
  function getNowKstInfo(diffH = 0, cc = 'KR') {
    const now = new Date();
    const loc = new Date(now.getTime() + (now.getTimezoneOffset() + (9 + (Number(diffH) || 0)) * 60) * 60000);
    const ds = `${loc.getFullYear()}-${String(loc.getMonth() + 1).padStart(2, '0')}-${String(loc.getDate()).padStart(2, '0')}`;
    const dow = loc.getDay();
    const hour = loc.getHours();
    const min = loc.getMinutes();
    const isHol = dow === 0 || dow === 6 || (typeof getHolidayMap === 'function' && getHolidayMap(cc || 'KR').has(ds));
    return { ds, dow, hour, min, hm: hour * 60 + min, isHol };
  }
  function crowdBadgeHtml(kind = 'parking', labelText = '', opts = null) {
    const diffH = opts && typeof opts.diffH === 'number' ? opts.diffH : 0;
    const cc = (opts && opts.cc) || 'KR';
    const isOvs = !!(opts && opts.isOvs);
    const { hour, hm, isHol } = getNowKstInfo(diffH, cc);
    const s = String(labelText || '');
    const isNight = /빛|야시장|불꽃|드론|별빛|트리|야간|디피랑|야경|낭만포차|동궁과|이자카야|술집|바|호프|포차|야키토리/.test(s);
    const isCafe = /카페|커피|베이커리|빵|디저트|젤라또|브런치|찻집|티하우스|cafe|coffee|bakery/i.test(s);
    let lv = 'free';
    let txt = '여유';
    if (kind === 'food') {
      if (isCafe) {
        if (isHol && hm >= 780 && hm < 1020) { lv = 'busy'; txt = '붐빔'; }
        else if ((hm >= 720 && hm < 1050) || (isHol && hm >= 660 && hm < 780)) { lv = 'mid'; txt = '보통'; }
      } else if (isNight) {
        if (hm >= 1080 && hm < 1320) { lv = isHol ? 'busy' : 'mid'; txt = isHol ? '붐빔' : '보통'; }
        else if (hm >= 1020 && hm < 1380) { lv = 'mid'; txt = '보통'; }
      } else {
        const busyLunch = isHol ? (hm >= 690 && hm < 840) : (hm >= 700 && hm < 800);
        const busyDinner = isHol ? (hm >= 1050 && hm < 1230) : (hm >= 1080 && hm < 1200);
        const midBand = (hm >= 660 && hm < 870) || (hm >= 1020 && hm < 1260);
        if (busyLunch || busyDinner) { lv = 'busy'; txt = '붐빔'; }
        else if (midBand) { lv = 'mid'; txt = '보통'; }
      }
    } else if (kind === 'parking') {
      if (isHol && hour >= 11 && hour < 17) { lv = 'busy'; txt = '붐빔'; }
      else if ((isHol && ((hour >= 9 && hour < 11) || (hour >= 17 && hour < 20))) || (!isHol && ((hour >= 12 && hour < 14) || (hour >= 18 && hour < 20)))) { lv = 'mid'; txt = '보통'; }
    } else if (isNight) {
      if (isHol && hour >= 18 && hour < 21) { lv = 'busy'; txt = '붐빔'; }
      else if ((!isHol && hour >= 18 && hour < 21) || hour === 17 || hour === 21) { lv = 'mid'; txt = '보통'; }
    } else {
      if (isHol && hour >= 12 && hour < 17) { lv = 'busy'; txt = '붐빔'; }
      else if ((isHol && ((hour >= 10 && hour < 12) || (hour >= 17 && hour < 19))) || (!isHol && hour >= 13 && hour < 16)) { lv = 'mid'; txt = '보통'; }
    }
    const tzLbl = isOvs ? '현지' : 'KST';
    const mapLbl = isOvs ? '구글맵' : '네이버지도';
    const tip = `현재(${isHol ? '주말·공휴일' : '평일'} ${hour}시 ${tzLbl}) 패턴 기반 추정 · 실시간 혼잡도는 ${mapLbl}에서 확인`;
    return `<span class="crowd-dot ${lv}" title="${esc(tip)}"><i class="cd"></i>${txt} <small>추정</small></span>`;
  }
  function getDomesticSpots(key) {
    const curated = DOM_SPOTS_DATA[key];
    if (Array.isArray(curated) && curated.length) return curated;
    const allActs = [];
    const allParks = [];
    const seen = new Set();
    for (const th of (D.themes || [])) {
      for (const reg of (th.regions || [])) {
        if (reg.r !== key) continue;
        for (const a of (reg.act || [])) {
          if (!a || !a.t || seen.has(a.t)) continue;
          seen.add(a.t);
          allActs.push(a);
        }
        for (const p of (reg.park || [])) allParks.push(p);
      }
    }
    const normParks = allParks.map((p) => {
      const fee = p.fee || p.d || p.desc || '현장·네이버지도 확인';
      return { n: p.n || p.t || p.name || `${key} 공영주차장`, fee, free: /무료/.test(fee), note: p.note || '' };
    }).sort((a, b) => (b.free ? 1 : 0) - (a.free ? 1 : 0));
    const names = allActs.map((a) => a.t);
    return allActs.map((a, idx) => {
      const next = names.filter((_, j) => j !== idx).slice(0, 2);
      return {
        t: a.t,
        cat: (DOM_META[key] && DOM_META[key].badge) || '명소',
        d: a.d || '',
        src: a.src || '',
        course: [a.t, ...next, `${key} 인근 맛집·카페`],
        parking: normParks.length ? normParks.slice(0, 2) : [{ n: `${key} ${a.t.split(/[·(]/)[0].trim()} 인근 공영주차장`, fee: '요금 현장·네이버지도 확인', free: false, note: '무료·공영 우선 검색' }],
      };
    });
  }
  function linkKlook(q) {
    return `https://www.klook.com/ko/search/result/?query=${encodeURIComponent(q)}`;
  }

  /* =========================================================================
     4. DOMAIN DATA SELECTORS (Fares, Climate, Recommendations, Domestic)
     ========================================================================= */
  const OVS_CODES = Object.keys(CLIMATE); // 13 cities including SHA, TAO

  function getMonthFares(code, ym) {
    const today = getTodayKstStr();
    const seedAt = String(D.meta?.at || '').slice(0, 10);
    const seedMd = fmtShortMd(seedAt) || '12/4';
    const byDate = new Map();
    const seedRows = (D.fares && D.fares[ym] && D.fares[ym][code]) || [];
    for (const r of seedRows) {
      if (!Array.isArray(r) || r.length < 2 || typeof r[1] !== 'number' || r[1] <= 0) continue;
      const ds = String(r[0]);
      if (ds < today || !ds.startsWith(ym)) continue;
      const entry = [ds, Math.round(r[1])];
      entry.meta = { src: 'seed', at: seedAt, atMd: seedMd, airline: '', stops: null, d2: '' };
      byDate.set(ds, entry);
    }
    const coreMap = getLiveFareIndex().byCore.get(code);
    if (coreMap) {
      for (const [ds, rec] of coreMap.entries()) {
        if (ds < today || !ds.startsWith(ym)) continue;
        const entry = [ds, rec.price];
        entry.meta = { src: 'live', at: rec.at, atMd: rec.atMd, airline: rec.airline, stops: rec.stops, d2: rec.d2 };
        byDate.set(ds, entry);
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a[0].localeCompare(b[0]));
  }

  function getCityFareSummary(code, ym, targetDate = S.date) {
    const rows = getMonthFares(code, ym);
    if (!rows.length) {
      return { min: null, minDate: null, picked: null, pickedDate: null, exact: false, count: 0, liveCount: 0, isFresh: false, at: '', airline: '', stops: null, d2: '' };
    }
    const liveRows = rows.filter((r) => r.meta?.src === 'live');
    const prefPool = liveRows.length ? liveRows : rows;
    let minRow = prefPool[0];
    for (const r of prefPool) if (r[1] < minRow[1]) minRow = r;
    let absMinRow = rows[0];
    for (const r of rows) if (r[1] < absMinRow[1]) absMinRow = r;

    let pickedRow = minRow;
    let exact = false;
    if (targetDate && targetDate.startsWith(ym)) {
      const exactRow = rows.find((r) => r[0] === targetDate);
      if (exactRow && (exactRow.meta?.src === 'live' || !liveRows.length)) {
        pickedRow = exactRow;
        exact = true;
      } else {
        const target = new Date(targetDate).getTime();
        let best = prefPool[0];
        let bestDiff = Math.abs(new Date(prefPool[0][0]).getTime() - target);
        for (const r of prefPool) {
          const diff = Math.abs(new Date(r[0]).getTime() - target);
          if (diff < bestDiff) { best = r; bestDiff = diff; }
        }
        pickedRow = best;
        if (best[0] === targetDate) exact = true;
      }
    }
    const pm = pickedRow.meta || {};
    return {
      min: absMinRow[1],
      minDate: absMinRow[0],
      picked: pickedRow[1],
      pickedDate: pickedRow[0],
      exact,
      count: rows.length,
      liveCount: liveRows.length,
      isFresh: pm.src === 'live',
      at: pm.atMd || '',
      airline: pm.airline || '',
      stops: pm.stops,
      d2: pm.d2 || '',
    };
  }

  function getCityClimate(code, ym) {
    const c = CLIMATE[code];
    if (!c) return null;
    const idx = monthIdx(ym);
    const tmax = c.tmax[idx];
    const rain = c.rain[idx];
    const ideal = tmax >= 18 && tmax <= 34 && rain <= 150;
    let tip = '';
    if (tmax < 5) tip = '영하권 강추위 · 롱패딩·방한용품 필수';
    else if (tmax < 13) tip = '쌀쌀한 겨울 · 코트·경량패딩 레이어드';
    else if (tmax < 18) tip = '선선한 날씨 · 가벼운 자켓·니트 추천';
    else if (tmax <= 26) tip = '여행 최적 기온 · 얇은 긴팔·가디건';
    else tip = '여름/휴양 기온 · 반팔·선크림·양산';
    if (rain > 150) tip += ' · 우기(우산 필수)';
    return { tmax, rain, ideal, tip, source: c.source };
  }

  // Recommended Countries TOP 3 (Ideal weather: 18~34°C & rain <= 150mm, sorted by lowest fare)
  function getRecommendedCountries(ym) {
    const byCountry = new Map();
    const fallbackByCountry = new Map();
    for (const code of OVS_CODES) {
      const c = CLIMATE[code];
      const cl = getCityClimate(code, ym);
      const fs = getCityFareSummary(code, ym);
      if (!cl || !cl.ideal) continue;
      if (fs.picked) {
        const prev = byCountry.get(c.country);
        if (!prev || fs.picked < prev.fare.picked) {
          byCountry.set(c.country, { country: c.country, flag: c.flag, code, city: c, climate: cl, fare: fs });
        }
      } else {
        const prevF = fallbackByCountry.get(c.country);
        const rank = getPopularRank(c.country) || 99;
        const prevRank = prevF ? (getPopularRank(prevF.country) || 99) : 99;
        if (!prevF || rank < prevRank || (rank === prevRank && cl.rain < prevF.climate.rain)) {
          fallbackByCountry.set(c.country, { country: c.country, flag: c.flag, code, city: c, climate: cl, fare: fs });
        }
      }
    }
    const priced = Array.from(byCountry.values()).sort((a, b) => a.fare.picked - b.fare.picked);
    if (priced.length) return priced.slice(0, 3);
    return Array.from(fallbackByCountry.values())
      .sort((a, b) => ((getPopularRank(a.country) || 99) - (getPopularRank(b.country) || 99)) || (a.climate.rain - b.climate.rain))
      .slice(0, 3);
  }

  function getPopularRank(country) {
    const p = POPULAR_COUNTRIES.find((x) => x.country === country);
    return p ? p.rank : null;
  }

  function calcMedianPrice(arr) {
    const s = (Array.isArray(arr) ? arr : []).map(Number).filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
    if (!s.length) return 0;
    const mid = Math.floor(s.length / 2);
    const raw = (s.length % 2 === 1) ? s[mid] : ((s[mid - 1] + s[mid]) / 2);
    return Math.round(raw / 100) * 100;
  }

  function getSelectedTripWindow(nights = S.nights, pax = S.pax, d1Override = '') {
    const n = Math.max(1, Math.min(10, Number(nights) || Number(S.nights) || 3));
    const p = Math.max(1, Math.min(6, Number(pax) || Number(S.pax) || 2));
    const d1 = (d1Override && /^\d{4}-\d{2}-\d{2}$/.test(d1Override)) ? d1Override : defaultDatesForMonth(S.month).d1;
    const d2 = addDays(d1, n);
    return { d1, d2, nights: n, pax: p, ym: d1.slice(0, 7), winMd: fmtWinMd(d1, d2) };
  }

  function filterMedianStayPool(items) {
    if (!items.length) return { pool: [], motelFiltered: false };
    const noHostel = items.filter((x) => !x._isHostel);
    const base = noHostel.length ? noHostel : items;
    const noMotel = base.filter((x) => !x._isMotel);
    const motelFiltered = noMotel.length >= 3 && noMotel.length < base.length;
    const step2 = motelFiltered ? noMotel : base;
    const good = step2.filter((x) => x._rt >= 7.5 || x._rt === 0);
    return { pool: good.length >= 3 ? good : step2, motelFiltered };
  }

  function getCachedStayVerifyAny(base, yid, hkey, d1, d2, pax) {
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    const fullCk = `${base}|${yid}|${hkey}|${d1}|${d2}|${p}`;
    let v = getVerifyStayCached(fullCk);
    if (v) return v;
    if (yid && hkey) {
      v = getVerifyStayCached(`${fullCk}|fy`);
      if (v) return v;
      v = getVerifyStayCached(`${base}|${yid}||${d1}|${d2}|${p}`);
      if (v) return v;
      v = getVerifyStayCached(`${base}||${hkey}|${d1}|${d2}|${p}`);
      if (v) return v;
    }
    return null;
  }

  // Strictly separates exact-date (d1~d2, pax) stay prices from bundled fallback reference prices (never mixes dates)
  function collectCityStayPrices(isDom, id, d1, d2, pax = S.pax) {
    const base = getLiveProxyUrl();
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    const winKey = `${d1}~${d2}`;
    const usdKrw = FX.rates.KRW || (isDom ? DOM_LIVE.meta?.fx?.usd_krw : OVS_HOTELS_META?.fx?.usd_krw) || 1353.95;
    const xIn = (isDom ? DOM_LIVE.meta?.chk_in : OVS_HOTELS_META?.chk_in) || '';
    const xOut = (isDom ? DOM_LIVE.meta?.chk_out : OVS_HOTELS_META?.chk_out) || '';
    const isXotExact = Boolean(xIn && xOut && xIn === d1 && xOut === d2);
    const xotWinKey = (xIn && xOut) ? `${xIn}~${xOut}` : '';

    let rawList = [];
    if (isDom) {
      const cur = getDomesticStayCurated(id);
      const ext = getDomesticThemedExtras(id);
      rawList = [...(cur.luxury || []), ...(cur.unique || []), ...getDomesticStays(id), ...ext.all];
    } else {
      rawList = (OVS_HOTELS && OVS_HOTELS[id]) || [];
    }

    const seenY = new Set();
    const seenH = new Set();
    const seenN = new Set();
    const allItems = [];
    const exact = [];
    const fallback = [];
    let checkedCount = 0;
    let soldOutCount = 0;
    let hasLive = false;
    let verifiableCount = 0;
    let uncheckedVerifiable = 0;

    for (const x of rawList) {
      if (!x || !x.name) continue;
      const yid = isDom ? extractYeogiId(x) : '';
      const hkey = getStayHotelKey(x);
      const nKey = normHotelName(x.name).strict;
      if ((yid && seenY.has(yid)) || (hkey && seenH.has(hkey)) || (!yid && !hkey && nKey && seenN.has(nKey))) continue;
      if (yid) seenY.add(yid);
      if (hkey) seenH.add(hkey);
      if (nKey) seenN.add(nKey);

      const yRec = yid ? getYeogiRecord(yid) : null;
      const liveV = (yid || hkey) ? getCachedStayVerifyAny(base, yid, hkey, d1, d2, p) : null;
      const grade = String(liveV?.yeogi?.grade || yRec?.grade || '').trim();
      const atype = String(x.type || '').trim();
      const blob = `${x.name} ${atype} ${grade}`;
      const isHostel = MEDIAN_HOSTEL_RE.test(blob);
      const isMotel = MEDIAN_MOTEL_RE.test(blob);
      const rt = isDom
        ? (Number(yRec?.rate) || (x.ta_rating ? Number(x.ta_rating) * 2 : Number(x.rating) || 0))
        : (x.rating ? Number(x.rating) * 2 : 0);

      let refPn = 0;
      let refWin = '';
      if (isDom) {
        const ys = yid ? getYeogiSample(yid, d1, d2, p) : { exact: null, fallback: null, fallbackWin: '' };
        const xRate = hkey ? getDomCuratedRate({ hotel_key: hkey }) : null;
        const xPrice = (xRate ? xRate.krw : 0) || (x._isExtra && Number(x.price) > 0 ? Number(x.price) : 0);
        if (ys.exact && ys.exact.av && Number(ys.exact.p) > 0) { refPn = Number(ys.exact.p); refWin = winKey; }
        else if (ys.fallback && Number(ys.fallback.p) > 0) { refPn = Number(ys.fallback.p); refWin = ys.fallbackWin || YEOGI_LIVE.meta?.default_win || ''; }
        else if (xPrice > 0) { refPn = xPrice; refWin = xotWinKey; }
        else if (!x._isExtra && typeof x.price === 'number' && x.price > 0) { refPn = Number(x.price); refWin = ''; }

        const item = { raw: x, name: x.name, yid, hkey, grade, _rt: rt, _isHostel: isHostel, _isMotel: isMotel, _refPn: refPn, _refWin: refWin, _checked: false };
        if (liveV && typeof liveV.available === 'boolean') {
          item._checked = true;
          if (!isHostel) checkedCount++;
          if (liveV.available === true && liveV.best?.krw > 0) {
            const yOta = (liveV.otas || []).find((o) => o.ota === '여기어때' && o.krw > 0);
            exact.push({ ...item, _pn: Number(yOta ? yOta.krw : liveV.best.krw), _src: 'live' });
            hasLive = true;
          } else if (liveV.available === false && !isHostel) {
            soldOutCount++;
          }
        } else if (ys.exact && ys.exact.av && Number(ys.exact.p) > 0) {
          item._checked = true;
          if (!isHostel) checkedCount++;
          exact.push({ ...item, _pn: Number(ys.exact.p), _src: 'yeogi_bundle' });
        } else if (isXotExact && xPrice > 0) {
          item._checked = true;
          if (!isHostel) checkedCount++;
          exact.push({ ...item, _pn: xPrice, _src: 'xot_bundle' });
        } else if (ys.exact && ys.exact.av === false && (!hkey || isXotExact)) {
          item._checked = true;
          if (!isHostel) { checkedCount++; soldOutCount++; }
        } else if (isXotExact && !yid && hkey && !xPrice) {
          item._checked = true;
          if (!isHostel) checkedCount++;
        }

        if (refPn > 0) fallback.push({ ...item, _pn: refPn, _win: refWin });
        if (!isHostel && (yid || hkey)) {
          verifiableCount++;
          if (!item._checked) uncheckedVerifiable++;
        }
        allItems.push(item);
      } else {
        const xPrice = x.min_usd ? Math.round((x.min_usd * usdKrw) / 100) * 100 : 0;
        refPn = xPrice;
        refWin = xotWinKey;
        const item = { raw: x, name: x.name, yid: '', hkey, grade: '', _rt: rt, _isHostel: isHostel, _isMotel: false, _refPn: refPn, _refWin: refWin, _checked: false };
        if (liveV && typeof liveV.available === 'boolean') {
          item._checked = true;
          if (!isHostel) checkedCount++;
          if (liveV.available === true && liveV.best?.krw > 0) {
            exact.push({ ...item, _pn: Number(liveV.best.krw), _src: 'live' });
            hasLive = true;
          } else if (liveV.available === false && !isHostel) {
            soldOutCount++;
          }
        } else if (isXotExact) {
          item._checked = true;
          if (!isHostel) checkedCount++;
          if (xPrice > 0) exact.push({ ...item, _pn: xPrice, _src: 'xot_bundle' });
        } else if (hkey && OVS_HOTELS_SAMPLES && OVS_HOTELS_SAMPLES[winKey] && Object.prototype.hasOwnProperty.call(OVS_HOTELS_SAMPLES[winKey], hkey)) {
          const sv = OVS_HOTELS_SAMPLES[winKey][hkey];
          item._checked = true;
          if (!isHostel) checkedCount++;
          if (Array.isArray(sv) && Number(sv[0]) > 0) {
            exact.push({ ...item, _pn: Math.round((Number(sv[0]) * usdKrw) / 100) * 100, _src: 'xot_sample' });
          } else if (sv === 0 && !isHostel) {
            soldOutCount++;
          }
        }
        if (refPn > 0) fallback.push({ ...item, _pn: refPn, _win: refWin });
        if (!isHostel && hkey) {
          verifiableCount++;
          if (!item._checked) uncheckedVerifiable++;
        }
        allItems.push(item);
      }
    }

    const doneKey = `${base}|${isDom ? 'dom' : 'ovs'}|${id}|${d1}|${d2}|${p}`;
    const doneTs = cityMedianDone.get(doneKey) || 0;
    const isDoneFresh = doneTs > 0 && (Date.now() - doneTs < VERIFY_STAY_TTL_MS);
    const isDefaultBundled = isDom
      ? Boolean(isXotExact && p <= 2 && (YEOGI_LIVE.meta?.default_win === winKey || YEOGI_LIVE.meta?.weekend_win === winKey))
      : Boolean(isXotExact);

    const exactFiltered = filterMedianStayPool(exact);
    // Keep fallback consistent on a single primary window (prefer default bundled window)
    let fallbackWinKey = '';
    if (fallback.length) {
      const counts = new Map();
      for (const f of fallback) {
        if (!f._win) continue;
        counts.set(f._win, (counts.get(f._win) || 0) + 1);
      }
      const prefWin = isDom ? (YEOGI_LIVE.meta?.default_win || xotWinKey) : xotWinKey;
      if (prefWin && counts.get(prefWin) >= 1) fallbackWinKey = prefWin;
      else {
        let bestC = 0;
        for (const [w, c] of counts.entries()) if (c > bestC) { bestC = c; fallbackWinKey = w; }
      }
    }
    const fbSameWin = fallbackWinKey ? fallback.filter((f) => f._win === fallbackWinKey) : fallback;
    const fallbackFiltered = filterMedianStayPool(fbSameWin.length >= 2 ? fbSameWin : fallback);
    const fallbackWinMd = fallbackWinKey ? fmtWinMd(...fallbackWinKey.split('~')) : '';

    const needsLiveMedian = Boolean(
      !isDoneFresh
      && !isDefaultBundled
      && uncheckedVerifiable > 0
      && exactFiltered.pool.length < 5
      && !(checkedCount >= 5 && exactFiltered.pool.length >= 3)
    );
    const isExactDate = exactFiltered.pool.length > 0;
    const allSoldOut = !isExactDate && soldOutCount > 0 && !needsLiveMedian;

    return {
      allItems,
      exactPool: exactFiltered.pool,
      fallbackPool: fallbackFiltered.pool,
      fallbackWinMd,
      isExactDate,
      isLiveFetched: hasLive,
      isMotelFiltered: isExactDate ? exactFiltered.motelFiltered : fallbackFiltered.motelFiltered,
      checkedCount,
      soldOutCount,
      verifiableCount,
      uncheckedVerifiable,
      needsLiveMedian,
      allSoldOut,
      doneKey,
    };
  }

  function pickStratified(sortedArr, targetCount) {
    if (sortedArr.length <= targetCount) return sortedArr.slice();
    const out = [];
    const used = new Set();
    for (let i = 0; i < targetCount; i++) {
      const idx = Math.round((i * (sortedArr.length - 1)) / (targetCount - 1));
      if (!used.has(idx)) { used.add(idx); out.push(sortedArr[idx]); }
    }
    return out;
  }

  function orderMedianFirst(arr) {
    if (arr.length <= 2) return arr.slice();
    const mid = Math.floor(arr.length / 2);
    const out = [arr[mid]];
    for (let i = 0; i < arr.length; i++) if (i !== mid) out.push(arr[i]);
    return out;
  }

  function pickMedianSampleStays(isDom, id, d1, d2, pax, freeEps, targetCount = 5, includeAllXot = false) {
    const canY = isDom && freeEps.includes('yeogi');
    const canX = freeEps.includes('xotelo');
    if (!canY && !canX) return [];
    const col = collectCityStayPrices(isDom, id, d1, d2, pax);
    const eligible = col.allItems.filter((x) => !x._isHostel && ((x.yid && canY) || (x.hkey && canX)));
    const nonMotel = eligible.filter((x) => !x._isMotel);
    let pool = nonMotel.length >= 3 ? nonMotel : eligible;
    if (isDom && canY && !includeAllXot) {
      const yeogiOnly = pool.filter((x) => x.yid);
      if (yeogiOnly.length >= 5) pool = yeogiOnly;
    }
    pool.sort((a, b) => {
      const ap = a._refPn > 0 ? a._refPn : 9e9;
      const bp = b._refPn > 0 ? b._refPn : 9e9;
      return ap - bp;
    });
    const chosen = includeAllXot
      ? pickStratified(pool.filter((x) => !x._checked), targetCount)
      : pickStratified(pool, targetCount).filter((x) => !x._checked);
    return chosen;
  }

  async function hydrateCityMedian(isDom, id, d1, d2, pax, freeEps, opts = null) {
    const onProgress = typeof opts === 'function' ? opts : opts?.onProgress;
    const isAlive = (opts && typeof opts.isAlive === 'function') ? opts.isAlive : () => true;
    const base = getLiveProxyUrl();
    const p = Math.max(1, Math.min(6, Number(pax) || 2));
    const doneKey = `${base}|${isDom ? 'dom' : 'ovs'}|${id}|${d1}|${d2}|${p}`;
    const prevTs = cityMedianDone.get(doneKey) || 0;
    if (prevTs && Date.now() - prevTs < VERIFY_STAY_TTL_MS) return;
    if (cityMedianInflight.has(doneKey)) return cityMedianInflight.get(doneKey);

    const task = (async () => {
      const picks1 = orderMedianFirst(pickMedianSampleStays(isDom, id, d1, d2, p, freeEps, 5, false));
      let anyOk = false;
      let aborted = false;
      let lastNotifiedCnt = collectCityStayPrices(isDom, id, d1, d2, p).exactPool.length;
      const notifyIfReady = () => {
        if (typeof onProgress !== 'function' || !isAlive()) return;
        const curCnt = collectCityStayPrices(isDom, id, d1, d2, p).exactPool.length;
        if (curCnt >= 1 && curCnt > lastNotifiedCnt) {
          lastNotifiedCnt = curCnt;
          try { onProgress(); } catch (_) {}
        }
      };
      if (picks1.length) {
        await runPool(picks1, 5, async (st) => {
          if (!isAlive()) { aborted = true; return null; }
          const r = await verifyOneStaySpan({
            yeogiId: st.yid, hotelKey: st.hkey, d1, d2, pax: p, freeEps,
            allowBundled: true, fastYeogiFirst: true, xotTimeoutMs: 12000,
          });
          if (r && typeof r.available === 'boolean') anyOk = true;
          notifyIfReady();
          return r;
        });
      }
      if (!aborted && isAlive()) {
        const after1 = collectCityStayPrices(isDom, id, d1, d2, p);
        if (after1.exactPool.length < 3 && after1.uncheckedVerifiable > 0) {
          const picks2 = pickMedianSampleStays(isDom, id, d1, d2, p, freeEps, 4, true);
          if (picks2.length) {
            await runPool(picks2, 5, async (st) => {
              if (!isAlive()) { aborted = true; return null; }
              const r = await verifyOneStaySpan({
                yeogiId: st.yid, hotelKey: st.hkey, d1, d2, pax: p, freeEps,
                allowBundled: true, fastYeogiFirst: true, xotTimeoutMs: 12000,
              });
              if (r && typeof r.available === 'boolean') anyOk = true;
              notifyIfReady();
              return r;
            });
          }
        }
      }
      if (!aborted && (anyOk || !picks1.length)) cityMedianDone.set(doneKey, Date.now());
      if (typeof onProgress === 'function' && isAlive()) { try { onProgress(); } catch (_) {} }
    })().finally(() => { cityMedianInflight.delete(doneKey); });

    cityMedianInflight.set(doneKey, task);
    return task;
  }

  function fmtThemeBudget(tp, id, bun, checking = false) {
    const isDom = tp === 'dom';
    const hasData = isDom ? bun.hasStay : ((bun.hasFlight ? bun.totalWithFoodPerPax : (bun.stayPerPax + bun.transitPerPax + bun.foodPerPax)) > 0);
    if (!hasData) {
      return { priceText: '상세', priceCls: isDom ? 'dom' : '', subText: isDom ? (id === '제주' ? '숙소·렌터카' : '숙소') : '상세 보기', breakHtml: '', isRef: false };
    }
    const tot = isDom ? bun.totalAllInPerPax : (bun.hasFlight ? bun.totalWithFoodPerPax : (bun.stayPerPax + bun.transitPerPax + bun.foodPerPax));
    const stayPp = isDom ? bun.perPax : bun.stayPerPax;
    const pn = isDom ? bun.perNight : bun.roomPerNight;
    const cntTag = (bun.isExactDate && bun.stayCount > 0) ? `·${bun.stayCount}곳` : '';
    const stayTag = pn > 0 ? `🏨${fmtMan(stayPp)}(${fmtMan(pn)}×${bun.nights}박${cntTag})` : `🏨${fmtMan(stayPp)}`;
    const parts = isDom
      ? [stayTag, `🍽${fmtMan(bun.foodPerPax)}`, bun.rentalPerPax ? `🚗${fmtMan(bun.rentalPerPax)}` : '', id === '제주' ? '항공별도' : '교통별도']
      : (bun.hasFlight
        ? [`✈${fmtMan(bun.flightPerPax)}`, stayTag, bun.transitPerPax ? `🚇${fmtMan(bun.transitPerPax)}` : '', `🍽${fmtMan(bun.foodPerPax)}`]
        : [stayTag, bun.transitPerPax ? `🚇${fmtMan(bun.transitPerPax)}` : '', `🍽${fmtMan(bun.foodPerPax)}`, '항공별도']);
    const brkHtml = parts.filter(Boolean).map((t) => `<span style="white-space:nowrap;">${esc(t)}</span>`).join(' · ');

    if (bun.allSoldOut) {
      return {
        priceText: '매진 다수',
        priceCls: `${isDom ? 'dom ' : ''}is-ref`,
        subText: `${bun.winMd} 확인`,
        breakHtml: bun.sampleWinMd ? `<span style="white-space:nowrap;">참고 약 ${fmtWon(tot)} (${esc(bun.sampleWinMd)})</span>` : '',
        isRef: true,
      };
    }
    if (bun.isExactDate) {
      return {
        priceText: `약 ${fmtWon(tot)}`,
        priceCls: isDom ? 'dom' : '',
        subText: `1인·${bun.nights}박${bun.nights + 1}일 (${bun.winMd})${!isDom && !bun.hasFlight ? '·항공별도' : ''}`,
        breakHtml: brkHtml,
        isRef: false,
      };
    }
    if (checking) {
      return {
        priceText: '⏳ 확인 중…',
        priceCls: `${isDom ? 'dom ' : ''}is-checking`,
        subText: `${bun.winMd} 계산 중`,
        breakHtml: bun.sampleWinMd ? `<span style="white-space:nowrap;">참고 약 ${fmtWon(tot)} (${esc(bun.sampleWinMd)})</span>` : '',
        isRef: true,
      };
    }
    return {
      priceText: `참고 ${fmtWon(tot)}`,
      priceCls: `${isDom ? 'dom ' : ''}is-ref`,
      subText: `${bun.sampleWinMd || '표본'} 기준`,
      breakHtml: brkHtml,
      isRef: true,
    };
  }

  function fmtRecBudgetBadge(bun, checking = false) {
    if (!bun || !bun.hasFlight || !bun.totalWithFoodPerPax) return '';
    if (checking && !bun.isExactDate) return `⏳ ${bun.winMd} 확인 중…`;
    if (bun.allSoldOut) return `매진 다수 · 참고 ${fmtMan(bun.totalWithFoodPerPax)}원`;
    if (bun.isExactDate) return `💰 ${bun.nights}박 1인 약 ${fmtMan(bun.totalWithFoodPerPax)}원 (${bun.winMd})`;
    return `💰 ${bun.nights}박 1인 참고 ${fmtMan(bun.totalWithFoodPerPax)}원 (${bun.sampleWinMd || '표본'})`;
  }

  function getOvsWeatherBanner(moNum) {
    if (moNum === 12) return { ico: '☀️', title: '12월, 롱패딩 벗어던질 TOP 3', wit: '“한국은 영하인데 여긴 반팔! 연말 눈치게임 이기는 햇살 맛집”' };
    if (moNum === 1) return { ico: '☀️', title: '1월, 추위 피해 도망갈 TOP 3', wit: '“새해 첫 사치는 따뜻한 바람. 지금 제일 잘나가는 피한지 3곳”' };
    if (moNum === 2) return { ico: '☀️', title: '2월, 봄을 먼저 훔쳐올 TOP 3', wit: '“꽃샘추위? 그런 거 모릅니다. 겨울 끝자락 햇살 충전 코스”' };
    if (moNum >= 3 && moNum <= 5) return { ico: '🌤️', title: `${moNum}월, 걷기만 해도 화보 TOP 3`, wit: '“우산은 두고 선글라스만. 1년 중 제일 쾌적한 갓벽 날씨”' };
    if (moNum >= 6 && moNum <= 8) return { ico: '🌊', title: `${moNum}월, 장마 피해 떠날 TOP 3`, wit: '“습도 탈출! 파란 하늘 보장하는 여름 햇살 라인업”' };
    return { ico: '🍂', title: `${moNum}월, 바람이 다 해주는 TOP 3`, wit: '“덥지도 춥지도 않은 황금 기온. 지금 안 가면 손해인 3곳”' };
  }

  function fmtNo1Budget(tp, id, bun, checking = false) {
    const isDom = tp === 'dom';
    const tot = isDom ? bun.totalAllInPerPax : bun.totalWithFoodPerPax;
    const tag = isDom
      ? `🏨${fmtMan(bun.perPax)} · 🍽${fmtMan(bun.foodPerPax)}${bun.rentalPerPax ? ` · 🚗${fmtMan(bun.rentalPerPax)}` : ''} (${id === '제주' ? '항공별도' : '교통별도'})`
      : `✈${fmtMan(bun.flightPerPax)} · 🏨${fmtMan(bun.stayPerPax)}${bun.isExactDate ? `(${bun.stayCount}곳)` : ' 참고'} · 🍽${fmtMan(bun.foodPerPax)}`;
    if (bun.allSoldOut) return { priceText: '매진 다수', priceCls: 'b-px-ref', subText: `${bun.winMd} · 참고 ${fmtWon(tot)}`, breakText: tag };
    if (bun.isExactDate) return { priceText: fmtWon(tot), priceCls: '', subText: `1인 · ${bun.winMd} (${bun.nights}박${bun.nights + 1}일)`, breakText: tag };
    if (checking) return { priceText: '⏳ 확인 중…', priceCls: 'b-px-checking', subText: `${bun.winMd} 보통가 계산 중`, breakText: bun.sampleWinMd ? `참고 ${fmtWon(tot)} (숙소 ${bun.sampleWinMd})` : tag };
    return { priceText: `참고 ${fmtWon(tot)}`, priceCls: 'b-px-ref', subText: `1인 · 숙소 ${bun.sampleWinMd || '표본'} 참고`, breakText: tag };
  }

  function fmtValBudget(tp, bun, checking = false) {
    const isDom = tp === 'dom';
    const tot = isDom ? bun.totalAllInPerPax : bun.totalWithFoodPerPax;
    const stayPp = isDom ? bun.perPax : bun.stayPerPax;
    const pn = isDom ? bun.perNight : bun.roomPerNight;
    const totAll = isDom ? bun.totalAllInAll : bun.totalWithFoodAll;
    const metaTag = bun.isExactDate
      ? `보통 ${fmtMan(pn)}×${bun.nights}박(${bun.stayCount}곳)`
      : `참고 ${fmtMan(pn)}×${bun.nights}박`;
    const tailMeta = [bun.isExactDate ? bun.winMd : (bun.sampleWinMd ? `${bun.sampleWinMd} 참고` : ''), bun.pax > 1 ? `${bun.pax}명 ${fmtMan(totAll)}` : ''].filter(Boolean).join(' · ');
    const breakHtml = isDom
      ? `<span>🏨${fmtMan(stayPp)}</span><span style="color:#f59e0b;font-weight:700;">🍽${fmtMan(bun.foodPerPax)}</span>${bun.rentalPerPax ? `<span style="color:#38bdf8;font-weight:700;">🚗${fmtMan(bun.rentalPerPax)}</span>` : ''}<span>· ${esc(metaTag)}</span>${tailMeta ? `<span style="opacity:.75;">(${esc(tailMeta)})</span>` : ''}`
      : `<span style="color:#60a5fa;font-weight:700;">✈${fmtMan(bun.flightPerPax)}</span><span style="color:#34d399;font-weight:700;">🏨${fmtMan(stayPp)}</span><span style="color:#a78bfa;font-weight:700;">🚇${fmtMan(bun.transitPerPax)}</span><span style="color:#f59e0b;font-weight:700;">🍽${fmtMan(bun.foodPerPax)}</span>${pn > 0 ? `<span style="opacity:.78;">· ${esc(metaTag)}</span>` : ''}${tailMeta ? `<span style="opacity:.75;">(${esc(tailMeta)})</span>` : ''}`;
    if (bun.allSoldOut) return { priceText: '매진 다수', priceCls: 'b-px-ref', subText: '/확인', breakHtml };
    if (bun.isExactDate) return { priceText: fmtWon(tot), priceCls: '', subText: `/1인·${bun.nights}박`, breakHtml };
    if (checking) return { priceText: '⏳ 확인 중…', priceCls: 'b-px-checking', subText: '/계산 중', breakHtml: bun.sampleWinMd ? `<span>참고 ${fmtWon(tot)} (${esc(bun.sampleWinMd)})</span>` : breakHtml };
    return { priceText: `참고 ${fmtWon(tot)}`, priceCls: 'b-px-ref', subText: '/참고', breakHtml };
  }

  function fmtSimpleDomBudget(bun, checking = false) {
    if (!bun.hasStay) return { priceText: '상세', priceCls: 'muted', subText: '3종 숙소' };
    if (bun.allSoldOut) return { priceText: '매진 다수', priceCls: 'b-px-ref', subText: `${bun.winMd} 확인` };
    if (bun.isExactDate) return { priceText: `약 ${fmtWon(bun.totalAllInPerPax)}`, priceCls: 'coral', subText: `1인·${bun.winMd}` };
    if (checking) return { priceText: '⏳ 확인 중…', priceCls: 'b-px-checking', subText: `${bun.winMd} 확인 중` };
    return { priceText: `참고 ${fmtWon(bun.totalAllInPerPax)}`, priceCls: 'b-px-ref', subText: `${bun.sampleWinMd || '표본'} 기준` };
  }

  function patchBudgetCityDom(mainEl, tp, id, checking = false) {
    if (!mainEl) return;
    const keyAttr = `${tp}:${id}`;
    const els = Array.from(mainEl.querySelectorAll('[data-budget-city]')).filter((el) => el.dataset.budgetCity === keyAttr);
    if (!els.length) return;
    const isDom = tp === 'dom';
    const bun = isDom ? getDomValueBundle(id, S.nights, S.pax) : getCityValueBundle(id, S.month, S.nights, S.pax);
    for (const el of els) {
      const role = el.dataset.budgetRole || '';
      const pEl = el.querySelector('[data-b-price]');
      const sEl = el.querySelector('[data-b-sub]');
      const bEl = el.querySelector('[data-b-break]');
      if (role === 'theme') {
        const f = fmtThemeBudget(tp, id, bun, checking);
        if (pEl) { pEl.textContent = f.priceText; pEl.className = `theme-reg-price ${f.priceCls}`.trim(); }
        if (sEl) sEl.textContent = f.subText;
        if (bEl) { bEl.innerHTML = f.breakHtml; bEl.classList.toggle('is-ref', f.isRef); }
      } else if (role === 'no1') {
        const f = fmtNo1Budget(tp, id, bun, checking);
        if (pEl) { pEl.textContent = f.priceText; pEl.className = f.priceCls; }
        if (sEl) sEl.textContent = f.subText;
        if (bEl) bEl.textContent = f.breakText;
      } else if (role === 'val') {
        const f = fmtValBudget(tp, bun, checking);
        if (pEl) { pEl.textContent = f.priceText; pEl.className = f.priceCls; }
        if (sEl) sEl.textContent = f.subText;
        if (bEl) bEl.innerHTML = f.breakHtml;
      } else if (role === 'card' || role === 'top') {
        const f = fmtSimpleDomBudget(bun, checking);
        if (pEl) { pEl.textContent = f.priceText; pEl.className = role === 'card' ? `price-main ${f.priceCls}` : (f.priceCls === 'coral' ? '' : f.priceCls); }
        if (sEl) sEl.textContent = f.subText;
      } else if (role === 'rec') {
        const txt = fmtRecBudgetBadge(bun, checking);
        el.textContent = txt;
        el.style.display = txt ? '' : 'none';
      }
    }
  }

  function patchBudgetFoldSubs(mainEl) {
    if (!mainEl) return;
    const domSub = mainEl.querySelector('[data-fold-sub="domVal"]');
    if (domSub) {
      const ranked = getAllDomesticKeys()
        .map((k) => getDomValueBundle(k, S.nights, S.pax))
        .filter((b) => b.hasStay && (!S.domValFestOnly || b.festCount > 0))
        .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalAllInPerPax - b.totalAllInPerPax);
      const top = ranked[0];
      if (top) {
        domSub.textContent = top.isExactDate
          ? `1위 ${top.key} · ${fmtWon(top.totalAllInPerPax)}/인 (${top.winMd})`
          : `참고 1위 ${top.key} · ${top.sampleWinMd || '표본'} 기준 (펼쳐서 확인)`;
      }
      const vList = mainEl.querySelector('.value-panel.dom-theme .value-list');
      if (vList) {
        const cards = Array.from(vList.querySelectorAll('[data-budget-role="val"]'));
        const byKey = new Map(ranked.map((b) => [b.key, b]));
        cards.sort((a, b) => {
          const ba = byKey.get((a.dataset.budgetCity || '').slice(4));
          const bb = byKey.get((b.dataset.budgetCity || '').slice(4));
          return ((bb?.isExactDate ? 1 : 0) - (ba?.isExactDate ? 1 : 0)) || ((ba?.totalAllInPerPax || 9e9) - (bb?.totalAllInPerPax || 9e9));
        });
        cards.forEach((c, i) => {
          c.classList.toggle('rank-1', i === 0);
          const rk = c.querySelector('.vc-rank');
          if (rk) rk.textContent = String(i + 1);
          const bar0 = c.querySelector('.cost-bar > span:first-child');
          if (bar0) bar0.style.background = i === 0 ? '#10b981' : '#f43f5e';
          vList.appendChild(c);
        });
      }
    }
    const ovsSub = mainEl.querySelector('[data-fold-sub="ovsVal"]');
    if (ovsSub) {
      const ranked = OVS_CODES
        .map((cd) => getCityValueBundle(cd, S.month, S.nights, S.pax))
        .filter((b) => b.hasFlight && (!S.valueWeatherOnly || b.climate.ideal))
        .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalWithFoodPerPax - b.totalWithFoodPerPax);
      const top = ranked[0];
      if (top) {
        ovsSub.textContent = top.isExactDate
          ? `1위 ${top.city.flag} ${top.city.name} · ${fmtWon(top.totalWithFoodPerPax)}/인 (${top.winMd})`
          : `참고 1위 ${top.city.flag} ${top.city.name} · ${top.sampleWinMd || '표본'} 기준 (펼쳐서 확인)`;
      }
      const vList = mainEl.querySelector('.value-panel:not(.dom-theme) .value-list');
      if (vList) {
        const cards = Array.from(vList.querySelectorAll('[data-budget-role="val"]'));
        const byKey = new Map(ranked.map((b) => [b.code, b]));
        cards.sort((a, b) => {
          const ba = byKey.get((a.dataset.budgetCity || '').slice(4));
          const bb = byKey.get((b.dataset.budgetCity || '').slice(4));
          return ((bb?.isExactDate ? 1 : 0) - (ba?.isExactDate ? 1 : 0)) || ((ba?.totalWithFoodPerPax || 9e9) - (bb?.totalWithFoodPerPax || 9e9));
        });
        cards.forEach((c, i) => {
          c.classList.toggle('rank-1', i === 0);
          const rk = c.querySelector('.vc-rank');
          if (rk) rk.textContent = String(i + 1);
          vList.appendChild(c);
        });
      }
    }
  }

  async function hydrateHomeBudgets(mainEl) {
    if (!mainEl || S.tab !== 'explore' || S.detail) return;
    const gen = ++_homeBudgetGen;
    const isAlive = () => gen === _homeBudgetGen && S.tab === 'explore' && !S.detail && document.body.contains(mainEl);
    const base = getLiveProxyUrl();
    const win = getSelectedTripWindow();
    const seen = new Set();
    const targets = [];
    for (const el of mainEl.querySelectorAll('[data-budget-city]')) {
      if (el.offsetParent === null) continue;
      const spec = el.dataset.budgetCity || '';
      if (!spec || seen.has(spec)) continue;
      const sep = spec.indexOf(':');
      if (sep < 1) continue;
      const tp = spec.slice(0, sep);
      const id = spec.slice(sep + 1);
      const isDom = tp === 'dom';
      const bun = isDom ? getDomValueBundle(id, win.nights, win.pax) : getCityValueBundle(id, win.ym, win.nights, win.pax);
      if (bun.needsLiveMedian) {
        seen.add(spec);
        const isNo1 = el.dataset.budgetRole === 'no1';
        targets.push({ tp, id, isDom, isNo1, hasExact: bun.isExactDate, doneKey: `${base}|${tp}|${id}|${win.d1}|${win.d2}|${win.pax}`, anyOk: false, aborted: false, lastCnt: bun.isExactDate ? bun.stayCount : 0 });
      }
    }
    if (!targets.length) return;
    // Always prioritize AI PICK hero banner first
    targets.sort((a, b) => (b.isNo1 ? 1 : 0) - (a.isNo1 ? 1 : 0));
    for (const t of targets) {
      if (!t.hasExact) patchBudgetCityDom(mainEl, t.tp, t.id, true);
    }
    if (!targets[0].isNo1) {
      await new Promise((r) => setTimeout(r, 80));
      if (!isAlive()) return;
    }
    const freeEps = await ensureWorkerFreeEndpoints();
    if (!isAlive()) return;
    if (!freeEps.length) {
      for (const t of targets) patchBudgetCityDom(mainEl, t.tp, t.id, false);
      return;
    }

    // Two-wave median-first breadth-first hydration (5 stays/city instead of 7 -> 29% fewer calls):
    // AI PICK's 3 core stays run first; then every other city's median stay, then low/high, then Wave 2 (2 extra).
    const wave1Mid = [];
    const wave1Rest = [];
    const wave2 = [];
    const no1Jobs = [];
    for (const t of targets) {
      const picks = pickMedianSampleStays(t.isDom, t.id, win.d1, win.d2, win.pax, freeEps, 5, false);
      t.totalPicks = picks.length;
      if (!picks.length) {
        cityMedianDone.set(t.doneKey, Date.now());
        patchBudgetCityDom(mainEl, t.tp, t.id, false);
        continue;
      }
      const core = orderMedianFirst(pickStratified(picks, Math.min(3, picks.length)));
      const coreSet = new Set(core);
      if (t.isNo1) {
        for (const st of core) no1Jobs.push({ t, st });
      } else {
        if (core[0]) wave1Mid.push({ t, st: core[0] });
        for (let i = 1; i < core.length; i++) wave1Rest.push({ t, st: core[i] });
      }
      for (const st of picks) if (!coreSet.has(st)) wave2.push({ t, st });
    }

    const execJob = async ({ t, st }) => {
      if (!isAlive()) { t.aborted = true; return; }
      const r = await verifyOneStaySpan({
        yeogiId: st.yid, hotelKey: st.hkey, d1: win.d1, d2: win.d2, pax: win.pax,
        freeEps, allowBundled: true, fastYeogiFirst: true, xotTimeoutMs: 12000,
      });
      if (r && typeof r.available === 'boolean') t.anyOk = true;
      if (!isAlive()) { t.aborted = true; return; }
      const curCnt = collectCityStayPrices(t.isDom, t.id, win.d1, win.d2, win.pax).exactPool.length;
      if (curCnt >= 1 && curCnt > t.lastCnt) {
        t.lastCnt = curCnt;
        patchBudgetCityDom(mainEl, t.tp, t.id, false);
        patchBudgetFoldSubs(mainEl);
      }
    };

    // Single flat queue; cap Xotelo concurrency at 9 (>=15 triggers upstream queuing on data.xotelo.com).
    const allJobs = [...no1Jobs, ...wave1Mid, ...wave1Rest, ...wave2];
    const hasXot = allJobs.some(({ t, st }) => !t.isDom || !st.yid);
    if (allJobs.length) await runPool(allJobs, hasXot ? 9 : 12, execJob);
    if (!isAlive()) return;

    // Top-up pass ONLY for cities still below 3 available stays (e.g. peak holiday sold-out)
    const topUps = [];
    for (const t of targets) {
      if (t.aborted) continue;
      const after = collectCityStayPrices(t.isDom, t.id, win.d1, win.d2, win.pax);
      if (after.exactPool.length < 3 && after.uncheckedVerifiable > 0) {
        const extra = pickMedianSampleStays(t.isDom, t.id, win.d1, win.d2, win.pax, freeEps, 4, true);
        for (const st of extra) topUps.push({ t, st });
      }
    }
    if (topUps.length) await runPool(topUps, 8, execJob);
    if (!isAlive()) return;

    for (const t of targets) {
      if (!t.aborted && (t.anyOk || !t.totalPicks)) cityMedianDone.set(t.doneKey, Date.now());
      patchBudgetCityDom(mainEl, t.tp, t.id, false);
    }
    patchBudgetFoldSubs(mainEl);
  }

  async function loadBundleToBudget(tp, key, { openTab = false, triggerBtn = null } = {}) {
    const isDom = tp === 'dom';
    const win = getSelectedTripWindow();
    const cityKey = `${tp}:${key}`;
    const apply = (bun, checking = false, switchTab = false) => {
      S.budget.cityKey = cityKey;
      if (isDom) {
        S.budget.flightPerPax = 0;
        S.budget.flightSource = '국내 직접입력';
        S.budget.stayTotal = bun.hasStay ? bun.totalAll : 0;
        S.budget.staySource = checking ? `${win.winMd} 보통가 확인 중…` : (bun.hasStay ? bun.stayLabel : '미수집');
        S.budget.transportTotal = bun.hasStay ? (bun.rentalTotal || 0) : 0;
        S.budget.foodPerDay = bun.hasStay ? bun.foodPerPaxDay : getFoodPerPaxDay('dom', key, 'normal');
      } else {
        S.budget.flightPerPax = bun.flightPerPax || 0;
        S.budget.flightSource = bun.hasFlight ? (bun.fare?.isFresh ? `${bun.fare.at} 수집 (${fmtShortMd(bun.fare.pickedDate)})` : `${bun.fare?.at || fmtMonthKo(win.ym)} 과거 참고`) : '운임 미수집';
        S.budget.stayTotal = bun.stayTotalAll || 0;
        S.budget.staySource = checking ? `${win.winMd} 보통가 확인 중…` : (bun.stayTotalAll ? bun.stayLabel : '미수집');
        S.budget.transportTotal = (bun.transitPerPax || 0) * win.pax;
        S.budget.foodPerDay = bun.foodPerPaxDay || 0;
      }
      if (switchTab) { S.tab = 'tools'; S.toolsSub = 'budget'; }
      persist();
      if (switchTab) renderAll();
      else if (S.tab === 'tools') renderMain();
    };
    const curBun = isDom ? getDomValueBundle(key, win.nights, win.pax) : getCityValueBundle(key, win.ym, win.nights, win.pax);
    if (curBun.needsLiveMedian) {
      if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = '⏳ 확인 중…'; }
      apply(curBun, true, openTab);
      showToast(`${win.winMd} 선택일 숙소 보통가를 확인 중입니다…`);
      const freeEps = await ensureWorkerFreeEndpoints();
      if (freeEps.length) {
        await hydrateCityMedian(isDom, key, win.d1, win.d2, win.pax, freeEps);
      }
      const curWin = getSelectedTripWindow();
      if (S.budget.cityKey === cityKey && curWin.d1 === win.d1 && curWin.d2 === win.d2 && curWin.pax === win.pax) {
        const fresh = isDom ? getDomValueBundle(key, win.nights, win.pax) : getCityValueBundle(key, win.ym, win.nights, win.pax);
        apply(fresh, false, false);
        showToast(fresh.isExactDate
          ? `${isDom ? key : (fresh.city?.name || key)} ${win.winMd} 보통가(${fresh.stayCount}곳)를 반영했습니다`
          : `${win.winMd} 확인 완료 — 참고 시세로 반영했습니다`);
      }
      return;
    }
    apply(curBun, false, openTab);
    showToast(`${isDom ? key : (curBun.city?.name || key)} ${win.winMd} (${win.nights}박 ${win.nights + 1}일) 견적을 반영했습니다`);
  }

  // Real-time Best-Value Cost Estimator per Overseas City (Flight + Selected-Date Median Stay + Airport/City Transit + Normal Food)
  function getCityValueBundle(code, ym, nights = S.nights, pax = S.pax, d1Override = '') {
    const win = getSelectedTripWindow(nights, pax, d1Override);
    const fareYm = win.ym || ym;
    const city = CLIMATE[code];
    const climate = getCityClimate(code, fareYm);
    const fare = getCityFareSummary(code, fareYm, win.d1);
    const cost = OVS_COSTS[code] || {};
    const col = collectCityStayPrices(false, code, win.d1, win.d2, win.pax);

    let roomPerNight = 0;
    let minPerNight = 0;
    let stayCount = 0;
    let stayType = 'est';
    let stayLabel = cost.stay_label || '참고 시세(추정)';
    let stayHotel = null;
    const activePool = (col.isExactDate ? col.exactPool : col.fallbackPool).slice().sort((a, b) => a._pn - b._pn);
    if (activePool.length) {
      const prices = activePool.map((x) => x._pn);
      roomPerNight = calcMedianPrice(prices);
      minPerNight = prices[0];
      stayCount = prices.length;
      stayHotel = activePool.reduce((best, cur) => (Math.abs(cur._pn - roomPerNight) < Math.abs(best._pn - roomPerNight) ? cur : best), activePool[0]).raw;
      stayType = col.isExactDate ? (col.isLiveFetched ? 'live' : 'collected') : 'ref';
      stayLabel = col.isExactDate
        ? `보통 ${fmtMan(roomPerNight)}×${win.nights}박 (${stayCount}곳 · ${win.winMd})`
        : `참고 ${fmtMan(roomPerNight)} (${col.fallbackWinMd || '표본'} 기준)`;
    } else if (cost.stay_krw) {
      roomPerNight = cost.stay_krw;
      minPerNight = cost.stay_krw;
      stayCount = 0;
      stayType = cost.stay_type || 'est';
      stayLabel = cost.stay_label || '3성급 참고(추정)';
    }

    const rooms = Math.max(1, Math.ceil(win.pax / 2));
    const stayTotalAll = roomPerNight * win.nights * rooms;
    const stayPerPax = Math.round(stayTotalAll / win.pax);

    const days = win.nights + 1;
    const airportRt = cost.airport_rt_krw || 0;
    const dailyT = cost.daily_krw || 0;
    const transitPerPax = airportRt + dailyT * days;

    const flightPerPax = fare.picked || 0;
    const hasFlight = flightPerPax > 0;
    const totalPerPax = hasFlight ? (flightPerPax + stayPerPax + transitPerPax) : null;
    const totalAll = hasFlight ? (flightPerPax * win.pax + stayTotalAll + transitPerPax * win.pax) : null;
    const foodPerPaxDay = getFoodPerPaxDay('ovs', code, 'normal');
    const foodPerPax = foodPerPaxDay * days;
    const totalWithFoodPerPax = hasFlight ? (totalPerPax + foodPerPax) : null;
    const totalWithFoodAll = hasFlight ? (totalAll + foodPerPax * win.pax) : null;

    return {
      code, city, climate, fare, cost, stayHotel,
      d1: win.d1, d2: win.d2, winMd: win.winMd,
      nights: win.nights, days, pax: win.pax, rooms,
      flightPerPax, hasFlight, fareExact: Boolean(fare.exact),
      roomPerNight, minPerNight, stayCount, stayPerPax, stayTotalAll, stayType, stayLabel,
      isExactDate: col.isExactDate, isLiveFetched: col.isLiveFetched,
      sampleWinMd: col.fallbackWinMd, needsLiveMedian: col.needsLiveMedian,
      allSoldOut: col.allSoldOut, soldOutCount: col.soldOutCount, checkedCount: col.checkedCount,
      airportRt, dailyT, transitPerPax,
      foodPerPaxDay, foodPerPax,
      totalPerPax, totalAll, totalWithFoodPerPax, totalWithFoodAll,
    };
  }

  // Domestic data unification (12 major + 7 winter theme + 3 new wellness/activity = 22)
  function getAllDomesticKeys() {
    const set = new Set([
      ...DOM_TOP3,
      ...Object.keys(D.stay || {}),
      ...Object.keys(D.tstay || {}),
      ...Object.keys(DOM_CUR.extra_regions || {}),
    ]);
    return Array.from(set);
  }

  function getDomesticStayCurated(key) {
    return (DOM_CUR.stay_curated && DOM_CUR.stay_curated[key]) || { luxury: [], unique: [] };
  }

  function getDomesticFoodCurated(key) {
    return (DOM_CUR.food_curated && DOM_CUR.food_curated[key]) || [];
  }

  function getDomesticThemeInfo(key) {
    for (const th of (D.themes || [])) {
      for (const reg of (th.regions || [])) {
        if (reg.r === key) return { theme: th, region: reg };
      }
    }
    return null;
  }

  function getDomCuratedRate(st) {
    if (!st || !st.hotel_key) return null;
    const rec = DOM_LIVE.by_key && DOM_LIVE.by_key[st.hotel_key];
    if (!rec) return null;
    const usdKrw = FX.rates.KRW || (DOM_LIVE.meta && DOM_LIVE.meta.fx && DOM_LIVE.meta.fx.usd_krw) || 1340.71;
    const krw = rec.min_usd ? Math.round((rec.min_usd * usdKrw) / 100) * 100 : (rec.min_krw || 0);
    if (!(krw > 0)) return null;
    return {
      krw,
      ota: rec.best_ota || 'OTA',
      otas: rec.otas || [],
      chkIn: (DOM_LIVE.meta && DOM_LIVE.meta.chk_in) || '',
      chkOut: (DOM_LIVE.meta && DOM_LIVE.meta.chk_out) || '',
    };
  }

  function getDomesticStays(key) {
    // Check wk live data first if available
    const wkList = D.wk && D.wk.p && D.wk.p[key];
    if (Array.isArray(wkList) && wkList.length) return wkList;
    const st = (D.stay && D.stay[key]) || (D.tstay && D.tstay[key]);
    if (st && Array.isArray(st.list) && st.list.length) return st.list;
    const extra = DOM_LIVE.extra_value && DOM_LIVE.extra_value[key];
    if (Array.isArray(extra) && extra.length) {
      const usdKrw = FX.rates.KRW || (DOM_LIVE.meta && DOM_LIVE.meta.fx && DOM_LIVE.meta.fx.usd_krw) || 1340.71;
      return extra.map((x) => ({
        ...x,
        price: x.min_usd ? Math.round((x.min_usd * usdKrw) / 100) * 100 : x.price,
      }));
    }
    return [];
  }

  function sortDomesticStays(list, mode = S.staySort) {
    const arr = [...list];
    if (mode === 'price') return arr.sort((a, b) => (a.price || 9e9) - (b.price || 9e9));
    if (mode === 'rating') return arr.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.price || 9e9) - (b.price || 9e9));
    // 'value': rating >= 9.0 first sorted by rating/price, fallback >= 8.5
    const score = (x) => (x.price > 0 ? ((x.rating || 0) / x.price) * 100000 : 0);
    const tier = (x) => (x.rating >= 9.0 ? 2 : x.rating >= 8.5 ? 1 : 0);
    return arr.sort((a, b) => tier(b) - tier(a) || score(b) - score(a));
  }

  function getDomesticFoods(key) {
    const out = [];
    if (D.food && D.food[key] && D.food[key].jj && Array.isArray(D.food[key].jj.recs)) {
      for (const r of D.food[key].jj.recs) out.push({ keyword: D.food[key].k, ...r });
    }
    if (D.tfood && D.tfood[key]) {
      for (const [k, obj] of Object.entries(D.tfood[key])) {
        if (obj && Array.isArray(obj.recs)) {
          for (const r of obj.recs) out.push({ keyword: obj.k || k, ...r });
        }
      }
    }
    // Deduplicate by title
    const seen = new Set();
    return out.filter((x) => {
      const t = x.place && x.place.title;
      if (!t || seen.has(t)) return false;
      seen.add(t);
      return true;
    });
  }

  function getDomesticFestivals(key, ym) {
    const list = (D.fest && D.fest[ym]) || [];
    const today = getTodayKstStr();
    const active = list.filter((f) => !f.e || String(f.e) >= today);
    if (!key) return active;
    return active.filter((f) => (f.a || '').includes(key) || (f.t || '').includes(key));
  }

  /* =========================================================================
     5. INTERACTIVE ACTIONS (Save, Compare, Plan, Toast, Share)
     ========================================================================= */
  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function isCitySaved(type, id) {
    return S.savedCities.some((x) => x.type === type && x.id === id);
  }

  function toggleSaveCity(type, id, name) {
    const idx = S.savedCities.findIndex((x) => x.type === type && x.id === id);
    if (idx >= 0) {
      S.savedCities.splice(idx, 1);
      showToast(`${name} 찜 해제`);
    } else {
      S.savedCities.unshift({ type, id, name });
      showToast(`♥ ${name}을(를) 찜 목록에 담았습니다`);
    }
    persist();
    updateHeaderBadges();
    renderAll();
  }

  function isPlaceSaved(id) {
    return S.savedPlaces.some((x) => x.id === id);
  }

  function toggleSavePlace(place) {
    const idx = S.savedPlaces.findIndex((x) => x.id === place.id);
    if (idx >= 0) {
      S.savedPlaces.splice(idx, 1);
      showToast('장소 찜 해제');
    } else {
      S.savedPlaces.unshift(place);
      showToast(`♥ ${place.name} 찜 완료`);
    }
    persist();
    updateHeaderBadges();
    if (S.detail) renderDetail();
  }

  function toggleCompare(code) {
    const idx = S.compare.indexOf(code);
    if (idx >= 0) {
      S.compare.splice(idx, 1);
    } else {
      if (S.compare.length >= 3) {
        showToast('비교함은 최대 3개 도시까지 담을 수 있습니다');
        return;
      }
      S.compare.push(code);
      showToast(`⚖ ${CLIMATE[code]?.name || code} 비교함에 추가`);
    }
    persist();
    updateCompareBar();
    renderAll();
  }

  function openAddToPlanModal(preset = {}) {
    const isEdit = Boolean(preset.editId);
    const days = Math.max(S.plan.days || S.nights || 3, 1);
    const initDay = Math.min(Math.max(Number(preset.day) || S.activePlanDay || 1, 1), days);
    const dayOpts = Array.from({ length: days }, (_, i) => `<option value="${i + 1}" ${i + 1 === initDay ? 'selected' : ''}>Day ${i + 1}</option>`).join('');
    openModal(isEdit ? '일정 수정 · 예약 메모' : '내 일정에 담기', `
      <form id="planAddForm" style="display:flex;flex-direction:column;gap:12px;">
        <div class="form-grid">
          <div class="field">
            <label>일자</label>
            <select class="select" name="day">${dayOpts}</select>
          </div>
          <div class="field">
            <label>시간 (선택)</label>
            <input class="input" type="time" name="time" value="${esc(preset.time != null ? preset.time : '10:00')}">
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>구분</label>
            <select class="select" name="cat">
              <option value="act" ${preset.cat === 'act' ? 'selected' : ''}>관광·즐길거리</option>
              <option value="food" ${preset.cat === 'food' ? 'selected' : ''}>맛집·카페</option>
              <option value="stay" ${preset.cat === 'stay' ? 'selected' : ''}>숙소</option>
              <option value="flight" ${preset.cat === 'flight' ? 'selected' : ''}>항공·이동</option>
            </select>
          </div>
          <div class="field">
            <label>예상 비용 (원, 선택)</label>
            <input class="input" type="number" name="cost" min="0" step="1" placeholder="0" value="${preset.cost || ''}">
          </div>
        </div>
        <div class="field">
          <label>장소 / 일정명</label>
          <input class="input" type="text" name="name" required placeholder="예: 초당순두부 점심, 호텔 체크인" value="${esc(preset.name || '')}">
        </div>
        <div class="field">
          <label>예약번호 · 바우처 메모 (선택 · 이 기기에만 저장)</label>
          <input class="input" type="text" name="bookRef" placeholder="예: 예약번호 ABC-123, 체크인 15:00" value="${esc(preset.bookRef || '')}">
        </div>
        <div class="field">
          <label>예약 확인 링크 (선택)</label>
          <input class="input" type="url" name="bookUrl" placeholder="https://..." value="${esc(preset.bookUrl || '')}">
        </div>
        <div class="field">
          <label>메모</label>
          <input class="input" type="text" name="note" placeholder="영업시간, 준비물, 팁 등" value="${esc(preset.note || '')}">
        </div>
        <input type="hidden" name="mapUrl" value="${esc(preset.mapUrl || '')}">
        <button class="btn primary full" type="submit">${isEdit ? '변경 내용 저장' : '일정에 저장하기'}</button>
      </form>
    `);

    $('#planAddForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const day = Number(fd.get('day')) || 1;
      const rawUrl = String(fd.get('bookUrl') || '').trim();
      const bookUrl = rawUrl ? safeHttpUrl(rawUrl, '') : '';
      if (rawUrl && !bookUrl) {
        showToast('예약 링크는 http:// 또는 https:// 주소만 저장할 수 있어요');
        return;
      }
      const patch = {
        day,
        time: String(fd.get('time') || ''),
        cat: String(fd.get('cat') || 'act'),
        name: String(fd.get('name') || '').trim(),
        note: String(fd.get('note') || '').trim(),
        cost: Number(fd.get('cost')) || 0,
        bookRef: String(fd.get('bookRef') || '').trim(),
        bookUrl,
      };
      if (isEdit) {
        const target = S.plan.items.find((x) => x.id === preset.editId);
        if (target) Object.assign(target, patch);
      } else {
        S.plan.items.push({
          id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          ...patch,
          mapUrl: String(fd.get('mapUrl') || ''),
        });
      }
      S.activePlanDay = day;
      syncActivePlanToSaved();
      persist();
      updateHeaderBadges();
      closeModal();
      showToast(isEdit ? '✅ 일정과 예약 메모를 저장했습니다' : `📅 Day ${day} 일정에 담았습니다`);
      if (S.tab === 'plan') renderMain();
    });
  }

  // ===== In-Plan Day Route Map (lazy-loaded Leaflet + OpenStreetMap, free) =====
  let _leafletPromise = null;
  let _planMapInst = null;
  let _planMapGen = 0;
  const PLAN_GEO_LS = 'tg_geo_v1';

  function cleanPlanPlaceName(raw) {
    return String(raw || '')
      .replace(/^(?:🧳|🏨|🎉|🔥|✈️?|🍽️?)\s*/g, '')
      .replace(/^\[(?:점심|저녁|야경|땡처리|아침|카페)\]\s*/g, '')
      .replace(/\s*(?:체크인|체크아웃|& 짐 보관|& 숙소 이동|· 기념품 쇼핑|\([^)]*\)).*$/g, '')
      .replace(/\s*[&/]\s*.*$/g, '')
      .trim();
  }

  function destroyPlanDayMap() {
    _planMapGen++;
    if (_planMapInst) {
      try { _planMapInst.remove(); } catch (_) {}
      _planMapInst = null;
    }
  }

  function ensureLeaflet() {
    if (window.L && typeof window.L.map === 'function') return Promise.resolve(window.L);
    if (_leafletPromise) return _leafletPromise;
    _leafletPromise = new Promise((resolve, reject) => {
      if (!document.getElementById('leaflet-css-cdn')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css-cdn';
        link.rel = 'stylesheet';
        link.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      const sc = document.createElement('script');
      sc.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
      sc.async = true;
      const timer = setTimeout(() => { _leafletPromise = null; reject(new Error('timeout')); }, 10000);
      sc.onload = () => {
        clearTimeout(timer);
        if (window.L) resolve(window.L);
        else { _leafletPromise = null; reject(new Error('no-L')); }
      };
      sc.onerror = () => { clearTimeout(timer); _leafletPromise = null; reject(new Error('load-err')); };
      document.head.appendChild(sc);
    });
    return _leafletPromise;
  }

  function readPlanGeoCache() {
    try { return JSON.parse(localStorage.getItem(PLAN_GEO_LS) || '{}') || {}; } catch (_) { return {}; }
  }
  function writePlanGeoCache(obj) {
    try {
      const entries = Object.entries(obj);
      if (entries.length > 200) {
        entries.sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
        obj = Object.fromEntries(entries.slice(0, 180));
      }
      localStorage.setItem(PLAN_GEO_LS, JSON.stringify(obj));
    } catch (_) {}
  }

  function lookupPlanItemLocalCoord(it, meta, cache) {
    const raw = String(it.name || '');
    if (raw.includes('자유 식사') || raw.includes('출발 →') || raw.includes('→ 시내') || raw.includes('→ 공항') || raw.includes('귀국')) return { skip: true };
    if (it.lat != null && it.lng != null && Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lng))) {
      return { lat: Number(it.lat), lng: Number(it.lng) };
    }
    const nm = cleanPlanPlaceName(raw);
    if (!nm || nm.length < 2) return { skip: true };
    const low = nm.toLowerCase();
    if (meta && meta.tp === 'ovs' && Array.isArray(OVS_HOTELS[meta.id])) {
      const h = OVS_HOTELS[meta.id].find((x) => {
        const xn = String(x.name || '').toLowerCase();
        return xn && (xn === low || xn.includes(low) || low.includes(xn));
      });
      if (h && Number.isFinite(Number(h.lat)) && Number.isFinite(Number(h.lng))) {
        return { lat: Number(h.lat), lng: Number(h.lng) };
      }
    }
    if (meta && meta.id && typeof lookupSpotCoordOffline === 'function') {
      const off = lookupSpotCoordOffline(meta.tp, meta.id, raw);
      if (off) return off;
    }
    const ck = `${meta ? meta.id : ''}|${low}`;
    const hit = cache[ck];
    if (hit) {
      const ttl = hit.miss ? 86400000 : 30 * 86400000;
      if (Date.now() - (hit.ts || 0) < ttl) return hit.miss ? { skip: true } : { lat: hit.lat, lng: hit.lng };
    }
    return { needNet: true, nm, ck };
  }

  async function renderPlanDayMap() {
    const el = $('#planDayMap');
    const stEl = $('#planMapStatus');
    if (!el || !S.planMapOpen) { destroyPlanDayMap(); return; }
    destroyPlanDayMap();
    const gen = _planMapGen;
    const dayItems = S.plan.items
      .filter((x) => x.day === S.activePlanDay)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    if (!dayItems.length) return;
    const meta = S.plan.meta || null;
    const isDomPlan = Boolean(meta && meta.tp === 'dom');
    const isJeju = isDomPlan && meta.id === '제주';
    const center = meta ? getDestCoords(meta.tp, meta.id) : null;
    const cityHint = (meta && meta.tp === 'ovs' && CLIMATE[meta.id]) ? CLIMATE[meta.id].name : (center?.name || (isDomPlan ? meta.id : ''));
    const stops = dayItems.map((it) => cleanPlanPlaceName(it.name)).filter((n) => n && !n.includes('자유 식사')).slice(0, 6);
    const extUrl = stops.length >= 2
      ? (isDomPlan
        ? linkDirections(`${stops[0]} ${cityHint}`.trim(), `${stops[stops.length - 1]} ${cityHint}`.trim(), isJeju ? 'driving' : 'transit', true)
        : `https://www.google.com/maps/dir/${stops.map((s) => encodeURIComponent(`${s} ${cityHint}`.trim())).join('/')}`)
      : (stops.length === 1
        ? (isDomPlan ? linkNaverMap(`${stops[0]} ${cityHint}`.trim()) : linkGoogleMap(`${stops[0]} ${cityHint}`.trim()))
        : '');
    const setStatus = (msg) => {
      if (!stEl || gen !== _planMapGen) return;
      stEl.innerHTML = `<span>${msg}</span>${extUrl ? `<a href="${esc(extUrl)}" target="_blank" rel="noopener" style="font-weight:800;color:var(--brand);white-space:nowrap;">${isDomPlan ? '네이버지도' : '구글맵'} ↗</a>` : ''}`;
    };

    let L;
    try {
      L = await ensureLeaflet();
    } catch (_) {
      if (gen !== _planMapGen) return;
      el.innerHTML = `<div style="padding:16px;text-align:center;font-size:12px;color:var(--muted);">오프라인 상태이거나 지도를 불러오지 못했어요.<br>오른쪽 외부 지도 링크로 동선을 확인하세요.</div>`;
      setStatus('📍 지도 로드 불가');
      return;
    }
    if (gen !== _planMapGen || !document.body.contains(el)) return;
    el.innerHTML = '';
    el.style.display = 'block';
    const initLat = center ? center.lat : 37.5665;
    const initLng = center ? center.lng : 126.978;
    const map = L.map(el, { zoomControl: true, attributionControl: true }).setView([initLat, initLng], 12);
    _planMapInst = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OSM',
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);

    const cache = readPlanGeoCache();
    const resolved = new Map();
    const pending = [];
    let mappableTotal = 0;
    dayItems.forEach((it, idx) => {
      const r = lookupPlanItemLocalCoord(it, meta, cache);
      if (r.skip) return;
      mappableTotal++;
      if (r.lat != null) resolved.set(idx, r);
      else if (r.needNet && pending.length < 6) pending.push({ idx, it, nm: r.nm, ck: r.ck });
    });

    const redraw = (isSearching) => {
      if (gen !== _planMapGen || !_planMapInst) return;
      layer.clearLayers();
      const pts = [];
      let order = 0;
      dayItems.forEach((it, idx) => {
        const pt = resolved.get(idx);
        if (!pt) return;
        order++;
        pts.push([pt.lat, pt.lng]);
        const cls = ['stay', 'food', 'flight'].includes(it.cat) ? it.cat : '';
        const icon = L.divIcon({
          className: '',
          html: `<div class="pm-pin ${cls}">${order}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        const pop = `<strong>${order}. ${esc(it.name)}</strong>${it.time ? `<br><span style="color:#64748b;font-size:11px;">${esc(it.time)}</span>` : ''}${it.bookRef ? `<br><span style="color:#0f766e;font-size:11px;">🔖 ${esc(it.bookRef)}</span>` : ''}`;
        L.marker([pt.lat, pt.lng], { icon }).bindPopup(pop).addTo(layer);
      });
      if (pts.length >= 2) {
        L.polyline(pts, { color: '#2563eb', weight: 3, opacity: 0.8, dashArray: '6 6' }).addTo(layer);
        map.fitBounds(pts, { padding: [28, 28], maxZoom: 15 });
      } else if (pts.length === 1) {
        map.setView(pts[0], 14);
      }
      setStatus(`📍 ${pts.length}/${mappableTotal}곳 표시${isSearching ? ' · 위치 찾는 중…' : (pts.length === 0 ? ' (좌표 미매칭)' : '')}`);
    };

    redraw(pending.length > 0);
    setTimeout(() => { if (gen === _planMapGen && _planMapInst) map.invalidateSize(); }, 120);

    let cacheDirty = false;
    for (let i = 0; i < pending.length; i++) {
      if (gen !== _planMapGen || !document.body.contains(el)) break;
      if (i > 0) await new Promise((r) => setTimeout(r, 1050));
      if (gen !== _planMapGen) break;
      const { idx, nm, ck } = pending[i];
      const q = `${nm} ${cityHint}`.trim();
      const vb = center ? `&viewbox=${(center.lng - 0.45).toFixed(4)},${(center.lat + 0.45).toFixed(4)},${(center.lng + 0.45).toFixed(4)},${(center.lat - 0.45).toFixed(4)}` : '';
      const rows = await fetchJsonSafe(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1${vb}&q=${encodeURIComponent(q)}`, 7000);
      if (gen !== _planMapGen) break;
      const first = Array.isArray(rows) && rows[0];
      if (first && Number.isFinite(Number(first.lat)) && Number.isFinite(Number(first.lon))) {
        const pt = { lat: Number(first.lat), lng: Number(first.lon) };
        resolved.set(idx, pt);
        cache[ck] = { ...pt, ts: Date.now() };
      } else {
        cache[ck] = { miss: 1, ts: Date.now() };
      }
      cacheDirty = true;
      redraw(i < pending.length - 1);
    }
    if (cacheDirty) writePlanGeoCache(cache);
  }

  function buildShareText() {
    const lines = [`✈ [${S.plan.title || '여행 길잡이 일정'}]`];
    const days = Math.max(S.plan.days || (S.nights + 1), 1);
    const nights = Math.max(days - 1, 0);
    const bd = computePlanBudget(S.plan);
    const meta = S.plan.meta || null;
    if (S.date) lines.push(`일정: ${S.date} ~ ${addDays(S.date, nights)} (${nights}박 ${days}일, ${bd.pax}명)`);
    if (bd.grandTotal > 0) {
      const pp = (v) => (bd.pax > 1 ? Math.round(v / bd.pax) : Math.round(v));
      lines.push(`예상 예산 (1인 기준): 약 ${fmtWon(bd.perPax)}${bd.pax > 1 ? ` (${bd.pax}명 총 ${fmtWon(bd.grandTotal)})` : ''}`);
      const parts = [];
      if (bd.flight > 0) parts.push(`항공 ${fmtWon(pp(bd.flight))}`);
      else if (meta && meta.tp === 'ovs') parts.push('항공 미수집(별도)');
      if (bd.stay > 0) parts.push(`숙소 ${fmtWon(pp(bd.stay))}`);
      if (bd.transit > 0) parts.push(`${meta && meta.rentalIsEst ? '렌터카(일할추정)' : (meta && meta.id === '제주' ? '렌터카' : '교통')} ${fmtWon(pp(bd.transit))}`);
      if (bd.other > 0) parts.push(`기타 ${fmtWon(pp(bd.other))}`);
      if (bd.foodEst > 0) parts.push(`식비·카페(추정) ${fmtWon(pp(bd.foodEst))}`);
      if (parts.length) lines.push(`  · 1인 ${parts.join(' + ')}`);
    }
    if (meta && meta.splitUsed && Array.isArray(meta.stays) && meta.stays.length >= 2) {
      lines.push(`숙소 이동: ${meta.stays.map((s) => `[${s.zone}] ${s.name}(${s.nights}박${s.zoneMatched === false ? '·위치확인' : ''})`).join(' → ')}`);
    }
    if (S.plan.items.length) {
      for (let d = 1; d <= days; d++) {
        const list = S.plan.items.filter((x) => x.day === d).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        if (!list.length) continue;
        lines.push(`\n■ Day ${d}`);
        for (const it of list) {
          const t = it.time ? `${it.time} ` : '';
          const c = it.cost ? ` (${fmtWon(it.cost)})` : '';
          lines.push(`- ${t}${it.name}${c}${it.note ? ' · ' + it.note : ''}`);
        }
      }
    } else {
      lines.push('(아직 등록된 세부 일정이 없습니다)');
    }
    return lines.join('\n');
  }

  function openShareModal() {
    const payload = { plan: S.plan, date: S.date, nights: S.nights, pax: S.pax };
    const encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
    const shareUrl = `${location.origin}${location.pathname}#share=${encoded}`;
    const text = buildShareText();

    openModal('친구에게 공유하기', `
      <div class="notice">
        <strong>로그인 없이 바로 열람</strong>할 수 있는 공유 링크와 카카오톡 붙여넣기용 텍스트를 만들었습니다.
      </div>
      <div class="field">
        <label>공유 텍스트 미리보기</label>
        <textarea class="input" id="shareTextArea" rows="7" style="padding:10px;line-height:1.5;resize:vertical;">${esc(text)}</textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn primary" id="btnCopyText" type="button">📋 일정 텍스트 복사</button>
        <button class="btn soft" id="btnCopyLink" type="button">🔗 공유 링크 복사</button>
      </div>
    `);

    $('#btnCopyText').onclick = () => copyText(text, '일정 텍스트를 복사했습니다');
    $('#btnCopyLink').onclick = () => copyText(shareUrl, '공유 URL을 복사했습니다');
  }

  function copyText(str, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(() => showToast(okMsg)).catch(() => fallbackCopy(str, okMsg));
    } else {
      fallbackCopy(str, okMsg);
    }
  }
  function fallbackCopy(str, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = str;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg); } catch (_) { showToast('복사에 실패했습니다'); }
    ta.remove();
  }

  /* =========================================================================
     6. TOP SEARCH PILL & UNIFIED SEARCH SHEET (Airbnb style)
     ========================================================================= */
  function updateSearchPill() {
    const title = $('#pillTitle');
    const meta = $('#pillMeta');
    const tag = $('#pillTag');
    title.textContent = '도시 · 숙소 · 맛집 · 즐길거리 검색';
    meta.textContent = S.date
      ? `${fmtDateShort(S.date)} · ${S.nights}박 · ${S.pax}명`
      : `${fmtMonthKo(S.month)} · ${S.nights}박 · ${S.pax}명`;
    tag.textContent = S.date ? `${fmtDateShort(S.date)}` : '검색';
  }

  function getHolidayList(cc) {
    return (EXTRAS.holidays && EXTRAS.holidays.countries && EXTRAS.holidays.countries[cc]) || [];
  }

  function getHolidayMap(cc) {
    return new Map(getHolidayList(cc).map((x) => [x.d, x.n]));
  }

  function openSearchSheet(mode = 'search') {
    const isDateMode = mode === 'date';
    const todayIso = new Date().toISOString().slice(0, 10);
    const seenHolName = new Set();
    const upcomingKrHol = getHolidayList('KR').filter((h) => {
      if (h.d < todayIso) return false;
      const key = h.d.slice(0, 7) + ':' + h.n;
      if (seenHolName.has(key)) return false;
      seenHolName.add(key);
      return true;
    }).slice(0, 5);

    openModal(isDateMode ? '여행 날짜 · 출발 공항 설정' : '어디로 떠나시나요?', `
      <div id="searchQueryPanel" ${isDateMode ? 'hidden' : ''}>
        <div class="field" style="margin-bottom:8px;">
          <label>도시 · 숙소 · 맛집 · 명소 검색 (전 세계 250곳+ 지원)</label>
          <input class="input" id="globalSearchInput" type="search" placeholder="예: 도쿄, 오사카 라멘, 푸꾸옥, 부산 해운대, 제주 흑돼지..." autocomplete="off">
        </div>
        <div class="sr-scope-bar" id="searchScopeBar">
          ${[
            ['all', '전체'],
            ['region', '📍 지역'],
            ['food', '🍜 맛집'],
            ['stay', '🏨 숙소'],
            ['spot', '⭐ 명소·축제'],
          ].map(([k, l]) => `<button class="chip ${k === 'all' ? 'brand active' : ''}" type="button" data-sr-scope="${k}">${l}</button>`).join('')}
        </div>
        <div class="sr-food-filters" id="srFoodFilters" hidden>
          <div class="stay-theme-strip" style="margin-bottom:5px;">
            ${FOOD_CUISINES.map((c) => `<button class="chip ${c.id === 'all' ? 'coral active' : ''}" type="button" data-sr-fc="${c.id}">${c.lbl}</button>`).join('')}
          </div>
          <div class="stay-theme-strip" style="margin-bottom:0;">
            ${[['all', '전체 가격'], ['1', '💰 가성비'], ['2', '🍽 보통'], ['3', '💎 여유']].map(([k, l]) => `<button class="chip ${k === 'all' ? 'brand active' : ''}" type="button" data-sr-fp="${k}">${l}</button>`).join('')}
            <span style="width:1px;background:var(--line);margin:3px 2px;flex:none;"></span>
            ${[['rec', '추천순'], ['rating', '평점순'], ['price', '가격순']].map(([k, l]) => `<button class="chip ${k === 'rec' ? 'active' : ''}" type="button" data-sr-fs="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div id="searchQuickWrap">
          <div class="sr-quick-chips">
            ${['도쿄', '오사카 맛집', '후쿠오카 라멘', '푸꾸옥', '미야코지마', '부산 해운대', '제주 흑돼지', '파리', '울릉도', '강릉', '미슐랭'].map((kw) => `<button class="chip" type="button" data-qchip="${kw}" style="font-size:11px;padding:4px 10px;">${kw}</button>`).join('')}
          </div>
        </div>
        <div id="globalSearchResults"></div>
        <button class="dep-quick-link" id="btnSwitchToDate" type="button" style="margin-top:12px;">📅 여행 날짜·인원·출발 공항 변경하기 (${S.date ? fmtWinMd(S.date, addDays(S.date, S.nights)) : fmtMonthKo(S.month)} · ${S.pax}명 · ${esc((DEP_AIRPORTS.find((a) => a.k === S.depAirport) || DEP_AIRPORTS[0]).l)})</button>
      </div>

      <div id="searchDatePanel" ${!isDateMode ? 'hidden' : ''}>
        ${upcomingKrHol.length ? `
          <div style="margin-bottom:10px;">
            <div style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:5px;">🇰🇷 다가오는 공휴일 빠른 선택</div>
            <div class="chip-strip">
              ${upcomingKrHol.map((h) => `<button class="chip coral" type="button" data-quickhol="${esc(h.d)}" style="font-size:11px;">${fmtDateShort(h.d)} ${esc(h.n)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div class="form-grid">
          <div class="field">
            <label>출발일 (선택)</label>
            <input class="input" id="inpDate" type="date" value="${esc(S.date)}">
          </div>
          <div class="field">
            <label>귀국일</label>
            <input class="input" id="inpEndDate" type="date" value="${esc(S.date ? addDays(S.date, S.nights) : '')}">
            <input type="hidden" id="inpNights" value="${S.nights}">
          </div>
        </div>
        <div id="inpNightsBadge" style="font-size:11.5px;font-weight:800;color:var(--brand-ink);margin-top:6px;">${S.date ? `🗓️ ${fmtDateDot(S.date)} ~ ${fmtDateDot(addDays(S.date, S.nights))} · <strong>${S.nights}박 ${S.nights + 1}일</strong> (자동 계산)` : `🗓️ 출발·귀국일을 고르면 <strong>N박 N+1일</strong>이 자동 계산됩니다 (현재 ${S.nights}박 ${S.nights + 1}일)`}</div>
        <div class="form-grid" style="margin-top:10px;">
          <div class="field">
            <label>인원</label>
            <select class="select" id="inpPax">
              ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${S.pax === p ? 'selected' : ''}>성인 ${p}명</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>탐색 월</label>
            <select class="select" id="inpMonth">
              ${MONTHS.map((m) => `<option value="${m}" ${S.month === m ? 'selected' : ''}>${m} (${fmtMonthKo(m)})</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field" style="margin-top:10px;">
          <label>해외 출발 공항</label>
          <select class="select" id="inpDepAirport">
            ${DEP_AIRPORTS.map((a) => `<option value="${a.k}" ${(S.depAirport || 'ICN') === a.k ? 'selected' : ''}>${a.full}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex;gap:8px;margin-top:14px;">
          <button class="btn" id="btnResetDate" type="button" style="flex:1;">날짜 해제</button>
          <button class="btn primary" id="btnApplySearch" type="button" style="flex:2;">적용하기</button>
        </div>
      </div>
    `);

    const inp = $('#globalSearchInput');
    const resEl = $('#globalSearchResults');
    const datePanel = $('#searchDatePanel');
    const quickWrap = $('#searchQuickWrap');
    const foodFilterBox = $('#srFoodFilters');
    const srState = { scope: 'all', fc: 'all', fp: 'all', fs: 'rec' };
    const syncSrFilterUi = (rawQ) => {
      const showFoodF = srState.scope === 'food' || (srState.scope === 'all' && FOOD_INTENT_RE.test(rawQ || ''));
      if (foodFilterBox) foodFilterBox.hidden = !showFoodF;
      document.querySelectorAll('[data-sr-scope]').forEach((b) => {
        b.className = `chip ${b.dataset.srScope === srState.scope ? 'brand active' : ''}`;
      });
      document.querySelectorAll('[data-sr-fc]').forEach((b) => {
        b.className = `chip ${b.dataset.srFc === srState.fc ? 'coral active' : ''}`;
      });
      document.querySelectorAll('[data-sr-fp]').forEach((b) => {
        b.className = `chip ${b.dataset.srFp === srState.fp ? 'brand active' : ''}`;
      });
      document.querySelectorAll('[data-sr-fs]').forEach((b) => {
        b.className = `chip ${b.dataset.srFs === srState.fs ? 'active' : ''}`;
      });
    };
    const parseNumRating = (r) => {
      const m = String(r || '').match(/[0-9]+(?:\.[0-9]+)?/);
      return m ? Number(m[0]) : 0;
    };
    const runSearch = () => {
      const rawQ = inp.value.trim();
      const q = rawQ.toLowerCase();
      syncSrFilterUi(rawQ);
      const isBrowseFood = srState.scope === 'food';
      if (!q && !isBrowseFood) {
        resEl.innerHTML = '';
        if (quickWrap) quickWrap.hidden = false;
        return;
      }
      if (quickWrap) quickWrap.hidden = true;

      const parsed = tokenizeSearchQuery(rawQ);
      const tokens = q ? parsed.tokens : [];
      const regQ = parsed.coreText || q;
      const effScope = srState.scope;
      const groups = [
        { k: 'sub', title: '📍 세부 지역 · 동네 (선택 시 숙소·맛집 우선 표시)', items: [], max: 8 },
        { k: 'ovs', title: '✈️ 해외 추천 도시 (선택 시 숙소·맛집 즉시 표시)', items: [], max: 8 },
        { k: 'dom', title: '🗺 국내 여행지 (선택 시 숙소·맛집 즉시 표시)', items: [], max: 16 },
        { k: 'world', title: `🌏 전 세계 대표 여행지 (${WORLD_INDEX.filter((x) => !x.dom).length}곳 · 숙소·맛집 완비)`, items: [], max: 20 },
        { k: 'food', title: '🍜 맛집 상세 검색', items: [], max: (effScope === 'food' || parsed.wantFood) ? 30 : 10 },
        { k: 'stay', title: '🏨 숙소', items: [], max: (effScope === 'stay' || parsed.wantStay) ? 20 : 6 },
        { k: 'spot', title: '⭐ 즐길거리 · 축제', items: [], max: effScope === 'spot' ? 16 : 5 },
      ];
      // Promote food or stay group to top when user intent targets it
      if (effScope === 'food' || parsed.wantFood) {
        groups.sort((a, b) => (a.k === 'food' ? -1 : b.k === 'food' ? 1 : 0));
      } else if (effScope === 'stay' || parsed.wantStay) {
        groups.sort((a, b) => (a.k === 'stay' ? -1 : b.k === 'stay' ? 1 : 0));
      }
      const byK = Object.fromEntries(groups.map((g) => [g.k, g]));
      const wantG = (k) => {
        if (effScope === 'all') return true;
        if (effScope === 'region') return ['sub', 'ovs', 'dom', 'world'].includes(k);
        return effScope === k;
      };
      const usdKrw = FX.rates.KRW || 1340.71;

      // 0. Sub-regions / neighborhoods
      if (wantG('sub') && regQ) {
        for (const [tp, pid, label, aliases] of SUB_REGIONS) {
          const pName = tp === 'ovs' ? (CLIMATE[pid]?.name || pid) : pid;
          const pCtry = tp === 'ovs' ? (CLIMATE[pid]?.country || '') : '국내';
          const blob = `${label} ${aliases} ${pName} ${pCtry}`.toLowerCase();
          if (matchesSearchTokens(blob, tokens) && (label.toLowerCase().includes(regQ) || aliases.toLowerCase().includes(regQ) || tokens.some((tk) => label.toLowerCase().includes(tk) || aliases.toLowerCase().split(/\s+/).some((a) => a && a.includes(tk))))) {
            const focusTerms = [label, ...aliases.split(/\s+/).filter((x) => x.length >= 2)];
            const focusRe = focusTerms.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
            byK.sub.items.push({
              badge: `${pName} · 세부`,
              label: `📍 ${label} (${pName})`,
              sub: `${pCtry} · ${label} 주변 추천 숙소·맛집 우선 보기`,
              action: () => { closeModal(); openDetail(tp, pid, 'summary', { focusArea: label, focusRe }); },
            });
          }
        }
      }

      // 1. Overseas core 13 cities + foods + stays + spots
      const foodCandidates = [];
      const pushFood = (obj) => {
        if (srState.fc !== 'all' && obj.cuisine !== srState.fc) return;
        if (srState.fp !== 'all' && String(obj.tier) !== srState.fp) return;
        foodCandidates.push(obj);
      };
      for (const code of OVS_CODES) {
        const c = CLIMATE[code];
        const ap = AIRPORT_MAP[code] || code;
        if (wantG('ovs') && regQ && matchesSearchTokens(`${c.name} ${c.country} ${code} ${ap} ${c.tagline} 해외`.toLowerCase(), tokens)) {
          const hCnt = (OVS_HOTELS[code] || []).length;
          const fCnt = ((D.ovs_food && D.ovs_food[code]) || []).length;
          byK.ovs.items.push({
            badge: `숙소${hCnt}·맛집${fCnt}`,
            label: `${c.flag} ${c.name} (${c.country})`,
            sub: `${WIT[code] || c.tagline}`,
            action: () => { closeModal(); openDetail('ovs', code, 'summary'); },
          });
        }
        if (wantG('food')) {
          for (const fd of ((D.ovs_food && D.ovs_food[code]) || [])) {
            const blob = `${c.name} ${c.country} ${code} ${fd.name} ${fd.local || ''} ${fd.menu || ''} ${fd.area || ''} ${fd.award || ''} ${fd.cat || ''} ${fd.tip || ''}`.toLowerCase();
            if (!tokens.length || matchesSearchTokens(blob, tokens)) {
              const cuisine = inferFoodCuisine(fd);
              const tier = classifyFoodTier(fd);
              const rt = parseNumRating(fd.rating);
              const isMich = (fd.award || '').includes('미슐랭');
              pushFood({
                cuisine, tier, rt, sc: (isMich ? 30 : 0) + rt * 5 + 10,
                badge: `${c.name}${fd.area ? `·${fd.area.split('·')[0].trim().slice(0, 6)}` : ''}`,
                label: `🍜 ${fd.name}${isMich ? ' ⭐' : ''}`,
                sub: `${[FOOD_CUISINE_MAP.get(cuisine), rt ? `★${fd.rating}` : '', fd.award || '', `인당 ${getMealCostRange('ovs', code, tier)}`].filter(Boolean).join(' · ')} — ${(fd.menu || fd.cat || '').slice(0, 48)}`,
                action: () => { closeModal(); openDetail('ovs', code, 'guide', { hiFood: fd.name }); },
              });
            }
          }
        }
        if (wantG('stay') && tokens.length) {
          for (const h of (OVS_HOTELS[code] || [])) {
            const blob = `${c.name} ${c.country} ${h.name || ''} ${h.type || ''}`.toLowerCase();
            if (matchesSearchTokens(blob, tokens)) {
              const pn = h.min_usd ? Math.round((h.min_usd * usdKrw) / 100) * 100 : 0;
              byK.stay.items.push({
                badge: pn ? `약 ${fmtMan(pn)}` : c.name,
                label: `🏨 ${h.name}`,
                sub: `${c.name} · ${h.type || '호텔'}${h.rating ? ` · ★${h.rating}` : ''}`,
                action: () => { closeModal(); openDetail('ovs', code, 'stay'); },
              });
            }
          }
        }
        if (wantG('spot') && tokens.length) {
          for (const sp of (OVS_SPOTS_DATA[code] || [])) {
            if (matchesSearchTokens(`${c.name} ${sp.name} ${sp.cat} ${sp.area} ${sp.desc}`.toLowerCase(), tokens)) {
              byK.spot.items.push({ badge: c.name, label: `⭐ ${sp.name}`, sub: `${sp.cat} · ${sp.desc}`, action: () => { closeModal(); openDetail('ovs', code, 'act'); } });
            }
          }
        }
      }

      // 2. Domestic core 22 regions + foods + stays + spots
      for (const dk of getAllDomesticKeys()) {
        const meta = DOM_META[dk] || { tag: '' };
        if (wantG('dom') && regQ && matchesSearchTokens(`${dk} ${meta.tag} ${meta.badge || ''} 국내 한국`.toLowerCase(), tokens)) {
          const curSt = getDomesticStayCurated(dk);
          const extSt = getDomesticThemedExtras(dk);
          const sCnt = getDomesticStays(dk).length + (curSt.luxury?.length || 0) + (curSt.unique?.length || 0) + extSt.all.length;
          const fCnt = getDomesticFoods(dk).length + getDomesticFoodCurated(dk).length;
          byK.dom.items.push({
            badge: `숙소${sCnt}·맛집${fCnt}`,
            label: `📍 ${dk}`,
            sub: WIT[dk] || meta.tag,
            action: () => { closeModal(); openDetail('dom', dk, 'summary'); },
          });
        }
        if (wantG('spot') && tokens.length) {
          for (const sp of getDomesticSpots(dk)) {
            if (matchesSearchTokens(`${dk} ${sp.t} ${sp.cat || ''} ${sp.d || ''}`.toLowerCase(), tokens)) {
              byK.spot.items.push({ badge: dk, label: `⭐ ${sp.t}`, sub: sp.d || `${dk} 즐길거리`, action: () => { closeModal(); openDetail('dom', dk, 'act'); } });
            }
          }
        }
        if (wantG('stay') && tokens.length) {
          for (const st of getDomesticStays(dk)) {
            if (matchesSearchTokens(`${dk} ${st.name || ''} ${st.loc || ''}`.toLowerCase(), tokens)) {
              byK.stay.items.push({ badge: fmtMan(st.price) || '숙소', label: `🏨 ${st.name}`, sub: `${dk} · ★${st.rating || '-'}`, action: () => { closeModal(); openDetail('dom', dk, 'stay'); } });
            }
          }
          const curSt = getDomesticStayCurated(dk);
          for (const [tier, lbl] of [['luxury', '고오오급'], ['unique', '이색']]) {
            for (const st of (curSt[tier] || [])) {
              if (matchesSearchTokens(`${dk} ${st.name} ${st.area} ${st.desc}`.toLowerCase(), tokens)) {
                byK.stay.items.push({ badge: lbl, label: `🏨 ${st.name}`, sub: `${dk} · ${st.area}`, action: () => { closeModal(); S.domStayTier = tier; openDetail('dom', dk, 'stay'); } });
              }
            }
          }
          for (const st of getDomesticThemedExtras(dk).all) {
            if (matchesSearchTokens(`${dk} ${st.name} ${st.loc || ''} ${st.type || ''}`.toLowerCase(), tokens)) {
              byK.stay.items.push({ badge: st.price ? `약 ${fmtMan(st.price)}` : dk, label: `🏨 ${st.name}`, sub: `${dk} · ${st.loc || st.type || '숙소'}`, action: () => { closeModal(); openDetail('dom', dk, 'stay'); } });
            }
          }
        }
        if (wantG('food')) {
          for (const cf of getDomesticFoodCurated(dk)) {
            const blob = `${dk} 국내 ${cf.name} ${cf.menu} ${cf.badge} ${cf.area} ${cf.tip || ''}`.toLowerCase();
            if (!tokens.length || matchesSearchTokens(blob, tokens)) {
              const cuisine = inferFoodCuisine(cf);
              const tier = classifyFoodTier(cf);
              pushFood({
                cuisine, tier, rt: 4.5, sc: cf.kind === 'hidden' ? 28 : 26,
                badge: dk,
                label: `${cf.kind === 'hidden' ? '💎' : '🔥'} ${cf.name}`,
                sub: `${[FOOD_CUISINE_MAP.get(cuisine), cf.badge, `인당 ${getMealCostRange('dom', dk, tier)}`].filter(Boolean).join(' · ')} — ${(cf.menu || '').slice(0, 44)}`,
                action: () => { closeModal(); openDetail('dom', dk, 'food', { hiFood: cf.name }); },
              });
            }
          }
          for (const fd of getDomesticFoods(dk)) {
            const p = fd.place || {};
            const st = fd.stats || {};
            const blob = `${dk} 국내 ${p.title || ''} ${fd.keyword || ''} ${p.category || ''} ${p.road_address || ''}`.toLowerCase();
            if (!tokens.length || matchesSearchTokens(blob, tokens)) {
              const cuisine = inferFoodCuisine({ name: p.title, category: p.category, keyword: fd.keyword });
              const tier = st.price_median ? (st.price_median >= 28000 ? 3 : (st.price_median <= 14000 ? 1 : 2)) : classifyFoodTier({ name: p.title, menu: fd.keyword || p.category });
              const rt = st.score10 ? Number(st.score10) / 2 : 0;
              pushFood({
                cuisine, tier, rt, sc: (st.score10 || 0) * 3 + 4,
                badge: dk,
                label: `🍽 ${p.title}`,
                sub: `${[FOOD_CUISINE_MAP.get(cuisine), st.score10 ? `${st.score10}/10` : '', st.price_median ? `평균 ${fmtWon(st.price_median)}` : `인당 ${getMealCostRange('dom', dk, tier)}`, p.category || fd.keyword || ''].filter(Boolean).join(' · ')}`,
                action: () => { closeModal(); openDetail('dom', dk, 'food', { hiFood: p.title }); },
              });
            }
          }
        }
      }

      // 3. World catalog 250 cities
      if ((wantG('world') || wantG('dom')) && regQ) {
        const curTheme = (typeof WIZ !== 'undefined' && WIZ.theme) || 'relax';
        const worldHits = [];
        for (const w of WORLD_INDEX) {
          const blob = `${w.name} ${w.en || ''} ${w.ctry} ${w.reg} ${w.ap || ''} ${w.kw || ''} ${w.tag || ''} ${w.dom ? '국내 한국' : '해외'}`.toLowerCase();
          if (matchesSearchTokens(blob, tokens)) {
            const exact = w.name.toLowerCase().startsWith(regQ) || (w.en || '').toLowerCase().startsWith(regQ) ? 50 : 0;
            const thSc = (w.th || [])[0] === curTheme ? 20 : ((w.th || []).includes(curTheme) ? 10 : 0);
            worldHits.push({ w, sc: exact + thSc });
          }
        }
        worldHits.sort((a, b) => b.sc - a.sc);
        for (const { w } of worldHits) {
          if (w.dom && wantG('dom')) {
            byK.dom.items.push({ isWorld: true, badge: '국내 확장', label: `📍 ${w.name}`, sub: `${w.tag} · 숙소·맛집`, action: () => openGlobalCityModal(w, { fromWiz: false }) });
          } else if (!w.dom && wantG('world')) {
            byK.world.items.push({ isWorld: true, badge: w.ap ? `${w.ap} · 숙소·맛집` : '숙소·맛집', label: `${w.flag} ${w.name} (${w.ctry})`, sub: w.tag, action: () => openGlobalCityModal(w, { fromWiz: false }) });
          }
        }
      }

      // 4. World food compact index (1,925 restaurants across 250 cities)
      if (wantG('food') && Array.isArray(_worldFoodIdx) && _worldFoodIdx.length && (tokens.length || srState.fc !== 'all' || srState.fp !== 'all')) {
        for (const row of _worldFoodIdx) {
          const [cid, name, alt, tChar, desc] = row;
          const w = WORLD_BY_ID.get(cid);
          if (!w) continue;
          const blob = `${w.name} ${w.en || ''} ${w.ctry || ''} ${name} ${alt} ${desc}`.toLowerCase();
          if (!tokens.length || matchesSearchTokens(blob, tokens)) {
            const cuisine = inferFoodCuisine({ n: name, a: alt, d: desc });
            const tier = tChar === 'L' ? 3 : (tChar === 'V' ? 1 : 2);
            pushFood({
              cuisine, tier, rt: 0, sc: 6 + (desc ? 2 : 0),
              badge: w.name,
              label: `🍽 ${name}`,
              sub: `${[FOOD_CUISINE_MAP.get(cuisine), w.ctry || '', tier === 3 ? '💎 여유' : (tier === 1 ? '💰 가성비' : '🍽 보통')].filter(Boolean).join(' · ')}${desc ? ` — ${desc}` : ''}`,
              action: () => openGlobalCityModal(w, { fromWiz: false, subtab: 'food', hiFood: name }),
            });
          }
        }
      }

      // Sort & deduplicate food candidates
      if (foodCandidates.length) {
        if (srState.fs === 'rating') foodCandidates.sort((a, b) => b.rt - a.rt || b.sc - a.sc);
        else if (srState.fs === 'price') foodCandidates.sort((a, b) => a.tier - b.tier || b.sc - a.sc);
        else foodCandidates.sort((a, b) => b.sc - a.sc);
        const seenF = new Set();
        for (const fc of foodCandidates) {
          const fk = `${fc.badge}:${fc.label}`.toLowerCase();
          if (seenF.has(fk)) continue;
          seenF.add(fk);
          byK.food.items.push(fc);
        }
      }

      if (wantG('spot') && tokens.length) {
        for (const f of getDomesticFestivals('', S.month)) {
          if (matchesSearchTokens(`${f.t || ''} ${f.a || ''} 축제`.toLowerCase(), tokens)) {
            byK.spot.items.push({ badge: '축제', label: `🎉 ${f.t}`, sub: `${f.s} ~ ${f.e} · ${f.a}`, action: () => { openFestivalDetail(f); } });
          }
        }
      }

      const flatActions = [];
      let html = '';
      for (const g of groups) {
        if (!g.items.length) continue;
        const shown = g.items.slice(0, g.max);
        const cntLbl = g.items.length > g.max ? `${shown.length}/${g.items.length}` : `${g.items.length}`;
        html += `<div><div class="sr-group-title">${g.title} (${cntLbl})</div><div class="sr-list">`;
        for (let si = 0; si < shown.length; si++) {
          const it = shown[si];
          const idx = flatActions.length;
          flatActions.push(it.action);
          const aiTag = (si === 0 && (g.k === 'ovs' || g.k === 'world' || g.k === 'dom') && g.items.length >= 2)
            ? `<span class="sr-ai-pill">✦ AI PICK</span>`
            : '';
          html += `
            <button class="sr-card ${it.isWorld ? 'world' : ''}" type="button" data-hit="${idx}">
              <div class="sr-card-main">
                <div class="sr-card-title">${esc(it.label)}${aiTag}</div>
                <div class="sr-card-sub">${esc(it.sub)}</div>
              </div>
              <span class="badge ${it.isWorld ? 'brand' : ''}" style="flex:none;">${esc(it.badge)}</span>
            </button>
          `;
        }
        html += `</div></div>`;
      }
      // 0-credit external detailed map link when searching for food
      if (rawQ && (effScope === 'food' || parsed.wantFood || FOOD_INTENT_RE.test(rawQ))) {
        const isKoDom = getAllDomesticKeys().some((k) => rawQ.includes(k)) || SUB_REGIONS.some(([tp, , lbl]) => tp === 'dom' && rawQ.includes(lbl));
        html += `
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            <a class="btn sm soft" style="flex:1;justify-content:center;" href="${linkNaverMap(rawQ.includes('맛집') ? rawQ : `${rawQ} 맛집`)}" target="_blank" rel="noopener noreferrer">🗺 네이버지도 “${esc(rawQ)}” ↗</a>
            <a class="btn sm ${isKoDom ? '' : 'primary'}" style="flex:1;justify-content:center;" href="${linkGoogleMap(rawQ.includes('맛집') ? rawQ : `${rawQ} best restaurants`)}" target="_blank" rel="noopener noreferrer">🌐 구글맵 “${esc(rawQ)}” ↗</a>
          </div>
        `;
      }
      // Live Open-Meteo global geocoding slot (populated asynchronously for any place on Earth)
      html += `<div id="liveGeoResults"></div>`;
      // Always provide live global fallback for any city/island not already matched by exact name
      const isFoodDishQ = parsed.wantFood || (FOOD_INTENT_RE.test(rawQ) && (byK.food.items.length > 0 || tokens.length >= 2));
      const isStayDishQ = parsed.wantStay || (STAY_INTENT_RE.test(rawQ) && (byK.stay.items.length > 0 || tokens.length >= 2));
      const hasExactCity = !rawQ || effScope === 'food' || effScope === 'stay' || effScope === 'spot' || isFoodDishQ || isStayDishQ || Boolean(findWorldByName(regQ, '')) || OVS_CODES.some((c) => (CLIMATE[c]?.name || '').toLowerCase() === regQ) || getAllDomesticKeys().some((k) => k.toLowerCase() === regQ) || SUB_REGIONS.some(([, pid, lbl]) => regQ === lbl.toLowerCase() || (regQ.includes(lbl.toLowerCase()) && regQ.includes((CLIMATE[pid]?.name || pid).toLowerCase())));
      if (!hasExactCity) {
        const fbIdx = flatActions.length;
        flatActions.push(() => openGlobalCityModal({ id: `dyn:${rawQ}`, ap: '', name: rawQ, en: rawQ, ctry: '', flag: '🌐', tag: `'${rawQ}' 실시간 숙소·맛집·동선·AI PICK` }, { fromWiz: false }));
        html += `
          <div>
            <div class="sr-group-title">🌐 목록에 없는 작은 도시·섬인가요?</div>
            <button class="sr-card world" type="button" data-hit="${fbIdx}">
              <div class="sr-card-main">
                <div class="sr-card-title">“${esc(rawQ)}” 숙소·맛집·동선·AI PICK 실시간 생성</div>
                <div class="sr-card-sub">위치·여행 가이드 · 숙소·맛집 실시간 연동</div>
              </div>
              <span class="badge brand" style="flex:none;">생성 ↗</span>
            </button>
          </div>
        `;
      }
      resEl.innerHTML = `<div class="sr-wrap">${html}</div>`;
      resEl.querySelectorAll('[data-hit]').forEach((btn) => {
        btn.onclick = () => flatActions[Number(btn.dataset.hit)]();
      });
      if (rawQ.length >= 2 && (effScope === 'all' || effScope === 'region') && !isFoodDishQ && !isStayDishQ) {
        const mySeq = (inp._geoSeq = (inp._geoSeq || 0) + 1);
        clearTimeout(inp._geoTimer);
        inp._geoTimer = setTimeout(async () => {
          const hits = await searchGlobalGeo(regQ || rawQ);
          if (inp._geoSeq !== mySeq) return;
          const slot = $('#liveGeoResults');
          if (!slot || !hits.length) return;
          const existingNames = new Set([
            ...OVS_CODES.map((c) => (CLIMATE[c]?.name || '').toLowerCase()),
            ...getAllDomesticKeys().map((k) => k.toLowerCase()),
            ...WORLD_INDEX.map((w) => w.name.replace(/\s*\([^)]*\)/g, '').split('·')[0].trim().toLowerCase()),
          ]);
          const fresh = hits.filter((h) => !existingNames.has(h.name.toLowerCase()));
          if (!fresh.length) return;
          slot.innerHTML = `
            <div class="sr-group-title">🛰 전 세계 지명 검색 (${fresh.length})</div>
            <div class="sr-list">
              ${fresh.map((h, i) => `
                <button class="sr-card world" type="button" data-geohit="${i}">
                  <div class="sr-card-main">
                    <div class="sr-card-title">${esc(h.flag)} ${esc(h.name)} ${h.ctry ? `(${esc(h.ctry)})` : ''}</div>
                    <div class="sr-card-sub">${esc(h.tag)} · 실시간 숙소·맛집·동선</div>
                  </div>
                  <span class="badge brand" style="flex:none;">${h.dom ? '국내' : (h.ap || '실시간')}</span>
                </button>
              `).join('')}
            </div>
          `;
          slot.querySelectorAll('[data-geohit]').forEach((b) => {
            b.onclick = () => openGlobalCityModal(fresh[Number(b.dataset.geohit)], { fromWiz: false });
          });
        }, 320);
      }
    };
    inp.addEventListener('input', runSearch);
    $('#modalBody').querySelectorAll('[data-sr-scope]').forEach((b) => {
      b.onclick = () => { srState.scope = b.dataset.srScope; runSearch(); };
    });
    $('#modalBody').querySelectorAll('[data-sr-fc]').forEach((b) => {
      b.onclick = () => { srState.fc = b.dataset.srFc; runSearch(); };
    });
    $('#modalBody').querySelectorAll('[data-sr-fp]').forEach((b) => {
      b.onclick = () => { srState.fp = b.dataset.srFp; runSearch(); };
    });
    $('#modalBody').querySelectorAll('[data-sr-fs]').forEach((b) => {
      b.onclick = () => { srState.fs = b.dataset.srFs; runSearch(); };
    });
    if (!_worldFoodIdx) {
      loadWorldFoodIndex().then(() => {
        if (document.body.contains(inp) && (inp.value.trim() || srState.scope === 'food')) runSearch();
      });
    }
    $('#modalBody').querySelectorAll('[data-qchip]').forEach((b) => {
      b.onclick = () => { inp.value = b.dataset.qchip; runSearch(); inp.focus(); };
    });
    $('#modalBody').querySelectorAll('[data-quickhol]').forEach((b) => {
      b.onclick = () => {
        const dt = b.dataset.quickhol;
        const curN = Number($('#inpNights').value) || S.nights || 3;
        $('#inpDate').value = dt;
        $('#inpEndDate').value = addDays(dt, curN);
        $('#inpNights').value = String(curN);
        const nb = $('#inpNightsBadge');
        if (nb) nb.innerHTML = `🗓️ ${fmtDateDot(dt)} ~ ${fmtDateDot(addDays(dt, curN))} · <strong>${curN}박 ${curN + 1}일</strong> (자동 계산)`;
        if (MONTHS.includes(dt.slice(0, 7))) $('#inpMonth').value = dt.slice(0, 7);
        showToast(`${fmtDateShort(dt)} 선택됨 — [적용하기]를 누르세요`);
      };
    });

    const syncSearchRange = (changed) => {
      const sInp = $('#inpDate');
      const eInp = $('#inpEndDate');
      const nInp = $('#inpNights');
      const nb = $('#inpNightsBadge');
      const d1v = sInp.value;
      if (!d1v) {
        eInp.value = '';
        if (nb) nb.innerHTML = `🗓️ 출발·귀국일을 고르면 <strong>N박 N+1일</strong>이 자동 계산됩니다`;
        return;
      }
      let prevN = Number(nInp.value) || S.nights || 3;
      let d2v = eInp.value;
      if (changed === 'start' && (!d2v || d2v <= d1v)) d2v = addDays(d1v, prevN);
      else if (!d2v || d2v <= d1v) d2v = addDays(d1v, 1);
      const n = calcNights(d1v, d2v, prevN, 10);
      eInp.value = addDays(d1v, n);
      eInp.min = addDays(d1v, 1);
      nInp.value = String(n);
      if (nb) nb.innerHTML = `🗓️ ${fmtDateDot(d1v)} ~ ${fmtDateDot(eInp.value)} · <strong>${n}박 ${n + 1}일</strong> (자동 계산)`;
    };
    if ($('#inpDate')) $('#inpDate').onchange = () => syncSearchRange('start');
    if ($('#inpEndDate')) $('#inpEndDate').onchange = () => syncSearchRange('end');

    $('#btnResetDate').onclick = () => {
      S.date = '';
      $('#inpDate').value = '';
      persist();
      updateSearchPill();
      renderAll();
      closeModal();
      showToast('날짜 필터를 해제했습니다');
    };

    if ($('#btnSwitchToDate')) {
      $('#btnSwitchToDate').onclick = () => openSearchSheet('date');
    }
    $('#btnApplySearch').onclick = () => {
      const dt = $('#inpDate').value;
      S.date = dt;
      S.nights = (dt && $('#inpEndDate')?.value) ? calcNights(dt, $('#inpEndDate').value, S.nights || 3, 10) : (Number($('#inpNights').value) || 3);
      S.pax = Number($('#inpPax').value) || 2;
      const depVal = $('#inpDepAirport')?.value;
      if (depVal && DEP_AIRPORTS.some((a) => a.k === depVal)) {
        S.depAirport = depVal;
        const apInfo = DEP_AIRPORTS.find((a) => a.k === depVal);
        if (apInfo && apInfo.tdep) S.ttangDep = apInfo.tdep;
      }
      const mo = $('#inpMonth').value;
      if (dt && MONTHS.includes(dt.slice(0, 7))) {
        S.month = dt.slice(0, 7);
      } else {
        S.month = mo;
      }
      S.plan.days = Math.max(S.nights + 1, 1);
      persist();
      updateSearchPill();
      renderAll();
      closeModal();
      showToast(S.date ? `${fmtDateShort(S.date)} (${S.nights}박 ${S.pax}명) 적용` : `${fmtMonthKo(S.month)} 기준 적용`);
    };
  }

  function foldBanner(key, { color = '#2563eb', icon = '✨', title = '', sub = '', pill = '', body = '', hero = null }) {
    const isOpen = !!(S.openFolds && S.openFolds[key]);
    if (hero) {
      return `
        <section class="sec-fold is-hero ${esc(hero.cls || '')} ${isOpen ? 'open' : ''}">
          <button class="sec-fold-btn" type="button" data-fold="${esc(key)}" aria-expanded="${isOpen ? 'true' : 'false'}">
            ${hero.wm ? `<span class="sfh-wm" aria-hidden="true">${esc(hero.wm)}</span>` : ''}
            <div class="sfh-top">
              <span class="sfh-kicker">${esc(hero.kicker || '')}</span>
              <span class="sfh-right">
                ${pill ? `<span class="sfh-pill">${esc(pill)}</span>` : ''}
                <span class="sfh-chev">▼</span>
              </span>
            </div>
            <div class="sfh-title">${esc(title)}</div>
            ${hero.wit ? `<div class="sfh-wit">${esc(hero.wit)}</div>` : ''}
            ${sub ? `<div class="sfh-sub" data-fold-sub="${esc(key)}">${esc(sub)}</div>` : ''}
          </button>
          ${isOpen ? `<div class="sec-fold-body">${body}</div>` : ''}
        </section>
      `;
    }
    return `
      <section class="sec-fold ${isOpen ? 'open' : ''}" style="--fold-c:${esc(color)};">
        <button class="sec-fold-btn" type="button" data-fold="${esc(key)}" aria-expanded="${isOpen ? 'true' : 'false'}">
          <span class="sec-fold-left">
            <span class="sec-fold-ico">${icon}</span>
            <span class="sec-fold-txt">
              <div class="sec-fold-title">${esc(title)}</div>
              ${sub ? `<div class="sec-fold-sub" data-fold-sub="${esc(key)}">${esc(sub)}</div>` : ''}
            </span>
          </span>
          <span class="sec-fold-right">
            ${pill ? `<span class="sec-fold-pill">${esc(pill)}</span>` : ''}
            <span class="sec-fold-chev">▼</span>
          </span>
        </button>
        ${isOpen ? `<div class="sec-fold-body">${body}</div>` : ''}
      </section>
    `;
  }

  /* =========================================================================
     7. TAB 1: EXPLORE VIEW (Skyscanner + Airbnb + Triple Hybrid)
     ========================================================================= */
  function renderExplore() {
    const scopeControls = `
      <div class="controls-bar">
        <div class="seg-switch" role="tablist" aria-label="여행 구분">
          <button class="seg-btn scope-ovs ${S.scope === 'ovs' ? 'active' : ''}" data-scope="ovs" type="button">✈ 해외</button>
          <button class="seg-btn scope-dom ${S.scope === 'dom' ? 'active' : ''}" data-scope="dom" type="button">🗺 국내</button>
        </div>
        <div class="chip-strip">
          ${MONTHS.map((m) => `<button class="chip ${S.scope === 'ovs' ? 'brand' : 'coral'} ${S.month === m ? 'active' : ''}" data-month="${m}" type="button">${fmtMonthKo(m)}</button>`).join('')}
        </div>
      </div>
    `;

    const wizBar = (S.wizResult && S.wizResult.length) ? `
      <div class="wiz-home-bar" aria-label="내 맞춤 AI PICK TOP 3">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:11.5px;font-weight:900;color:var(--ink);"><em class="no1-ai-tag" style="margin-right:4px;">✦ AI PICK</em>내 맞춤 TOP 3${S.wizBudget > 0 ? ` <small style="font-weight:700;color:var(--muted);">· 1인 ~${fmtMan(S.wizBudget)}</small>` : ''}</span>
          <div style="display:flex;gap:4px;">
            <button class="mini-btn" id="btnOpenLeaveScanner" type="button" style="font-size:10px;">📅 연차·절약</button>
            <button class="mini-btn" id="btnOpenWizRes" type="button" style="font-size:10px;">TOP 5</button>
            <button class="mini-btn" id="btnRedoWiz" type="button" style="font-size:10px;">다시 조사</button>
          </div>
        </div>
        <div class="chip-strip">
          ${S.wizResult.slice(0, 3).map((r, i) => `
            <button class="chip ${i === 0 ? 'brand active' : ''}" type="button" data-wiz-open="${i}" style="font-size:11px;padding:4px 9px;">
              ${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} ${esc(r.flag || '📍')} ${esc(r.name)}${r.price > 0 ? ` · ${fmtMan(r.price)}` : ''}
            </button>
          `).join('')}
        </div>
      </div>
    ` : `<div class="home-quick-row"><button class="wiz-home-cta" id="btnRedoWiz" type="button" style="flex:1;margin:0;"><span>🎯 맞춤 여행지 찾기</span><span>시작 →</span></button><button class="leave-home-cta" id="btnOpenLeaveScanner" type="button"><span>📅 연차·절약</span></button></div>`;

    const nowBanner = renderNowHomeBannerHtml();
    const optEval = evaluateHotelOptions();
    const arbHits = optEval.filter((x) => x.isArbitrage).length;
    const proStrip = `
      <div class="pro-tool-strip" aria-label="스마트 여행 도구">
        <button type="button" class="pro-pill ${arbHits ? 'is-arb' : ''}" id="btnOpenQuantModal">📈 매수·콜옵션${arbHits ? ` <b>💰${arbHits}</b>` : (optEval.length ? ` <b>${optEval.length}</b>` : '')}</button>
        <button type="button" class="pro-pill" id="btnOpenCompMatch">⚖️ 싸움방지</button>
        <button type="button" class="pro-pill is-sos" id="btnOpenSosBox">🛡️ 3초 비상</button>
      </div>
    `;
    return nowBanner + wizBar + proStrip + scopeControls + (S.scope === 'ovs' ? renderExploreOverseas() : renderExploreDomestic());
  }

  function renderExploreOverseas() {
    const recs = getRecommendedCountries(S.month);
    const recCountries = new Set(recs.map((r) => r.country));

    const { d1: valD1, d2: valD2 } = defaultDatesForMonth(S.month);
    const allBundles = OVS_CODES.map((cd) => getCityValueBundle(cd, S.month, S.nights, S.pax));
    const rankedBundles = allBundles
      .filter((b) => b.hasFlight && (!S.valueWeatherOnly || b.climate.ideal))
      .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalWithFoodPerPax - b.totalWithFoodPerPax);
    const missingFareBundles = allBundles.filter((b) => !b.hasFlight);
    const shownBundles = S.valueShowAll ? rankedBundles : rankedBundles.slice(0, 5);
    const bundleByCode = new Map(allBundles.map((b) => [b.code, b]));

    // Pick AI Number 1 Overseas Destination (ideal weather + lowest total cost; fallback to lowest total cost)
    const idealBundles = allBundles
      .filter((b) => b.hasFlight && b.climate.ideal)
      .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalWithFoodPerPax - b.totalWithFoodPerPax);
    const no1 = idealBundles[0] || rankedBundles[0] || null;
    const no1Section = no1 ? (() => {
      const photo = getOvsHeroPhoto(no1.code);
      const [c1, c2] = no1.city.theme;
      const line = NO1_COPY[no1.code] || WIT[no1.code] || no1.city.tagline;
      const basis = no1.climate.ideal ? '최적 날씨 × 최저 총액 1위' : '최저 총액 가성비 1위';
      const nf = fmtNo1Budget('ovs', no1.code, no1);
      return `
        <section class="no1-banner" data-open-ovs="${no1.code}" data-budget-city="ovs:${no1.code}" data-budget-role="no1" style="background:linear-gradient(135deg,${c1},${c2});" aria-label="오늘의 추천 해외 여행지">
          ${photo ? `<img class="no1-photo" src="${esc(photo)}" alt="" loading="eager" onerror="this.remove()">` : ''}
          <div class="no1-scrim"></div>
          <div class="no1-glow"></div>
          <span class="no1-wm">AI PICK</span>
          <div class="no1-inner">
            <div class="no1-top">
              <span class="no1-crown"><em class="no1-ai-tag">✦ AI PICK</em> 여권부터 챙기세요</span>
              <span class="no1-basis">${basis}</span>
            </div>
            <div class="no1-main">
              <div>
                <div class="no1-city">${no1.city.flag} ${esc(no1.city.name)} <small>${esc(no1.city.country)} · ${no1.city.airport}</small></div>
                <p class="no1-wit">“${esc(line)}”</p>
              </div>
              <div class="no1-price-box">
                <strong data-b-price class="${nf.priceCls}">${esc(nf.priceText)}</strong>
                <span data-b-sub>${esc(nf.subText)}</span>
              </div>
            </div>
            <div class="no1-foot">
              <div class="no1-tags">
                <span class="no1-tag">평년 ${no1.climate.tmax}°${wxSlotHtml('ovs', no1.code, no1.d1, 'icon')}</span>
                <span class="no1-tag" data-b-break>${esc(nf.breakText)}</span>
              </div>
              <button class="no1-cta" data-no1-plan="ovs:${no1.code}" type="button">✨ AI가 다 해주는 일정</button>
            </div>
          </div>
        </section>
      `;
    })() : `
      <div class="no1-wait-card">
        <div style="min-width:0;">
          <div style="font-size:12.5px;font-weight:900;color:var(--ink);">📅 ${fmtMonthKo(S.month)} 해외 항공 운임 수집 대기 중</div>
          <div style="font-size:10.8px;color:var(--muted);margin-top:2px;line-height:1.35;">출발 약 130일 전부터 매일 자동 수집됩니다. 아래 날씨 추천·13개 도시에서 실시간 항공권·숙소·날씨를 바로 확인하세요.</div>
        </div>
        <button class="btn sm soft" data-open-search-q type="button" style="flex:none;">검색 ↗</button>
      </div>
    `;

    const valueSection = `
      <section class="value-panel" aria-label="선택 날짜 가성비 여행지 추천">
        <div class="value-head">
          <h2 class="value-title" style="white-space:nowrap;font-size:13.8px;">💵 가성비 TOP 5 · ${S.nights}박${S.nights + 1}일</h2>
          <label class="value-weather-toggle">
            <input type="checkbox" id="chkValWeather" ${S.valueWeatherOnly ? 'checked' : ''} style="accent-color:#34d399;margin:0;width:12px;height:12px;">
            ☀ 날씨좋은곳만
          </label>
        </div>

        <div class="value-inputs">
          <input class="v-inp" id="valDateInp" type="date" aria-label="출발일" value="${esc(S.date || valD1)}">
          <select class="v-inp" id="valNightsSel" aria-label="몇 박 몇 일">
            ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${S.nights === n ? 'selected' : ''}>${n}박 ${n + 1}일</option>`).join('')}
          </select>
          <select class="v-inp" id="valPaxSel" aria-label="인원">
            ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${S.pax === p ? 'selected' : ''}>${p}명</option>`).join('')}
          </select>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:10px;color:var(--muted);margin:2px 0 7px;">
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#2563eb;display:inline-block;"></i>항공</span>
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#10b981;display:inline-block;"></i>숙소</span>
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#8b5cf6;display:inline-block;"></i>교통</span>
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#f59e0b;display:inline-block;"></i>식비(보통·추정)</span>
        </div>

        ${shownBundles.length ? `
          <div class="value-list">
            ${shownBundles.map((b, i) => {
              const pTot = b.totalWithFoodPerPax || 1;
              const pF = Math.round((b.flightPerPax / pTot) * 100);
              const pS = Math.round((b.stayPerPax / pTot) * 100);
              const pT = Math.round((b.transitPerPax / pTot) * 100);
              const pFd = Math.max(4, 100 - pF - pS - pT);
              const vf = fmtValBudget('ovs', b);
              return `
                <article class="value-card ${i === 0 ? 'rank-1' : ''}" data-open-ovs="${b.code}" data-budget-city="ovs:${b.code}" data-budget-role="val">
                  <div class="vc-top">
                    <div class="vc-city">
                      <span class="vc-rank">${i + 1}</span>
                      <span class="vc-name">${b.city.flag} ${esc(b.city.name)}</span>
                      <span style="font-size:10.5px;color:var(--muted);white-space:nowrap;">${b.climate.ideal ? '☀' : ''}${b.climate.tmax}°</span>
                    </div>
                    <div class="vc-price">
                      <strong data-b-price class="${vf.priceCls}">${esc(vf.priceText)}</strong>
                      <small data-b-sub>${esc(vf.subText)}</small>
                    </div>
                  </div>
                  <div class="cost-bar" title="항공 ${pF}% / 숙소 ${pS}% / 교통 ${pT}% / 식비(추정) ${pFd}%">
                    <span class="seg-f" style="width:${pF}%"></span>
                    <span class="seg-s" style="width:${pS}%"></span>
                    <span class="seg-t" style="width:${pT}%"></span>
                    <span class="seg-fd" style="width:${pFd}%"></span>
                  </div>
                  <div class="vc-foot">
                    <div class="cost-break" data-b-break>${vf.breakHtml}</div>
                    <button class="mini-btn" data-load-bundle="${b.code}" type="button">예산+</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
          ${rankedBundles.length > 5 ? `
            <button class="value-more-btn" id="btnToggleValAll" type="button">
              ${S.valueShowAll ? 'TOP 5만 접기 ▲' : `전체 ${rankedBundles.length}개 도시 가성비 순위 보기 ▼`}
            </button>
          ` : ''}
        ` : `<div style="font-size:12px;color:#e2e8f0;padding:8px 0;">조건에 맞는 운임 수집 도시가 없습니다. '날씨좋은곳만'을 해제해 보세요.</div>`}

        <div class="value-foot-note">
          1인 기준 · 항공(수집) + 숙소(보통가·중앙값×${S.nights}박÷${S.pax}명) + 교통(대략) + 🍽식비·보통(추정, ${S.nights + 1}일)
          ${missingFareBundles.length ? ` · ${missingFareBundles.map((x) => x.city.name).join('·')} 운임미수집 제외` : ''}
        </div>
      </section>
    `;

    // Sort all 13 cities
    const cities = OVS_CODES.map((code) => ({
      code,
      city: CLIMATE[code],
      climate: getCityClimate(code, S.month),
      fare: getCityFareSummary(code, S.month),
      popRank: getPopularRank(CLIMATE[code].country),
    }));

    if (S.ovsSort === 'fare') {
      cities.sort((a, b) => (a.fare.picked || 9e9) - (b.fare.picked || 9e9));
    } else if (S.ovsSort === 'weather') {
      cities.sort((a, b) => (b.climate.ideal ? 1 : 0) - (a.climate.ideal ? 1 : 0) || (a.fare.picked || 9e9) - (b.fare.picked || 9e9));
    } else {
      cities.sort((a, b) => a.city.name.localeCompare(b.city.name, 'ko'));
    }

    const recSection = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin:6px 2px 8px;flex-wrap:wrap;">
        <span class="sec-sub" style="margin:0;font-size:11px;">평년 최고 <strong>18~34℃</strong> · 강수량 150mm 이하 · 왕복 운임 낮은 순</span>
      </div>
      ${recs.length ? `
        <div class="h-scroll">
          ${recs.map((r, i) => {
            const pr = getPopularRank(r.country);
            const [c1, c2] = r.city.theme;
            const photo = getOvsHeroPhoto(r.code);
            return `
              <article class="rec-card" data-open-ovs="${r.code}">
                <div class="rec-banner" style="background:linear-gradient(135deg,${c1},${c2});">
                  ${photo ? `<img class="rec-banner-photo" src="${esc(photo)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="rec-watermark">${r.city.airport}</span>`}
                  <div class="rec-banner-scrim"></div>
                  <div class="rec-banner-top">
                    <span class="rank-pill ${pr ? 'gold' : ''}">${pr ? `★ 추천 ${i + 1} + 인기 ${pr}` : `추천 TOP ${i + 1}`}</span>
                    <span class="rank-pill">☀ ${r.climate.tmax}° · ${Math.round(r.climate.rain)}mm</span>
                  </div>
                  <div class="rec-city-row">
                    <div>
                      <div class="rec-city-name">${r.flag} ${esc(r.country === r.city.name ? r.city.name : `${r.country} · ${r.city.name}`)}</div>
                      <div class="rec-city-sub">${esc(S.depAirport || 'ICN')} → ${r.city.airport} 왕복</div>
                    </div>
                    <div class="rec-price">
                      ${r.fare.picked ? `
                        <strong>${fmtWon(r.fare.picked)}</strong>
                        <span>${r.fare.isFresh ? `${esc(r.fare.at)} 수집` : `${esc(r.fare.at || (D.meta?.at || '').slice(5, 10))} 과거 참고`}</span>
                      ` : `
                        <strong style="font-size:12px;">운임 미수집</strong>
                        <span>실시간 검색 ↗</span>
                      `}
                    </div>
                  </div>
                </div>
                <div class="rec-body">
                  <p class="rec-tagline">“${esc(WIT[r.code] || r.city.tagline)}”</p>
                  <div class="meta-row">
                    <span class="badge good">☀ 여행 최적</span>
                    ${(() => {
                      const rb = bundleByCode.get(r.code);
                      const txt = fmtRecBudgetBadge(rb, false);
                      return txt ? `<span class="badge brand" data-budget-city="ovs:${r.code}" data-budget-role="rec">${esc(txt)}</span>` : '';
                    })()}
                    <span class="badge">${esc((r.climate.tip.split('·')[1] || r.climate.tip).trim())}</span>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `<div class="notice">${fmtMonthKo(S.month)} 조건(18~34℃, 강수량 150mm 이하)에 맞는 운임 수집 도시가 없습니다.</div>`}
    `;

    const popSection = `
      <div style="display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;margin:10px 0 4px;padding:2px 0;" aria-label="한국인 인기 나라 TOP 3">
        <span style="flex:none;font-size:11px;font-weight:800;color:var(--muted);">🏆 인기(BC카드):</span>
        ${POPULAR_COUNTRIES.map((p) => {
          const isBoth = recCountries.has(p.country);
          return `<button class="chip ${isBoth ? 'brand active' : ''}" data-open-ovs="${p.codes[0]}" type="button" style="padding:3px 9px;font-size:11px;">${p.rank}위 ${p.flag} ${p.country}${p.rank === 1 ? ' 38.7%' : ''}</button>`;
        }).join('')}
      </div>
    `;

    const minFareCity = cities.filter((x) => x.fare && x.fare.picked > 0).sort((a, b) => a.fare.picked - b.fare.picked)[0] || null;
    const allCitiesSection = `
      <div style="margin-top:10px;">
        <button class="btn full" id="btnToggleMoreOvs" type="button" style="justify-content:space-between;padding:0 14px;">
          <span>🌏 ${cities.length}개 도시 한눈에 비교 (${S.ovsShowAll ? '접기' : (minFareCity ? `${fmtMonthKo(S.month)} 최저 ${fmtMan(minFareCity.fare.picked)}~` : '정렬·비교 보기')})</span>
          <span>${S.ovsShowAll ? '▲' : '▼'}</span>
        </button>
        ${S.ovsShowAll ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 8px;flex-wrap:wrap;">
            <span class="sec-sub" style="margin:0;">${getLiveFareIndex().latestMd ? `구글항공 ${esc(getLiveFareIndex().latestMd)} 수집` : `운임 ${esc(D.meta?.at || '')}`} · 날씨 평년값</span>
            <div class="chip-strip">
              <button class="chip ${S.ovsSort === 'fare' ? 'active' : ''}" data-ovssort="fare" type="button">최저가순</button>
              <button class="chip ${S.ovsSort === 'weather' ? 'active' : ''}" data-ovssort="weather" type="button">날씨좋은순</button>
              <button class="chip ${S.ovsSort === 'name' ? 'active' : ''}" data-ovssort="name" type="button">가나다</button>
            </div>
          </div>
          <div class="grid-2">
            ${cities.map(({ code, city, climate, fare }) => {
              const savedFlag = isCitySaved('ovs', code);
              const cmpFlag = S.compare.includes(code);
              const [c1, c2] = city.theme;
              const photo = getOvsHeroPhoto(code);
              return `
                <div class="city-card" data-open-ovs="${code}">
                  <div class="city-thumb" style="background:linear-gradient(145deg,${c1},${c2});">
                    ${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" onerror="this.remove()"><span class="thumb-scrim"></span>` : ''}
                    <span class="flag">${city.flag}</span>
                    <span class="code">${city.airport}</span>
                  </div>
                  <div class="city-info">
                    <div class="city-title-line">
                      <b>${esc(city.name)}</b>
                      <small>${esc(city.country)} · ${climate.tmax}°</small>
                      ${climate.ideal ? `<span class="badge good" style="padding:1px 5px;font-size:10px;">최적</span>` : ''}
                    </div>
                    <div class="city-sub">“${esc(WIT[code] || city.tagline)}”</div>
                    <div class="mini-actions" style="margin-top:4px;">
                      <button class="mini-btn ${savedFlag ? 'active-heart' : ''}" data-save-city="ovs:${code}:${esc(city.name)}" type="button">${savedFlag ? '♥ 찜됨' : '♡ 찜'}</button>
                    </div>
                  </div>
                  <div class="city-right">
                    ${fare.picked ? `
                      <div class="price-main brand">${fmtWon(fare.picked)}</div>
                      <div style="font-size:10px;color:${fare.isFresh ? '#10b981' : 'var(--muted)'};">${fare.isFresh ? `${esc(fare.at)} 수집${fare.stops === 0 ? ' · 직항' : ''}` : `${esc(fare.at || (D.meta?.at || '').slice(5, 10))} 과거 참고`}</div>
                    ` : (() => {
                      const dw = defaultDatesForMonth(S.month);
                      return `<a class="price-main muted" href="${linkNaverFlights(code, dw.d1, dw.d2)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" style="font-size:11px;text-decoration:none;line-height:1.25;display:block;text-align:right;">운임 미수집<br><span style="color:var(--brand);font-weight:800;">실시간 검색 ↗</span></a>`;
                    })()}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const ttReal = getTtangFiltered({ scope: 'real', stealOnly: true });
    const ttBest = ttReal[0] || getTtangFiltered({ scope: 'group', stealOnly: true })[0] || null;
    const ttTeaser = `
      <button class="tt-teaser" id="btnGoTtangTab" type="button">
        <div class="tt-teaser-main">
          <div class="tt-teaser-title">🔥 나는 땡처리가...좋다...</div>
          <div class="tt-teaser-sub">${ttBest && ttReal.length ? `최저 ${esc(ttBest.dep_ko)}→${esc(ttBest.city)} ${fmtWon(ttBest.p)} (${ttBest.s}석·D-${ttBest._dd}) · 21일내 ${ttReal.length}건` : '땡처리닷컴·모두투어·하나투어 등 국내 주요 10곳 바로가기'}</div>
        </div>
        <span class="badge bad" style="flex:none;font-size:10.5px;">보기 →</span>
      </button>
    `;

    const topVal = rankedBundles[0] || null;
    const qbStart = S.date || valD1;
    const qbEnd = addDays(qbStart, S.nights);
    const quickBar = `
      <div class="quick-trip-bar" aria-label="출발일·귀국일·인원 빠른 설정">
        <div class="quick-trip-dates">
          <input class="v-inp" id="valDateInp" type="date" aria-label="출발일" value="${esc(qbStart)}">
          <span class="quick-trip-tilde">~</span>
          <input class="v-inp" id="valEndInp" type="date" aria-label="귀국일" min="${esc(addDays(qbStart, 1))}" value="${esc(qbEnd)}">
        </div>
        <div class="quick-trip-meta">
          <span class="badge brand" style="font-size:10.5px;">🗓️ ${S.nights}박 ${S.nights + 1}일 (${esc(fmtWinMd(qbStart, qbEnd))})</span>
          <div style="display:flex;align-items:center;gap:4px;">
            <select class="v-inp" id="valDepSel" aria-label="출발 공항" style="width:auto;padding:2px 6px;height:26px;font-size:10.8px;">
              ${DEP_AIRPORTS.map((a) => `<option value="${a.k}" ${(S.depAirport || 'ICN') === a.k ? 'selected' : ''}>✈ ${a.l}</option>`).join('')}
            </select>
            <select class="v-inp" id="valPaxSel" aria-label="인원" style="width:auto;padding:2px 6px;height:26px;font-size:10.8px;">
              ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${S.pax === p ? 'selected' : ''}>${p}명</option>`).join('')}
            </select>
          </div>
        </div>
        ${(() => {
          if (!S.date || !topVal) return '';
          const qt = getCheapestTripTip('ovs', topVal.code, S.date, S.nights, S.pax);
          return (qt && (qt.date !== S.date || qt.nights !== S.nights)) ? `<div style="font-size:9.8px;color:#34d399;font-weight:700;padding-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(topVal.city.name)} ${esc(qt.text)}</div>` : '';
        })()}
      </div>
    `;
    const valueFold = foldBanner('ovsVal', {
      color: '#2563eb',
      icon: '💵',
      title: `가성비 BEST TOP 5 · ${S.nights}박${S.nights + 1}일`,
      sub: topVal
        ? (topVal.isExactDate
          ? `1위 ${topVal.city.flag} ${topVal.city.name} · 1인 ${fmtWon(topVal.totalWithFoodPerPax)} (${topVal.winMd})`
          : `참고 1위 ${topVal.city.flag} ${topVal.city.name} · ${topVal.sampleWinMd || '표본'} 기준 (펼쳐서 선택일 확인)`)
        : '항공·숙소·교통·식비 합산 순위',
      pill: rankedBundles.length ? `TOP ${Math.min(5, rankedBundles.length)}` : '운임 대기',
      body: valueSection.replace(/<div class="value-inputs">[\s\S]*?<\/div>\s*/,''),
    });
    const ovsMoNumForBanner = Number(S.month.split('-')[1]) || 12;
    const wxBan = getOvsWeatherBanner(ovsMoNumForBanner);
    const idealCnt = cities.filter((x) => x.climate && x.climate.ideal).length;
    const popSub = POPULAR_COUNTRIES.map((p) => `${p.flag}${p.country}${p.rank === 1 ? ' 38.7%' : ''}`).join(' · ');
    const recFold = foldBanner('ovsRec', {
      title: `${wxBan.ico} ${wxBan.title}`,
      sub: recs.length
        ? recs.map((r, i) => `${i + 1}위 ${r.city.name} ${r.climate.tmax}°`).join(' · ')
        : `${fmtMonthKo(S.month)} 조건에 맞는 운임 수집 도시 없음`,
      pill: recs.length ? `TOP ${recs.length}` : '0곳',
      hero: {
        cls: 'hero-weather',
        wm: 'SUN',
        kicker: `☀ WEATHER PICK · ${fmtMonthKo(S.month)} · 쾌적 ${idealCnt}/${cities.length}`,
        wit: wxBan.wit,
      },
      body: recSection,
    });
    const allFold = foldBanner('ovsAll', {
      title: `🌏 한국인 여권이 향하는 곳 · ${cities.length}도시`,
      sub: popSub + (minFareCity ? ` · 최저 ${minFareCity.city.name} ${fmtMan(minFareCity.fare.picked)}~` : ''),
      pill: `${cities.length}도시`,
      hero: {
        cls: 'hero-all',
        wm: 'WORLD',
        kicker: `🏆 HOT RANK · ${cities.length} CITIES · ${fmtMonthKo(S.month)}`,
        wit: `“남들 가는 데엔 다 이유가 있다 · 인기 순위부터 ${fmtMonthKo(S.month)} 최저가까지”`,
      },
      body: popSection + allCitiesSection + `<button class="dep-quick-link" data-open-search-q type="button">🌍 찾는 해외 도시가 없나요? 검색에서 전 세계 ${WORLD_INDEX.filter((w) => !w.dom).length}곳 조회 →</button>`,
    });
    const OVS_SEASONS_LIST = [
      { k: 'winter', ico: '❄️', label: '겨울', range: '12~2월' },
      { k: 'spring', ico: '🌸', label: '봄', range: '3~5월' },
      { k: 'summer', ico: '🌊', label: '여름', range: '6~8월' },
      { k: 'autumn', ico: '🍁', label: '가을', range: '9~11월' },
    ];
    const ovsMoNum = Number(S.month.split('-')[1]);
    const ovsMoSeason = (ovsMoNum >= 3 && ovsMoNum <= 5) ? 'spring' : (ovsMoNum >= 6 && ovsMoNum <= 8) ? 'summer' : (ovsMoNum >= 9 && ovsMoNum <= 11) ? 'autumn' : 'winter';
    const actOvsSeason = S.ovsSeason || ovsMoSeason;
    const curOvsSInfo = OVS_SEASONS_LIST.find((x) => x.k === actOvsSeason) || OVS_SEASONS_LIST[0];
    const OVS_THEMES_MAP = {
      winter: {
        tabs: { relax: '🌿 Relax', act: '🎿 액티비티', fest: '🎇 축제' },
        sub: '온천·따뜻한 건기 휴양·설국·겨울 야경·축제 (예년 시즌 기준)',
        themes: [
          { id: 'relax', name: '한적하게 Relax', sub: '겨울 온천 · 따뜻한 건기 휴양지', items: [
            { c: 'OKA', t: '오키나와 겨울 휴양', w: '패딩 없이 즐기는 아열대 바다 · 드라이브' },
            { c: 'FUK', t: '후쿠오카 · 규슈 온천', w: '유후인·벳푸 당일치기 온천 힐링' },
            { c: 'BKK', t: '방콕 건기 호캉스', w: '비 적은 최적 시즌 · 리버사이드 스파·마사지' },
            { c: 'DAD', t: '다낭 리조트 · 스파', w: '미케비치 산책 · 가성비 오션뷰 리조트' },
            { c: 'CEB', t: '세부 남국 힐링', w: '에메랄드빛 막탄 해변 · 따뜻한 겨울 피한' },
          ]},
          { id: 'act', name: '액티비티', sub: '설국 체험 · 테마파크 · 해양 투어', items: [
            { c: 'SPK', t: '삿포로 · 홋카이도 설국', w: '니세코·테이네 스키 & 눈꽃 풍경' },
            { c: 'OSA', t: '오사카 USJ · 먹방 투어', w: '유니버설 스튜디오 · 도톤보리 시티워크' },
            { c: 'TYO', t: '도쿄 디즈니 · 쇼핑', w: '디즈니랜드·씨 · 시부야·아자부다이' },
            { c: 'CEB', t: '세부 호핑 · 스노클링', w: '따뜻한 바다 스노클링 · 오슬롭 투어' },
            { c: 'SIN', t: '싱가포르 센토사 · 야외', w: '유니버설 스튜디오 · 가든스 바이 더 베이' },
          ]},
          { id: 'fest', name: '왁자지껄 축제', sub: '눈축제 · 빛축제 · 야시장 · 야경', items: [
            { c: 'SPK', t: '삿포로 눈축제 · 일루미네이션', w: '오도리 공원 대형 설상 · 화이트 일루미네이션' },
            { c: 'TPE', t: '타이베이 야시장 · 등불', w: '스린·라오허제 야시장 · 겨울 핑시 천등' },
            { c: 'HKG', t: '홍콩 심포니 오브 라이츠', w: '빅토리아 하버 야경 · 겨울 윈터페스트' },
            { c: 'BKK', t: '방콕 야시장 · 카오산', w: '아시아티크·쩟페어 야시장 · 루프탑' },
            { c: 'SHA', t: '상하이 와이탄 · 예원 등불', w: '황푸강 스카이라인 · 예원 야간 조명' },
          ]},
        ],
      },
      spring: {
        tabs: { relax: '🌿 힐링', act: '🚴 액티비티', fest: '🌸 축제' },
        sub: '벚꽃·선선한 봄바람·도심 산책·야시장 (예년 시즌 기준)',
        themes: [
          { id: 'relax', name: '한적하게 힐링', sub: '선선한 봄 휴양 · 온천 · 카페', items: [
            { c: 'TPE', t: '타이베이 베이터우 · 찻집', w: '마오콩·지우펀 찻집 · 베이터우 온천' },
            { c: 'DAD', t: '다낭 건기 비치 리조트', w: '화창한 봄 바다 · 호이안 올드타운 산책' },
            { c: 'FUK', t: '후쿠오카 · 오호리공원', w: '도심 호수 산책 · 카페 · 근교 온천' },
            { c: 'OKA', t: '오키나와 이른 바다', w: '쾌적한 기온 · 해안 드라이브' },
          ]},
          { id: 'act', name: '액티비티', sub: '해양 레저 · 테마파크 · 투어', items: [
            { c: 'CEB', t: '세부 건기 호핑투어', w: '맑은 시야 · 다이빙·스노클링 최적기' },
            { c: 'DAD', t: '다낭 바나힐 · 미케비치', w: '골든브릿지 케이블카 · 해변 액티비티' },
            { c: 'OSA', t: '오사카 · 교토 근교', w: 'USJ · 교토 아라시야마 산책' },
            { c: 'SIN', t: '싱가포르 주롱 · 센토사', w: '나이트 사파리 · 루지 · 어드벤처 코브' },
          ]},
          { id: 'fest', name: '봄꽃 · 왁자지껄 축제', sub: '벚꽃 · 송크란 · 야시장', items: [
            { c: 'TYO', t: '도쿄 벚꽃 시즌', w: '우에노·메구로강·신주쿠교엔 벚꽃길' },
            { c: 'OSA', t: '오사카성 · 조폐국 벚꽃', w: '오사카성 공원 · 교토 철학의 길' },
            { c: 'BKK', t: '방콕 송크란 물축제', w: '태국 새해 대표 물축제 (예년 4월 중순)' },
            { c: 'FUK', t: '후쿠오카 마이즈루 벚꽃', w: '후쿠오카성 벚꽃 · 나카스 포장마차' },
          ]},
        ],
      },
      summer: {
        tabs: { relax: '🌿 피서·힐링', act: '🏄 액티비티', fest: '🎆 축제' },
        sub: '시원한 북해도 피서·바다 휴양·여름 야경 (예년 시즌 기준)',
        themes: [
          { id: 'relax', name: '한적하게 피서·힐링', sub: '선선한 피서지 · 라벤더 · 호캉스', items: [
            { c: 'SPK', t: '삿포로 · 비에이 피서', w: '장마 적은 시원한 여름 · 후라노 라벤더' },
            { c: 'TAO', t: '칭다오 해변 피서', w: '90분 거리 · 잔교·팔대관 시원한 산책' },
            { c: 'DAD', t: '다낭 리조트 풀캉스', w: '한낮 호캉스 · 밤 호이안·야시장' },
            { c: 'SIN', t: '싱가포르 실내·가든', w: '클라우드 포레스트 · 마리나베이 호캉스' },
          ]},
          { id: 'act', name: '액티비티', sub: '스노클링 · 서핑 · 테마파크', items: [
            { c: 'OKA', t: '오키나와 푸른동굴 · 해수욕', w: '본격 바다 시즌 · 다이빙·스노클링' },
            { c: 'CEB', t: '세부 아일랜드 호핑', w: '모알보알·말라파스쿠아 해양 액티비티' },
            { c: 'SPK', t: '홋카이도 드라이브 투어', w: '비에이·오타루·샤코탄 절경 코스' },
            { c: 'SHA', t: '상하이 디즈니랜드', w: '아시아 최대 규모 디즈니 · 주토피아존' },
          ]},
          { id: 'fest', name: '여름 야경 · 축제', sub: '맥주축제 · 불꽃놀이 · 야시장', items: [
            { c: 'TAO', t: '칭다오 국제맥주축제', w: '예년 여름 대표 맥주 페스티벌' },
            { c: 'SPK', t: '삿포로 오도리 비어가든', w: '선선한 밤 공원 대형 야외 맥주 축제' },
            { c: 'OSA', t: '오사카 여름 불꽃·마쓰리', w: '유카타 산책 · 텐진마쓰리(예년 7월)' },
            { c: 'TPE', t: '타이베이 여름 야시장', w: '망고빙수 · 밤거리 먹방 투어' },
          ]},
        ],
      },
      autumn: {
        tabs: { relax: '🌿 힐링', act: '🥾 액티비티', fest: '🍁 축제' },
        sub: '단풍·걷기 좋은 황금 계절·미식·야경 (예년 시즌 기준)',
        themes: [
          { id: 'relax', name: '한적하게 힐링', sub: '단풍 산책 · 온천 · 쾌적한 도시', items: [
            { c: 'FUK', t: '후쿠오카 · 유후인 단풍', w: '선선한 가을바람 · 노천온천 최적기' },
            { c: 'SHA', t: '상하이 플라타너스 산책', w: '프랑스조계지 · 티엔즈팡 감성 카페' },
            { c: 'TAO', t: '칭다오 팔대관 가을길', w: '유럽풍 거리 · 해산물·양꼬치 미식' },
            { c: 'TPE', t: '타이베이 선선한 찻집', w: '습도 빠진 쾌적한 도보 여행 시즌' },
          ]},
          { id: 'act', name: '액티비티', sub: '도심 투어 · 테마파크 · 드라이브', items: [
            { c: 'HKG', t: '홍콩 피크트램 · 트레킹', w: '드래곤스백 · 디즈니랜드 쾌적 시즌' },
            { c: 'TYO', t: '도쿄 근교 · 가마쿠라', w: '맑은 하늘 · 하코네·닛코 당일치기' },
            { c: 'OKA', t: '오키나와 늦여름 바다', w: '한여름보다 덜 덥고 한산한 드라이브' },
            { c: 'BKK', t: '방콕 · 아유타야 투어', w: '우기 끝무렵 · 왕궁·사원·수상시장' },
          ]},
          { id: 'fest', name: '가을 단풍 · 축제', sub: '단풍 · 야경 · 미식 페스티벌', items: [
            { c: 'OSA', t: '오사카 · 교토 단풍', w: '기요미즈데라·아라시야마 가을 단풍' },
            { c: 'TYO', t: '도쿄 은행나무 · 단풍', w: '메이지진구 가이엔 · 가을 야간 개장' },
            { c: 'HKG', t: '홍콩 와인 & 다인 · 야경', w: '하버프론트 미식 시즌 · 소호 밤거리' },
            { c: 'SIN', t: '싱가포르 디파발리 빛거리', w: '리틀인디아 화려한 조명 · 야경' },
          ]},
        ],
      },
    };
    const ovsThData = OVS_THEMES_MAP[actOvsSeason] || OVS_THEMES_MAP.winter;
    const ovsThemesHtml = `
      <div class="sec-head" style="margin-top:4px;">
        <div>
          <h2 class="sec-title">${curOvsSInfo.ico} 해외 ${curOvsSInfo.label} 테마 여행</h2>
          <p class="sec-sub">${esc(ovsThData.sub)} · <strong>${esc(fmtWinMd(qbStart, qbEnd))} · ${S.nights}박 ${S.nights + 1}일 1인 총 경비</strong> (${S.pax}명 기준)</p>
        </div>
      </div>
      <div class="season-bar" role="tablist" aria-label="해외 계절 선택">
        ${OVS_SEASONS_LIST.map((sn) => `
          <button class="season-btn s-${sn.k} ${actOvsSeason === sn.k ? 'active' : ''}" data-ovsseason="${sn.k}" type="button" role="tab" aria-selected="${actOvsSeason === sn.k}">
            <span>${sn.ico} ${sn.label}</span>
            <small>${sn.range}</small>
          </button>
        `).join('')}
      </div>
      <div class="theme-tabs-mobile" role="tablist" aria-label="해외 테마 대주제 선택">
        <button class="theme-tab-btn t-relax ${S.activeOvsTheme === 'relax' ? 'active' : ''}" data-ovstheme="relax" type="button">${esc(ovsThData.tabs.relax)}</button>
        <button class="theme-tab-btn t-act ${S.activeOvsTheme === 'act' ? 'active' : ''}" data-ovstheme="act" type="button">${esc(ovsThData.tabs.act)}</button>
        <button class="theme-tab-btn t-fest ${S.activeOvsTheme === 'fest' ? 'active' : ''}" data-ovstheme="fest" type="button">${esc(ovsThData.tabs.fest)}</button>
      </div>
      <div class="theme-grid s-${esc(actOvsSeason)}">
        ${ovsThData.themes.map((th) => {
          const tid = th.id;
          const dm = tid === 'relax'
            ? { ico: '🌿', kicker: 'THEME 01 · HEALING', wm: 'RELAX' }
            : tid === 'act'
            ? { ico: '🎢', kicker: 'THEME 02 · ACTIVITY', wm: 'ACTIVE' }
            : { ico: '🎇', kicker: 'THEME 03 · FESTIVAL', wm: 'FEST' };
          const isHiddenM = S.activeOvsTheme !== tid;
          return `
            <div class="theme-card ${isHiddenM ? 'm-hidden' : ''}">
              <div class="theme-banner t-${tid}">
                <span class="theme-banner-wm">${dm.wm}</span>
                <div class="theme-banner-left">
                  <div class="theme-kicker">${dm.kicker}</div>
                  <div class="theme-title">${dm.ico} ${esc(th.name)}</div>
                  <div class="theme-sub">${esc(th.sub)}</div>
                </div>
                <span class="theme-count-pill">${th.items.length}곳</span>
              </div>
              <div class="theme-regions">
                ${th.items.map((it, idx) => {
                  const ct = CLIMATE[it.c];
                  if (!ct) return '';
                  const bun = getCityValueBundle(it.c, S.month, S.nights, S.pax);
                  const tf = fmtThemeBudget('ovs', it.c, bun);
                  return `
                    <button class="theme-reg-btn t-${tid}" type="button" data-open-ovs="${it.c}" data-budget-city="ovs:${it.c}" data-budget-role="theme">
                      <span class="theme-reg-num">${idx + 1}</span>
                      <div style="min-width:0;">
                        <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ct.flag} ${esc(it.t)}</div>
                        <div style="font-size:10.8px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.w)}</div>
                        <div class="theme-reg-break ${tf.isRef ? 'is-ref' : ''}" data-b-break>${tf.breakHtml}</div>
                      </div>
                      <div style="text-align:right;flex:none;">
                        <div class="theme-reg-price ${tf.priceCls}" data-b-price>${esc(tf.priceText)}</div>
                        <div class="theme-reg-sub" data-b-sub>${esc(tf.subText)}</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <p class="sec-sub" style="margin-top:8px;font-size:10.5px;">※ <strong>${esc(fmtWinMd(qbStart, qbEnd))}</strong> · ${S.nights}박 ${S.nights + 1}일 · 성인 ${S.pax}명 기준 <strong>1인 예상 총 경비</strong> = 항공(왕복 월 캐시·선택일 우선) + 숙소(선택일 중앙값×${S.nights}박${Math.ceil(S.pax / 2) > 1 ? `×${Math.ceil(S.pax / 2)}실` : ''}÷${S.pax}명, 2인실 기준) + 공항·시내 교통(${S.nights + 1}일) + 식비·보통(추정, ${S.nights + 1}일). 수집일과 다른 날짜는 화면에 보이는 도시만 최대 7곳 표본 실시간 조회(20분 캐시).</p>
    `;
    const ovsThemeFold = foldBanner('ovsTheme', {
      color: '#0ea5e9',
      icon: curOvsSInfo.ico,
      title: `해외 ${curOvsSInfo.label} 테마 여행 큐레이션`,
      sub: `${ovsThData.tabs.relax} · ${ovsThData.tabs.act} · ${ovsThData.tabs.fest} · 1인 ${S.nights}박${S.nights + 1}일 총 경비`,
      pill: '3테마',
      body: ovsThemesHtml,
    });
    const ovsWorld = WORLD_INDEX.filter((w) => !w.dom);
    const wRegs = ['일본', '베트남', '태국', '인도네시아', '필리핀', '말레이시아', '인도차이나', '중국', '대만', '홍콩', '중앙아시아', '남아시아', '중동', '괌·사이판·하와이', '유럽', '미주', '중남미', '호주·뉴질랜드', '아프리카'];
    const curWReg = S.worldRegFilter && wRegs.includes(S.worldRegFilter) ? S.worldRegFilter : '유럽';
    const wList = ovsWorld.filter((w) => w.reg === curWReg);
    const worldBrowseBody = `
      <div class="chip-strip" style="margin:6px 0 9px;">
        ${wRegs.map((rk) => `<button class="chip ${curWReg === rk ? 'brand active' : ''}" type="button" data-wreg-tab="${esc(rk)}" style="font-size:11px;">${esc(rk === '홍콩' ? '마카오' : rk)} (${ovsWorld.filter((w) => w.reg === rk).length})</button>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        ${wList.map((w, i) => `
          <button class="sr-card world" type="button" data-open-world="${esc(w.id)}" style="padding:9px 10px;">
            <div class="sr-card-main">
              <div class="sr-card-title" style="font-size:12.2px;">${esc(w.flag)} ${esc(w.name)}${i === 0 ? '<span class="sr-ai-pill">PICK</span>' : ''}</div>
              <div class="sr-card-sub" style="font-size:10.2px;">${esc(w.ctry)}${w.ap ? ` · ${w.ap}` : ''}</div>
            </div>
          </button>
        `).join('')}
      </div>
      <p class="sec-sub" style="margin-top:8px;font-size:10.5px;">※ 각 도시를 누르면 <strong>숙소·맛집·명소·최적 동선·AI PICK</strong>이 열립니다 (공개 여행 가이드·날씨).</p>
    `;
    const worldFold = foldBanner('worldDir', {
      color: '#06b6d4',
      icon: '🌍',
      title: `전 세계 대표 여행지 · ${ovsWorld.length}곳`,
      sub: '유럽·일본 소도시·동남아·미주·오세아니아·중동·아프리카',
      pill: `${ovsWorld.length}곳`,
      body: worldBrowseBody,
    });
    return no1Section + quickBar + ttTeaser + valueFold + ovsThemeFold + recFold + allFold;
  }

  function getDomValueBundle(key, nights = S.nights, pax = S.pax, d1Override = '') {
    const win = getSelectedTripWindow(nights, pax, d1Override);
    const col = collectCityStayPrices(true, key, win.d1, win.d2, win.pax);
    const pool = (col.isExactDate ? col.exactPool : col.fallbackPool).slice().sort((a, b) => a._pn - b._pn || b._rt - a._rt);
    if (!pool.length) {
      return {
        key, hasStay: false, d1: win.d1, d2: win.d2, winMd: win.winMd,
        nights: win.nights, days: win.nights + 1, pax: win.pax,
        isExactDate: false, needsLiveMedian: col.needsLiveMedian, allSoldOut: col.allSoldOut,
        soldOutCount: col.soldOutCount, checkedCount: col.checkedCount, sampleWinMd: col.fallbackWinMd,
      };
    }
    const prices = pool.map((x) => x._pn);
    const perNight = calcMedianPrice(prices);
    const minPerNight = prices[0];
    const stayCount = prices.length;
    const bestItem = pool.reduce((cur, x) => (Math.abs(x._pn - perNight) < Math.abs(cur._pn - perNight) ? x : cur), pool[0]);
    const best = { ...bestItem.raw, _pn: bestItem._pn, _rt: bestItem._rt, _exact: col.isExactDate };
    const stayLabel = col.isExactDate
      ? `보통 ${fmtMan(perNight)}×${win.nights}박 (${stayCount}곳 · ${win.winMd})`
      : `참고 ${fmtMan(perNight)} (${col.fallbackWinMd || '표본'} 기준)`;
    const rooms = Math.max(1, Math.ceil(win.pax / 2));
    const days = win.nights + 1;
    const totalAll = perNight * win.nights * rooms;
    const perPax = Math.round(totalAll / win.pax);
    const foodPerPaxDay = getFoodPerPaxDay('dom', key, 'normal');
    const foodPerPax = foodPerPaxDay * days;
    let rentalTotal = 0;
    let rentalPerPax = 0;
    if (key === '제주') {
      const small0 = JEJU_RENTAL.classes?.small?.items?.[0];
      if (small0 && Number(small0.price) > 0) {
        rentalTotal = win.nights === 3 ? Number(small0.price) : Math.round((Number(small0.price) / 3) * win.nights / 100) * 100;
        rentalPerPax = Math.round(rentalTotal / win.pax);
      }
    }
    const totalWithFoodPerPax = perPax + foodPerPax;
    const totalWithFoodAll = totalAll + foodPerPax * win.pax;
    const totalAllInPerPax = perPax + foodPerPax + rentalPerPax;
    const totalAllInAll = totalAll + foodPerPax * win.pax + rentalTotal;
    const fests = getDomesticFestivals(key, win.ym || S.month).filter((f) => FEST_2050_SET.has(f.t));
    return {
      key, hasStay: true, best, d1: win.d1, d2: win.d2, winMd: win.winMd,
      perNight, minPerNight, stayCount, stayLabel, rooms, totalAll, perPax, nights: win.nights, days, pax: win.pax,
      isExactDate: col.isExactDate, isLiveFetched: col.isLiveFetched, isMotelFiltered: col.isMotelFiltered,
      sampleWinMd: col.fallbackWinMd, needsLiveMedian: col.needsLiveMedian,
      allSoldOut: col.allSoldOut, soldOutCount: col.soldOutCount, checkedCount: col.checkedCount,
      foodPerPaxDay, foodPerPax, rentalTotal, rentalPerPax,
      totalWithFoodPerPax, totalWithFoodAll, totalAllInPerPax, totalAllInAll,
      festCount: fests.length, isGoodRating: pool.some((x) => x._rt >= 7.5 || x._rt === 0),
    };
  }

  function renderExploreDomestic() {
    const moNum = Number(S.month.split('-')[1]);
    const monthSeason = (moNum >= 3 && moNum <= 5) ? 'spring' : (moNum >= 6 && moNum <= 8) ? 'summer' : (moNum >= 9 && moNum <= 11) ? 'autumn' : 'winter';
    const activeSeason = S.domSeason || monthSeason;
    const isWinter = activeSeason === 'winter';
    const seasonData = isWinter ? null : (DOM_SEASONS[activeSeason] || null);
    const SEASON_LIST = [
      { k: 'winter', ico: '❄️', label: '겨울', range: '12~2월' },
      { k: 'spring', ico: '🌸', label: '봄', range: '3~5월' },
      { k: 'summer', ico: '🌊', label: '여름', range: '6~8월' },
      { k: 'autumn', ico: '🍁', label: '가을', range: '9~11월' },
    ];
    const curSInfo = SEASON_LIST.find((x) => x.k === activeSeason) || SEASON_LIST[0];
    const seasonName = curSInfo.label;

    const { d1: valD1, d2: valD2, winMd: valWinMd } = getSelectedTripWindow();
    const allDomKeysForVal = getAllDomesticKeys();
    const domBundlesAll = allDomKeysForVal.map((k) => getDomValueBundle(k, S.nights, S.pax));
    const domRanked = domBundlesAll
      .filter((b) => b.hasStay && (!S.domValFestOnly || b.festCount > 0))
      .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalAllInPerPax - b.totalAllInPerPax || (b.best._rt || 0) - (a.best._rt || 0));
    const domMissing = domBundlesAll.filter((b) => !b.hasStay);
    const domShown = S.domValShowAll ? domRanked : domRanked.slice(0, 5);
    const domMaxP = domShown.length ? Math.max(...domShown.map((x) => x.perPax), 1) : 1;

    // Pick AI Number 1 Domestic Destination (has 2050 festival + lowest 1-person stay; fallback to lowest stay)
    const domFestRanked = domBundlesAll
      .filter((b) => b.hasStay && b.festCount > 0)
      .sort((a, b) => (b.isExactDate ? 1 : 0) - (a.isExactDate ? 1 : 0) || a.totalAllInPerPax - b.totalAllInPerPax || b.festCount - a.festCount);
    const domNo1 = (S.domValFestOnly && domFestRanked[0]) ? domFestRanked[0] : (domRanked[0] || domFestRanked[0] || null);
    const domNo1Section = domNo1 ? (() => {
      const meta = DOM_META[domNo1.key] || { theme: ['#be123c', '#f59e0b'], badge: '국내' };
      const line = NO1_COPY[domNo1.key] || WIT[domNo1.key] || meta.tag;
      const basis = domNo1.festCount > 0 ? `추천 축제 ${domNo1.festCount}건 × 가성비 1위` : '숙소 보통가 가성비 1위';
      const nf = fmtNo1Budget('dom', domNo1.key, domNo1);
      return `
        <section class="no1-banner dom" data-open-dom="${esc(domNo1.key)}" data-budget-city="dom:${esc(domNo1.key)}" data-budget-role="no1" style="background:linear-gradient(135deg,${meta.theme[0]},${meta.theme[1]});" aria-label="오늘의 추천 국내 여행지">
          <div class="no1-scrim"></div>
          <div class="no1-glow"></div>
          <span class="no1-wm">AI PICK</span>
          <div class="no1-inner">
            <div class="no1-top">
              <span class="no1-crown"><em class="no1-ai-tag">✦ AI PICK</em> 짐부터 싸셔도 됩니다</span>
              <span class="no1-basis">${basis}</span>
            </div>
            <div class="no1-main">
              <div>
                <div class="no1-city">${esc(domNo1.key)} <small>${esc(meta.badge)}</small></div>
                <p class="no1-wit">“${esc(line)}”</p>
              </div>
              <div class="no1-price-box">
                <strong data-b-price class="${nf.priceCls}">${esc(nf.priceText)}</strong>
                <span data-b-sub>${esc(nf.subText)}</span>
              </div>
            </div>
            <div class="no1-foot">
              <div class="no1-tags">
                ${domNo1.festCount > 0 ? `<span class="no1-tag">🎉 추천 축제 ${domNo1.festCount}건</span>` : ''}
                <span class="no1-tag" data-b-break>${esc(nf.breakText)}</span>
              </div>
              <button class="no1-cta" data-no1-plan="dom:${esc(domNo1.key)}" type="button">✨ AI가 다 해주는 일정</button>
            </div>
          </div>
        </section>
      `;
    })() : '';

    const domValueSection = `
      <section class="value-panel dom-theme" aria-label="국내 최고 가성비 여행지 TOP 5">
        <div class="value-head">
          <h2 class="value-title" style="white-space:nowrap;font-size:13.8px;">💵 국내 가성비 TOP 5 · ${S.nights}박${S.nights + 1}일</h2>
          <label class="value-weather-toggle">
            <input type="checkbox" id="chkDomValFest" ${S.domValFestOnly ? 'checked' : ''} style="accent-color:#fb7185;margin:0;width:12px;height:12px;">
            🎉 축제있는곳만
          </label>
        </div>

        <div class="value-inputs">
          <input class="v-inp" id="valDateInp" type="date" aria-label="출발일" value="${esc(S.date || valD1)}">
          <select class="v-inp" id="valNightsSel" aria-label="몇 박 몇 일">
            ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${S.nights === n ? 'selected' : ''}>${n}박 ${n + 1}일</option>`).join('')}
          </select>
          <select class="v-inp" id="valPaxSel" aria-label="인원">
            ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${S.pax === p ? 'selected' : ''}>${p}명</option>`).join('')}
          </select>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:10px;color:var(--muted);margin:2px 0 7px;">
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#10b981;display:inline-block;"></i>숙소 (1위 초록 / 외 분홍)</span>
          <span style="display:inline-flex;align-items:center;gap:3px;"><i style="width:8px;height:8px;border-radius:2px;background:#f59e0b;display:inline-block;"></i>식비(보통·추정)</span>
        </div>

        ${domShown.length ? `
          <div class="value-list">
            ${domShown.map((b, i) => {
              const meta = DOM_META[b.key] || { badge: '국내' };
              const totPp = b.totalAllInPerPax || 1;
              const pS = Math.max(10, Math.round((b.perPax / totPp) * 100));
              const pR = b.rentalPerPax ? Math.max(6, Math.round((b.rentalPerPax / totPp) * 100)) : 0;
              const pFd = Math.max(10, 100 - pS - pR);
              const vf = fmtValBudget('dom', b);
              return `
                <article class="value-card ${i === 0 ? 'rank-1' : ''}" data-open-dom="${esc(b.key)}" data-budget-city="dom:${esc(b.key)}" data-budget-role="val">
                  <div class="vc-top">
                    <div class="vc-city">
                      <span class="vc-rank">${i + 1}</span>
                      <span class="vc-name">${esc(b.key)}</span>
                      <span style="font-size:10.5px;color:var(--muted);white-space:nowrap;">${esc(meta.badge)}${b.festCount ? ` · 🎉${b.festCount}` : ''}</span>
                    </div>
                    <div class="vc-price">
                      <strong data-b-price class="${vf.priceCls}">${esc(vf.priceText)}</strong>
                      <small data-b-sub>${esc(vf.subText)}</small>
                    </div>
                  </div>
                  <div class="cost-bar" title="숙소 ${pS}% / 식비(추정) ${pFd}%${pR ? ` / 렌터카 ${pR}%` : ''}">
                    <span style="width:${pS}%;background:${i === 0 ? '#10b981' : '#f43f5e'};"></span>
                    <span style="width:${pFd}%;background:#f59e0b;"></span>
                    ${pR ? `<span style="width:${pR}%;background:#38bdf8;"></span>` : ''}
                  </div>
                  <div class="vc-foot">
                    <div class="cost-break" data-b-break>${vf.breakHtml}</div>
                    <button class="mini-btn" data-load-dombundle="${esc(b.key)}" type="button">예산+</button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
          ${domRanked.length > 5 ? `
            <button class="value-more-btn" id="btnToggleDomValAll" type="button">
              ${S.domValShowAll ? 'TOP 5만 접기 ▲' : `전체 ${domRanked.length}개 지역 가성비 순위 보기 ▼`}
            </button>
          ` : ''}
        ` : `<div style="font-size:12px;color:#e2e8f0;padding:8px 0;">조건에 맞는 지역이 없습니다. '축제있는곳만'을 해제해 보세요.</div>`}

        <div class="value-foot-note">
          1인 기준 · 숙소(보통가·중앙값×${S.nights}박÷${S.pax}명) + 🍽식비·보통(추정, 5.5만×${S.nights + 1}일) + 🚗제주 렌터카 소형 1/${S.pax} · 왕복 교통(제주 항공) 별도
          ${domMissing.length ? ` · ${domMissing.map((x) => x.key).join('·')} 수집가 미등록 제외` : ` · 전국 ${domRanked.length}개 지역 전원 반영`}
        </div>
      </section>
    `;

    const activeThemes = isWinter ? (D.themes || []) : ((seasonData && seasonData.themes) || []);
    const tabLabels = isWinter
      ? { relax: '🌿 Relax', act: '🎿 액티비티', fest: '🎇 축제' }
      : ((seasonData && seasonData.tabs) || { relax: '🌿 힐링', act: '🚴 액티비티', fest: '🎉 축제' });
    const seasonSubText = isWinter
      ? '온천·제주동백·스키·빛축제 검증 지역별 숙소·맛집·주차 안내'
      : ((seasonData && seasonData.sub) || '계절별 대표 국내 테마 코스');

    const themesSection = `
      <div class="sec-head">
        <div>
          <h2 class="sec-title">${curSInfo.ico} ${seasonName} 테마 여행 큐레이션</h2>
          <p class="sec-sub">${esc(seasonSubText)} · <strong>${esc(valWinMd)} · ${S.nights}박 ${S.nights + 1}일 1인 총 경비</strong> (${S.pax}명 기준)</p>
        </div>
      </div>
      <div class="season-bar" role="tablist" aria-label="계절 선택">
        ${SEASON_LIST.map((sn) => `
          <button class="season-btn s-${sn.k} ${activeSeason === sn.k ? 'active' : ''}" data-domseason="${sn.k}" type="button" role="tab" aria-selected="${activeSeason === sn.k}">
            <span>${sn.ico} ${sn.label}</span>
            <small>${sn.range}</small>
          </button>
        `).join('')}
      </div>
      <div class="theme-tabs-mobile" role="tablist" aria-label="${seasonName} 테마 대주제 선택">
        <button class="theme-tab-btn t-relax ${S.activeDomTheme === 'relax' ? 'active' : ''}" data-domtheme="relax" type="button">${esc(tabLabels.relax)}</button>
        <button class="theme-tab-btn t-act ${S.activeDomTheme === 'act' ? 'active' : ''}" data-domtheme="act" type="button">${esc(tabLabels.act)}</button>
        <button class="theme-tab-btn t-fest ${S.activeDomTheme === 'fest' ? 'active' : ''}" data-domtheme="fest" type="button">${esc(tabLabels.fest)}</button>
      </div>
      <div class="theme-grid s-${esc(activeSeason)}">
        ${activeThemes.map((th) => {
          const tid = th.id || 'relax';
          const defaultMeta = tid === 'relax'
            ? { ico: '🌿', kicker: 'THEME 01 · HEALING', wm: 'RELAX' }
            : tid === 'act'
            ? { ico: '🎿', kicker: 'THEME 02 · ACTIVITY', wm: 'ACTIVE' }
            : { ico: '🎇', kicker: 'THEME 03 · FESTIVAL', wm: 'FEST' };
          const metaT = {
            ico: th.ico || defaultMeta.ico,
            kicker: th.kicker || defaultMeta.kicker,
            wm: th.wm || defaultMeta.wm,
          };
          const isHiddenM = S.activeDomTheme !== tid;
          const regs = th.regions || [];
          return `
          <div class="theme-card ${isHiddenM ? 'm-hidden' : ''}">
            <div class="theme-banner t-${esc(tid)}">
              <span class="theme-banner-wm">${esc(metaT.wm)}</span>
              <div class="theme-banner-left">
                <div class="theme-kicker">${esc(metaT.kicker)}</div>
                <div class="theme-title">${metaT.ico} ${esc(th.name)}</div>
                <div class="theme-sub">${esc(th.sub)}</div>
              </div>
              <span class="theme-count-pill">${regs.length}곳</span>
            </div>
            <div class="theme-regions">
              ${regs.map((reg, rIdx) => {
                const bun = getDomValueBundle(reg.r, S.nights, S.pax);
                const lineTxt = (!isWinter || reg.r === '제주') ? (reg.why || WIT[reg.r] || '') : (WIT[reg.r] || reg.why || '');
                const tf = fmtThemeBudget('dom', reg.r, bun);
                return `
                  <button class="theme-reg-btn t-${esc(tid)}" type="button" data-open-dom="${esc(reg.r)}" data-budget-city="dom:${esc(reg.r)}" data-budget-role="theme">
                    <span class="theme-reg-num">${rIdx + 1}</span>
                    <div style="min-width:0;">
                      <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(reg.title)}</div>
                      <div style="font-size:10.8px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(lineTxt)}</div>
                      <div class="theme-reg-break ${tf.isRef ? 'is-ref' : ''}" data-b-break>${tf.breakHtml}</div>
                    </div>
                    <div style="text-align:right;flex:none;">
                      <div class="theme-reg-price ${tf.priceCls}" data-b-price>${esc(tf.priceText)}</div>
                      <div class="theme-reg-sub" data-b-sub>${esc(tf.subText)}</div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `;
        }).join('')}
      </div>
      <p class="sec-sub" style="margin-top:8px;font-size:10.5px;">※ <strong>${esc(valWinMd)}</strong> · ${S.nights}박 ${S.nights + 1}일 · 성인 ${S.pax}명 기준 <strong>1인 예상 총 경비</strong> = 숙소(선택일 중앙값×${S.nights}박${Math.ceil(S.pax / 2) > 1 ? `×${Math.ceil(S.pax / 2)}실` : ''}÷${S.pax}명 · 호스텔·게스트하우스 제외, 모텔은 일반 숙소 3곳↑ 시 제외) + 식비·보통(추정, ${S.nights + 1}일) + 제주 렌터카 소형 1/${S.pax}. 왕복 교통(제주 항공) 별도. 다른 날짜·3인 이상은 화면에 보이는 지역만 최대 7곳 표본 실시간 조회(20분 캐시).${!isWinter ? ` (${esc((DOM_SEASONS.meta && DOM_SEASONS.meta.note) || '예년 시즌 기준')})` : ''}</p>
    `;

    const allDom = getAllDomesticKeys();
    const top3Dom = DOM_TOP3.filter((k) => allDom.includes(k));
    const otherDom = allDom.filter((k) => !top3Dom.includes(k));

    const renderDomCard = (k, rankIdx = null) => {
      const meta = DOM_META[k] || { tag: '국내 여행지', theme: ['#f43f5e', '#fb7185'], badge: '국내' };
      const stays = getDomesticStays(k);
      const curSt = getDomesticStayCurated(k);
      const extSt = getDomesticThemedExtras(k);
      const bun = getDomValueBundle(k, S.nights, S.pax);
      const foodsCnt = getDomesticFoods(k).length + getDomesticFoodCurated(k).length;
      const fests = getDomesticFestivals(k, S.month);
      const savedFlag = isCitySaved('dom', k);
      const stayTotalCnt = stays.length + (curSt.luxury?.length || 0) + (curSt.unique?.length || 0) + extSt.all.length;
      const sf = fmtSimpleDomBudget(bun);
      return `
        <div class="city-card" data-open-dom="${esc(k)}" data-budget-city="dom:${esc(k)}" data-budget-role="card">
          <div class="city-thumb" style="background:linear-gradient(145deg,${meta.theme[0]},${meta.theme[1]});">
            <span class="code" style="font-size:16px;">${esc(k.slice(0, 2))}</span>
            <span style="font-size:10px;opacity:.9;">${esc(meta.badge)}</span>
          </div>
          <div class="city-info">
            <div class="city-title-line">
              ${rankIdx !== null ? `<span class="badge coral" style="padding:1px 6px;font-size:10.5px;">인기 ${rankIdx + 1}</span>` : ''}
              <b>${esc(k)}</b>
              ${fests.length ? `<span class="badge gold" style="padding:1px 6px;font-size:10.5px;">축제 ${fests.length}</span>` : ''}
            </div>
            <div class="city-sub">“${esc(WIT[k] || meta.tag)}”</div>
            <div class="mini-actions" style="margin-top:6px;">
              <span class="badge" style="font-size:11px;">숙소 ${stayTotalCnt} · 맛집 ${foodsCnt}</span>
              <button class="mini-btn ${savedFlag ? 'active-heart' : ''}" data-save-city="dom:${esc(k)}:${esc(k)}" type="button">${savedFlag ? '♥' : '♡'}</button>
            </div>
          </div>
          <div class="city-right">
            <div class="price-main ${sf.priceCls}" data-b-price>${esc(sf.priceText)}</div>
            <div style="font-size:9.8px;color:var(--muted);white-space:nowrap;" data-b-sub>${esc(sf.subText)}</div>
          </div>
        </div>
      `;
    };

    const renderDomTopCard = (k, idx) => {
      const meta = DOM_META[k] || { tag: '국내 여행지', theme: ['#f43f5e', '#fb7185'], badge: '국내' };
      const stays = getDomesticStays(k);
      const curSt = getDomesticStayCurated(k);
      const extSt = getDomesticThemedExtras(k);
      const bun = getDomValueBundle(k, S.nights, S.pax);
      const foodsCnt = getDomesticFoods(k).length + getDomesticFoodCurated(k).length;
      const fests = getDomesticFestivals(k, S.month);
      const stayTotalCnt = stays.length + (curSt.luxury?.length || 0) + (curSt.unique?.length || 0) + extSt.all.length;
      const sf = fmtSimpleDomBudget(bun);
      return `
        <article class="rec-card" data-open-dom="${esc(k)}" data-budget-city="dom:${esc(k)}" data-budget-role="top">
          <div class="rec-banner" style="background:linear-gradient(135deg,${meta.theme[0]},${meta.theme[1]});">
            <span class="rec-watermark">${esc(k)}</span>
            <div class="rec-banner-top">
              <span class="rank-pill gold">🏆 인기 TOP ${idx + 1}</span>
              <span class="rank-pill">${esc(meta.badge)}${fests.length ? ` · 축제 ${fests.length}` : ''}</span>
            </div>
            <div class="rec-city-row">
              <div>
                <div class="rec-city-name">${esc(k)}</div>
                <div class="rec-city-sub">고오오급 · 가성비 · 이색 숙소</div>
              </div>
              <div class="rec-price">
                <strong data-b-price class="${sf.priceCls === 'coral' ? '' : sf.priceCls}">${esc(sf.priceText)}</strong>
                <span data-b-sub>${esc(sf.subText)}</span>
              </div>
            </div>
          </div>
          <div class="rec-body">
            <p class="rec-tagline">“${esc(WIT[k] || meta.tag)}”</p>
            <div class="meta-row">
              <span class="badge coral">숙소 ${stayTotalCnt}곳</span>
              <span class="badge brand">숨은·추천 맛집 ${foodsCnt}곳</span>
            </div>
          </div>
        </article>
      `;
    };

    const domGrid = `
      <div class="sec-head">
        <div>
          <h2 class="sec-title">🏆 인기 국내 여행지 TOP 3</h2>
          <p class="sec-sub">고오오급 · 가성비 · 이색 숙소와 숨은 맛집까지 한눈에</p>
        </div>
      </div>
      <div class="h-scroll">
        ${top3Dom.map((k, idx) => renderDomTopCard(k, idx)).join('')}
      </div>

      <div style="margin-top:12px;">
        <button class="btn full" id="btnToggleMoreDom" type="button" style="justify-content:space-between;padding:0 16px;">
          <span>📂 기타 국내 여행지 (${otherDom.length}곳) — ${S.domShowMore ? '접기' : '더보기'}</span>
          <span>${S.domShowMore ? '▲' : '▼'}</span>
        </button>
        ${S.domShowMore ? `
          <div class="grid-2" style="margin-top:10px;">
            ${otherDom.map((k) => renderDomCard(k)).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const allFestsRaw = getDomesticFestivals('', S.month);
    const festRank = (f) => {
      // Prioritize flagship 2050 winter festivals (Seoul Lantern, Haeundae, Gwanghwamun, Hwacheon, Pyeongchang, etc.)
      const idx = FEST_2050_LIST.indexOf(f.t);
      return idx >= 0 ? idx : 999;
    };
    const fests2050 = allFestsRaw.filter((f) => FEST_2050_SET.has(f.t)).sort((a, b) => festRank(a) - festRank(b));
    const baseFests = S.festMode === '2050' ? (fests2050.length ? fests2050 : allFestsRaw) : [...allFestsRaw].sort((a, b) => festRank(a) - festRank(b));
    const normRegion = (addr) => {
      const first = (addr || '').split(' ')[0] || '';
      return first.replace(/특별시|광역시|특별자치도|특별자치시|시$|도$/g, '').trim() || first;
    };
    const regions = ['전체', ...Array.from(new Set(baseFests.map((f) => normRegion(f.a)).filter(Boolean)))];
    if (!regions.includes(S.festRegion)) S.festRegion = '전체';
    const filteredFests = S.festRegion === '전체' ? baseFests : baseFests.filter((f) => normRegion(f.a) === S.festRegion);
    const shownFests = S.festShowMore ? filteredFests : filteredFests.slice(0, 3);
    const restFestCnt = Math.max(0, filteredFests.length - 3);
    window.__SHOWN_FESTS = filteredFests;

    const festWit = moNum === 12
      ? '“패딩 챙기세요, 이불 밖이 의외로 화려합니다. 연말 인증샷 맛집만 쏙!”'
      : moNum === 1
      ? '“새해 첫 주말, 침대에 반납할 순 없죠. 지금 안 가면 1년 기다리는 축제!”'
      : moNum === 2
      ? '“겨울 끝나기 전 마지막 불태우기. 춥다고 미루면 내년엔 더 춥습니다!”'
      : '“이불 밖이 의외로 즐겁습니다. 지금 가장 핫한 축제만 골라 담았어요!”';

    const festSection = `
      <div class="fest-banner" role="region" aria-label="축제 추천">
        <span class="fest-banner-wm">FEST</span>
        <div class="fest-banner-top">
          <span class="fest-banner-kicker">✨ FESTIVAL PICK · ${fmtMonthKo(S.month)}</span>
          <span class="fest-banner-pill">${filteredFests.length}건</span>
        </div>
        <h2 class="fest-banner-title">🎉 ${fmtMonthKo(S.month)} ${S.festMode === '2050' ? '축제 추천 TOP 3' : '전국 축제 전체'}</h2>
        <p class="fest-banner-wit">${festWit}</p>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <p class="sec-sub" style="margin:0;font-size:11px;">카드 클릭 → <strong>주변 맛집·숙소·스팟</strong> 바로 열림</p>
        <div class="chip-strip">
          <button class="chip coral ${S.festMode === '2050' ? 'active' : ''}" data-festmode="2050" type="button">🔥 추천 (${fests2050.length})</button>
          <button class="chip ${S.festMode === 'all' ? 'active' : ''}" data-festmode="all" type="button">전체 (${allFestsRaw.length})</button>
        </div>
      </div>
      <div class="chip-strip" style="margin-bottom:10px;">
        ${regions.map((r) => `<button class="chip coral ${S.festRegion === r ? 'active' : ''}" data-festreg="${esc(r)}" type="button">${esc(r)}</button>`).join('')}
      </div>
      <div class="item-list">
        ${shownFests.length ? shownFests.map((f, i) => `
          <div class="place-card" data-open-fest="${i}" style="cursor:pointer;${i < 3 ? 'border-left:3.5px solid var(--coral);' : ''}">
            <div class="place-top">
              <div style="min-width:0;">
                <div class="place-name">
                  ${i < 3 ? `<span class="badge ${i === 0 ? 'gold' : 'coral'}" style="margin-right:5px;">TOP ${i + 1}</span>` : (FEST_2050_SET.has(f.t) ? `<span class="badge coral" style="margin-right:5px;">추천</span>` : '')}${esc(f.t)}
                </div>
                <div class="place-loc">📍 ${esc(f.a || '위치 정보 없음')}</div>
                <div class="meta-row" style="margin-top:4px;">
                  <span class="badge coral">📅 ${esc(f.s)} ~ ${esc(f.e)}</span>
                  ${crowdBadgeHtml('fest', f.t)}
                </div>
              </div>
              <span style="font-size:11.5px;font-weight:800;color:var(--brand);white-space:nowrap;">상세 →</span>
            </div>
            <div class="place-actions">
              <a class="btn sm" href="${linkKakaoMap(f.a || f.t)}" target="_blank" rel="noopener noreferrer">🗺 지도</a>
              <button class="btn sm soft" data-add-plan="${esc(JSON.stringify({ cat: 'act', name: f.t, note: `${f.s}~${f.e} · ${f.a || ''}`, mapUrl: linkKakaoMap(f.a || f.t) }))}" type="button">+ 일정</button>
            </div>
          </div>
        `).join('') : `<div class="notice">${fmtMonthKo(S.month)} 해당 지역 축제 데이터가 없습니다.</div>`}
      </div>
      ${restFestCnt > 0 ? `
        <button class="btn full" id="btnToggleMoreFest" type="button" style="margin-top:10px;justify-content:space-between;padding:0 16px;">
          <span>🎉 나머지 ${S.festMode === '2050' ? '추천' : '전국'} 축제 (${restFestCnt}건) — ${S.festShowMore ? 'TOP 3만 접기' : '더보기'}</span>
          <span>${S.festShowMore ? '▲' : '▼'}</span>
        </button>
      ` : ''}
    `;

    const topDomVal = domRanked[0] || null;
    const dqbStart = S.date || valD1;
    const dqbEnd = addDays(dqbStart, S.nights);
    const domQuickBar = `
      <div class="quick-trip-bar" aria-label="국내 출발일·귀국일·인원 빠른 설정">
        <div class="quick-trip-dates">
          <input class="v-inp" id="valDateInp" type="date" aria-label="출발일" value="${esc(dqbStart)}">
          <span class="quick-trip-tilde">~</span>
          <input class="v-inp" id="valEndInp" type="date" aria-label="귀국일" min="${esc(addDays(dqbStart, 1))}" value="${esc(dqbEnd)}">
        </div>
        <div class="quick-trip-meta">
          <span class="badge coral" style="font-size:10.5px;">🗓️ ${S.nights}박 ${S.nights + 1}일 (${esc(fmtWinMd(dqbStart, dqbEnd))})</span>
          <select class="v-inp" id="valPaxSel" aria-label="인원" style="width:auto;padding:2px 8px;height:26px;font-size:11px;">
            ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${S.pax === p ? 'selected' : ''}>성인 ${p}명</option>`).join('')}
          </select>
        </div>
      </div>
    `;
    const domValFold = foldBanner('domVal', {
      color: '#f43f5e',
      icon: '💵',
      title: `국내 가성비 BEST TOP 5 · ${S.nights}박${S.nights + 1}일`,
      sub: topDomVal
        ? (topDomVal.isExactDate
          ? `1위 ${topDomVal.key} · 1인 ${fmtWon(topDomVal.totalAllInPerPax)} (${topDomVal.winMd})`
          : `참고 1위 ${topDomVal.key} · ${topDomVal.sampleWinMd || '표본'} 기준 (펼쳐서 선택일 확인)`)
        : '숙소·식비 합산 순위',
      pill: `TOP ${Math.min(5, domRanked.length)}`,
      body: domValueSection.replace(/<div class="value-inputs">[\s\S]*?<\/div>\s*/,''),
    });
    const domThemeFold = foldBanner('domTheme', {
      color: '#0ea5e9',
      icon: curSInfo.ico || '❄️',
      title: `${seasonName} 테마 여행 큐레이션`,
      sub: `${tabLabels.relax} · ${tabLabels.act} · ${tabLabels.fest} · 1인 ${S.nights}박${S.nights + 1}일 총 경비`,
      pill: `${activeThemes.length}테마`,
      body: themesSection,
    });
    const domPopFold = foldBanner('domPop', {
      color: '#f59e0b',
      icon: '🏆',
      title: `인기 국내 TOP 3 · 전체 ${allDom.length}개 지역`,
      sub: `${top3Dom.join(' · ')} 외 ${otherDom.length}곳 (숙소·맛집·즐길거리)`,
      pill: `${allDom.length}곳`,
      body: domGrid + `<button class="dep-quick-link" data-open-search-q type="button">🧭 국내 숨은 여행지 ${WORLD_INDEX.filter((w) => w.dom).length}곳 더 검색하기 (울릉도·거제·안동 등) →</button>`,
    });
    const domFestFold = foldBanner('domFest', {
      color: '#ec4899',
      icon: '🎉',
      title: `${fmtMonthKo(S.month)} 축제 추천 TOP 3`,
      sub: filteredFests.length ? `${filteredFests[0].t}${filteredFests.length > 1 ? ` 외 ${filteredFests.length - 1}건` : ''}` : '진행 중인 축제 없음',
      pill: `${filteredFests.length}건`,
      body: festSection,
    });
    const extraDomList = WORLD_INDEX.filter((w) => w.dom);
    const extraDomFold = foldBanner('extraDomDir', {
      color: '#14b8a6',
      icon: '🧭',
      title: `국내 숨은·추가 여행지 ${extraDomList.length}곳`,
      sub: '울릉도·거제·포항·안동·순천·목포·군산·단양 등 (숙소·맛집·동선)',
      pill: `${extraDomList.length}곳`,
      body: `
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px;">
          ${extraDomList.map((w, i) => `
            <button class="sr-card world" type="button" data-open-world="${esc(w.id)}" style="padding:9px 10px;">
              <div class="sr-card-main">
                <div class="sr-card-title" style="font-size:12.2px;">📍 ${esc(w.name)}${i === 0 ? '<span class="sr-ai-pill">PICK</span>' : ''}</div>
                <div class="sr-card-sub" style="font-size:10.2px;">${esc(w.tag)}</div>
              </div>
            </button>
          `).join('')}
        </div>
      `,
    });
    return domNo1Section + domQuickBar + domValFold + domThemeFold + domPopFold + domFestFold;
  }

  /* =========================================================================
     8. TAB 2: DEALS & COMPARE VIEW (Skyscanner Everywhere style)
     ========================================================================= */
  function getTodayKstStr() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      return `${m.year}-${m.month}-${m.day}`;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  function getTtangLiveDd(d1) {
    const today = getTodayKstStr();
    return Math.round((new Date(`${d1}T00:00:00+09:00`) - new Date(`${today}T00:00:00+09:00`)) / 86400000);
  }
  function ttangDeepUrl(d) {
    if (!d || !d.url) return 'https://www.ttang.com/ttangair/search/discount/limit.do';
    const dt = String(d.d1 || '').replace(/-/g, '');
    return d.url.includes('exAirAvailStartDate') || !dt ? d.url : `${d.url}&exAirAvailStartDate=${dt}`;
  }
  function getTtangFiltered({ scope = 'real', stealOnly = true, dep = 'all', reg = 'all', pax = 0, app = '' } = {}) {
    return TTANG_DEALS.map((d) => ({ ...d, _dd: getTtangLiveDd(d.d1) })).filter((d) => {
      if (d._dd < 0) return false; // Exclude already-departed flights
      if (app && d.app !== app) return false;
      if (scope === 'real') {
        // True last-minute clearance: within 21 days, genuinely cheap, and exclude >420k holiday spikes
        if (d._dd > 21) return false;
        if (stealOnly && (!d.st || d.p > 420000)) return false;
      } else {
        if (stealOnly && !d.st) return false;
      }
      if (dep === 'metro' && !d.m) return false;
      if (dep === 'local' && d.m) return false;
      if (reg === 'lim' && d._dd > 7) return false;
      else if (reg !== 'all' && reg !== 'lim' && d.reg !== reg) return false;
      if (pax > 0 && !(d.s >= pax && pax >= (d.mp || 1))) return false;
      return true;
    }).sort((a, b) => a.p - b.p || (b.dir - a.dir) || (a._dd - b._dd));
  }

  function renderTtangDealCard(d, compact = false, slotIdx = -1) {
    const dd = typeof d._dd === 'number' ? d._dd : getTtangLiveDd(d.d1);
    const isLow = d.s <= 3;
    const isLim = dd <= 7;
    const isReal = dd <= 21 && d.st && d.p <= 420000;
    const dTag = dd === 0 ? '오늘 출발' : `D-${dd}`;
    const saveWon = (d.ref && d.p < d.ref) ? (d.ref - d.p) : 0;
    const saveTxt = (saveWon > 0 && d.pct > 0)
      ? `🔥 -${d.pct}% (${esc(d.rt || '정가')} 대비 ${saveWon >= 5000 ? fmtMan(saveWon) : fmtWon(saveWon)}↓)`
      : (d.bm ? '🏆 월 최저가 이하' : (isReal ? '⚡ 임박 확정 특가' : (d.st ? '📦 공동구매 특가' : '')));
    const deepUrl = ttangDeepUrl(d);
    const gubunMatch = String(d.url || '').match(/[?&]gubun=([A-Z]+)/i);
    const gubun = gubunMatch ? gubunMatch[1].toUpperCase() : '';
    const ttAtShort = esc((TTANG_DATA.meta?.at || '').slice(5, 16) || '수집시점');
    const altBook = gubun === 'VM'
      ? { label: '모두투어 목록 ↗', url: 'https://www.modetour.com/flights/discount-flight' }
      : (gubun === 'VH'
        ? { label: '하나투어 목록 ↗', url: 'https://www.hanatour.com/trp/air/CHPC0AIR0233M200' }
        : { label: '네이버 일반가 ↗', url: linkNaverFlights(d.app || d.arr, d.d1, d.d2, Math.max(S.pax || 1, d.mp || 1), d.dep || 'ICN') });
    const naverTtangUrl = linkNaverFlights(d.app || d.arr, d.d1, d.d2, Math.max(S.pax || 1, d.mp || 1), d.dep || 'ICN');
    const addPayload = esc(JSON.stringify({
      cat: 'flight',
      name: `[땡처리] ${d.dep_ko}(${d.dep}) → ${d.city}(${d.arr})`,
      note: `${d.air} · ${d.dir ? '직항' : '경유'} · ${d.d1}~${d.d2}(${d.n}박) · 잔여 ${d.s}석(수집시점) · 왕복 유류·제세 포함`,
      cost: d.p * (S.pax || 1),
      mapUrl: deepUrl,
    }));
    const bonusStayUrl = linkBooking(d.city.replace(/\([^)]*\)/g, ''), d.d1, d.d2, S.pax || 2);
    const bonusFoodUrl = linkGoogleMap(`${d.city.replace(/\([^)]*\)/g, '')} 맛집`);
    return `
      <div class="tt-card ${isReal ? 'steal' : ''}" ${d.app && slotIdx >= 0 ? `data-tt-card="${slotIdx}" style="cursor:pointer;"` : ''}>
        <div class="tt-top">
          <div style="min-width:0;">
            <div class="tt-route">${esc(d.dep_ko)} → ${esc(d.city)} <span style="font-size:11px;font-weight:700;color:var(--muted);">${esc(d.ctry)}</span></div>
            <div class="tt-meta">${esc(d.air)} · ${d.dir ? '직항' : '경유'} · 왕복 · ${fmtDateShort(d.d1)}${wxSlotHtml('ovs', d.app || d.arr, d.d1, 'icon')} → ${fmtDateShort(d.d2)}${wxSlotHtml('ovs', d.app || d.arr, d.d2, 'icon')} (${d.n}박)</div>
          </div>
          <div>
            <div class="tt-price ${isReal ? '' : 'ok'}">${fmtWon(d.p)}</div>
            <div style="font-size:9.3px;color:var(--muted);text-align:right;margin-top:2px;">1인 왕복 · ${ttAtShort}</div>
          </div>
        </div>
        <div class="tt-badges">
          <span class="tt-seat ${isLow ? 'low' : 'mid'}">🪑 잔여 ${d.s}석</span>
          ${isLim ? `<span class="badge bad" style="font-size:10px;">⏰ ${dTag} 마감임박</span>` : `<span class="badge" style="font-size:10px;">${dTag}</span>`}
          <span class="badge ${isReal ? 'good' : ''}" style="font-size:10px;">${isReal ? '땡처리 특가' : '공동구매 특가'}</span>
          ${d.bm ? `<span class="badge good" style="font-size:10px;">월최저 돌파</span>` : ''}
          ${d.mp > 1 ? `<span class="badge warn" style="font-size:10px;">${d.mp}인↑ 필수</span>` : ''}
          ${!d.m ? `<span class="badge" style="font-size:10px;">${esc(d.dep_ko)} 출발</span>` : ''}
        </div>
        <div class="tt-actions">
          ${d.app && slotIdx >= 0
            ? `<button class="btn primary sm" data-tt-pick="${slotIdx}" type="button" style="flex:1;min-width:108px;justify-content:center;padding:0 8px;">✨ 자동일정 짜기</button>`
            : `<a class="btn primary sm" href="${esc(naverTtangUrl)}" target="_blank" rel="noopener noreferrer" style="flex:1;min-width:108px;justify-content:center;padding:0 8px;">네이버 검색 ↗</a>`}
          <a class="btn soft sm" href="${esc(deepUrl)}" target="_blank" rel="noopener noreferrer">예약하기 ↗</a>
          <a class="btn sm" href="${esc(altBook.url)}" target="_blank" rel="noopener noreferrer">${altBook.label}</a>
          ${!d.app ? `<a class="btn sm" href="${esc(bonusStayUrl)}" target="_blank" rel="noopener noreferrer">🏨 숙소</a>` : ''}
          ${!compact && d.app ? `<button class="btn sm" data-add-plan="${addPayload}" type="button">+ 담기</button>` : ''}
        </div>
      </div>
    `;
  }

  function renderTtangAgenciesCard() {
    return `
      <div class="card" style="margin-top:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:13.5px;">🔗 국내 주요 땡처리 · 공동구매 10곳 바로가기</strong>
        </div>
        <div style="font-size:10.8px;color:var(--muted);margin-top:3px;line-height:1.4;">
          모두투어·하나투어·노랑풍선 등 자체 페이지는 실시간 인증/토큰이 필요해 1탭 바로가기로 연결합니다. (땡처리닷컴 공개 피드에 주요 제휴사 특가 좌석도 함께 집계됩니다.)
        </div>
        <div class="tt-agencies">
          ${TTANG_AGENCIES.map((ag) => `
            <a class="tt-ag-btn" href="${esc(ag.url)}" target="_blank" rel="noopener noreferrer">
              <strong>${esc(ag.name)} ↗</strong>
              <span>${esc(ag.sub)}</span>
            </a>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderTtangSection() {
    const meta = TTANG_DATA.meta || {};
    const scope = S.ttangScope || 'real';
    const realSteals = getTtangFiltered({ scope: 'real', stealOnly: true });
    const groupSteals = getTtangFiltered({ scope: 'group', stealOnly: true });
    const filtered = getTtangFiltered({ scope, stealOnly: S.ttangStealOnly, dep: S.ttangDep, reg: S.ttangReg, pax: S.ttangPax });
    const shown = S.ttangShowAll ? filtered : filtered.slice(0, 15);
    window.__TTANG_SHOWN = shown;
    const regs = [
      { k: 'all', l: '전체' },
      { k: 'lim', l: '⏰ D-7' },
      { k: 'JP', l: '🇯🇵 일본' },
      { k: 'SEA', l: '🇻🇳 동남아' },
      { k: 'TW', l: '🇹🇼 대만·홍콩' },
      { k: 'CN', l: '🇨🇳 중국' },
      { k: 'PAC', l: '🏝 괌·사이판' },
    ];
    const activeFilterCnt = (S.ttangDep && S.ttangDep !== 'all' ? 1 : 0) + (S.ttangReg && S.ttangReg !== 'all' ? 1 : 0) + (S.ttangPax > 0 ? 1 : 0) + (!S.ttangStealOnly ? 1 : 0);
    return `
      <div class="tt-hero" style="padding:11px 14px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:15.5px;font-weight:900;">🔥 나는 땡처리가...좋다...</div>
            <div style="font-size:11px;opacity:.92;margin-top:2px;">잔여석 1석↑ 확정 특가 · 1인 왕복 (유류·세금 포함) · 하루 4회 갱신</div>
          </div>
          ${meta.at ? `<span style="flex:none;font-size:10px;font-weight:800;padding:3px 7px;border-radius:999px;background:rgba(255,255,255,.22);white-space:nowrap;">${esc(meta.at.slice(5, 16))}</span>` : ''}
        </div>
      </div>

      ${TTANG_DEALS.length ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
          <div class="chip-strip">
            <button class="chip ${scope === 'real' ? 'active' : ''}" data-ttscope="real" type="button" style="font-size:11px;padding:5px 10px;${scope === 'real' ? 'background:#f43f5e;border-color:#f43f5e;color:#fff;' : ''}">🔥 땡처리 (${realSteals.length})</button>
            <button class="chip brand ${scope === 'group' ? 'active' : ''}" data-ttscope="group" type="button" style="font-size:11px;padding:5px 10px;">📦 공동구매 (${groupSteals.length})</button>
          </div>
          <button class="chip ${S.ttangFilterOpen || activeFilterCnt ? 'brand active' : ''}" id="btnToggleTtangFilter" type="button" style="flex:none;font-size:10.8px;padding:5px 9px;">⚙️ 필터${activeFilterCnt ? ` ${activeFilterCnt}` : ''} ${S.ttangFilterOpen ? '▲' : '▾'}</button>
        </div>
        ${S.ttangFilterOpen ? `
          <div class="tt-filter-drawer">
            <div class="tt-filter-row">
              <span class="tt-filter-lbl">출발지</span>
              <div class="chip-strip">
                <button class="chip ${S.ttangDep === 'all' ? 'active' : ''}" data-ttdep="all" type="button" style="font-size:10.5px;padding:4px 8px;">전체</button>
                <button class="chip ${S.ttangDep === 'metro' ? 'active' : ''}" data-ttdep="metro" type="button" style="font-size:10.5px;padding:4px 8px;">인천·김포</button>
                <button class="chip ${S.ttangDep === 'local' ? 'active' : ''}" data-ttdep="local" type="button" style="font-size:10.5px;padding:4px 8px;">부산·지방</button>
              </div>
            </div>
            <div class="tt-filter-row" style="align-items:flex-start;">
              <span class="tt-filter-lbl" style="padding-top:4px;">지역</span>
              <div style="display:flex;flex-wrap:wrap;gap:5px;flex:1;justify-content:flex-end;">
                ${regs.map((r) => `<button class="chip brand ${S.ttangReg === r.k ? 'active' : ''}" data-ttreg="${r.k}" type="button" style="font-size:10.5px;padding:3px 8px;">${r.l}</button>`).join('')}
              </div>
            </div>
            <div class="tt-filter-row">
              <span class="tt-filter-lbl">좌석·가격</span>
              <div class="chip-strip">
                ${[{ k: 0, l: '전체' }, { k: 2, l: '2인↑' }, { k: 4, l: '4인↑' }].map((px) => `<button class="chip ${S.ttangPax === px.k ? 'active' : ''}" data-ttpax="${px.k}" type="button" style="font-size:10px;padding:3px 7px;">${px.l}</button>`).join('')}
                <button class="chip ${S.ttangStealOnly ? 'active' : ''}" id="btnToggleTtangSteal" type="button" style="font-size:10px;padding:3px 8px;${S.ttangStealOnly ? 'background:#10b981;border-color:#10b981;color:#fff;' : ''}">${S.ttangStealOnly ? '✓ 초특가만' : '전체가'}</button>
              </div>
            </div>
            ${activeFilterCnt ? `<button class="mini-btn" id="btnResetTtangFilter" type="button" style="align-self:flex-end;">필터 초기화</button>` : ''}
          </div>
        ` : ''}
        <div style="font-size:10.8px;color:var(--muted);font-weight:700;margin-bottom:7px;">최저가순 <strong>${filtered.length}건</strong>${activeFilterCnt ? ' (필터 적용됨)' : ''}</div>
        ${shown.length ? `
          <div class="item-list">
            ${shown.map((d, idx) => renderTtangDealCard(d, false, idx)).join('')}
          </div>
          ${filtered.length > shown.length ? `<button class="btn full" id="btnTtangMore" type="button" style="margin-top:10px;">더보기 (${filtered.length - shown.length}건 남음)</button>` : ''}
        ` : `
          <div class="empty-state" style="padding:24px 14px;">
            <div style="font-size:26px;">🪑</div>
            <h4>조건에 맞는 특가 좌석이 없습니다</h4>
            <p style="font-size:12px;">${scope === 'real' ? '‘공동구매’로 전환하거나 ' : ''}필터에서 출발지·지역 조건을 넓혀 보세요.</p>
          </div>
        `}
        <div style="font-size:10.2px;color:var(--muted);margin-top:10px;line-height:1.45;">
          ※ 땡처리닷컴 특가 기준(하루 4회 갱신)이며, 갱신 사이 소진될 수 있습니다. 공용 Wi-Fi에서 연결이 지연되면 모바일 데이터로 접속하거나 옆 여행사 버튼을 이용해 주세요.
        </div>
      ` : `
        <div class="empty-state" style="padding:22px 14px;">
          <div style="font-size:28px;">⚡</div>
          <h4>실시간 땡처리 좌석 수집 대기 중</h4>
          <p style="font-size:12px;">자동 갱신 스케줄(하루 4회)이 완료되면 잔여석 1석↑ 초특가 왕복 항공권이 여기에 자동으로 채워집니다. 지금 바로 아래 주요 여행사 10곳에서 확인하세요.</p>
        </div>
      `}
      ${renderTtangAgenciesCard()}
    `;
  }

  function renderDeals() {
    // Stale monthly fare compare tab removed so travelers only see verified-seat clearance & group deals
    return renderTtangSection();

    const rows = OVS_CODES.map((code) => ({
      code,
      city: CLIMATE[code],
      climate: getCityClimate(code, S.month),
      fare: getCityFareSummary(code, S.month),
    })).sort((a, b) => (a.fare.picked || 9e9) - (b.fare.picked || 9e9));

    const validFares = rows.map((r) => r.fare.picked).filter(Boolean);
    const maxFare = validFares.length ? Math.max(...validFares) : 1;
    const minFare = validFares.length ? Math.min(...validFares) : 0;

    return subBar + `
      <div class="controls-bar">
        <div>
          <h2 class="sec-title" style="margin:0;">✈ 항공 특가 · 도시 비교</h2>
          <p class="sec-sub" style="margin:2px 0 0;">ICN 출발 과거 캐시 참고 (${esc(D.meta?.at || '')} · 귀국일 미반영 · 실시간 아님)</p>
        </div>
        <div class="chip-strip">
          ${MONTHS.map((m) => `<button class="chip brand ${S.month === m ? 'active' : ''}" data-month="${m}" type="button">${fmtMonthKo(m)}</button>`).join('')}
        </div>
      </div>

      <div id="liveExploreSlot" style="margin-bottom:10px;"></div>

      <div class="notice" style="margin-bottom:14px;">
        <strong>💡 활용 팁:</strong> 막대를 누르면 <strong>히트맵 최저가 달력</strong>이 열리고, <strong>+ 비교</strong> 버튼으로 최대 3개 도시를 표로 나란히 비교할 수 있습니다.
      </div>

      <div class="item-list">
        ${rows.map((r, i) => {
          const pct = r.fare.picked ? Math.max(12, Math.round((r.fare.picked / maxFare) * 100)) : 0;
          const isBest = r.fare.picked && r.fare.picked <= minFare * 1.15;
          const cmpFlag = S.compare.includes(r.code);
          return `
            <div class="deal-row" data-open-ovs="${r.code}">
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="font-size:18px;">${r.city.flag}</span>
                <div>
                  <div style="font-size:14px;font-weight:800;line-height:1.2;">${esc(r.city.name)}</div>
                  <div style="font-size:11px;color:var(--muted);">${r.climate.tmax}°C ${r.climate.ideal ? '☀' : ''}</div>
                </div>
              </div>
              <div>
                ${r.fare.picked ? `
                  <div class="deal-bar-track"><div class="deal-bar-fill ${isBest ? 'best' : ''}" style="width:${pct}%"></div></div>
                  <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:3px;">
                    <span>최저일 ${fmtDateShort(r.fare.minDate)}${wxSlotHtml('ovs', r.code, r.fare.minDate, 'icon')}</span>
                    <span>${r.fare.count}일 수집</span>
                  </div>
                ` : `<div style="font-size:12px;color:var(--muted);">운임 미수집 — 상세에서 실시간 검색</div>`}
              </div>
              <div style="text-align:right;">
                <div style="font-size:14.5px;font-weight:900;color:${isBest ? 'var(--good)' : r.fare.picked ? 'var(--brand)' : 'var(--muted)'};">
                  ${r.fare.picked ? fmtWon(r.fare.picked) : '미수집'}
                </div>
                <button class="mini-btn ${cmpFlag ? 'active-cmp' : ''}" data-cmp="${r.code}" type="button" style="margin-top:4px;">${cmpFlag ? '✓ 비교' : '+ 비교'}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${S.compare.length >= 2 ? `
        <div class="sec-head">
          <h2 class="sec-title">⚖ 선택한 도시 바로 비교</h2>
          <button class="sec-link" id="btnInlineClearCmp" type="button">초기화</button>
        </div>
        <div class="card" style="overflow-x:auto;">${renderCompareTableHtml()}</div>
      ` : ''}
    `;
  }

  function renderCompareTableHtml() {
    const codes = S.compare;
    if (!codes.length) return `<div class="notice">비교할 도시를 먼저 담아주세요.</div>`;
    const cols = codes.map((cd) => {
      const city = CLIMATE[cd];
      const cl = getCityClimate(cd, S.month);
      const fs = getCityFareSummary(cd, S.month);
      const jp = D.jp && D.jp[cd] && Array.isArray(D.jp[cd].L) ? D.jp[cd].L : [];
      const jpMin = jp.length ? Math.min(...jp.map((x) => x.price_per_night || 9e9)) : null;
      const { d1, d2 } = defaultDatesForMonth(S.month);
      return { cd, city, cl, fs, jpMin, d1, d2 };
    });
    return `
      <table class="cmp-table">
        <thead>
          <tr>
            <th>항목</th>
            ${cols.map((c) => `<th>${c.city.flag} ${esc(c.city.name)}<br><small style="color:var(--muted);font-weight:500;">${c.city.airport}</small></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>과거 캐시 참고</td>
            ${cols.map((c) => `<td><strong style="color:var(--brand);">${c.fs.picked ? fmtWon(c.fs.picked) : '미수집'}</strong><br><small style="color:var(--muted);">${esc((D.meta?.at || '').slice(5, 10))} 기준</small></td>`).join('')}
          </tr>
          <tr>
            <td>최저 날짜</td>
            ${cols.map((c) => `<td>${c.fs.minDate ? fmtDateShort(c.fs.minDate) : '-'}</td>`).join('')}
          </tr>
          <tr>
            <td>평년 기온</td>
            ${cols.map((c) => `<td>${c.cl.tmax}°C</td>`).join('')}
          </tr>
          <tr>
            <td>월 강수량</td>
            ${cols.map((c) => `<td>${c.cl.rain}mm</td>`).join('')}
          </tr>
          <tr>
            <td>날씨 판정</td>
            ${cols.map((c) => `<td>${c.cl.ideal ? '<span class="badge good">최적</span>' : '<span class="badge">참고</span>'}</td>`).join('')}
          </tr>
          <tr>
            <td>숙소 1박</td>
            ${cols.map((c) => `<td>${c.jpMin && c.jpMin < 9e9 ? fmtWon(c.jpMin) + '<br><small style="color:var(--muted);">라쿠텐</small>' : '<span style="color:var(--muted);">미수집</span>'}</td>`).join('')}
          </tr>
          <tr>
            <td>실시간 조회</td>
            ${cols.map((c) => `<td><a class="btn sm primary" href="${linkNaverFlights(c.cd, c.d1, c.d2)}" target="_blank" rel="noopener noreferrer">네이버 ↗</a></td>`).join('')}
          </tr>
        </tbody>
      </table>
    `;
  }

  /* =========================================================================
     9. TAB 3: PLAN VIEW (Triple Day-by-Day Itinerary)
     ========================================================================= */
  function scoreSavedPlan(sp, peers, foodTier) {
    const bd = computePlanBudget(sp, foodTier);
    const meta = sp.meta || null;
    const days = bd.days;
    const nights = Math.max(days - 1, 0);
    const hasFlight = bd.flight > 0;
    const missingOvsFlight = !!(meta && meta.tp === 'ovs' && !hasFlight);
    const isDom = !!(meta && meta.tp === 'dom');

    // 1. Value / Cost efficiency (40pt) — relative per-person/day across saved plans
    const validPeerPpd = peers.map((p) => p._bd.perPaxDay).filter((v) => v > 0);
    let costPt = 28;
    if (bd.perPaxDay > 0 && validPeerPpd.length >= 2) {
      const lo = Math.min(...validPeerPpd);
      const hi = Math.max(...validPeerPpd);
      costPt = hi > lo ? Math.round(40 - ((bd.perPaxDay - lo) / (hi - lo)) * 24) : 34;
    } else if (bd.perPaxDay > 0) {
      costPt = 32;
    } else {
      costPt = 16;
    }
    // Cap missing-airfare overseas plans so uncollected flights don't unfairly beat complete plans
    if (missingOvsFlight && costPt > 30) costPt = 30;

    // 2. Routing & split-stay efficiency (20pt)
    let routePt = 14;
    if (meta && meta.id) {
      const zcfg = SPLIT_ZONES[meta.id] || null;
      const wideNeeded = !!(zcfg && nights >= zcfg.minNights);
      const allMatched = Array.isArray(meta.stays) ? meta.stays.every((s) => s.zoneMatched !== false) : true;
      if (meta.splitUsed) {
        routePt = wideNeeded ? (allMatched ? 20 : 16) : (allMatched ? 16 : 13);
      } else {
        routePt = wideNeeded ? 13 : 19;
      }
    }

    // 3. Stay & itinerary richness (20pt)
    let qualityPt = 12;
    const stays = (meta && Array.isArray(meta.stays)) ? meta.stays : [];
    const ratings = stays.map((s) => Number(s.rating)).filter((v) => !isNaN(v) && v > 0).map((r) => (r <= 5 ? r * 2 : r));
    const avgRating10 = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length) : 7.4;
    const ratePt = Math.round(Math.min(12, Math.max(5, (avgRating10 / 10) * 12)));
    const richPt = Math.round(Math.min(8, ((sp.items || []).length / Math.max(days * 4, 1)) * 8));
    qualityPt = Math.min(20, ratePt + richPt);

    // 4. Climate & data completeness (20pt)
    let climPt = 11;
    const ym = (sp.date || (meta && meta.date) || S.date || `${S.month}-15`).slice(0, 7);
    if (meta && meta.tp === 'ovs' && CLIMATE[meta.id]) {
      const cl = getCityClimate(meta.id, MONTHS.includes(ym) ? ym : S.month);
      if (cl.ideal) climPt = 14;
      else {
        const tDiff = cl.tmax < 14 ? (14 - cl.tmax) : (cl.tmax > 29 ? (cl.tmax - 29) : 0);
        const rPen = cl.rain > 120 ? 3 : (cl.rain > 70 ? 1 : 0);
        climPt = Math.max(6, Math.round(13 - tDiff * 0.45 - rPen));
      }
    } else if (meta && meta.tp === 'dom') {
      climPt = 11;
    }
    const staysPriced = stays.length ? stays.every((s) => s.perNight > 0) : bd.stay > 0;
    const compPt = (staysPriced ? 3 : 1) + (hasFlight ? 3 : (isDom ? 2 : 0));
    const climatePt = Math.min(20, climPt + compPt);

    const total = costPt + routePt + qualityPt + climatePt;

    // Build concise, factual highlight reason
    const hiParts = [];
    if (validPeerPpd.length >= 2 && bd.perPaxDay === Math.min(...validPeerPpd) && !missingOvsFlight) {
      hiParts.push(`1인·일 ${fmtMan(bd.perPaxDay)}원 최저 가성비`);
    } else if (bd.perPaxDay > 0) {
      hiParts.push(`1인·일 ${fmtMan(bd.perPaxDay)}원`);
    }
    if (meta && meta.splitUsed && routePt >= 19) hiParts.push('숙소 2곳 권역 동선 최적');
    else if (meta && !meta.splitUsed && routePt >= 19) hiParts.push('짐 이동 없는 편한 연박');
    else if (meta && meta.splitUsed && routePt < 18) hiParts.push('숙소 2곳 이동(위치 확인 필요)');
    if (meta && meta.tp === 'ovs' && climPt >= 14) hiParts.push('날씨 쾌적');
    if (missingOvsFlight) hiParts.push('⚠ 항공권 미수집(별도)');
    else if (isDom) hiParts.push(meta.id === '제주' ? '항공권 별도' : '왕복교통 별도');

    return {
      sp, bd, total,
      dims: { cost: costPt, route: routePt, quality: qualityPt, climate: climatePt },
      hasFlight, missingOvsFlight, isDom,
      reason: hiParts.slice(0, 3).join(' · '),
    };
  }

  function renderPlanCompareView(foodTier, foodTiers) {
    const raw = S.savedPlans.map((sp) => ({ ...sp, _bd: computePlanBudget(sp, foodTier) }));
    const scored = raw.map((sp) => scoreSavedPlan(sp, raw, foodTier));
    const sortKey = S.planRankSort || 'score';
    scored.sort((a, b) => {
      if (sortKey === 'perPax') return (a.bd.perPax || 9e9) - (b.bd.perPax || 9e9);
      if (sortKey === 'perPaxDay') return (a.bd.perPaxDay || 9e9) - (b.bd.perPaxDay || 9e9);
      if (sortKey === 'quality') return b.dims.quality - a.dims.quality || b.total - a.total;
      if (sortKey === 'climate') return b.dims.climate - a.dims.climate || b.total - a.total;
      return b.total - a.total || (a.bd.perPaxDay || 9e9) - (b.bd.perPaxDay || 9e9);
    });
    const hasMixedFlight = scored.some((x) => x.hasFlight) && scored.some((x) => !x.hasFlight);
    const sorts = [
      { k: 'score', l: '🏆 종합순' },
      { k: 'perPax', l: '💰 1인 최저' },
      { k: 'perPaxDay', l: '📅 1인·일 최저' },
      { k: 'quality', l: '⭐ 품질순' },
      { k: 'climate', l: '☀ 기후순' },
    ];
    return `
      <div class="card" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;">🏆 저장 일정 추천순위 비교 (${scored.length}개)</strong>
          <span class="badge brand" style="font-size:10px;">1인 기준 · 100점</span>
        </div>
        <div style="font-size:10.8px;color:var(--muted);margin-top:3px;">
          가성비(40) + 동선효율(20) + 숙소·일정품질(20) + 기후·신뢰도(20) 투명 합산
        </div>
        <div class="chip-strip" style="margin-top:8px;">
          ${sorts.map((sr) => `<button class="chip brand ${sortKey === sr.k ? 'active' : ''}" data-plansort="${sr.k}" type="button" style="font-size:10.5px;padding:4px 9px;">${sr.l}</button>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <span style="font-size:10.5px;color:var(--muted);font-weight:700;">비교 식비(동일 적용):</span>
          <div class="chip-strip">
            ${foodTiers.map((ft) => `<button class="chip ${foodTier === ft.k ? 'active' : ''}" data-planfood="${ft.k}" type="button" style="font-size:10px;padding:3px 8px;">${ft.l}</button>`).join('')}
          </div>
        </div>
        ${hasMixedFlight ? `<div style="font-size:10.5px;color:#f59e0b;margin-top:7px;font-weight:700;">※ 항공 포함 일정과 항공 별도(국내·미수집) 일정이 함께 있습니다. 각 카드의 항공 포함 배지를 확인하세요.</div>` : ''}
      </div>

      ${scored.map((it, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
        const m = it.sp.meta || {};
        const nights = Math.max(it.bd.days - 1, 0);
        const stayLbl = m.splitUsed ? '2곳 이동' : (m.stays && m.stays.length ? '1곳 연박' : '직접 구성');
        const isActive = S.activePlanId === it.sp.id;
        return `
          <div class="rank-card ${idx === 0 ? 'top1' : ''}">
            <div class="rank-head">
              <div class="rank-medal">${medal}</div>
              <div style="min-width:0;">
                <div style="font-size:14px;font-weight:900;line-height:1.25;word-break:keep-all;">${esc(it.sp.title)}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">
                  <span class="badge" style="font-size:9.5px;">${it.sp.date ? fmtDateShort(it.sp.date) + wxSlotHtml(m.tp, m.id, it.sp.date, 'icon') + ' · ' : ''}${nights}박${it.bd.days}일 · ${it.bd.pax}명</span>
                  <span class="badge ${it.hasFlight ? 'good' : 'warn'}" style="font-size:9.5px;">${it.hasFlight ? '✈ 항공 포함' : (it.missingOvsFlight ? '⚠ 항공 미수집' : '항공 별도')}</span>
                  ${isActive ? `<span class="badge brand" style="font-size:9.5px;">선택됨</span>` : ''}
                </div>
              </div>
              <div class="rank-score">
                <strong>${it.total}점</strong>
                <small>/ 100</small>
              </div>
            </div>
            <div class="rank-reason">${esc(it.reason)}</div>
            <div class="rank-metrics">
              <div class="rank-metric"><small>1인 예상 총액</small><strong>${it.bd.perPax > 0 ? `${fmtWon(it.bd.perPax)}${hasMixedFlight && !it.hasFlight ? '<small style="font-size:9px;color:#f59e0b;font-weight:800;"> +항공</small>' : ''}` : '-'}</strong></div>
              <div class="rank-metric"><small>1인 하루 평균</small><strong>${it.bd.perPaxDay > 0 ? fmtWon(it.bd.perPaxDay) : '-'}</strong></div>
              <div class="rank-metric"><small>숙소 동선</small><strong>${stayLbl}</strong></div>
            </div>
            <div class="rank-dims">
              <div class="rank-dim-row"><div class="rank-dim-top"><span>가성비${hasMixedFlight && !it.hasFlight ? ' <small style="color:#f59e0b;">(항공제외)</small>' : ''}</span><strong>${it.dims.cost}/40</strong></div><div class="rank-bar"><div class="rank-bar-fill" style="width:${Math.round((it.dims.cost / 40) * 100)}%"></div></div></div>
              <div class="rank-dim-row"><div class="rank-dim-top"><span>동선 효율</span><strong>${it.dims.route}/20</strong></div><div class="rank-bar"><div class="rank-bar-fill" style="width:${Math.round((it.dims.route / 20) * 100)}%;background:var(--good);"></div></div></div>
              <div class="rank-dim-row"><div class="rank-dim-top"><span>숙소·품질</span><strong>${it.dims.quality}/20</strong></div><div class="rank-bar"><div class="rank-bar-fill" style="width:${Math.round((it.dims.quality / 20) * 100)}%;background:#f59e0b;"></div></div></div>
              <div class="rank-dim-row"><div class="rank-dim-top"><span>기후·신뢰도</span><strong>${it.dims.climate}/20</strong></div><div class="rank-bar"><div class="rank-bar-fill" style="width:${Math.round((it.dims.climate / 20) * 100)}%;background:#06b6d4;"></div></div></div>
            </div>
            <div style="display:flex;gap:6px;margin-top:9px;">
              <button class="btn sm primary" data-selplan="${esc(it.sp.id)}" type="button" style="flex:1;justify-content:center;">📋 이 일정 보기</button>
              <button class="btn sm" data-delplanid="${esc(it.sp.id)}" type="button">삭제</button>
            </div>
          </div>
        `;
      }).join('')}
    `;
  }

  function renderPlan() {
    const days = Math.max(S.plan.days || 3, 1);
    const nights = Math.max(days - 1, 0);
    if (S.activePlanDay > days) S.activePlanDay = 1;
    const dayItems = S.plan.items
      .filter((x) => x.day === S.activePlanDay)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    const catLabel = { act: '관광', food: '맛집', stay: '숙소', flight: '이동' };
    const meta = S.plan.meta || null;
    const planStart = (meta && meta.date) || S.plan.date || S.date || '';
    const activeDayDs = planStart ? addDays(planStart, S.activePlanDay - 1) : '';
    const bd = computePlanBudget(S.plan);
    const pax = bd.pax;
    const pp = (v) => (pax > 1 ? Math.round(v / pax) : Math.round(v));
    const moveDay = (meta && meta.splitUsed && meta.stays && meta.stays[1]) ? (meta.stays[0].nights + 1) : 0;
    const foodTiers = [
      { k: 'none', l: '미포함' },
      { k: 'save', l: '절약' },
      { k: 'normal', l: '보통' },
      { k: 'rich', l: '여유' },
    ];
    const vaultBar = S.savedPlans.length ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
        <div class="chip-strip">
          <button class="chip brand ${S.planView !== 'compare' ? 'active' : ''}" data-planview="detail" type="button" style="font-size:11px;padding:5px 10px;">📋 내 여행지 (${S.savedPlans.length})</button>
          <button class="chip ${S.planView === 'compare' ? 'active' : ''}" data-planview="compare" type="button" style="font-size:11px;padding:5px 10px;${S.planView === 'compare' ? 'background:#f59e0b;border-color:#f59e0b;color:#0f172a;' : ''}" ${S.savedPlans.length < 2 ? 'title="일정을 2개 이상 만들면 비교할 수 있어요"' : ''}>🏆 추천순위 비교 (${S.savedPlans.length})</button>
        </div>
        <button class="mini-btn" id="btnNewSavedPlan" type="button">+ 새 일정</button>
      </div>
      ${S.planView !== 'compare' ? `<p class="sec-sub" style="margin:0 0 4px;font-size:11px;">여행지 배너를 누르면 일정표와 예상 예산이 펼쳐집니다.</p>` : ''}
    ` : '';

    if (S.planView === 'compare' && S.savedPlans.length >= 2) {
      return vaultBar + renderPlanCompareView(bd.foodTier, foodTiers);
    }

    const stayRouteHtml = (meta && Array.isArray(meta.stays) && meta.stays.length) ? (() => {
      const mRec = getRecommendedMoveDay(nights, meta.date || S.date || '');
      const curN1 = (meta.splitUsed && meta.stays[0]) ? meta.stays[0].nights : mRec.n1;
      const canToggleStay = nights >= 2;
      const moveDayRow = (canToggleStay && meta.splitUsed) ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;padding-top:4px;border-top:1px dashed var(--line);">
          <span style="font-size:10px;color:var(--muted);font-weight:700;">이동일 선택:</span>
          <div class="chip-strip">
            ${Array.from({ length: nights - 1 }, (_, i) => {
              const candN1 = i + 1;
              const dNum = candN1 + 1;
              const isRec = candN1 === mRec.n1;
              const isSel = candN1 === curN1;
              return `<button class="chip ${isSel ? 'active brand' : ''}" data-planmoveday="${candN1}" type="button" style="font-size:10px;padding:2px 7px;">Day ${dNum}${isRec ? ' ⭐추천' : ''} (${candN1}+${nights - candN1})</button>`;
            }).join('')}
          </div>
        </div>
        <div style="font-size:10px;color:var(--brand-ink);line-height:1.35;">💡 추천 이동일: <strong>Day ${mRec.moveDay}${mRec.dateShort ? ` (${mRec.dateShort})` : ''}</strong> — ${esc(mRec.reason)}</div>
      ` : (canToggleStay && mRec.n1 ? `<div style="font-size:9.8px;color:var(--muted);">💡 이동 시 추천: Day ${mRec.moveDay}${mRec.dateShort ? ` (${mRec.dateShort})` : ''} (${mRec.n1}박+${mRec.n2}박)</div>` : '');
      return `
      <div class="stay-route">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px 8px;flex-wrap:wrap;">
          <span style="font-size:11px;font-weight:800;color:var(--ink);">
            ${meta.splitUsed ? '🧳 권역별 숙소 이동 (2곳)' : '🏨 전 일정 1곳 연박'}
          </span>
          ${canToggleStay ? `
            <div style="display:inline-flex;gap:3px;">
              <button class="chip ${!meta.splitUsed ? 'active brand' : ''}" data-planstaymode="single" type="button" style="font-size:10px;padding:2px 8px;">🏨 연박</button>
              <button class="chip ${meta.splitUsed ? 'active brand' : ''}" data-planstaymode="split" type="button" style="font-size:10px;padding:2px 8px;">🧳 이동</button>
            </div>
          ` : `<span style="font-size:10px;color:var(--muted);">${esc(meta.splitReason || '')}</span>`}
        </div>
        ${meta.splitReason && canToggleStay ? `<div style="font-size:9.8px;color:var(--muted);margin-top:-2px;">${esc(meta.splitReason)}</div>` : ''}
        ${meta.stays.map((st, idx) => `
          <div class="stay-leg">
            <span class="badge ${idx === 0 ? 'brand' : 'good'}" style="font-size:10px;">${st.startDay === st.endDay ? `${st.startDay}박차` : `${st.startDay}~${st.endDay}박`}</span>
            <div style="min-width:0;">
              <div class="stay-leg-nm">${esc(st.name)}</div>
              <div class="stay-leg-sub">${esc(st.zone)} · ${st.perNight > 0 ? `객실 ${fmtWon(st.perNight)}/박` : '요금 미수집'}${st.zoneMatched === false ? ' · <span style="color:#f59e0b;font-weight:700;">지도서 위치 확인</span>' : ''}</div>
            </div>
            <div style="text-align:right;white-space:nowrap;">
              <div style="font-weight:800;">${st.total > 0 ? `${pax > 1 ? '1인 ' : ''}${fmtWon(pp(st.total))}` : '미수집'}</div>
              <div style="display:inline-flex;gap:6px;align-items:center;margin-top:1px;">
                <button type="button" data-swapstay="${idx}" style="border:0;background:transparent;padding:0;font-size:10px;color:var(--ink-2);font-weight:800;cursor:pointer;text-decoration:underline;">🔄변경</button>
                ${st.perNight > 0 ? `<button type="button" data-lock-plan-stay="${idx}" style="border:0;background:transparent;padding:0;font-size:10px;color:#10b981;font-weight:800;cursor:pointer;" title="무료취소 콜옵션으로 가격 추적">📌옵션</button>` : ''}
                ${st.url ? `<a href="${esc(st.url)}" target="_blank" rel="noopener noreferrer" style="font-size:10px;color:var(--brand);font-weight:700;">예약↗</a>` : ''}
              </div>
            </div>
          </div>
        `).join('')}
        ${moveDayRow}
      </div>
    `;
    })() : '';

    const estTags = [];
    if (bd.foodEst > 0) estTags.push('식비');
    if (meta && meta.rentalIsEst && bd.transit > 0) estTags.push('렌터카');
    const rowAmt = (val) => `${fmtWon(pp(val))}${pax > 1 ? ` <span style="font-size:10px;color:var(--muted);font-weight:600;">(총 ${fmtWon(val)})</span>` : ''}`;
    const ttBadge = (meta && meta.ttang) ? `<span class="badge bad" style="font-size:10px;">🔥 땡처리 (수집가)</span>` : '';
    const budgetBoxHtml = (S.plan.items.length || (meta && meta.stays && meta.stays.length)) ? `
      <div class="plan-budget-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:7px;">
          <strong style="font-size:13px;">💰 ${nights}박 ${days}일 예상 예산 · 1인 기준</strong>
          <div style="display:inline-flex;gap:4px;flex-wrap:wrap;">${ttBadge}<span class="badge" style="font-size:10px;">수집가${estTags.length ? ` + ${estTags.join('·')}추정` : '만'}</span></div>
        </div>
        ${stayRouteHtml}
        <div class="pb-grid">
          <div class="pb-stat">
            <small>1인당 총 예상 예산</small>
            <strong>${bd.perPax > 0 ? fmtWon(bd.perPax) : '0원'}</strong>
            ${pax > 1 && bd.grandTotal > 0 ? `<div style="font-size:9.5px;color:var(--brand-ink);opacity:.85;margin-top:1px;">${pax}명 합계 ${fmtWon(bd.grandTotal)}</div>` : ''}
          </div>
          <div class="pb-stat alt">
            <small>1인 하루 평균 (${days}일)</small>
            <strong>${bd.perPaxDay > 0 ? fmtWon(bd.perPaxDay) : '0원'}</strong>
          </div>
        </div>
        <div class="pb-rows">
          ${bd.flight > 0 ? `<div class="pb-row"><span>✈ 항공권 (${meta && meta.tp === 'dom' ? '직접 입력' : '왕복 · 수집'})</span><strong>${rowAmt(bd.flight)}</strong></div>` : (meta && meta.tp === 'ovs' ? `<div class="pb-row"><span>✈ 항공권 (왕복)</span><strong style="color:#f59e0b;">미수집 (별도)</strong></div>` : '')}
          ${bd.stay > 0 ? `<div class="pb-row"><span>🏨 숙소 (${nights}박 · ${pax > 1 ? `${pax}명 분할 · ` : ''}수집)</span><strong>${rowAmt(bd.stay)}</strong></div>` : ''}
          ${bd.transit > 0 ? `<div class="pb-row"><span>${meta && meta.id === '제주' ? (meta.rentalIsEst ? '🚗 렌터카 (소형 72h 일할 <em style="font-style:normal;font-size:10px;color:#f59e0b;font-weight:800;">추정</em>)' : '🚗 렌터카 (소형 72h 표본)') : '🚇 공항·시내 교통 (수집)'}</span><strong>${rowAmt(bd.transit)}</strong></div>` : ''}
          ${bd.other > 0 ? `<div class="pb-row"><span>⭐ 기타 직접 입력</span><strong>${rowAmt(bd.other)}</strong></div>` : ''}
          <div class="pb-row">
            <span>🍽 식비·카페 <em style="font-style:normal;font-size:10px;color:#f59e0b;font-weight:800;">추정</em>${bd.foodPerPaxDay > 0 ? ` (${Math.round(bd.foodPerPaxDay / 10000 * 10) / 10}만×${days}일)` : ''}</span>
            <strong style="color:${bd.foodEst > 0 ? 'var(--ink)' : 'var(--muted)'};">${bd.foodEst > 0 ? rowAmt(bd.foodEst) : '미포함'}</strong>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <span style="font-size:10.5px;color:var(--muted);font-weight:700;">식비 수준 <span style="font-weight:500;">(식당 변경)</span>:</span>
          <div class="chip-strip">
            ${foodTiers.map((ft) => `<button class="chip brand ${bd.foodTier === ft.k ? 'active' : ''}" data-planfood="${ft.k}" type="button" style="font-size:10.5px;padding:4px 9px;">${ft.l}</button>`).join('')}
          </div>
        </div>
        <div style="font-size:10px;color:var(--muted);margin-top:6px;">
          ※ ${pax > 1 ? `1인 기준(${pax}명 N분의 1, 반올림 ±1원 차) · ` : ''}${meta && meta.tp === 'dom' ? (meta.id === '제주' ? '제주 왕복 항공권·유류·입장료·쇼핑 별도' : '왕복 KTX/주유·입장료·쇼핑 별도') : (bd.flight === 0 ? '왕복 항공권 미수집(별도)·쇼핑·입장료·여행자보험 별도' : '쇼핑·입장료·여행자보험 별도')} · 식비는 추정 참고치입니다.
        </div>
        ${renderTrueReceiptHtml({
          tp: (meta && meta.tp) || 'ovs',
          id: (meta && meta.id) || '',
          d1: planStart,
          nights: Math.max(nights, 1),
          days,
          pax,
          flight: bd.flight,
          stay: bd.stay,
          transit: bd.transit,
          foodEst: bd.foodEst,
          other: bd.other,
        }, { collapsible: true, open: !!S.tcoPlanOpen })}
      </div>
    ` : '';

    const detailHtml = `
      <div class="card" style="margin-bottom:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:12px;color:var(--muted);font-weight:700;">MY TRIP PLANNER${S.savedPlans.length ? ` · 저장됨 ${S.savedPlans.length}` : ''}</div>
            <h2 style="margin:2px 0 4px;font-size:18px;font-weight:900;line-height:1.25;word-break:keep-all;display:flex;align-items:center;gap:6px;">
              <span>${esc(S.plan.title || '나의 다음 여행')}</span>
              <button class="mini-btn" id="btnEditPlanMeta" type="button" title="제목·일수 수정" style="flex:none;">✎</button>
            </h2>
            <div class="meta-row">
              <span class="badge brand">${planStart ? `${fmtDateShort(planStart)} ~ ${fmtDateShort(addDays(planStart, days - 1))}` : `${nights}박 ${days}일`}</span>
              <span class="badge">${pax}명 · 총 ${S.plan.items.length}건</span>
              ${(() => { const dn = S.plan.items.filter((x) => x.done).length; return dn > 0 ? `<span class="badge good">✓ 완료 ${dn}/${S.plan.items.length}</span>` : ''; })()}
              ${bd.perPax > 0 ? `<span class="badge good">1인 ${fmtWon(bd.perPax)}</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="btn sm primary" id="btnAutoPlanFromTab" type="button">✨ 자동 생성</button>
            ${S.plan.items.length ? `<button class="btn sm soft" id="btnOpenNowMode" type="button">🧭 현장</button>` : ''}
            <button class="btn sm" id="btnPlanCompMatch" type="button">⚖️ 매칭</button>
            <button class="btn sm" id="btnPlanSosBox" type="button">🛡️ 비상</button>
            <button class="btn sm soft" id="btnDownloadPlan" type="button">📥 다운</button>
            <button class="btn sm" id="btnSharePlanInline" type="button">⤴ 공유</button>
            <button class="btn sm" id="btnQuickAddPlan" type="button">+ 추가</button>
          </div>
        </div>
        ${budgetBoxHtml}
      </div>

      <div style="display:flex;align-items:center;gap:6px;">
        <div class="day-tabs" style="flex:1;min-width:0;">
          ${Array.from({ length: days }, (_, i) => {
            const d = i + 1;
            const cnt = S.plan.items.filter((x) => x.day === d).length;
            const isMove = moveDay === d;
            const dayDs = planStart ? addDays(planStart, i) : '';
            const md = dayDs ? `${Number(dayDs.slice(5, 7))}/${Number(dayDs.slice(8, 10))}` : '';
            const wxChip = (meta && meta.tp && meta.id && dayDs) ? wxSlotHtml(meta.tp, meta.id, dayDs, 'chip') : '';
            return `<button class="chip brand ${S.activePlanDay === d ? 'active' : ''}" data-planday="${d}" type="button">Day ${d}${md ? ` · ${md}` : ''}${wxChip}${isMove ? ' 🧳' : ''} (${cnt}건)</button>`;
          }).join('')}
        </div>
        ${dayItems.length ? `<button class="chip ${S.plan && S.plan.rainBackup && S.plan.rainBackup[S.activePlanDay] ? 'brand active' : ''}" data-rain-b="${S.activePlanDay}" type="button" style="flex:none;font-size:11px;padding:5px 8px;" title="비 오는 날 실내 플랜 B 전환">${S.plan && S.plan.rainBackup && S.plan.rainBackup[S.activePlanDay] ? '☀️ 원복' : '☂️ 비 B'}</button>` : ''}
        ${dayItems.length ? `<button class="chip ${S.planMapOpen ? 'brand active' : ''}" id="btnTogglePlanMap" type="button" style="flex:none;font-size:11px;padding:5px 9px;">🗺️ 지도</button>` : ''}
      </div>
      ${(meta && meta.tp && meta.id && activeDayDs) ? wxSlotHtml(meta.tp, meta.id, activeDayDs, 'bar') : ''}
      ${renderRainBSlotHtml(meta, S.activePlanDay, activeDayDs, dayItems)}
      ${renderRouteHealthHtml(S.activePlanDay, dayItems, meta)}
      ${(S.planMapOpen && dayItems.length) ? `
        <div class="plan-map-wrap">
          <div id="planDayMap" class="plan-map-canvas" style="display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--muted);">🗺️ 동선 지도를 불러오는 중…</div>
          <div class="plan-map-bar" id="planMapStatus"><span>📍 위치 확인 중…</span></div>
        </div>
      ` : ''}

      ${dayItems.length ? `
        <div class="timeline">
          ${dayItems.map((it, idx) => {
            const cleanPlace = (raw) => String(raw || '').replace(/^(?:🧳|🏨|🎉|\[(?:점심|저녁|야경|땡처리)\])\s*/g, '').replace(/\s*(?:체크인|체크아웃|& 짐 보관|& 숙소 이동|· 기념품 쇼핑|\([^)]*\)).*$/g, '').trim();
            const isDomPlan = meta && meta.tp === 'dom';
            const isJeju = isDomPlan && meta.id === '제주';
            const cityHint = meta && meta.tp === 'ovs' && CLIMATE[meta.id] ? ` ${CLIMATE[meta.id].name}` : (isDomPlan ? ` ${meta.id}` : '');
            const prevIt = idx > 0 ? dayItems[idx - 1] : null;
            const prevNm = prevIt ? cleanPlace(prevIt.name) : '';
            const curNm = cleanPlace(it.name);
            const showHop = prevIt && prevNm && curNm && prevNm !== curNm && !String(prevIt.name).includes('출발 →') && !String(it.name).includes('자유 식사');
            const hopMode = isJeju ? 'driving' : 'transit';
            const hopUrl = showHop ? linkDirections(prevNm + cityHint, curNm + cityHint, hopMode, isDomPlan) : '';
            const hopSum = showHop ? getHopSummary(isDomPlan, meta && meta.id, prevNm, curNm) : null;
            const tr = it.transit || null;
            const trUrl = tr ? linkDirections(tr.from || prevNm + cityHint, tr.to || curNm + cityHint, tr.drive ? 'driving' : hopMode, isDomPlan) : '';
            const trCc = (meta && meta.tp === 'ovs' && OVS_INFO[meta.id]) ? OVS_INFO[meta.id].cc : '';
            const trHtml = tr ? `
              <div class="transit-box">
                <div class="transit-box-row"><b>추천 수단</b><span>${esc(tr.mode)}</span></div>
                ${tr.dir ? `<div class="transit-box-row"><b>방면·행선</b><span>${esc(tr.dir)}</span></div>` : ''}
                ${tr.headway ? `<div class="transit-box-row"><b>배차 간격</b><span>${esc(tr.headway)}</span></div>` : ''}
                ${tr.platform ? `<div class="transit-box-row"><b>승강장</b><span>${esc(tr.platform)}</span></div>` : ''}
                ${tr.side ? `<div class="transit-box-row"><b>좌·우/문</b><span>${esc(tr.side)}</span></div>` : ''}
                <div class="transit-box-row"><b>${isDomPlan ? '예상 소요' : '실시간 길찾기'}</b><span style="display:inline-flex;align-items:center;gap:6px;">${isDomPlan ? `권역 이동 <strong>약 20~40분</strong> <small style="color:var(--muted);">(추정)</small>` : `실시간 변동`} ${navIcoHtml(trUrl, isDomPlan, `${tr.from || prevNm}→${tr.to || curNm}`)}</span></div>
                ${trCc && TICKET_GUIDE[trCc] ? `<div style="margin-top:6px;"><button type="button" class="btn sm soft" data-ticket-guide="${esc(trCc)}" style="font-size:10.5px;padding:4px 9px;">🎫 ${esc(TICKET_GUIDE[trCc].flag)} ${esc(TICKET_GUIDE[trCc].country)} 발권 요령 · 실사진 보기</button></div>` : ''}
              </div>
            ` : '';
            const isFreeMeal = String(it.name || '').includes('자유 식사');
            const foodMetaHtml = (it.cat === 'food' && !isFreeMeal && meta && meta.tp) ? (() => {
              const ftNum = it.foodTier || (S.planFoodTier === 'rich' ? 3 : S.planFoodTier === 'save' ? 1 : 2);
              const rng = getMealCostRange(meta.tp, meta.id, ftNum);
              const rawMenu = String(it.menu || '').trim();
              const mTxt = (rawMenu && rawMenu !== '지역 인기 식당' && rawMenu !== '현지 맛집') ? rawMenu : '';
              return `<div class="food-pill-row">${mTxt ? `<span style="color:var(--ink);font-weight:700;">🍽 대표: ${esc(mTxt)}</span>` : ''}<span class="food-cost-tag">인당 ${esc(rng)} (추정)</span></div>`;
            })() : '';
            const canSwapFood = it.cat === 'food' && meta && meta.tp && meta.id;
            const canSwapStay = it.cat === 'stay' && typeof it.stayLeg === 'number' && meta && meta.stays && meta.stays[it.stayLeg] && String(it.name).includes('체크인');
            return `
            ${showHop && !tr && hopSum ? `<div class="transit-hop-wrap"><span class="transit-hop-txt">${hopSum.icon} ${esc(hopSum.label)}</span><span class="transit-hop-right"><span class="transit-hop-eta">${hopSum.eta} <small>추정</small></span>${navIcoHtml(hopUrl, isDomPlan, `${prevNm} → ${curNm}`)}</span></div>` : ''}
            <div class="tl-item ${it.done ? 'is-done' : ''}">
              <span class="tl-dot cat-${esc(it.cat || 'act')}"></span>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div class="tl-body" style="min-width:0;flex:1;">
                  <div class="meta-row" style="margin-bottom:4px;align-items:center;">
                    <button class="plan-done-btn ${it.done ? 'is-done' : ''}" data-done-plan="${esc(it.id)}" type="button" title="${it.done ? '완료 해제' : '완료 표시'}" aria-pressed="${it.done ? 'true' : 'false'}">✓</button>
                    ${it.time ? `<span class="badge brand">${esc(it.time)}</span>` : ''}
                    <span class="badge">${catLabel[it.cat] || '일정'}</span>
                    ${it._rainSwap ? `<span class="badge brand" style="font-size:9.8px;">☔ 실내 대체</span>` : ''}
                    ${it.cost > 0 ? `<span class="badge good">${pax > 1 ? `1인 ${fmtWon(pp(it.cost))} (총 ${fmtWon(it.cost)})` : fmtWon(it.cost)}</span>` : ''}
                  </div>
                  <div class="tl-title" style="font-size:15px;font-weight:800;line-height:1.25;">${esc(it.name)}</div>
                  ${foodMetaHtml}
                  ${it.note ? `<div style="font-size:12px;color:var(--muted);margin-top:3px;line-height:1.4;">${esc(it.note)}</div>` : ''}
                  ${(it.bookRef || safeHttpUrl(it.bookUrl)) ? `
                    <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">
                      ${it.bookRef ? `<span class="plan-memo-pill">🔖 ${esc(it.bookRef)}</span>` : ''}
                      ${safeHttpUrl(it.bookUrl) ? `<a class="plan-memo-pill" href="${esc(safeHttpUrl(it.bookUrl))}" target="_blank" rel="noopener" style="text-decoration:none;">🔗 예약 확인 ↗</a>` : ''}
                    </div>
                  ` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:4px;flex:none;">
                  <div style="display:flex;gap:4px;">
                    ${it.mapUrl && !isDomPlan ? navIcoHtml(it.mapUrl, false, curNm) : ''}
                    ${!(it.cat === 'flight' && String(it.name || '').includes('출발 →')) ? `<button class="btn sm" data-taxi-card="${esc(it.id)}" type="button" title="택시 기사님 보여주기 (현지어 큰글씨)">🚕</button>` : ''}
                    <button class="btn sm" data-edit-plan="${esc(it.id)}" type="button" title="수정 · 예약 메모">📝</button>
                    <button class="btn sm" data-del-plan="${esc(it.id)}" type="button" title="삭제">✕</button>
                  </div>
                  ${canSwapFood ? `<button class="btn sm soft" data-swapfood="${esc(it.id)}" type="button" style="font-size:10.5px;padding:3px 7px;">🔄 식당변경</button>` : ''}
                  ${canSwapStay ? `<button class="btn sm soft" data-swapstay="${it.stayLeg}" type="button" style="font-size:10.5px;padding:3px 7px;">🔄 숙소변경</button>` : ''}
                </div>
              </div>
              ${trHtml}
            </div>
          `;
          }).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <div style="font-size:32px;">🗓️</div>
          <h4>Day ${S.activePlanDay} 일정이 비어 있습니다</h4>
          <p>버튼 한 번으로 항공권·숙소·맛집·갈 곳·교통까지 자동 편성하거나, 직접 항목을 추가해 보세요.</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button class="btn primary" id="btnEmptyAutoPlan" type="button">✨ 여행지 골라 자동 일정 짜기</button>
            <button class="btn" id="btnEmptyAddPlan" type="button">+ 직접 추가</button>
          </div>
        </div>
      `}
    `;

    const renderPlanBanner = (sp, bodyWhenOpen, isCurrentOnly = false) => {
      const m = sp.meta || {};
      const sbd = computePlanBudget(sp);
      const sd = m.date || sp.date || '';
      const dCnt = Math.max(sp.days || (m.nights ? m.nights + 1 : 3), 1);
      const rangeTxt = sd ? `${fmtDateShort(sd)}${dCnt > 1 ? `~${fmtDateShort(addDays(sd, dCnt - 1))}` : ''}` : `${Math.max(dCnt - 1, 0)}박 ${dCnt}일`;
      const wxIco = (m.tp && m.id && sd) ? wxSlotHtml(m.tp, m.id, sd, 'icon') : '';
      const ico = m.ttang ? '🔥' : (m.tp === 'ovs' && CLIMATE[m.id] ? CLIMATE[m.id].flag : (m.tp === 'dom' ? '📍' : '🧳'));
      const col = m.ttang ? '#f43f5e' : (m.tp === 'dom' ? '#10b981' : '#2563eb');
      const pid = isCurrentOnly ? '__current__' : sp.id;
      const isOpen = S.planExpandedId === pid && (isCurrentOnly || S.activePlanId === sp.id);
      const cleanTitle = String(sp.title || '나의 다음 여행').replace(/^(?:🔥\s*|📍\s*|🧳\s*)/, '');
      const pillTxt = sbd.perPax > 0 ? `1인 ${fmtMan(sbd.perPax)}` : `${(sp.items || []).length}건`;
      return `
        <section class="sec-fold ${isOpen ? 'open' : ''}" style="--fold-c:${col};">
          <div class="sec-fold-btn" role="button" tabindex="0" data-toggle-plan="${esc(pid)}" aria-expanded="${isOpen ? 'true' : 'false'}">
            <span class="sec-fold-left">
              <span class="sec-fold-ico">${ico}</span>
              <span class="sec-fold-txt">
                <div class="sec-fold-title">${esc(cleanTitle)}</div>
                <div class="sec-fold-sub">${rangeTxt}${wxIco} · ${sbd.pax}명 · 총 ${(sp.items || []).length}건</div>
              </span>
            </span>
            <span class="sec-fold-right">
              <span class="sec-fold-pill">${esc(pillTxt)}</span>
              ${!isCurrentOnly ? `<button class="pv-chip-del" data-delplanid="${esc(sp.id)}" type="button" title="이 일정 삭제" aria-label="삭제" style="width:20px;height:20px;font-size:11px;">✕</button>` : ''}
              <span class="sec-fold-chev">▼</span>
            </span>
          </div>
          ${isOpen ? `<div class="sec-fold-body" style="padding:10px 8px 12px;">${bodyWhenOpen}</div>` : ''}
        </section>
      `;
    };

    if (S.savedPlans.length) {
      return vaultBar + S.savedPlans.map((sp) => renderPlanBanner(sp, detailHtml, false)).join('');
    }
    if ((S.plan.items || []).length) {
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
          <strong style="font-size:13.5px;">📋 내 여행지 (1)</strong>
          <button class="mini-btn" id="btnNewSavedPlan" type="button">+ 새 일정</button>
        </div>
        <p class="sec-sub" style="margin:0 0 4px;font-size:11px;">배너를 누르면 일정표가 펼쳐집니다.</p>
      ` + renderPlanBanner(S.plan, detailHtml, true);
    }
    return detailHtml;
  }

  /* =========================================================================
     10. TAB 4: TOOLS VIEW (Budget + Dutch-Pay Split + Checklist + Saved/Info)
     ========================================================================= */
  function splitToKrw(amount, curr) {
    const v = Number(amount) || 0;
    if (v <= 0) return 0;
    if (!curr || curr === 'KRW') return Math.round(v);
    return Math.round(v * krwPerUnit(curr, 1));
  }

  function fmtOrigCurr(amount, curr) {
    const v = Number(amount) || 0;
    const s = v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
    return (!curr || curr === 'KRW') ? `${Math.round(v).toLocaleString('ko-KR')}원` : `${curr} ${s}`;
  }

  function computeSplitSettlement(sp) {
    const members = (sp && Array.isArray(sp.members) && sp.members.length) ? sp.members : ['나', '친구1'];
    const items = (sp && Array.isArray(sp.items)) ? sp.items : [];
    const paid = {};
    const owed = {};
    members.forEach((m) => { paid[m] = 0; owed[m] = 0; });

    let totalKrw = 0;
    const enriched = items.map((it) => {
      const krw = splitToKrw(it.amount, it.curr);
      totalKrw += krw;
      const payer = it.payer || members[0];
      if (paid[payer] == null) { paid[payer] = 0; owed[payer] = 0; }
      paid[payer] += krw;
      const parts = (Array.isArray(it.participants) && it.participants.length) ? it.participants : members;
      const base = Math.floor(krw / parts.length);
      const rem = krw - base * parts.length;
      parts.forEach((m, idx) => {
        if (paid[m] == null) { paid[m] = 0; owed[m] = 0; }
        owed[m] += base + (idx < rem ? 1 : 0);
      });
      return { ...it, krw, parts };
    });

    const balances = Object.keys(paid).map((name) => ({
      name,
      paid: paid[name],
      owed: owed[name],
      diff: paid[name] - owed[name],
    }));

    const debtors = balances.filter((x) => x.diff < 0).map((x) => ({ name: x.name, amt: -x.diff })).sort((a, b) => b.amt - a.amt);
    const creditors = balances.filter((x) => x.diff > 0).map((x) => ({ name: x.name, amt: x.diff })).sort((a, b) => b.amt - a.amt);
    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const amt = Math.min(debtors[i].amt, creditors[j].amt);
      if (amt > 0) transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: amt });
      debtors[i].amt -= amt;
      creditors[j].amt -= amt;
      if (debtors[i].amt === 0) i++;
      if (creditors[j].amt === 0) j++;
    }

    return { members, enriched, totalKrw, avgKrw: members.length ? Math.round(totalKrw / members.length) : 0, balances, transfers };
  }

  function buildSplitKakaoText(sp) {
    const res = computeSplitSettlement(sp);
    const title = (S.plan && S.plan.title) ? S.plan.title : '여행';
    const hasFx = res.enriched.some((it) => it.curr && it.curr !== 'KRW');
    const lines = [
      `🧾 [${title}] 더치페이 정산`,
      `• 참여(${res.members.length}명): ${res.members.join(', ')}`,
      `• 총 지출: ${res.totalKrw.toLocaleString('ko-KR')}원 (1인 평균 약 ${res.avgKrw.toLocaleString('ko-KR')}원)`,
    ];
    if (hasFx) {
      lines.push(`• 환율 기준: ${FX.isLive ? '실시간 기준 환율' : '내장 기준 환율'} · 원 단위 반올림`);
    }
    lines.push('');
    lines.push('💸 보낼 금액 (최소 송금)');
    if (res.transfers.length) {
      res.transfers.forEach((t) => {
        lines.push(`• ${t.from} → ${t.to} : ${t.amount.toLocaleString('ko-KR')}원`);
      });
    } else {
      lines.push('• 정산할 차액이 없습니다.');
    }
    if (res.enriched.length) {
      lines.push('');
      lines.push(`📋 지출 내역 (${res.enriched.length}건)`);
      res.enriched.forEach((it, idx) => {
        const fxTag = (it.curr && it.curr !== 'KRW') ? ` (${fmtOrigCurr(it.amount, it.curr)})` : '';
        const pTag = it.parts.length === res.members.length ? '전원' : it.parts.join(',');
        lines.push(`${idx + 1}. ${it.title} — ${it.krw.toLocaleString('ko-KR')}원${fxTag} [${it.payer} 결제 / ${pTag}]`);
      });
    }
    return lines.join('\n');
  }

  function renderSplitTool() {
    const sp = S.split;
    const res = computeSplitSettlement(sp);
    const defCurr = sp.defaultCurr || 'KRW';
    const currOpts = [{ code: 'KRW', flag: '🇰🇷', name: '원' }, ...FX_LIST];
    const hasFx = res.enriched.some((it) => it.curr && it.curr !== 'KRW');

    return `
      <div class="sec-head" style="margin-top:0;">
        <div>
          <h2 class="sec-title">🧾 N분의 1 더치페이 · 실지출 정산</h2>
          <p class="sec-sub">외화 입력 시 실시간 환율 자동 환산 · 기기 내에만 저장됩니다</p>
        </div>
      </div>

      <!-- Members -->
      <div class="card" style="margin-bottom:10px;">
        <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:8px;">👥 참여자 (${res.members.length}명)</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          ${res.members.map((m) => `
            <span class="split-member-chip">
              <span>${esc(m)}</span>
              ${res.members.length > 2 ? `<button type="button" data-del-member="${esc(m)}" aria-label="${esc(m)} 삭제">×</button>` : ''}
            </span>
          `).join('')}
        </div>
        <form id="splitAddMemberForm" style="display:flex;gap:6px;">
          <input class="input" id="splitNewMember" type="text" maxlength="10" placeholder="참여자 이름 추가 (예: 친구2)" style="min-width:0;flex:1;">
          <button class="btn sm soft" type="submit">+ 추가</button>
        </form>
      </div>

      <!-- Add Expense -->
      <div class="card" style="margin-bottom:10px;">
        <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:8px;">➕ 지출 추가</div>
        <form id="splitAddExpForm" style="display:flex;flex-direction:column;gap:9px;">
          <input class="input" id="splitExpTitle" type="text" maxlength="30" placeholder="항목명 (예: 라멘, 택시, 숙소)" required>
          <div style="display:grid;grid-template-columns:minmax(0,1fr) 108px;gap:6px;">
            <input class="input" id="splitExpAmt" type="number" inputmode="decimal" min="0.01" step="any" placeholder="금액 입력" required>
            <select class="select" id="splitExpCurr" aria-label="통화">
              ${currOpts.map((c) => `<option value="${c.code}" ${defCurr === c.code ? 'selected' : ''}>${c.flag} ${c.code}</option>`).join('')}
            </select>
          </div>
          <div id="splitFxPreview" style="font-size:11.5px;color:var(--brand);font-weight:700;display:none;"></div>
          <div style="display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px;">
            <label for="splitExpPayer" style="font-size:12px;font-weight:800;color:var(--muted);white-space:nowrap;">결제자</label>
            <select class="select" id="splitExpPayer">
              ${res.members.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}
            </select>
          </div>
          <div>
            <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:5px;">나눌 사람 (클릭해 제외 가능)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${res.members.map((m) => `
                <button class="chip brand active" type="button" data-split-part="${esc(m)}" aria-pressed="true">${esc(m)}</button>
              `).join('')}
            </div>
          </div>
          <button class="btn primary full" type="submit" style="margin-top:2px;">+ 지출 기록 추가</button>
        </form>
      </div>

      <!-- Settlement Result -->
      <div class="card" style="margin-bottom:10px;">
        <div class="split-summary">
          <div class="split-stat">
            <small>총 지출 (${res.enriched.length}건)</small>
            <strong>${res.totalKrw.toLocaleString('ko-KR')}원</strong>
          </div>
          <div class="split-stat alt">
            <small>1인 평균 (참고)</small>
            <strong>${res.avgKrw.toLocaleString('ko-KR')}원</strong>
          </div>
        </div>
        ${(() => {
          const pbd = (S.plan && S.plan.items && S.plan.items.length) ? computePlanBudget(S.plan) : null;
          const bTot = pbd && pbd.grandTotal > 0 ? pbd.grandTotal : 0;
          if (!bTot) return '';
          const pct = Math.round((res.totalKrw / bTot) * 100);
          const diff = bTot - res.totalKrw;
          return `
            <div class="split-budget-bar">
              <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                <span>예산 대비 실지출 (${pct}%)</span>
                <strong style="color:${diff >= 0 ? 'var(--good)' : 'var(--coral)'};">${diff >= 0 ? `잔여 ${fmtWon(diff)}` : `+${fmtWon(Math.abs(diff))} 초과`}</strong>
              </div>
              <div style="font-size:9.8px;color:var(--muted);margin-top:1px;">${res.totalKrw.toLocaleString('ko-KR')}원 / ${esc(S.plan.title || '내 일정')} 예상 ${fmtWon(bTot)}</div>
              <div class="split-budget-track"><i class="${diff < 0 ? 'over' : ''}" style="width:${Math.min(100, pct)}%;"></i></div>
            </div>
          `;
        })()}

        ${res.enriched.length ? `
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">
            ${res.balances.map((b) => {
              const cls = b.diff > 0 ? 'good' : b.diff < 0 ? 'coral' : '';
              const sign = b.diff > 0 ? '+' : '';
              return `<span class="badge ${cls}" style="font-size:11px;">${esc(b.name)}: ${sign}${b.diff.toLocaleString('ko-KR')}원</span>`;
            }).join('')}
          </div>
          <div style="font-size:12px;font-weight:800;color:var(--ink);margin-bottom:6px;">💸 최소 송금 정산 (${res.transfers.length}건)</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${res.transfers.length ? res.transfers.map((t) => `
              <div class="split-transfer">
                <div style="font-size:13px;font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  ${esc(t.from)} <span style="color:var(--muted);">→</span> ${esc(t.to)}
                </div>
                <strong style="font-size:14.5px;font-weight:900;color:#10b981;white-space:nowrap;">${t.amount.toLocaleString('ko-KR')}원</strong>
              </div>
            `).join('') : `<div style="font-size:12.5px;color:var(--muted);padding:4px 0;">모두 딱 맞아 보낼 금액이 없습니다.</div>`}
          </div>
          <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:12px;">
            <button class="btn primary sm" id="btnCopySplitKakao" type="button">💬 카톡 정산 복사</button>
            <button class="btn sm" id="btnResetSplit" type="button">초기화</button>
          </div>
          <div style="font-size:10.5px;color:var(--muted);margin-top:8px;">
            1원 단위 정산${hasFx ? ` · 외화 환산: ${FX.isLive ? '실시간 기준 환율' : '내장 기준 환율'}` : ''}
          </div>
        ` : `
          <div style="font-size:12.5px;color:var(--muted);text-align:center;padding:8px 0;">
            위에서 지출을 추가하면 최소 송금 횟수로 자동 정산됩니다.
          </div>
        `}
      </div>

      <!-- Expense History -->
      ${res.enriched.length ? `
        <div class="card">
          <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">📋 지출 내역 (최신순)</div>
          ${[...res.enriched].reverse().map((it) => {
            const pTag = it.parts.length === res.members.length ? '전원' : it.parts.join(', ');
            const fxSub = (it.curr && it.curr !== 'KRW') ? `<div style="font-size:10.5px;color:var(--muted);">${esc(fmtOrigCurr(it.amount, it.curr))}</div>` : '';
            return `
              <div class="split-row">
                <div style="min-width:0;">
                  <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.title)}</div>
                  <div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.payer)} 결제 · ${esc(pTag)}</div>
                </div>
                <div style="text-align:right;white-space:nowrap;">
                  <div style="font-size:13.5px;font-weight:900;">${it.krw.toLocaleString('ko-KR')}원</div>
                  ${fxSub}
                </div>
                <button class="mini-btn" type="button" data-del-exp="${esc(it.id)}" aria-label="삭제">✕</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    `;
  }

  function renderTools() {
    // Budget calculation
    const b = S.budget;
    const perPaxFlight = Number(b.flightPerPax) || 0;
    const stayTot = Number(b.stayTotal) || 0;
    const foodTot = (Number(b.foodPerDay) || 0) * (S.nights + 1) * S.pax;
    const transTot = Number(b.transportTotal) || 0;
    const etcTot = Number(b.etcTotal) || 0;
    const grandTotal = perPaxFlight * S.pax + stayTot + foodTot + transTot + etcTot;
    const perPaxTotal = S.pax > 0 ? grandTotal / S.pax : 0;

    // Checklist
    const list = S.checklists[S.checklistMode] || [];
    const doneCnt = list.filter((x) => x.done).length;
    const pct = list.length ? Math.round((doneCnt / list.length) * 100) : 0;

    const allDomCnt = getAllDomesticKeys().length;
    const splitCnt = (S.split && S.split.items) ? S.split.items.length : 0;
    const savedCnt = S.savedCities.length + S.savedPlaces.length;
    const sub = ['budget', 'split', 'check', 'saved'].includes(S.toolsSub) ? S.toolsSub : 'budget';

    const subBar = `
      <div class="tools-tabs" role="tablist" aria-label="여행도구 메뉴">
        <button class="tools-tab-btn ${sub === 'budget' ? 'active' : ''}" data-toolssub="budget" type="button">💰 예산</button>
        <button class="tools-tab-btn ${sub === 'split' ? 'active' : ''}" data-toolssub="split" type="button">🧾 정산${splitCnt ? ` ${splitCnt}` : ''}</button>
        <button class="tools-tab-btn ${sub === 'check' ? 'active' : ''}" data-toolssub="check" type="button">✅ 준비물</button>
        <button class="tools-tab-btn ${sub === 'saved' ? 'active' : ''}" data-toolssub="saved" type="button">♥ 찜·정보</button>
      </div>
    `;

    const budgetHtml = `
      <div class="sec-head" style="margin-top:0;">
        <div>
          <h2 class="sec-title">💰 여행 예산 계산기</h2>
          <p class="sec-sub"><strong>${esc(getSelectedTripWindow().winMd)}</strong> · ${S.nights}박 ${S.nights + 1}일 · ${S.pax}명 기준 선택일 운임·숙소 보통가 자동 연동</p>
        </div>
      </div>
      <div class="card">
        <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px;">
          <div class="field" style="flex:1;min-width:170px;">
            <label>도시 선택 (수집 데이터 자동 연동)</label>
            <select class="select" id="budgetCitySelect">
              <optgroup label="해외 ${OVS_CODES.length}개 도시">
                ${OVS_CODES.map((cd) => `<option value="ovs:${cd}" ${b.cityKey === 'ovs:' + cd || b.cityKey === cd ? 'selected' : ''}>${CLIMATE[cd].flag} ${CLIMATE[cd].name} (${fmtMonthKo(S.month)})</option>`).join('')}
              </optgroup>
              <optgroup label="국내 ${allDomCnt}개 지역">
                ${getAllDomesticKeys().map((dk) => `<option value="dom:${esc(dk)}" ${b.cityKey === 'dom:' + dk ? 'selected' : ''}>📍 ${esc(dk)}</option>`).join('')}
              </optgroup>
            </select>
          </div>
          <button class="btn soft" id="btnLoadCollectedCost" type="button">수집가 불러오기</button>
          ${S.plan.items.length ? `<button class="btn" id="btnImportPlanBudget" type="button">📋 내 일정에서 가져오기</button>` : ''}
        </div>

        <div class="form-grid">
          <div class="field">
            <label>항공/교통 1인 왕복 (원) ${b.flightSource ? `<span class="badge good" style="margin-left:4px;font-size:10px;">${esc(b.flightSource)}</span>` : ''}</label>
            <input class="input budget-inp" data-bfield="flightPerPax" type="number" min="0" step="10000" value="${perPaxFlight}">
          </div>
          <div class="field">
            <label>숙소 전체 ${S.nights}박 총액 (원) ${b.staySource ? `<span class="badge good" style="margin-left:4px;font-size:10px;">${esc(b.staySource)}</span>` : ''}</label>
            <input class="input budget-inp" data-bfield="stayTotal" type="number" min="0" step="10000" value="${stayTot}">
          </div>
          <div class="field">
            <label>식비 1인/1일 (×${S.nights + 1}일 · 직접 입력)</label>
            <input class="input budget-inp" data-bfield="foodPerDay" type="number" min="0" step="5000" value="${Number(b.foodPerDay) || 0}">
          </div>
          <div class="field">
            <label>현지 교통·입장료 전체 (직접 입력)</label>
            <input class="input budget-inp" data-bfield="transportTotal" type="number" min="0" step="5000" value="${transTot}">
          </div>
        </div>
        <div class="field" style="margin-top:10px;">
          <label>쇼핑·예비비 전체 (직접 입력)</label>
          <input class="input budget-inp" data-bfield="etcTotal" type="number" min="0" step="10000" value="${etcTot}">
        </div>

        <div style="margin-top:14px;padding:14px;border-radius:14px;background:var(--brand-soft);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <div style="font-size:12px;color:var(--brand-ink);font-weight:700;">1인 예상 경비 (${S.nights}박 기준)</div>
            <div style="font-size:22px;font-weight:900;color:var(--brand);">${perPaxTotal > 0 ? fmtWon(perPaxTotal) : '0원'}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;color:var(--muted);font-weight:700;">${S.pax}명 총합계</div>
            <div style="font-size:18px;font-weight:800;color:var(--ink);">${grandTotal > 0 ? fmtWon(grandTotal) : '0원'}</div>
          </div>
        </div>
        ${(() => {
          const rawCk = String(b.cityKey || 'ovs:TYO');
          const bTp = rawCk.startsWith('dom:') ? 'dom' : 'ovs';
          const bId = rawCk.includes(':') ? rawCk.split(':')[1] : rawCk;
          return renderTrueReceiptHtml({
            tp: bTp,
            id: bId,
            d1: S.date || defaultDatesForMonth(S.month).d1,
            nights: S.nights,
            days: S.nights + 1,
            pax: S.pax,
            flight: perPaxFlight * S.pax,
            stay: stayTot,
            transit: transTot,
            foodEst: foodTot,
            other: etcTot,
          }, { collapsible: false, open: true });
        })()}
      </div>
    `;

    const checkHtml = `
      <div class="sec-head" style="margin-top:0;">
        <div>
          <h2 class="sec-title">✅ 준비물 체크리스트</h2>
          <p class="sec-sub">${doneCnt}/${list.length} 완료 (${pct}%)${doneCnt > 0 ? ` <button class="mini-btn" id="btnResetChecklist" type="button" style="margin-left:6px;">체크 해제</button>` : ''}</p>
        </div>
        <div class="chip-strip">
          <button class="chip brand ${S.checklistMode === 'ovs' ? 'active' : ''}" data-chkmode="ovs" type="button">해외</button>
          <button class="chip coral ${S.checklistMode === 'dom' ? 'active' : ''}" data-chkmode="dom" type="button">국내</button>
        </div>
      </div>
      <div class="card">
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div>
          ${list.map((item) => `
            <div class="check-row ${item.done ? 'done' : ''}">
              <input type="checkbox" id="chk_${esc(item.id)}" data-toggle-chk="${esc(item.id)}" ${item.done ? 'checked' : ''}>
              <label for="chk_${esc(item.id)}" style="flex:1;cursor:pointer;font-size:14px;">${esc(item.text)}</label>
              <button class="mini-btn" data-del-chk="${esc(item.id)}" type="button">삭제</button>
            </div>
          `).join('')}
        </div>
        <form id="addCheckForm" style="display:flex;gap:8px;margin-top:12px;">
          <input class="input" id="newCheckText" type="text" placeholder="준비물 추가 (예: 선글라스, 수영복)" required>
          <button class="btn primary" type="submit">추가</button>
        </form>
      </div>
    `;

    const savedHtml = `
      <div class="sec-head" style="margin-top:0;">
        <div>
          <h2 class="sec-title">♥ 찜한 여행지 · 장소 (${savedCnt})</h2>
        </div>
      </div>
      <div class="card">
        ${savedCnt ? `
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${S.savedCities.map((c) => `
              <button class="btn sm soft" type="button" data-open-saved="${c.type}:${esc(c.id)}">♥ ${esc(c.name)}</button>
            `).join('')}
            ${S.savedPlaces.map((p) => `
              <a class="btn sm" href="${esc(p.url || '#')}" target="_blank" rel="noopener noreferrer">★ ${esc(p.name)} (${esc(p.city)})</a>
            `).join('')}
          </div>
        ` : `<div style="font-size:13px;color:var(--muted);">아직 찜한 여행지나 숙소·맛집이 없습니다.</div>`}
      </div>

      <div class="sec-head">
        <h2 class="sec-title">ℹ️ 앱 정보 · 데이터 안내</h2>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px;font-size:12px;line-height:1.5;color:var(--ink-2);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div><strong>여행 길잡이</strong> <span id="appVerTap" style="color:var(--muted);font-weight:700;cursor:pointer;user-select:none;" title="버전">v7.5</span></div>
          <button class="mini-btn" id="btnForceReload" type="button">🔄 최신 버전 새로고침</button>
        </div>
        <div style="font-size:11.3px;color:var(--muted);">
          숙소·땡처리·환율·날씨는 정기적으로 자동 갱신되며, <strong>식비·일부 교통비는 1인 평균 참고치(추정)</strong>입니다. 실제 예약 시점의 요금과 잔여석이 최종 기준이며, 모든 일정·메모·정산 내역은 내 기기에만 저장됩니다.
        </div>
      </div>

      ${S.devDebugOpen ? (() => {
        const sm = SERP_SNAP.meta || {};
        return `
          <div class="sec-head" style="margin-top:12px;">
            <h2 class="sec-title" style="font-size:13px;">🛠️ 진단 · 데이터 수집 현황</h2>
          </div>
          <div class="card" id="liveProxyCard" style="margin-bottom:10px;border-color:color-mix(in srgb, #10b981 36%, var(--line));font-size:11px;line-height:1.5;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <strong>시스템 정기 자동 갱신 (수동 차감 없음)</strong>
              <span class="badge good" id="liveProxyModeBadge" style="font-size:9.8px;">🛡️ 자동 전용</span>
            </div>
            <div id="liveProxyQuota" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--surface-pill);border:1px solid var(--line);">
              ${renderLiveQuotaHtml(getLivePace())}
            </div>
            <div style="margin-top:8px;color:var(--muted);">
              • 배치: ${esc(sm.schedule || '매일 07:13 KST 자동 (일 최대 7회)')}<br>
              • 6개월 항공: ${esc((sm.months || []).join(', ') || '-')} (${Number(sm.window_count) || 0}구간 · ${Number(sm.fare_count) || 0}건)<br>
              • 과거 시드: ${esc(D.meta?.at || '-')} / 땡처리: ${esc(TTANG_DATA.meta?.at || '-')}<br>
              • 여기어때: ${Number(YEOGI_LIVE.meta?.verified_count || 0)}곳 (${esc(YEOGI_LIVE.meta?.collected_at || '-')})<br>
              • 해외 숙소: ${esc(OVS_HOTELS_META.collected_at || '-')} (사전 표본 ${Object.keys(OVS_HOTELS_SAMPLES || {}).length}구간) / 국내 숙소: ${esc(DOM_LIVE.meta?.collected_at || '-')}
            </div>
          </div>
        `;
      })() : ''}
    `;

    return subBar + (sub === 'split' ? renderSplitTool() : sub === 'check' ? checkHtml : sub === 'saved' ? savedHtml : budgetHtml);
  }

  /* =========================================================================
     11. SLIDE-IN DETAIL VIEW (Overseas & Domestic)
     ========================================================================= */
  let _detailSeq = 0;
  let _pendingBacks = 0;
  function openDetail(type, id, subtab, opts = {}) {
    _homeBudgetGen++; // Pause background home-screen median hydration while detail overlay is open
    S.ovsFoodCat = '전체';
    S.ovsSpotCat = '전체';
    S.ovsStayTier = 'all';
    S.ovsStayTheme = 'all';
    S.domStayTier = 'all';
    S.domStayTheme = 'all';
    S.domFoodTier = 'all';
    S.worldStayTier = 'all';
    S.detailFoodQ = '';
    S.detailFoodCuisine = 'all';
    S.detailFoodPrice = 'all';
    S.detailFoodArea = 'all';
    S.detailFoodSort = 'rec';
    if (type === 'ovs' && S.date && MONTHS.includes(S.date.slice(0, 7))) {
      S.month = S.date.slice(0, 7);
    }
    const seq = ++_detailSeq;
    S.detail = {
      seq,
      type,
      id,
      subtab: subtab || (type === 'ovs' ? 'flight' : (type === 'world' ? 'overview' : 'stay')),
      worldObj: opts.worldObj || null,
      fromWiz: !!opts.fromWiz,
      focusArea: opts.focusArea || '',
      focusRe: opts.focusRe || '',
      hiFood: opts.hiFood || '',
    };
    try { history.pushState({ detail: { type, id, subtab: S.detail.subtab, seq } }, ''); } catch (_) {}
    renderDetail();
    const bodyEl = $('.detail-body') || $('#detailBody');
    if (bodyEl) bodyEl.scrollTop = 0;
    $('#detailOverlay').classList.add('open');
    $('#detailOverlay').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeDetail(fromPop = false) {
    if (!S.detail) return;
    const closedSeq = S.detail.seq;
    const closedType = S.detail.type;
    const closedId = S.detail.id;
    const backToWiz = !!S.detail.fromWiz;
    S.detail = null;
    $('#detailOverlay').classList.remove('open');
    $('#detailOverlay').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (S.tab === 'explore' && (closedType === 'dom' || closedType === 'ovs')) {
      const mv = $('#mainView');
      patchBudgetCityDom(mv, closedType, closedId, false);
      patchBudgetFoldSubs(mv);
      hydrateHomeBudgets(mv);
    }
    if (!fromPop && history.state && history.state.detail && history.state.detail.seq === closedSeq) {
      _pendingBacks++;
      try { history.back(); } catch (_) { _pendingBacks = Math.max(0, _pendingBacks - 1); }
    }
    if (backToWiz) openOnboard('result');
  }

  function renderDetail() {
    if (!S.detail) return;
    const { type, id, subtab } = S.detail;
    if (type === 'world') {
      renderWorldDetail(id, subtab);
      return;
    }
    const heroEl = $('#detailHero');
    const tabsEl = $('#detailSubtabs');
    const bodyEl = $('#detailBody');

    if (type === 'ovs') {
      const c = CLIMATE[id];
      const cl = getCityClimate(id, S.month);
      const fs = getCityFareSummary(id, S.month);
      const savedFlag = isCitySaved('ovs', id);
      const cmpFlag = S.compare.includes(id);

      const photo = getOvsHeroPhoto(id);
      heroEl.style.background = photo
        ? `linear-gradient(180deg,rgba(15,23,42,.38) 0%,rgba(15,23,42,.82) 100%), url("${photo}") center/cover no-repeat`
        : `linear-gradient(145deg,${c.theme[0]},${c.theme[1]})`;
      heroEl.innerHTML = `
        <div class="detail-hero-inner">
          <div class="detail-nav">
            <button class="detail-back" id="btnCloseDetail" type="button">← 뒤로</button>
            <div style="display:flex;gap:6px;">
              <button class="detail-back" id="btnDetailSave" type="button">${savedFlag ? '♥ 찜됨' : '♡ 찜'}</button>
            </div>
          </div>
          <div class="detail-hero-title">
            <div>
              <h1>${c.flag} ${esc(c.name)} <span style="font-size:13.5px;font-weight:600;opacity:.85;">${esc(c.country)} · ${c.airport}</span></h1>
              <p>“${esc(WIT[id] || c.tagline)}”</p>
            </div>
            <div style="text-align:right;flex:none;">
              <div style="font-size:11px;opacity:.85;">${fmtMonthKo(S.month)} 평년</div>
              <div style="font-size:17px;font-weight:900;">${cl.tmax}° · ${Math.round(cl.rain)}mm</div>
            </div>
          </div>
          ${(() => {
            const bun = getCityValueBundle(id, S.month, S.nights, S.pax);
            const noFlt = bun.stayPerPax + bun.transitPerPax + bun.foodPerPax;
            const pp = bun.hasFlight ? bun.totalWithFoodPerPax : (noFlt > 0 ? noFlt : 0);
            const dtLbl = bun.isExactDate ? bun.winMd : `${fmtMonthKo(S.month)} · 숙소참고`;
            const sub = `${pp > 0 ? `1인 약 ${fmtWon(pp)}` : '실시간 계산'}${!bun.hasFlight ? ' (항공별도)' : ''} · ${dtLbl}`;
            return `<button class="ai-plan-cta" id="btnDetailAutoPlan" type="button">
              <span class="ai-plan-cta-main">
                <span class="ai-plan-cta-title">✨ ${esc(c.name)} ${S.nights}박 ${S.nights + 1}일</span>
                <span class="ai-plan-cta-sub">${sub}</span>
              </span>
              <span class="ai-plan-cta-pill">AI가 다 해주는 코스 →</span>
            </button>`;
          })()}
        </div>
      `;

      const ovsFoodCnt = ((D.ovs_food && D.ovs_food[id]) || []).length;
      const ovsHotelCnt = ((OVS_HOTELS && OVS_HOTELS[id]) || []).length;
      const ovsSpotCnt = (OVS_SPOTS_DATA[id] || []).length;
      const tabs = [
        { k: 'summary', l: '📋 한눈에' },
        { k: 'flight', l: '✈ 항공권' },
        { k: 'act', l: `⭐ 즐길거리 (${ovsSpotCnt})` },
        { k: 'stay', l: `🏨 숙소 (${ovsHotelCnt})` },
        { k: 'guide', l: `🍜 맛집 (${ovsFoodCnt})` },
        { k: 'climate', l: '☀ 날씨' },
      ];
      tabsEl.innerHTML = tabs.map((t) => `<button class="subtab ${subtab === t.k ? 'active' : ''}" data-subtab="${t.k}" type="button">${t.l}</button>`).join('');

      if (subtab === 'summary') bodyEl.innerHTML = renderOvsSummaryTab(id, c, fs, S.detail.focusArea, S.detail.focusRe);
      else if (subtab === 'flight') bodyEl.innerHTML = renderOvsFlightTab(id, c, fs);
      else if (subtab === 'act') bodyEl.innerHTML = renderOvsActTab(id, c);
      else if (subtab === 'climate') {
        bodyEl.innerHTML = renderOvsClimateTab(id, c);
        const oi = OVS_INFO[id] || {};
        loadLiveWeather(`ovs:${id}`, c.lat, c.lng, { tz: oi.tz, marine: oi.marine || null, isOvs: true });
      }
      else if (subtab === 'stay') bodyEl.innerHTML = renderOvsStayTab(id, c);
      else bodyEl.innerHTML = renderOvsGuideTab(id, c);

      bindDetailEvents('ovs', id, c.name);
      hydrateWeatherSlots(bodyEl);
      if (subtab === 'flight') {
        const lf = $('#liveFlightSlot');
        if (lf) {
          const arr = (AIRPORT_MAP[id] || c.airport || id).toUpperCase();
          const lfCtx = {
            code: id,
            arr,
            cityName: c.name,
            lat: c.lat,
            lng: c.lng,
            d1: lf.dataset.d1,
            d2: lf.dataset.d2,
            pax: Number(lf.dataset.pax) || S.pax,
            hideStrip: true,
            heroEl: $('#liveFlightHeroPrice'),
            addBtnEl: $('#btnAddOvsFlightPlan'),
            fallbackUrl: linkGoogleFlights(id, lf.dataset.d1, lf.dataset.d2),
          };
          hydrateLiveFlightsSlot(lf, lfCtx);
        }
      } else if (subtab === 'stay') {
        const { d1: sd1, d2: sd2 } = defaultDatesForMonth(S.month);
        const lh = $('#liveHotelSlot');
        if (lh) {
          hydrateLiveHotelsSlot(lh, {
            tp: 'ovs',
            id,
            isDom: false,
            cityName: c.name,
            q: `${c.name} ${c.country || ''} 호텔`.trim(),
            d1: lh.dataset.d1,
            d2: lh.dataset.d2,
            pax: Number(lh.dataset.pax) || S.pax,
            filterTier: S.ovsStayTier || 'all',
            filterTheme: 'all',
            matchRoot: bodyEl,
          });
        }
        hydrateStayVerifications(bodyEl, { d1: sd1, d2: sd2, pax: S.pax, isDom: false, cityName: c.name, siblings: buildCityStaySiblings(false, id) });
      } else if (subtab === 'summary') {
        const { d1: sd1 } = defaultDatesForMonth(S.month);
        const sumStart = S.date || fs.pickedDate || sd1;
        const sumEnd = addDays(sumStart, S.nights);
        hydrateStayVerifications(bodyEl, { d1: sumStart, d2: sumEnd, pax: S.pax, isDom: false, cityName: c.name, siblings: buildCityStaySiblings(false, id) });
      } else if (subtab === 'act') {
        const ll = (typeof c.lat === 'number' && typeof c.lng === 'number') ? `@${c.lat},${c.lng},13z` : '';
        hydrateLivePlacesSlot($('#liveOvsPlacesSpotSlot'), { q: `${c.name} 관광 명소`, ll, kind: 'spot', cityName: c.name, snapKey: `spot:${id}` });
        hydrateLiveEventsSlot($('#liveOvsEventsSlot'), { q: `${c.name} ${c.country || ''} 축제 공연 행사`, cityName: c.name, snapKey: `ev:${id}` });
      } else if (subtab === 'guide') {
        bindFoodFilterEvents(bodyEl, 'ovs');
        const ll = (typeof c.lat === 'number' && typeof c.lng === 'number') ? `@${c.lat},${c.lng},13z` : '';
        hydrateLivePlacesSlot($('#liveOvsPlacesFoodSlot'), { q: `${c.name} 맛집`, ll, kind: 'food', cityName: c.name, snapKey: `food:${id}` });
      }
    } else {
      const meta = DOM_META[id] || { tag: '국내 여행지', theme: ['#f43f5e', '#fb7185'], badge: '국내' };
      const thInfo = getDomesticThemeInfo(id);
      const stays = getDomesticStays(id);
      const foods = getDomesticFoods(id);
      const fests = getDomesticFestivals(id, S.month);
      const savedFlag = isCitySaved('dom', id);

      heroEl.style.background = `linear-gradient(145deg,${meta.theme[0]},${meta.theme[1]})`;
      heroEl.innerHTML = `
        <div class="detail-hero-inner">
          <div class="detail-nav">
            <button class="detail-back" id="btnCloseDetail" type="button">← 뒤로</button>
            <button class="detail-back" id="btnDetailSave" type="button">${savedFlag ? '♥ 찜됨' : '♡ 찜'}</button>
          </div>
          <div class="detail-hero-title">
            <div>
              <h1>${esc(id)} <span style="font-size:13px;font-weight:600;opacity:.88;">${esc(meta.badge)}</span></h1>
              <p>“${esc(WIT[id] || meta.tag)}”</p>
            </div>
          </div>
          ${(() => {
            const bun = getDomValueBundle(id, S.nights, S.pax);
            const pp = bun.hasStay ? bun.totalAllInPerPax : 0;
            const dtLbl = bun.isExactDate ? bun.winMd : `${fmtMonthKo(S.month)} · 숙소참고`;
            const sub = `${pp > 0 ? `1인 약 ${fmtWon(pp)}` : '실시간 계산'} (${id === '제주' ? '항공별도' : '교통별도'}) · ${dtLbl}`;
            return `<button class="ai-plan-cta" id="btnDetailAutoPlan" type="button">
              <span class="ai-plan-cta-main">
                <span class="ai-plan-cta-title">✨ ${esc(id)} ${S.nights}박 ${S.nights + 1}일</span>
                <span class="ai-plan-cta-sub">${sub}</span>
              </span>
              <span class="ai-plan-cta-pill">AI가 다 해주는 코스 →</span>
            </button>`;
          })()}
        </div>
      `;

      const curSt = getDomesticStayCurated(id);
      const extSt = getDomesticThemedExtras(id);
      const totalStayCnt = stays.length + (curSt.luxury?.length || 0) + (curSt.unique?.length || 0) + extSt.all.length;
      const totalFoodCnt = foods.length + getDomesticFoodCurated(id).length;
      const domSpots = getDomesticSpots(id);
      const tabs = [
        { k: 'summary', l: '📋 한눈에' },
        { k: 'stay', l: `🏨 숙소 (${totalStayCnt})` },
        { k: 'food', l: `🍽 맛집 (${totalFoodCnt})` },
        { k: 'act', l: `⭐ 즐길거리 (${domSpots.length})` },
        ...(id === '제주' ? [{ k: 'rental', l: `🚗 렌터카` }] : []),
        { k: 'weather', l: `☀ 날씨` },
        ...(fests.length ? [{ k: 'fest', l: `🎉 축제 (${fests.length})` }] : []),
      ];
      const activeDomTab = tabs.some((t) => t.k === subtab) ? subtab : 'stay';
      if (activeDomTab !== subtab) S.detail.subtab = activeDomTab;
      tabsEl.innerHTML = tabs.map((t) => `<button class="subtab ${activeDomTab === t.k ? 'active' : ''}" data-subtab="${t.k}" type="button">${t.l}</button>`).join('');

      if (activeDomTab === 'summary') bodyEl.innerHTML = renderDomSummaryTab(id, stays, foods, S.detail.focusArea, S.detail.focusRe);
      else if (activeDomTab === 'stay') bodyEl.innerHTML = renderDomStayTab(id, stays);
      else if (activeDomTab === 'food') bodyEl.innerHTML = renderDomFoodTab(id, foods);
      else if (activeDomTab === 'act') bodyEl.innerHTML = renderDomActTab(id, domSpots);
      else if (activeDomTab === 'rental') bodyEl.innerHTML = renderJejuRentalSection();
      else if (activeDomTab === 'weather') {
        bodyEl.innerHTML = renderDomWeatherTab(id);
        const dc = DOM_COORDS[id];
        if (dc) loadLiveWeather(`dom:${id}`, dc.lat, dc.lng, { tz: 'Asia/Seoul', marine: dc.marine || null, isOvs: false });
      }
      else bodyEl.innerHTML = renderDomFestTab(id, fests);

      bindDetailEvents('dom', id, id);
      hydrateWeatherSlots(bodyEl);
      if (activeDomTab === 'stay') {
        const { d1: dd1, d2: dd2 } = defaultDatesForMonth(S.month);
        const lh = $('#liveHotelSlot');
        if (lh) {
          hydrateLiveHotelsSlot(lh, {
            tp: 'dom',
            id,
            isDom: true,
            cityName: id,
            q: `${id} 호텔`,
            d1: lh.dataset.d1,
            d2: lh.dataset.d2,
            pax: Number(lh.dataset.pax) || S.pax,
            filterTier: S.domStayTier || 'all',
            filterTheme: 'all',
            matchRoot: bodyEl,
          });
        }
        hydrateStayVerifications(bodyEl, { d1: dd1, d2: dd2, pax: S.pax, isDom: true, cityName: id, siblings: buildCityStaySiblings(true, id) });
      } else if (activeDomTab === 'summary') {
        const { d1: dd1 } = defaultDatesForMonth(S.month);
        const sumStart = S.date || dd1;
        const sumEnd = addDays(sumStart, S.nights);
        hydrateStayVerifications(bodyEl, { d1: sumStart, d2: sumEnd, pax: S.pax, isDom: true, cityName: id, siblings: buildCityStaySiblings(true, id) });
      } else if (activeDomTab === 'food') {
        bindFoodFilterEvents(bodyEl, 'dom');
        const dc = DOM_COORDS[id];
        const ll = dc ? `@${dc.lat},${dc.lng},13z` : '';
        hydrateLivePlacesSlot($('#liveDomPlacesFoodSlot'), { q: `${id} 맛집`, ll, kind: 'food', cityName: id, snapKey: `food:${id}` });
      } else if (activeDomTab === 'act') {
        const dc = DOM_COORDS[id];
        const ll = dc ? `@${dc.lat},${dc.lng},13z` : '';
        hydrateLivePlacesSlot($('#liveDomPlacesSpotSlot'), { q: `${id} 가볼만한곳`, ll, kind: 'spot', cityName: id, snapKey: `spot:${id}` });
        hydrateLiveEventsSlot($('#liveDomEventsSlot'), { q: `${id} 축제 행사 공연`, cityName: id, snapKey: `ev:${id}` });
      }
    }
  }

  function renderOvsSummaryTab(code, c, fs, focusArea = '', focusReStr = '') {
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const chosenDate = S.date || fs.pickedDate || d1;
    const chosenEnd = addDays(chosenDate, S.nights);
    const ap = AIRPORT_MAP[code] || c.airport || code;
    const sumYm = chosenDate.slice(0, 7);
    const sumFs = sumYm === S.month ? fs : getCityFareSummary(code, sumYm, chosenDate);
    const lf = getLastKnownFlightPrice(ap, sumYm);
    const farePp = sumFs.isFresh ? sumFs.picked : (lf?.perPax || sumFs.picked || 0);
    const fareAt = sumFs.isFresh ? `${sumFs.at} 수집` : (lf?.at ? `${lf.at} 확인` : `${sumFs.at || '12/4'} 과거 참고`);
    const fRe = focusReStr ? new RegExp(focusReStr, 'i') : (focusArea ? new RegExp(focusArea.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null);
    const areaLbl = focusArea ? `${focusArea} (${c.name})` : c.name;

    const hotels = OVS_HOTELS[code] || [];
    const { luxList, valList, uniqList } = bucketOvsHotels(hotels);
    const usdKrw = FX.rates.KRW || 1340.71;
    const xotMd = fmtShortMd((OVS_HOTELS_META.collected_at || '').slice(0, 10)) || '12/17';
    const balancedStays = [];
    const pushS = (h, kind) => { if (h && !balancedStays.some((x) => x.h.name === h.name)) balancedStays.push({ h, kind }); };
    if (fRe) {
      for (const h of hotels) {
        if (fRe.test(`${h.name || ''} ${h.ta_url || ''} ${h.type || ''}`)) {
          const k = luxList.includes(h) ? 'luxury' : (valList.includes(h) ? 'value' : 'unique');
          pushS(h, k);
        }
      }
    }
    pushS(luxList[0], 'luxury'); pushS(valList[0], 'value'); pushS(uniqList[0], 'unique');
    pushS(luxList[1], 'luxury'); pushS(valList[1], 'value'); pushS(uniqList[1], 'unique');
    for (const h of [...valList, ...luxList, ...uniqList]) { if (balancedStays.length >= 6) break; pushS(h, luxList.includes(h) ? 'luxury' : (valList.includes(h) ? 'value' : 'unique')); }
    const topStays = balancedStays.slice(0, 6);

    const foods = (D.ovs_food && D.ovs_food[code]) || [];
    const orderedFoods = [...foods].sort((a, b) => {
      const af = fRe && fRe.test(`${a.name} ${a.local || ''} ${a.area || ''} ${a.menu || ''}`) ? 1 : 0;
      const bf = fRe && fRe.test(`${b.name} ${b.local || ''} ${b.area || ''} ${b.menu || ''}`) ? 1 : 0;
      if (bf !== af) return bf - af;
      const am = (a.award || '').includes('미슐랭') ? 1 : 0;
      const bm = (b.award || '').includes('미슐랭') ? 1 : 0;
      return bm - am;
    }).slice(0, 4);

    const tierBadge = (k) => (k === 'luxury' ? '💎 고오오급' : (k === 'unique' ? '✨ 이색' : '💰 가성비'));
    return `
      ${focusArea ? `<div class="sum-focus-bar"><span>📍 ‘${esc(focusArea)}’ 주변 추천 숙소·맛집 우선 표시</span><button class="mini-btn" type="button" data-clear-focus>전체 ${esc(c.name)}</button></div>` : ''}
      <button class="sum-flt-strip" type="button" data-go-tab="flight">
        <div style="min-width:0;">
          <div style="font-size:10.5px;color:var(--muted);font-weight:700;">✈ ${fmtDateShort(chosenDate)} ~ ${fmtDateShort(chosenEnd)} (${S.nights}박 · ${S.pax}명)</div>
          <div style="font-size:13px;font-weight:900;margin-top:1px;">${farePp > 0 ? `1인 약 ${fmtKrw(farePp)} <span style="font-size:10.5px;font-weight:600;color:var(--muted);">(${esc(fareAt)})</span>` : '운임 미수집 · 실시간 검색 ↗'}</div>
        </div>
        <span class="badge brand" style="flex:none;">항공권 →</span>
      </button>

      <div class="sum-sec-hd" style="margin-top:4px;">
        <h3>🏨 ${esc(areaLbl)} 추천 숙소 TOP ${topStays.length}</h3>
        <button class="sec-link" type="button" data-go-tab="stay">전체 ${hotels.length}곳 →</button>
      </div>
      <div id="stayVerifyBanner" data-compact="1"></div>
      <div class="item-list" style="gap:7px;">
        ${topStays.length ? topStays.map(({ h, kind }) => {
          const perNight = h.min_usd ? Math.round((h.min_usd * usdKrw) / 100) * 100 : 0;
          const lastH = getLastKnownHotelPrice(h.name);
          const sIn = OVS_HOTELS_META.chk_in || '';
          const sOut = OVS_HOTELS_META.chk_out || '';
          const px = buildOvsPriceContext(h, chosenDate, chosenEnd, { sampleIn: sIn, sampleOut: sOut, sampleMd: fmtWinMd(sIn, sOut), xotMd, perNight, lastH });
          const isF = Boolean(fRe && fRe.test(`${h.name || ''} ${h.ta_url || ''}`));
          const bkU = linkBooking(`${h.name} ${c.name}`, chosenDate, chosenEnd, S.pax);
          const taU = safeHttpUrl(h.ta_url);
          const hKey = getStayHotelKey(h);
          const vPayload = esc(JSON.stringify({ name: h.name, yeogiId: '', hotelKey: hKey, taUrl: taU, tier: kind }));
          return `
            <div class="sum-card ${isF ? 'is-focus' : ''}" data-live-hname="${esc(h.name)}" data-verify-stay="${vPayload}" data-v-exact="${px.exactFlag ? '1' : '0'}">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <div style="min-width:0;">
                  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
                    ${isF ? `<span class="badge brand" style="font-size:9.3px;">📍 ${esc(focusArea)}</span>` : ''}
                    <span class="badge ${kind === 'luxury' ? 'gold' : (kind === 'value' ? 'good' : 'brand')}" style="font-size:9.3px;">${tierBadge(kind)}</span>
                    ${h.rating ? `<span style="font-size:10px;color:#f59e0b;font-weight:800;">★ ${h.rating}</span>` : ''}
                  </div>
                  <div class="sum-card-title" style="font-size:13px;font-weight:900;line-height:1.28;"><a href="${esc(taU || bkU)}" target="_blank" rel="noopener noreferrer">${esc(h.name)}</a></div>
                </div>
                <a class="place-price ${px.cls}" href="${esc(taU || bkU)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">${px.html}</a>
              </div>
              <div class="v-meta-slot"></div>
              <div class="v-split-slot"></div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button class="btn sm primary" type="button" data-plan-stay="${esc(JSON.stringify({ tp: 'ovs', id: code, name: h.name, perNight: px.dispPn, area: c.name, ota: px.otaLbl, tier: kind, url: taU || bkU, yeogiId: '', hotelKey: hKey, taUrl: taU }))}">✨ 이 숙소로 일정</button>
                <a class="btn sm soft" href="${bkU}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
                <a class="btn sm" href="${linkTripCom(`${h.name} ${c.name}`, chosenDate, chosenEnd, S.pax)}" target="_blank" rel="noopener noreferrer">Trip.com ↗</a>
                ${taU ? `<a class="btn sm" href="${esc(taU)}" target="_blank" rel="noopener noreferrer">전 OTA 비교 ↗</a>` : ''}
              </div>
            </div>
          `;
        }).join('') : `<div class="notice">등록된 숙소가 없습니다. <a href="${linkBooking(c.name, chosenDate, chosenEnd, S.pax)}" target="_blank" style="color:var(--brand);font-weight:700;">Booking 검색 ↗</a></div>`}
      </div>

      <div class="sum-sec-hd">
        <h3>🍜 ${esc(areaLbl)} 추천 맛집 TOP ${orderedFoods.length}</h3>
        <button class="sec-link" type="button" data-go-tab="guide">상세 검색 (${foods.length}) →</button>
      </div>
      <div class="item-list" style="gap:7px;">
        ${orderedFoods.length ? orderedFoods.map((f) => {
          const isF = Boolean(fRe && fRe.test(`${f.name} ${f.local || ''} ${f.area || ''}`));
          const cLbl = FOOD_CUISINE_MAP.get(inferFoodCuisine(f)) || f.cat || '';
          const tier = classifyFoodTier(f);
          const mU = linkGoogleMap(f.q || `${f.name} ${c.name}`);
          return `
            <div class="sum-card ${isF ? 'is-focus' : ''}">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <div style="min-width:0;">
                  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
                    ${isF ? `<span class="badge brand" style="font-size:9.3px;">📍 ${esc(focusArea)}</span>` : ''}
                    ${f.award ? `<span class="badge ${(f.award || '').includes('미슐랭') ? 'coral' : 'gold'}" style="font-size:9.3px;">${esc(f.award)}</span>` : ''}
                    ${cLbl ? `<span class="badge" style="font-size:9.3px;">${esc(cLbl)}</span>` : ''}
                    ${/^[0-9]/.test(String(f.rating || '')) ? `<span style="font-size:10px;color:#f59e0b;font-weight:800;">★ ${esc(f.rating)}</span>` : ''}
                  </div>
                  <div style="font-size:13px;font-weight:900;line-height:1.25;">${esc(f.name)}</div>
                  <div style="font-size:10.3px;color:var(--muted);margin-top:1px;">📍 ${esc(f.area || c.name)} · 인당 ${esc(getMealCostRange('ovs', code, tier))} (추정)</div>
                </div>
                ${navIcoHtml(mU, false, f.name)}
              </div>
              <div style="font-size:11.6px;color:var(--ink-2);line-height:1.4;"><strong>🍽</strong> ${esc(f.menu || f.cat || '')}</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <a class="btn sm soft" href="${mU}" target="_blank" rel="noopener noreferrer">구글맵 ↗</a>
                <button class="btn sm" type="button" data-add-plan="${esc(JSON.stringify({ cat: 'food', name: f.name, note: `${f.area || c.name} · ${f.menu || ''}`, mapUrl: mU }))}">+ 일정 담기</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="notice">등록된 맛집이 없습니다.</div>`}
      </div>

      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:12px;">
        <button class="btn sm" type="button" data-go-tab="act" style="justify-content:center;">⭐ 즐길거리 전체 →</button>
        <a class="btn sm soft" href="${linkGoogleMap(`${focusArea ? focusArea + ' ' : ''}${c.name} best restaurants`)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">🗺 구글맵 맛집 ↗</a>
      </div>
    `;
  }

  function renderDomSummaryTab(key, stays, foods, focusArea = '', focusReStr = '') {
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const start = S.date || d1;
    const end = addDays(start, S.nights);
    const fRe = focusReStr ? new RegExp(focusReStr, 'i') : (focusArea ? new RegExp(focusArea.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null);
    const areaLbl = focusArea ? `${focusArea} (${key})` : key;
    const cur = getDomesticStayCurated(key);
    const ext = getDomesticThemedExtras(key);
    const xotMd = fmtShortMd((DOM_LIVE.meta?.collected_at || '').slice(0, 10)) || '12/17';
    const seedMd = fmtShortMd((D.meta?.at || '').slice(0, 10)) || '12/04';

    const pool = [];
    const seenS = new Set();
    const addPool = (raw, kind) => {
      if (!raw || !raw.name) return;
      const nk = raw.hotel_key || raw.key || normHotelName(raw.name).strict;
      if (!nk || seenS.has(nk)) return;
      seenS.add(nk);
      const rate = getDomCuratedRate(raw);
      const lastH = getLastKnownHotelPrice(raw.name);
      const pn = lastH?.pn || rate?.krw || raw.price || 0;
      const at = lastH?.at || (rate ? xotMd : (raw._isExtra ? xotMd : seedMd));
      const effKind = (kind === 'value' && pn >= 280000) ? 'luxury' : kind;
      pool.push({ raw, kind: effKind, pn, at, isLive: !!lastH, area: raw.area || raw.loc || key });
    };
    (cur.luxury || []).forEach((x) => addPool(x, 'luxury'));
    (cur.unique || []).forEach((x) => addPool(x, 'unique'));
    sortDomesticStays(stays, 'value').forEach((x) => addPool(x, 'value'));
    ext.luxury.forEach((x) => addPool(x, 'luxury'));
    ext.value.forEach((x) => addPool(x, 'value'));
    ext.unique.forEach((x) => addPool(x, 'unique'));

    const picked = [];
    const pushP = (it) => { if (it && !picked.includes(it)) picked.push(it); };
    if (fRe) pool.filter((x) => fRe.test(`${x.raw.name} ${x.area} ${x.raw.desc || ''}`)).forEach(pushP);
    pool.filter((x) => x.kind === 'luxury').slice(0, 2).forEach(pushP);
    pool.filter((x) => x.kind === 'value').slice(0, 2).forEach(pushP);
    pool.filter((x) => x.kind === 'unique').slice(0, 2).forEach(pushP);
    pool.filter((x) => x.kind === 'value').forEach((x) => { if (picked.length < 6) pushP(x); });
    pool.forEach((x) => { if (picked.length < 6) pushP(x); });
    const topStays = picked.slice(0, 6);

    const curF = getDomesticFoodCurated(key).map((cf) => ({
      name: cf.name, area: cf.area || key, menu: cf.menu || '', badge: cf.badge || '',
      kind: cf.kind === 'hidden' ? '💎 숨은맛집' : '🔥 대표추천',
      cuisine: inferFoodCuisine(cf),
      costTxt: `인당 ${getMealCostRange('dom', key, classifyFoodTier(cf))} (추정)`,
      sc: cf.kind === 'hidden' ? 20 : 18,
    }));
    const revF = foods.map((f) => {
      const p = f.place || {}; const st = f.stats || {};
      return {
        name: p.title || '', area: p.road_address || key, menu: f.keyword || p.category || '',
        badge: st.score10 ? `점수 ${st.score10}/10` : (p.category || ''),
        kind: '📊 리뷰',
        cuisine: inferFoodCuisine({ name: p.title, category: p.category, keyword: f.keyword }),
        costTxt: st.price_median ? `평균 ${fmtWon(st.price_median)}` : `인당 ${getMealCostRange('dom', key, classifyFoodTier({ name: p.title, menu: f.keyword }))} (추정)`,
        sc: st.score10 || 0,
      };
    }).filter((x) => x.name);
    const allF = [...curF, ...revF].sort((a, b) => {
      const af = fRe && fRe.test(`${a.name} ${a.area} ${a.menu}`) ? 1 : 0;
      const bf = fRe && fRe.test(`${b.name} ${b.area} ${b.menu}`) ? 1 : 0;
      return (bf - af) || (b.sc - a.sc);
    });
    const topFoods = allF.slice(0, 4);
    const tierBadge = (k) => (k === 'luxury' ? '💎 고오오급' : (k === 'unique' ? '✨ 이색' : '💰 가성비'));

    return `
      ${focusArea ? `<div class="sum-focus-bar"><span>📍 ‘${esc(focusArea)}’ 주변 추천 숙소·맛집 우선 표시</span><button class="mini-btn" type="button" data-clear-focus>전체 ${esc(key)}</button></div>` : ''}
      <div class="sum-sec-hd" style="margin-top:2px;">
        <h3>🏨 ${esc(areaLbl)} 추천 숙소 TOP ${topStays.length}</h3>
        <button class="sec-link" type="button" data-go-tab="stay">전체 ${pool.length}곳 →</button>
      </div>
      <div id="stayVerifyBanner" data-compact="1"></div>
      <div class="item-list" style="gap:7px;">
        ${topStays.length ? topStays.map((it) => {
          const isF = Boolean(fRe && fRe.test(`${it.raw.name} ${it.area}`));
          const yb = getYeogiBookingInfo(it.raw, start, end, S.pax);
          const bU = linkBooking(`${it.raw.name} ${key}`, start, end, S.pax);
          const taU = safeHttpUrl(it.raw.ta_url);
          const xIn = DOM_LIVE.meta?.chk_in || '';
          const xOut = DOM_LIVE.meta?.chk_out || '';
          const { ys, px } = buildDomPriceContext(it.raw, start, end, S.pax, {
            xIn, xOut, xotMd, xSampleMd: fmtWinMd(xIn, xOut), seedCi: D.meta?.ci || '', seedMd,
            rate: getDomCuratedRate(it.raw), lastH: getLastKnownHotelPrice(it.raw.name),
          });
          const vPayload = esc(JSON.stringify({ name: it.raw.name, yeogiId: yb.id, hotelKey: getStayHotelKey(it.raw), taUrl: taU, tier: it.kind }));
          const rmLine = ys.exact ? fmtYeogiRoomLine(ys.exact) : '';
          return `
            <div class="sum-card ${isF ? 'is-focus' : ''}" data-live-hname="${esc(it.raw.name)}" data-verify-stay="${vPayload}" data-v-exact="${px.exactFlag ? '1' : '0'}" data-v-sold="${px.soldOut ? '1' : '0'}">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <div style="min-width:0;">
                  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
                    ${isF ? `<span class="badge brand" style="font-size:9.3px;">📍 ${esc(focusArea)}</span>` : ''}
                    <span class="badge ${it.kind === 'luxury' ? 'gold' : (it.kind === 'value' ? 'good' : 'coral')}" style="font-size:9.3px;">${tierBadge(it.kind)}</span>
                    ${gradeBadgeHtml(ys.rec?.grade)}
                  </div>
                  <div class="sum-card-title" style="font-size:13px;font-weight:900;line-height:1.25;"><a href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer">${esc(it.raw.name)}</a></div>
                  <div style="font-size:10.3px;color:var(--muted);margin-top:1px;">📍 ${esc(it.area)}</div>
                </div>
                <a class="place-price ${px.cls}" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">${px.html}</a>
              </div>
              <div class="v-meta-slot">${rmLine}</div>
              <div class="v-split-slot"></div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button class="btn sm primary" type="button" data-plan-stay="${esc(JSON.stringify({ tp: 'dom', id: key, name: it.raw.name, perNight: px.dispPn, area: it.area, ota: px.otaLbl, tier: it.kind, url: yb.url, isXot: !yb.direct, yeogiId: yb.id, hotelKey: getStayHotelKey(it.raw), taUrl: taU }))}">✨ 이 숙소로 일정</button>
                <a class="btn sm coral" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" data-v-primary-book>${yb.direct ? '바로 예약 (여기어때) ↗' : '여기어때 검색 ↗'}</a>
                <a class="btn sm soft" href="${bU}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
                ${taU ? `<a class="btn sm" href="${esc(taU)}" target="_blank" rel="noopener noreferrer">전 OTA 비교 ↗</a>` : ''}
              </div>
            </div>
          `;
        }).join('') : `<div class="notice">등록된 숙소가 없습니다.</div>`}
      </div>

      <div class="sum-sec-hd">
        <h3>🍽 ${esc(areaLbl)} 추천 맛집 TOP ${topFoods.length}</h3>
        <button class="sec-link" type="button" data-go-tab="food">상세 검색 (${allF.length}) →</button>
      </div>
      <div class="item-list" style="gap:7px;">
        ${topFoods.length ? topFoods.map((f) => {
          const isF = Boolean(fRe && fRe.test(`${f.name} ${f.area}`));
          const nU = linkNaverMap(`${key} ${f.name}`);
          return `
            <div class="sum-card ${isF ? 'is-focus' : ''}">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                <div style="min-width:0;">
                  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px;">
                    ${isF ? `<span class="badge brand" style="font-size:9.3px;">📍 ${esc(focusArea)}</span>` : ''}
                    <span class="badge coral" style="font-size:9.3px;">${f.kind}</span>
                    ${f.badge ? `<span class="badge gold" style="font-size:9.3px;">${esc(f.badge)}</span>` : ''}
                    <span class="badge" style="font-size:9.3px;">${esc(FOOD_CUISINE_MAP.get(f.cuisine) || '')}</span>
                  </div>
                  <div style="font-size:13px;font-weight:900;line-height:1.25;">${esc(f.name)}</div>
                  <div style="font-size:10.3px;color:var(--muted);margin-top:1px;">📍 ${esc(f.area)} · ${esc(f.costTxt)}</div>
                </div>
                ${navIcoHtml(nU, true, f.name)}
              </div>
              ${f.menu ? `<div style="font-size:11.6px;color:var(--ink-2);line-height:1.4;"><strong>🍽</strong> ${esc(f.menu)}</div>` : ''}
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <a class="btn sm soft" href="${nU}" target="_blank" rel="noopener noreferrer">네이버지도 ↗</a>
                <button class="btn sm" type="button" data-add-plan="${esc(JSON.stringify({ cat: 'food', name: f.name, note: `${f.area} · ${f.menu}`, mapUrl: nU }))}">+ 일정 담기</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="notice">등록된 맛집이 없습니다.</div>`}
      </div>

      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:12px;">
        <button class="btn sm" type="button" data-go-tab="act" style="justify-content:center;">⭐ 즐길거리 전체 →</button>
        ${key === '제주' ? `<button class="btn sm soft" type="button" data-go-tab="rental" style="justify-content:center;">🚗 제주 렌터카 →</button>` : `<a class="btn sm soft" href="${linkNaverMap(`${focusArea ? focusArea + ' ' : ''}${key} 맛집`)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">🗺 네이버지도 맛집 ↗</a>`}
      </div>
    `;
  }

  function renderOvsFlightTab(code, c, fs) {
    const rows = getMonthFares(code, S.month);
    const fareMap = new Map(rows.map(([d, p]) => [d, p]));
    const fareMetaMap = new Map(rows.map((r) => [r[0], r.meta || {}]));
    const liveMonthRows = rows.filter((r) => r.meta?.src === 'live');
    const latestLiveMd = liveMonthRows.reduce((acc, r) => ((r.meta?.at || '') > acc.at ? { at: r.meta.at, md: r.meta.atMd } : acc), { at: '', md: '' }).md;
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const hasUserDate = Boolean(S.date);
    const chosenDate = hasUserDate ? S.date : (fs.pickedDate || d1);
    const chosenEnd = addDays(chosenDate, S.nights);
    const chosenYm = chosenDate.slice(0, 7);
    const chosenMonthRows = chosenYm === S.month ? rows : getMonthFares(code, chosenYm);
    const exactRow = chosenMonthRows.find(([dt]) => dt === chosenDate) || null;
    const exactFare = exactRow ? exactRow[1] : 0;
    const exactIsLive = exactRow?.meta?.src === 'live';
    const chosenFs = chosenYm === S.month ? fs : getCityFareSummary(code, chosenYm, chosenDate);

    // Build calendar matrix for S.month
    const [Y, M] = S.month.split('-').map(Number);
    const firstDow = new Date(Y, M - 1, 1).getDay();
    const lastDay = new Date(Y, M, 0).getDate();
    const prices = rows.map((r) => r[1]).sort((a, b) => a - b);
    const p25 = prices.length ? prices[Math.floor(prices.length * 0.25)] : 0;
    const p75 = prices.length ? prices[Math.floor(prices.length * 0.75)] : 0;

    const oi = OVS_INFO[code] || {};
    const krHolMap = getHolidayMap('KR');
    const locHolMap = oi.cc ? getHolidayMap(oi.cc) : new Map();
    const ymPrefix = `${Y}-${String(M).padStart(2, '0')}`;
    const krMonthHols = getHolidayList('KR').filter((h) => h.d.startsWith(ymPrefix));
    const locMonthHols = oi.cc ? getHolidayList(oi.cc).filter((h) => h.d.startsWith(ymPrefix)) : [];
    const locUnsupported = oi.cc === 'TW' || oi.cc === 'TH';

    let cells = '';
    const todayKst = getTodayKstStr();
    for (let i = 0; i < firstDow; i++) cells += `<div class="cal-cell empty"></div>`;
    for (let day = 1; day <= lastDay; day++) {
      const ds = `${ymPrefix}-${String(day).padStart(2, '0')}`;
      const isPast = ds < todayKst;
      const p = isPast ? 0 : fareMap.get(ds);
      const fm = isPast ? null : fareMetaMap.get(ds);
      const isLiveCell = Boolean(p && fm && fm.src === 'live');
      let cls = 'no-data';
      if (p) {
        if (p === fs.min) cls = 'is-min';
        else if (p <= p25) cls = 'tier-low';
        else if (p >= p75) cls = 'tier-high';
        else cls = 'tier-mid';
      }
      const isSel = chosenDate === ds;
      const krH = krHolMap.get(ds);
      const locH = locHolMap.get(ds);
      const tipParts = [ds];
      if (isPast) tipParts.push('지난 날짜');
      else if (p && isLiveCell) tipParts.push(`${fmtWon(p)} (${fm.atMd} 수집${fm.airline ? ' · ' + fm.airline : ''}${fm.stops === 0 ? ' · 직항' : fm.stops > 0 ? ' · 경유' + fm.stops : ''})`);
      else if (p) tipParts.push(`${fmtWon(p)} (${fm?.atMd || '12/4'} 과거 참고)`);
      if (krH) tipParts.push(`한국: ${krH}`);
      if (locH) tipParts.push(`현지: ${locH}`);
      cells += `
        <button class="cal-cell ${cls} ${isLiveCell ? 'is-live-fare' : ''} ${isSel ? 'selected' : ''} ${krH ? 'is-kr-hol' : ''}" type="button" ${isPast ? 'disabled style="opacity:.3;cursor:default;"' : `data-pick-date="${ds}"`} title="${esc(tipParts.join(' · '))}">
          ${krH ? '<span class="cal-hol-dot" aria-hidden="true"></span>' : ''}
          ${locH ? '<span class="cal-hol-dot local" aria-hidden="true"></span>' : ''}
          <span class="cal-day-row"><span class="cal-day">${day}</span>${isPast ? '' : wxSlotHtml('ovs', code, ds, 'icon')}</span>
          <span class="cal-fare">${isPast ? '지남' : (p ? fmtMan(p) : '-')}</span>
        </button>
      `;
    }

    const cityReal = getTtangFiltered({ scope: 'real', stealOnly: true, app: code });
    const cityAll = getTtangFiltered({ scope: 'group', stealOnly: false, app: code });
    const dayDiff = (a, b) => Math.abs(Math.round((new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 86400000));
    const nearTtang = cityAll.filter((d) => dayDiff(d.d1, chosenDate) <= 3).sort((a, b) => dayDiff(a.d1, chosenDate) - dayDiff(b.d1, chosenDate) || a.p - b.p);
    const exactTtang = nearTtang.find((d) => d.d1 === chosenDate) || null;
    const pick = (nearTtang.length ? nearTtang : (cityReal.length ? cityReal : cityAll.filter((d) => d.st).length ? cityAll.filter((d) => d.st) : cityAll)).slice(0, 3);
    window.__TTANG_DETAIL = pick;
    const bestShownFare = exactFare || chosenFs.picked || 0;

    const arrCode = (AIRPORT_MAP[code] || c.airport || code).toUpperCase();
    const altDates = findNearestFlightSchedules(code, chosenDate, S.nights, 3);
    const seedMd = fmtShortMd((D.meta?.at || '').slice(0, 10)) || '12/4';
    const depCode = S.depAirport || 'ICN';
    const depFull = DEP_AIRPORTS.find((a) => a.k === depCode)?.full || '인천 (ICN)';
    const depNote = depCode !== 'ICN' ? ' · 수집가는 인천 출발 기준' : '';
    const naverSearchUrl = linkNaverFlights(code, chosenDate, chosenEnd);
    let heroMainHtml = `<div style="font-size:13.5px;font-weight:900;color:var(--brand);line-height:1.2;">운임 미수집<br>실시간 검색 ↗</div><div style="font-size:10px;color:var(--muted);margin-top:2px;">${esc(depCode)}→${esc(arrCode)} · 왕복</div>`;
    let addFlightCost = 0;
    let addFlightNote = `${chosenDate}~${chosenEnd} (${S.nights}박)`;
    let subNoteTxt = '';
    if (exactIsLive) {
      const em = exactRow.meta;
      const totEst = exactFare * S.pax;
      const stopLbl = em.stops === 0 ? '직항' : (em.stops > 0 ? `경유 ${em.stops}회` : '');
      heroMainHtml = `<div style="font-size:15.5px;font-weight:900;color:#10b981;line-height:1.15;"><span class="lp-live-tag">${esc(em.atMd)}</span> 1인 약 ${fmtKrw(exactFare)}</div><div style="font-size:10px;color:var(--muted);margin-top:2px;">${S.pax > 1 ? `${S.pax}명 합계 ${fmtKrw(totEst)} · ` : ''}${stopLbl || '왕복'}</div>`;
      addFlightCost = exactFare;
      addFlightNote = `${chosenDate}~${em.d2 || chosenEnd} (1인 약 ${fmtKrw(exactFare)} · ${em.atMd} 수집${em.airline ? ' · ' + em.airline : ''})`;
      subNoteTxt = `구글 항공 자동 수집가 (${esc(em.atMd)} · ${fmtShortMd(chosenDate)}~${fmtShortMd(em.d2 || chosenEnd)}${em.airline ? ` · ${esc(em.airline)}` : ''}${stopLbl ? ` · ${stopLbl}` : ''}${depNote}) · 예약 시 변동 가능`;
    } else if (chosenFs.isFresh && chosenFs.picked > 0) {
      const totEst = chosenFs.picked * S.pax;
      const stopLbl = chosenFs.stops === 0 ? '직항' : (chosenFs.stops > 0 ? `경유 ${chosenFs.stops}회` : '');
      heroMainHtml = `<div style="font-size:15.5px;font-weight:900;color:#0ea5e9;line-height:1.15;"><span class="lp-live-tag">${esc(chosenFs.at)}</span> 1인 약 ${fmtKrw(chosenFs.picked)}</div><div style="font-size:10px;color:var(--muted);margin-top:2px;">${fmtShortMd(chosenFs.pickedDate)} 기준${S.pax > 1 ? ` · ${S.pax}명 ${fmtKrw(totEst)}` : ''}</div>`;
      addFlightCost = chosenFs.picked;
      addFlightNote = `${chosenFs.pickedDate}~${chosenFs.d2 || chosenEnd} (1인 약 ${fmtKrw(chosenFs.picked)} · ${chosenFs.at} 수집)`;
      subNoteTxt = `${fmtDateShort(chosenDate)} 당일 표본이 없어 같은 달 인접 수집일(${fmtDateShort(chosenFs.pickedDate)}~${fmtShortMd(chosenFs.d2 || addDays(chosenFs.pickedDate, 3))}) 운임을 표시합니다 (${esc(chosenFs.at)} 수집${chosenFs.airline ? ` · ${esc(chosenFs.airline)}` : ''}${stopLbl ? ` · ${stopLbl}` : ''}${depNote}).`;
    } else if (exactFare > 0) {
      const totEst = exactFare * S.pax;
      heroMainHtml = `<div style="font-size:15.5px;font-weight:900;color:var(--brand);line-height:1.15;">1인 약 ${fmtKrw(exactFare)}</div><div style="font-size:10px;color:var(--muted);margin-top:2px;">${S.pax > 1 ? `${S.pax}명 합계 ${fmtKrw(totEst)} · ` : ''}${seedMd} 과거 참고</div>`;
      addFlightCost = exactFare;
      addFlightNote = `${chosenDate}~${chosenEnd} (${S.nights}박 · 1인 약 ${fmtKrw(exactFare)} · ${seedMd} 과거 참고)`;
      subNoteTxt = `과거 수집 참고가 (${seedMd} 기준 · 왕복${depNote}) · 아래 버튼에서 최신 운임을 확인하세요`;
    } else if (altDates.length) {
      const a0 = altDates[0];
      heroMainHtml = `<div style="font-size:14.2px;font-weight:900;color:var(--muted);line-height:1.15;">1인 참고 ${fmtKrw(a0.price)}</div><div style="font-size:10px;color:var(--muted);margin-top:2px;">인접 ${fmtShortMd(a0.d1)} 기준${S.pax > 1 ? ` · ${S.pax}명 ${fmtKrw(a0.price * S.pax)}` : ''}</div>`;
      addFlightCost = a0.price;
      addFlightNote = `${a0.d1}~${a0.d2} (${a0.nights}박 · 1인 참고 ${fmtKrw(a0.price)})`;
      subNoteTxt = `${fmtDateShort(chosenDate)} 운임 미수집 — 인접일(${fmtDateShort(a0.d1)}, ${esc(a0.src)}${depNote}) 참고가입니다. 실제 운항편은 아래 실시간 검색에서 확인하세요`;
    }
    const noRouteAltHtml = (!exactIsLive && !exactFare && altDates.length) ? `
      <div class="lp-alt-box">
        <div style="font-size:11px;font-weight:800;color:#f59e0b;">📅 ${fmtDateShort(chosenDate)} 운임 미수집 · <a href="${naverSearchUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);text-decoration:underline;">실시간 검색 ↗</a></div>
        ${altDates.map((a) => `
          <div class="lp-alt-row">
            <span style="min-width:0;"><strong>${fmtDateShort(a.d1)} → ${fmtDateShort(a.d2)}</strong> (${a.nights}박${a.src !== '캐시' ? ` · ${esc(a.src)}` : ''}) · <strong style="color:#10b981;">1인 약 ${fmtKrw(a.price)}</strong></span>
            <button class="mini-btn" type="button" data-apply-trip="${a.d1}:${a.nights}" style="flex:none;">적용</button>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `
      <!-- Lowest Flight Card for User's Selected Date (Shown First!) -->
      <div class="card" style="margin-bottom:12px;border-color:color-mix(in srgb, var(--brand) 42%, var(--line));">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <span class="badge brand" style="font-size:10px;">${hasUserDate ? '📌 첫 화면 설정일' : '월 최저가 기준'}</span>
              <span style="font-size:11.5px;color:var(--muted);font-weight:700;">${S.nights}박 ${S.nights + 1}일 · 성인 ${S.pax}명</span>
            </div>
            <div style="font-size:16.5px;font-weight:900;margin-top:4px;line-height:1.25;">${fmtDateShort(chosenDate)}${wxSlotHtml('ovs', code, chosenDate, 'mini')} → ${fmtDateShort(chosenEnd)}${wxSlotHtml('ovs', code, chosenEnd, 'mini')}</div>
          </div>
          <div style="text-align:right;flex:none;">
            <a id="liveFlightHeroPrice" href="${linkNaverFlights(code, chosenDate, chosenEnd)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:block;">
              ${heroMainHtml}
            </a>
          </div>
        </div>
        <div id="liveFlightSlot" data-d1="${chosenDate}" data-d2="${chosenEnd}" data-pax="${S.pax}"></div>
        ${subNoteTxt ? `<div style="margin-top:5px;font-size:10px;color:var(--muted);line-height:1.35;">※ ${subNoteTxt}</div>` : ''}
        ${noRouteAltHtml}
        ${exactTtang ? `<div style="margin-top:7px;padding:6px 9px;border-radius:10px;background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.3);font-size:11px;font-weight:800;color:#fb7185;">🔥 같은 날 땡처리 특가 (${esc((TTANG_DATA.meta?.at || '').slice(5, 16))} 기준): ${esc(exactTtang.dep_ko)}→${esc(c.name)} ${fmtWon(exactTtang.p)} (${exactTtang.s}석 · ${exactTtang.n}박)</div>` : ''}
        ${(() => {
          const tip = getCheapestTripTip('ovs', code, chosenDate, S.nights, S.pax);
          return (tip && (tip.date !== chosenDate || tip.nights !== S.nights)) ? `<button type="button" data-apply-trip="${esc(tip.date)}:${tip.nights}" style="margin-top:6px;width:100%;text-align:left;padding:5px 8px;border-radius:9px;border:1px solid rgba(16,185,129,.35);background:rgba(16,185,129,.1);color:#34d399;font-size:10.3px;font-weight:800;cursor:pointer;line-height:1.3;">${esc(tip.text)} <span style="opacity:.8;float:right;">적용</span></button>` : '';
        })()}
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:10px;">
          <a class="btn primary sm" href="${linkNaverFlights(code, chosenDate, chosenEnd)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">네이버 항공권 ↗</a>
          <a class="btn soft sm" href="${linkGoogleFlights(code, chosenDate, chosenEnd)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">구글 항공 ↗</a>
          <a class="btn sm" href="${linkKayak(code, chosenDate, chosenEnd)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">카약 ↗</a>
          <a class="btn sm" href="${linkSkyscanner(code, chosenDate, chosenEnd)}" target="_blank" rel="noopener noreferrer" style="justify-content:center;">스카이스캐너 ↗</a>
        </div>
        <div style="display:flex;gap:7px;margin-top:7px;">
          <button class="btn sm" id="btnAddOvsFlightPlan" style="flex:1;justify-content:center;" data-add-plan="${esc(JSON.stringify({ cat: 'flight', name: `${depFull} → ${c.name}(${c.airport}) 항공편`, note: addFlightNote, cost: addFlightCost, mapUrl: naverSearchUrl }))}" type="button">+ 일정에 담기</button>
          ${oi.cc && TICKET_GUIDE[oi.cc] ? `<button class="btn sm soft" data-ticket-guide="${esc(oi.cc)}" type="button">🎫 ${esc(c.country)} 교통 발권 요령</button>` : ''}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:8px;padding-top:7px;border-top:1px dashed var(--line);font-size:10px;color:var(--muted);line-height:1.35;">
          <span style="min-width:0;">🛡️ 앱 내 탐색은 캐시로 OTA 검색 이력이 쌓이지 않으며(리퍼러 차단), ${S.pax >= 2 ? '<strong>1인 기준</strong> 먼저 조회 후 인원을 늘리면 잔여 특가석 확인에 유리합니다.' : '결제 직전에만 시크릿 창에서 조회·비교하세요.'}</span>
          <button class="mini-btn" type="button" data-copy-url="${esc(linkNaverFlights(code, chosenDate, chosenEnd, 1))}" style="flex:none;white-space:nowrap;" title="네이버 항공권(1인 기준) 링크 복사 후 시크릿 탭에 붙여넣기">🕵️ 1인 링크 복사</button>
        </div>
      </div>

      ${renderQuantSignalCardHtml(code, chosenYm, chosenDate)}

      <!-- City-specific Verified-Seat Clearance Flights -->
      ${(() => {
        if (!pick.length) {
          return `
            <div class="card" style="margin-bottom:12px;padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12.5px;font-weight:800;">🔥 ${esc(c.name)} 땡처리 · 공동구매</span>
                <button class="btn sm" id="btnDetailGoTtang" type="button">전체 보기 →</button>
              </div>
              <div style="font-size:10.5px;color:var(--muted);margin-top:3px;">현재 자동 수집된 확정 잔여석이 없습니다. 위 항공권 예약 링크나 전체 보기에서 확인하세요.</div>
            </div>
          `;
        }
        return `
          <div class="card" style="margin-bottom:12px;border-color:color-mix(in srgb, #f43f5e 38%, var(--line));">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">
              <strong style="font-size:13.5px;">🔥 ${esc(c.name)} ${nearTtang.length ? `설정일(±3일) 땡처리 (${nearTtang.length}건)` : (cityReal.length ? `진짜 땡처리 (${cityReal.length}건)` : `공동구매 (${cityAll.length}건)`)}</strong>
              <button class="sec-link" id="btnDetailGoTtang" type="button">전체 보기 →</button>
            </div>
            <div class="item-list" style="gap:7px;">
              ${pick.map((d, idx) => renderTtangDealCard(d, true, idx)).join('')}
            </div>
          </div>
        `;
      })()}

      <!-- Skyscanner Heatmap Calendar -->
      <div class="card">
        <div class="chip-strip" style="margin-bottom:8px;">
          ${MONTHS.map((m) => `<button class="chip brand ${S.month === m ? 'active' : ''}" data-detail-month="${m}" type="button">${fmtMonthKo(m)}</button>`).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;">📅 ${fmtMonthKo(S.month)} 항공 운임 추이 달력</strong>
          ${fs.min ? `<span class="badge good">${latestLiveMd ? `${esc(latestLiveMd)} 수집 반영` : `${seedMd} 과거 참고`} · 최저 ${fmtWon(fs.min)}</span>` : `<a class="badge" href="${linkNaverFlights(code, d1, d2)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:var(--brand);">운임 미수집 · 실시간 검색 ↗</a>`}
        </div>
        <div class="cal-legend">
          <span class="legend-dot"><i style="background:var(--good);"></i>최저가일</span>
          <span class="legend-dot"><i style="background:var(--good-soft);border:1px solid var(--good);"></i>저렴 (하위25%)</span>
          <span class="legend-dot"><i style="background:var(--high-soft);border:1px solid var(--high);"></i>높음 (상위25%)</span>
          <span class="legend-dot"><i style="background:#f43f5e;"></i>한국 공휴일</span>
          ${!locUnsupported && oi.cc ? `<span class="legend-dot"><i style="background:#f59e0b;"></i>현지 공휴일</span>` : ''}
          <span class="legend-dot"><span style="font-size:11px;line-height:1;">☀️</span>예상 날씨(16일)</span>
        </div>
        <div class="cal-grid">
          <div class="cal-dow sun">일</div><div class="cal-dow">월</div><div class="cal-dow">화</div>
          <div class="cal-dow">수</div><div class="cal-dow">목</div><div class="cal-dow">금</div><div class="cal-dow sat">토</div>
          ${cells}
        </div>
        ${(krMonthHols.length || locMonthHols.length || locUnsupported) ? `
          <div style="margin-top:10px;font-size:11.5px;color:var(--muted);line-height:1.5;padding:8px 10px;border-radius:10px;background:var(--surface-pill);border:1px solid var(--line);">
            ${krMonthHols.length ? `<div><strong style="color:#f43f5e;">🇰🇷 한국 공휴일:</strong> ${krMonthHols.map((h) => `${Number(h.d.slice(8))}일 ${esc(h.n)}`).join(' · ')}</div>` : ''}
            ${locMonthHols.length ? `<div><strong style="color:#f59e0b;">🌏 현지 공휴일 (${esc(c.country)}):</strong> ${locMonthHols.map((h) => `${Number(h.d.slice(8))}일 ${esc(h.n)}`).join(' · ')} <span style="font-size:10.5px;">(혼잡·휴무 주의)</span></div>` : (locUnsupported ? `<div><strong>🌏 현지 공휴일:</strong> ${esc(c.country)} 공휴일 정보 미제공</div>` : '')}
          </div>
        ` : ''}
        <div class="notice" style="margin-top:12px;">
          출처: ${latestLiveMd ? `구글 항공 자동 수집(${esc(latestLiveMd)}, 3박 왕복 · 초록 테두리 ${liveMonthRows.length}일) · ` : ''}과거 캐시(${esc(D.meta?.at || '')}, ICN→${c.airport} 1인 왕복 · 지난 날짜 제외). 달력 날짜를 누르면 위 실시간 예약 버튼 날짜가 즉시 바뀝니다.
        </div>
      </div>
    `;
  }

  function formatLocalClock(tz) {
    try {
      return new Intl.DateTimeFormat('ko-KR', { timeZone: tz, month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    } catch (_) {
      return '확인 불가';
    }
  }

  function renderDomWeatherTab(key) {
    const dc = DOM_COORDS[key];
    return `
      <div id="liveWeatherBox" class="card" style="margin-bottom:12px;">
        <div style="font-size:13px;color:var(--muted);">🌤 ${esc(key)} 실시간 날씨·미세먼지·5일 예보를 불러오는 중...</div>
      </div>
      <p class="sec-sub" style="margin:0;font-size:11px;">
        출처: 기상 예보 · 대기질${dc && dc.marine ? ' · 해상(파고·수온)' : ''} · 미세먼지 등급은 대한민국 환경부 기준(PM10/PM2.5).
      </p>
    `;
  }

  function renderOvsClimateTab(code, c) {
    const curIdx = monthIdx(S.month);
    const maxT = Math.max(...c.tmax, 35);
    const cl = getCityClimate(code, S.month);
    const idealMonths = c.tmax.map((t, i) => (t >= 18 && t <= 34 && c.rain[i] <= 150 ? `${i + 1}월` : null)).filter(Boolean);
    const oi = OVS_INFO[code];
    const diffTxt = oi ? (oi.diffH === 0 ? '한국과 동일' : `한국보다 ${Math.abs(oi.diffH)}시간 느림`) : '';
    const infoCard = oi ? `
      <div class="card" style="margin-bottom:14px;">
        <div style="font-size:13.5px;font-weight:900;margin-bottom:8px;">🧳 ${esc(c.name)} 현지 필수 정보</div>
        <div class="wx-metrics" style="margin-bottom:0;">
          <div class="wx-metric"><small>🕐 현재 현지시각 (${esc(diffTxt)})</small><strong>${esc(formatLocalClock(oi.tz))}</strong></div>
          <div class="wx-metric"><small>🔌 전압 · 플러그</small><strong>${esc(oi.volt)}</strong></div>
          <div class="wx-metric"><small>✈ 직항 비행 (인천 기준 참고)</small><strong>${esc(oi.flight)}</strong></div>
          <div class="wx-metric"><small>🚨 현지 긴급전화</small><strong>${esc(oi.emg)}</strong></div>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:7px;">외교부 영사콜센터 (24시간): <strong>+82-2-3210-0404</strong></div>
      </div>
    ` : '';

    return `
      <div id="liveWeatherBox" class="card" style="margin-bottom:14px;">
        <div style="font-size:13px;color:var(--muted);">🌤 실시간 현지 날씨·미세먼지·5일 예보를 불러오는 중...</div>
      </div>
      ${infoCard}

      <div class="card" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <div style="font-size:12px;color:var(--muted);font-weight:700;">${fmtMonthKo(S.month)} 평년 날씨 요약</div>
            <div style="font-size:20px;font-weight:900;margin-top:2px;">최고 ${cl.tmax}°C · 강수량 ${cl.rain}mm</div>
          </div>
          ${cl.ideal ? `<span class="badge good" style="font-size:13px;padding:6px 10px;">☀ 여행 최적기</span>` : `<span class="badge warn" style="font-size:13px;padding:6px 10px;">계절 참고</span>`}
        </div>
        <div class="notice" style="margin-top:10px;"><strong>옷차림·여행 팁:</strong> ${esc(cl.tip)}</div>
        <div style="margin-top:10px;font-size:13px;">
          <strong>연중 추천 월(18~34℃ &amp; ≤150mm):</strong>
          ${idealMonths.length ? idealMonths.map((m) => `<span class="badge good" style="margin:2px;">${m}</span>`).join('') : '<span class="badge">해당 없음</span>'}
        </div>
      </div>

      <div class="card">
        <strong style="font-size:15px;">12개월 평년 최고기온 추이 (°C)</strong>
        <div class="climate-bars">
          ${c.tmax.map((t, i) => {
            const h = Math.max(12, Math.round(((t + 5) / (maxT + 5)) * 100));
            const ideal = t >= 18 && t <= 34 && c.rain[i] <= 150;
            return `
              <div class="clim-col" title="${i + 1}월: 최고 ${t}°C / 강수 ${c.rain[i]}mm">
                <span class="clim-temp">${t}°</span>
                <div class="clim-bar ${ideal ? 'ideal' : ''} ${i === curIdx ? 'active-mo' : ''}" style="height:${h}%"></div>
                <span class="clim-mo">${i + 1}월</span>
              </div>
            `;
          }).join('')}
        </div>
        <div style="overflow-x:auto;margin-top:10px;">
          <table class="cmp-table" style="font-size:12px;">
            <tr><th>월</th>${Array.from({ length: 12 }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr>
            <tr><td>강수(mm)</td>${c.rain.map((r) => `<td style="color:${r > 150 ? 'var(--high)' : 'var(--ink-2)'};">${Math.round(r)}</td>`).join('')}</tr>
          </table>
        </div>
        <div class="notice" style="margin-top:12px;">출처: ${esc(c.source)}</div>
      </div>
    `;
  }

  function bucketOvsHotels(hotels) {
    const list = [...(hotels || [])];
    const luxRe = /intercontinental|imperial hotel|autograph|vignette|ritz|four seasons|park hyatt|grand hyatt|mandarin|conrad|waldorf|st\.?\s*regis|peninsula|shangri-la|palais de chine|centara grand|chatrium|the grand hotel/i;
    const unqRe = /resort|boutique|apart|spa|ryokan|onsen|villa|lively|muzik|yotel|groove/i;
    const used = new Set();
    const keyOf = (h) => h.key || h.name;
    const targetLux = list.length >= 20 ? Math.min(9, Math.round(list.length * 0.28)) : (list.length >= 12 ? Math.min(6, Math.round(list.length * 0.28)) : (list.length >= 6 ? 2 : (list.length >= 3 ? 1 : 0)));
    const byPriceDesc = [...list].sort((a, b) => (b.min_usd || 0) - (a.min_usd || 0));
    const luxList = [];
    for (const h of byPriceDesc) {
      if (luxList.length >= Math.max(3, targetLux)) break;
      if (h.tier === 'luxury' || luxRe.test(h.name || '')) {
        luxList.push(h);
        used.add(keyOf(h));
      }
    }
    for (const h of byPriceDesc) {
      if (luxList.length >= targetLux) break;
      if (!used.has(keyOf(h))) { luxList.push(h); used.add(keyOf(h)); }
    }
    luxList.sort((a, b) => (b.min_usd || 0) - (a.min_usd || 0));

    const rem1 = list.filter((h) => !used.has(keyOf(h)));
    const byPriceAsc = [...rem1].sort((a, b) => (b.tier === 'value' ? 1 : 0) - (a.tier === 'value' ? 1 : 0) || (a.min_usd || 9e9) - (b.min_usd || 9e9));
    const targetVal = list.length >= 20 ? Math.min(11, Math.round(rem1.length * 0.48)) : (list.length >= 12 ? Math.min(7, Math.round(rem1.length * 0.45)) : Math.min(3, Math.ceil(rem1.length / 2)));
    const valList = [];
    for (const h of byPriceAsc) {
      if (valList.length >= targetVal) break;
      valList.push(h);
      used.add(keyOf(h));
    }
    valList.sort((a, b) => (a.min_usd || 9e9) - (b.min_usd || 9e9));

    const uniqList = list.filter((h) => !used.has(keyOf(h))).sort((a, b) => {
      const au = unqRe.test(`${a.type || ''} ${a.name || ''}`) ? 1 : 0;
      const bu = unqRe.test(`${b.type || ''} ${b.name || ''}`) ? 1 : 0;
      return bu - au || (Number(b.rating) || 0) - (Number(a.rating) || 0) || (b.reviews || 0) - (a.reviews || 0);
    });
    return { luxList, valList, uniqList, unqRe };
  }

  function renderOvsStayTab(code, c) {
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const hotels = OVS_HOTELS[code] || [];
    const jpList = (D.jp && D.jp[code] && Array.isArray(D.jp[code].L)) ? D.jp[code].L : [];
    const usdKrw = FX.rates.KRW || 1340.71;
    const cost = OVS_COSTS[code] || {};
    const { luxList, valList, uniqList, unqRe } = bucketOvsHotels(hotels);
    const curTier = S.ovsStayTier || 'all';
    const fLux = luxList;
    const fVal = valList;
    const fUniq = uniqList;
    const sampleIn = OVS_HOTELS_META.chk_in || '';
    const sampleOut = OVS_HOTELS_META.chk_out || '';
    const xotMd = fmtShortMd((OVS_HOTELS_META.collected_at || '').slice(0, 10)) || '12/17';
    const seedMd = fmtShortMd((D.meta?.at || '').slice(0, 10)) || '12/04';
    const sampleMd = (sampleIn && sampleOut) ? `${fmtShortMd(sampleIn)}~${fmtShortMd(sampleOut)}` : '';
    const shortRange = `${fmtDateShort(d1).replace(/\([^)]*\)/, '')}~${fmtDateShort(d2).replace(/\([^)]*\)/, '')}`;
    const metaSub = `TripAdvisor · 확인 ${xotMd}${sampleMd ? ` (표본 ${sampleMd} · 세전)` : ''}`;
    const ovsThemeCounts = new Map();
    for (const h of hotels) for (const t of inferStayThemesJs(h, false, code)) ovsThemeCounts.set(t, (ovsThemeCounts.get(t) || 0) + 1);

    const renderOvsCard = (h, kind, idx = 0) => {
      const perNight = Math.round((h.min_usd * usdKrw) / 100) * 100;
      const lastH = getLastKnownHotelPrice(h.name);
      const px = buildOvsPriceContext(h, d1, d2, { sampleIn, sampleOut, sampleMd, xotMd, perNight, lastH });
      const bkU = linkBooking(`${h.name}`, d1, d2, S.pax);
      const trU = linkTripCom(`${h.name} ${c.name}`, d1, d2, S.pax);
      const taU = safeHttpUrl(h.ta_url);
      const hKey = getStayHotelKey(h);
      const pid = `xhotel_${code}_${h.key}`;
      const savedP = isPlaceSaved(pid);
      const isUnqStyle = unqRe.test(`${h.type || ''} ${h.name || ''}`);
      const borderCol = kind === 'luxury' ? '#b45309' : (kind === 'unique' ? '#7c3aed' : '#10b981');
      const badgeHtml = kind === 'luxury'
        ? '<span class="badge gold" style="margin-right:5px;">💎 고오오급</span>'
        : (kind === 'value'
          ? `<span class="badge good" style="margin-right:5px;">💰 가성비 ${idx + 1}</span>`
          : `<span class="badge brand" style="margin-right:5px;">${isUnqStyle ? '✨ 이색·감성' : '⭐ 인기·고평점'}</span>`);
      const otaLine = (h.otas || []).slice(0, 3).map((o) => `${esc(o.ota)} 약 ${fmtMan(Math.round((o.usd * usdKrw) / 100) * 100)}`).join(' · ');
      const themes = inferStayThemesJs(h, false, code);
      const vPayload = esc(JSON.stringify({ name: h.name, yeogiId: '', hotelKey: hKey, taUrl: taU, tier: kind }));
      return `
        <div class="place-card" data-live-hname="${esc(h.name)}" data-verify-stay="${vPayload}" data-v-exact="${px.exactFlag ? '1' : '0'}" style="border-left:3.5px solid ${borderCol};">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            ${h.image ? `<img class="hotel-row-img" src="${esc(h.image)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
            <div style="flex:1;min-width:0;">
              <div class="place-top">
                <div style="min-width:0;">
                  <div class="place-name">${badgeHtml}<a href="${esc(taU || bkU)}" target="_blank" rel="noopener noreferrer">${esc(h.name)}</a></div>
                  <div class="meta-row" style="margin-top:4px;">
                    <span class="badge gold">★ ${Number(h.rating).toFixed(1)}</span>
                    <span class="badge">후기 ${Number(h.reviews).toLocaleString()}</span>
                    ${stayThemeTagsHtml(themes)}
                  </div>
                </div>
                <a class="place-price ${px.cls}" href="${esc(taU || bkU)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">
                  ${px.html}
                </a>
              </div>
              <div class="v-meta-slot">${otaLine ? `<div class="v-room-line">${px.exactFlag ? '확인' : '참고'} ${sampleMd ? `(${esc(sampleMd)} 세전)` : ''}: ${otaLine}</div>` : ''}</div>
              <div class="v-split-slot"></div>
            </div>
          </div>
          <div class="place-actions">
            <button class="btn sm primary" data-plan-stay="${esc(JSON.stringify({ tp: 'ovs', id: code, name: h.name, perNight: px.dispPn, area: c.name, ota: px.otaLbl, tier: kind, url: taU || bkU, yeogiId: '', hotelKey: hKey, taUrl: taU }))}" type="button">✨ 이 숙소로 일정</button>
            <a class="btn sm soft" href="${bkU}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
            <a class="btn sm" href="${trU}" target="_blank" rel="noopener noreferrer">Trip.com ↗</a>
            ${taU ? `<a class="btn sm" href="${esc(taU)}" target="_blank" rel="noopener noreferrer">전 OTA 비교 ↗</a>` : ''}
            <button class="btn sm" data-add-plan="${esc(JSON.stringify({ cat: 'stay', name: h.name, note: `${c.name} · 1박 약 ${fmtMan(px.dispPn)} (${px.otaLbl})`, cost: Math.round((px.dispPn * S.nights) / Math.max(S.pax, 1)), mapUrl: taU || bkU }))}" type="button">+ 담기</button>
            <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: '해외숙소', name: h.name, city: c.name, url: taU || bkU }))}" type="button">${savedP ? '♥' : '♡'}</button>
          </div>
        </div>
      `;
    };

    let hotelsHtml = '';
    if (hotels.length) {
      const isOvsFiltered = curTier !== 'all';
      const ovsLiveSlot = `<div id="liveHotelSlot" data-d1="${d1}" data-d2="${d2}" data-pax="${S.pax}"></div>`;
      hotelsHtml += `
        <div id="stayVerifyBanner"></div>
        <div class="chip-strip" style="margin-bottom:7px;">
          <button class="chip brand ${curTier === 'all' ? 'active' : ''}" data-ovsstaytier="all" type="button">전체 (${hotels.length})</button>
          <button class="chip ${curTier === 'luxury' ? 'active' : ''}" data-ovsstaytier="luxury" type="button" style="${curTier === 'luxury' ? 'background:#d97706;border-color:#d97706;color:#fff;' : ''}">💎 고오오급 (${fLux.length})</button>
          <button class="chip ${curTier === 'value' ? 'active' : ''}" data-ovsstaytier="value" type="button" style="${curTier === 'value' ? 'background:#10b981;border-color:#10b981;color:#fff;' : ''}">💰 가성비 (${fVal.length})</button>
          <button class="chip brand ${curTier === 'unique' ? 'active' : ''}" data-ovsstaytier="unique" type="button">✨ 이색·고평점 (${fUniq.length})</button>
        </div>
        ${!isOvsFiltered ? ovsLiveSlot : ''}
      `;
      if (curTier === 'all' || curTier === 'luxury') {
        hotelsHtml += `
          <div class="sec-head" style="margin-top:4px;">
            <div>
              <h3 style="margin:0;font-size:15.5px;font-weight:800;">💎 1. 고오오급 (상위 가격대 · 프리미엄)</h3>
              <p class="sec-sub">${metaSub}</p>
            </div>
          </div>
          <div class="item-list" style="margin-bottom:14px;">
            ${fLux.length ? fLux.map((h, i) => renderOvsCard(h, 'luxury', i)).join('') : '<div class="notice">등록된 프리미엄 숙소가 없습니다.</div>'}
          </div>
        `;
      }
      if (curTier === 'all' || curTier === 'value') {
        hotelsHtml += `
          <div class="sec-head" style="margin-top:4px;">
            <div>
              <h3 style="margin:0;font-size:15.5px;font-weight:800;">💰 2. 가성비 (실속 · 최저가순)</h3>
              ${curTier === 'value' ? `<p class="sec-sub">${metaSub}</p>` : ''}
            </div>
          </div>
          <div class="item-list" style="margin-bottom:14px;">
            ${fVal.length ? fVal.map((h, i) => renderOvsCard(h, 'value', i)).join('') : '<div class="notice">등록된 가성비 숙소가 없습니다.</div>'}
          </div>
        `;
      }
      if (curTier === 'all' || curTier === 'unique') {
        hotelsHtml += `
          <div class="sec-head" style="margin-top:4px;">
            <div>
              <h3 style="margin:0;font-size:15.5px;font-weight:800;">✨ 3. 이색 · 고평점 (부티크 · 리조트 · 인기)</h3>
              ${curTier === 'unique' ? `<p class="sec-sub">${metaSub}</p>` : ''}
            </div>
          </div>
          <div class="item-list" style="margin-bottom:14px;">
            ${fUniq.length ? fUniq.map((h, i) => renderOvsCard(h, 'unique', i)).join('') : '<div class="notice">등록된 이색·고평점 숙소가 없습니다.</div>'}
          </div>
        `;
      }
      hotelsHtml += `<div style="font-size:10px;color:var(--muted);margin:-6px 0 12px;">※ 선택일과 일치하는 검증가만 강조 표기되며, 다른 날짜 표본은 '참고'로만 표시됩니다. 최종 세금·예약 가능 여부는 OTA 결제 화면 기준입니다.</div>`;
      if (isOvsFiltered) hotelsHtml += ovsLiveSlot;
    } else {
      hotelsHtml = `<div id="liveHotelSlot" data-d1="${d1}" data-d2="${d2}" data-pax="${S.pax}"></div><div class="notice">수집된 호텔 목록이 없어 위 글로벌 OTA 버튼으로 검색해 주세요.</div>`;
    }

    return `
      <div class="card" style="margin-bottom:10px;">
        <div style="font-size:15px;font-weight:800;margin-bottom:3px;">🌐 ${esc(c.name)} 숙소 검색 (${hotels.length}곳)</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">🗓️ ${fmtDateShort(d1)} ~ ${fmtDateShort(d2)} (${S.nights}박 ${S.nights + 1}일 · 성인 ${S.pax}명 · 객실 ${Math.ceil(S.pax / 2)}실)</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <a class="btn primary sm" href="${linkBooking(c.name, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">Booking.com ↗</a>
          <a class="btn soft sm" href="${linkTripCom(c.name, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">Trip.com ↗</a>
          <a class="btn sm" href="${linkAirbnb(c.name, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">Airbnb ↗</a>
          <a class="btn sm" href="${linkGoogleHotels(c.name + ' hotels', d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">Google 호텔 ↗</a>
        </div>
      </div>

      ${cost.airport_note ? `
        <div class="notice" style="margin-bottom:12px;">
          <strong>🚇 현지 교통비 참고(1인):</strong> ${esc(cost.airport_note)} (약 ${fmtWon(cost.airport_rt_krw)}) · ${esc(cost.daily_note)} (약 ${fmtWon(cost.daily_krw)}/일) → <strong>${S.nights}박 ${S.nights + 1}일 총 약 ${fmtWon((cost.airport_rt_krw || 0) + (cost.daily_krw || 0) * (S.nights + 1))}</strong>
        </div>
      ` : ''}

      ${renderLocationArbitrageHtml(code, S.nights, S.pax, d1)}

      ${hotelsHtml}

      ${jpList.length ? `
        <details style="margin-top:8px;">
          <summary style="cursor:pointer;font-size:13.5px;font-weight:800;color:var(--muted);padding:8px 0;">추가: 라쿠텐 트래블 수집 숙소 보기 (${jpList.length}곳)</summary>
          <div class="item-list" style="margin-top:8px;">
            ${jpList.map((st) => {
              const lastH = getLastKnownHotelPrice(st.name);
              const px = renderStayPriceInfo({
                d1, d2, nights: S.nights,
                exactYeogi: null, exactYeogiMd: '',
                exactSerp: (lastH && lastH.d1 === d1 && lastH.d2 === d2 && lastH.pn > 0) ? lastH : null,
                exactXot: null,
                samplePn: lastH?.pn || Number(st.price_per_night) || 0,
                sampleLbl: lastH ? ((lastH.d1 && lastH.d2) ? fmtWinMd(lastH.d1, lastH.d2) : `확인 ${lastH.at}`) : `라쿠텐 ${seedMd}`,
                sampleTaxIncl: !!lastH?.taxIncl,
              });
              const jpBk = linkBooking(st.name + ' ' + c.name, d1, d2);
              return `
              <div class="place-card" data-live-hname="${esc(st.name)}" data-v-exact="${px.exactFlag ? '1' : '0'}">
                <div class="place-top">
                  <div>
                    <div class="place-name"><a href="${esc(jpBk)}" target="_blank" rel="noopener noreferrer">${esc(st.name)}</a></div>
                    <div class="meta-row" style="margin-top:5px;">
                      ${st.rating > 0 ? `<span class="badge gold">★ ${st.rating.toFixed(2)}</span>` : `<span class="badge">평점 미표기</span>`}
                      <span class="badge">후기 ${st.reviews || 0}건</span>
                      ${st.price_jpy ? `<span class="badge">¥${Number(st.price_jpy).toLocaleString()}</span>` : ''}
                    </div>
                  </div>
                  <a class="place-price ${px.cls}" href="${esc(jpBk)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">
                    ${px.html}
                  </a>
                </div>
                <div class="place-actions">
                  <button class="btn sm primary" data-plan-stay="${esc(JSON.stringify({ tp: 'ovs', id: code, name: st.name, perNight: px.dispPn, area: c.name, ota: px.otaLbl, tier: 'value', url: jpBk }))}" type="button">✨ 이 숙소로 일정</button>
                  <a class="btn sm" href="${esc(jpBk)}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
                  <button class="btn sm soft" data-add-plan="${esc(JSON.stringify({ cat: 'stay', name: st.name, note: `${c.name} · 1박 약 ${fmtMan(px.dispPn)} (${px.otaLbl})`, cost: Math.round((px.dispPn * S.nights) / Math.max(S.pax, 1)), mapUrl: jpBk }))}" type="button">+ 담기</button>
                </div>
              </div>
              `;
            }).join('')}
          </div>
        </details>
      ` : ''}
    `;
  }

  function renderOvsActTab(code, c) {
    const allSpots = OVS_SPOTS_DATA[code] || [];
    const cats = ['전체', ...Array.from(new Set(allSpots.map((s) => s.cat).filter(Boolean)))];
    if (!cats.includes(S.ovsSpotCat)) S.ovsSpotCat = '전체';
    const filtered = S.ovsSpotCat === '전체' ? allSpots : allSpots.filter((s) => s.cat === S.ovsSpotCat);

    return `
      <p class="sec-sub" style="margin:0 0 8px;">입장료·운영시간은 수시 변동되므로 구글맵·클룩에서 최종 확인하세요.</p>
      <div id="liveOvsPlacesSpotSlot"></div>
      <div id="liveOvsEventsSlot"></div>
      <div class="chip-strip" style="margin-bottom:12px;">
        ${cats.map((ct) => `<button class="chip brand ${S.ovsSpotCat === ct ? 'active' : ''}" data-ovsspotcat="${esc(ct)}" type="button">${esc(ct)}</button>`).join('')}
      </div>
      <div class="item-list" style="margin-bottom:14px;">
        ${filtered.length ? filtered.map((sp, i) => {
          const mapU = linkGoogleMap(`${sp.name} ${c.name}`);
          const klookU = linkKlook(`${c.name} ${sp.name}`);
          const pid = `ovsspot_${code}_${sp.name}`;
          const savedP = isPlaceSaved(pid);
          return `
            <div class="place-card">
              <div class="place-top">
                <div style="min-width:0;">
                  <div class="place-name"><span class="badge brand" style="margin-right:5px;">${i + 1}</span>${esc(sp.name)}</div>
                  <div class="place-loc">📍 ${esc(sp.area || c.name)}</div>
                  <div class="meta-row" style="margin-top:5px;">
                    <span class="badge">${esc(sp.cat)}</span>
                    ${sp.best ? `<span class="badge good">🕐 추천: ${esc(sp.best)}</span>` : ''}
                  </div>
                </div>
              </div>
              <div style="font-size:13px;color:var(--ink-2);line-height:1.5;">
                <div>${esc(sp.desc)}</div>
                ${sp.tip ? `<div style="margin-top:3px;color:var(--muted);font-size:12px;">💡 ${esc(sp.tip)}</div>` : ''}
              </div>
              <div class="place-actions">
                <a class="btn sm primary" href="${mapU}" target="_blank" rel="noopener noreferrer">🗺 구글맵</a>
                <a class="btn sm soft" href="${klookU}" target="_blank" rel="noopener noreferrer">🎟 투어·티켓 ↗</a>
                <button class="btn sm" data-add-plan="${esc(JSON.stringify({ cat: 'act', name: sp.name, note: `${sp.area} · ${sp.desc}`, mapUrl: mapU }))}" type="button">+ 일정</button>
                <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: '해외명소', name: sp.name, city: c.name, url: mapU }))}" type="button">${savedP ? '♥' : '♡'}</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="notice">해당 카테고리의 즐길거리가 없습니다.</div>`}
      </div>
      <div class="card">
        <div style="font-size:14px;font-weight:800;margin-bottom:8px;">더 많은 ${esc(c.name)} 액티비티·패스 찾기</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
          <a class="btn sm soft" href="${linkKlook(c.name)}" target="_blank" rel="noopener noreferrer">🎟 클룩 전체 투어 ↗</a>
          <a class="btn sm" href="${linkGoogleMap(c.name + ' things to do')}" target="_blank" rel="noopener noreferrer">🗺 구글맵 명소 ↗</a>
        </div>
      </div>
    `;
  }

  function renderOvsGuideTab(code, c) {
    const rawFoods = (D.ovs_food && D.ovs_food[code]) || [];
    const allFoods = rawFoods.map((f, idx) => ({
      ...f,
      _idx: idx,
      _cuisine: inferFoodCuisine(f),
      _tier: classifyFoodTier(f),
      _rt: (() => { const m = String(f.rating || '').match(/[0-9]+(?:\.[0-9]+)?/); return m ? Number(m[0]) : 0; })(),
      _blob: `${c.name} ${c.country} ${f.name} ${f.local || ''} ${f.menu || ''} ${f.area || ''} ${f.award || ''} ${f.cat || ''} ${f.tip || ''}`.toLowerCase(),
    }));
    const hasMichelin = allFoods.some((f) => (f.award || '').includes('미슐랭'));
    const rawCats = Array.from(new Set(allFoods.map((f) => f.cat).filter(Boolean)));
    const cats = ['전체', ...(hasMichelin ? ['⭐ 미슐랭'] : []), ...rawCats];
    const areaCounts = new Map();
    for (const f of allFoods) {
      const a0 = String(f.area || '').split(/[·,/]/)[0].trim();
      if (a0 && a0.length >= 2 && a0.length <= 14) areaCounts.set(a0, (areaCounts.get(a0) || 0) + 1);
    }
    const areas = [...areaCounts.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);

    const filterOvs = (qv) => {
      const { tokens } = tokenizeSearchQuery(qv);
      return allFoods.filter((f) => {
        if (S.ovsFoodCat === '⭐ 미슐랭' && !(f.award || '').includes('미슐랭')) return false;
        else if (S.ovsFoodCat !== '전체' && S.ovsFoodCat !== '⭐ 미슐랭' && f.cat !== S.ovsFoodCat) return false;
        if (S.detailFoodCuisine !== 'all' && f._cuisine !== S.detailFoodCuisine) return false;
        if (S.detailFoodPrice !== 'all' && String(f._tier) !== S.detailFoodPrice) return false;
        if (S.detailFoodArea !== 'all' && !String(f.area || '').includes(S.detailFoodArea)) return false;
        if (tokens.length && !matchesSearchTokens(f._blob, tokens)) return false;
        return true;
      }).sort((a, b) => {
        if (S.detailFoodSort === 'rating') return b._rt - a._rt || a._idx - b._idx;
        if (S.detailFoodSort === 'price') return a._tier - b._tier || a._idx - b._idx;
        return a._idx - b._idx;
      });
    };
    const renderCards = (list, qv) => {
      if (!list.length) {
        return `<div class="notice">조건에 맞는 맛집이 없습니다. <a href="${linkGoogleMap(`${c.name} ${qv || ''} best restaurants`)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);font-weight:700;">구글맵에서 상세 검색 ↗</a></div>`;
      }
      return list.map((f) => {
        const mapUrl = linkGoogleMap(f.q || `${f.name} ${c.name}`);
        const pid = `ovsfood_${code}_${f.name}`;
        const savedP = isPlaceSaved(pid);
        const isMich = (f.award || '').includes('미슐랭');
        const hasNumRating = /^[0-9]/.test(String(f.rating || ''));
        const isHi = S.detail?.hiFood && S.detail.hiFood === f.name;
        return `
          <div class="place-card ${isHi ? 'is-food-hi' : ''}" data-food-name="${esc(f.name)}">
            <div class="place-top">
              <div style="min-width:0;">
                <div class="place-name">${esc(f.name)}</div>
                <div class="place-loc">${esc(f.local || '')} · 📍 ${esc(f.area || c.name)}</div>
                <div class="meta-row" style="margin-top:6px;">
                  ${hasNumRating ? `<span class="badge gold">★ 구글 ${esc(f.rating)}</span>` : ''}
                  ${f.award ? `<span class="badge ${isMich ? 'coral' : 'brand'}">${isMich ? '⭐ ' : ''}${esc(f.award)}</span>` : ''}
                  <span class="badge">${esc(f.cat)}</span>
                  <span class="badge">${esc(FOOD_CUISINE_MAP.get(f._cuisine) || '')}</span>
                  ${crowdBadgeHtml('food', `${f.name} ${f.cat || ''} ${f.menu || ''}`, { isOvs: true, diffH: (OVS_INFO[code] && OVS_INFO[code].diffH) || 0, cc: (OVS_INFO[code] && OVS_INFO[code].cc) || '' })}
                </div>
              </div>
            </div>
            <div style="font-size:13.5px;color:var(--ink-2);line-height:1.5;">
              <div><strong>🍽 대표 메뉴:</strong> ${esc(f.menu)} <span class="food-cost-tag" style="margin-left:4px;">인당 ${esc(getMealCostRange('ovs', code, f._tier))} (추정)</span></div>
              ${f.tip ? `<div style="margin-top:3px;color:var(--muted);font-size:12.5px;">💡 ${esc(f.tip)}</div>` : ''}
            </div>
            <div class="place-actions">
              <a class="btn sm primary" href="${mapUrl}" target="_blank" rel="noopener noreferrer">🗺 구글맵 리뷰·길찾기</a>
              <button class="btn sm soft" data-add-plan="${esc(JSON.stringify({ cat: 'food', name: f.name, note: `${f.area} · ${f.menu}`, mapUrl }))}" type="button">+ 일정 담기</button>
              <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: '해외맛집', name: f.name, city: c.name, url: mapUrl }))}" type="button">${savedP ? '♥ 찜됨' : '♡ 찜'}</button>
            </div>
          </div>
        `;
      }).join('');
    };
    window.__OVS_FOOD_RENDER = (qv) => {
      const wrap = $('#ovsFoodListWrap');
      if (!wrap) return;
      wrap.innerHTML = renderCards(filterOvs(qv), qv);
      wrap.querySelectorAll('[data-add-plan]').forEach((b) => { b.onclick = () => openAddToPlanModal(JSON.parse(b.dataset.addPlan)); });
      wrap.querySelectorAll('[data-save-place]').forEach((b) => { b.onclick = () => toggleSavePlace(JSON.parse(b.dataset.savePlace)); });
    };
    const filtered = filterOvs(S.detailFoodQ || '');
    const verifiedAt = D.ovs_food_meta?.verified_at || '2026-12-16';

    return `
      <p class="sec-sub" style="margin:0 0 8px;">Google Maps 리뷰 평점 범위 · 미슐랭 가이드 교차 검증 (${esc(verifiedAt)})</p>
      ${allFoods.length ? `
        ${renderFoodFilterBarHtml({ scope: 'ovs', cityName: c.name, isDom: false, items: allFoods, q: S.detailFoodQ || '', cuisine: S.detailFoodCuisine || 'all', price: S.detailFoodPrice || 'all', area: S.detailFoodArea || 'all', sort: S.detailFoodSort || 'rec', areas, quickKws: CITY_FOOD_QUICK_KW[code] || [] })}
        ${cats.length > 2 && allFoods.length >= 10 ? `
          <div class="chip-strip" style="margin-bottom:10px;">
            ${cats.map((ct) => `<button class="chip brand ${S.ovsFoodCat === ct ? 'active' : ''}" data-ovsfoodcat="${esc(ct)}" type="button">${esc(ct)}</button>`).join('')}
          </div>
        ` : ''}
        <div class="item-list" id="ovsFoodListWrap" style="margin-bottom:14px;">
          ${renderCards(filtered, S.detailFoodQ || '')}
        </div>
      ` : ''}
      <div id="liveOvsPlacesFoodSlot" style="margin-bottom:12px;"></div>

      <div class="card">
        <h3 style="margin:0 0 6px;font-size:15.5px;font-weight:800;">🗺 ${esc(c.name)} 추가 현지 탐색</h3>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--muted);">리스트 외 주변 카페·관광명소·쇼핑 스팟을 구글맵에서 실시간으로 찾아보세요.</p>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <a class="btn soft sm" href="${linkGoogleMap(c.name + ' best restaurants')}" target="_blank" rel="noopener noreferrer">🍜 구글맵 인기 맛집</a>
          <a class="btn soft sm" href="${linkGoogleMap(c.name + ' tourist attractions')}" target="_blank" rel="noopener noreferrer">📸 주요 관광명소</a>
          <a class="btn sm" href="${linkGoogleMap(c.name + ' best cafe')}" target="_blank" rel="noopener noreferrer">☕ 인기 카페</a>
          <a class="btn sm" href="${linkGoogleMap(c.name + ' shopping')}" target="_blank" rel="noopener noreferrer">🛍 쇼핑 스팟</a>
        </div>
        <button class="btn primary full sm" style="margin-top:10px;" data-add-plan="${esc(JSON.stringify({ cat: 'act', name: `${c.name} 자유 일정`, note: c.tagline, mapUrl: linkGoogleMap(c.name) }))}" type="button">+ ${esc(c.name)} 자유 일정 직접 추가</button>
      </div>
    `;
  }

  function renderDomStayTab(key, stays) {
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const ext = getDomesticThemedExtras(key);
    const has9 = stays.some((x) => (x.rating || 0) >= 9.0);
    const cur = getDomesticStayCurated(key);
    const seenKeys = new Set();
    const dedup = (arr) => arr.filter((x) => {
      const k = x.hotel_key || x.key || normHotelName(x.name).strict;
      if (!k || seenKeys.has(k)) return false;
      seenKeys.add(k);
      return true;
    });
    const allLux = dedup([...(cur.luxury || []), ...ext.luxury]);
    const allUniq = dedup([...(cur.unique || []), ...ext.unique]);
    const allVal = dedup([...sortDomesticStays(stays, S.staySort), ...ext.value]);
    const allCombined = [...allLux, ...allVal, ...allUniq];
    const domThemeCounts = new Map();
    for (const st of allCombined) for (const t of inferStayThemesJs(st, true, key)) domThemeCounts.set(t, (domThemeCounts.get(t) || 0) + 1);
    const luxList = allLux;
    const sorted = allVal;
    const uniqList = allUniq;
    const filteredTotal = luxList.length + sorted.length + uniqList.length;

    const shortRange = `${fmtDateShort(d1).replace(/\([^)]*\)/, '')}~${fmtDateShort(d2).replace(/\([^)]*\)/, '')}`;
    const xIn = DOM_LIVE.meta?.chk_in || '';
    const xOut = DOM_LIVE.meta?.chk_out || '';
    const xotMd = fmtShortMd((DOM_LIVE.meta?.collected_at || '').slice(0, 10)) || '12/17';
    const xSampleMd = (xIn && xOut) ? `${fmtShortMd(xIn)}~${fmtShortMd(xOut)}` : '';
    const seedCi = D.meta?.ci || '';
    const seedMd = fmtShortMd((D.meta?.at || '').slice(0, 10)) || '12/04';

    const renderCuratedCard = (st, kind) => {
      const isLux = kind === 'luxury';
      const bkUrl = linkBooking(`${st.name}`, d1, d2, S.pax);
      const yb = getYeogiBookingInfo(st, d1, d2, S.pax);
      const taU = safeHttpUrl(st.ta_url);
      const pid = `domcur_${kind}_${key}_${st.name}`;
      const savedP = isPlaceSaved(pid);
      const rate = getDomCuratedRate(st);
      const lastH = getLastKnownHotelPrice(st.name);
      const { ys, px } = buildDomPriceContext(st, d1, d2, S.pax, { xIn, xOut, xotMd, xSampleMd, seedCi, seedMd, rate, lastH });
      const themes = inferStayThemesJs(st, true, key);
      const vPayload = esc(JSON.stringify({ name: st.name, yeogiId: yb.id, hotelKey: getStayHotelKey(st), taUrl: taU, tier: kind }));
      const rmLine = ys.exact ? fmtYeogiRoomLine(ys.exact) : '';
      return `
        <div class="place-card" data-live-hname="${esc(st.name)}" data-verify-stay="${vPayload}" data-v-exact="${px.exactFlag ? '1' : '0'}" data-v-sold="${px.soldOut ? '1' : '0'}" style="border-left:3.5px solid ${isLux ? '#b45309' : '#7c3aed'};">
          <div style="display:flex;gap:10px;align-items:flex-start;">
            ${st.image ? `<img class="hotel-row-img" src="${esc(st.image)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
            <div style="flex:1;min-width:0;">
              <div class="place-top">
                <div style="min-width:0;">
                  <div class="place-name">
                    <span class="badge ${isLux ? 'gold' : 'brand'}" style="margin-right:5px;">${isLux ? '💎 고오오급' : '✨ 이색 숙소'}</span><a href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer">${esc(st.name)}</a>
                  </div>
                  <div class="place-loc">📍 ${esc(st.area || key)}</div>
                  <div class="meta-row" style="margin-top:4px;">
                    ${gradeBadgeHtml(ys.rec?.grade)}
                    ${ys.rec?.rate ? `<span class="badge gold">★ ${Number(ys.rec.rate).toFixed(1)}</span>` : ''}
                    ${stayThemeTagsHtml(themes)}
                  </div>
                </div>
                <a class="place-price ${px.cls}" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">
                  ${px.html}
                </a>
              </div>
              <div style="font-size:12px;color:var(--ink-2);line-height:1.45;margin-top:4px;">${esc(st.desc)}</div>
              <div class="v-meta-slot">${rmLine}</div>
              <div class="v-split-slot"></div>
            </div>
          </div>
          <div class="place-actions">
            <button class="btn sm primary" data-plan-stay="${esc(JSON.stringify({ tp: 'dom', id: key, name: st.name, perNight: px.dispPn, area: st.area || key, ota: px.otaLbl, tier: kind, url: yb.url, isXot: !yb.direct, yeogiId: yb.id, hotelKey: getStayHotelKey(st), taUrl: taU }))}" type="button">✨ 이 숙소로 일정</button>
            <a class="btn sm coral" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" data-v-primary-book>${yb.direct ? '바로 예약 (여기어때) ↗' : '여기어때 검색 ↗'}</a>
            <a class="btn sm soft" href="${bkUrl}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
            ${taU ? `<a class="btn sm" href="${esc(taU)}" target="_blank" rel="noopener noreferrer">전 OTA 비교 ↗</a>` : ''}
            ${navIcoHtml(linkNaverMap(`${key} ${st.name}`), true, st.name)}
            <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: isLux ? '고오오급숙소' : '이색숙소', name: st.name, city: key, url: yb.url }))}" type="button">${savedP ? '♥' : '♡'}</button>
          </div>
        </div>
      `;
    };

    const tierBar = `
      <div class="notice" style="margin-bottom:8px;font-size:11px;">
        <strong>🗓️ ${fmtDateShort(d1)} ~ ${fmtDateShort(d2)} (${S.nights}박 ${S.nights + 1}일 · 성인 ${S.pax}명 · 총 ${allCombined.length}곳)</strong><br>
        선택일과 정확히 일치하는 검증가(여기어때 세금포함 · 대실 제외)만 강조 표기됩니다. 다른 날짜 표본은 '참고'로만 표시되며, 숙소명·<strong>바로 예약</strong> 버튼은 해당 숙소 직행 예약 페이지로 연결됩니다.
      </div>
      <div id="stayVerifyBanner"></div>
      <div class="chip-strip" style="margin-bottom:7px;">
        <button class="chip coral ${S.domStayTier === 'all' ? 'active' : ''}" data-staytier="all" type="button">전체 (${filteredTotal})</button>
        <button class="chip brand ${S.domStayTier === 'luxury' ? 'active' : ''}" data-staytier="luxury" type="button">💎 고오오급 (${luxList.length})</button>
        <button class="chip coral ${S.domStayTier === 'value' ? 'active' : ''}" data-staytier="value" type="button">💰 가성비 (${sorted.length})</button>
        <button class="chip brand ${S.domStayTier === 'unique' ? 'active' : ''}" data-staytier="unique" type="button">✨ 이색 숙소 (${uniqList.length})</button>
      </div>
    `;

    const isDomFiltered = S.domStayTier !== 'all';
    const domLiveSlot = `<div id="liveHotelSlot" data-d1="${d1}" data-d2="${d2}" data-pax="${S.pax}"></div>`;
    let html = tierBar + (!isDomFiltered ? domLiveSlot : '');

    if (S.domStayTier === 'all' || S.domStayTier === 'luxury') {
      html += `
        <div class="sec-head" style="margin-top:6px;">
          <div>
            <h3 style="margin:0;font-size:15.5px;font-weight:800;">💎 1. 고오오급 (럭셔리 · 5성급 · 하이엔드)</h3>
            <p class="sec-sub">여기어때 직행 검증 (${esc(fmtShortMd((YEOGI_LIVE.meta?.collected_at || '').slice(0, 10)) || '오늘')} · 세금포함)${DOM_LIVE.meta?.chk_in ? ` · 타 OTA 표본 (${esc(fmtWinMd(DOM_LIVE.meta.chk_in, DOM_LIVE.meta.chk_out))} · 세전)` : ''}</p>
          </div>
        </div>
        <div class="item-list" style="margin-bottom:14px;">
          ${luxList.length ? luxList.map((st) => renderCuratedCard(st, 'luxury')).join('') : `<div class="notice">등록된 럭셔리 숙소가 없습니다.</div>`}
        </div>
      `;
    }

    if (S.domStayTier === 'all' || S.domStayTier === 'value') {
      const valShown = S.domStayTier === 'all' ? sorted.slice(0, 12) : sorted;
      html += `
        <div class="sec-head" style="margin-top:6px;">
          <div>
            <h3 style="margin:0;font-size:15px;font-weight:800;">💰 2. 가성비 숙소${S.domStayTier === 'all' && sorted.length > 12 ? ` (TOP 12 / 총 ${sorted.length})` : ''}</h3>
            <p class="sec-sub">여기어때 직행 검증 (${esc(fmtShortMd((YEOGI_LIVE.meta?.collected_at || '').slice(0, 10)) || '오늘')}) · 타 OTA (${esc(xotMd)}) · ${has9 ? '평점 9.0↑ 우선' : '고평점 우선'}</p>
          </div>
          ${S.domStayTier === 'value' ? `
            <div class="chip-strip">
              <button class="chip coral ${S.staySort === 'value' ? 'active' : ''}" data-staysort="value" type="button">가성비순</button>
              <button class="chip coral ${S.staySort === 'price' ? 'active' : ''}" data-staysort="price" type="button">최저가순</button>
              <button class="chip coral ${S.staySort === 'rating' ? 'active' : ''}" data-staysort="rating" type="button">평점순</button>
            </div>
          ` : (sorted.length > 12 ? `<button class="sec-link" data-staytier="value" type="button">전체 ${sorted.length}곳 →</button>` : '')}
        </div>
        <div class="item-list" style="margin-bottom:14px;">
          ${valShown.length ? valShown.map((st, idx) => {
            const yb = getYeogiBookingInfo(st, d1, d2, S.pax);
            const bkUrl = linkBooking(`${st.name}`, d1, d2, S.pax);
            const taU = safeHttpUrl(st.ta_url);
            const pid = `domstay_${key}_${st.name}`;
            const savedP = isPlaceSaved(pid);
            const lastH = getLastKnownHotelPrice(st.name);
            const rate = getDomCuratedRate(st);
            const { ys, px } = buildDomPriceContext(st, d1, d2, S.pax, { xIn, xOut, xotMd, xSampleMd, seedCi, seedMd, rate, lastH });
            const themes = inferStayThemesJs(st, true, key);
            const vPayload = esc(JSON.stringify({ name: st.name, yeogiId: yb.id, hotelKey: getStayHotelKey(st), taUrl: taU, tier: 'value' }));
            const rmLine = ys.exact ? fmtYeogiRoomLine(ys.exact) : '';
            const dispRate = ys.rec?.rate || st.rating;
            const dispCnt = ys.rec?.cnt || st.cnt;
            return `
              <div class="place-card" data-live-hname="${esc(st.name)}" data-verify-stay="${vPayload}" data-v-exact="${px.exactFlag ? '1' : '0'}" data-v-sold="${px.soldOut ? '1' : '0'}">
                <div style="display:flex;gap:10px;align-items:flex-start;">
                  ${st.image ? `<img class="hotel-row-img" src="${esc(st.image)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}
                  <div style="flex:1;min-width:0;">
                    <div class="place-top">
                      <div style="min-width:0;">
                        <div class="place-name">${idx < 3 && S.staySort === 'value' ? `<span class="badge good" style="margin-right:5px;">💰 가성비 ${idx + 1}</span>` : ''}<a href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer">${esc(st.name)}</a></div>
                        <div class="place-loc">📍 ${esc(st.loc || key)}</div>
                        <div class="meta-row" style="margin-top:4px;">
                          ${gradeBadgeHtml(ys.rec?.grade)}
                          ${st.ta_rating ? `<span class="badge gold">★ ${Number(st.ta_rating).toFixed(1)}/5</span>` : (dispRate ? `<span class="badge gold">★ ${Number(dispRate).toFixed(1)}</span>` : '')}
                          ${dispCnt ? `<span class="badge">후기 ${Number(dispCnt).toLocaleString()}</span>` : ''}
                          ${stayThemeTagsHtml(themes)}
                        </div>
                      </div>
                      <a class="place-price ${px.cls}" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:right;">
                        ${px.html}
                      </a>
                    </div>
                    <div class="v-meta-slot">${rmLine}</div>
                    <div class="v-split-slot"></div>
                  </div>
                </div>
                <div class="place-actions">
                  <button class="btn sm primary" data-plan-stay="${esc(JSON.stringify({ tp: 'dom', id: key, name: st.name, perNight: px.dispPn, area: st.loc || key, ota: px.otaLbl, tier: 'value', url: yb.url, isXot: !yb.direct, yeogiId: yb.id, hotelKey: getStayHotelKey(st), taUrl: taU }))}" type="button">✨ 이 숙소로 일정</button>
                  <a class="btn sm coral" href="${esc(yb.url)}" target="_blank" rel="noopener noreferrer" data-v-primary-book>${yb.direct ? '바로 예약 (여기어때) ↗' : '여기어때 검색 ↗'}</a>
                  <a class="btn sm soft" href="${bkUrl}" target="_blank" rel="noopener noreferrer">Booking ↗</a>
                  ${taU ? `<a class="btn sm" href="${esc(taU)}" target="_blank" rel="noopener noreferrer">전 OTA 비교 ↗</a>` : ''}
                  ${navIcoHtml(linkNaverMap(`${key} ${st.name}`), true, st.name)}
                  <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: '가성비숙소', name: st.name, city: key, url: yb.url }))}" type="button">${savedP ? '♥' : '♡'}</button>
                </div>
              </div>
            `;
          }).join('') : `<div class="notice">등록된 가성비 숙소가 없습니다. <a href="${linkBooking(key, d1, d2)}" target="_blank" style="color:var(--brand);font-weight:700;">부킹닷컴 조회 ↗</a></div>`}
        </div>
      `;
    }

    if (S.domStayTier === 'all' || S.domStayTier === 'unique') {
      html += `
        <div class="sec-head" style="margin-top:6px;">
          <h3 style="margin:0;font-size:15.5px;font-weight:800;">✨ 3. 이색 숙소 (한옥 · 글램핑 · 독채 · 테마)</h3>
        </div>
        <div class="item-list">
          ${uniqList.length ? uniqList.map((st) => renderCuratedCard(st, 'unique')).join('') : `<div class="notice">등록된 이색 숙소가 없습니다.</div>`}
        </div>
      `;
    }
    if (isDomFiltered) html += `<div style="margin-top:10px;">${domLiveSlot}</div>`;

    return html;
  }

  function renderDomFoodTab(key, foods) {
    const curated = getDomesticFoodCurated(key);
    const hiddenList = curated.filter((x) => x.kind === 'hidden');
    const pickList = curated.filter((x) => x.kind !== 'hidden');

    const unified = [
      ...curated.map((cf, i) => ({
        _src: 'cur', _idx: i, _group: cf.kind === 'hidden' ? 'hidden' : 'pick', raw: cf,
        name: cf.name, area: cf.area || key,
        _cuisine: inferFoodCuisine(cf),
        _tier: classifyFoodTier(cf),
        _score: cf.kind === 'hidden' ? 9.5 : 9.0,
        _price: classifyFoodTier(cf) * 15000,
        _blob: `${key} ${cf.name} ${cf.menu || ''} ${cf.badge || ''} ${cf.area || ''} ${cf.tip || ''}`.toLowerCase(),
      })),
      ...foods.map((f, i) => {
        const p = f.place || {}; const st = f.stats || {};
        const tier = st.price_median ? (st.price_median >= 28000 ? 3 : (st.price_median <= 14000 ? 1 : 2)) : classifyFoodTier({ name: p.title, menu: f.keyword || p.category });
        return {
          _src: 'rev', _idx: 100 + i, _group: 'review', raw: f,
          name: p.title || '', area: p.road_address || key,
          _cuisine: inferFoodCuisine({ name: p.title, category: p.category, keyword: f.keyword }),
          _tier: tier,
          _score: Number(st.score10) || 0,
          _price: Number(st.price_median) || tier * 15000,
          _blob: `${key} ${p.title || ''} ${f.keyword || ''} ${p.category || ''} ${p.road_address || ''}`.toLowerCase(),
        };
      }),
    ];

    const filterDom = (qv) => {
      const { tokens } = tokenizeSearchQuery(qv);
      return unified.filter((it) => {
        if (S.domFoodTier !== 'all' && it._group !== S.domFoodTier) return false;
        if (S.detailFoodCuisine !== 'all' && it._cuisine !== S.detailFoodCuisine) return false;
        if (S.detailFoodPrice !== 'all' && String(it._tier) !== S.detailFoodPrice) return false;
        if (tokens.length && !matchesSearchTokens(it._blob, tokens)) return false;
        return true;
      }).sort((a, b) => {
        if (S.detailFoodSort === 'rating') return b._score - a._score || a._idx - b._idx;
        if (S.detailFoodSort === 'price') return a._price - b._price || a._idx - b._idx;
        return a._idx - b._idx;
      });
    };

    const renderCard = (it) => {
      const isHi = S.detail?.hiFood && S.detail.hiFood === it.name;
      if (it._src === 'cur') {
        const cf = it.raw;
        const naverU = linkNaverMap(`${key} ${cf.name}`);
        const pid = `domcurfood_${key}_${cf.name}`;
        const savedP = isPlaceSaved(pid);
        const isHidden = cf.kind === 'hidden';
        return `
          <div class="place-card ${isHi ? 'is-food-hi' : ''}" data-food-name="${esc(cf.name)}" style="border-left:3.5px solid ${isHidden ? '#2563eb' : '#f43f5e'};">
            <div class="place-top">
              <div style="min-width:0;">
                <div class="place-name">
                  <span class="badge ${isHidden ? 'brand' : 'coral'}" style="margin-right:6px;">${isHidden ? '💎 숨겨진 맛집' : '🔥 대표 추천'}</span>${esc(cf.name)}
                </div>
                <div class="place-loc">📍 ${esc(cf.area || key)}</div>
                <div class="meta-row" style="margin-top:6px;">
                  <span class="badge gold">${esc(cf.badge)}</span>
                  <span class="badge">${esc(FOOD_CUISINE_MAP.get(it._cuisine) || '')}</span>
                  ${crowdBadgeHtml('food', `${cf.name} ${cf.menu || ''} ${cf.tip || ''}`)}
                </div>
              </div>
            </div>
            <div style="font-size:13.5px;color:var(--ink-2);line-height:1.5;">
              <div><strong>🍽 대표 메뉴:</strong> ${esc(cf.menu)} <span class="food-cost-tag" style="margin-left:4px;">인당 ${esc(getMealCostRange('dom', key, it._tier))} (추정)</span></div>
              ${cf.tip ? `<div style="margin-top:3px;color:var(--muted);font-size:12.5px;">💡 ${esc(cf.tip)}</div>` : ''}
            </div>
            <div class="place-actions">
              <button class="btn sm primary" data-add-plan="${esc(JSON.stringify({ cat: 'food', name: cf.name, note: `${cf.area} · ${cf.menu}`, mapUrl: naverU }))}" type="button">+ 일정 담기</button>
              ${navIcoHtml(naverU, true, cf.name)}
              <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: isHidden ? '숨은맛집' : '추천맛집', name: cf.name, city: key, url: naverU }))}" type="button">${savedP ? '♥' : '♡'}</button>
            </div>
          </div>
        `;
      }
      const f = it.raw;
      const p = f.place || {};
      const st = f.stats || {};
      const naverU = linkNaverMap(`${key} ${p.title}`);
      const pid = `domfood_${key}_${p.title}`;
      const savedP = isPlaceSaved(pid);
      return `
        <div class="place-card ${isHi ? 'is-food-hi' : ''}" data-food-name="${esc(p.title)}">
          <div class="place-top">
            <div style="min-width:0;">
              <div class="place-name">${esc(p.title)}</div>
              <div class="place-loc">📍 ${esc(p.road_address || key)}</div>
              <div class="meta-row" style="margin-top:6px;">
                ${f.keyword ? `<span class="badge coral">#${esc(f.keyword)}</span>` : ''}
                ${p.category ? `<span class="badge">${esc(p.category)}</span>` : ''}
                <span class="badge">${esc(FOOD_CUISINE_MAP.get(it._cuisine) || '')}</span>
                ${st.score10 ? `<span class="badge gold">점수 ${st.score10}/10</span>` : ''}
                ${st.price_median ? `<span class="badge">평균가 ${fmtWon(st.price_median)}</span>` : ''}
                ${crowdBadgeHtml('food', `${p.title || ''} ${f.keyword || ''} ${p.category || ''}`)}
              </div>
              <div class="food-pill-row" style="margin-top:5px;">
                <span style="color:var(--ink);font-weight:700;">🍽 ${esc(f.keyword || p.category || '대표 메뉴 네이버지도 확인')}</span>
                <span class="food-cost-tag">인당 ${st.price_median ? `약 ${fmtWon(st.price_median)}` : esc(getMealCostRange('dom', key, it._tier))} (추정)</span>
              </div>
            </div>
          </div>
          <div class="place-actions">
            <button class="btn sm primary" data-add-plan="${esc(JSON.stringify({ cat: 'food', name: p.title, note: `${p.category || ''} · ${p.road_address || ''}`, cost: st.price_median || 0, mapUrl: naverU }))}" type="button">+ 일정 담기</button>
            ${navIcoHtml(naverU, true, p.title)}
            <button class="mini-btn ${savedP ? 'active-heart' : ''}" data-save-place="${esc(JSON.stringify({ id: pid, kind: '맛집', name: p.title, city: key, url: naverU }))}" type="button">${savedP ? '♥' : '♡'}</button>
          </div>
        </div>
      `;
    };
    const renderDomList = (list, qv) => list.length
      ? list.map(renderCard).join('')
      : `<div class="notice">조건에 맞는 맛집이 없습니다. <a href="${linkNaverMap(`${key} ${qv || '숨은'} 맛집`)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand);font-weight:700;">네이버지도에서 검색 ↗</a></div>`;

    window.__DOM_FOOD_RENDER = (qv) => {
      const wrap = $('#domFoodListWrap');
      if (!wrap) return;
      wrap.innerHTML = renderDomList(filterDom(qv), qv);
      wrap.querySelectorAll('[data-add-plan]').forEach((b) => { b.onclick = () => openAddToPlanModal(JSON.parse(b.dataset.addPlan)); });
      wrap.querySelectorAll('[data-save-place]').forEach((b) => { b.onclick = () => toggleSavePlace(JSON.parse(b.dataset.savePlace)); });
    };

    const filterBar = `
      <p class="sec-sub" style="margin:0 0 8px;">블루리본 · 백반기행 · 현지인 블로그 교차 검증(2026-12-16) + 리뷰 수집</p>
      <div class="chip-strip" style="margin-bottom:8px;">
        <button class="chip coral ${S.domFoodTier === 'all' ? 'active' : ''}" data-foodtier="all" type="button">전체 (${unified.length})</button>
        <button class="chip brand ${S.domFoodTier === 'hidden' ? 'active' : ''}" data-foodtier="hidden" type="button">💎 숨겨진 맛집 (${hiddenList.length})</button>
        <button class="chip coral ${S.domFoodTier === 'pick' ? 'active' : ''}" data-foodtier="pick" type="button">🔥 대표 추천 (${pickList.length})</button>
        <button class="chip ${S.domFoodTier === 'review' ? 'active' : ''}" data-foodtier="review" type="button">📊 리뷰 수집 (${foods.length})</button>
      </div>
      ${renderFoodFilterBarHtml({ scope: 'dom', cityName: key, isDom: true, items: unified, q: S.detailFoodQ || '', cuisine: S.detailFoodCuisine || 'all', price: S.detailFoodPrice || 'all', sort: S.detailFoodSort || 'rec', quickKws: CITY_FOOD_QUICK_KW[key] || [] })}
    `;
    return filterBar + `<div class="item-list" id="domFoodListWrap">${renderDomList(filterDom(S.detailFoodQ || ''), S.detailFoodQ || '')}</div><div id="liveDomPlacesFoodSlot" style="margin-top:10px;"></div>`;
  }

  function renderJejuRentalSection() {
    const meta = JEJU_RENTAL.meta || {};
    const classes = JEJU_RENTAL.classes || {};
    const clsOrder = [
      { k: 'small', label: '소형', isLux: false },
      { k: 'mid', label: '중형', isLux: false },
      { k: 'large', label: '대형', isLux: false },
      { k: 'luxury', label: '💎 고오오급', isLux: true },
    ];
    const activeK = classes[S.jejuRentalClass] ? S.jejuRentalClass : 'small';
    const clsObj = classes[activeK] || { label: '소형', sub: '', tags: '', items: [] };
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const startD = S.date || d1;
    const endD = S.date ? addDays(S.date, S.nights) : d2;
    const qBase = `startDate=${encodeURIComponent(startD + 'T10:00:00')}&endDate=${encodeURIComponent(endD + 'T10:00:00')}&insuranceType=${encodeURIComponent('complete,super')}`;
    const listUrl = `https://www.dolharupang.com/cars?${qBase}${clsObj.tags ? '&tags=' + encodeURIComponent(clsObj.tags) : ''}`;
    const items = Array.isArray(clsObj.items) ? clsObj.items : [];
    const daysRef = Math.max(1, Math.round((meta.hours || 72) / 24));

    return `
      <div class="sec-head" style="margin-top:0;">
        <div>
          <h3 style="margin:0;font-size:16px;font-weight:800;">🚗 제주 렌터카 차종별 최저가</h3>
          <p class="sec-sub">${esc(meta.source || '돌하루팡')} · ${esc(meta.range_label || '72시간 표본')} · ${esc(meta.insurance || '고급/완전자차')} (${esc(meta.collected_at || '2026-12-16')} 수집)</p>
        </div>
      </div>
      <div class="card" style="margin-bottom:14px;">
        <div class="rental-tabs" role="tablist" aria-label="렌터카 등급 선택">
          ${clsOrder.map((c) => `
            <button class="rental-tab-btn ${c.isLux ? 'r-lux' : ''} ${activeK === c.k ? 'active' : ''}" data-rentalcls="${c.k}" type="button" role="tab" aria-selected="${activeK === c.k}">${c.label}</button>
          `).join('')}
        </div>
        ${clsObj.sub ? `<div style="font-size:11px;color:var(--muted);margin-bottom:8px;font-weight:700;">${esc(clsObj.label)} (${esc(clsObj.sub)}) · 차종별 가장 저렴한 렌터카 업체</div>` : ''}
        ${items.length ? `
          <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:10px;">
            ${items.map((it, idx) => {
              const carUrl = it.path ? `https://www.dolharupang.com${it.path}?${qBase}` : listUrl;
              const perDay = it.price > 0 ? Math.round(it.price / daysRef) : 0;
              const secondTxt = it.second && it.second.vendor ? `차순위: ${it.second.vendor} ${Number(it.second.price).toLocaleString('ko-KR')}원` : '';
              return `
                <div class="rental-row ${idx === 0 ? 'best' : ''}">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      ${idx === 0 ? '<span style="color:#10b981;margin-right:3px;">최저</span>' : ''}${esc(it.model)} <span style="font-size:11px;font-weight:600;color:var(--muted);">${esc(it.year || '')}${it.fuel ? '·' + esc(it.fuel) : ''}</span>
                    </div>
                    <div style="font-size:11.5px;font-weight:800;color:var(--brand);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      🏆 ${esc(it.vendor || '업체 미확인')} <span style="font-weight:600;color:var(--muted);font-size:10.5px;">· ${esc(it.ins || '자차')}${it.age ? ' · ' + esc(it.age) : ''}</span>
                    </div>
                    ${(it.kind || it.seats || secondTxt) ? `<div style="font-size:10.5px;color:var(--muted);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc([it.kind, it.seats, secondTxt].filter(Boolean).join(' · '))}</div>` : ''}
                  </div>
                  <div style="text-align:right;flex:none;">
                    <div style="font-size:13.5px;font-weight:900;color:${idx === 0 ? '#10b981' : 'var(--ink)'};white-space:nowrap;">${it.price > 0 ? Number(it.price).toLocaleString('ko-KR') + '원' : '미수집'}</div>
                    ${perDay > 0 ? `<div style="font-size:10px;color:var(--muted);white-space:nowrap;">약 ${perDay.toLocaleString('ko-KR')}원/일</div>` : ''}
                    <a class="mini-btn" href="${carUrl}" target="_blank" rel="noopener noreferrer" style="margin-top:3px;display:inline-flex;">비교 ↗</a>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="notice" style="margin-bottom:10px;">해당 등급의 수집 표본이 없습니다. 아래 실시간 비교 링크에서 확인하세요.</div>`}

        <a class="btn sm primary full" href="${listUrl}" target="_blank" rel="noopener noreferrer" style="margin-bottom:8px;">
          🔍 ${esc(fmtDateShort(startD))}~${esc(fmtDateShort(endD))} ${esc(clsObj.label)} 실시간 전체 비교 ↗
        </a>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:8px;">
          <a class="btn sm" href="https://www.jejupass.com" target="_blank" rel="noopener noreferrer" style="font-size:11px;padding:0 4px;">제주패스↗</a>
          <a class="btn sm" href="https://carmore.kr" target="_blank" rel="noopener noreferrer" style="font-size:11px;padding:0 4px;">카모아↗</a>
          <a class="btn sm" href="https://www.lotterentacar.net" target="_blank" rel="noopener noreferrer" style="font-size:11px;padding:0 4px;">롯데↗</a>
          <a class="btn sm" href="https://www.skcarrental.com" target="_blank" rel="noopener noreferrer" style="font-size:11px;padding:0 4px;">SK↗</a>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:8px;">
          <a class="btn sm soft" href="${linkKakaoMap('제주국제공항 렌터카 하우스')}" target="_blank" rel="noopener noreferrer">🗺 렌터카 하우스</a>
          <button class="btn sm soft" type="button" data-add-plan="${esc(JSON.stringify({ cat: 'flight', name: '제주공항 렌터카 인수', note: '렌터카 하우스 셔틀 이동 · 고급/완전자차 확인 · 외관 사진 촬영', mapUrl: linkKakaoMap('제주국제공항 렌터카 하우스') }))}">+ 일정 담기</button>
        </div>
        <div style="font-size:10.5px;color:var(--muted);line-height:1.48;border-top:1px solid var(--line);padding-top:7px;">
          • <strong>안내:</strong> 표본 72시간 기준이며 실제 요금은 날짜·잔여 차량·보험에 따라 변동됩니다.<br>
          • <strong>체크:</strong> 고급·완전자차 면책금/한도 확인 · 공항 렌터카 하우스 셔틀(5~15분) · 실물 면허증 · 인수 시 외관 촬영
        </div>
      </div>
    `;
  }

  function renderDomActTab(key, spots = []) {
    const list = Array.isArray(spots) && spots.length ? spots : getDomesticSpots(key);
    window.__DOM_SPOTS = list;
    if (!list.length) {
      return `
        <div class="card">
          <div style="font-size:14px;color:var(--muted);margin-bottom:10px;">등록된 즐길거리가 없어 네이버지도 검색을 제공합니다.</div>
          <a class="btn soft sm" href="${linkNaverMap(key + ' 가볼만한곳')}" target="_blank" rel="noopener noreferrer">🗺 ${esc(key)} 가볼만한곳 검색 ↗</a>
        </div>
      `;
    }
    return `
      <p class="sec-sub" style="margin:0 0 8px;">카드를 누르면 <strong>최적 추천 코스 + 근처 주차장(무료 우선)</strong>이 열립니다.</p>
      <div id="liveDomPlacesSpotSlot"></div>
      <div id="liveDomEventsSlot"></div>
      <div class="item-list">
        ${list.map((sp, idx) => {
          const hasFree = (sp.parking || []).some((p) => p.free);
          const courseLine = Array.isArray(sp.course) && sp.course.length ? sp.course.slice(0, 3).join(' → ') : '';
          return `
            <div class="place-card" data-open-dspot="${idx}" style="cursor:pointer;">
              <div class="place-top">
                <div style="min-width:0;">
                  <div class="place-name">${esc(sp.t)}</div>
                  <div class="meta-row" style="margin-top:4px;">
                    ${sp.cat ? `<span class="badge brand">${esc(sp.cat)}</span>` : ''}
                    ${hasFree ? `<span class="badge good">🅿 무료주차 있음</span>` : `<span class="badge">🅿 공영주차</span>`}
                    ${crowdBadgeHtml('parking', sp.t)}
                  </div>
                </div>
                <span style="font-size:11.5px;font-weight:800;color:var(--brand);white-space:nowrap;">코스·주차 →</span>
              </div>
              ${sp.d ? `<div class="place-loc" style="margin-top:2px;">${esc(sp.d)}</div>` : ''}
              ${courseLine ? `<div class="spot-course-mini">🧭 <strong>최적 코스:</strong> ${esc(courseLine)}${sp.course.length > 3 ? ` → ${esc(sp.course[3])}` : ''}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:10px;line-height:1.4;">
        ※ ${esc(DOM_SPOTS_META.source || '지자체·공식 안내 기준')} · 혼잡도 점은 현재 KST 요일·시간대 패턴 <strong>추정</strong>치이며 실시간 여부는 네이버지도에서 확인하세요.
      </div>
    `;
  }

  function openDomSpotDetail(key, sp) {
    if (!sp) return;
    const parks = [...(sp.parking || [])].sort((a, b) => (b.free ? 1 : 0) - (a.free ? 1 : 0));
    const course = Array.isArray(sp.course) && sp.course.length ? sp.course : [sp.t, `${key} 인근 맛집·카페`];
    const navSpotUrl = linkNaverMap(`${key} ${sp.t}`);
    openModal(`⭐ ${sp.t}`, `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <span class="badge brand">${esc(key)} · ${esc(sp.cat || '명소')}</span>
        ${crowdBadgeHtml('fest', sp.t)}
      </div>
      ${sp.d ? `<p style="margin:0 0 10px;font-size:13px;color:var(--ink-2);line-height:1.5;">${esc(sp.d)}</p>` : ''}

      <div style="font-size:13.5px;font-weight:900;margin-top:6px;">🧭 최적 추천 코스</div>
      <div class="course-list">
        ${course.map((step, i) => `
          <div class="course-step">
            <span class="course-num">${i + 1}</span>
            <span>${esc(step)}</span>
          </div>
        `).join('')}
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin:10px 0 6px;">
        <span style="font-size:13.5px;font-weight:900;">🅿 근처 주차장 <span style="font-size:11px;font-weight:700;color:var(--good);">(무료 우선)</span></span>
        ${crowdBadgeHtml('parking', sp.t)}
      </div>
      <div class="item-list" style="gap:7px;">
        ${parks.map((p) => `
          <div class="park-row ${p.free ? 'is-free' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div style="min-width:0;">
                <div style="font-size:13px;font-weight:800;color:var(--ink);">
                  ${p.free ? '<span class="badge good" style="margin-right:4px;font-size:9.5px;">무료/할인</span>' : '<span class="badge" style="margin-right:4px;font-size:9.5px;">유료 공영</span>'}${esc(p.n)}
                </div>
                <div style="font-size:11.8px;color:var(--ink-2);margin-top:2px;">${esc(p.fee)}</div>
                ${p.note ? `<div style="font-size:10.5px;color:var(--muted);margin-top:1px;">💡 ${esc(p.note)}</div>` : ''}
              </div>
              ${navIcoHtml(linkNaverMap(`${key} ${p.n}`), true, p.n)}
            </div>
          </div>
        `).join('')}
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:6px;">※ 혼잡도는 현재 요일·시간대 패턴 추정치입니다. 주차 요금·만차 여부는 네이버지도에서 최종 확인하세요.</div>

      <div style="display:flex;gap:7px;margin-top:12px;flex-wrap:wrap;">
        <button class="btn primary sm" id="btnSpotAutoPlan" type="button" style="flex:1;justify-content:center;">✨ 이 곳 포함 자동일정</button>
        <button class="btn sm" id="btnSpotAddPlan" type="button">+ 일정 담기</button>
        ${navIcoHtml(navSpotUrl, true, sp.t)}
      </div>
    `);
    const apBtn = $('#btnSpotAutoPlan');
    if (apBtn) apBtn.onclick = () => { closeModal(); openAutoPlanModal('dom', key, '', 0, null, null, sp); };
    const addBtn = $('#btnSpotAddPlan');
    if (addBtn) addBtn.onclick = () => openAddToPlanModal({ cat: 'act', name: sp.t, note: sp.d || key, mapUrl: navSpotUrl });
  }

  function renderDomFestTab(key, fests) {
    const isDuring = (f) => {
      if (!S.date || !f.s || !f.e) return false;
      const end = addDays(S.date, S.nights);
      return String(f.s) <= end && String(f.e) >= S.date;
    };
    const sorted = [...fests].sort((a, b) => (isDuring(b) ? 1 : 0) - (isDuring(a) ? 1 : 0) || String(a.s || '').localeCompare(String(b.s || '')));
    window.__DETAIL_FESTS = sorted;
    return `
      <div class="item-list">
        ${sorted.length ? sorted.map((f, i) => `
          <div class="place-card" data-open-dfest="${i}" style="cursor:pointer;">
            <div class="place-name">${isDuring(f) ? '<span class="badge good" style="margin-right:5px;font-size:10px;">✓ 일정 중</span>' : ''}🎉 ${esc(f.t)}</div>
            <div class="place-loc">📍 ${esc(f.a || '')}</div>
            <div class="meta-row">
              <span class="badge coral">📅 ${esc(f.s)} ~ ${esc(f.e)}</span>
              ${crowdBadgeHtml('fest', f.t)}
              ${f.tel ? `<span class="badge">☎ ${esc(f.tel)}</span>` : ''}
            </div>
            <div class="place-actions">
              <button class="btn sm coral" data-open-dfest="${i}" type="button">✨ 주변 맛집·숙소</button>
              <a class="btn sm" href="${linkKakaoMap(f.a || f.t)}" target="_blank" rel="noopener noreferrer">🗺 네이버지도</a>
              <button class="btn sm soft" data-add-plan="${esc(JSON.stringify({ cat: 'act', name: f.t, note: `${f.s}~${f.e}`, mapUrl: linkKakaoMap(f.a || f.t) }))}" type="button">+ 일정 담기</button>
            </div>
          </div>
        `).join('') : `<div class="notice">${fmtMonthKo(S.month)} ${esc(key)} 지역에 등록된 축제가 없습니다.</div>`}
      </div>
    `;
  }

  function matchDomesticRegionForFest(f) {
    const hay = `${f.a || ''} ${f.t || ''}`;
    for (const k of getAllDomesticKeys()) {
      if (hay.includes(k)) return k;
    }
    return null;
  }

  function openFestivalDetail(f) {
    if (!f) return;
    const { d1, d2 } = defaultDatesForMonth(S.month);
    const matched = matchDomesticRegionForFest(f);
    const addrArea = (f.a || '').split(' ').slice(0, 2).join(' ') || f.t;
    const naverQ = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
    const yeogiQ = (q) => `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(q)}&checkIn=${d1}&checkOut=${d2}&personal=${S.pax}`;

    let recHtml = '';
    if (matched) {
      const curFoods = getDomesticFoodCurated(matched);
      const revFoods = getDomesticFoods(matched).slice(0, 3).map((x) => ({
        name: x.place?.title || '',
        area: x.place?.road_address || matched,
        badge: x.stats?.score10 ? `리뷰 ${x.stats.score10}/10` : '리뷰 수집',
        menu: x.place?.category || '현지 맛집',
      })).filter((x) => x.name);
      const foods = [...curFoods, ...revFoods].slice(0, 4);

      const curSt = getDomesticStayCurated(matched);
      const valStays = sortDomesticStays(getDomesticStays(matched), 'value').slice(0, 2);
      const thInfo = getDomesticThemeInfo(matched);
      const acts = (thInfo && thInfo.region && thInfo.region.act) || [];
      const parks = (thInfo && thInfo.region && thInfo.region.park) || [];

      recHtml = `
        <div>
          <div style="font-size:14px;font-weight:900;margin-bottom:7px;">🍽 ${esc(matched)} 추천 · 숨은 맛집</div>
          <div class="item-list">
            ${foods.length ? foods.map((fd) => `
              <div class="place-card" style="padding:10px 11px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:13.5px;font-weight:800;">${esc(fd.name)} <span class="badge gold" style="margin-left:3px;">${esc(fd.badge || '추천')}</span></div>
                    <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${esc(fd.menu)}</div>
                  </div>
                  <div style="display:flex;gap:4px;flex:none;">
                    <a class="mini-btn" href="${linkKakaoMap(`${matched} ${fd.name}`)}" target="_blank" rel="noopener noreferrer">지도</a>
                    <button class="mini-btn" data-fest-add="${esc(JSON.stringify({ cat: 'food', name: fd.name, note: `${f.t} 주변 맛집 · ${fd.menu}`, mapUrl: linkKakaoMap(`${matched} ${fd.name}`) }))}" type="button">+일정</button>
                  </div>
                </div>
              </div>
            `).join('') : `<div class="notice">등록된 맛집이 없습니다. <a href="${linkKakaoMap(addrArea + ' 맛집')}" target="_blank" style="color:var(--brand);font-weight:700;">네이버지도 검색 ↗</a></div>`}
          </div>
        </div>

        <div>
          <div style="font-size:14px;font-weight:900;margin-bottom:7px;">🏨 ${esc(matched)} 추천 숙소 (${fmtDateShort(d1)}~${fmtDateShort(d2)})</div>
          <div class="item-list">
            ${curSt.luxury?.[0] ? (() => {
              const s = curSt.luxury[0];
              const rt = getDomCuratedRate(s);
              return `
              <div class="place-card" style="padding:10px 11px;border-left:3px solid #b45309;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:800;"><span class="badge gold" style="margin-right:4px;">💎 고오오급</span>${esc(s.name)}</div>
                    <div style="font-size:11px;color:var(--muted);margin-top:2px;">${esc(s.area)} · ${rt ? `<strong style="color:#f59e0b;">1박 ${fmtWon(rt.krw)}</strong> (${esc(rt.ota)})` : '요금 미수집'}</div>
                  </div>
                  <a class="mini-btn" href="${linkBooking(`${s.name} ${matched}`, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">예약↗</a>
                </div>
              </div>`;
            })() : ''}
            ${valStays.map((st) => {
              const isXot = st.source === 'xotelo' || !st.url;
              return `
              <div class="place-card" style="padding:10px 11px;border-left:3px solid #059669;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:800;"><span class="badge good" style="margin-right:4px;">💰 가성비</span>${esc(st.name)}</div>
                    <div style="font-size:11px;color:var(--muted);margin-top:2px;">${st.rating ? `★${st.rating} · ` : ''}1박 ${fmtWon(st.price)}${isXot && st.ota ? ` (${esc(st.ota)})` : ''}</div>
                  </div>
                  <a class="mini-btn" href="${isXot ? linkBooking(`${st.name} ${matched}`, d1, d2, S.pax) : linkYeogi(st.url, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">${isXot ? '예약↗' : '여기어때↗'}</a>
                </div>
              </div>`;
            }).join('')}
            ${curSt.unique?.[0] ? (() => {
              const s = curSt.unique[0];
              const rt = getDomCuratedRate(s);
              return `
              <div class="place-card" style="padding:10px 11px;border-left:3px solid #7c3aed;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:800;"><span class="badge brand" style="margin-right:4px;">✨ 이색</span>${esc(s.name)}</div>
                    <div style="font-size:11px;color:var(--muted);margin-top:2px;">${esc(s.area)} · ${rt ? `<strong style="color:var(--brand);">1박 ${fmtWon(rt.krw)}</strong> (${esc(rt.ota)})` : '요금 미수집'}</div>
                  </div>
                  <a class="mini-btn" href="${linkBooking(`${s.name} ${matched}`, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">예약↗</a>
                </div>
              </div>`;
            })() : ''}
          </div>
        </div>

        <div>
          <div style="font-size:14px;font-weight:900;margin-bottom:7px;">⭐ 함께 가볼 관광 스팟 · 주차</div>
          ${acts.length ? `
            <div class="item-list">
              ${acts.map((a) => `
                <div class="place-card" style="padding:9px 11px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <div style="min-width:0;">
                      <div style="font-size:13px;font-weight:800;">${esc(a.t)}</div>
                      <div style="font-size:11px;color:var(--muted);">${esc(a.d || '')}</div>
                    </div>
                    <a class="mini-btn" href="${linkKakaoMap(`${matched} ${a.t}`)}" target="_blank" rel="noopener noreferrer">지도</a>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <a class="btn sm soft" href="${linkKakaoMap(addrArea + ' 가볼만한곳')}" target="_blank" rel="noopener noreferrer">⭐ 주변 명소 검색 ↗</a>
              <a class="btn sm" href="${linkKakaoMap(addrArea + ' 카페')}" target="_blank" rel="noopener noreferrer">☕ 주변 카페 검색 ↗</a>
            </div>
          `}
          ${parks.length ? `<div class="notice" style="margin-top:7px;"><strong>🅿 주차:</strong> ${parks.map((p) => { const pn = p.n || p.t || p.name || ''; const pf = p.fee || p.d || ''; return pf ? `${esc(pn)} (${esc(pf)})` : esc(pn); }).filter(Boolean).join(' · ')}</div>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:4px;">
          <button class="btn primary sm" id="btnFestAutoPlan" type="button">✨ ${esc(matched)} 자동 일정 짜기</button>
          <button class="btn soft sm" id="btnFestOpenRegion" type="button">📍 ${esc(matched)} 전체 가이드 →</button>
        </div>
      `;
    } else {
      recHtml = `
        <div class="notice">
          <strong>${esc(addrArea)} 주변 실시간 추천:</strong> 앱에 사전 등록되지 않은 지역이라 추정 정보를 넣지 않고, 축제 위치 기준 <strong>실시간 맛집·숙소·관광 검색</strong>을 바로 연결했습니다.
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <a class="btn sm primary" href="${linkKakaoMap(addrArea + ' 맛집')}" target="_blank" rel="noopener noreferrer">🍽 네이버지도 주변 맛집</a>
          <a class="btn sm soft" href="${naverQ(addrArea + ' 맛집')}" target="_blank" rel="noopener noreferrer">🍽 네이버지도 맛집</a>
          <a class="btn sm coral" href="${yeogiQ(addrArea)}" target="_blank" rel="noopener noreferrer">🏨 여기어때 주변 숙소</a>
          <a class="btn sm" href="${linkBooking(addrArea, d1, d2, S.pax)}" target="_blank" rel="noopener noreferrer">🏨 부킹닷컴 숙소</a>
          <a class="btn sm" href="${linkKakaoMap(addrArea + ' 가볼만한곳')}" target="_blank" rel="noopener noreferrer">⭐ 주변 관광 스팟</a>
          <a class="btn sm" href="${linkKakaoMap(addrArea + ' 공영주차장')}" target="_blank" rel="noopener noreferrer">🅿 주변 공영주차장</a>
        </div>
      `;
    }

    openModal(`🎉 ${f.t}`, `
      <div class="card" style="background:linear-gradient(135deg,var(--coral-soft),var(--surface));border-color:color-mix(in srgb,var(--coral) 30%,var(--line));">
        <div class="meta-row" style="margin-bottom:5px;">
          <span class="badge coral">📅 ${esc(f.s)} ~ ${esc(f.e)}</span>
          ${f.tel ? `<span class="badge">☎ ${esc(f.tel)}</span>` : ''}
        </div>
        <div style="font-size:12.5px;color:var(--ink-2);">📍 ${esc(f.a || '위치 정보 없음')}</div>
        <div style="display:flex;gap:6px;margin-top:9px;flex-wrap:wrap;">
          ${navIcoHtml(naverQ(f.a || f.t), true, f.t)}
          <button class="btn sm soft" id="btnFestAddSelf" type="button">+ 일정 담기</button>
        </div>
      </div>
      ${recHtml}
    `);

    $('#btnFestAddSelf').onclick = () => openAddToPlanModal({ cat: 'act', name: f.t, note: `${f.s}~${f.e} · ${f.a || ''}`, mapUrl: linkKakaoMap(f.a || f.t) });
    $('#modalBody').querySelectorAll('[data-fest-add]').forEach((b) => {
      b.onclick = () => openAddToPlanModal(JSON.parse(b.dataset.festAdd));
    });
    if ($('#btnFestOpenRegion') && matched) {
      $('#btnFestOpenRegion').onclick = () => { closeModal(); openDetail('dom', matched); };
    }
    if ($('#btnFestAutoPlan') && matched) {
      $('#btnFestAutoPlan').onclick = () => openAutoPlanModal('dom', matched);
    }
  }

  function bindDetailEvents(type, id, name) {
    $('#btnCloseDetail').onclick = () => closeDetail();
    $('#btnDetailSave').onclick = () => toggleSaveCity(type, id, name);
    const autoBtn = $('#btnDetailAutoPlan');
    if (autoBtn) autoBtn.onclick = () => openAutoPlanModal(type, id);
    const cmpBtn = $('#btnDetailCmp');
    if (cmpBtn) cmpBtn.onclick = () => toggleCompare(id);

    $('#detailSubtabs').querySelectorAll('[data-subtab]').forEach((btn) => {
      btn.onclick = () => {
        S.detail.subtab = btn.dataset.subtab;
        renderDetail();
        const bEl = $('.detail-body') || $('#detailBody');
        if (bEl) bEl.scrollTop = 0;
      };
    });

    const body = $('#detailBody');
    body.querySelectorAll('[data-open-quant]').forEach((b) => {
      b.onclick = () => openQuantSignalModal(b.dataset.openQuant, 'signal');
    });
    body.querySelectorAll('[data-add-opt]').forEach((b) => {
      b.onclick = () => {
        const p = JSON.parse(b.dataset.addOpt);
        S.hotelOptions.unshift({
          ...p,
          id: 'opt_' + Date.now(),
          pax: S.pax,
          freeCancelUntil: addDays(p.d1, -7),
          savedAt: Date.now(),
        });
        persist();
        renderMain();
        showToast('📌 무료취소 콜옵션으로 등록했습니다! (홈→매수·콜옵션에서 추적)');
      };
    });
    body.querySelectorAll('[data-ovsstaytier]').forEach((btn) => {
      btn.onclick = () => {
        S.ovsStayTier = btn.dataset.ovsstaytier;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-ovsstaytheme]').forEach((btn) => {
      btn.onclick = () => {
        S.ovsStayTheme = btn.dataset.ovsstaytheme;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-detail-month]').forEach((btn) => {
      btn.onclick = () => {
        S.month = btn.dataset.detailMonth;
        if (S.date && !S.date.startsWith(S.month)) S.date = '';
        persist();
        updateSearchPill();
        renderDetail();
        renderMain();
      };
    });
    body.querySelectorAll('[data-pick-date]').forEach((btn) => {
      btn.onclick = () => {
        S.date = btn.dataset.pickDate;
        persist();
        updateSearchPill();
        renderDetail();
        showToast(`${fmtDateShort(S.date)} 출발 선택됨`);
      };
    });
    body.querySelectorAll('[data-staysort]').forEach((btn) => {
      btn.onclick = () => {
        S.staySort = btn.dataset.staysort;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-staytier]').forEach((btn) => {
      btn.onclick = () => {
        S.domStayTier = btn.dataset.staytier;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-domstaytheme]').forEach((btn) => {
      btn.onclick = () => {
        S.domStayTheme = btn.dataset.domstaytheme;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-foodtier]').forEach((btn) => {
      btn.onclick = () => {
        S.domFoodTier = btn.dataset.foodtier;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-rentalcls]').forEach((btn) => {
      btn.onclick = () => {
        S.jejuRentalClass = btn.dataset.rentalcls;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-ovsfoodcat]').forEach((btn) => {
      btn.onclick = () => {
        S.ovsFoodCat = btn.dataset.ovsfoodcat;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-ovsspotcat]').forEach((btn) => {
      btn.onclick = () => {
        S.ovsSpotCat = btn.dataset.ovsspotcat;
        renderDetail();
      };
    });
    body.querySelectorAll('[data-open-dfest]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('a, [data-add-plan]')) return;
        e.stopPropagation();
        const f = (window.__DETAIL_FESTS || [])[Number(el.dataset.openDfest)];
        if (f) openFestivalDetail(f);
      };
    });
    body.querySelectorAll('[data-add-plan]').forEach((btn) => {
      btn.onclick = () => openAddToPlanModal(JSON.parse(btn.dataset.addPlan));
    });
    body.querySelectorAll('[data-save-place]').forEach((btn) => {
      btn.onclick = () => toggleSavePlace(JSON.parse(btn.dataset.savePlace));
    });
    const goTtBtn = $('#btnDetailGoTtang');
    if (goTtBtn) {
      goTtBtn.onclick = () => {
        closeDetail();
        S.tab = 'deals';
        S.dealsSub = 'ttang';
        S.ttangReg = 'all';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
    }
    const launchDetailTtang = (idx) => {
      const d = (window.__TTANG_DETAIL || [])[idx];
      if (!d || !d.app) return;
      openAutoPlanModal('ovs', d.app, d.d1, Math.min(7, Math.max(1, d.n || 3)), d);
    };
    body.querySelectorAll('[data-tt-pick]').forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); launchDetailTtang(Number(btn.dataset.ttPick)); };
    });
    body.querySelectorAll('[data-tt-card]').forEach((card) => {
      card.onclick = (e) => { if (!e.target.closest('a, button')) launchDetailTtang(Number(card.dataset.ttCard)); };
    });
    body.querySelectorAll('[data-open-dspot]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('a, button')) return;
        const sp = (window.__DOM_SPOTS || [])[Number(el.dataset.openDspot)];
        if (sp) openDomSpotDetail(id, sp);
      };
    });
    body.querySelectorAll('[data-plan-stay]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        try {
          const st = JSON.parse(btn.dataset.planStay);
          openAutoPlanModal(st.tp, st.id, '', 0, null, st);
        } catch (_) {}
      };
    });
    body.querySelectorAll('[data-apply-trip]').forEach((btn) => {
      btn.onclick = () => {
        const [nd, nn] = String(btn.dataset.applyTrip || '').split(':');
        if (nd) S.date = nd;
        if (Number(nn) >= 1) S.nights = Number(nn);
        if (S.date && MONTHS.includes(S.date.slice(0, 7))) S.month = S.date.slice(0, 7);
        S.plan.days = S.nights + 1;
        persist();
        updateSearchPill();
        renderDetail();
        renderMain();
        showToast(`💡 ${fmtDateShort(S.date)} (${S.nights}박 ${S.nights + 1}일)로 변경했습니다`);
      };
    });
    body.querySelectorAll('[data-copy-url]').forEach((btn) => {
      btn.onclick = () => {
        const u = btn.dataset.copyUrl;
        if (!u) return;
        const done = () => showToast('🕵️ 1인 조회 링크 복사됨 — 시크릿/비공개 탭에 붙여넣으세요');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(u).then(done).catch(() => copyText(u, '🕵️ 1인 조회 링크 복사됨 — 시크릿 탭에 붙여넣으세요'));
        } else {
          copyText(u, '🕵️ 1인 조회 링크 복사됨 — 시크릿 탭에 붙여넣으세요');
        }
      };
    });
    body.querySelectorAll('[data-ticket-guide]').forEach((btn) => {
      btn.onclick = () => openTicketingGuideModal(btn.dataset.ticketGuide);
    });
    body.querySelectorAll('[data-open-live-cfg]').forEach((btn) => {
      btn.onclick = (e) => { e.preventDefault(); openLiveProxyConfig(); };
    });
    body.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.onclick = () => {
        if (!S.detail) return;
        S.detail.subtab = btn.dataset.goTab;
        renderDetail();
        const bEl = $('.detail-body') || $('#detailBody');
        if (bEl) bEl.scrollTop = 0;
      };
    });
    const clrFocus = body.querySelector('[data-clear-focus]');
    if (clrFocus) {
      clrFocus.onclick = () => {
        if (!S.detail) return;
        S.detail.focusArea = '';
        S.detail.focusRe = '';
        renderDetail();
      };
    }
  }

  /* =========================================================================
     12. MODAL & COMPARE BAR HELPERS
     ========================================================================= */
  function openModal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalBackdrop').classList.add('open');
    $('#modalBackdrop').setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    $('#modalBackdrop').classList.remove('open');
    $('#modalBackdrop').setAttribute('aria-hidden', 'true');
  }

  function updateCompareBar() {
    const bar = $('#compareBar');
    if (bar) bar.classList.remove('show');
  }

  function updateHeaderBadges() {
    const cnt = S.savedCities.length + S.savedPlaces.length;
    const badge = $('#savedBadge');
    if (cnt > 0) {
      badge.hidden = false;
      badge.textContent = String(cnt);
    } else {
      badge.hidden = true;
    }
    const pBadge = $('#planTabBadge');
    if (pBadge) {
      const pCnt = S.savedPlans.length || ((S.plan && Array.isArray(S.plan.items) && S.plan.items.length) ? 1 : 0);
      if (pCnt > 0) {
        pBadge.hidden = false;
        pBadge.textContent = pCnt > 99 ? '99+' : String(pCnt);
      } else {
        pBadge.hidden = true;
      }
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.themeMode);
    $('#themeIcon').innerHTML = S.themeMode === 'dark'
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  }

  /* =========================================================================
     13. MAIN RENDERER & EVENT DELEGATION
     ========================================================================= */
  function renderMain() {
    const main = $('#mainView');
    if (S.tab === 'explore') main.innerHTML = renderExplore();
    else if (S.tab === 'deals') main.innerHTML = renderDeals();
    else if (S.tab === 'plan') main.innerHTML = renderPlan();
    else main.innerHTML = renderTools();

    // Update active tab buttons
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === S.tab);
      if (b.dataset.tab === 'plan') {
        const lbl = b.querySelector('span:last-child');
        if (lbl) lbl.textContent = '내 일정';
      }
    });
    updateHeaderBadges();

    bindMainEvents();
    hydrateWeatherSlots(main);
    if (S.tab === 'explore') {
      hydrateHomeBudgets(main);
      const actMo = main.querySelector('.controls-bar .chip-strip .chip.active');
      if (actMo && typeof actMo.scrollIntoView === 'function') {
        try { actMo.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (_) {}
      }
    }
    if (S.tab === 'plan' && S.planMapOpen) renderPlanDayMap();
    else destroyPlanDayMap();
  }

  function renderAll() {
    renderMain();
    if (S.detail) renderDetail();
    updateCompareBar();
    updateHeaderBadges();
    updateSearchPill();
  }

  function bindMainEvents() {
    const main = $('#mainView');

    if ($('#btnRedoWiz')) $('#btnRedoWiz').onclick = () => openOnboard('where');
    if ($('#btnOpenWizRes')) $('#btnOpenWizRes').onclick = () => openOnboard('result');
    if ($('#btnOpenLeaveScanner')) $('#btnOpenLeaveScanner').onclick = () => openLeaveScannerModal();
    if ($('#btnOpenQuantModal')) $('#btnOpenQuantModal').onclick = () => openQuantSignalModal('', S.hotelOptions.length ? 'option' : 'signal');
    if ($('#btnOpenCompMatch')) $('#btnOpenCompMatch').onclick = () => openCompMatchModal(false);
    if ($('#btnPlanCompMatch')) $('#btnPlanCompMatch').onclick = () => openCompMatchModal(false);
    if ($('#btnOpenSosBox')) $('#btnOpenSosBox').onclick = () => openSosBlackboxModal('flight');
    if ($('#btnPlanSosBox')) {
      $('#btnPlanSosBox').onclick = () => {
        const cc = (S.plan?.meta?.tp === 'ovs' && OVS_INFO[S.plan.meta.id]?.cc) || 'JP';
        openSosBlackboxModal('flight', cc);
      };
    }
    main.querySelectorAll('[data-lock-plan-stay]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.lockPlanStay) || 0;
        const m = S.plan && S.plan.meta;
        const st = m && m.stays && m.stays[idx];
        if (!st || !m) return;
        const d1 = m.date || S.date || defaultDatesForMonth(S.month).d1;
        const n = Math.max(st.nights || m.nights || 1, 1);
        S.hotelOptions.unshift({
          id: 'opt_' + Date.now(),
          tp: m.tp || 'ovs',
          cityId: m.id || 'OSA',
          hotelKey: st.key || '',
          hotelName: st.name,
          d1,
          d2: addDays(d1, n),
          nights: n,
          pax: m.pax || S.pax,
          bookedPerNight: st.perNight,
          freeCancelUntil: addDays(d1, -7),
          url: st.url || '',
          savedAt: Date.now(),
        });
        persist();
        openQuantSignalModal(m.tp === 'ovs' ? m.id : '', 'option');
        showToast('📌 숙소를 무료취소 콜옵션으로 잠갔습니다!');
      };
    });
    if ($('#btnNowHomeOpen')) {
      $('#btnNowHomeOpen').onclick = () => {
        const now = getActiveTripNowInfo();
        if (now) openNowModeModal(now.plan, now.dayNum);
      };
    }
    if ($('#btnNowHomeTaxi')) {
      $('#btnNowHomeTaxi').onclick = () => {
        const now = getActiveTripNowInfo();
        if (now && now.nextItem) openTaxiCardModal(now.nextItem, now.plan.meta || {});
      };
    }
    if ($('#btnOpenNowMode')) $('#btnOpenNowMode').onclick = () => openNowModeModal(S.plan, S.activePlanDay);
    if ($('#btnToggleTcoPlan')) {
      $('#btnToggleTcoPlan').onclick = () => {
        S.tcoPlanOpen = !S.tcoPlanOpen;
        renderMain();
      };
    }
    main.querySelectorAll('[data-tco-toggle]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.tcoToggle;
        if (!S.tcoOpts) S.tcoOpts = {};
        S.tcoOpts[k] = !S.tcoOpts[k];
        persist();
        renderMain();
      };
    });
    main.querySelectorAll('[data-rain-b]').forEach((b) => {
      b.onclick = () => toggleRainPlanB(Number(b.dataset.rainB) || S.activePlanDay);
    });
    main.querySelectorAll('[data-opt-route]').forEach((b) => {
      b.onclick = () => optimizePlanDayRoute(Number(b.dataset.optRoute) || S.activePlanDay);
    });
    main.querySelectorAll('[data-undo-route]').forEach((b) => {
      b.onclick = () => undoOptimizePlanDayRoute(Number(b.dataset.undoRoute) || S.activePlanDay);
    });
    main.querySelectorAll('[data-taxi-card]').forEach((b) => {
      b.onclick = () => {
        const it = S.plan.items.find((x) => x.id === b.dataset.taxiCard);
        if (it) openTaxiCardModal(it, S.plan.meta || {});
      };
    });
    main.querySelectorAll('[data-wiz-open]').forEach((b) => {
      b.onclick = () => {
        const r = (S.wizResult || [])[Number(b.dataset.wizOpen)];
        if (!r) return;
        if (r.isWorld && r.worldObj) openGlobalCityModal(r.worldObj);
        else openDetail(r.tp, r.id);
      };
    });
    main.querySelectorAll('[data-fold]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.fold;
        S.openFolds = S.openFolds || {};
        S.openFolds[k] = !S.openFolds[k];
        renderMain();
      };
    });
    main.querySelectorAll('[data-wreg-tab]').forEach((b) => {
      b.onclick = () => { S.worldRegFilter = b.dataset.wregTab; renderMain(); };
    });
    main.querySelectorAll('[data-open-world]').forEach((b) => {
      b.onclick = () => { const w = getWorldCity(b.dataset.openWorld); if (w) openGlobalCityModal(w, { fromWiz: false }); };
    });
    main.querySelectorAll('[data-scope]').forEach((b) => {
      b.onclick = () => { S.scope = b.dataset.scope; persist(); renderMain(); };
    });
    main.querySelectorAll('[data-month]').forEach((b) => {
      b.onclick = () => {
        S.month = b.dataset.month;
        if (S.date && !S.date.startsWith(S.month)) S.date = '';
        S.domSeason = null;
        S.ovsSeason = null;
        persist();
        updateSearchPill();
        renderMain();
      };
    });
    main.querySelectorAll('[data-domseason]').forEach((b) => {
      b.onclick = () => { S.domSeason = b.dataset.domseason; renderMain(); };
    });
    main.querySelectorAll('[data-ovssort]').forEach((b) => {
      b.onclick = () => { S.ovsSort = b.dataset.ovssort; renderMain(); };
    });
    main.querySelectorAll('[data-domtheme]').forEach((b) => {
      b.onclick = () => { S.activeDomTheme = b.dataset.domtheme; renderMain(); };
    });
    main.querySelectorAll('[data-ovsseason]').forEach((b) => {
      b.onclick = () => { S.ovsSeason = b.dataset.ovsseason; renderMain(); };
    });
    main.querySelectorAll('[data-ovstheme]').forEach((b) => {
      b.onclick = () => { S.activeOvsTheme = b.dataset.ovstheme; renderMain(); };
    });
    main.querySelectorAll('[data-no1-plan]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const [tp, id] = b.dataset.no1Plan.split(':');
        openAutoPlanModal(tp, id);
      };
    });
    main.querySelectorAll('[data-festreg]').forEach((b) => {
      b.onclick = () => { S.festRegion = b.dataset.festreg; S.festShowMore = false; renderMain(); };
    });
    main.querySelectorAll('[data-festmode]').forEach((b) => {
      b.onclick = () => { S.festMode = b.dataset.festmode; S.festRegion = '전체'; S.festShowMore = false; renderMain(); };
    });
    const moreFestBtn = $('#btnToggleMoreFest');
    if (moreFestBtn) {
      moreFestBtn.onclick = () => { S.festShowMore = !S.festShowMore; renderMain(); };
    }
    main.querySelectorAll('[data-open-fest]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('a, [data-add-plan]')) return;
        e.stopPropagation();
        const f = (window.__SHOWN_FESTS || [])[Number(el.dataset.openFest)];
        if (f) openFestivalDetail(f);
      };
    });
    const moreOvsBtn = $('#btnToggleMoreOvs');
    if (moreOvsBtn) {
      moreOvsBtn.onclick = () => { S.ovsShowAll = !S.ovsShowAll; renderMain(); };
    }
    const moreDomBtn = $('#btnToggleMoreDom');
    if (moreDomBtn) {
      moreDomBtn.onclick = () => { S.domShowMore = !S.domShowMore; renderMain(); };
    }

    const valApply = $('#btnValApply');
    const applyValInputs = (changed = '') => {
      const d = $('#valDateInp')?.value || '';
      let d2 = $('#valEndInp')?.value || '';
      let n = S.nights || 3;
      if (d) {
        if (changed === 'start' && (!d2 || d2 <= d)) d2 = addDays(d, n);
        else if (!d2 || d2 <= d) d2 = addDays(d, 1);
        n = calcNights(d, d2, n, 10);
      } else if ($('#valNightsSel')) {
        n = Number($('#valNightsSel').value) || 3;
      }
      const p = Number($('#valPaxSel')?.value) || 2;
      S.date = d;
      S.nights = n;
      S.pax = p;
      if (d && MONTHS.includes(d.slice(0, 7))) S.month = d.slice(0, 7);
      S.plan.days = n + 1;
      persist();
      renderAll();
    };
    if (valApply) valApply.onclick = () => applyValInputs('');
    if ($('#valEndInp')) $('#valEndInp').onchange = () => applyValInputs('end');
    if ($('#valPaxSel')) $('#valPaxSel').onchange = () => applyValInputs('pax');
    if ($('#valDateInp')) $('#valDateInp').onchange = () => applyValInputs('start');
    if ($('#chkValWeather')) $('#chkValWeather').onchange = (e) => { S.valueWeatherOnly = e.target.checked; renderMain(); };
    if ($('#btnToggleValAll')) $('#btnToggleValAll').onclick = () => { S.valueShowAll = !S.valueShowAll; renderMain(); };
    if ($('#chkDomValFest')) $('#chkDomValFest').onchange = (e) => { S.domValFestOnly = e.target.checked; renderMain(); };
    if ($('#btnToggleDomValAll')) $('#btnToggleDomValAll').onclick = () => { S.domValShowAll = !S.domValShowAll; renderMain(); };
    main.querySelectorAll('[data-load-dombundle]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        loadBundleToBudget('dom', b.dataset.loadDombundle, { openTab: true });
      };
    });
    main.querySelectorAll('[data-load-bundle]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        loadBundleToBudget('ovs', b.dataset.loadBundle, { openTab: true });
      };
    });

    main.querySelectorAll('[data-open-ovs]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('button, a') && !el.matches('button')) return;
        openDetail('ovs', el.dataset.openOvs);
      };
    });
    main.querySelectorAll('[data-open-dom]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('button, a') && !el.matches('button')) return;
        if (e.target.closest('[data-save-city]')) return;
        openDetail('dom', el.dataset.openDom);
      };
    });

    main.querySelectorAll('[data-save-city]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const [type, id, name] = b.dataset.saveCity.split(':');
        toggleSaveCity(type, id, name);
      };
    });

    main.querySelectorAll('[data-cmp]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        toggleCompare(b.dataset.cmp);
      };
    });

    main.querySelectorAll('[data-add-plan]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        openAddToPlanModal(JSON.parse(b.dataset.addPlan));
      };
    });

    // Deals & Clearance (땡처리) events
    const goTtang = $('#btnGoTtangTab');
    if (goTtang) {
      goTtang.onclick = () => { S.tab = 'deals'; S.dealsSub = 'ttang'; renderMain(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    }
    // dealsSub monthly tab retired in v7.0 (always ttang)
    main.querySelectorAll('[data-open-search-q]').forEach((b) => {
      b.onclick = () => openSearchSheet('search');
    });
    if ($('#valDepSel')) {
      $('#valDepSel').onchange = (e) => {
        const v = e.target.value;
        if (DEP_AIRPORTS.some((a) => a.k === v)) {
          S.depAirport = v;
          const info = DEP_AIRPORTS.find((a) => a.k === v);
          if (info && info.tdep) S.ttangDep = info.tdep;
          persist();
          renderMain();
          showToast(`해외 출발 공항: ${info ? info.full : v}`);
        }
      };
    }
    const togTtF = $('#btnToggleTtangFilter');
    if (togTtF) togTtF.onclick = () => { S.ttangFilterOpen = !S.ttangFilterOpen; renderMain(); };
    const rstTtF = $('#btnResetTtangFilter');
    if (rstTtF) rstTtF.onclick = () => { S.ttangDep = 'all'; S.ttangReg = 'all'; S.ttangPax = 0; S.ttangStealOnly = true; renderMain(); };
    main.querySelectorAll('[data-ttscope]').forEach((b) => {
      b.onclick = () => { S.ttangScope = b.dataset.ttscope; S.ttangShowAll = false; renderMain(); };
    });
    const togSteal = $('#btnToggleTtangSteal');
    if (togSteal) togSteal.onclick = () => { S.ttangStealOnly = !S.ttangStealOnly; S.ttangShowAll = false; renderMain(); };
    main.querySelectorAll('[data-ttdep]').forEach((b) => {
      b.onclick = () => { S.ttangDep = b.dataset.ttdep; S.ttangShowAll = false; renderMain(); };
    });
    main.querySelectorAll('[data-ttreg]').forEach((b) => {
      b.onclick = () => { S.ttangReg = b.dataset.ttreg; S.ttangShowAll = false; renderMain(); };
    });
    main.querySelectorAll('[data-ttpax]').forEach((b) => {
      b.onclick = () => { S.ttangPax = Number(b.dataset.ttpax) || 0; S.ttangShowAll = false; renderMain(); };
    });
    const ttMore = $('#btnTtangMore');
    if (ttMore) ttMore.onclick = () => { S.ttangShowAll = true; renderMain(); };
    const launchMainTtang = (idx) => {
      const d = (window.__TTANG_SHOWN || [])[idx];
      if (!d || !d.app) return;
      openAutoPlanModal('ovs', d.app, d.d1, Math.min(7, Math.max(1, d.n || 3)), d);
    };
    main.querySelectorAll('[data-tt-pick]').forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); launchMainTtang(Number(b.dataset.ttPick)); };
    });
    main.querySelectorAll('[data-tt-card]').forEach((card) => {
      card.onclick = (e) => { if (!e.target.closest('a, button')) launchMainTtang(Number(card.dataset.ttCard)); };
    });
    main.querySelectorAll('[data-ticket-guide]').forEach((b) => {
      b.onclick = () => openTicketingGuideModal(b.dataset.ticketGuide);
    });
    const inlineClear = $('#btnInlineClearCmp');
    if (inlineClear) inlineClear.onclick = () => { S.compare = []; persist(); renderAll(); };

    // Saved plans vault & compare events
    main.querySelectorAll('[data-planview]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.planview === 'compare' && S.savedPlans.length < 2) {
          showToast('일정을 2개 이상 자동 생성하면 추천순위를 비교할 수 있어요!');
          return;
        }
        S.planView = b.dataset.planview;
        renderMain();
      };
    });
    main.querySelectorAll('[data-plansort]').forEach((b) => {
      b.onclick = () => { S.planRankSort = b.dataset.plansort; renderMain(); };
    });
    main.querySelectorAll('[data-toggle-plan]').forEach((el) => {
      const toggle = (e) => {
        if (e && e.target && e.target.closest('[data-delplanid]')) return;
        const pid = el.dataset.togglePlan;
        if (S.planExpandedId === pid) {
          S.planExpandedId = null;
          renderMain();
          return;
        }
        if (pid === '__current__') {
          S.planExpandedId = '__current__';
          renderMain();
          return;
        }
        if (selectSavedPlan(pid)) {
          S.planExpandedId = pid;
          persist();
          updateSearchPill();
          renderMain();
        }
      };
      el.onclick = toggle;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e); } };
    });
    main.querySelectorAll('[data-selplan]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('[data-delplanid]')) return;
        const pid = el.dataset.selplan;
        if (selectSavedPlan(pid)) {
          S.planExpandedId = pid;
          persist();
          updateSearchPill();
          renderMain();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      };
    });
    main.querySelectorAll('[data-delplanid]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        if (S.planExpandedId === b.dataset.delplanid) S.planExpandedId = null;
      deleteSavedPlan(b.dataset.delplanid);
        persist();
        renderMain();
        showToast('저장된 일정을 삭제했습니다');
      };
    });
    if ($('#btnNewSavedPlan')) $('#btnNewSavedPlan').onclick = () => openAutoPlanModal();

    // Plan tab events
    main.querySelectorAll('[data-planday]').forEach((b) => {
      b.onclick = () => { S.activePlanDay = Number(b.dataset.planday); renderMain(); };
    });
    main.querySelectorAll('[data-planstaymode]').forEach((b) => {
      b.onclick = () => {
        const m = S.plan && S.plan.meta;
        if (!m || !m.tp || !m.id || (m.nights || 0) < 2) return;
        const mode = b.dataset.planstaymode; // single | split
        const prevId = S.activePlanId || S.plan.id;
        generateSmartItinerary({ tp: m.tp, id: m.id, date: m.date || S.date, nights: m.nights, pax: m.pax || S.pax, style: m.style || 'value', stayMode: mode, pace: m.pace || 'normal', splitN1: 0, ttang: m.ttang || null });
        applyFoodTierToPlan(S.plan, S.planFoodTier || 'normal');
        upsertSavedPlan(S.plan, { setActive: true, idOverride: prevId || undefined });
        persist();
        renderMain();
        showToast(mode === 'split' && S.plan.meta.splitUsed ? `🧳 2곳 이동으로 변경 (Day ${S.plan.meta.stays[0].nights + 1} 이동)` : '🏨 전 일정 1곳 연박으로 변경했습니다');
      };
    });
    main.querySelectorAll('[data-planmoveday]').forEach((b) => {
      b.onclick = () => {
        const m = S.plan && S.plan.meta;
        if (!m || !m.tp || !m.id || (m.nights || 0) < 2) return;
        const candN1 = Number(b.dataset.planmoveday) || 0;
        if (candN1 < 1 || candN1 >= m.nights) return;
        const prevId = S.activePlanId || S.plan.id;
        generateSmartItinerary({ tp: m.tp, id: m.id, date: m.date || S.date, nights: m.nights, pax: m.pax || S.pax, style: m.style || 'value', stayMode: 'split', pace: m.pace || 'normal', splitN1: candN1, ttang: m.ttang || null });
        applyFoodTierToPlan(S.plan, S.planFoodTier || 'normal');
        upsertSavedPlan(S.plan, { setActive: true, idOverride: prevId || undefined });
        persist();
        renderMain();
        showToast(`🧳 숙소 이동일을 Day ${candN1 + 1} (${candN1}박+${m.nights - candN1}박)로 변경했습니다`);
      };
    });
    main.querySelectorAll('[data-planfood]').forEach((b) => {
      b.onclick = () => {
        const nextTier = b.dataset.planfood;
        S.planFoodTier = nextTier;
        if (S.plan.meta) S.budget.foodPerDay = getFoodPerPaxDay(S.plan.meta.tp, S.plan.meta.id, nextTier);
        let foodMsg = '';
        if (S.planView !== 'compare' && S.plan && S.plan.meta) {
          const res = applyFoodTierToPlan(S.plan, nextTier);
          const lbl = { none: '미포함', save: '절약', normal: '보통', rich: '여유' }[nextTier] || nextTier;
          if (nextTier === 'none' && res.slots > 0) foodMsg = '🍽 식비 미포함 · 자유 식사로 전환했습니다';
          else if (res.changed > 0) foodMsg = `🍽 ‘${lbl}’ 수준으로 식당 ${res.changed}곳 변경${res.poolSize <= 3 ? ' (등록 식당 소수로 일부 중복)' : ''}`;
          else if (res.slots > 0 && res.poolSize <= 3) foodMsg = `🍽 ‘${lbl}’ 예산 반영 (등록 식당이 적어 구성 유지)`;
        }
        syncActivePlanToSaved();
        persist();
        renderMain();
        if (foodMsg) showToast(foodMsg);
      };
    });
    main.querySelectorAll('[data-swapstay]').forEach((b) => {
      b.onclick = () => openSwapStayModal(Number(b.dataset.swapstay) || 0);
    });
    main.querySelectorAll('[data-swapfood]').forEach((b) => {
      b.onclick = () => openSwapFoodModal(b.dataset.swapfood);
    });
    main.querySelectorAll('[data-edit-plan]').forEach((b) => {
      b.onclick = () => {
        const it = S.plan.items.find((x) => x.id === b.dataset.editPlan);
        if (it) openAddToPlanModal({ ...it, editId: it.id });
      };
    });
    const mapToggleBtn = $('#btnTogglePlanMap');
    if (mapToggleBtn) {
      mapToggleBtn.onclick = () => {
        S.planMapOpen = !S.planMapOpen;
        renderMain();
      };
    }
    main.querySelectorAll('[data-done-plan]').forEach((b) => {
      b.onclick = () => {
        const it = S.plan.items.find((x) => x.id === b.dataset.donePlan);
        if (!it) return;
        it.done = !it.done;
        syncActivePlanToSaved();
        persist();
        renderMain();
      };
    });
    main.querySelectorAll('[data-del-plan]').forEach((b) => {
      b.onclick = () => {
        S.plan.items = S.plan.items.filter((x) => x.id !== b.dataset.delPlan);
        syncActivePlanToSaved();
        persist();
        renderMain();
        showToast('일정을 삭제했습니다');
      };
    });
    if ($('#btnQuickAddPlan')) $('#btnQuickAddPlan').onclick = () => openAddToPlanModal();
    if ($('#btnEmptyAddPlan')) $('#btnEmptyAddPlan').onclick = () => openAddToPlanModal();
    if ($('#btnAutoPlanFromTab')) $('#btnAutoPlanFromTab').onclick = () => openAutoPlanModal();
    if ($('#btnEmptyAutoPlan')) $('#btnEmptyAutoPlan').onclick = () => openAutoPlanModal();
    if ($('#btnDownloadPlan')) $('#btnDownloadPlan').onclick = () => openDownloadPlanModal();
    if ($('#btnSharePlanInline')) $('#btnSharePlanInline').onclick = () => openShareModal();
    if ($('#btnEditPlanMeta')) {
      $('#btnEditPlanMeta').onclick = () => {
        openModal('여행 제목 · 일수 설정', `
          <form id="planMetaForm" style="display:flex;flex-direction:column;gap:12px;">
            <div class="field">
              <label>여행 제목</label>
              <input class="input" name="title" value="${esc(S.plan.title)}" required>
            </div>
            <div class="field">
              <label>여행 일수 (Day 수)</label>
              <select class="select" name="days">
                ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => `<option value="${d}" ${S.plan.days === d ? 'selected' : ''}>${d}일</option>`).join('')}
              </select>
            </div>
            <button class="btn primary full" type="submit">저장</button>
          </form>
        `);
        $('#planMetaForm').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          S.plan.title = String(fd.get('title') || '나의 여행').trim();
          S.plan.days = Number(fd.get('days')) || 3;
          syncActivePlanToSaved();
          persist();
          closeModal();
          renderMain();
        };
      };
    }

    // Tools tab events
    main.querySelectorAll('[data-toolssub]').forEach((b) => {
      b.onclick = () => { S.toolsSub = b.dataset.toolssub; persist(); renderMain(); };
    });

    // Dutch-pay split calculator events
    const addMemForm = $('#splitAddMemberForm');
    if (addMemForm) {
      addMemForm.onsubmit = (e) => {
        e.preventDefault();
        const inp = $('#splitNewMember');
        const name = (inp.value || '').trim();
        if (!name) return;
        if (S.split.members.includes(name)) { showToast('이미 등록된 이름입니다'); return; }
        S.split.members.push(name);
        persist();
        renderMain();
      };
    }
    main.querySelectorAll('[data-del-member]').forEach((b) => {
      b.onclick = () => {
        const m = b.dataset.delMember;
        if (S.split.members.length <= 2) { showToast('최소 2명 이상 필요합니다'); return; }
        const used = S.split.items.some((it) => it.payer === m || (Array.isArray(it.participants) && it.participants.includes(m)));
        if (used) { showToast('지출 내역에 포함된 참여자는 내역 삭제 후 제거하세요'); return; }
        S.split.members = S.split.members.filter((x) => x !== m);
        persist();
        renderMain();
      };
    });
    main.querySelectorAll('[data-split-part]').forEach((b) => {
      b.onclick = () => {
        const next = !b.classList.contains('active');
        b.classList.toggle('active', next);
        b.setAttribute('aria-pressed', String(next));
      };
    });
    const amtInp = $('#splitExpAmt');
    const currSel = $('#splitExpCurr');
    const fxPrev = $('#splitFxPreview');
    const updateSplitFxPrev = () => {
      if (!amtInp || !currSel || !fxPrev) return;
      const v = Number(amtInp.value) || 0;
      const c = currSel.value || 'KRW';
      if (v > 0 && c !== 'KRW') {
        fxPrev.style.display = 'block';
        fxPrev.textContent = `≈ ${splitToKrw(v, c).toLocaleString('ko-KR')}원 (${FX.isLive ? '실시간' : '기준'} 환율)`;
      } else {
        fxPrev.style.display = 'none';
      }
    };
    if (amtInp) amtInp.oninput = updateSplitFxPrev;
    if (currSel) currSel.onchange = () => { S.split.defaultCurr = currSel.value; persist(); updateSplitFxPrev(); };

    const addExpForm = $('#splitAddExpForm');
    if (addExpForm) {
      addExpForm.onsubmit = (e) => {
        e.preventDefault();
        const title = ($('#splitExpTitle').value || '').trim();
        const amount = Number($('#splitExpAmt').value);
        const curr = $('#splitExpCurr').value || 'KRW';
        const payer = $('#splitExpPayer').value || S.split.members[0];
        const parts = Array.from(addExpForm.querySelectorAll('[data-split-part].active')).map((b) => b.dataset.splitPart);
        if (!title || !(amount > 0)) { showToast('항목명과 금액을 입력하세요'); return; }
        if (!parts.length) { showToast('나눌 사람을 1명 이상 선택하세요'); return; }
        S.split.items.push({ id: 'sp_' + Date.now() + '_' + Math.floor(Math.random() * 1000), title, payer, amount, curr, participants: parts, at: Date.now() });
        S.split.defaultCurr = curr;
        persist();
        renderMain();
        showToast('지출을 추가했습니다');
      };
    }
    main.querySelectorAll('[data-del-exp]').forEach((b) => {
      b.onclick = () => {
        S.split.items = S.split.items.filter((it) => it.id !== b.dataset.delExp);
        persist();
        renderMain();
        showToast('지출 내역을 삭제했습니다');
      };
    });
    const copySplitBtn = $('#btnCopySplitKakao');
    if (copySplitBtn) {
      copySplitBtn.onclick = () => copyText(buildSplitKakaoText(S.split), '카카오톡용 정산 내역을 복사했습니다');
    }
    const resetSplitBtn = $('#btnResetSplit');
    if (resetSplitBtn) {
      resetSplitBtn.onclick = () => {
        if (!confirm('입력한 지출 내역을 모두 초기화할까요?')) return;
        S.split.items = [];
        persist();
        renderMain();
        showToast('지출 내역을 초기화했습니다');
      };
    }

    const budgetCitySel = $('#budgetCitySelect');
    if (budgetCitySel) {
      budgetCitySel.onchange = () => {
        S.budget.cityKey = budgetCitySel.value;
        persist();
        renderMain();
      };
    }
    const loadCostBtn = $('#btnLoadCollectedCost');
    if (loadCostBtn) {
      loadCostBtn.onclick = () => {
        const val = $('#budgetCitySelect').value;
        const sep = val.indexOf(':');
        if (sep < 1) return;
        loadBundleToBudget(val.slice(0, sep), val.slice(sep + 1), { openTab: false, triggerBtn: loadCostBtn });
      };
    }
    const importPlanBtn = $('#btnImportPlanBudget');
    if (importPlanBtn) {
      importPlanBtn.onclick = () => {
        const bd = computePlanBudget(S.plan);
        const m = S.plan.meta || null;
        if (m && (m.tp === 'ovs' || m.tp === 'dom') && m.id) {
          S.budget.cityKey = `${m.tp}:${m.id}`;
        }
        const lbl = '내 일정 연동';
        S.budget.flightPerPax = bd.pax > 0 ? Math.round(bd.flight / bd.pax) : 0;
        S.budget.flightSource = bd.flight > 0 ? lbl : '미포함';
        S.budget.stayTotal = Math.round(bd.stay || 0);
        S.budget.staySource = bd.stay > 0 ? lbl : '미포함';
        S.budget.foodPerDay = Math.round(bd.foodPerPaxDay || 0);
        S.budget.transportTotal = Math.round(bd.transit || 0);
        S.budget.etcTotal = Math.round(bd.other || 0);
        persist();
        renderMain();
        showToast('📋 내 일정 예산을 계산기에 불러왔습니다');
      };
    }

    main.querySelectorAll('.budget-inp').forEach((inp) => {
      inp.onchange = () => {
        const f = inp.dataset.bfield;
        S.budget[f] = Math.max(0, Number(inp.value) || 0);
        if (f === 'flightPerPax') S.budget.flightSource = '직접 입력';
        if (f === 'stayTotal') S.budget.staySource = '직접 입력';
        persist();
        renderMain();
      };
    });

    main.querySelectorAll('[data-chkmode]').forEach((b) => {
      b.onclick = () => { S.checklistMode = b.dataset.chkmode; persist(); renderMain(); };
    });
    const rstChkBtn = $('#btnResetChecklist');
    if (rstChkBtn) {
      rstChkBtn.onclick = () => {
        (S.checklists[S.checklistMode] || []).forEach((x) => { x.done = false; });
        persist();
        renderMain();
        showToast('체크 표시를 모두 해제했습니다');
      };
    }
    main.querySelectorAll('[data-toggle-chk]').forEach((cb) => {
      cb.onchange = () => {
        const item = (S.checklists[S.checklistMode] || []).find((x) => x.id === cb.dataset.toggleChk);
        if (item) item.done = cb.checked;
        persist();
        renderMain();
      };
    });
    main.querySelectorAll('[data-del-chk]').forEach((b) => {
      b.onclick = () => {
        S.checklists[S.checklistMode] = (S.checklists[S.checklistMode] || []).filter((x) => x.id !== b.dataset.delChk);
        persist();
        renderMain();
      };
    });
    const addChkForm = $('#addCheckForm');
    if (addChkForm) {
      addChkForm.onsubmit = (e) => {
        e.preventDefault();
        const txt = $('#newCheckText').value.trim();
        if (!txt) return;
        S.checklists[S.checklistMode].push({ id: 'c_' + Date.now(), text: txt, done: false });
        persist();
        renderMain();
      };
    }
    main.querySelectorAll('[data-open-saved]').forEach((b) => {
      b.onclick = () => {
        const [tp, id] = b.dataset.openSaved.split(':');
        openDetail(tp, id);
      };
    });
    const reloadBtn = $('#btnForceReload');
    if (reloadBtn) {
      reloadBtn.onclick = async () => {
        showToast('캐시를 비우고 최신 버전을 불러옵니다...');
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map((r) => r.update().catch(() => {})));
          }
        } catch (_) {}
        location.replace(location.pathname + '?v=' + Date.now());
      };
    }
    const verTap = $('#appVerTap');
    if (verTap) {
      let taps = 0;
      let tapTimer = null;
      verTap.onclick = () => {
        taps++;
        clearTimeout(tapTimer);
        if (taps >= 5) {
          taps = 0;
          S.devDebugOpen = !S.devDebugOpen;
          renderMain();
          showToast(S.devDebugOpen ? '진단 패널을 열었습니다' : '진단 패널을 숨겼습니다');
        } else {
          tapTimer = setTimeout(() => { taps = 0; }, 2500);
        }
      };
    }
    if (S.devDebugOpen) bindLiveProxySettings();
  }

  /* =========================================================================
     13.4 SMART ONE-CLICK ITINERARY GENERATOR, SPLIT-STAY & BUDGET ENGINE
     ========================================================================= */
  const SPLIT_ZONES = {
    // Domestic wide/multi-zone destinations (auto-split recommended at minNights+)
    제주: { minNights: 3, reason: '동·서/남·북 이동 2시간+ → 2권역 분할 추천', zones: [{ label: '서귀포 · 중문/서남부', kw: /서귀포|중문|대평|회수|예래|신화|안덕|산방산|카멜리아|한라산|협재|삼보/ }, { label: '제주시 · 표선/성산 동부', kw: /제주시|에코랜드|제주항|표선|해비치|성산|섭지코지|함덕|노형|이호|우도|복집|숙성도/ }] },
    부산: { minNights: 3, reason: '동부산(기장·해운대) ↔ 광안·송도 분리', zones: [{ label: '해운대 · 기장(동부산)', kw: /해운대|기장|오시리아|아난티|시그니엘|엘시티|달맞이|라뮤에뜨|썬클라우드/ }, { label: '광안리 · 송도/원도심', kw: /수영|광안|송도|서구|영도|서면|남포|광복|부산역|아쿠아펠리스|센트럴베이|그랩/ }] },
    서울: { minNights: 3, reason: '강북 고궁권 ↔ 강남·잠실권 이동 절감', zones: [{ label: '강북 · 종로/명동', kw: /종로|중구|장충|광화문|북촌|명동|청계천|강북|서순라|을지로|신라|포시즌|락고재/ }, { label: '강남 · 잠실/여의도', kw: /강남|청담|송파|잠실|석촌|영등포|여의도|금천|시그니엘|리베라|레이크|페어필드/ }] },
    강릉: { minNights: 3, reason: '경포 북부 ↔ 정동진 남부 해안 분리', zones: [{ label: '경포 · 강문/안목', kw: /경포|강문|안목|초당|오죽|씨마크|스카이베이|라카이|세인트존스/ }, { label: '정동진 · 남부해안', kw: /정동진|하슬라|썬크루즈|탑스텐/ }] },
    정선: { minNights: 3, reason: '가리왕산 힐링권 ↔ 하이원 리조트권 분리', zones: [{ label: '북평 · 가리왕산', kw: /북평|가리왕산|파크로쉬|아리랑/ }, { label: '사북 · 고한(하이원)', kw: /사북|고한|하이원|메이힐스|하이밸리|인투라온/ }] },
    // Overseas wide/multi-zone destinations
    TYO: { minNights: 3, reason: '도쿄 서부(신주쿠) ↔ 동부·하네다 방면 분리', zones: [{ label: '서부 (신주쿠·시부야)', kw: /신주쿠|시부야|하라주쿠|메이지|오모테|Shinjuku|Shibuya|Roppongi|Keio|Sunroute|Gracery|Blossom/i }, { label: '동부 (니혼바시·하네다)', kw: /아사쿠사|긴자|우에노|다이토|오다이바|스카이트리|팀랩|Nihonbashi|Asakusa|Ginza|Ueno|Odaiba|Shinagawa|Haneda/i }] },
    OSA: { minNights: 3, reason: '미나미(난바·혼마치) ↔ 키타(우메다) 분리', zones: [{ label: '미나미 (난바·신사이바시)', kw: /난바|도톤보리|신사이바시|주오|쿠로몬|신세카이|Namba|Shinsaibashi|Dotonbori|Honmachi|Nikko|Centara/i }, { label: '키타 (우메다·오사카성)', kw: /우메다|오사카성|유니버설|기타|USJ|Umeda|Hankyu|RIHGA|Imperial|Kita|Bay/i }] },
    SPK: { minNights: 3, reason: '삿포로 도심 ↔ 근교·오타루/온천 방면', zones: [{ label: '삿포로 도심 (오도리·스스키노)', kw: /오도리|스스키노|삿포로역|다누키|Odori|Susukino|Station/i }, { label: '오타루 · 나카지마/근교', kw: /오타루|조잔케이|모이와|비에이|Otaru|Jozankei|Nakajima|Prince/i }] },
    OKA: { minNights: 3, reason: '나하 남부 ↔ 중·북부(츄라우미) 편도 1.5h+', zones: [{ label: '나하 (남부 · 국제거리)', kw: /나하|국제거리|슈리|세나가|Naha|Kokusai/i }, { label: '중·북부 (차탄·온나손)', kw: /차탄|아메리칸|만좌모|츄라우미|온나|모토부|Chatan|Onna|Nago|Motobu/i }] },
    DAD: { minNights: 3, reason: '다낭 시내·해변 ↔ 호이안·남부 해변 분리', zones: [{ label: '다낭 (미케비치·시내)', kw: /미케|다낭|용다리|한시장|선짜|영흥사|바나힐|Yarra|Cozy|Golden|A La Carte|Sala|Han/i }, { label: '호이안 · 남부(오행산)', kw: /호이안|안방|올드타운|오행산|논누억|Furama|Hoi An|Non Nuoc|Marble/i }] },
    BKK: { minNights: 3, reason: '리버사이드·올드타운 ↔ 스쿰빗·시암 분리', zones: [{ label: '리버사이드 · 사톤', kw: /왕궁|왓|차오프라야|짜오프라야|아이콘시암|카오산|아시아티크|River|Sathorn|Silom|Khao/i }, { label: '스쿰빗 · 시암', kw: /시암|스쿰빗|짜뚜짝|야시장|Siam|Sukhumvit|Asok|Pratunam|Ratchada|Aira|Berkeley/i }] },
    CEB: { minNights: 3, reason: '막탄 리조트(호핑) ↔ 세부시티(쇼핑) 분리', zones: [{ label: '막탄섬 (리조트)', kw: /막탄|호핑|마리바고|라푸라푸|Mactan|Lapu|Maribago|Solea|Crimson/i }, { label: '세부시티 (도심)', kw: /세부시티|산페드로|마젤란|탑스힐|IT파크|아얄라|Bai|Cebu City|Ayala|Waterfront/i }] },
    HKG: { minNights: 3, reason: '구룡(침사추이) ↔ 홍콩섬(센트럴) 분리', zones: [{ label: '구룡 (침사추이·몽콕)', kw: /침사추이|몽콕|구룡|야시장|Kowloon|Tsim|Mong|Jordan|Nathan/i }, { label: '홍콩섬 (센트럴·완차이)', kw: /센트럴|소호|피크|코즈웨이|완차이|홍콩섬|Central|Wan Chai|Causeway|Admiralty/i }] },
    SIN: { minNights: 3, reason: '마리나베이 도심 ↔ 센토사섬(휴양) 분리', zones: [{ label: '도심 (마리나·오차드)', kw: /마리나|가든스|머라이언|차이나타운|아랍|오차드|Marina|Orchard|Bugis|Clarke|Lavender|Boss|Carlton/i }, { label: '센토사 · 하버프론트', kw: /센토사|유니버설|실로소|비보|Sentosa|Harbourfront|Village/i }] },
    SHA: { minNights: 3, reason: '푸시(와이탄·예원) ↔ 푸둥(루자쭈이) 분리', zones: [{ label: '푸시 (와이탄·난징동루)', kw: /와이탄|난징|예원|신천지|티엔즈팡|Bund|Nanjing|People|Xintiandi/i }, { label: '푸둥 (루자쭈이·디즈니)', kw: /푸둥|동방명주|상하이타워|디즈니|Pudong|Lujiazui|Disney/i }] },
    TPE: { minNights: 4, reason: '서부(시먼딩) ↔ 동부(신이·베이터우) 분리', zones: [{ label: '서부 (시먼딩·타이베이역)', kw: /시먼|용산사|중정|예류|지우펀|스펀|Ximen|Main|Datong/i }, { label: '동부 (신이·스린)', kw: /101|신이|샹산|스린|단수이|베이터우|Xinyi|Daan|Shilin|Zhongshan/i }] },
    FUK: { minNights: 4, reason: '하카타 ↔ 텐진·모모치/근교 분리', zones: [{ label: '하카타 · 나카스', kw: /하카타|캐널|나카스|Hakata|Nakasu|Gion/i }, { label: '텐진 · 모모치', kw: /텐진|오호리|모모치|후쿠오카타워|다자이후|유후인|Tenjin|Momochi/i }] },
    TAO: { minNights: 4, reason: '구시가지(잔교) ↔ 신시가지(5·4광장) 분리', zones: [{ label: '구시가지 (잔교·소어산)', kw: /잔교|성당|소어산|피차이위안|팔대관|Shinan|Zhanqiao|Signal/i }, { label: '신시가지 (5·4광장)', kw: /5·4|올림픽|맥주|타이둥|라오산|May|Shibei|Laoshan/i }] },
  };

  function getMealCostRange(tp, id, tierNum) {
    const t = tierNum === 3 ? 3 : (tierNum === 1 ? 1 : 2);
    const isHighOvs = tp === 'ovs' && ['TYO', 'OSA', 'FUK', 'SPK', 'OKA', 'HKG', 'SIN'].includes(id);
    if (tp === 'dom') return t === 1 ? '0.9~1.5만원' : t === 3 ? '3~6만원+' : '1.5~2.8만원';
    if (isHighOvs) return t === 1 ? '1~1.8만원' : t === 3 ? '4~8만원+' : '1.8~3.5만원';
    return t === 1 ? '0.5~1.2만원' : t === 3 ? '2.5~5만원+' : '1~2.2만원';
  }

  // Verified 2026 ticketing guides with freely licensed Wikimedia Commons real photos
  const TICKET_GUIDE = {
    JP: {
      flag: '🇯🇵', country: '일본', headline: 'IC카드(Suica/ICOCA) + 특급 지정석 교환',
      card: 'Suica / PASMO / ICOCA (실물 보증금 ¥500 · 아이폰 애플페이 지갑 즉시 발급)',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Suica_card_tap.jpg/960px-Suica_card_tap.jpg', cap: '개찰구 IC카드(Suica) 태그 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Nankai_50000_series_50002F.jpg/960px-Nankai_50000_series_50002F.jpg', cap: '간사이공항 난카이 특급 라피트 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/JRE_Series-E259R-Ne003.jpg/960px-JRE_Series-E259R-Ne003.jpg', cap: '나리타공항 JR N’EX 특급 (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>아이폰:</strong> [지갑] 앱 → [+] → [교통 카드] → 일본 → Suica/PASMO/ICOCA 발급(보증금 없음, 애플페이 카드 충전). <strong>안드로이드/실물:</strong> 공항·역 발매기에서 한국어 선택 후 구매(보증금 ¥500 + 충전금, 현금 기본).',
        '<strong>공항 특급(N’EX·스카이라이너·라피트·하루카):</strong> QR 바우처를 미리 샀다면 공항 전용 발매기(또는 매표소)에서 QR 스캔해 <strong>종이 지정석 티켓</strong>으로 교환합니다. (라피트는 디지털 승차권 가능)',
        '<strong>개찰구 주의:</strong> IC카드는 파란색 단말기에 가볍게 터치. 종이표가 <strong>2장(승차권+특급권)</strong>이면 2장을 겹쳐 투입구에 동시에 넣고 반대편에서 다시 챙기세요!',
        '<strong>환승·하차:</strong> 간사이공항역은 주황색(난카이 1·2번) / 파란색(JR 3·4번) 개찰구가 분리되어 있습니다.',
      ],
      tip: '일본 일반 발매기는 엔화 현금 충전이 기본이므로 소액 엔화(¥1,000·¥5,000)나 동전을 준비하세요.',
    },
    TW: {
      flag: '🇹🇼', country: '대만', headline: '이지카드(EasyCard) + 공항철도 보라색 직달차',
      card: '이지카드(悠遊卡) · 카드값 NT$100 (구매형 · 환불 불가, 잔액만 환불)',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Taoyuan_mrt_emu_linkou_station_20170302.jpg/960px-Taoyuan_mrt_emu_linkou_station_20170302.jpg', cap: '타오위안 공항철도 열차 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Taoyuan_Airport_MRT_Service%2C_Taoyuan_Airport_Terminal_2_20180512.jpg/960px-Taoyuan_Airport_MRT_Service%2C_Taoyuan_Airport_Terminal_2_20180512.jpg', cap: '타오위안공항 MRT 안내·발권 구역 (Wikimedia Commons)' },
      ],
      steps: [
        '공항 내 세븐일레븐/패밀리마트 또는 MRT 안내소에서 <strong>이지카드(NT$100)</strong>를 구입하고 현금(대만달러)으로 충전합니다. (카드값 NT$100은 환불 불가)',
        '<strong>타오위안 공항철도:</strong> 비자/마스터 컨택리스 카드나 애플페이·삼성페이도 개찰구 직접 태그 가능합니다.',
        '<strong>열차 색 구분:</strong> <strong>보라색(직달차·급행)</strong>은 타이베이역까지 약 35분 직행, 파란색(일반차)은 모든 역 정차(약 50분).',
        '<strong>버스 주의:</strong> 대만 시내버스는 탈 때·내릴 때 <strong>모두 태그</strong>하는 것이 안전합니다.',
      ],
      tip: '편의점·야시장 일부에서도 이지카드 결제가 가능해 남은 잔액을 쓰기 편합니다.',
    },
    HK: {
      flag: '🇭🇰', country: '홍콩', headline: '옥토퍼스 카드 + AEL 하차역 결제',
      card: '일반 옥토퍼스 보증금 HK$50 (최초 HK$150 = 보증금 50 + 충전 100)',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/K411-E111_MTR_Airport_Express_22-06-2020.jpg/960px-K411-E111_MTR_Airport_Express_22-06-2020.jpg', cap: '홍콩 AEL 공항철도 열차 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/MTR_free_ride_day_MTR_Bus_octopus_machine_01-10-2023.jpg/960px-MTR_free_ride_day_MTR_Bus_octopus_machine_01-10-2023.jpg', cap: '홍콩 옥토퍼스 단말기 (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>아이폰:</strong> <em>Octopus for Tourists</em> 앱 설치 후 애플페이로 즉시 발급. <strong>실물:</strong> 공항 AEL 고객센터에서 HK$150(보증금 50+충전 100)으로 구매(단기 환불 시 소액 수수료 발생 가능).',
        '<strong>AEL 공항철도 (특이!):</strong> 공항에서 탈 때는 <strong>개찰구가 없어 그대로 탑승</strong>하고, 구룡역·홍콩역에서 <strong>내릴 때</strong> QR 스캔 또는 옥토퍼스로 결제합니다.',
        '<strong>MTR 시내 지하철:</strong> 옥토퍼스 외에 비자·마스터 컨택리스 지원 개찰구(파란색)도 이용 가능합니다.',
        '<strong>트램(홍콩섬):</strong> <strong>뒤문으로 타고, 앞문으로 내릴 때</strong> 옥토퍼스를 태그합니다!',
      ],
      tip: '구룡·홍콩역 AEL 하차 후 지정 호텔 방면 이동은 택시나 MTR 환승을 이용하세요.',
    },
    SG: {
      flag: '🇸🇬', country: '싱가포르', headline: '별도 카드 없이 SimplyGo 해외카드 직접 태그',
      card: 'Visa/Mastercard 컨택리스(애플페이·삼성페이) 직접 태그 · 해외카드 관리수수료 SGD 0.60/이용일',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/CG2_Changi_Airport_MRT_Platforms_20260418_193715.jpg/960px-CG2_Changi_Airport_MRT_Platforms_20260418_193715.jpg', cap: '창이공항 MRT 승강장 CG2 (Wikimedia Commons)' },
      ],
      steps: [
        '한국에서 쓰던 <strong>해외결제 Visa/Mastercard</strong>(컨택리스 아이콘 표시) 또는 애플페이·삼성페이를 <strong>별도 발권 없이 개찰구에 바로 태그</strong>합니다.',
        '<strong>1인 1카드 원칙:</strong> 동행과 같은 카드로 연속 태그 불가! 반드시 사람마다 다른 카드(또는 실물카드/스마트폰 각각)를 쓰세요.',
        '<strong>수수료:</strong> 해외 발행 카드는 이용일 기준 <strong>하루 SGD 0.60(약 600원)</strong> 관리 수수료가 별도 부과됩니다(카드사 해외수수료 별도). 장기 체류 시 EZ-Link 구매가 유리할 수 있습니다.',
        '<strong>창이공항 환승:</strong> 공항역(CG2)에서 2정거장 후 <strong>타나메라(Tanah Merah)역</strong>에서 시내 본선(초록색)으로 갈아탑니다.',
      ],
      tip: '단말기 인식 오류를 막으려면 탈 때와 내릴 때 반드시 <strong>똑같은 기기/카드</strong>로 태그하세요.',
    },
    TH: {
      flag: '🇹🇭', country: '태국', headline: 'BTS(래빗카드·여권) ≠ MRT(비자/마스터 태그)',
      card: 'BTS·MRT 별도 운영(호환 불가) · 래빗카드 구매 시 여권 원본 필수',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/BTS_Bang_Bua_-_ticketing_machines_and_exits.jpg/960px-BTS_Bang_Bua_-_ticketing_machines_and_exits.jpg', cap: '방콕 BTS 발권기·개찰구 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/BKKARL_Siemens_Desiro_UK_Class260.2_WiteePhotography._For_wikipedia.jpg/960px-BKKARL_Siemens_Desiro_UK_Class260.2_WiteePhotography._For_wikipedia.jpg', cap: '수완나품 공항철도 ARL (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>지하철 MRT (파란색 등):</strong> 가장 편리! 비자/마스터 컨택리스 카드를 개찰구에 직접 태그합니다. (트래블월렛·트래블로그 가능)',
        '<strong>지상철 BTS (초록색):</strong> MRT와 <strong>호환 불가</strong>! 매표소에서 <strong>여권 원본</strong>을 제시해 래빗카드(Rabbit Card)를 발급받거나, 발매기에서 1회용 카드를 구매합니다(일부 기계는 동전 전용→창구 교환).',
        '<strong>공항철도 ARL:</strong> 수완나품 지하 B층 발매기에서 <strong>동전형 토큰</strong> 구매(현금) → 탈 때 태그, 내릴 때 투입구에 반납.',
        '<strong>택시 앱:</strong> 짐이 많거나 2~3인 이상이면 <strong>Grab / Bolt</strong> 앱(한국서 사전 설치·인증)이 훨씬 편하고 저렴합니다.',
      ],
      tip: '래빗카드 발급은 실명 등록 규정으로 여권 사본이 아닌 <strong>실물 여권</strong>이 필요합니다.',
    },
    VN: {
      flag: '🇻🇳', country: '베트남', headline: '그랩(Grab) 앱 필수 · 한국서 사전 카드 등록',
      card: '다낭·나트랑·푸꾸옥은 공항/시내 철도 없음 · Grab 요금 고정제',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/2024_Da_Nang_International_Airport_%28DAD%29_-_international_terminal_-_img_08.jpg/960px-2024_Da_Nang_International_Airport_%28DAD%29_-_international_terminal_-_img_08.jpg', cap: '다낭국제공항 국제선 터미널 (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>출국 전 한국에서:</strong> <strong>Grab</strong> 앱 설치 → 휴대폰 SMS 인증 → 해외결제 카드(트래블월렛·트래블로그 등) 등록까지 끝내세요. (현지 유심 교체 후 SMS 인증 번거로움)',
        '<strong>공항 픽업:</strong> 입국장을 나와 호객 기사를 무시하고 초록색 <strong>공식 Grab 픽업존</strong>으로 이동 → 서 있는 <strong>기둥 번호</strong>를 앱에 입력해 호출합니다.',
        '<strong>탑승 확인:</strong> 앱에 뜬 <strong>차량 번호판·차종·기사 이름</strong>을 반드시 눈으로 대조 후 탑승하세요.',
        '<strong>결제·공항세:</strong> 카드 등록 시 자동 결제되며, 일부 공항 출입료(소액)가 별도 합산될 수 있습니다.',
      ],
      tip: '호객 택시가 “내가 그랩이다”라며 폰을 보자고 해도 절대 응하지 말고 앱 번호판만 믿으세요.',
    },
    PH: {
      flag: '🇵🇭', country: '필리핀', headline: '그랩(Grab) 공식 부스 · 사전 고정요금 이용',
      card: '세부 막탄공항은 철도 없음 · GrabCar 고정요금 권장',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/MACTAN_CEBU_INTERNATIONAL_AIRPORT_AERIAL_VIEW.jpg/960px-MACTAN_CEBU_INTERNATIONAL_AIRPORT_AERIAL_VIEW.jpg', cap: '막탄 세부 국제공항 (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>출국 전:</strong> <strong>Grab</strong> 앱 설치 → 한국 번호 인증 → 해외결제 카드 등록(트래블카드 추천).',
        '<strong>막탄 세부공항 도착:</strong> 국제선(T2) 출구 밖 <strong>공식 Grab 부스/픽업 구역</strong> 안내 직원의 도움을 받아 호출할 수 있습니다.',
        '<strong>탑승:</strong> 앱에 표시된 차량 번호판 확인 후 탑승. 2~4인 + 캐리어 많으면 <strong>GrabCar 6-seater</strong> 선택!',
        '<strong>결제:</strong> 바가지 위험이 없는 사전 확정 요금으로 앱 자동 결제됩니다(현금 결제 시 잔돈 준비).',
      ],
      tip: '피크타임·호우 시 Grab 대기시간이 길어지면 공항 공식 화이트/옐로우 미터택시 승강장을 이용하세요.',
    },
    CN: {
      flag: '🇨🇳', country: '중국', headline: '알리페이(Alipay) · 위챗페이 교통 QR 태그',
      card: '실물 표 거의 불필요 · 출국 전 여권 실명인증 + 카드 등록 필수',
      photos: [
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Shanghai_Metro_Single_Journey_Ticket_with_QR_code_%28R%29-20260812.jpg/960px-Shanghai_Metro_Single_Journey_Ticket_with_QR_code_%28R%29-20260812.jpg', cap: '상하이 지하철 QR 승차권 (Wikimedia Commons)' },
        { src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/A_maglev_train_coming_out%2C_Pudong_International_Airport%2C_Shanghai.jpg/960px-A_maglev_train_coming_out%2C_Pudong_International_Airport%2C_Shanghai.jpg', cap: '상하이 푸둥공항 자기부상열차 (Wikimedia Commons)' },
      ],
      steps: [
        '<strong>출국 전 필수:</strong> <strong>알리페이(Alipay)</strong> & <strong>위챗페이(WeChat)</strong> 설치 → 한국 번호 가입 → <strong>여권 실명인증</strong> → 비자/마스터 해외결제 카드 등록.',
        '<strong>지하철·버스 QR 발급:</strong> 알리페이 홈 → <strong>[교통 / Transport]</strong> → 현재 도시(상하이·칭다오 등) 선택 → 무료 교통카드 활성화 → 개찰구 스캐너에 QR 태그!',
        '<strong>택시 호출:</strong> 알리페이 안의 <strong>[DiDi Travel(디디)]</strong> 미니프로그램(영문 지원)으로 목적지 영문 검색 후 호출·자동 결제.',
        '<strong>보안검색 필수:</strong> 중국 모든 지하철역 진입 시 공항처럼 <strong>X-ray 짐 검사</strong>를 거칩니다(이동 시간 5분 여유).',
      ],
      tip: '알리페이/위챗페이 모두 1건 200위안 이하 결제는 수수료 면제되는 경우가 많습니다(결제 전 화면 확인).',
    },
  };

  function openTicketingGuideModal(initCc = 'JP') {
    const cc = TICKET_GUIDE[initCc] ? initCc : ((OVS_INFO[initCc] && OVS_INFO[initCc].cc) || 'JP');
    const g = TICKET_GUIDE[cc];
    const keys = Object.keys(TICKET_GUIDE);
    const photos = g.photos || [];
    openModal('🎫 나라별 교통 발권 요령 · 실사진', `
      <div class="chip-strip" style="margin-bottom:10px;">
        ${keys.map((k) => `<button type="button" class="chip brand ${k === cc ? 'active' : ''}" data-tkcc="${k}" style="font-size:11px;padding:4px 9px;">${TICKET_GUIDE[k].flag} ${esc(TICKET_GUIDE[k].country)}</button>`).join('')}
      </div>
      <div style="font-size:15px;font-weight:900;color:var(--ink);">${g.flag} ${esc(g.country)} — ${esc(g.headline)}</div>
      <div style="font-size:11px;color:var(--brand-ink);font-weight:700;margin-top:3px;">💳 ${esc(g.card)}</div>
      ${photos.length ? `
        <div class="tk-gallery ${photos.length === 1 ? 'single' : ''}">
          ${photos.map((ph) => `
            <figure class="tk-fig">
              <img src="${esc(ph.src)}" alt="${esc(ph.cap)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').style.display='none'">
              <figcaption>${esc(ph.cap)}</figcaption>
            </figure>
          `).join('')}
        </div>
      ` : ''}
      <div style="margin-top:8px;">
        ${g.steps.map((st, i) => `<div class="tk-step"><span class="tk-num">${i + 1}</span><div>${st}</div></div>`).join('')}
      </div>
      <div class="notice" style="margin-top:8px;font-size:11px;">
        <strong>💡 핵심 팁:</strong> ${g.tip}
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:7px;">
        ※ 사진 출처: Wikimedia Commons (자유 라이선스 실사진) · 보증금·수수료·EMV 지원 노선은 변경될 수 있으므로 출발 전 공식 안내를 확인하세요.
      </div>
    `);
    $('#modalBody').querySelectorAll('[data-tkcc]').forEach((b) => {
      b.onclick = () => openTicketingGuideModal(b.dataset.tkcc);
    });
  }

  function getFoodPerPaxDay(tp, id, tier) {
    if (!tier || tier === 'none') return 0;
    const isHighOvs = tp === 'ovs' && ['TYO', 'OSA', 'FUK', 'SPK', 'OKA', 'HKG', 'SIN'].includes(id);
    const tbl = tp === 'dom'
      ? { save: 35000, normal: 55000, rich: 90000 }
      : isHighOvs
      ? { save: 40000, normal: 70000, rich: 120000 }
      : { save: 25000, normal: 45000, rich: 80000 };
    return tbl[tier] || 0;
  }

  function computePlanBudget(plan, overrideFoodTier = null) {
    const p = plan || { days: 1, items: [] };
    const meta = p.meta || null;
    const days = Math.max(p.days || (S.nights + 1), 1);
    const pax = Math.max((meta && meta.pax) || S.pax || 2, 1);
    const tp = (meta && meta.tp) || 'dom';
    const id = (meta && meta.id) || '';
    let flight = 0;
    let stay = 0;
    let transit = 0;
    let other = 0;
    if (meta && (meta.flightTotal != null || meta.stayTotal != null)) {
      const items = p.items || [];
      stay = items.filter((x) => x.cat === 'stay').reduce((a, x) => a + (Number(x.cost) || 0), 0);
      const flightItems = items.filter((x) => x.cat === 'flight');
      const itemAct = items.filter((x) => x.cat === 'act').reduce((a, x) => a + (Number(x.cost) || 0), 0);
      const itemFood = items.filter((x) => x.cat === 'food').reduce((a, x) => a + (Number(x.cost) || 0), 0);
      const itemFlight = flightItems.reduce((a, x) => a + (Number(x.cost) || 0), 0);
      if (tp === 'dom' && id === '제주') {
        const rentalPart = flightItems.filter((x) => String(x.name || '').includes('렌터카')).reduce((a, x) => a + (Number(x.cost) || 0), 0);
        transit = rentalPart;
        flight = itemFlight - rentalPart;
        other = itemAct + itemFood;
      } else if (tp === 'dom') {
        other = itemFlight + itemAct + itemFood;
      } else {
        const airportPart = flightItems.filter((x) => String(x.name || '').includes('공항') && String(x.name || '').includes('시내')).reduce((a, x) => a + (Number(x.cost) || 0), 0);
        flight = itemFlight - airportPart;
        transit = itemAct + airportPart;
        other = itemFood;
      }
    } else {
      for (const x of (p.items || [])) {
        const c = Number(x.cost) || 0;
        if (!(c > 0)) continue;
        if (x.cat === 'stay') stay += c;
        else if (x.cat === 'flight') flight += c;
        else other += c;
      }
    }
    const hasContent = Boolean((p.items && p.items.length) || (meta && Array.isArray(meta.stays) && meta.stays.length));
    const rawTier = overrideFoodTier || S.planFoodTier;
    const foodTier = ['none', 'save', 'normal', 'rich'].includes(rawTier) ? rawTier : 'normal';
    const foodPerPaxDay = hasContent ? getFoodPerPaxDay(tp, id, foodTier) : 0;
    const foodEst = hasContent ? (foodPerPaxDay * pax * days) : 0;
    const collectedTotal = flight + stay + transit + other;
    const grandTotal = collectedTotal + foodEst;
    const perPax = pax > 0 ? Math.round(grandTotal / pax) : 0;
    const perPaxDay = days > 0 ? Math.round(perPax / days) : 0;
    return { pax, days, flight, stay, transit, other, collectedTotal, foodTier, foodPerPaxDay, foodEst, grandTotal, perPax, perPaxDay };
  }

  function getRecommendedMoveDay(nights, dateStr = '') {
    const n = Math.max(Number(nights) || 0, 0);
    if (n < 2) return { n1: n, n2: 0, moveDay: 0, dateShort: '', reason: '1박 일정이라 1곳 숙박' };
    const n1 = Math.ceil(n / 2);
    const n2 = n - n1;
    const moveDay = n1 + 1;
    const dateShort = dateStr ? fmtDateShort(addDays(dateStr, n1)) : '';
    let reason = '';
    if (n === 2) reason = '짧은 2박은 연박이 편하며, 이동 시 1박+1박 균형 분할';
    else if (n === 3) reason = '전반 2박을 짐 이동 없이 여유롭게 보고 마지막 1박만 후반·귀국 동선으로 이동';
    else if (n === 4) reason = '2박+2박 균형 분할 · 정가운데 날(Day 3)에 두 권역을 자연스럽게 연결';
    else if (n === 5) reason = '전반 3박+후반 2박 · 첫 숙소 연박으로 체력 비축 후 후반 권역 이동';
    else reason = `전반 ${n1}박+후반 ${n2}박 균형 분할 (짐 이동 1회로 최소화)`;
    return { n1, n2, moveDay, dateShort, reason };
  }

  function resolvePlanDraft({ tp, id, date, nights, pax, style, stayMode = 'auto', splitN1 = 0, ttang = null, presetStay = null }) {
    const ym = MONTHS.includes(date.slice(0, 7)) ? date.slice(0, 7) : S.month;
    const endDate = addDays(date, nights);
    const days = nights + 1;
    const rooms = Math.max(1, Math.ceil(pax / 2));
    const usdKrw = FX.rates.KRW || 1340.71;
    const zoneCfg = SPLIT_ZONES[id] || null;

    let shouldSplit = false;
    if (nights >= 2) {
      if (stayMode === 'split') shouldSplit = true;
      else if (stayMode === 'single') shouldSplit = false;
      else shouldSplit = !!(zoneCfg && nights >= zoneCfg.minNights);
    }
    let splitReason = '';
    if (nights < 2) splitReason = '1박 일정이라 1곳 숙박';
    else if (shouldSplit) splitReason = zoneCfg ? zoneCfg.reason : `${nights}박 일정 2곳 분할`;
    else if (stayMode === 'single') splitReason = '짐 이동 없는 1곳 연박 선택';
    else if (zoneCfg) splitReason = `${nights}박은 1곳 연박 추천 (${zoneCfg.minNights}박↑ 이동 추천)`;
    else splitReason = '권역이 가까워 1곳 연박 추천';

    const recMove = getRecommendedMoveDay(nights, date);
    const customN1 = (splitN1 >= 1 && splitN1 < nights) ? Number(splitN1) : recMove.n1;
    const n1 = shouldSplit ? customN1 : nights;
    const n2 = shouldSplit ? nights - n1 : 0;
    const stays = [];
    let flightTotal = 0;
    let airportRtTotal = 0;
    let transitTotal = 0;
    let rentalInfo = null;
    let fareObj = null;
    let costObj = null;

    if (tp === 'ovs') {
      const c = CLIMATE[id];
      costObj = OVS_COSTS[id] || {};
      fareObj = getCityFareSummary(id, ym, date);
      const rawHotels = OVS_HOTELS[id] || [];
      let ordered = [...rawHotels];
      if (style === 'luxury') ordered.sort((a, b) => b.min_usd - a.min_usd);
      else if (style === 'unique') ordered.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
      else ordered.sort((a, b) => (b.tier === 'value' ? 1 : 0) - (a.tier === 'value' ? 1 : 0) || a.min_usd - b.min_usd);

      const pickOvs = (excludeName, kw) => {
        const pool = ordered.filter((h) => h.name !== excludeName);
        if (kw) {
          const hit = pool.find((h) => kw.test(h.name));
          if (hit) return { h: hit, matched: true };
        }
        return { h: pool[0] || null, matched: !kw };
      };
      const mkOvsLeg = (h, zLabel, matched, ln, sDay, ci, co) => {
        const perNight = h ? Math.round((h.min_usd * usdKrw) / 100) * 100 : (costObj.stay_krw || 0);
        const name = h ? h.name : `${c.name} 추천 호텔`;
        return {
          name,
          zone: zLabel,
          zoneMatched: matched,
          nights: ln,
          startDay: sDay,
          endDay: sDay + ln - 1,
          checkIn: ci,
          checkOut: co,
          perNight,
          total: perNight * ln * rooms,
          ota: h ? h.best_ota : '참고 시세',
          rating: h ? Number(h.rating).toFixed(1) : '',
          url: linkBooking(`${name} ${c.name}`, ci, co, pax),
        };
      };

      const useStay = !!(presetStay && presetStay.name && presetStay.tp === 'ovs' && presetStay.id === id);
      const p1 = pickOvs('', shouldSplit && zoneCfg ? zoneCfg.zones[0].kw : null);
      const h1 = useStay ? null : (p1.h || ordered[0] || null);
      const h1Name = useStay ? presetStay.name : (h1 ? h1.name : '');
      const p2 = shouldSplit ? pickOvs(h1Name, zoneCfg ? zoneCfg.zones[1].kw : null) : { h: null, matched: false };
      if (shouldSplit && !p2.h) { shouldSplit = false; splitReason = '등록 숙소 1곳 이하로 1곳 연박'; }
      const leg1Fixed = (ln, ci, co) => ({
        name: presetStay.name,
        zone: presetStay.area || c.name,
        zoneMatched: true,
        nights: ln,
        startDay: 1,
        endDay: ln,
        checkIn: ci,
        checkOut: co,
        perNight: Number(presetStay.perNight) || 0,
        total: (Number(presetStay.perNight) || 0) * ln * rooms,
        ota: presetStay.ota || '선택 숙소',
        rating: '',
        url: linkBooking(`${presetStay.name} ${c.name}`, ci, co, pax),
      });

      if (shouldSplit && p2.h) {
        const midDate = addDays(date, n1);
        stays.push(useStay ? leg1Fixed(n1, date, midDate) : mkOvsLeg(h1, zoneCfg ? zoneCfg.zones[0].label : '전반 숙소', p1.matched, n1, 1, date, midDate));
        stays.push(mkOvsLeg(p2.h, zoneCfg ? zoneCfg.zones[1].label : '후반 숙소', p2.matched, n2, n1 + 1, midDate, endDate));
      } else {
        stays.push(useStay ? leg1Fixed(nights, date, endDate) : mkOvsLeg(h1, c.name, true, nights, 1, date, endDate));
      }
      const useTtang = !!(ttang && ttang.p > 0 && ttang.app === id);
      flightTotal = (useTtang ? ttang.p : (fareObj.picked || 0)) * pax;
      airportRtTotal = (costObj.airport_rt_krw || 0) * pax;
      transitTotal = airportRtTotal + (costObj.daily_krw || 0) * days * pax;
    } else {
      const curSt = getDomesticStayCurated(id);
      const valRaw = sortDomesticStays(getDomesticStays(id), style === 'luxury' ? 'price' : style === 'unique' ? 'rating' : 'value');
      if (style === 'luxury') valRaw.reverse();
      const mapCur = (arr, kind) => (arr || []).map((s) => {
        const rt = getDomCuratedRate(s);
        return { name: s.name, area: s.area || id, perNight: rt ? rt.krw : 0, ota: rt ? rt.ota : 'OTA', rating: '', url: '', kind, isXot: true };
      });
      const mapVal = valRaw.map((s) => ({
        name: s.name, area: s.loc || id, perNight: s.price || 0, ota: s.ota || '여기어때', rating: s.rating ? String(s.rating) : '', url: s.url || '', kind: 'value', isXot: s.source === 'xotelo' || !s.url,
      }));
      const curLux = mapCur(curSt.luxury, 'luxury');
      const curUnq = mapCur(curSt.unique, 'unique');
      const rawAll = style === 'luxury' ? [...curLux, ...curUnq, ...mapVal]
        : style === 'unique' ? [...curUnq, ...curLux, ...mapVal]
        : [...mapVal, ...curUnq, ...curLux];
      const seen = new Set();
      const ordered = [];
      for (const s of rawAll) {
        if (seen.has(s.name)) continue;
        seen.add(s.name);
        ordered.push(s);
      }
      ordered.sort((a, b) => (b.perNight > 0 ? 1 : 0) - (a.perNight > 0 ? 1 : 0));

      const pickDom = (excludeName, kw) => {
        const pool = ordered.filter((h) => h.name !== excludeName);
        if (kw) {
          const hit = pool.find((h) => kw.test(`${h.name} ${h.area}`));
          if (hit) return { h: hit, matched: true };
        }
        return { h: pool[0] || null, matched: !kw };
      };
      const mkDomLeg = (h, zLabel, matched, ln, sDay, ci, co) => {
        const name = h ? h.name : `${id} 추천 숙소`;
        const perNight = h ? h.perNight : 0;
        const url = h ? (h.isXot ? linkBooking(`${name} ${id}`, ci, co, pax) : linkYeogi(h.url, ci, co, pax)) : linkBooking(id, ci, co, pax);
        return {
          name,
          area: h ? h.area : id,
          zone: zLabel,
          zoneMatched: matched,
          nights: ln,
          startDay: sDay,
          endDay: sDay + ln - 1,
          checkIn: ci,
          checkOut: co,
          perNight,
          total: perNight * ln * rooms,
          ota: h ? h.ota : '미수집',
          rating: h ? h.rating : '',
          kind: h ? h.kind : style,
          url,
        };
      };

      const useStay = !!(presetStay && presetStay.name && presetStay.tp === 'dom' && presetStay.id === id);
      const p1 = pickDom('', shouldSplit && zoneCfg ? zoneCfg.zones[0].kw : null);
      const h1 = useStay ? null : (p1.h || ordered[0] || null);
      const h1Name = useStay ? presetStay.name : (h1 ? h1.name : '');
      const p2 = shouldSplit ? pickDom(h1Name, zoneCfg ? zoneCfg.zones[1].kw : null) : { h: null, matched: false };
      if (shouldSplit && !p2.h) { shouldSplit = false; splitReason = '등록 숙소 1곳 이하로 1곳 연박'; }
      const leg1Fixed = (ln, ci, co) => ({
        name: presetStay.name,
        area: presetStay.area || id,
        zone: presetStay.area || id,
        zoneMatched: true,
        nights: ln,
        startDay: 1,
        endDay: ln,
        checkIn: ci,
        checkOut: co,
        perNight: Number(presetStay.perNight) || 0,
        total: (Number(presetStay.perNight) || 0) * ln * rooms,
        ota: presetStay.ota || '선택 숙소',
        rating: '',
        kind: presetStay.tier || style,
        url: presetStay.url || linkBooking(`${presetStay.name} ${id}`, ci, co, pax),
      });

      if (shouldSplit && p2.h) {
        const midDate = addDays(date, n1);
        stays.push(useStay ? leg1Fixed(n1, date, midDate) : mkDomLeg(h1, zoneCfg ? zoneCfg.zones[0].label : '전반 숙소', p1.matched, n1, 1, date, midDate));
        stays.push(mkDomLeg(p2.h, zoneCfg ? zoneCfg.zones[1].label : '후반 숙소', p2.matched, n2, n1 + 1, midDate, endDate));
      } else {
        stays.push(useStay ? leg1Fixed(nights, date, endDate) : mkDomLeg(h1, id, true, nights, 1, date, endDate));
      }

      if (id === '제주') {
        const small0 = JEJU_RENTAL.classes && JEJU_RENTAL.classes.small && JEJU_RENTAL.classes.small.items && JEJU_RENTAL.classes.small.items[0];
        if (small0 && small0.price > 0) {
          const isExact = nights === 3;
          const rCost = isExact ? small0.price : Math.round((small0.price / 3) * nights / 100) * 100;
          rentalInfo = {
            cost: rCost,
            isEst: !isExact,
            label: `${small0.model} (${small0.vendor})`,
            note: isExact
              ? `소형 최저 표본 ${small0.model} · ${small0.vendor} ${fmtWon(rCost)} (돌하루팡 72h·고급자차) · 차종 변경은 제주 상세`
              : `소형 최저 72h 표본(${fmtWon(small0.price)}) 일할 환산(추정) · 차종/날짜별 변동`,
          };
          transitTotal = rCost;
        }
      }
    }

    const stayTotal = stays.reduce((a, s) => a + s.total, 0);
    const collectedTotal = flightTotal + stayTotal + transitTotal;
    const foodPerPaxDay = getFoodPerPaxDay(tp, id, 'normal');
    const foodEstNormal = foodPerPaxDay * pax * days;
    const estGrandTotal = collectedTotal + foodEstNormal;

    return {
      tp, id, date, endDate, ym, nights, days, pax, rooms, style, stayMode,
      zoneCfg, splitUsed: shouldSplit && stays.length >= 2, splitReason, n1, n2,
      stays, fareObj, costObj, rentalInfo, ttang: (tp === 'ovs' && ttang && ttang.p > 0 && ttang.app === id) ? ttang : null,
      flightTotal, airportRtTotal, stayTotal, transitTotal, collectedTotal,
      foodEstNormal, estGrandTotal,
    };
  }

  function openAutoPlanModal(presetType = '', presetId = '', presetDate = '', presetNights = 0, presetTtang = null, presetStay = null, presetSpot = null) {
    const defKey = presetType && presetId ? `${presetType}:${presetId}` : 'ovs:OSA';
    const { d1 } = defaultDatesForMonth(S.month);
    const initDate = (presetTtang && presetTtang.d1) || presetDate || S.date || d1;
    const initNights = (presetTtang && presetTtang.n >= 1 && presetTtang.n <= 7) ? presetTtang.n : ((presetNights >= 1 && presetNights <= 7) ? presetNights : S.nights);
    const initPax = (presetTtang && presetTtang.mp > 1) ? Math.max(S.pax || 2, presetTtang.mp) : (S.pax || 2);
    let activeTtang = (presetTtang && presetTtang.p > 0 && presetTtang.app === presetId) ? { ...presetTtang } : null;
    let activeStay = (presetStay && presetStay.name && presetStay.id === presetId) ? { ...presetStay } : null;
    let activeSpot = (presetSpot && presetSpot.t) ? { ...presetSpot } : null;
    const isDomInit = defKey.startsWith('dom:');

    openModal('✨ 스마트 자동 일정 짜기', `
      <div class="notice">
        <strong>검증 데이터 기반 자동 편성:</strong> 항공권·실제 숙소·맛집·교통·렌터카를 조합해 Day별 일정과 예상 예산을 완성합니다. 동선이 넓으면 권역별 추천 숙소 2곳으로 자동 이동합니다.
      </div>
      <div id="apTtangBanner" style="display:none;padding:9px 11px;border-radius:12px;background:rgba(244,63,94,.14);border:1.5px solid rgba(244,63,94,.45);font-size:11.5px;margin-bottom:8px;line-height:1.4;"></div>
      <div id="apStayBanner" style="display:none;padding:9px 11px;border-radius:12px;background:rgba(16,185,129,.13);border:1.5px solid rgba(16,185,129,.42);font-size:11.5px;margin-bottom:8px;line-height:1.4;"></div>
      <div id="apStayAvailSlot" style="margin-bottom:8px;"></div>
      <form id="autoPlanForm" style="display:flex;flex-direction:column;gap:10px;">
        <div class="field">
          <label>여행지 선택</label>
          <select class="select" name="destKey" id="apDestKey">
            <optgroup label="✈ 해외 13개 도시">
              ${OVS_CODES.map((cd) => `<option value="ovs:${cd}" ${defKey === 'ovs:' + cd ? 'selected' : ''}>${CLIMATE[cd].flag} ${CLIMATE[cd].name} (${CLIMATE[cd].country})</option>`).join('')}
            </optgroup>
            <optgroup label="🗺 국내 ${getAllDomesticKeys().length}개 지역">
              ${getAllDomesticKeys().map((dk) => `<option value="dom:${esc(dk)}" ${defKey === 'dom:' + dk ? 'selected' : ''}>📍 ${esc(dk)}</option>`).join('')}
            </optgroup>
          </select>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>출발일</label>
            <input class="input" type="date" name="date" id="apDateInp" value="${esc(initDate)}" required>
          </div>
          <div class="field">
            <label>귀국일</label>
            <input class="input" type="date" id="apEndInp" min="${esc(addDays(initDate, 1))}" value="${esc(addDays(initDate, initNights))}" required>
            <input type="hidden" name="nights" id="apNightsSel" value="${initNights}">
          </div>
        </div>
        <div id="apNightsBadge" style="font-size:11.5px;font-weight:800;color:var(--brand-ink);margin-top:-4px;">🗓️ ${fmtDateDot(initDate)} ~ ${fmtDateDot(addDays(initDate, initNights))} · <strong>${initNights}박 ${initNights + 1}일</strong> (자동 계산)</div>
        <div id="apCheapTip" style="display:none;margin-top:-4px;"></div>
        <div class="form-grid">
          <div class="field">
            <label>인원</label>
            <select class="select" name="pax" id="apPaxSel">
              ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${initPax === p ? 'selected' : ''}>성인 ${p}명</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>숙소 스타일</label>
            <select class="select" name="style" id="apStyleSel">
              ${(() => { const ds = S.planFoodTier === 'rich' ? 'luxury' : wizWalletToStyle(); return `<option value="value" ${ds === 'value' ? 'selected' : ''}>💰 가성비</option><option value="luxury" ${ds === 'luxury' ? 'selected' : ''}>💎 고오오급 (럭셔리)</option><option value="unique" ${ds === 'unique' ? 'selected' : ''}>${isDomInit ? '✨ 이색 숙소 (한옥·힐링)' : '⭐ 인기·고평점'}</option>`; })()}
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label>숙소 이동 (동선)</label>
            <select class="select" name="stayMode" id="apStayModeSel">
              <option value="auto">🤖 자동 추천 (권장)</option>
              <option value="single">🏨 1곳 연박</option>
              <option value="split">🧳 2곳 권역 이동</option>
            </select>
          </div>
          <div class="field">
            <label>여행 페이스</label>
            <select class="select" name="pace">
              <option value="normal">⚖ 알차게</option>
              <option value="relaxed" ${activeStay && (activeStay.tier === 'luxury' || activeStay.tier === 'unique') ? 'selected' : ''}>🌿 여유·호캉스</option>
            </select>
          </div>
        </div>
        <div class="field" id="apMoveDayWrap" style="display:none;">
          <label>숙소 이동 날짜 (몇 일차에 옮길까요?)</label>
          <select class="select" name="splitN1" id="apMoveDaySel"></select>
        </div>
        <div id="apPreviewBox" class="ap-preview"></div>
        <button class="btn primary full" type="submit" style="min-height:44px;font-size:14.5px;">✨ 지금 바로 일정표 자동 생성</button>
      </form>
    `);

    const dSel = $('#apDestKey');
    const sSel = $('#apStyleSel');
    const prevBox = $('#apPreviewBox');
    const mvWrap = $('#apMoveDayWrap');
    const mvSel = $('#apMoveDaySel');
    let lastMvKey = '';
    let apAvailSeq = 0;
    const checkApStayAvail = async (tp, id, date, nights, pax, stay) => {
      const slot = $('#apStayAvailSlot');
      const mySeq = ++apAvailSeq;
      if (!slot || !stay || !(stay.yeogiId || stay.hotelKey)) {
        if (slot) slot.innerHTML = '';
        return;
      }
      const d2 = addDays(date, nights);
      const isDom = tp === 'dom';
      const cityName = isDom ? id : (CLIMATE[id]?.name || id);
      const freeEps = await ensureWorkerFreeEndpoints();
      if (mySeq !== apAvailSeq || !document.body.contains(slot)) return;
      if (!freeEps.length) { slot.innerHTML = ''; return; }
      slot.innerHTML = `<div class="split-stay-box is-hint">⏳ ${esc(fmtWinMd(date, d2))} (${nights}박) 예약 가능 여부 확인 중…</div>`;
      const res = await verifyOneStaySpan({ yeogiId: stay.yeogiId, hotelKey: stay.hotelKey, d1: date, d2, pax, freeEps, allowBundled: true });
      if (mySeq !== apAvailSeq || !document.body.contains(slot)) return;
      if (res.available === true && res.best) {
        slot.innerHTML = `<div class="split-stay-box is-hint" style="border-color:rgba(16,185,129,.4);color:#10b981;">✓ ${esc(fmtWinMd(date, d2))} 전 일정 예약 가능 · ${esc(res.best.ota)} 1박 ${res.best.taxIncl ? '' : '약 '}${fmtKrw(res.best.krw)} (${res.best.taxIncl ? '세금포함' : '세전'})</div>`;
        return;
      }
      if (res.available === false) {
        if (nights < 2 || nights > 10) {
          slot.innerHTML = `<div class="split-stay-box is-hint" style="color:#fb7185;">⛔ ${esc(fmtWinMd(date, d2))} (${nights}박) 선택 숙소 매진 — 다른 날짜 또는 숙소를 선택하세요.</div>`;
          return;
        }
        const item = { name: stay.name, yeogiId: stay.yeogiId || '', hotelKey: stay.hotelKey || '', taUrl: stay.taUrl || '', tier: stay.tier || 'value', isDom, cityName };
        const siblings = buildCityStaySiblings(isDom, id);
        const isAlive = () => mySeq === apAvailSeq && document.body.contains(slot);
        const paint = (sp) => {
          if (!isAlive() || !sp) return;
          slot.innerHTML = renderSplitStayBoxHtml(item, sp, pax);
          bindSplitPlanButtons(slot, () => { closeModal(); });
        };
        slot.innerHTML = `<div class="split-stay-box is-hint">🔍 ${nights}박 전 일정 매진 — 되는 날짜와 남은 일정 추천 숙소 확인 중…</div>`;
        const split = await resolveSplitStay(item, date, d2, pax, siblings, freeEps, isAlive, paint);
        paint(split);
      } else {
        slot.innerHTML = '';
      }
    };
    const updatePreview = (keepMove = false) => {
      const [tp, id] = dSel.value.split(':');
      const pax = Number($('#apPaxSel').value) || 2;
      const opt = sSel.querySelector('option[value="unique"]');
      if (opt) opt.textContent = tp === 'dom' ? '✨ 이색 숙소 (한옥·힐링)' : '⭐ 인기·고평점';
      const date = $('#apDateInp').value || d1;
      const endEl = $('#apEndInp');
      const nEl = $('#apNightsSel');
      let endVal = endEl ? endEl.value : addDays(date, initNights);
      const prevApN = Number(nEl.value) || initNights || 3;
      if (!endVal || endVal <= date) endVal = addDays(date, prevApN);
      const nights = calcNights(date, endVal, prevApN, 10);
      if (endEl) { endEl.value = addDays(date, nights); endEl.min = addDays(date, 1); }
      nEl.value = String(nights);
      const apNb = $('#apNightsBadge');
      if (apNb) apNb.innerHTML = `🗓️ ${fmtDateDot(date)} ~ ${fmtDateDot(addDays(date, nights))} · <strong>${nights}박 ${nights + 1}일</strong> (자동 계산)`;
      const apTipEl = $('#apCheapTip');
      if (apTipEl) {
        const cTip = getCheapestTripTip(tp, id, date, nights, pax);
        if (cTip && (cTip.date !== date || cTip.nights !== nights)) {
          apTipEl.style.display = 'block';
          apTipEl.innerHTML = `<button type="button" id="btnApplyApTip" style="width:100%;text-align:left;padding:5px 8px;border-radius:9px;border:1px solid rgba(16,185,129,.35);background:rgba(16,185,129,.1);color:#34d399;font-size:10.3px;font-weight:800;cursor:pointer;line-height:1.3;">${esc(cTip.text)} <span style="opacity:.85;float:right;">적용</span></button>`;
          const bAt = $('#btnApplyApTip');
          if (bAt) bAt.onclick = () => {
            $('#apDateInp').value = cTip.date;
            if (endEl) endEl.value = addDays(cTip.date, cTip.nights);
            nEl.value = String(cTip.nights);
            updatePreview(false);
          };
        } else {
          apTipEl.style.display = 'none';
        }
      }
      const style = sSel.value || 'value';
      const stayMode = $('#apStayModeSel').value || 'auto';
      const recMove = getRecommendedMoveDay(nights, date);
      const mvKey = `${nights}:${date}`;
      if (mvSel && (!keepMove || mvKey !== lastMvKey)) {
        const curVal = keepMove ? Number(mvSel.value) : 0;
        const pickedN1 = (curVal >= 1 && curVal < nights) ? curVal : recMove.n1;
        mvSel.innerHTML = nights >= 2 ? Array.from({ length: nights - 1 }, (_, i) => {
          const cn1 = i + 1;
          const ds = date ? ` · ${fmtDateShort(addDays(date, cn1))}` : '';
          return `<option value="${cn1}" ${cn1 === pickedN1 ? 'selected' : ''}>Day ${cn1 + 1}${ds} (${cn1}박+${nights - cn1}박)${cn1 === recMove.n1 ? ' ⭐추천' : ''}</option>`;
        }).join('') : '';
        lastMvKey = mvKey;
      }
      const chosenN1 = (mvSel && mvSel.value) ? Number(mvSel.value) : recMove.n1;
      const ttBanner = $('#apTtangBanner');
      if (activeTtang && (tp !== 'ovs' || id !== activeTtang.app || date !== activeTtang.d1 || nights !== Math.min(7, Math.max(1, activeTtang.n || 3)))) {
        activeTtang = null;
      }
      if (ttBanner) {
        if (activeTtang) {
          ttBanner.style.display = 'flex';
          ttBanner.style.justifyContent = 'space-between';
          ttBanner.style.alignItems = 'center';
          ttBanner.style.gap = '8px';
          ttBanner.innerHTML = `<div><strong style="color:#f43f5e;">🔥 땡처리 특가 적용 중 (수집시점)</strong><br>${esc(activeTtang.dep_ko)}→${esc(activeTtang.city)} (${esc(activeTtang.air)}) · <strong>1인 ${fmtWon(activeTtang.p)}</strong> · 수집시 ${activeTtang.s}석${activeTtang.mp > 1 ? ` · ${activeTtang.mp}인↑ 필수` : ''} · 예약 시 매진 여부 확인</div><button type="button" id="btnClearApTtang" class="mini-btn" style="flex:none;">해제</button>`;
          const clr = $('#btnClearApTtang');
          if (clr) clr.onclick = () => { activeTtang = null; updatePreview(true); };
        } else {
          ttBanner.style.display = 'none';
        }
      }
      const stBanner = $('#apStayBanner');
      if (activeStay && (tp !== activeStay.tp || id !== activeStay.id)) activeStay = null;
      if (stBanner) {
        if (activeStay || activeSpot) {
          stBanner.style.display = 'flex';
          stBanner.style.justifyContent = 'space-between';
          stBanner.style.alignItems = 'center';
          stBanner.style.gap = '8px';
          const parts = [];
          if (activeStay) parts.push(`<strong style="color:#10b981;">🏨 기준 숙소 고정</strong>: ${esc(activeStay.name)}${activeStay.perNight > 0 ? ` · 1박 ${fmtWon(activeStay.perNight)}` : ' · 요금 미수집'}`);
          if (activeSpot) parts.push(`<strong style="color:var(--brand);">⭐ 필수 명소 포함</strong>: ${esc(activeSpot.t)}`);
          stBanner.innerHTML = `<div style="min-width:0;">${parts.join('<br>')}</div><button type="button" id="btnClearApStay" class="mini-btn" style="flex:none;">해제</button>`;
          const clrS = $('#btnClearApStay');
          if (clrS) clrS.onclick = () => { activeStay = null; activeSpot = null; updatePreview(true); };
        } else {
          stBanner.style.display = 'none';
        }
      }
      const dr = resolvePlanDraft({ tp, id, date, nights, pax, style, stayMode, splitN1: chosenN1, ttang: activeTtang, presetStay: activeStay });
      checkApStayAvail(tp, id, date, nights, pax, activeStay);
      if (mvWrap) mvWrap.style.display = (dr.splitUsed && nights >= 2) ? '' : 'none';
      const foodTier = ['none', 'save', 'normal', 'rich'].includes(S.planFoodTier) ? S.planFoodTier : 'normal';
      const foodEst = getFoodPerPaxDay(tp, id, foodTier) * pax * dr.days;
      const grandEst = dr.collectedTotal + foodEst;
      const perPaxEst = Math.round(grandEst / pax);
      const stayTxt = dr.splitUsed
        ? `🧳 <strong>2곳 이동:</strong> ${esc(dr.stays[0].name)}(${dr.stays[0].nights}박) → ${esc(dr.stays[1].name)}(${dr.stays[1].nights}박)`
        : `🏨 <strong>1곳 연박:</strong> ${esc(dr.stays[0].name)}(${dr.nights}박)`;
      const tierLbl = { none: '미포함', save: '절약', normal: '보통', rich: '여유' }[foodTier];
      const hasUnmatched = dr.stays.some((s) => s.zoneMatched === false);
      const rentalEstTag = dr.rentalInfo && dr.rentalInfo.isEst ? ' · 렌터카 일할추정' : '';
      const ppColl = Math.round(dr.collectedTotal / pax);
      const ppFood = Math.round(foodEst / pax);
      const exclTag = tp === 'ovs' && dr.flightTotal === 0 ? ' · 항공 미수집·별도' : (tp === 'dom' && id === '제주' ? ' · 항공 별도' : (tp === 'dom' ? ' · 왕복교통 별도' : ''));
      prevBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
          <strong style="color:var(--brand-ink);">💰 ${dr.nights}박 ${dr.days}일 · 1인 기준</strong>
          <strong style="font-size:15.5px;color:var(--brand);">${fmtWon(perPaxEst)}</strong>
        </div>
        <div style="font-size:11px;color:var(--ink-2);">
          1인 수집 ${fmtWon(ppColl)}${rentalEstTag}${ppFood > 0 ? ` + 식비·${tierLbl} 추정 ${fmtWon(ppFood)}` : ' · 식비 미포함'}${exclTag}${pax > 1 ? ` · (${pax}명 총 ${fmtWon(grandEst)})` : ''}
        </div>
        <div style="font-size:11px;color:var(--ink-2);margin-top:3px;">${stayTxt}</div>
        <div style="font-size:10px;color:var(--muted);margin-top:1px;">${esc(dr.splitReason)}${hasUnmatched ? ' · 일부 숙소 지도서 위치 확인' : ''}</div>
        ${dr.splitUsed && recMove.moveDay ? `<div style="font-size:10px;color:var(--brand-ink);margin-top:2px;">💡 추천 이동일: <strong>Day ${recMove.moveDay}${recMove.dateShort ? ` (${recMove.dateShort})` : ''}</strong> — ${esc(recMove.reason)}</div>` : ''}
        ${date ? `<div class="wx-strip" data-wx-strip hidden>${Array.from({ length: Math.min(dr.days, 8) }, (_, i) => {
          const dds = addDays(date, i);
          return `<span class="wx-strip-item" data-wx-item hidden>${Number(dds.slice(5, 7))}/${Number(dds.slice(8, 10))}${wxSlotHtml(tp, id, dds, 'mini')}</span>`;
        }).join('')}</div>` : ''}
      `;
      hydrateWeatherSlots(prevBox);
    };
    ['apDestKey', 'apDateInp', 'apEndInp', 'apPaxSel', 'apStyleSel', 'apStayModeSel'].forEach((eid) => {
      const el = $('#' + eid);
      if (el) el.onchange = () => updatePreview(false);
    });
    if (mvSel) mvSel.onchange = () => updatePreview(true);
    if (activeStay) {
      const smSel = $('#apStayModeSel');
      if (smSel) smSel.value = 'single';
      if (activeStay.tier && ['value', 'luxury', 'unique'].includes(activeStay.tier)) sSel.value = activeStay.tier;
    }
    updatePreview(false);

    $('#autoPlanForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const [tp, id] = String(fd.get('destKey')).split(':');
      const date = String(fd.get('date') || d1);
      const nights = Number(fd.get('nights')) || 3;
      const pax = Number(fd.get('pax')) || 2;
      const style = String(fd.get('style') || 'value');
      const stayMode = String(fd.get('stayMode') || 'auto');
      const splitN1 = Number(fd.get('splitN1')) || 0;
      const pace = String(fd.get('pace') || 'normal');
      generateSmartItinerary({ tp, id, date, nights, pax, style, stayMode, pace, splitN1, ttang: activeTtang, presetStay: activeStay, presetSpot: activeSpot });
      applyFoodTierToPlan(S.plan, S.planFoodTier || 'normal');
      upsertSavedPlan(S.plan, { setActive: true });
      closeModal();
      closeDetail();
      S.planExpandedId = S.activePlanId;
      S.tab = 'plan';
      S.planView = 'detail';
      S.activePlanDay = 1;
      persist();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`✨ 내 일정에 자동 저장됨! (총 ${S.savedPlans.length}개${S.savedPlans.length >= 2 ? ' · 비교 가능' : ''})`);
    };
  }

  function classifyFoodTier(f) {
    const txt = `${f.cat || ''} ${f.award || ''} ${f.menu || ''} ${f.name || ''}`;
    if (/오마카세|미슐랭\s*[123]스타|파인다이닝|풀코스|코스요리|한우|스테이크|킹크랩|대게|랍스터|씨푸드|흑돼지|숙성|뼈등심|전복|카이센동|제이타쿠|푸팟퐁|칠리크랩|베이징덕|장어|히츠마부시|와규|스시|갈치조림|횟집|복어|참치|샤브샤브|스키야키|징기스칸|호텔|게살 오믈렛/.test(txt)) {
      return 3; // rich (여유)
    }
    if (/가성비|길거리|간식|시장|분식|국수|라멘|소바|우동|쌀국수|반미|반쎄오|팟타이|타코야키|국밥|순대|김밥|칼국수|냉면|막국수|만두|죽|토스트|샌드위치|면·|튀김|꼬치|호커|야시장|우육면|완탕|미꽝|분짜|짜장|짬뽕|백반|순두부|콩나물|해장국|비빔밥|치킨|피자|버거|베이커리|카페/.test(txt)) {
      return 1; // save (절약)
    }
    return 2; // normal (보통)
  }

  function getVerifiedFoodPool(tp, id) {
    if (tp === 'ovs') {
      return [...((D.ovs_food && D.ovs_food[id]) || [])].map((f, idx) => ({
        ...f,
        _tier: classifyFoodTier(f),
        _idx: idx,
      }));
    }
    const curFoods = getDomesticFoodCurated(id);
    const revFoods = getDomesticFoods(id).map((f) => ({
      name: f.place?.title || '',
      area: f.place?.addr || id,
      menu: f.place?.cat || '지역 인기 식당',
      tip: f.rev?.review ? String(f.rev.review).slice(0, 48) : '',
      cat: f.place?.cat || '',
    })).filter((x) => x.name);
    const seen = new Set();
    const out = [];
    for (const f of [...curFoods, ...revFoods]) {
      if (seen.has(f.name)) continue;
      seen.add(f.name);
      out.push({ ...f, _tier: classifyFoodTier(f), _idx: out.length });
    }
    return out;
  }

  function applyFoodTierToPlan(plan, tier) {
    if (!plan || !Array.isArray(plan.items) || !plan.meta || !plan.meta.tp || !plan.meta.id) {
      return { slots: 0, changed: 0, poolSize: 0 };
    }
    const { tp, id, splitUsed, stays } = plan.meta;
    const n1 = (splitUsed && stays && stays[0]) ? stays[0].nights : (plan.days || 1);
    const zoneCfg = splitUsed ? (SPLIT_ZONES[id] || null) : null;
    const targetSlots = plan.items
      .filter((it) => it.cat === 'food' && (it.autoFood || /^\[(점심|저녁)\]/.test(String(it.name || ''))))
      .sort((a, b) => (a.day - b.day) || String(a.time || '').localeCompare(String(b.time || '')));
    if (!targetSlots.length) return { slots: 0, changed: 0, poolSize: 0 };

    const cityName = tp === 'ovs' ? ((CLIMATE[id] && CLIMATE[id].name) || id) : id;
    let changed = 0;

    if (tier === 'none') {
      for (const it of targetSlots) {
        const meal = it.meal || (String(it.name).startsWith('[저녁]') ? '저녁' : '점심');
        const nextName = `[${meal}] 자유 식사 (식비 미포함)`;
        if (it.name !== nextName) changed++;
        it.name = nextName;
        it.note = '식비 미포함 설정 · 현지에서 자유롭게 선택 (지도에서 주변 맛집 탐색)';
        it.menu = '';
        it.foodTier = 0;
        it.mapUrl = tp === 'ovs' ? linkGoogleMap(`${cityName} restaurant`) : linkKakaoMap(`${id} 맛집`);
        it.autoFood = true;
        it.meal = meal;
        it.cost = 0;
      }
      return { slots: targetSlots.length, changed, poolSize: 0 };
    }

    const pool = getVerifiedFoodPool(tp, id);
    const want = tier === 'rich' ? [3, 2, 1] : (tier === 'save' ? [1, 2, 3] : [2, 1, 3]);
    const tierBadge = tier === 'rich' ? '여유' : (tier === 'save' ? '절약' : '보통');
    const used = new Set();
    let rr = 0;

    const inZone = (f, isH2) => {
      if (!zoneCfg) return false;
      const txt = `${f.name} ${f.area || ''}`;
      return (isH2 ? zoneCfg.zones[1].kw : zoneCfg.zones[0].kw).test(txt);
    };
    const DISH_KW_RE = /고기국수|국수|라멘|우동|소바|파스타|국밥|해장국|우육면|흑돼지|삼겹살|돈카츠|초밥|스시|회|카페|빵|베이커리|피자|버거|치킨|쌀국수|분짜|딤섬|반미|순두부|막국수|갈치|비빔밥|닭갈비|만두|교자|타코|오코노미|텐동|카레|곱창|냉면|칼국수|샤오롱바오|전복/;
    const MICHELIN3_RE = /미슐랭\s*3|3스타|3-star/i;
    const dishKwOf = (f) => {
      const m = `${f.name || ''} ${f.menu || ''}`.match(DISH_KW_RE);
      return m ? m[0].replace('고기국수', '국수') : '';
    };
    let lastKw = '';
    const kwCount = new Map();
    const pick = (isH2, meal) => {
      if (!pool.length) return null;
      const order = tier === 'normal' ? (meal === '저녁' ? [2, 3, 1] : [2, 1, 3]) : want;
      const unused = pool.filter((f) => !used.has(f));
      if (!unused.length) return null;
      // Avoid forcing Michelin 3-star into save/normal tiers when alternatives exist
      const eligible = tier !== 'rich' && unused.some((f) => !MICHELIN3_RE.test(`${f.award || ''} ${f.tip || ''}`))
        ? unused.filter((f) => !MICHELIN3_RE.test(`${f.award || ''} ${f.tip || ''}`))
        : unused;
      const score = (f) => {
        const kw = dishKwOf(f);
        const tIdx = Math.max(0, order.indexOf(f._tier));
        const repeatPen = (kw && kw === lastKw ? 6 : 0) + (kw ? (kwCount.get(kw) || 0) * 5 : 0);
        const zonePen = inZone(f, isH2) ? 0 : 1.5;
        return tIdx * 3 + repeatPen + zonePen + f._idx * 0.01;
      };
      eligible.sort((a, b) => score(a) - score(b));
      const chosen = eligible[0];
      used.add(chosen);
      const cKw = dishKwOf(chosen);
      lastKw = cKw;
      if (cKw) kwCount.set(cKw, (kwCount.get(cKw) || 0) + 1);
      return chosen;
    };

    for (const it of targetSlots) {
      const meal = it.meal || (String(it.name).startsWith('[저녁]') ? '저녁' : '점심');
      const isH2 = !!(splitUsed && it.day > n1);
      const fd = pick(isH2, meal);
      const nextName = fd ? `[${meal}] ${fd.name}` : `[${meal}] ${cityName} 자유 식사 · 카페`;
      const fTierTag = fd ? (fd._tier === 3 ? '여유' : fd._tier === 1 ? '절약' : '보통') : tierBadge;
      const cleanMenu = fd && fd.menu && fd.menu !== '지역 인기 식당' && fd.menu !== '현지 맛집' ? fd.menu : '';
      const nextNote = fd
        ? `[${fTierTag}] ${fd.area}${cleanMenu ? ' · ' + cleanMenu : ''}${fd.award ? ' (' + fd.award + ')' : (fd.tip ? ' · ' + fd.tip : '')}`
        : `등록된 추천 식당을 모두 배치했어요 · 지도에서 주변 ${tierBadge} 맛집 탐색`;
      if (it.name !== nextName || it.note !== nextNote) changed++;
      it.name = nextName;
      it.note = nextNote;
      it.menu = cleanMenu;
      it.foodTier = fd ? fd._tier : (tier === 'rich' ? 3 : tier === 'save' ? 1 : 2);
      it.mapUrl = tp === 'ovs'
        ? linkGoogleMap(fd ? (fd.q || fd.name) : `${cityName} ${meal === '저녁' ? 'dinner' : 'lunch'}`)
        : linkKakaoMap(`${id} ${fd ? fd.name : '맛집'}`);
      it.autoFood = true;
      it.meal = meal;
    }
    return { slots: targetSlots.length, changed, poolSize: pool.length };
  }

  // Verified official airport & zone transit guides (exact next-train time & variable doors are NEVER guessed)
  const TRANSIT_GUIDE = {
    TYO: {
      airIn: { mode: "JR 나리타 익스프레스(N'EX) · 게이세이 스카이라이너", dir: "도쿄·신주쿠(N'EX) / 닛포리·우에노(스카이라이너)", headway: "N'EX 약 30~40분 / 스카이라이너 약 20~40분", platform: 'T1 지하: JR 1·2번 / 게이세이 3~5번 (T2·3·세부 선로 전광판 확인)', side: '섬식 승강장 · 문 좌·우는 역·열차별 상이 (길찾기 확인)' },
      airOut: { mode: "JR N'EX / 게이세이 스카이라이너", dir: '나리타공항(Narita Airport) 방면', headway: "N'EX 약 30~40분 / 스카이라이너 약 20~40분", platform: '출발역 전광판 확인', side: '현장 전광판·길찾기 확인' },
      zone: { mode: 'JR 야마노테선(초록)·주오선(주황) / 게이큐선(하네다)', dir: '목적지 방면 (길찾기 확인)', headway: '주간 약 3~6분', platform: '출발역 전광판 확인', side: '진행방향·역별 상이 (길찾기 확인)' },
    },
    OSA: {
      airIn: { mode: '난카이 특급 라피트(Rapi:t · 주황색) / JR 하루카(파란색)', dir: '난바(難波) 방면 (JR: 오사카·교토 방면)', headway: '라피트 약 30~60분 (공항급행 합산 더 잦음)', platform: '간사이공항역 1·2번(난카이) / 3·4번(JR) · 세부 선로 전광판 확인', side: '섬식 승강장 · 좌·우 선로는 출발 전광판 확인' },
      airOut: { mode: '난카이 특급 라피트(Rapi:t) / 공항급행', dir: '간사이공항(関西空港) 방면', headway: '라피트 약 30~60분', platform: '난카이 난바역 특급 9번 승강장 (타 역·열차 전광판 확인)', side: '현장 전광판·길찾기 확인' },
      zone: { mode: '오사카 메트로 미도스지선(M · 빨간색)', dir: '우메다·신오사카 방면 (북행)', headway: '약 3~5분', platform: 'M선 북행 승강장 (전광판 확인)', side: '역별 상이 (길찾기 확인)' },
    },
    FUK: {
      airIn: { mode: '국제→국내선 무료 셔틀 + 지하철 공항선(K · 주황)', dir: '하카타·텐진·메이노하마 방면', headway: '셔틀 약 5~6분 / 지하철 약 4~8분', platform: '후쿠오카공항역(K13 · 국내선 지하) 단일 방면 (1·2번 전광판 확인)', side: '시종착 섬식 · 먼저 출발하는 열차 탑승' },
      airOut: { mode: '지하철 공항선(K) + 국내→국제선 무료 셔틀', dir: '후쿠오카공항(K13) 방면', headway: '약 4~8분', platform: '공항 방면 승강장 (전광판 확인)', side: '현장 전광판 확인' },
      zone: { mode: '지하철 공항선(K · 주황) 또는 니시테츠 버스', dir: '텐진(K08)·메이노하마 방면', headway: '약 4~8분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    SPK: {
      airIn: { mode: 'JR 쾌속 에어포트 (Rapid Airport)', dir: '삿포로·오타루 방면', headway: '주간 약 10분 (시간당 약 6편)', platform: '신치토세공항역(국내선 B2F) 1면 2선 (전광판 확인)', side: '섬식 승강장 · 출발 전광판 확인' },
      airOut: { mode: 'JR 쾌속 에어포트', dir: '신치토세공항 방면', headway: '주간 약 10분', platform: '삿포로역 전광판 확인', side: '현장 전광판 확인' },
      zone: { mode: '삿포로 지하철 난보쿠선(N) 또는 택시', dir: '목적지 방면', headway: '약 5~8분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    OKA: {
      airIn: { mode: '유이레일 (오키나와 도시 모노레일)', dir: '데다코우라니시(てだこ浦西) 방면', headway: '혼잡 약 4~6분 / 평시 약 8~10분', platform: '나하공항역(2층 연결) 1번(주)·2번(혼잡시 보조)', side: '고가 섬식 승강장 · 전광판 확인' },
      airOut: { mode: '유이레일 모노레일', dir: '나하공항(那覇空港) 방면', headway: '약 4~10분', platform: '전광판 확인', side: '길찾기 확인' },
      zone: { mode: '렌터카 자차 또는 공항 리무진버스', dir: '중·북부(차탄·온나손) 방면', headway: '노선별 상이 (렌터카 권장)', platform: '정류장·터미널 안내 확인', side: '승하차장 안내 확인', drive: true },
    },
    TPE: {
      airIn: { mode: '타오위안 공항철도(A선) 직달차(보라색)', dir: '타이베이역(A1 · Taipei Main) 방면', headway: '직달차 약 15분 (일반차 합산 약 7.5분)', platform: 'T1(A12) 지하 B2 섬식 2선 · 보라색 직달차 표지 확인', side: '타이베이역 방면 전광판 확인' },
      airOut: { mode: '타오위안 공항철도 직달차(보라색)', dir: '공항 제1·2터미널 방면', headway: '직달차 약 15분', platform: '타이베이역 A1 전광판 확인', side: '현장 안내 확인' },
      zone: { mode: '타이베이 MRT (판난선 파랑 / 단수이신이선 빨강)', dir: '목적지 방면', headway: '약 3~6분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    HKG: {
      airIn: { mode: 'AEL 공항철도 (Airport Express)', dir: '청이·구룡(Kowloon)·홍콩(Hong Kong) 방면', headway: '약 10~12분', platform: '입국장 바로 앞 AEL 전용 승강장 (하차역 결제)', side: '단일 방면 · 현장 안내 확인' },
      airOut: { mode: 'AEL 공항철도', dir: '공항(Airport) 방면', headway: '약 10~12분', platform: '홍콩역·구룡역 AEL 전용 승강장', side: '현장 안내 확인' },
      zone: { mode: 'MTR 췬완선(빨강) 또는 택시', dir: '센트럴(Central) 방면', headway: '약 2~4분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    SIN: {
      airIn: { mode: 'MRT 공항 지선 + 이스트웨스트선(초록) 환승', dir: '타나메라(EW4)역 환승 → 시내(Tuas Link 방면)', headway: '지선 약 10~15분', platform: '창이공항역(CG2 · T2·T3 지하) · 타나메라 환승 안내 확인', side: '환승 좌·우 문은 현장 안내 확인' },
      airOut: { mode: 'MRT 이스트웨스트선 → 타나메라역 환승 / 그랩', dir: '창이공항(Changi Airport) 방면', headway: '약 10~15분', platform: '전광판 확인', side: '현장 안내 확인' },
      zone: { mode: '그랩(Grab) 택시 또는 MRT+센토사 익스프레스', dir: '하버프론트·센토사 방면', headway: '수시(그랩) / MRT 약 3~5분', platform: '호출 앱 승차구역 / 전광판 확인', side: '길찾기 확인' },
    },
    BKK: {
      airIn: { mode: '공항철도 ARL (수완나품) 또는 그랩(Grab) 택시', dir: '파야타이(Phaya Thai) 방면 (BTS 환승)', headway: '평일 혼잡 약 10분 / 평시·주말 약 12분', platform: '수완나품 지하 B층 ARL 전용 승강장', side: '현장 안내 확인' },
      airOut: { mode: '그랩/볼트 택시 (짐 많을 시) 또는 ARL', dir: '공항 방면', headway: 'ARL 약 10~12분', platform: '전광판 확인', side: '현장 안내 확인' },
      zone: { mode: '그랩(Grab)·볼트 택시 또는 BTS', dir: '스쿰빗·시암 방면', headway: 'BTS 약 3~6분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    DAD: {
      airIn: { mode: '그랩(Grab) 택시 (철도 없음 · 짐 이동 최적)', dir: '시내·미케비치 방면', headway: '앱 수시 호출', platform: '공항 입국장 밖 공식 Grab 픽업존', side: '차량 번호 확인 후 탑승', drive: true },
      airOut: { mode: '그랩(Grab) 택시', dir: '다낭국제공항(DAD)', headway: '앱 수시 호출', platform: '호텔 로비 앞 픽업', side: '차량 번호 확인', drive: true },
      zone: { mode: '그랩(Grab) 택시', dir: '호이안·남부 해변 방면', headway: '앱 수시 호출', platform: '호텔 로비 앞 픽업', side: '차량 번호 확인', drive: true },
    },
    CEB: {
      airIn: { mode: '그랩(Grab) 택시 (철도 없음 · 짐 이동 최적)', dir: '막탄·세부시티 방면', headway: '앱 수시 호출', platform: '공항 공식 Grab 픽업 부스', side: '차량 번호 확인 후 탑승', drive: true },
      airOut: { mode: '그랩(Grab) 택시', dir: '막탄세부국제공항(CEB)', headway: '앱 수시 호출', platform: '호텔 로비 앞 픽업', side: '차량 번호 확인', drive: true },
      zone: { mode: '그랩(Grab) 택시', dir: '세부시티 방면', headway: '앱 수시 호출', platform: '호텔 로비 앞 픽업', side: '차량 번호 확인', drive: true },
    },
    SHA: {
      airIn: { mode: '상하이 지하철 2호선(초록) / 자기부상열차(Maglev)', dir: '인민광장(2호선) / 룽양루역(자기부상)', headway: '2호선 약 5~9분 / 자기부상 약 15~20분', platform: '푸둥공항 T1·T2 중앙 교통허브 · 전광판 확인', side: '현장 안내 확인' },
      airOut: { mode: '지하철 2호선 또는 디디(DiDi) 택시', dir: '푸둥공항(PVG) 방면', headway: '약 5~9분', platform: '전광판 확인', side: '현장 안내 확인' },
      zone: { mode: '지하철 2호선(초록) 또는 디디(DiDi) 택시', dir: '푸둥·루자쭈이 방면', headway: '약 3~6분', platform: '전광판 확인', side: '길찾기 확인' },
    },
    TAO: {
      airIn: { mode: '칭다오 지하철 8호선 또는 디디(DiDi) 택시', dir: '칭다오북역 방면 (시내 환승)', headway: '실시간 길찾기 확인', platform: '자오둥공항 교통센터(GTC) 전광판 확인', side: '현장 안내 확인' },
      airOut: { mode: '지하철 8호선 또는 디디 택시', dir: '자오둥공항(TAO) 방면', headway: '길찾기 확인', platform: '전광판 확인', side: '현장 안내 확인' },
      zone: { mode: '디디(DiDi) 택시 또는 지하철 2·3호선', dir: '5·4광장 방면', headway: '길찾기 확인', platform: '전광판 확인', side: '길찾기 확인' },
    },
    제주: { zone: { mode: '렌터카 자차 (짐 이동 최적)', dir: '서귀포·중문 ↔ 제주시·동부', headway: '자차 상시 (네비 실시간 경로)', platform: '해당 없음 (도로 이동)', side: '네비게이션 안내 확인', drive: true } },
    부산: { zone: { mode: '부산도시철도 2호선(초록) 또는 카카오T 택시', dir: '해운대 ↔ 광안·수영·서면 방면', headway: '실시간 길찾기 확인', platform: '역별 전광판 확인', side: '진행방향별 상이 (네이버지도·길찾기 확인)' } },
    서울: { zone: { mode: '수도권 지하철 (2·3·신분당선 등) 또는 택시', dir: '강북 ↔ 강남·잠실 방면', headway: '실시간 길찾기 확인', platform: '역별 전광판 확인', side: '네이버지도·길찾기에서 내리는 문 확인' } },
    강릉: { zone: { mode: '자차·택시 (짐 이동 최적) 또는 시내버스', dir: '경포 ↔ 정동진 해안 방면', headway: '버스는 실시간 길찾기 확인', platform: '정류장 번호 네이버지도 확인', side: '승하차장 확인' } },
    정선: { zone: { mode: '자차·택시 (산간·짐 이동 최적)', dir: '북평 ↔ 사북·고한 방면', headway: '자차/택시 권장', platform: '정류장 네이버지도 확인', side: '네비 안내 확인', drive: true } },
  };

  function getStayCandidates(tp, id) {
    const usdKrw = FX.rates.KRW || 1340.71;
    if (tp === 'ovs') {
      const c = CLIMATE[id];
      return [...(OVS_HOTELS[id] || [])].map((h) => ({
        name: h.name,
        area: c ? c.name : id,
        perNight: Math.round((h.min_usd * usdKrw) / 100) * 100,
        ota: h.best_ota || 'OTA',
        rating: h.rating ? Number(h.rating).toFixed(1) : '',
        kind: h.tier === 'value' ? 'value' : 'luxury',
        isXot: true,
        url: '',
      })).sort((a, b) => a.perNight - b.perNight);
    }
    const curSt = getDomesticStayCurated(id);
    const valRaw = sortDomesticStays(getDomesticStays(id), 'value');
    const mapCur = (arr, kind) => (arr || []).map((s) => {
      const rt = getDomCuratedRate(s);
      return { name: s.name, area: s.area || id, perNight: rt ? rt.krw : 0, ota: rt ? rt.ota : 'OTA', rating: '', url: '', kind, isXot: true };
    });
    const mapVal = valRaw.map((s) => ({
      name: s.name, area: s.loc || id, perNight: s.price || 0, ota: s.ota || '여기어때', rating: s.rating ? String(s.rating) : '', url: s.url || '', kind: 'value', isXot: s.source === 'xotelo' || !s.url,
    }));
    const seen = new Set();
    const out = [];
    for (const s of [...mapVal, ...mapCur(curSt.unique, 'unique'), ...mapCur(curSt.luxury, 'luxury')]) {
      if (seen.has(s.name)) continue;
      seen.add(s.name);
      out.push(s);
    }
    out.sort((a, b) => (b.perNight > 0 ? 1 : 0) - (a.perNight > 0 ? 1 : 0) || a.perNight - b.perNight);
    return out;
  }

  function applyStaySwap(legIdx, cand) {
    const meta = S.plan && S.plan.meta;
    if (!meta || !meta.stays || !meta.stays[legIdx]) return;
    const oldLeg = meta.stays[legIdx];
    const oldName = oldLeg.name;
    const pax = Math.max(meta.pax || S.pax || 2, 1);
    const rooms = Math.max(1, Math.ceil(pax / 2));
    const zcfg = SPLIT_ZONES[meta.id] || null;
    const kw = (meta.splitUsed && zcfg && zcfg.zones[legIdx]) ? zcfg.zones[legIdx].kw : null;
    const zoneMatched = kw ? kw.test(`${cand.name} ${cand.area || ''}`) : true;
    const cityName = meta.tp === 'ovs' && CLIMATE[meta.id] ? CLIMATE[meta.id].name : meta.id;
    const newUrl = meta.tp === 'ovs'
      ? linkBooking(`${cand.name} ${cityName}`, oldLeg.checkIn, oldLeg.checkOut, pax)
      : (cand.isXot ? linkBooking(`${cand.name} ${meta.id}`, oldLeg.checkIn, oldLeg.checkOut, pax) : linkYeogi(cand.url, oldLeg.checkIn, oldLeg.checkOut, pax));
    const newLeg = {
      ...oldLeg,
      name: cand.name,
      area: cand.area || oldLeg.area,
      perNight: cand.perNight || 0,
      total: (cand.perNight || 0) * oldLeg.nights * rooms,
      ota: cand.ota || '미수집',
      rating: cand.rating || '',
      kind: cand.kind || oldLeg.kind,
      zoneMatched,
      url: newUrl,
    };
    meta.stays[legIdx] = newLeg;
    meta.stayTotal = meta.stays.reduce((a, s) => a + (s.total || 0), 0);

    const badge = meta.tp === 'dom' ? (newLeg.kind === 'luxury' ? '💎 고오오급 · ' : newLeg.kind === 'unique' ? '✨ 이색 · ' : '💰 가성비 · ') : (newLeg.rating ? `★${newLeg.rating} · ` : '');
    const newNote = newLeg.perNight > 0
      ? `${badge}${newLeg.ota} 기준 1박 ${fmtWon(newLeg.perNight)} × ${newLeg.nights}박 × ${rooms}실 = ${fmtWon(newLeg.total)}${meta.splitUsed ? ` · 권역: ${newLeg.zone}` : ''}${!zoneMatched ? ' (지도서 위치 확인)' : ''}`
      : `${badge}${newLeg.area} · 요금 미수집`;
    const otherLeg = meta.splitUsed ? meta.stays[legIdx === 0 ? 1 : 0] : null;

    // Update all timeline items referencing this stay leg & keep transit endpoints synced
    for (const it of (S.plan.items || [])) {
      const nm = String(it.name || '');
      if (it.cat === 'stay' && (it.stayLeg === legIdx || nm.includes(oldName))) {
        it.name = nm.replace(oldName, newLeg.name);
        if (nm.includes('체크인')) {
          it.cost = newLeg.total;
          it.note = newNote;
          it.mapUrl = newLeg.url;
          it.stayLeg = legIdx;
        } else if (nm.includes('숙소 이동') && otherLeg) {
          it.note = `→ ${legIdx === 0 ? otherLeg.name : newLeg.name} 방면 이동 · 체크인 전 프런트 짐 보관 권장`;
          it.mapUrl = legIdx === 0 ? otherLeg.url : newLeg.url;
        } else {
          it.mapUrl = newLeg.url;
        }
      } else if (it.cat === 'stay' && nm.includes('숙소 이동') && legIdx === 1 && String(it.note || '').includes(oldName)) {
        it.note = `→ ${newLeg.name} (${newLeg.zone}) 방면 이동 · 체크인 전 프런트 짐 보관 권장`;
        it.mapUrl = newLeg.url;
      }
      if (it.transit) {
        if (it.transit.from && it.transit.from.includes(oldName)) it.transit.from = it.transit.from.replace(oldName, newLeg.name);
        if (it.transit.to && it.transit.to.includes(oldName)) it.transit.to = it.transit.to.replace(oldName, newLeg.name);
      }
    }
    S.budget.stayTotal = meta.stayTotal;
    S.budget.staySource = meta.splitUsed ? `2곳 분할(${meta.stays[0].ota})` : `${meta.stays[0].ota}`;
    syncActivePlanToSaved();
    persist();
    closeModal();
    renderAll();
    showToast(`🏨 ‘${newLeg.name}’ 변경 · 예산·길찾기 자동 갱신!`);
  }

  function openSwapStayModal(legIdx) {
    const meta = S.plan && S.plan.meta;
    if (!meta || !meta.stays || !meta.stays[legIdx]) return;
    const curLeg = meta.stays[legIdx];
    const otherName = (meta.splitUsed && meta.stays[legIdx === 0 ? 1 : 0]) ? meta.stays[legIdx === 0 ? 1 : 0].name : '';
    const pax = Math.max(meta.pax || S.pax || 2, 1);
    const rooms = Math.max(1, Math.ceil(pax / 2));
    const zcfg = SPLIT_ZONES[meta.id] || null;
    const kw = (meta.splitUsed && zcfg && zcfg.zones[legIdx]) ? zcfg.zones[legIdx].kw : null;
    const cands = getStayCandidates(meta.tp, meta.id)
      .filter((c) => c.name !== otherName)
      .map((c) => ({ ...c, matched: kw ? kw.test(`${c.name} ${c.area || ''}`) : true }))
      .sort((a, b) => (b.matched - a.matched) || (a.name === curLeg.name ? -1 : b.name === curLeg.name ? 1 : 0) || a.perNight - b.perNight);
    window.__SWAP_STAYS = cands;
    const kLbl = { luxury: '💎 고오오급', unique: '✨ 이색', value: '💰 가성비' };
    openModal(`🏨 숙소 변경 (${curLeg.startDay === curLeg.endDay ? `${curLeg.startDay}박차` : `${curLeg.startDay}~${curLeg.endDay}박`})`, `
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">
        권역: <strong>${esc(curLeg.zone)}</strong> · 숙소를 바꾸면 <strong>예산·일정·길찾기·추천순위</strong>가 자동으로 다시 계산됩니다.
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${cands.map((c, i) => {
          const isCur = c.name === curLeg.name;
          const tot = (c.perNight || 0) * curLeg.nights * rooms;
          const ppTot = pax > 1 ? Math.round(tot / pax) : tot;
          return `
            <button type="button" data-pickstay="${i}" style="text-align:left;padding:10px 11px;border-radius:12px;border:1.5px solid ${isCur ? 'var(--brand)' : 'var(--line)'};background:${isCur ? 'var(--brand-soft)' : 'var(--surface)'};color:var(--ink);cursor:pointer;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;">
              <div style="min-width:0;">
                <div style="font-size:13px;font-weight:900;line-height:1.25;">${esc(c.name)}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">
                  ${isCur ? '<span class="badge brand" style="font-size:9.5px;">현재</span>' : ''}
                  ${meta.splitUsed ? `<span class="badge ${c.matched ? 'good' : 'warn'}" style="font-size:9.5px;">${c.matched ? '✓ 권역 일치' : '타 권역'}</span>` : ''}
                  ${meta.tp === 'dom' ? `<span class="badge" style="font-size:9.5px;">${kLbl[c.kind] || ''}</span>` : ''}
                  ${c.rating ? `<span class="badge" style="font-size:9.5px;">★${esc(c.rating)}</span>` : ''}
                </div>
                <div style="font-size:10px;color:var(--muted);margin-top:2px;">${esc(c.ota)} · 객실 ${c.perNight > 0 ? fmtWon(c.perNight) + '/박' : '미수집'}</div>
              </div>
              <div style="text-align:right;white-space:nowrap;">
                <div style="font-size:13.5px;font-weight:900;color:var(--brand);">${tot > 0 ? `1인 ${fmtWon(ppTot)}` : '미수집'}</div>
                ${pax > 1 && tot > 0 ? `<div style="font-size:9.5px;color:var(--muted);">총 ${fmtWon(tot)}</div>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `);
    $('#modalBody').querySelectorAll('[data-pickstay]').forEach((b) => {
      b.onclick = () => {
        const picked = (window.__SWAP_STAYS || [])[Number(b.dataset.pickstay)];
        if (picked) applyStaySwap(legIdx, picked);
      };
    });
  }

  function openSwapFoodModal(itemId) {
    const meta = S.plan && S.plan.meta;
    const it = (S.plan && S.plan.items || []).find((x) => x.id === itemId);
    if (!meta || !it) return;
    const meal = it.meal || (String(it.name).startsWith('[저녁]') ? '저녁' : '점심');
    const n1 = (meta.splitUsed && meta.stays && meta.stays[0]) ? meta.stays[0].nights : (S.plan.days || 1);
    const isH2 = !!(meta.splitUsed && it.day > n1);
    const zcfg = meta.splitUsed ? (SPLIT_ZONES[meta.id] || null) : null;
    const usedNames = new Set((S.plan.items || []).filter((x) => x.cat === 'food' && x.id !== itemId).map((x) => String(x.name).replace(/^\[[^\]]+\]\s*/, '')));
    const curClean = String(it.name).replace(/^\[[^\]]+\]\s*/, '');
    const prefTier = S.planFoodTier === 'rich' ? 3 : (S.planFoodTier === 'save' ? 1 : 2);
    const pool = getVerifiedFoodPool(meta.tp, meta.id).map((f) => ({
      ...f,
      inZone: zcfg ? (isH2 ? zcfg.zones[1].kw : zcfg.zones[0].kw).test(`${f.name} ${f.area || ''}`) : false,
      used: usedNames.has(f.name),
      isCur: f.name === curClean,
      tierDiff: Math.abs(f._tier - prefTier),
    })).sort((a, b) => (a.isCur ? -1 : b.isCur ? 1 : 0) || (a.used - b.used) || (a.tierDiff - b.tierDiff) || (b.inZone - a.inZone));
    window.__SWAP_FOODS = pool;
    const tLbl = { 1: '절약', 2: '보통', 3: '여유' };
    openModal(`🍽 ${meal} 식당 변경 (Day ${it.day})`, `
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">
        식당을 바꾸면 <strong>이전/다음 장소 길찾기</strong>와 지도 링크가 자동으로 갱신됩니다.
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${pool.map((f, i) => `
          <button type="button" data-pickfood="${i}" style="text-align:left;padding:10px 11px;border-radius:12px;border:1.5px solid ${f.isCur ? 'var(--brand)' : 'var(--line)'};background:${f.isCur ? 'var(--brand-soft)' : 'var(--surface)'};color:var(--ink);cursor:pointer;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:13px;">${esc(f.name)}</strong>
              <span class="badge ${f._tier === 3 ? 'warn' : f._tier === 1 ? 'good' : 'brand'}" style="font-size:9.5px;">${tLbl[f._tier]} · 인당 ${esc(getMealCostRange(meta.tp, meta.id, f._tier))}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">
              ${f.isCur ? '<span class="badge brand" style="font-size:9.5px;">현재</span>' : ''}
              ${f.inZone ? '<span class="badge good" style="font-size:9.5px;">✓ 권역 일치</span>' : ''}
              ${f.used ? '<span class="badge" style="font-size:9.5px;opacity:.7;">다른 날 포함</span>' : ''}
            </div>
            <div style="font-size:10.5px;color:var(--muted);margin-top:3px;line-height:1.35;">${esc(f.area)}${f.menu ? ' · ' + esc(f.menu) : ''}${f.award ? ' (' + esc(f.award) + ')' : ''}</div>
          </button>
        `).join('')}
        <button type="button" data-pickfood="-1" style="text-align:left;padding:9px 11px;border-radius:12px;border:1px dashed var(--line);background:var(--surface-pill);color:var(--ink-2);cursor:pointer;font-size:12px;font-weight:800;">
          🍽 자유 식사 (직접 선택 · 지도 탐색)
        </button>
      </div>
    `);
    const cityName = meta.tp === 'ovs' && CLIMATE[meta.id] ? CLIMATE[meta.id].name : meta.id;
    $('#modalBody').querySelectorAll('[data-pickfood]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.pickfood);
        if (idx === -1) {
          it.name = `[${meal}] 자유 식사 (직접 선택)`;
          it.note = '현지에서 자유롭게 선택 · 지도에서 주변 맛집 탐색';
          it.menu = '';
          it.foodTier = 0;
          it.mapUrl = meta.tp === 'ovs' ? linkGoogleMap(`${cityName} restaurant`) : linkKakaoMap(`${meta.id} 맛집`);
        } else {
          const f = (window.__SWAP_FOODS || [])[idx];
          if (!f) return;
          it.name = `[${meal}] ${f.name}`;
          it.note = `[${tLbl[f._tier]}] ${f.area}${f.menu ? ' · ' + f.menu : ''}${f.award ? ' (' + f.award + ')' : (f.tip ? ' · ' + f.tip : '')}`;
          it.menu = f.menu || '';
          it.foodTier = f._tier;
          it.mapUrl = meta.tp === 'ovs' ? linkGoogleMap(f.q || f.name) : linkKakaoMap(`${meta.id} ${f.name}`);
        }
        it.autoFood = true;
        it.meal = meal;
        syncActivePlanToSaved();
        persist();
        closeModal();
        renderMain();
        showToast('🍽 식당 변경 완료 · 동선 길찾기 자동 갱신!');
      };
    });
  }

  const DAY_TRIP_RE = /예류|스펀|진과스|지우펀|바나힐|호이안|아유타야|우붓|호핑|오슬롭|가와산|유니버설|디즈니|오타루|유후인|벳푸|후라노|비에이|츄라우미|에버랜드|남이섬|우도|한라산|설악산|주상절리|성산일출봉|투어|섬\s*투어|종일/i;
  function makeZonePicker(allList, zoneCfg, getText) {
    const used = new Set();
    const z1 = zoneCfg ? allList.filter((x) => zoneCfg.zones[0].kw.test(getText(x))) : [];
    const z2 = zoneCfg ? allList.filter((x) => zoneCfg.zones[1].kw.test(getText(x)) && !z1.includes(x)) : [];
    let rr = 0;
    return (isSecondHalf, opts = {}) => {
      if (!allList.length) return null;
      const pref = isSecondHalf ? [...z2, ...allList] : [...z1, ...allList];
      const unused = pref.filter((item) => !used.has(item));
      if (unused.length) {
        let cand = null;
        if (opts.shortOnly) cand = unused.find((item) => !DAY_TRIP_RE.test(getText(item)));
        else if (opts.preferDayTrip) cand = unused.find((item) => DAY_TRIP_RE.test(getText(item)));
        if (!cand && !opts.strictShort) cand = unused[0];
        if (cand) { used.add(cand); return cand; }
      }
      if (opts.noRepeat) return null;
      return allList[rr++ % allList.length];
    };
  }

  function generateSmartItinerary({ tp, id, date, nights, pax, style, stayMode = 'auto', pace, splitN1 = 0, ttang = null, presetStay = null, presetSpot = null, customFoods = null, customSpots = null }) {
    S.date = date;
    S.nights = nights;
    S.pax = pax;
    const dr = resolvePlanDraft({ tp, id, date, nights, pax, style, stayMode, splitN1, ttang, presetStay });
    S.month = dr.ym;
    const { endDate, days, rooms, stays, splitUsed, n1, zoneCfg } = dr;
    const leg1 = stays[0];
    const leg2 = splitUsed ? stays[1] : null;
    const lastLeg = leg2 || leg1;
    const moveDay = leg2 ? n1 + 1 : 0;

    const items = [];
    let seq = 1;
    const push = (day, time, cat, name, note = '', cost = 0, mapUrl = '', extra = null) => {
      const rec = { id: `ap_${Date.now()}_${seq++}`, day, time, cat, name, note, cost: Math.round(cost || 0), mapUrl };
      if (extra) Object.assign(rec, extra);
      items.push(rec);
    };
    const tg = TRANSIT_GUIDE[id] || {};

    if (tp === 'ovs') {
      const c = CLIMATE[id];
      const cost = dr.costObj || {};
      const fare = dr.fareObj || {};
      const baseFoods = [...((D.ovs_food && D.ovs_food[id]) || [])];
      const foods = (Array.isArray(customFoods) && customFoods.length)
        ? [...customFoods.map((nm) => baseFoods.find((f) => f.name === nm)).filter(Boolean), ...baseFoods.filter((f) => !customFoods.includes(f.name))]
        : baseFoods;
      const rawSpots = (OVS_SPOTS_DATA[id] || []).map((s) => ({ name: s.name, area: s.area || '' }));
      const baseSpots = rawSpots.length ? rawSpots : [{ name: `${c.name} 시내 중심가`, area: '' }, { name: `${c.name} 대표 전망대`, area: '' }, { name: `${c.name} 야시장·쇼핑`, area: '' }];
      const spots = (Array.isArray(customSpots) && customSpots.length)
        ? [...customSpots.map((nm) => baseSpots.find((s) => s.name === nm)).filter(Boolean), ...baseSpots.filter((s) => !customSpots.includes(s.name))]
        : baseSpots;

      const pickFood = makeZonePicker(foods, splitUsed ? zoneCfg : null, (f) => `${f.name} ${f.area || ''}`);
      const pickSpot = makeZonePicker(spots, splitUsed ? zoneCfg : null, (s) => `${s.name} ${s.area || ''}`);
      const useTt = dr.ttang || null;
      const flightUrl = useTt ? ttangDeepUrl(useTt) : linkNaverFlights(id, date, endDate, pax);
      const flightTitle = useTt
        ? `🔥 [땡처리] ${useTt.dep_ko}(${useTt.dep}) 출발 → ${c.name}(${useTt.arr}) (${useTt.air})`
        : `${(DEP_AIRPORTS.find((a) => a.k === S.depAirport)?.full || '인천 (ICN)')} 출발 → ${c.name}(${c.airport})`;
      const flightNote = useTt
        ? `${date}~${endDate} · ${useTt.air} · ${useTt.dir ? '직항' : '경유'} 왕복 특가(수집시점) 1인 ${fmtWon(useTt.p)} (유류·제세 포함 · 수집시 ${useTt.s}석 · 소진/변동 가능)`
        : (fare.picked
          ? `${date}~${endDate} · ICN→${c.airport} ${fare.isFresh ? '구글 항공 자동 수집' : '과거 캐시 참고'} ${fmtWon(fare.picked)}/인 (${esc(fare.at || (D.meta?.at || '').slice(0, 10))} · 네이버/구글항공에서 재확인)`
          : `${date}~${endDate} · ICN→${c.airport} (운임 미수집 · 실시간 검색 확인)`);
      const oneWayAirport = Math.round((cost.airport_rt_krw || 0) / 2);
      const outAirportCost = oneWayAirport * pax;
      const retAirportCost = Math.max(0, dr.airportRtTotal - outAirportCost);
      const legNote = (lg) => `${lg.rating ? `★${lg.rating} · ` : ''}${lg.ota} 기준 1박 ${fmtWon(lg.perNight)} × ${lg.nights}박 × ${rooms}실 = ${fmtWon(lg.total)}${splitUsed ? ` · 권역: ${lg.zone}` : ''}${lg.zoneMatched === false ? ' (지도서 위치 확인)' : ''}`;
      let spotUsed = 0;

      for (let d = 1; d <= days; d++) {
        const isH2 = splitUsed && d > n1;
        const curLeg = isH2 ? leg2 : leg1;
        if (d === 1) {
          push(d, '07:00', 'flight', flightTitle, flightNote, dr.flightTotal, flightUrl);
          push(d, '13:30', 'flight', `공항 → 시내 이동`, cost.airport_note ? `${cost.airport_note} (편도 약 ${fmtWon(oneWayAirport)}/인)` : '공항철도/버스/그랩 이용', outAirportCost, linkDirections(`${c.airport} Airport`, `${leg1.name} ${c.name}`, tg.airIn && tg.airIn.drive ? 'driving' : 'transit'), tg.airIn ? { transit: { ...tg.airIn, from: `${c.airport} Airport`, to: `${leg1.name} ${c.name}` } } : null);
          push(d, '15:00', 'stay', `${leg1.name} 체크인${splitUsed ? ` (전반 ${leg1.nights}박)` : ''}`, legNote(leg1), leg1.total, leg1.url, { stayLeg: 0 });
          const sp1 = pickSpot(false, { shortOnly: true, noRepeat: true }) || { name: `${curLeg.zone} 주변 산책 · 카페` }; spotUsed++;
          push(d, '16:30', 'act', sp1.name, `${curLeg.zone} 첫날 가벼운 코스 · ${cost.daily_note || '대중교통 이용'}`, (cost.daily_krw || 0) * pax, linkGoogleMap(`${sp1.name} ${c.name}`));
          const fd1 = pickFood(false);
          push(d, '19:00', 'food', fd1 ? `[저녁] ${fd1.name}` : `[저녁] ${c.name} 현지 맛집`, fd1 ? `${fd1.area} · ${fd1.menu}${fd1.tip ? ' · ' + fd1.tip : ''}` : '구글맵 평점 높은 현지 식당', 0, linkGoogleMap(fd1 ? (fd1.q || fd1.name) : `${c.name} restaurant`));
        } else if (d === days) {
          push(d, '10:00', 'stay', `${lastLeg.name} 체크아웃 & 짐 보관`, '여권·충전기·면세품 최종 확인', 0, lastLeg.url, { stayLeg: splitUsed ? 1 : 0 });
          const spL = pickSpot(isH2, { shortOnly: true, strictShort: true, noRepeat: true });
          push(d, '11:00', 'act', spL ? `${spL.name} · 기념품 쇼핑` : `${lastLeg.name} 주변 산책 · 기념품 쇼핑`, '출국 전 가벼운 산책 및 쇼핑 (짐 정리·공항 이동 여유 확보)', (cost.daily_krw || 0) * pax, linkGoogleMap(spL ? `${spL.name} ${c.name}` : `${c.name} souvenir shopping`));
          const fdL = pickFood(isH2);
          push(d, '12:30', 'food', fdL ? `[점심] ${fdL.name}` : `[점심] ${c.name} 마지막 식사`, fdL ? `${fdL.area} · ${fdL.menu}` : '', 0, linkGoogleMap(fdL ? (fdL.q || fdL.name) : `${c.name} lunch`));
          push(d, '15:00', 'flight', `시내 → ${c.airport} 공항 이동 & 귀국`, cost.airport_note ? `출발 3시간 전 도착 권장 · ${cost.airport_note}` : '출발 3시간 전 도착 권장', retAirportCost, linkDirections(`${lastLeg.name} ${c.name}`, `${c.airport} Airport`, tg.airOut && tg.airOut.drive ? 'driving' : 'transit'), tg.airOut ? { transit: { ...tg.airOut, from: `${lastLeg.name} ${c.name}`, to: `${c.airport} Airport` } } : null);
        } else {
          if (d === moveDay && leg2) {
            push(d, '10:00', 'stay', `🧳 ${leg1.name} 체크아웃 & 숙소 이동`, `→ ${leg2.name} (${leg2.zone}) 방면 이동 · 체크인 전 프런트 짐 보관 권장`, 0, leg2.url, { stayLeg: 0, transit: tg.zone ? { ...tg.zone, from: `${leg1.name} ${c.name}`, to: `${leg2.name} ${c.name}` } : { mode: '대중교통 / 택시', dir: `${leg2.zone} 방면`, headway: '길찾기 확인', platform: '전광판 확인', side: '길찾기 확인', from: `${leg1.name} ${c.name}`, to: `${leg2.name} ${c.name}` } });
          }
          const spA = pickSpot(isH2, { preferDayTrip: d !== moveDay, noRepeat: true }) || { name: `${c.name} 로컬 골목 · 카페 산책` }; spotUsed++;
          push(d, d === moveDay ? '11:00' : '10:00', 'act', spA.name, `${splitUsed ? `[${curLeg.zone}] ` : ''}오전 핵심 코스 · ${cost.daily_note || '대중교통 이용'}`, (cost.daily_krw || 0) * pax, linkGoogleMap(`${spA.name} ${c.name}`));
          const fdA = pickFood(isH2);
          push(d, '12:30', 'food', fdA ? `[점심] ${fdA.name}` : `[점심] ${c.name} 로컬 맛집`, fdA ? `${fdA.area} · ${fdA.menu}${fdA.award ? ' (' + fdA.award + ')' : ''}` : '', 0, linkGoogleMap(fdA ? (fdA.q || fdA.name) : `${c.name} food`));
          if (d === moveDay && leg2) {
            push(d, '15:00', 'stay', `🏨 ${leg2.name} 체크인 (후반 ${leg2.nights}박)`, legNote(leg2), leg2.total, leg2.url, { stayLeg: 1 });
          }
          if (pace === 'normal') {
            const spB = pickSpot(isH2, { shortOnly: true, noRepeat: true }) || { name: `${c.name} 감성 카페 · 자유 산책` }; spotUsed++;
            push(d, d === moveDay ? '16:00' : '14:30', 'act', spB.name, `${splitUsed ? `[${curLeg.zone}] ` : ''}오후 관광 · 중간 카페 휴식 추천`, 0, linkGoogleMap(`${spB.name} ${c.name}`));
          } else {
            push(d, d === moveDay ? '16:00' : '15:00', 'act', `${c.name} 감성 카페 · 자유 휴식`, '여유로운 휴식 또는 호텔 수영장/마사지', 0, linkGoogleMap(`${c.name} best cafe`));
          }
          const fdB = pickFood(isH2);
          push(d, '18:30', 'food', fdB ? `[저녁] ${fdB.name}` : `[저녁] ${c.name} 인기 디너`, fdB ? `${fdB.area} · ${fdB.menu}${fdB.tip ? ' · ' + fdB.tip : ''}` : '', 0, linkGoogleMap(fdB ? (fdB.q || fdB.name) : `${c.name} dinner`));
          if (pace === 'normal' && spotUsed < spots.length) {
            const spC = pickSpot(isH2, { shortOnly: true, strictShort: true, noRepeat: true }); spotUsed++;
            if (spC) push(d, '20:30', 'act', `[야경] ${spC.name}`, '저녁 산책 및 야경 감상', 0, linkGoogleMap(`${spC.name} ${c.name}`));
          }
        }
      }

      const styleLabel = (presetStay && presetStay.name) ? '호캉스·숙소기준' : (style === 'luxury' ? '럭셔리' : style === 'unique' ? '인기' : '가성비');
      S.plan = {
        title: `${useTt ? '🔥 ' : ''}${c.flag} ${c.name} ${nights}박 ${days}일 (${useTt ? '땡처리' : styleLabel}${splitUsed ? '·2곳이동' : ''})`,
        dest: c.name,
        days,
        items,
        meta: { tp, id, date, nights, pax, style, stayMode, pace, splitN1: n1, splitUsed, splitReason: dr.splitReason, stays, flightTotal: dr.flightTotal, airportRtTotal: dr.airportRtTotal, stayTotal: dr.stayTotal, transitTotal: dr.transitTotal, ttang: useTt || null },
      };
      S.checklistMode = 'ovs';
      S.budget.cityKey = 'ovs:' + id;
      S.budget.flightPerPax = useTt ? useTt.p : (fare.picked || 0);
      S.budget.flightSource = useTt ? `땡처리 수집가(${useTt.air})` : (fare.picked ? (fare.isFresh ? `${fare.at} 구글항공 수집` : `${fare.at || '12/4'} 과거 참고`) : '운임 미수집');
      S.budget.stayTotal = dr.stayTotal;
      S.budget.staySource = splitUsed ? `2곳 분할(${leg1.ota})` : `${leg1.ota} 수집`;
      S.budget.transportTotal = dr.transitTotal;
      S.budget.foodPerDay = getFoodPerPaxDay(tp, id, S.planFoodTier || 'normal');
    } else {
      const thInfo = getDomesticThemeInfo(id);
      const curFoods = getDomesticFoodCurated(id);
      const revFoods = getDomesticFoods(id).map((f) => ({
        name: f.place?.title || '',
        area: f.place?.road_address || id,
        menu: f.place?.category || '현지 맛집',
        tip: f.stats?.score10 ? `리뷰 점수 ${f.stats.score10}/10` : '',
      })).filter((x) => x.name);
      const baseDomFoods = [...curFoods, ...revFoods];
      const foods = (Array.isArray(customFoods) && customFoods.length)
        ? [...customFoods.map((nm) => baseDomFoods.find((f) => f.name === nm)).filter(Boolean), ...baseDomFoods.filter((f) => !customFoods.includes(f.name))]
        : baseDomFoods;
      const baseDomActs = [...getDomesticSpots(id), ...((thInfo && thInfo.region && thInfo.region.act) || [])].filter((a, idx, arr) => a && a.t && arr.findIndex((x) => x.t === a.t) === idx);
      const acts = (Array.isArray(customSpots) && customSpots.length)
        ? [...customSpots.map((nm) => baseDomActs.find((a) => a.t === nm)).filter(Boolean), ...baseDomActs.filter((a) => !customSpots.includes(a.t))]
        : baseDomActs;
      if (presetSpot && presetSpot.t) acts.unshift(presetSpot);
      const fests = getDomesticFestivals(id, dr.ym).filter((f) => FEST_2050_SET.has(f.t));
      for (const fe of fests) acts.unshift({ t: `🎉 ${fe.t}`, d: `${fe.s}~${fe.e} · ${fe.a || ''}` });
      const parks = (thInfo && thInfo.region && thInfo.region.park) || [];

      const pickFood = makeZonePicker(foods, splitUsed ? zoneCfg : null, (f) => `${f.name} ${f.area || ''}`);
      const pickAct = makeZonePicker(acts.length ? acts : [{ t: `${id} 대표 명소·카페 산책`, d: (DOM_META[id] && DOM_META[id].tag) || '네이버지도 추천 코스' }], splitUsed ? zoneCfg : null, (a) => `${a.t} ${a.d || ''}`);
      const legNote = (lg) => {
        const badge = lg.kind === 'luxury' ? '💎 고오오급' : lg.kind === 'unique' ? '✨ 이색' : '💰 가성비';
        return lg.perNight > 0
          ? `${badge} · ${lg.ota} 기준 1박 ${fmtWon(lg.perNight)} × ${lg.nights}박 × ${rooms}실 = ${fmtWon(lg.total)}${splitUsed ? ` · 권역: ${lg.zone}` : ''}${lg.zoneMatched === false ? ' (지도서 위치 확인)' : ''}`
          : `${badge} · ${lg.area} · 요금 미수집`;
      };

      for (let d = 1; d <= days; d++) {
        const isH2 = splitUsed && d > n1;
        const curLeg = isH2 ? leg2 : leg1;
        if (d === 1) {
          if (id === '제주') {
            push(d, '10:30', 'flight', '제주공항 도착 & 렌터카 인수', dr.rentalInfo ? `${dr.rentalInfo.note} · 렌터카 하우스 셔틀(5~15분) · 외관 촬영` : '렌터카 하우스 셔틀 이동 · 고급/완전자차 확인 · 외관 촬영 후 출발', dr.rentalInfo ? dr.rentalInfo.cost : 0, linkKakaoMap('제주국제공항 렌터카 하우스'));
          } else {
            push(d, '10:30', 'flight', `${id} 도착 & 주차`, parks[0] ? `🅿 ${parks[0].n || parks[0].t || parks[0].name || '주차장'} (${parks[0].fee || parks[0].d || '공영주차'}) · 자차/KTX 이동` : '자차 또는 KTX/시외버스 이동 (교통비 별도)', 0, linkKakaoMap(parks[0] ? `${id} ${parks[0].n || parks[0].t || parks[0].name || '주차장'}` : `${id} 공영주차장`));
          }
          const fd1 = pickFood(false);
          push(d, '12:00', 'food', fd1 ? `[점심] ${fd1.name}` : `[점심] ${id} 숨은 맛집`, fd1 ? `${fd1.area} · ${fd1.menu}${fd1.tip ? ' · ' + fd1.tip : ''}` : '', 0, linkKakaoMap(`${id} ${fd1 ? fd1.name : '맛집'}`));
          const ac1 = pickAct(false, { shortOnly: true, noRepeat: true }) || { t: `${id} 시내 산책 · 카페`, d: '도착 후 가벼운 첫날 코스' };
          push(d, '14:00', 'act', ac1.t, `${splitUsed ? `[${curLeg.zone}] ` : ''}${ac1.d || ''}`, 0, linkKakaoMap(`${id} ${ac1.t.replace('🎉 ', '')}`));
          push(d, '16:00', 'stay', `${leg1.name} 체크인${splitUsed ? ` (전반 ${leg1.nights}박)` : ''}`, legNote(leg1), leg1.total, leg1.url, { stayLeg: 0 });
          const fd2 = pickFood(false);
          push(d, '18:30', 'food', fd2 ? `[저녁] ${fd2.name}` : `[저녁] ${id} 추천 맛집`, fd2 ? `${fd2.area} · ${fd2.menu}` : '', 0, linkKakaoMap(`${id} ${fd2 ? fd2.name : '저녁 맛집'}`));
        } else if (d === days) {
          push(d, '10:30', 'stay', `${lastLeg.name} 체크아웃`, '여유로운 아침 식사 후 체크아웃', 0, lastLeg.url, { stayLeg: splitUsed ? 1 : 0 });
          const acL = pickAct(isH2, { shortOnly: true, strictShort: true, noRepeat: true });
          push(d, '11:30', 'act', acL ? acL.t : `${id} 체크아웃 후 카페 · 특산품 쇼핑`, acL ? (acL.d || '마지막 코스 및 특산품/카페 들르기') : '출발 전 여유로운 카페·기념품 들르기', 0, linkKakaoMap(acL ? `${id} ${acL.t.replace('🎉 ', '')}` : `${id} 카페`));
          const fdL = pickFood(isH2);
          push(d, '13:00', 'food', fdL ? `[점심] ${fdL.name}` : `[점심] ${id} 로컬 식사`, fdL ? `${fdL.area} · ${fdL.menu}` : '', 0, linkKakaoMap(`${id} ${fdL ? fdL.name : '맛집'}`));
          if (id === '제주') {
            push(d, '15:00', 'flight', '렌터카 반납 & 제주공항 출발', '비행 출발 2시간 전 주유·반납 권장 → 업체 셔틀로 공항 이동', 0, linkKakaoMap('제주국제공항 렌터카 하우스'));
          } else {
            push(d, '15:00', 'flight', `${id} 출발 → 귀가`, '안전 운전 / 귀가 열차 탑승', 0, linkKakaoMap(id));
          }
        } else {
          if (d === moveDay && leg2) {
            push(d, '10:30', 'stay', `🧳 ${leg1.name} 체크아웃 & 숙소 이동`, `→ ${leg2.name} (${leg2.zone}) 방면 이동 · 체크인 전 프런트 짐 보관 권장`, 0, leg2.url, { stayLeg: 0, transit: tg.zone ? { ...tg.zone, from: `${leg1.name} ${id}`, to: `${leg2.name} ${id}` } : { mode: id === '제주' ? '렌터카 자차' : '자차·택시 / 대중교통', dir: `${leg2.zone} 방면`, headway: '길찾기 확인', platform: '네이버지도 확인', side: '현장 안내 확인', from: `${leg1.name} ${id}`, to: `${leg2.name} ${id}`, drive: id === '제주' } });
          }
          const acA = pickAct(isH2, { preferDayTrip: d !== moveDay, noRepeat: true }) || { t: `${id} 여유로운 드라이브 · 산책`, d: '주변 숨은 명소·카페 탐색' };
          push(d, d === moveDay ? '11:30' : '10:00', 'act', acA.t, `${splitUsed ? `[${curLeg.zone}] ` : ''}${acA.d || ''}`, 0, linkKakaoMap(`${id} ${acA.t.replace('🎉 ', '')}`));
          const fdA = pickFood(isH2);
          push(d, '13:00', 'food', fdA ? `[점심] ${fdA.name}` : `[점심] ${id} 맛집`, fdA ? `${fdA.area} · ${fdA.menu}` : '', 0, linkKakaoMap(`${id} ${fdA ? fdA.name : '맛집'}`));
          if (d === moveDay && leg2) {
            push(d, '15:30', 'stay', `🏨 ${leg2.name} 체크인 (후반 ${leg2.nights}박)`, legNote(leg2), leg2.total, leg2.url, { stayLeg: 1 });
          }
          if (pace === 'normal') {
            const acB = pickAct(isH2, { shortOnly: true, noRepeat: true }) || { t: `${id} 뷰 카페 · 자유 휴식`, d: '현지 인기 카페에서 휴식' };
            push(d, d === moveDay ? '16:30' : '14:30', 'act', acB.t, `${splitUsed ? `[${curLeg.zone}] ` : ''}${acB.d || ''}`, 0, linkKakaoMap(`${id} ${acB.t.replace('🎉 ', '')}`));
          } else {
            push(d, d === moveDay ? '16:30' : '15:00', 'act', `${id} 뷰 카페 · 여유로운 휴식`, '현지 인기 카페에서 휴식', 0, linkKakaoMap(`${id} 카페`));
          }
          const fdB = pickFood(isH2);
          push(d, '18:30', 'food', fdB ? `[저녁] ${fdB.name}` : `[저녁] ${id} 저녁 맛집`, fdB ? `${fdB.area} · ${fdB.menu}` : '', 0, linkKakaoMap(`${id} ${fdB ? fdB.name : '맛집'}`));
        }
      }

      const styleLabel = (presetStay && presetStay.name) ? '숙소기준' : (style === 'luxury' ? '고오오급' : style === 'unique' ? '이색숙소' : '가성비');
      S.plan = {
        title: `📍 ${id} ${nights}박 ${days}일 (${styleLabel}${splitUsed ? '·2곳이동' : ''})`,
        dest: id,
        days,
        items,
        meta: { tp, id, date, nights, pax, style, stayMode, pace, splitN1: n1, splitUsed, splitReason: dr.splitReason, stays, flightTotal: 0, airportRtTotal: 0, stayTotal: dr.stayTotal, transitTotal: dr.transitTotal, rentalIsEst: !!(dr.rentalInfo && dr.rentalInfo.isEst) },
      };
      S.checklistMode = 'dom';
      S.budget.cityKey = 'dom:' + id;
      S.budget.flightPerPax = 0;
      S.budget.flightSource = id === '제주' ? '제주 항공 직접입력' : '국내 직접입력';
      S.budget.stayTotal = dr.stayTotal;
      S.budget.staySource = splitUsed ? `2곳 분할(${leg1.ota})` : `${leg1.ota}`;
      S.budget.transportTotal = dr.transitTotal;
      S.budget.foodPerDay = getFoodPerPaxDay(tp, id, S.planFoodTier || 'normal');
    }
  }

  function triggerBlobDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 800);
  }

  function buildOfflinePlanHtml() {
    const title = S.plan.title || '나의 여행 일정';
    const baseDate = S.plan.meta?.date || S.date || getTodayKstStr();
    const bd = computePlanBudget(S.plan);
    const meta = S.plan.meta || null;
    const catLbl = { flight: '✈ 이동/항공', stay: '🏨 숙소', food: '🍽 맛집', act: '⭐ 갈 곳' };
    const ppH = (v) => (bd.pax > 1 ? Math.round(v / bd.pax) : Math.round(v));
    const staySum = (meta && meta.splitUsed && meta.stays && meta.stays.length >= 2)
      ? `<div class="day"><h2>🏨 숙소 이동 동선</h2>${meta.stays.map((s) => `<p style="margin:4px 0;font-size:13px;"><strong>${s.startDay === s.endDay ? `${s.startDay}박차` : `${s.startDay}~${s.endDay}박`} [${esc(s.zone)}]</strong> ${esc(s.name)}${s.zoneMatched === false ? ' (지도서 위치 확인)' : ''} — 1인 ${fmtWon(ppH(s.total))}${bd.pax > 1 ? ` (객실 ${fmtWon(s.total)})` : ''}</p>`).join('')}</div>`
      : '';
    const budgetHtml = bd.grandTotal > 0
      ? `<div class="day"><h2>💰 ${Math.max(bd.days - 1, 0)}박 ${bd.days}일 예상 예산 · 1인 기준</h2><p style="margin:4px 0;font-size:15px;font-weight:800;">1인 약 ${fmtWon(bd.perPax)}${bd.pax > 1 ? ` (${bd.pax}명 총 ${fmtWon(bd.grandTotal)})` : ''}</p><p style="margin:4px 0;font-size:12.5px;color:#475569;">1인: ${[bd.flight > 0 ? `항공 ${fmtWon(ppH(bd.flight))}` : (meta && meta.tp === 'ovs' ? '항공 미수집(별도)' : ''), bd.stay > 0 ? `숙소 ${fmtWon(ppH(bd.stay))}` : '', bd.transit > 0 ? `${meta && meta.rentalIsEst ? '렌터카(일할추정)' : (meta && meta.id === '제주' ? '렌터카' : '교통')} ${fmtWon(ppH(bd.transit))}` : '', bd.other > 0 ? `기타 ${fmtWon(ppH(bd.other))}` : '', bd.foodEst > 0 ? `식비·카페(추정) ${fmtWon(ppH(bd.foodEst))}` : ''].filter(Boolean).join(' + ')}</p></div>`
      : '';
    let daysHtml = '';
    for (let d = 1; d <= S.plan.days; d++) {
      const list = S.plan.items.filter((x) => x.day === d).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const dStr = S.date ? ` · ${addDays(baseDate, d - 1)}` : '';
      daysHtml += `<section class="day"><h2>Day ${d}${dStr}</h2>` + (list.length ? list.map((it) => `
        <div class="row">
          <div class="time">${esc(it.time || '--:--')}</div>
          <div class="body">
            <div class="tag">${catLbl[it.cat] || '일정'}${it.cost > 0 ? ` · ${bd.pax > 1 ? `1인 ${fmtWon(ppH(it.cost))} (총 ${fmtWon(it.cost)})` : fmtWon(it.cost)}` : ''}</div>
            <div class="nm">${esc(it.name)}</div>
            ${it.note ? `<div class="nt">${esc(it.note)}</div>` : ''}
            ${it.mapUrl ? `<a class="lnk" href="${esc(it.mapUrl)}" target="_blank">지도 / 예약 열기 ↗</a>` : ''}
          </div>
        </div>
      `).join('') : '<p class="empty">등록된 일정 없음</p>') + '</section>';
    }
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>*{box-sizing:border-box}body{margin:0;padding:18px 14px 40px;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#f4f6f9;color:#0f172a;max-width:640px;margin:0 auto}header{background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;padding:20px;border-radius:18px;margin-bottom:16px}h1{margin:0 0 6px;font-size:21px}header p{margin:0;font-size:13px;opacity:.9}.day{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:14px;margin-bottom:12px}.day h2{margin:0 0 10px;font-size:16px;color:#1d4ed8;border-bottom:1px solid #e2e8f0;padding-bottom:6px}.row{display:flex;gap:10px;padding:9px 0;border-bottom:1px dashed #e2e8f0}.row:last-child{border-bottom:0}.time{width:48px;flex:none;font-weight:800;font-size:13px;color:#2563eb}.tag{font-size:11px;font-weight:700;color:#64748b}.nm{font-size:15px;font-weight:800;margin:2px 0}.nt{font-size:12.5px;color:#475569;line-height:1.45}.lnk{display:inline-block;margin-top:5px;font-size:12px;font-weight:700;color:#2563eb;text-decoration:none}footer{text-align:center;font-size:11px;color:#64748b;margin-top:16px}</style></head><body><header><h1>${esc(title)}</h1><p>${S.date ? `${S.date} ~ ${addDays(S.date, Math.max(bd.days - 1, 0))} · ` : ''}${Math.max(bd.days - 1, 0)}박 ${bd.days}일 · 성인 ${bd.pax}명${bd.grandTotal > 0 ? ` · 1인 약 ${fmtWon(bd.perPax)}` : ''}</p></header>${budgetHtml}${staySum}${daysHtml}<footer>여행 길잡이에서 생성됨 · https://rain8840.github.io/travel-guide/</footer></body></html>`;
  }

  function buildIcsCalendar() {
    const base = S.date || new Date().toISOString().slice(0, 10);
    const escIcs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TravelGuide//KO', 'CALSCALE:GREGORIAN'];
    for (const it of S.plan.items) {
      const dt = addDays(base, (it.day || 1) - 1).replace(/-/g, '');
      const [hh, mm] = (it.time || '10:00').split(':');
      const start = `${dt}T${hh || '10'}${mm || '00'}00`;
      const endH = String(Math.min(23, Number(hh || 10) + 1)).padStart(2, '0');
      const end = `${dt}T${endH}${mm || '00'}00`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${it.id}@travel-guide`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${escIcs(it.name)}`,
        `DESCRIPTION:${escIcs((it.note || '') + (it.mapUrl ? '\n' + it.mapUrl : ''))}`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  function openDownloadPlanModal() {
    if (!S.plan.items.length) {
      showToast('먼저 일정을 생성하거나 추가해 주세요');
      openAutoPlanModal();
      return;
    }
    const safeName = (S.plan.title || '여행일정').replace(/[^\w가-힣-]+/g, '_').replace(/^_+|_+$/g, '') || '여행일정';
    openModal('📥 일정표 핸드폰에 다운로드', `
      <div class="notice">
        <strong>오프라인 저장:</strong> 핸드폰에 저장해 두면 비행기 안이나 로밍이 꺼진 상태에서도 일정표를 바로 열어볼 수 있습니다.
      </div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        <button class="btn primary full" id="btnDlHtml" type="button" style="min-height:44px;">📱 HTML 일정표 파일 저장 (.html · 지도/예약 링크 포함)</button>
        <button class="btn soft full" id="btnDlIcs" type="button" style="min-height:42px;">📅 캘린더 파일 저장 (.ics · 갤럭시/아이폰 캘린더 등록)</button>
        <button class="btn full" id="btnDlTxt" type="button" style="min-height:40px;">📄 텍스트 파일 저장 (.txt · 메모장 보관용)</button>
        <button class="btn full" id="btnCopyAiPrompt" type="button" style="min-height:40px;">🤖 ChatGPT/Claude 맞춤 다듬기용 프롬프트 복사</button>
      </div>
    `);
    $('#btnDlHtml').onclick = () => { triggerBlobDownload(`${safeName}.html`, buildOfflinePlanHtml(), 'text/html;charset=utf-8'); showToast('HTML 일정표를 다운로드했습니다'); };
    $('#btnDlIcs').onclick = () => { triggerBlobDownload(`${safeName}.ics`, buildIcsCalendar(), 'text/calendar;charset=utf-8'); showToast('캘린더(.ics) 파일을 다운로드했습니다'); };
    $('#btnDlTxt').onclick = () => { triggerBlobDownload(`${safeName}.txt`, buildShareText(), 'text/plain;charset=utf-8'); showToast('텍스트(.txt) 파일을 다운로드했습니다'); };
    $('#btnCopyAiPrompt').onclick = () => {
      const prompt = `아래는 검증된 데이터로 만든 내 여행 초안이야. 동선이 덜 겹치게 시간·순서를 다듬고, 근처 카페·주의사항을 간결하게 보완해줘.\n\n${buildShareText()}`;
      copyText(prompt, 'AI 맞춤 프롬프트를 복사했습니다');
    };
  }

  /* =========================================================================
     13.5 LIVE FX TICKER, CONVERTER & OPEN-METEO LIVE WEATHER
     ========================================================================= */
  function renderFxTicker() {
    const track = $('#fxTrack');
    const lbl = $('#fxLabelText');
    if (!track) return;
    if (lbl) lbl.textContent = FX.isLive ? '실시간' : '기준환율';
    const items = FX_LIST.filter((f) => FX_TICKER_CODES.has(f.code)).map((f) => {
      const val = krwPerUnit(f.code, f.unit);
      const uStr = f.unit > 1 ? `(${f.unit})` : '';
      return `<span class="fx-item">${f.flag} <b>${f.code}${uStr}</b> <em>${val >= 100 ? Math.round(val).toLocaleString('ko-KR') : val.toFixed(1)}원</em></span>`;
    }).join('');
    track.innerHTML = items + items;
  }

  function fetchLiveFx() {
    if (typeof fetch !== 'function') return;
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.result === 'success' && d.rates && d.rates.KRW) {
          for (const f of FX_LIST) {
            if (d.rates[f.code]) FX.rates[f.code] = Number(d.rates[f.code]);
          }
          FX.rates.KRW = Number(d.rates.KRW);
          FX.isLive = true;
          FX.updated = d.time_last_update_utc || '방금 갱신';
          renderFxTicker();
          if (S.tab === 'explore' && S.scope === 'ovs') renderMain();
          if (S.tab === 'tools' && S.toolsSub === 'split' && document.activeElement?.tagName !== 'INPUT') renderMain();
          if (S.detail && (S.detail.type === 'ovs' || S.detail.type === 'dom') && S.detail.subtab === 'stay') renderDetail();
        }
      })
      .catch(() => {});
  }

  function renderFxSparkline(vals, color) {
    if (!vals || vals.length < 2) return '';
    const w = 220;
    const h = 38;
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const span = hi - lo || 1;
    const pts = vals.map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 4 - ((v - lo) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const last = pts.split(' ').pop().split(',');
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" style="display:block;overflow:visible;" aria-hidden="true">
      <polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="3.2" fill="${color}"/>
    </svg>`;
  }

  function renderFxTrendHtml(code) {
    const series = (EXTRAS.fx_30d && EXTRAS.fx_30d.series) || {};
    const s = series[code];
    if (!s) {
      return `<div class="fx-trend-box" style="font-size:11.5px;color:var(--muted);"><strong>${esc(code)} 30일 추이:</strong> ECB(Frankfurter) 미지원 통화로 실시간 환율만 표시합니다.</div>`;
    }
    const sig = s.signal === 'low'
      ? { txt: '📉 30일 저점권', cls: 'good', col: '#10b981' }
      : s.signal === 'high'
      ? { txt: '📈 30일 고점권', cls: 'coral', col: '#f43f5e' }
      : { txt: '➡ 30일 평균권', cls: '', col: '#3b82f6' };
    const f = (v) => v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(2);
    return `
      <div class="fx-trend-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
          <span style="font-size:11.5px;font-weight:800;">📊 ${esc(code)}(${s.unit.toLocaleString()}) 30일 추이</span>
          <span class="badge ${sig.cls}" style="font-size:10.5px;">${sig.txt} (${s.pos}%)</span>
        </div>
        ${renderFxSparkline(s.vals, sig.col)}
        <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:3px;">
          <span>최저 ${f(s.min)}원</span>
          <span>평균 ${f(s.avg)}원</span>
          <span>최고 ${f(s.max)}원</span>
        </div>
        <div style="font-size:10px;color:var(--muted);margin-top:3px;">출처: Frankfurter/ECB (${esc(s.start)}~${esc(s.end)} · 매일 갱신)</div>
      </div>
    `;
  }

  function openFxModal() {
    const fxSeries = (EXTRAS.fx_30d && EXTRAS.fx_30d.series) || {};
    openModal('💱 간편 환율 계산기 · 30일 추이', `
      <div class="notice">
        <strong>출처:</strong> ${FX.isLive ? '실시간 기준 환율' : '내장 검증 기준환율'} (${esc(FX.updated)})
      </div>
      <div class="form-grid">
        <div class="field">
          <label>통화 선택</label>
          <select class="select" id="fxSelCode">
            ${FX_LIST.map((f) => `<option value="${f.code}" ${f.code === 'JPY' ? 'selected' : ''}>${f.flag} ${f.code} (${f.name})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>외화 금액</label>
          <input class="input" id="fxInpForeign" type="number" min="0" step="100" value="10000">
        </div>
      </div>
      <div class="field">
        <label>원화 (KRW) 환산 — 직접 입력 시 역계산</label>
        <input class="input" id="fxInpKrw" type="number" min="0" step="1000" value="${Math.round(krwPerUnit('JPY', 10000))}">
      </div>
      <div id="fxTrendWrap">${renderFxTrendHtml('JPY')}</div>
      <div style="font-size:13px;font-weight:800;margin-top:4px;">주요 10개 통화 한눈에</div>
      <table class="cmp-table" style="font-size:12px;">
        <thead><tr><th>통화</th><th>기준</th><th>원화</th><th>30일</th></tr></thead>
        <tbody>
          ${FX_LIST.map((f) => {
            const v = krwPerUnit(f.code, f.unit);
            const s = fxSeries[f.code];
            const tag = s ? (s.signal === 'low' ? '<span style="color:#10b981;font-weight:800;">저점</span>' : s.signal === 'high' ? '<span style="color:#f43f5e;font-weight:800;">고점</span>' : '평균') : '<span style="color:var(--muted);">-</span>';
            const fmtV = v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(2);
            return `<tr><td>${f.flag} ${f.code}</td><td>${f.unit.toLocaleString()}</td><td><strong>${fmtV}원</strong></td><td>${tag}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    `);
    const sel = $('#fxSelCode');
    const inpF = $('#fxInpForeign');
    const inpK = $('#fxInpKrw');
    const trendWrap = $('#fxTrendWrap');
    const toKrw = () => {
      inpK.value = Math.round(krwPerUnit(sel.value, Number(inpF.value) || 0));
      if (trendWrap) trendWrap.innerHTML = renderFxTrendHtml(sel.value);
    };
    const toForeign = () => {
      const rate1 = krwPerUnit(sel.value, 1);
      inpF.value = rate1 ? (Math.round(((Number(inpK.value) || 0) / rate1) * 100) / 100) : 0;
    };
    sel.onchange = toKrw;
    inpF.oninput = toKrw;
    inpK.oninput = toForeign;
  }

  const WMO_INFO = (code) => {
    const c = Number(code);
    if (c === 0) return { e: '☀️', l: '맑음' };
    if (c === 1) return { e: '🌤️', l: '대체로 맑음' };
    if (c === 2) return { e: '⛅', l: '구름 조금' };
    if (c === 3) return { e: '☁️', l: '흐림' };
    if (c <= 48) return { e: '🌫️', l: '안개' };
    if (c <= 57) return { e: '🌦️', l: '이슬비' };
    if (c <= 67) return { e: '🌧️', l: '비' };
    if (c <= 77 || (c >= 85 && c <= 86)) return { e: '🌨️', l: '눈' };
    if (c <= 82) return { e: '🌦️', l: '소나기' };
    return { e: '⛈️', l: '천둥번개' };
  };
  const WMO_ICON = (code) => {
    const info = WMO_INFO(code);
    return `${info.e} ${info.l}`;
  };

  // 16-day Open-Meteo daily forecast cache & inline date-weather slot hydrator
  const WX_STORAGE_KEY = 'tg_wx16_v1';
  const WX_TTL_MS = 3 * 60 * 60 * 1000;
  const EXTRA_AIRPORT_COORDS = {
    GUM: { lat: 13.4834, lng: 144.7961, name: '괌' },
    SPN: { lat: 15.1190, lng: 145.7294, name: '사이판' },
    HAN: { lat: 21.0285, lng: 105.8542, name: '하노이' },
    KMJ: { lat: 32.8031, lng: 130.7079, name: '구마모토' },
    NRT: { lat: 35.6762, lng: 139.6503, name: '도쿄' },
    HND: { lat: 35.6762, lng: 139.6503, name: '도쿄' },
    KIX: { lat: 34.6937, lng: 135.5022, name: '오사카' },
    CTS: { lat: 43.0618, lng: 141.3545, name: '삿포로' },
    PVG: { lat: 31.2304, lng: 121.4737, name: '상하이' },
    SGN: { lat: 10.8231, lng: 106.6297, name: '호치민' },
    BKI: { lat: 5.9804, lng: 116.0735, name: '코타키나발루' },
    DPS: { lat: -8.6705, lng: 115.2126, name: '발리' },
    CNX: { lat: 18.7883, lng: 98.9853, name: '치앙마이' },
    NGO: { lat: 35.1815, lng: 136.9066, name: '나고야' },
    MFM: { lat: 22.1987, lng: 113.5439, name: '마카오' },
    KHH: { lat: 22.6273, lng: 120.3014, name: '가오슝' },
  };
  const dailyWxCache = (() => {
    const m = new Map();
    try {
      const raw = JSON.parse(localStorage.getItem(WX_STORAGE_KEY) || '{}');
      const now = Date.now();
      Object.entries(raw).forEach(([k, v]) => {
        if (v && v.ts && now - v.ts < WX_TTL_MS && v.days) m.set(k, v);
      });
    } catch (_) {}
    return m;
  })();
  const dailyWxInflight = new Map();

  function saveDailyWxStorage() {
    try {
      const obj = {};
      const now = Date.now();
      dailyWxCache.forEach((v, k) => { if (now - v.ts < WX_TTL_MS) obj[k] = v; });
      localStorage.setItem(WX_STORAGE_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  function getDestCoords(tp, id) {
    if (!tp || !id) return null;
    if (tp === 'world') {
      const wi = getWorldCity(id);
      if (wi && wi.lat != null && wi.lng != null) return { lat: wi.lat, lng: wi.lng, name: wi.name };
      return null;
    }
    if (tp === 'ovs') {
      const c = CLIMATE[id];
      if (c && c.lat != null && c.lng != null) return { lat: c.lat, lng: c.lng, name: c.name };
      const ex = EXTRA_AIRPORT_COORDS[id];
      if (ex) return ex;
      const wi = getWorldCity(id);
      if (wi && wi.lat != null && wi.lng != null) return { lat: wi.lat, lng: wi.lng, name: wi.name };
    } else if (tp === 'dom') {
      const dc = DOM_COORDS[id];
      if (dc && dc.lat != null && dc.lng != null) return { lat: dc.lat, lng: dc.lng, name: id };
    }
    return null;
  }

  function isInWxRange(ds) {
    if (!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds)) return false;
    const diff = getTtangLiveDd(ds);
    return diff >= -1 && diff <= 15;
  }

  function wxSlotHtml(tp, id, ds, mode = 'icon') {
    if (!tp || !id || !ds) return '';
    return `<span class="wx-slot wx-${esc(mode)}" data-wx-tp="${esc(tp)}" data-wx-id="${esc(id)}" data-wx-ds="${esc(ds)}" data-wx-mode="${esc(mode)}"></span>`;
  }

  function ingestDailyWx(key, dl) {
    if (!key || !dl || !Array.isArray(dl.time)) return;
    const days = {};
    for (let i = 0; i < dl.time.length; i++) {
      const dt = dl.time[i];
      if (!dt || dl.weather_code?.[i] == null) continue;
      days[dt] = {
        c: dl.weather_code[i],
        hi: dl.temperature_2m_max?.[i] != null ? Math.round(dl.temperature_2m_max[i]) : null,
        lo: dl.temperature_2m_min?.[i] != null ? Math.round(dl.temperature_2m_min[i]) : null,
        pop: dl.precipitation_probability_max?.[i] != null ? Math.round(dl.precipitation_probability_max[i]) : null,
      };
    }
    dailyWxCache.set(key, { ts: Date.now(), days });
    saveDailyWxStorage();
  }

  function fetchDailyWxBatch(entries) {
    const todo = entries.filter((e) => !dailyWxCache.has(e.key) && !dailyWxInflight.has(e.key));
    if (!todo.length) return Promise.resolve();
    const chunks = [];
    for (let i = 0; i < todo.length; i += 8) chunks.push(todo.slice(i, i + 8));
    return Promise.all(chunks.map((ch) => {
      const lats = ch.map((e) => e.lat).join(',');
      const lngs = ch.map((e) => e.lng).join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`;
      const p = fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          const arr = Array.isArray(data) ? data : [data];
          ch.forEach((e, idx) => { if (arr[idx] && arr[idx].daily) ingestDailyWx(e.key, arr[idx].daily); });
        })
        .catch(() => {})
        .finally(() => { ch.forEach((e) => dailyWxInflight.delete(e.key)); });
      ch.forEach((e) => dailyWxInflight.set(e.key, p));
      return p;
    }));
  }

  function paintWxSlot(el) {
    if (!el || !el.isConnected) return;
    const tp = el.dataset.wxTp;
    const id = el.dataset.wxId;
    const ds = el.dataset.wxDs;
    const mode = el.dataset.wxMode || 'icon';
    const key = `${tp}:${id}`;
    const entry = dailyWxCache.get(key);
    const rec = entry && entry.days ? entry.days[ds] : null;
    const coord = getDestCoords(tp, id);
    const nm = coord ? coord.name : '';

    if (rec) {
      const info = WMO_INFO(rec.c);
      const tStr = (rec.lo != null && rec.hi != null) ? `${rec.lo}°/${rec.hi}°` : (rec.hi != null ? `${rec.hi}°` : '');
      const popStr = (rec.pop != null && rec.pop >= 20) ? ` · 강수 ${rec.pop}%` : '';
      const tip = `${fmtDateShort(ds)} ${info.l}${tStr ? ` ${tStr}` : ''}${popStr} (날씨 예보)`;
      el.title = tip;
      if (mode === 'icon') {
        el.textContent = info.e;
      } else if (mode === 'mini') {
        el.textContent = rec.hi != null ? `${info.e} ${rec.hi}°` : info.e;
      } else if (mode === 'chip') {
        el.textContent = rec.hi != null ? `${info.e} ${rec.hi}°` : info.e;
      } else if (mode === 'bar') {
        el.innerHTML = `<div class="wx-day-bar"><div class="wx-day-bar-main"><span class="wx-day-bar-ico">${info.e}</span><span><strong>${fmtDateShort(ds)}${nm ? ` ${esc(nm)}` : ''}</strong> · ${info.l}${tStr ? ` <strong>${tStr}</strong>` : ''}${rec.pop != null && rec.pop >= 20 ? ` · 💧${rec.pop}%` : ''}</span></div><span style="font-size:9.5px;color:var(--muted);white-space:nowrap;flex:none;">날씨 예보</span></div>`;
        if (typeof refreshRainBSlotFromWx === 'function') refreshRainBSlotFromWx();
      }
      const cell = el.closest('.cal-cell');
      if (cell && !cell.dataset.wxTipDone) {
        cell.dataset.wxTipDone = '1';
        cell.title = cell.title ? `${cell.title} · ${info.l}${tStr ? ` ${tStr}` : ''}${popStr}` : tip;
      }
    } else if (mode === 'bar' && !isInWxRange(ds)) {
      const cl = tp === 'ovs' ? getCityClimate(id, ds.slice(0, 7)) : null;
      const mo = Number(ds.slice(5, 7));
      if (cl) {
        el.innerHTML = `<div class="wx-day-bar muted"><div class="wx-day-bar-main"><span>🗓️</span><span><strong>${fmtDateShort(ds)} ${esc(nm)}</strong> · ${mo}월 평년 최고 ${cl.tmax}°C · 강수 ${Math.round(cl.rain)}mm (일별 예보는 출발 15일 전부터)</span></div></div>`;
      } else {
        el.innerHTML = `<div class="wx-day-bar muted"><div class="wx-day-bar-main"><span>🗓️</span><span><strong>${fmtDateShort(ds)}${nm ? ` ${esc(nm)}` : ''}</strong> · 일별 예상 날씨는 출발 15일 전부터 표시됩니다</span></div></div>`;
      }
    }
    const stripItem = el.closest('[data-wx-item]');
    if (stripItem) {
      stripItem.hidden = !el.textContent.trim();
      const strip = stripItem.closest('[data-wx-strip]');
      if (strip) strip.hidden = !strip.querySelector('[data-wx-item]:not([hidden])');
    }
  }

  function hydrateWeatherSlots(root) {
    if (!root) return;
    const slots = Array.from(root.querySelectorAll('[data-wx-tp][data-wx-id][data-wx-ds]'));
    if (!slots.length) return;
    const needMap = new Map();
    const waitList = [];
    slots.forEach((el) => {
      paintWxSlot(el);
      const ds = el.dataset.wxDs;
      if (!isInWxRange(ds)) return;
      const key = `${el.dataset.wxTp}:${el.dataset.wxId}`;
      if (dailyWxCache.has(key)) return;
      if (dailyWxInflight.has(key)) {
        waitList.push(dailyWxInflight.get(key));
        return;
      }
      const coord = getDestCoords(el.dataset.wxTp, el.dataset.wxId);
      if (coord && !needMap.has(key)) needMap.set(key, { key, lat: coord.lat, lng: coord.lng });
    });
    const jobs = [...new Set(waitList)];
    if (needMap.size) jobs.push(fetchDailyWxBatch(Array.from(needMap.values())));
    if (jobs.length) {
      Promise.all(jobs).then(() => { slots.forEach(paintWxSlot); });
    }
  }

  function krAqGrade(pm10, pm25) {
    const g10 = pm10 == null ? 0 : pm10 <= 30 ? 1 : pm10 <= 80 ? 2 : pm10 <= 150 ? 3 : 4;
    const g25 = pm25 == null ? 0 : pm25 <= 15 ? 1 : pm25 <= 35 ? 2 : pm25 <= 75 ? 3 : 4;
    const g = Math.max(g10, g25);
    return g === 1 ? { txt: '좋음', col: '#10b981' }
      : g === 2 ? { txt: '보통', col: '#3b82f6' }
      : g === 3 ? { txt: '나쁨', col: '#f59e0b' }
      : g === 4 ? { txt: '매우나쁨', col: '#ef4444' }
      : { txt: '미확인', col: 'var(--muted)' };
  }

  function loadLiveWeather(cacheKey, lat, lng, opts = {}) {
    const box = $('#liveWeatherBox');
    if (!box || lat == null || lng == null) return;
    box.dataset.wxKey = cacheKey;

    const draw = (bundle) => {
      const el = $('#liveWeatherBox');
      if (!el || el.dataset.wxKey !== cacheKey) return;
      const w = bundle.w || {};
      const aq = bundle.aq && bundle.aq.current ? bundle.aq.current : null;
      const mar = bundle.mar && bundle.mar.current ? bundle.mar.current : null;
      const cur = w.current || {};
      const dl = w.daily || {};
      const sr = (dl.sunrise && dl.sunrise[0]) ? dl.sunrise[0].slice(11, 16) : '';
      const ss = (dl.sunset && dl.sunset[0]) ? dl.sunset[0].slice(11, 16) : '';
      const pm10 = aq && aq.pm10 != null ? Math.round(aq.pm10) : null;
      const pm25 = aq && aq.pm2_5 != null ? Math.round(aq.pm2_5) : null;
      const aqG = krAqGrade(pm10, pm25);

      const metrics = [];
      if (cur.apparent_temperature != null || cur.relative_humidity_2m != null) {
        const parts = [];
        if (cur.apparent_temperature != null) parts.push(`체감 ${Math.round(cur.apparent_temperature)}°`);
        if (cur.relative_humidity_2m != null) parts.push(`습도 ${Math.round(cur.relative_humidity_2m)}%`);
        metrics.push(`<div class="wx-metric"><small>🌡 체감 · 습도</small><strong>${parts.join(' · ')}</strong></div>`);
      }
      if (pm10 != null || pm25 != null) {
        metrics.push(`<div class="wx-metric"><small>😷 미세먼지 (환경부)</small><strong><span style="color:${aqG.col};">${aqG.txt}</span> · ${pm10 ?? '-'}/${pm25 ?? '-'}</strong></div>`);
      }
      if (sr && ss) {
        metrics.push(`<div class="wx-metric"><small>🌅 일출 · 🌇 일몰</small><strong>${sr} · ${ss}</strong></div>`);
      }
      if (mar && (mar.wave_height != null || mar.sea_surface_temperature != null)) {
        const mp = [];
        if (mar.wave_height != null) mp.push(`파고 ${Number(mar.wave_height).toFixed(1)}m`);
        if (mar.sea_surface_temperature != null) mp.push(`수온 ${Number(mar.sea_surface_temperature).toFixed(1)}°C`);
        metrics.push(`<div class="wx-metric"><small>🌊 실시간 바다</small><strong>${mp.join(' · ')}</strong></div>`);
      } else if (cur.wind_speed_10m != null) {
        metrics.push(`<div class="wx-metric"><small>💨 현재 풍속</small><strong>${Math.round(cur.wind_speed_10m)} km/h</strong></div>`);
      }

      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:9px;">
          <div>
            <div style="font-size:11px;color:var(--good);font-weight:800;">● 실시간 ${opts.isOvs ? '현지 ' : ''}날씨 · 대기질</div>
            <div style="font-size:21px;font-weight:900;">${Math.round(cur.temperature_2m)}°C · ${WMO_ICON(cur.weather_code)}</div>
          </div>
          <span class="badge good">5일 예보</span>
        </div>
        ${metrics.length ? `<div class="wx-metrics">${metrics.join('')}</div>` : ''}
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;text-align:center;">
          ${(dl.time || []).slice(0, 5).map((dt, i) => `
            <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:7px 2px;font-size:10.5px;">
              <div style="font-weight:700;color:var(--muted);">${fmtDateShort(dt)}</div>
              <div style="font-size:13px;margin:2px 0;">${WMO_ICON(dl.weather_code[i]).split(' ')[0]}</div>
              <div style="font-weight:800;">${Math.round(dl.temperature_2m_max[i])}°/<span style="color:var(--muted);">${Math.round(dl.temperature_2m_min[i])}°</span></div>
              ${dl.precipitation_probability_max && dl.precipitation_probability_max[i] >= 20 ? `<div style="color:var(--brand);font-size:9.5px;">💧${Math.round(dl.precipitation_probability_max[i])}%</div>` : ''}
            </div>
          `).join('')}
        </div>
      `;
    };

    if (weatherCache.has(cacheKey)) { draw(weatherCache.get(cacheKey)); return; }
    const fUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=16`;
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=pm10,pm2_5&timezone=auto`;
    const mUrl = opts.marine ? `https://marine-api.open-meteo.com/v1/marine?latitude=${opts.marine[0]}&longitude=${opts.marine[1]}&current=wave_height,sea_surface_temperature&timezone=auto` : null;
    const safeFetch = (u) => u ? fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null);

    Promise.all([safeFetch(fUrl), safeFetch(aqUrl), safeFetch(mUrl)]).then(([w, aq, mar]) => {
      if (w && w.current) {
        const bundle = { w, aq, mar };
        weatherCache.set(cacheKey, bundle);
        if (w.daily) ingestDailyWx(cacheKey, w.daily);
        draw(bundle);
      } else {
        const el = $('#liveWeatherBox');
        if (el && el.dataset.wxKey === cacheKey) {
          el.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">실시간 날씨를 불러오지 못했습니다. ${opts.isOvs ? '아래 1991–2020 평년값을 참고하세요.' : '네트워크 상태를 확인해 주세요.'}</div>`;
        }
      }
    });
  }

  /* =========================================================================
     13B. ENTRY GATE & 5-STEP AI TRIP WIZARD
     ========================================================================= */
  const WIZ_REGIONS = [
    { k: '일본', l: '🇯🇵 일본' }, { k: '대만', l: '🇹🇼 대만' }, { k: '홍콩', l: '🇭🇰 홍콩·마카오' },
    { k: '베트남', l: '🇻🇳 베트남' }, { k: '태국', l: '🇹🇭 태국' }, { k: '필리핀', l: '🇵🇭 필리핀' },
    { k: '싱가포르', l: '🇸🇬 싱가포르' }, { k: '중국', l: '🇨🇳 중국' }, { k: '인도네시아', l: '🇮🇩 발리·인도네시아' },
    { k: '말레이시아', l: '🇲🇾 말레이시아' }, { k: '인도차이나', l: '🇰🇭 캄보디아·라오스' }, { k: '중앙아시아', l: '🇲🇳 몽골·중앙아시아' },
    { k: '남아시아', l: '🇲🇻 몰디브·인도·네팔' }, { k: '중동', l: '🇦🇪 중동·코카서스' },
    { k: '괌·사이판·하와이', l: '🏝️ 괌·사이판·하와이' }, { k: '유럽', l: '🇪🇺 유럽' },
    { k: '미주', l: '🇺🇸 미국·캐나다' }, { k: '중남미', l: '🇲🇽 중남미' },
    { k: '호주·뉴질랜드', l: '🇦🇺 오세아니아·남태평양' }, { k: '아프리카', l: '🇪🇬 아프리카' },
  ];
  const WIZ_OVS_THEMES = {
    TYO: ['act','food','fest','hocance'], OSA: ['food','act','fest'], FUK: ['relax','food'],
    SPK: ['relax','act','fest'], OKA: ['relax','act','hocance'], TPE: ['food','fest','relax'],
    DAD: ['relax','hocance','act','food'], BKK: ['relax','hocance','food','fest'],
    CEB: ['relax','act','hocance'], HKG: ['food','fest','hocance'], SIN: ['act','hocance','fest'],
    SHA: ['fest','act','food','hocance'], TAO: ['relax','food','fest'],
  };
  const WIZ_DOM_THEMES = {
    제주: ['relax','act','food','hocance'], 부산: ['food','fest','hocance','relax'],
    강릉: ['relax','food','fest'], 서울: ['food','fest','hocance','act'],
    속초: ['relax','food','act'], 경주: ['relax','food','fest'], 전주: ['food','relax','fest'],
    여수: ['relax','fest','food','hocance'], 통영: ['act','food','relax'],
    춘천: ['relax','act','food'], 대구: ['food','fest'], 인천: ['relax','hocance','food'],
    아산: ['relax'], 충주: ['relax'], 남해: ['relax','hocance'], 양양: ['act','relax'],
    평창: ['act','relax','hocance'], 가평: ['act','relax','hocance'], 화천: ['fest','act'],
    정선: ['relax','hocance'], 담양: ['relax','food'], 무주: ['act','relax'],
  };
  const WIZ = {
    step: 'gate',     // gate | where | dates | wallet | hasPlan | customPick | theme | result
    scope: 'both',    // dom | ovs | both
    regions: [],      // empty = any
    start: '',
    end: '',
    pax: 2,
    budgetPerPax: 0,  // KRW per person across entire trip (0 = no cap)
    budgetMode: 'pax', // pax | total
    wallet: 'normal', // save | normal | rich
    hasPlan: false,
    theme: 'relax',   // relax | act | fest | food | hocance
    pickDest: '',     // 'ovs:OSA' or 'dom:제주'
    pickStay: '',
    pickFoods: [],
    pickSpots: [],
  };

  function wizGetNights() {
    return calcNights(WIZ.start, WIZ.end, S.nights || 3, 10);
  }
  function wizWalletToStyle() {
    if (WIZ.wallet === 'rich' || WIZ.theme === 'hocance') return 'luxury';
    return 'value';
  }
  function wizApplyPrefsToState() {
    if (WIZ.start) S.date = WIZ.start;
    S.nights = wizGetNights();
    S.pax = WIZ.pax || 2;
    if (WIZ.start && MONTHS.includes(WIZ.start.slice(0, 7))) S.month = WIZ.start.slice(0, 7);
    S.planFoodTier = WIZ.wallet === 'rich' ? 'rich' : (WIZ.wallet === 'save' ? 'save' : 'normal');
    S.wizBudget = Number(WIZ.budgetPerPax) > 0 ? Math.round(Number(WIZ.budgetPerPax)) : 0;
    if (WIZ.scope === 'dom' || WIZ.scope === 'ovs') S.scope = WIZ.scope;
    persist();
    updateSearchPill();
  }
  function wizBudgetPresetsMan() {
    if (WIZ.scope === 'dom') return [20, 30, 50, 80, 100];
    if (WIZ.scope === 'ovs') return [50, 80, 100, 150, 200];
    return [30, 50, 80, 120, 150];
  }
  function countWizInBudget(cap) {
    if (!(cap > 0)) return { inCnt: 0, domIn: 0, ovsIn: 0, minP: 0, anyRef: false };
    const start = WIZ.start || defaultDatesForMonth(S.month).d1;
    const nights = wizGetNights();
    const pax = WIZ.pax || 2;
    const ym = start.slice(0, 7);
    const rooms = Math.max(1, Math.ceil(pax / 2));
    const days = nights + 1;
    let domIn = 0, ovsIn = 0, minP = 0, anyRef = false;
    const pushP = (p, isDom, exact) => {
      if (!(p > 0)) return;
      if (!exact) anyRef = true;
      if (!minP || p < minP) minP = p;
      if (p <= cap) { if (isDom) domIn++; else ovsIn++; }
    };
    if (WIZ.scope === 'ovs' || WIZ.scope === 'both') {
      for (const code of OVS_CODES) {
        const c = CLIMATE[code];
        if (!c || (WIZ.regions.length && !WIZ.regions.includes(c.country))) continue;
        const b = getCityValueBundle(code, ym, nights, pax, start);
        if (!b.hasFlight) continue;
        const stayPP = (WIZ.wallet === 'save' && b.minPerNight > 0) ? Math.round((b.minPerNight * nights * rooms) / pax) : b.stayPerPax;
        pushP(b.flightPerPax + stayPP + b.transitPerPax + b.foodPerPax, false, b.isExactDate);
      }
    }
    if ((WIZ.scope === 'dom' || WIZ.scope === 'both') && !WIZ.regions.length) {
      for (const dk of getAllDomesticKeys()) {
        const b = getDomValueBundle(dk, nights, pax, start);
        if (!b.hasStay) continue;
        const stayPP = (WIZ.wallet === 'save' && b.minPerNight > 0) ? Math.round((b.minPerNight * nights * rooms) / pax) : b.perPax;
        pushP(stayPP + b.foodPerPax + (b.rentalPerPax || 0), true, b.isExactDate);
      }
    }
    return { inCnt: domIn + ovsIn, domIn, ovsIn, minP, anyRef, days };
  }
  function fmtWizBudgetHint(cap) {
    const pax = WIZ.pax || 2;
    if (!(cap > 0)) {
      return { cls: '', html: '미입력 시 예산 제한 없이 전체에서 최적 조합을 추천해요. (선택 항목)' };
    }
    const totNote = pax > 1 ? ` · <strong>${pax}명 합계 약 ${fmtMan(cap * pax)}</strong>` : '';
    const st = countWizInBudget(cap);
    const basis = WIZ.scope === 'dom' ? '숙소·식비 1인 기준(교통 별도)' : '항공(해외)·숙소·식비·교통 1인 총액 기준';
    if (st.inCnt > 0) {
      const split = (WIZ.scope === 'both' && !WIZ.regions.length) ? ` (국내 ${st.domIn} · 해외 ${st.ovsIn})` : '';
      return {
        cls: 'ok',
        html: `✓ 1인 <strong>${fmtMan(cap)}</strong>${totNote} — 예산 내 <strong>${st.inCnt}곳</strong> 추천 가능${split}${st.anyRef ? ' · 참고가 포함' : ''}<br><span style="opacity:.82;font-size:10.3px;">${basis}</span>`,
      };
    }
    if (st.minP > 0) {
      return {
        cls: 'warn',
        html: `⚠️ 1인 ${fmtMan(cap)}${totNote} 내 수집된 추천지가 없어요 (최저 약 ${fmtMan(st.minP)}). 결과에서 가장 가까운 곳을 보여드릴게요.`,
      };
    }
    return { cls: '', html: `💰 1인 <strong>${fmtMan(cap)}</strong>${totNote} · ${basis}` };
  }
  let _wizHydrateGen = 0;
  let _wizHydratedKey = '';
  let _wizCanHydrate = false;
  function saveWizResultFromTop5(top5) {
    S.wizResult = top5.map((x) => ({
      tp: x.tp, id: x.id, name: x.name, sub: x.sub, flag: x.flag,
      price: x.price, flight: x.flight || 0, stayPP: x.stayPP || 0, foodPP: x.foodPP || 0, score: x.score, reasons: x.reasons, line: x.line,
      isExactDate: Boolean(x.isExactDate), sampleWinMd: x.sampleWinMd || '', winMd: x.winMd || '',
      needsLiveMedian: Boolean(x.needsLiveMedian),
      inBudget: x.inBudget, budgetStatus: x.budgetStatus || 'none', budgetLabel: x.budgetLabel || '',
      isWorld: !!x.isWorld, worldObj: x.worldObj || null, tt: x.tt || null,
    }));
  }
  async function hydrateWizResults() {
    const start = WIZ.start || defaultDatesForMonth(S.month).d1;
    const nights = wizGetNights();
    const pax = WIZ.pax || 2;
    const hKey = `${WIZ.scope}|${WIZ.regions.join(',')}|${start}|${nights}|${pax}|${WIZ.wallet}|${WIZ.theme}|${WIZ.budgetPerPax || 0}`;
    if (_wizHydratedKey === hKey) return;
    const targets = (S.wizResult || []).filter((r) => !r.isWorld && r.needsLiveMedian).slice(0, 5);
    if (!targets.length) return;
    _wizHydratedKey = hKey;
    const gen = ++_wizHydrateGen;
    const isAlive = () => gen === _wizHydrateGen && WIZ.step === 'result' && Boolean($('#onboardOverlay')?.classList.contains('open'));
    const freeEps = await ensureWorkerFreeEndpoints();
    if (!isAlive() || !freeEps.length) {
      const hint = $('#obLiveHint');
      if (hint) hint.remove();
      return;
    }
    const d2 = addDays(start, nights);
    const base = getLiveProxyUrl();
    const resWinMd = fmtWinMd(start, d2);
    const wave1Mid = [];
    const wave1Rest = [];
    const wave2 = [];
    const cityStates = [];
    for (const r of targets) {
      const isDom = r.tp === 'dom';
      const picks = pickMedianSampleStays(isDom, r.id, start, d2, pax, freeEps, 5, false);
      const stObj = { tp: r.tp, id: r.id, isDom, doneKey: `${base}|${r.tp}|${r.id}|${start}|${d2}|${pax}`, totalPicks: picks.length, anyOk: false, aborted: false, lastCnt: 0, ready: false };
      cityStates.push(stObj);
      if (!picks.length) {
        cityMedianDone.set(stObj.doneKey, Date.now());
        stObj.ready = true;
        continue;
      }
      const core = orderMedianFirst(pickStratified(picks, Math.min(3, picks.length)));
      const coreSet = new Set(core);
      if (core[0]) wave1Mid.push({ t: stObj, st: core[0] });
      for (let i = 1; i < core.length; i++) wave1Rest.push({ t: stObj, st: core[i] });
      for (const st of picks) if (!coreSet.has(st)) wave2.push({ t: stObj, st });
    }
    const allJobs = [...wave1Mid, ...wave1Rest, ...wave2];
    let doneJobs = 0;
    const updateHint = () => {
      const hint = $('#obLiveHint');
      if (!hint || !isAlive()) return;
      const readyCnt = cityStates.filter((c) => c.ready).length;
      hint.textContent = `⏳ 선택일(${resWinMd}) 숙소 확인 중… ${readyCnt}/${cityStates.length}도시 (${doneJobs}/${allJobs.length}곳)`;
    };
    const patchCardInPlace = (t) => {
      const shell = $('#onboardOverlay');
      if (!shell) return;
      const targetKey = `${t.tp}:${t.id}`;
      const card = Array.from(shell.querySelectorAll('.ob-res-card')).find((el) => el.dataset.wresCity === targetKey);
      if (!card) return;
      const cand = computeWizTop5(25).find((x) => x.tp === t.tp && x.id === t.id);
      if (!cand || !(cand.price > 0)) return;
      const isTop3 = card.classList.contains('rank-1') || card.classList.contains('rank-2') || card.classList.contains('rank-3');
      const pxEl = card.querySelector('[data-wres-px]');
      const subEl = card.querySelector('[data-wres-sub]');
      const brkEl = card.querySelector('[data-wres-brk]');
      if (pxEl) {
        pxEl.textContent = `${cand.isExactDate ? '' : '참고 '}${fmtWon(cand.price)}`;
        pxEl.style.color = cand.budgetStatus === 'over' ? 'var(--muted)' : (isTop3 ? '#f59e0b' : 'var(--brand)');
      }
      if (subEl) {
        subEl.textContent = `1인·${nights}박 (${cand.isExactDate ? (cand.winMd || resWinMd) : `숙소 ${cand.sampleWinMd || '표본'} 참고`})`;
      }
      if (brkEl) {
        const bp = [];
        if (cand.flight > 0) bp.push(`✈${fmtMan(cand.flight)}`);
        if (cand.stayPP > 0) bp.push(`🏨${fmtMan(cand.stayPP)}`);
        if (cand.foodPP > 0) bp.push(`🍽${fmtMan(cand.foodPP)}`);
        brkEl.textContent = bp.length ? `${bp.join(' · ')}${cand.tp === 'dom' ? (cand.id === '제주' ? ' · 항공별도' : ' · 교통별도') : ''}` : '';
      }
    };
    updateHint();
    const hasXot = allJobs.some(({ t, st }) => !t.isDom || !st.yid);
    // Flat pool capped at 8 for Xotelo (prevents old 3x5=15 upstream queueing)
    if (allJobs.length) {
      await runPool(allJobs, hasXot ? 8 : 12, async ({ t, st }) => {
        if (!isAlive()) { t.aborted = true; return; }
        const r = await verifyOneStaySpan({
          yeogiId: st.yid, hotelKey: st.hkey, d1: start, d2, pax,
          freeEps, allowBundled: true, fastYeogiFirst: true, xotTimeoutMs: 12000,
        });
        doneJobs++;
        if (r && typeof r.available === 'boolean') t.anyOk = true;
        if (!isAlive()) { t.aborted = true; return; }
        const curCnt = collectCityStayPrices(t.isDom, t.id, start, d2, pax).exactPool.length;
        if (curCnt >= 1 && curCnt > t.lastCnt) {
          t.lastCnt = curCnt;
          t.ready = true;
          patchCardInPlace(t);
        }
        updateHint();
      });
    }
    if (!isAlive()) return;
    for (const t of cityStates) {
      if (!t.aborted && (t.anyOk || !t.totalPicks)) cityMedianDone.set(t.doneKey, Date.now());
    }
    _wizCanHydrate = false;
    const fresh = computeWizTop5(5);
    saveWizResultFromTop5(fresh);
    persist();
    renderOnboard();
  }
  function computeWizTop5(limit = 5) {
    const start = WIZ.start || defaultDatesForMonth(S.month).d1;
    const nights = wizGetNights();
    const d2 = addDays(start, nights);
    const winMd = fmtWinMd(start, d2);
    const ym = start.slice(0, 7);
    const pax = WIZ.pax || 2;
    const rooms = Math.max(1, Math.ceil(pax / 2));
    const days = nights + 1;
    const fTier = WIZ.wallet === 'rich' ? 'rich' : (WIZ.wallet === 'save' ? 'save' : 'normal');
    const cap = Number(WIZ.budgetPerPax) > 0 ? Math.round(Number(WIZ.budgetPerPax)) : 0;
    const cands = [];

    if (WIZ.scope === 'ovs' || WIZ.scope === 'both') {
      const ovsBundles = OVS_CODES.map((code) => {
        const c = CLIMATE[code];
        if (WIZ.regions.length && !WIZ.regions.includes(c.country)) return null;
        const b = getCityValueBundle(code, ym, nights, pax, start);
        const flight = b.flightPerPax || 0;
        let stayPP = b.stayPerPax;
        let transitPP = b.transitPerPax;
        if (WIZ.wallet === 'save' && b.minPerNight > 0) {
          stayPP = Math.round((b.minPerNight * nights * rooms) / pax);
        } else if (WIZ.wallet === 'rich' || WIZ.theme === 'hocance') {
          const dr = resolvePlanDraft({ tp: 'ovs', id: code, date: start, nights, pax, style: 'luxury', stayMode: WIZ.theme === 'hocance' ? 'single' : 'auto' });
          if (dr.stayTotal > 0) stayPP = Math.round(dr.stayTotal / pax);
          if (dr.transitTotal > 0) transitPP = Math.round(dr.transitTotal / pax);
        }
        const foodPP = getFoodPerPaxDay('ovs', code, fTier) * days;
        const price = flight > 0 ? (flight + stayPP + transitPP + foodPP) : 0;
        const cl = getCityClimate(code, ym) || {};
        const tt = getTtangFiltered({ scope: 'real', stealOnly: true, app: code })[0] || null;
        return {
          tp: 'ovs', id: code, name: c.name, sub: c.country, flag: c.flag, price, flight, stayPP, foodPP, cl, tt,
          isExactDate: Boolean(b.isExactDate), sampleWinMd: b.sampleWinMd || '', winMd, needsLiveMedian: Boolean(b.needsLiveMedian),
          th: WIZ_OVS_THEMES[code] || [], line: NO1_COPY[code] || WIT[code] || c.tagline, isWorld: false,
        };
      }).filter(Boolean);
      cands.push(...ovsBundles);

      for (const w of WORLD_INDEX) {
        if (w.dom) continue;
        if (WIZ.regions.length && !WIZ.regions.includes(w.reg)) continue;
        cands.push({ tp: 'world', id: w.id, name: w.name, sub: w.ctry, flag: w.flag, price: 0, flight: 0, cl: {}, tt: null, isExactDate: false, sampleWinMd: '', winMd, needsLiveMedian: false, th: w.th || [], line: w.tag, isWorld: true, worldObj: w });
      }
    }

    if ((WIZ.scope === 'dom' || WIZ.scope === 'both') && !WIZ.regions.length) {
      for (const dk of getAllDomesticKeys()) {
        const meta = DOM_META[dk] || { badge: '국내', tag: '' };
        const b = getDomValueBundle(dk, nights, pax, start);
        let stayPP = b.hasStay ? b.perPax : 0;
        if (b.hasStay && WIZ.wallet === 'save' && b.minPerNight > 0) {
          stayPP = Math.round((b.minPerNight * nights * rooms) / pax);
        } else if (WIZ.wallet === 'rich' || WIZ.theme === 'hocance') {
          const dr = resolvePlanDraft({ tp: 'dom', id: dk, date: start, nights, pax, style: 'luxury', stayMode: WIZ.theme === 'hocance' ? 'single' : 'auto' });
          if (dr.stayTotal > 0) stayPP = Math.round(dr.stayTotal / pax);
        }
        const foodPP = getFoodPerPaxDay('dom', dk, fTier) * days;
        const rentalPP = b.hasStay ? (b.rentalPerPax || 0) : 0;
        const price = stayPP > 0 ? (stayPP + rentalPP + foodPP) : 0;
        const fests = getDomesticFestivals(dk, MONTHS.includes(ym) ? ym : S.month);
        cands.push({
          tp: 'dom', id: dk, name: dk, sub: meta.badge || '국내', flag: '📍', price, flight: 0, stayPP, foodPP, cl: { ideal: true }, tt: null, festCnt: fests.length,
          isExactDate: Boolean(b.isExactDate), sampleWinMd: b.sampleWinMd || '', winMd, needsLiveMedian: Boolean(b.needsLiveMedian),
          th: WIZ_DOM_THEMES[dk] || [], line: NO1_COPY[dk] || WIT[dk] || meta.tag, isWorld: false,
        });
      }
      for (const w of WORLD_INDEX) {
        if (!w.dom) continue;
        cands.push({ tp: 'world', id: w.id, name: w.name, sub: '국내 확장', flag: '📍', price: 0, flight: 0, cl: { ideal: true }, tt: null, festCnt: 0, isExactDate: false, sampleWinMd: '', winMd, needsLiveMedian: false, th: w.th || [], line: w.tag, isWorld: true, worldObj: w });
      }
    }

    const priced = cands.filter((x) => x.price > 0).map((x) => x.price).sort((a, b) => a - b);
    const pMin = priced[0] || 1;
    const pMax = priced[priced.length - 1] || pMin + 1;
    const span = Math.max(1, pMax - pMin);

    for (const x of cands) {
      const reasons = [];
      let score = 0;
      x.inBudget = null;
      x.budgetStatus = 'none';
      x.budgetLabel = '';
      if (x.th.includes(WIZ.theme)) {
        score += (x.th[0] === WIZ.theme ? 38 : 30);
        const tLbl = { relax: '힐링·휴양', act: '액티비티', fest: '축제·야경', food: '미식·맛집', hocance: '호캉스' }[WIZ.theme];
        if (tLbl) reasons.push(tLbl);
      } else {
        score += 12;
      }
      if (cap > 0 && x.price > 0) {
        const diff = cap - x.price;
        if (diff >= 0) {
          x.inBudget = true;
          x.budgetStatus = 'ok';
          x.budgetLabel = diff < 30000 ? '예산 딱 맞춤' : `예산 내 · ${fmtMan(diff)} 여유`;
          const usedRatio = x.price / cap;
          if (WIZ.wallet === 'save') {
            score += 24 + Math.round((1 - usedRatio) * 14);
            if (usedRatio <= 0.7) reasons.push('초가성비');
          } else if (WIZ.wallet === 'rich') {
            score += 20 + Math.round(usedRatio * 18);
            if (x.th.includes('hocance')) { score += 4; reasons.push('프리미엄'); }
          } else {
            // Normal: reward sweet spot near 70~95% of budget without wasting user's headroom
            score += 22 + Math.round((1 - Math.min(1, Math.abs(usedRatio - 0.8) / 0.8)) * 16);
          }
        } else {
          const over = x.price - cap;
          const overPct = over / cap;
          x.inBudget = false;
          x.budgetLabel = over < 10000 ? `예산 +${fmtWon(over)}` : `예산 +${fmtMan(over)} 초과`;
          if (overPct <= 0.15) {
            x.budgetStatus = 'near';
            score += 6;
          } else {
            x.budgetStatus = 'over';
            score -= Math.min(28, 12 + Math.round(overPct * 16));
          }
        }
      } else if (cap > 0 && x.isWorld) {
        x.budgetStatus = 'world';
        x.budgetLabel = '가격 미확정';
        score += 10;
      } else if (x.price > 0) {
        const ratio = (x.price - pMin) / span;
        if (WIZ.wallet === 'save') {
          score += Math.round((1 - ratio) * 32);
          if (ratio <= 0.35) reasons.push('초가성비');
        } else if (WIZ.wallet === 'rich') {
          score += 16 + Math.round(ratio * 14);
          if (x.th.includes('hocance')) { score += 4; reasons.push('프리미엄'); }
        } else {
          score += Math.round((1 - Math.abs(ratio - 0.35)) * 30);
          reasons.push('균형 예산');
        }
      } else if (x.isWorld) {
        score += 18;
        reasons.push('실시간 조회');
      } else {
        score += 8;
      }
      if (x.tp === 'ovs' && !x.isWorld) {
        if (x.cl && x.cl.ideal) { score += 18; reasons.push('날씨 최적'); }
        else score += 9;
        if (x.tt && WIZ.wallet !== 'rich') { score += 10; reasons.push(`땡처리 ${fmtMan(x.tt.p)}`); }
      } else if (x.tp === 'dom') {
        score += 12;
        if (x.festCnt > 0) { score += Math.min(10, x.festCnt * 3); reasons.push(`축제 ${x.festCnt}건`); }
      } else if (x.isWorld) {
        score += 10;
      }
      x.score = Math.min(99, Math.max(25, Math.round(score)));
      x.reasons = reasons.slice(0, cap > 0 ? 2 : 3);
    }

    const tierOf = (x) => {
      if (cap <= 0) return 0;
      if (x.inBudget === true) return 0;
      if (x.budgetStatus === 'near') return 1;
      if (x.budgetStatus === 'over') return 2;
      return 3; // unpriced world expansion stays after priced matches when budget cap is active
    };
    const anyInBudget = cap > 0 && cands.some((x) => x.inBudget === true);
    cands.sort((a, b) => {
      const ta = tierOf(a), tb = tierOf(b);
      if (ta !== tb) return ta - tb;
      // When nothing fits the budget, order over-budget options by closest price first
      if (cap > 0 && !anyInBudget && a.price > 0 && b.price > 0 && a.price !== b.price) return a.price - b.price;
      return b.score - a.score || (a.price || 9e9) - (b.price || 9e9);
    });

    if (WIZ.scope === 'both' && !WIZ.regions.length) {
      const interleave = (arr, maxLen) => {
        const ovs = arr.filter((x) => x.tp === 'ovs' || (x.tp === 'world' && !x.worldObj?.dom));
        const dom = arr.filter((x) => x.tp === 'dom' || (x.tp === 'world' && x.worldObj?.dom));
        const mix = [];
        let oi = 0, di = 0;
        while (mix.length < maxLen && (oi < ovs.length || di < dom.length)) {
          if (oi < ovs.length && (di >= dom.length || mix.length % 2 === 0)) mix.push(ovs[oi++]);
          else if (di < dom.length) mix.push(dom[di++]);
        }
        return mix;
      };
      if (cap > 0) {
        // Never push an over-budget city ahead of an in-budget city just to force 1:1 overseas/domestic alternation
        const inB = cands.filter((x) => x.inBudget === true);
        const rest = cands.filter((x) => x.inBudget !== true);
        const out = interleave(inB, limit);
        if (out.length < limit) out.push(...rest.slice(0, limit - out.length));
        return out;
      }
      return interleave(cands, limit);
    }
    return cands.slice(0, limit);
  }

  function openOnboard(step = 'gate') {
    const ov = $('#onboardOverlay');
    if (!ov) return;
    if (!WIZ.start) {
      const { d1 } = defaultDatesForMonth(S.month);
      WIZ.start = S.date || d1;
      WIZ.end = addDays(WIZ.start, S.nights || 3);
      WIZ.pax = S.pax || 2;
      if (S.wizBudget > 0 && !WIZ.budgetPerPax) WIZ.budgetPerPax = S.wizBudget;
    }
    WIZ.step = step;
    if (step === 'result' && !(S.wizResult && S.wizResult.length)) WIZ.step = 'where';
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    ov.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    renderOnboard();
  }

  function closeOnboard() {
    _wizHydrateGen++;
    _wizCanHydrate = false;
    const ov = $('#onboardOverlay');
    if (!ov) return;
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = S.detail ? 'hidden' : '';
    try { sessionStorage.setItem('tg_ob_done', '1'); } catch (_) {}
  }

  function renderOnboard() {
    const shell = $('#obShell');
    if (!shell) return;
    const stepIdx = { gate: 0, where: 1, dates: 2, wallet: 3, hasPlan: 4, customPick: 5, theme: 5, result: 5 }[WIZ.step] || 0;
    const pct = stepIdx ? Math.round((stepIdx / 5) * 100) : 0;
    const topBar = (backStep, label = '') => `
      <div class="ob-top">
        ${backStep ? `<button class="mini-btn" id="obBack" type="button">← 이전</button>` : '<span></span>'}
        <span style="font-size:11.5px;font-weight:800;color:var(--muted);">${esc(label)}</span>
        <button class="mini-btn" id="obSkip" type="button">홈으로 ✕</button>
      </div>
      ${stepIdx ? `<div class="ob-prog"><i style="width:${pct}%"></i></div>` : ''}
    `;

    if (WIZ.step === 'gate') {
      shell.innerHTML = `
        <div class="ob-gate-center">
          <span class="ob-logo-pill">✈️ 여행 길잡이</span>
          <h1 class="ob-h1">이번 여행,<br>어떻게 시작할까요?</h1>
          <p class="ob-sub">질문 5개만 톡톡 고르면 일정·가용 예산·테마에 딱 맞는 <strong>AI PICK TOP 3</strong>와 <strong>TOP 5</strong>를 바로 조합해 드립니다.</p>
          <div class="ob-stack" style="margin-top:8px;">
            <button class="ob-choice primary" id="obStartWiz" type="button">
              <span class="ob-choice-ico">🧭</span>
              <span style="min-width:0;flex:1;">
                <div class="ob-choice-title">AI가 딱 맞게 골라주기</div>
                <div class="ob-choice-desc">1~5단계 질문으로 맞춤 여행지 TOP 5 & 일정표까지 한 번에</div>
              </span>
              <span style="font-size:15px;font-weight:900;color:var(--brand);">→</span>
            </button>
            <button class="ob-choice" id="obGoHome" type="button">
              <span class="ob-choice-ico">🗺️</span>
              <span style="min-width:0;flex:1;">
                <div class="ob-choice-title">여러 가지 비교해서 보기</div>
                <div class="ob-choice-desc">첫 화면(홈)에서 가성비·땡처리·테마·전 세계 검색을 직접 탐색</div>
              </span>
              <span style="font-size:15px;font-weight:900;color:var(--muted);">→</span>
            </button>
          </div>
          ${(S.wizResult && S.wizResult.length) ? `<button class="btn soft sm" id="obViewPrev" type="button" style="align-self:flex-start;margin-top:2px;">✦ 지난번 AI PICK TOP 3 다시 보기</button>` : ''}
        </div>
      `;
      $('#obStartWiz').onclick = () => { WIZ.step = 'where'; renderOnboard(); };
      $('#obGoHome').onclick = () => closeOnboard();
      if ($('#obViewPrev')) $('#obViewPrev').onclick = () => { WIZ.step = 'result'; renderOnboard(); };
      return;
    }

    if (WIZ.step === 'where') {
      const showReg = WIZ.scope === 'ovs' || WIZ.scope === 'both';
      shell.innerHTML = `
        ${topBar('gate', '1 / 5')}
        <h1 class="ob-h1">1. 어디로 가고 싶으세요?</h1>
        <p class="ob-sub" style="margin:6px 0 14px;">국내·해외를 고르고, 해외면 끌리는 나라를 선택해 주세요 (미선택 시 전체).</p>
        <div class="ob-stack">
          ${[
            { k: 'dom', i: '🇰🇷', t: '국내 여행', d: '주요 22 + 추가 22 (총 44곳) · 울릉도·거제·안동·순천까지' },
            { k: 'ovs', i: '✈️', t: '해외 여행', d: '전 세계 69개국 241곳+ · 숙소·맛집·동선·AI PICK 완비' },
            { k: 'both', i: '🎲', t: '둘 다 상관없어요', d: '국내와 해외를 함께 비교해서 최고의 가성비·테마 조합' },
          ].map((o) => `
            <button class="ob-choice ${WIZ.scope === o.k ? 'active' : ''}" type="button" data-wscope="${o.k}">
              <span class="ob-choice-ico">${o.i}</span>
              <span><div class="ob-choice-title">${o.t}</div><div class="ob-choice-desc">${o.d}</div></span>
            </button>
          `).join('')}
        </div>
        ${showReg ? `
          <div style="margin-top:16px;">
            <div style="font-size:12px;font-weight:800;color:var(--ink-2);margin-bottom:8px;">끌리는 나라·권역 (복수 선택 · 미선택 시 전체)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${WIZ_REGIONS.map((r) => `<button class="chip ${WIZ.regions.includes(r.k) ? 'brand active' : ''}" type="button" data-wreg="${esc(r.k)}" style="font-size:11.5px;padding:6px 10px;">${r.l}</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div class="ob-foot">
          <button class="btn primary full" id="obNext" type="button" style="min-height:46px;font-size:14.5px;">다음 (일정·예산) →</button>
        </div>
      `;
      $('#obBack').onclick = () => { WIZ.step = 'gate'; renderOnboard(); };
      $('#obSkip').onclick = () => closeOnboard();
      shell.querySelectorAll('[data-wscope]').forEach((b) => { b.onclick = () => { WIZ.scope = b.dataset.wscope; if (WIZ.scope === 'dom') WIZ.regions = []; renderOnboard(); }; });
      shell.querySelectorAll('[data-wreg]').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.wreg;
          WIZ.regions = WIZ.regions.includes(k) ? WIZ.regions.filter((x) => x !== k) : [...WIZ.regions, k];
          renderOnboard();
        };
      });
      $('#obNext').onclick = () => { WIZ.step = 'dates'; renderOnboard(); };
      return;
    }

    if (WIZ.step === 'dates') {
      const n = wizGetNights();
      const pax = WIZ.pax || 2;
      const cap = Number(WIZ.budgetPerPax) > 0 ? Math.round(Number(WIZ.budgetPerPax)) : 0;
      const isTotMode = WIZ.budgetMode === 'total' && pax > 1;
      const presets = wizBudgetPresetsMan();
      const inpValMan = cap > 0 ? Math.round((isTotMode ? cap * pax : cap) / 10000) : '';
      const hint = fmtWizBudgetHint(cap);
      shell.innerHTML = `
        ${topBar('where', '2 / 5')}
        <h1 class="ob-h1">2. 일정과 가용 예산은요?</h1>
        <p class="ob-sub" style="margin:6px 0 14px;">날짜·인원과 대략적인 예산을 알려주시면 <strong>예산 안의 최적 여행지</strong>를 먼저 골라드려요.</p>
        <div class="card" style="display:flex;flex-direction:column;gap:12px;">
          <div class="form-grid">
            <div class="field">
              <label>출발일</label>
              <input class="input" id="obStart" type="date" value="${esc(WIZ.start)}">
            </div>
            <div class="field">
              <label>귀국일</label>
              <input class="input" id="obEnd" type="date" min="${esc(addDays(WIZ.start, 1))}" value="${esc(WIZ.end)}">
            </div>
          </div>
          <div style="padding:8px 12px;border-radius:11px;background:var(--brand-soft);color:var(--brand-ink);font-size:12.8px;font-weight:900;text-align:center;">
            🗓️ ${fmtDateDot(WIZ.start)} ~ ${fmtDateDot(WIZ.end)} · ${n}박 ${n + 1}일
          </div>
          <div class="field">
            <label>함께 가는 인원</label>
            <select class="select" id="obPax">
              ${[1, 2, 3, 4, 5, 6].map((p) => `<option value="${p}" ${pax === p ? 'selected' : ''}>성인 ${p}명</option>`).join('')}
            </select>
          </div>
          ${WIZ.scope !== 'dom' ? `
            <div class="field">
              <label>출발 공항 <span style="font-weight:500;color:var(--muted);font-size:10.5px;">(수집 운임은 인천 기준)</span></label>
              <div class="chip-strip">
                ${DEP_AIRPORTS.map((a) => `<button class="chip ${(S.depAirport || 'ICN') === a.k ? 'brand active' : ''}" type="button" data-wdep="${a.k}" style="font-size:11px;padding:4px 9px;">✈ ${a.l}</button>`).join('')}
              </div>
            </div>
          ` : ''}
          <div style="border-top:1px solid var(--line);padding-top:11px;display:flex;flex-direction:column;gap:8px;">
            <div class="ob-budget-head">
              <label for="obBudgetInp" style="font-size:12.2px;font-weight:800;color:var(--ink-2);">💰 가용 예산액 <span style="font-weight:600;color:var(--muted);font-size:11px;">(선택 · 전체 일정)</span></label>
              ${pax > 1 ? `
                <div class="ob-budget-seg" role="group" aria-label="예산 기준">
                  <button type="button" data-wbmode="pax" class="${!isTotMode ? 'active' : ''}">1인 기준</button>
                  <button type="button" data-wbmode="total" class="${isTotMode ? 'active' : ''}">전체 ${pax}명</button>
                </div>
              ` : '<span style="font-size:10.8px;color:var(--muted);font-weight:700;">1인 기준</span>'}
            </div>
            <div class="ob-budget-chips">
              <button class="chip ${cap === 0 ? 'brand active' : ''}" type="button" data-wbudget="0" style="font-size:11.2px;padding:5px 9px;">상관없음</button>
              ${presets.map((m) => {
                const disp = isTotMode ? m * pax : m;
                const active = cap > 0 && Math.abs(cap - m * 10000) < 5000;
                return `<button class="chip ${active ? 'brand active' : ''}" type="button" data-wbudget="${m}" style="font-size:11.2px;padding:5px 9px;">~${disp}만</button>`;
              }).join('')}
            </div>
            <div class="ob-budget-inp-row">
              <input class="input" id="obBudgetInp" type="number" inputmode="numeric" min="0" max="5000" step="5" placeholder="${isTotMode ? `직접 입력 (예: ${(WIZ.scope === 'dom' ? 30 : 80) * pax})` : `직접 입력 (예: ${WIZ.scope === 'dom' ? 30 : 80})`}" value="${inpValMan}">
              <span class="ob-budget-unit">만원 (${isTotMode ? `${pax}명 합계` : '1인'})</span>
            </div>
            <div class="ob-budget-hint ${hint.cls}" id="obBudgetHint">${hint.html}</div>
          </div>
        </div>
        <div class="ob-foot">
          <button class="btn primary full" id="obNext" type="button" style="min-height:46px;font-size:14.5px;">다음 (여행 스타일) →</button>
        </div>
      `;
      const syncHintAndChips = () => {
        const curCap = Number(WIZ.budgetPerPax) > 0 ? Math.round(Number(WIZ.budgetPerPax)) : 0;
        const h = fmtWizBudgetHint(curCap);
        const hEl = $('#obBudgetHint');
        if (hEl) { hEl.className = `ob-budget-hint ${h.cls}`.trim(); hEl.innerHTML = h.html; }
        shell.querySelectorAll('[data-wbudget]').forEach((b) => {
          const m = Number(b.dataset.wbudget) || 0;
          const act = m === 0 ? curCap === 0 : (curCap > 0 && Math.abs(curCap - m * 10000) < 5000);
          b.classList.toggle('brand', act);
          b.classList.toggle('active', act);
        });
      };
      $('#obBack').onclick = () => { WIZ.step = 'where'; renderOnboard(); };
      shell.querySelectorAll('[data-wdep]').forEach((b) => {
        b.onclick = () => {
          S.depAirport = b.dataset.wdep || 'ICN';
          const ap = DEP_AIRPORTS.find((a) => a.k === S.depAirport);
          if (ap) S.ttangDep = ap.tdep;
          persist();
          renderOnboard();
        };
      });
      $('#obSkip').onclick = () => closeOnboard();
      $('#obStart').onchange = (e) => {
        const s = e.target.value;
        if (!s) return;
        const prevN = wizGetNights();
        WIZ.start = s;
        WIZ.end = (!WIZ.end || WIZ.end <= s) ? addDays(s, prevN) : addDays(s, calcNights(s, WIZ.end, prevN, 10));
        renderOnboard();
      };
      $('#obEnd').onchange = (e) => {
        const en = e.target.value;
        if (!en) return;
        WIZ.end = addDays(WIZ.start, calcNights(WIZ.start, en, 1, 10));
        renderOnboard();
      };
      $('#obPax').onchange = (e) => {
        const prevPax = WIZ.pax || 2;
        const prevTot = (WIZ.budgetPerPax || 0) * prevPax;
        WIZ.pax = Number(e.target.value) || 2;
        if (WIZ.pax === 1) WIZ.budgetMode = 'pax';
        else if (WIZ.budgetMode === 'total' && prevTot > 0) {
          WIZ.budgetPerPax = Math.max(10000, Math.round(prevTot / WIZ.pax / 10000) * 10000);
        }
        renderOnboard();
      };
      shell.querySelectorAll('[data-wbmode]').forEach((b) => {
        b.onclick = () => { WIZ.budgetMode = b.dataset.wbmode === 'total' ? 'total' : 'pax'; renderOnboard(); };
      });
      shell.querySelectorAll('[data-wbudget]').forEach((b) => {
        b.onclick = () => {
          const m = Number(b.dataset.wbudget) || 0;
          WIZ.budgetPerPax = m > 0 ? m * 10000 : 0;
          const inp = $('#obBudgetInp');
          if (inp) inp.value = m > 0 ? String(isTotMode ? m * pax : m) : '';
          syncHintAndChips();
        };
      });
      const bInp = $('#obBudgetInp');
      if (bInp) {
        bInp.oninput = (e) => {
          const raw = Number(String(e.target.value || '').trim());
          if (!Number.isFinite(raw) || raw <= 0) {
            WIZ.budgetPerPax = 0;
          } else {
            const man = Math.min(5000, Math.round(raw));
            WIZ.budgetPerPax = isTotMode ? Math.max(10000, Math.round((man * 10000) / pax)) : man * 10000;
          }
          syncHintAndChips();
        };
      }
      $('#obNext').onclick = () => { WIZ.step = 'wallet'; renderOnboard(); };
      return;
    }

    if (WIZ.step === 'wallet') {
      const wCap = Number(WIZ.budgetPerPax) > 0 ? Math.round(Number(WIZ.budgetPerPax)) : 0;
      const wPax = WIZ.pax || 2;
      shell.innerHTML = `
        ${topBar('dates', '3 / 5')}
        <h1 class="ob-h1">3. 여행 예산 스타일은요?</h1>
        <p class="ob-sub" style="margin:6px 0 12px;">편하게 골라주세요. 숙소 등급과 식비 수준·땡처리 비중까지 맞춰드릴게요.</p>
        ${wCap > 0 ? `<div class="ob-budget-pill"><span>💰 설정 예산: 1인 ${fmtMan(wCap)}${wPax > 1 ? ` (${wPax}명 총 ${fmtMan(wCap * wPax)})` : ''}</span><button class="mini-btn" id="obEditBudget" type="button" style="font-size:10.5px;">수정</button></div>` : ''}
        <div class="ob-stack">
          ${[
            { k: 'save', i: '🪙', t: '빈털털 (초가성비)', d: '최저가 숙소 · 절약 식비 · 땡처리 항공권 우선 탐색' },
            { k: 'normal', i: '💳', t: '보통 (밸런스)', d: '합리적 숙소 · 보통 식비 · 가격과 만족도의 황금 비율' },
            { k: 'rich', i: '💎', t: '여유 (플렉스·호캉스)', d: '고오오급 숙소 · 여유 식비 · 프리미엄·고평점 위주' },
          ].map((o) => `
            <button class="ob-choice ${WIZ.wallet === o.k ? 'active' : ''}" type="button" data-wwallet="${o.k}">
              <span class="ob-choice-ico">${o.i}</span>
              <span><div class="ob-choice-title">${o.t}</div><div class="ob-choice-desc">${o.d}</div></span>
            </button>
          `).join('')}
        </div>
        <div class="ob-foot">
          <button class="btn primary full" id="obNext" type="button" style="min-height:46px;font-size:14.5px;">다음 →</button>
        </div>
      `;
      $('#obBack').onclick = () => { WIZ.step = 'dates'; renderOnboard(); };
      if ($('#obEditBudget')) $('#obEditBudget').onclick = () => { WIZ.step = 'dates'; renderOnboard(); };
      $('#obSkip').onclick = () => closeOnboard();
      shell.querySelectorAll('[data-wwallet]').forEach((b) => { b.onclick = () => { WIZ.wallet = b.dataset.wwallet; renderOnboard(); }; });
      $('#obNext').onclick = () => { WIZ.step = 'hasPlan'; renderOnboard(); };
      return;
    }

    if (WIZ.step === 'hasPlan') {
      shell.innerHTML = `
        ${topBar('wallet', '4 / 5')}
        <h1 class="ob-h1">4. 미리 생각해 둔 일정이 있나요?</h1>
        <p class="ob-sub" style="margin:6px 0 16px;">없으면 AI가 테마까지 물어보고 TOP 5를 뽑아드리고, 있으면 직접 숙소·맛집·명소를 고르실 수 있어요.</p>
        <div class="ob-stack">
          <button class="ob-choice primary" id="obNoPlan" type="button">
            <span class="ob-choice-ico">😅</span>
            <span><div class="ob-choice-title">없어요! AI가 추천해 주세요</div><div class="ob-choice-desc">다음 단계에서 테마만 고르면 AI PICK TOP 3 + TOP 5 완성</div></span>
          </button>
          <button class="ob-choice" id="obHasPlan" type="button">
            <span class="ob-choice-ico">😎</span>
            <span><div class="ob-choice-title">있어요! 직접 고를래요</div><div class="ob-choice-desc">앞에서 고른 조건에 맞는 숙소·맛집·즐길거리를 직접 체크해서 조립</div></span>
          </button>
        </div>
      `;
      $('#obBack').onclick = () => { WIZ.step = 'wallet'; renderOnboard(); };
      $('#obSkip').onclick = () => closeOnboard();
      $('#obNoPlan').onclick = () => { WIZ.hasPlan = false; WIZ.step = 'theme'; renderOnboard(); };
      $('#obHasPlan').onclick = () => {
        WIZ.hasPlan = true;
        const pool = computeWizTop5(12).filter((x) => !x.isWorld);
        if (pool.length && (!WIZ.pickDest || !pool.some((x) => `${x.tp}:${x.id}` === WIZ.pickDest))) {
          WIZ.pickDest = `${pool[0].tp}:${pool[0].id}`;
          WIZ.pickStay = ''; WIZ.pickFoods = []; WIZ.pickSpots = [];
        }
        WIZ.step = 'customPick';
        renderOnboard();
      };
      return;
    }

    if (WIZ.step === 'customPick') {
      const pool = computeWizTop5(12).filter((x) => !x.isWorld);
      const [ptp, pid] = (WIZ.pickDest || (pool[0] ? `${pool[0].tp}:${pool[0].id}` : 'ovs:OSA')).split(':');
      const usdKrw = FX.rates.KRW || 1340.71;
      let stayOpts = [], foodOpts = [], spotOpts = [];
      if (ptp === 'ovs') {
        const hs = [...(OVS_HOTELS[pid] || [])];
        if (WIZ.wallet === 'rich') hs.sort((a, b) => (b.min_usd || 0) - (a.min_usd || 0));
        else hs.sort((a, b) => (a.min_usd || 0) - (b.min_usd || 0));
        stayOpts = hs.slice(0, 6).map((h) => {
          const pn = Math.round((h.min_usd * usdKrw) / 100) * 100;
          return { name: h.name, perNight: pn, sub: `★${h.rating} · 확인 ${fmtShortMd((OVS_HOTELS_META.collected_at || '').slice(0, 10)) || '12/17'} 약 ${fmtMan(pn)}`, ota: '타 OTA' };
        });
        foodOpts = ((D.ovs_food && D.ovs_food[pid]) || []).slice(0, 8).map((f) => ({ name: f.name, sub: f.menu || f.cat }));
        spotOpts = (OVS_SPOTS_DATA[pid] || []).slice(0, 8).map((s) => ({ name: s.name, sub: s.cat }));
      } else {
        const curSt = getDomesticStayCurated(pid);
        const lux = (curSt.luxury || []).map((s) => { const r = getDomCuratedRate(s); return { name: s.name, perNight: r ? r.krw : 0, sub: `💎 고오오급 · ${r ? fmtMan(r.krw) : '미수집'}`, ota: r ? r.ota : 'OTA', tier: 'luxury' }; });
        const unq = (curSt.unique || []).map((s) => { const r = getDomCuratedRate(s); return { name: s.name, perNight: r ? r.krw : 0, sub: `✨ 이색 · ${r ? fmtMan(r.krw) : '미수집'}`, ota: r ? r.ota : 'OTA', tier: 'unique' }; });
        const val = getDomesticStays(pid).slice(0, 4).map((s) => ({ name: s.name, perNight: s.price || 0, sub: `💰 가성비 · ${fmtMan(s.price)}`, ota: s.ota || '여기어때', tier: 'value' }));
        stayOpts = (WIZ.wallet === 'rich' ? [...lux, ...unq, ...val] : [...val, ...unq, ...lux]).slice(0, 6);
        foodOpts = [...getDomesticFoodCurated(pid).map((f) => ({ name: f.name, sub: f.menu })), ...getDomesticFoods(pid).map((f) => ({ name: f.place?.title || '', sub: f.keyword || f.place?.category || '' }))].filter((x) => x.name).slice(0, 8);
        spotOpts = getDomesticSpots(pid).slice(0, 8).map((s) => ({ name: s.t, sub: s.cat || '명소' }));
      }
      if (!WIZ.pickStay && stayOpts[0]) WIZ.pickStay = stayOpts[0].name;

      shell.innerHTML = `
        ${topBar('hasPlan', '일정 직접 고르기')}
        <h1 class="ob-h1" style="font-size:21px;">원하는 곳을 콕콕 골라보세요</h1>
        <p class="ob-sub" style="margin:4px 0 12px;font-size:12px;">고른 숙소·맛집·명소를 우선 배치하고, 빈 시간은 AI가 알맞게 채워줍니다.</p>
        ${pool.length ? `
          <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">1) 여행지 선택</div>
          <div class="chip-strip" style="margin-bottom:12px;">
            ${pool.map((x) => `<button class="chip ${WIZ.pickDest === `${x.tp}:${x.id}` ? 'brand active' : ''}" type="button" data-pdest="${esc(`${x.tp}:${x.id}`)}" style="font-size:11.5px;padding:5px 10px;">${x.flag} ${esc(x.name)}</button>`).join('')}
          </div>
          <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">2) 숙소 선택 (1곳 기준)</div>
          <div class="ob-pick-list" style="margin-bottom:12px;">
            ${stayOpts.map((s) => `<label class="ob-pick-item"><input type="radio" name="obStay" value="${esc(s.name)}" ${WIZ.pickStay === s.name ? 'checked' : ''}><span style="min-width:0;flex:1;"><strong>${esc(s.name)}</strong><div style="font-size:11px;color:var(--muted);">${esc(s.sub)}</div></span></label>`).join('') || '<div class="notice">등록 숙소가 없어 AI 기본 추천으로 진행합니다.</div>'}
          </div>
          <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">3) 가고 싶은 맛집 (${WIZ.pickFoods.length}개 선택)</div>
          <div class="ob-pick-list" style="margin-bottom:12px;">
            ${foodOpts.map((f) => `<label class="ob-pick-item"><input type="checkbox" data-pfood="${esc(f.name)}" ${WIZ.pickFoods.includes(f.name) ? 'checked' : ''}><span style="min-width:0;flex:1;"><strong>${esc(f.name)}</strong><div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(f.sub)}</div></span></label>`).join('')}
          </div>
          <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">4) 가고 싶은 즐길거리 (${WIZ.pickSpots.length}개 선택)</div>
          <div class="ob-pick-list">
            ${spotOpts.map((s) => `<label class="ob-pick-item"><input type="checkbox" data-pspot="${esc(s.name)}" ${WIZ.pickSpots.includes(s.name) ? 'checked' : ''}><span style="min-width:0;flex:1;"><strong>${esc(s.name)}</strong><div style="font-size:11px;color:var(--muted);">${esc(s.sub)}</div></span></label>`).join('')}
          </div>
        ` : `<div class="notice">선택하신 권역(유럽·미주 등)은 실시간 확장 도시입니다. AI 추천 TOP 5에서 바로 조회해 주세요.</div>`}
        <div class="ob-foot">
          <button class="btn primary full" id="obBuildCustom" type="button" style="min-height:46px;font-size:14.5px;">${pool.length ? '✨ 고른 걸로 일정표 만들기' : '→ 테마 선택으로 이동'}</button>
        </div>
      `;
      $('#obBack').onclick = () => { WIZ.step = 'hasPlan'; renderOnboard(); };
      $('#obSkip').onclick = () => closeOnboard();
      shell.querySelectorAll('[data-pdest]').forEach((b) => {
        b.onclick = () => { WIZ.pickDest = b.dataset.pdest; WIZ.pickStay = ''; WIZ.pickFoods = []; WIZ.pickSpots = []; renderOnboard(); };
      });
      shell.querySelectorAll('input[name="obStay"]').forEach((r) => { r.onchange = () => { WIZ.pickStay = r.value; }; });
      shell.querySelectorAll('[data-pfood]').forEach((c) => {
        c.onchange = () => {
          const nm = c.dataset.pfood;
          WIZ.pickFoods = c.checked ? (WIZ.pickFoods.includes(nm) ? WIZ.pickFoods : [...WIZ.pickFoods, nm]) : WIZ.pickFoods.filter((x) => x !== nm);
        };
      });
      shell.querySelectorAll('[data-pspot]').forEach((c) => {
        c.onchange = () => {
          const nm = c.dataset.pspot;
          WIZ.pickSpots = c.checked ? (WIZ.pickSpots.includes(nm) ? WIZ.pickSpots : [...WIZ.pickSpots, nm]) : WIZ.pickSpots.filter((x) => x !== nm);
        };
      });
      $('#obBuildCustom').onclick = () => {
        if (!pool.length) { WIZ.step = 'theme'; renderOnboard(); return; }
        wizApplyPrefsToState();
        const stObj = stayOpts.find((s) => s.name === WIZ.pickStay) || null;
        const presetStay = stObj ? { tp: ptp, id: pid, name: stObj.name, perNight: stObj.perNight, ota: stObj.ota, tier: stObj.tier || wizWalletToStyle() } : null;
        generateSmartItinerary({ tp: ptp, id: pid, date: WIZ.start, nights: wizGetNights(), pax: WIZ.pax, style: wizWalletToStyle(), stayMode: presetStay ? 'single' : 'auto', pace: WIZ.wallet === 'rich' ? 'relaxed' : 'normal', presetStay, customFoods: WIZ.pickFoods, customSpots: WIZ.pickSpots });
        applyFoodTierToPlan(S.plan, S.planFoodTier);
        upsertSavedPlan(S.plan, { setActive: true });
        S.planExpandedId = S.activePlanId;
        persist();
        updateHeaderBadges();
        closeOnboard();
        S.tab = 'plan';
        S.planView = 'detail';
        renderMain();
        showToast('✨ 직접 고른 숙소·맛집·명소로 일정표를 완성했습니다!');
      };
      return;
    }

    if (WIZ.step === 'theme') {
      shell.innerHTML = `
        ${topBar('hasPlan', '5 / 5')}
        <h1 class="ob-h1">5. 이번 여행의 테마는요?</h1>
        <p class="ob-sub" style="margin:6px 0 16px;">마지막 단계예요! 고르시면 바로 <strong>AI PICK TOP 3 + TOP 5</strong>를 계산해 드릴게요.</p>
        <div class="ob-stack">
          ${[
            { k: 'relax', i: '🌿', t: '한적하게 Relax', d: '온천 · 바다 · 휴양 · 카페에서 푹 쉬기' },
            { k: 'act', i: '🎢', t: '액티비티 · 체험', d: '테마파크 · 스키 · 호핑 · 케이블카 · 드라이브' },
            { k: 'fest', i: '🎇', t: '왁자지껄 축제 · 야경', d: '시즌 축제 · 야시장 · 화려한 야경과 핫플' },
            { k: 'food', i: '🍜', t: '먹방 · 미식 투어', d: '미슐랭 · 숨은 노포 · 현지 대표 맛집 격파' },
            { k: 'hocance', i: '🏨', t: '숙소 콕 호캉스', d: '리조트 · 5성급·감성 숙소 중심 여유 여행' },
          ].map((o) => `
            <button class="ob-choice ${WIZ.theme === o.k ? 'active' : ''}" type="button" data-wtheme="${o.k}">
              <span class="ob-choice-ico">${o.i}</span>
              <span><div class="ob-choice-title">${o.t}</div><div class="ob-choice-desc">${o.d}</div></span>
            </button>
          `).join('')}
        </div>
        <div class="ob-foot">
          <button class="btn primary full" id="obFinish" type="button" style="min-height:46px;font-size:14.5px;">✦ AI PICK TOP 5 결과 보기</button>
        </div>
      `;
      $('#obBack').onclick = () => { WIZ.step = 'hasPlan'; renderOnboard(); };
      $('#obSkip').onclick = () => closeOnboard();
      shell.querySelectorAll('[data-wtheme]').forEach((b) => { b.onclick = () => { WIZ.theme = b.dataset.wtheme; renderOnboard(); }; });
      $('#obFinish').onclick = () => {
        wizApplyPrefsToState();
        _wizHydratedKey = '';
        _wizCanHydrate = true;
        saveWizResultFromTop5(computeWizTop5(5));
        persist();
        WIZ.step = 'result';
        renderOnboard();
      };
      return;
    }

    const top5 = S.wizResult || [];
    const n = wizGetNights();
    const resCap = Number(WIZ.budgetPerPax || S.wizBudget) > 0 ? Math.round(Number(WIZ.budgetPerPax || S.wizBudget)) : 0;
    const anyInB = resCap > 0 && top5.some((r) => r.inBudget === true);
    const hasPendingLive = _wizCanHydrate && top5.some((r) => !r.isWorld && r.needsLiveMedian);
    const resWinMd = fmtWinMd(WIZ.start, WIZ.end);
    shell.innerHTML = `
      ${topBar('theme', '✦ AI 맞춤 추천 결과')}
      <h1 class="ob-h1" style="font-size:22px;">당신을 위한 <span style="color:#f59e0b;">AI PICK</span> TOP 5</h1>
      <p class="ob-sub" style="margin:4px 0 12px;font-size:12px;">${fmtDateDot(WIZ.start)} ~ ${fmtDateDot(WIZ.end)} (${n}박 ${n + 1}일 · ${WIZ.pax}명${resCap > 0 ? ` · <strong>1인 예산 ${fmtMan(resCap)}</strong>` : ''}) · 1~3위는 홈 화면에도 고정됩니다.</p>
      ${resCap > 0 && !anyInB && top5.some((r) => r.price > 0) ? `
        <div class="ob-budget-hint warn" style="margin-bottom:10px;">
          <div style="font-weight:800;margin-bottom:6px;">💡 설정 예산(1인 ${fmtMan(resCap)}) 내 추천지가 없어 가장 가까운 최저가 순으로 보여드려요.</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="mini-btn" id="obResEditBudget" type="button">예산 수정</button>
            ${WIZ.scope === 'ovs' ? `<button class="mini-btn" id="obResAddDom" type="button">국내 포함해서 다시 보기</button>` : ''}
          </div>
        </div>
      ` : ''}
      ${hasPendingLive ? `<div id="obLiveHint" style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:8px;">⏳ 선택일(${esc(resWinMd)}) 숙소 중앙값을 실시간 확인 중입니다…</div>` : ''}
      <div class="ob-stack">
        ${top5.map((r, i) => {
          const isTop3 = i < 3;
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}위`;
          const bBadge = r.budgetStatus === 'ok'
            ? `<span class="badge good" style="font-size:9.8px;">✓ ${esc(r.budgetLabel)}</span>`
            : r.budgetStatus === 'near'
            ? `<span class="badge gold" style="font-size:9.8px;">▲ ${esc(r.budgetLabel)}</span>`
            : r.budgetStatus === 'over'
            ? `<span class="badge bad" style="font-size:9.8px;">▲ ${esc(r.budgetLabel)}</span>`
            : r.budgetStatus === 'world'
            ? `<span class="badge" style="font-size:9.8px;">가격 미확정</span>`
            : '';
          const pxSub = r.price > 0
            ? `1인·${n}박 (${r.isExactDate ? (r.winMd || resWinMd) : `숙소 ${r.sampleWinMd || '표본'} 참고`})`
            : '실시간 · 가이드 완비';
          const brkParts = [];
          if (r.flight > 0) brkParts.push(`✈${fmtMan(r.flight)}`);
          if (r.stayPP > 0) brkParts.push(`🏨${fmtMan(r.stayPP)}`);
          if (r.foodPP > 0) brkParts.push(`🍽${fmtMan(r.foodPP)}`);
          const brkLine = brkParts.length ? `<div data-wres-brk style="font-size:10px;color:var(--muted);margin-top:-2px;">${brkParts.join(' · ')}${r.tp === 'dom' ? (r.id === '제주' ? ' · 항공별도' : ' · 교통별도') : ''}</div>` : '<div data-wres-brk style="font-size:10px;color:var(--muted);margin-top:-2px;"></div>';
          return `
            <div class="ob-res-card ${isTop3 ? `rank-${i + 1}` : ''}" data-wres-city="${esc(`${r.tp}:${r.id}`)}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px;">
                    ${isTop3 ? `<span class="no1-crown" style="font-size:9.5px;padding:1.5px 7px 1.5px 3px;"><em class="no1-ai-tag" style="font-size:8.5px;">✦ AI PICK</em> ${medal}</span>` : `<span class="badge">${medal}</span>`}
                    <span class="badge brand" style="font-size:9.5px;">매칭 ${r.score}점</span>
                    ${wxSlotHtml(r.tp, r.id, WIZ.start, 'mini')}
                  </div>
                  <div style="font-size:${isTop3 ? 17 : 15}px;font-weight:900;line-height:1.25;">${esc(r.flag)} ${esc(r.name)} <small style="font-size:11.5px;color:var(--muted);font-weight:700;">${esc(r.sub)}</small></div>
                </div>
                <div style="text-align:right;flex:none;">
                  <div data-wres-px style="font-size:${isTop3 ? 16 : 14}px;font-weight:900;color:${r.budgetStatus === 'over' ? 'var(--muted)' : (isTop3 ? '#f59e0b' : 'var(--brand)')};">${r.price > 0 ? `${r.isExactDate ? '' : '참고 '}${fmtWon(r.price)}` : '실시간 조회'}</div>
                  <div data-wres-sub style="font-size:9.5px;color:var(--muted);">${esc(pxSub)}</div>
                </div>
              </div>
              <div style="font-size:12px;color:var(--ink-2);line-height:1.4;">“${esc(r.line)}”</div>
              ${brkLine}
              <div class="meta-row">
                ${bBadge}
                ${(r.reasons || []).map((rs) => `<span class="badge good" style="font-size:9.8px;">✓ ${esc(rs)}</span>`).join('')}
              </div>
              <div style="display:flex;gap:6px;margin-top:2px;">
                ${r.isWorld
                  ? `<button class="btn primary sm" type="button" data-wres-det="${i}" style="flex:1;justify-content:center;">✨ AI PICK · 숙소·맛집·동선 보기</button>`
                  : `<button class="btn primary sm" type="button" data-wres-plan="${i}" style="flex:1;justify-content:center;">✨ AI가 다 해주는 일정</button>
                     <button class="btn soft sm" type="button" data-wres-det="${i}">상세</button>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="ob-foot">
        <button class="btn" id="obRedo" type="button" style="flex:1;">🔄 다시 조사</button>
        <button class="btn primary" id="obDoneHome" type="button" style="flex:2;">🏠 홈에서 더 비교하기</button>
      </div>
    `;
    hydrateWeatherSlots(shell);
    if (hasPendingLive) hydrateWizResults();
    if ($('#obResEditBudget')) $('#obResEditBudget').onclick = () => { WIZ.step = 'dates'; renderOnboard(); };
    if ($('#obResAddDom')) $('#obResAddDom').onclick = () => {
      WIZ.scope = 'both';
      WIZ.regions = [];
      wizApplyPrefsToState();
      _wizHydratedKey = '';
      _wizCanHydrate = true;
      saveWizResultFromTop5(computeWizTop5(5));
      persist();
      renderOnboard();
    };
    $('#obBack').onclick = () => { WIZ.step = 'theme'; renderOnboard(); };
    $('#obSkip').onclick = () => { closeOnboard(); renderAll(); };
    $('#obRedo').onclick = () => { WIZ.step = 'where'; renderOnboard(); };
    $('#obDoneHome').onclick = () => { closeOnboard(); renderAll(); };
    shell.querySelectorAll('[data-wres-det]').forEach((b) => {
      b.onclick = () => {
        const r = top5[Number(b.dataset.wresDet)];
        if (!r) return;
        if (r.isWorld && r.worldObj) openGlobalCityModal(r.worldObj);
        else { closeOnboard(); renderAll(); openDetail(r.tp, r.id); }
      };
    });
    shell.querySelectorAll('[data-wres-plan]').forEach((b) => {
      b.onclick = () => {
        const r = top5[Number(b.dataset.wresPlan)];
        if (!r || r.isWorld) return;
        generateSmartItinerary({ tp: r.tp, id: r.id, date: WIZ.start, nights: wizGetNights(), pax: WIZ.pax, style: wizWalletToStyle(), stayMode: WIZ.theme === 'hocance' ? 'single' : 'auto', pace: (WIZ.wallet === 'rich' || WIZ.theme === 'hocance' || WIZ.theme === 'relax') ? 'relaxed' : 'normal' });
        applyFoodTierToPlan(S.plan, S.planFoodTier);
        upsertSavedPlan(S.plan, { setActive: true });
        S.planExpandedId = S.activePlanId;
        persist();
        updateHeaderBadges();
        closeOnboard();
        S.tab = 'plan';
        S.planView = 'detail';
        renderMain();
        showToast(`✨ ${r.name} 맞춤 일정이 내 일정에 저장됐습니다!`);
      };
    });
  }

  /* =========================================================================
     13.8 v7.4 DIFFERENTIATOR ENGINE
          (A) True Receipt All-in TCO & Saving Toggles
          (B) Leave Leverage & Local-Holiday Avoidance Scanner
          (C) Rain Plan B Auto-Swap (Reversible)
          (D) Route Health Check & 1-Click Optimizer (Offline Coords)
          (E) Live 'Now' Companion Mode & Offline Taxi Local-Language Card
     ========================================================================= */

  // --- (A) Verified 2026-2027 Hidden Cost & Tax Rules (All-in TCO) ---
  const OTA_TAX_RULES = {
    TYO: { rate: 0.10, label: '일본 소비세 10% (세전 기준)' },
    OSA: { rate: 0.10, label: '일본 소비세 10% (세전 기준)' },
    FUK: { rate: 0.10, label: '일본 소비세 10% (세전 기준)' },
    SPK: { rate: 0.10, label: '일본 소비세 10% (세전 기준)' },
    OKA: { rate: 0.10, label: '일본 소비세 10% (세전 기준)' },
    TPE: { rate: 0.15, label: '대만 부가세 5% + 봉사료 10%' },
    DAD: { rate: 0.15, label: '베트남 VAT·봉사료 약 15%' },
    BKK: { rate: 0.177, label: '태국 봉사료 10% + VAT 7% (17.7%)' },
    CEB: { rate: 0.22, label: '필리핀 VAT 12% + 봉사료 10%' },
    HKG: { rate: 0.13, label: '홍콩 숙박세 3%(2025~) + 봉사료 10%' },
    SIN: { rate: 0.199, label: '싱가포르 봉사료 10% + GST 9% (19.9%++)' },
    SHA: { rate: 0.13, label: '중국 호텔 세금·봉사료 약 13%' },
    TAO: { rate: 0.13, label: '중국 호텔 세금·봉사료 약 13%' },
  };
  const DOM_TRANSIT_EST = {
    제주: { amt: 115000, label: '김포↔제주 왕복 항공권 별도 (추정)' },
    부산: { amt: 118000, label: '서울↔부산 KTX 왕복 기준 (추정)' },
    여수: { amt: 96000, label: '용산↔여수엑스포 KTX 왕복 기준 (추정)' },
    통영: { amt: 82000, label: '고속버스·자차 왕복 유류/톨비 (추정)' },
    경주: { amt: 98000, label: '서울↔경주 KTX 왕복 기준 (추정)' },
    대구: { amt: 87000, label: '서울↔동대구 KTX 왕복 기준 (추정)' },
    전주: { amt: 69000, label: '용산↔전주 KTX 왕복 기준 (추정)' },
    강릉: { amt: 55000, label: '서울↔강릉 KTX 왕복 기준 (추정)' },
    속초: { amt: 48000, label: '고속버스·자차 왕복 1인 (추정)' },
    춘천: { amt: 24000, label: 'ITX청춘·자차 왕복 1인 (추정)' },
    인천: { amt: 12000, label: '수도권 전철·버스 왕복 (추정)' },
    서울: { amt: 15000, label: '시내 대중교통 왕복 (추정)' },
  };

  function calcCityTaxPerPaxKrw(id, d1, perPaxNightKrw, nights) {
    const n = Math.max(Number(nights) || 0, 0);
    if (!n || !id) return { krw: 0, note: '' };
    const jpyKrw = krwPerUnit('JPY', 1) || 8.3;
    const perNightJpy = perPaxNightKrw > 0 ? (perPaxNightKrw / jpyKrw) : 12000;
    if (id === 'TYO') {
      if (d1 && d1 >= '2027-04-01') {
        if (perNightJpy >= 13000) {
          return { krw: Math.round(perPaxNightKrw * 0.03 * n), note: '도쿄 2027.4~ 정률 3% (1인 1.3만엔↑ · 규정)' };
        }
        return { krw: 0, note: '도쿄 2027.4~ 1인 1.3만엔 미만 면제' };
      }
      const yen = perNightJpy >= 15000 ? 200 : perNightJpy >= 10000 ? 100 : 0;
      return { krw: Math.round(yen * jpyKrw * n), note: yen > 0 ? `도쿄 숙박세 ¥${yen}/인·박 (현지 프런트 결제)` : '' };
    }
    if (id === 'OSA') {
      const yen = perNightJpy >= 20000 ? 500 : perNightJpy >= 15000 ? 400 : perNightJpy >= 5000 ? 200 : 0;
      return { krw: Math.round(yen * jpyKrw * n), note: yen > 0 ? `오사카 숙박세 ¥${yen}/인·박 (2025.9 인상 반영)` : '' };
    }
    if (id === 'SPK') {
      const yen = perNightJpy >= 50000 ? 1000 : perNightJpy >= 20000 ? 400 : 300;
      return { krw: Math.round(yen * jpyKrw * n), note: `삿포로·홋카이도 숙박세 ¥${yen}/인·박 (2026.4 신설)` };
    }
    if (id === 'FUK') {
      const yen = perNightJpy >= 20000 ? 500 : 200;
      return { krw: Math.round(yen * jpyKrw * n), note: `후쿠오카 숙박세 ¥${yen}/인·박 (현지 프런트 결제)` };
    }
    return { krw: 0, note: '' };
  }

  function computeTrueReceipt(ctx) {
    const tp = ctx.tp || 'ovs';
    const id = ctx.id || '';
    const nights = Math.max(Number(ctx.nights) || 1, 1);
    const days = Math.max(Number(ctx.days) || (nights + 1), 1);
    const pax = Math.max(Number(ctx.pax) || 1, 1);
    const d1 = ctx.d1 || S.date || defaultDatesForMonth(S.month).d1;
    const flightPP = Math.round((Number(ctx.flight) || 0) / pax);
    const stayPP = Math.round((Number(ctx.stay) || 0) / pax);
    const transitPP = Math.round((Number(ctx.transit) || 0) / pax);
    const foodPP = Math.round((Number(ctx.foodEst) || 0) / pax);
    const otherPP = Math.round((Number(ctx.other) || 0) / pax);
    const basePerPax = flightPP + stayPP + transitPP + foodPP + otherPP;
    const o = S.tcoOpts || {};
    const items = [];

    if (tp === 'ovs') {
      const rule = OTA_TAX_RULES[id] || { rate: 0.14, label: '해외 OTA 세금·봉사료 약 14% (추정)' };
      const otaTaxRaw = stayPP > 0 ? Math.round(stayPP * rule.rate) : 0;
      if (otaTaxRaw > 0) {
        items.push({
          key: 'otaTax', icon: '🏨', label: '숙소 세금·봉사료', sub: rule.label,
          raw: otaTaxRaw, active: !o.taxIncluded, toggleKey: 'taxIncluded', tag: '규정',
        });
      }
      const ct = calcCityTaxPerPaxKrw(id, d1, stayPP / nights, nights);
      if (ct.krw > 0) {
        items.push({
          key: 'cityTax', icon: '🏛️', label: '현지 숙박세 (프런트 별도)', sub: ct.note,
          raw: ct.krw, active: true, toggleKey: '', tag: '규정',
        });
      }
      const isMidHaul = ['DAD', 'BKK', 'CEB', 'SIN'].includes(id);
      const bagRaw = isMidHaul ? 90000 : 70000;
      items.push({
        key: 'bag', icon: '🧳', label: 'LCC 위탁수하물 왕복 (15kg)', sub: isMidHaul ? '동남아 LCC 왕복 기준 (추정)' : '단거리 LCC 왕복 기준 (추정)',
        raw: bagRaw, active: !o.carryOnOnly, toggleKey: 'carryOnOnly', tag: '추정',
      });
      const esimRaw = Math.max(6000, days * 2500);
      items.push({
        key: 'esim', icon: '📱', label: `eSIM · 데이터 (${days}일)`, sub: '1일 2,500원 기준 (추정)',
        raw: esimRaw, active: !o.noEsim, toggleKey: 'noEsim', tag: '추정',
      });
      const insRaw = 10000;
      items.push({
        key: 'ins', icon: '🛡️', label: '여행자보험 (1인)', sub: '표준형 단기 보험 기준 (추정)',
        raw: insRaw, active: !o.noIns, toggleKey: 'noIns', tag: '추정',
      });
      const localSpend = Math.max(120000, foodPP + transitPP + ct.krw + Math.round(stayPP * 0.5));
      const fxFeeRaw = Math.round(localSpend * 0.025);
      items.push({
        key: 'fx', icon: '💳', label: '해외결제·환전 수수료 (2.5%)', sub: '일반 카드 대비 트래블카드(0%) 절약 가능',
        raw: fxFeeRaw, active: !o.travelCard, toggleKey: 'travelCard', tag: '추정',
      });
    } else {
      const dt = DOM_TRANSIT_EST[id] || { amt: 52000, label: '왕복 KTX/자차 유류·통행료 (추정)' };
      items.push({
        key: 'domTrans', icon: id === '제주' ? '✈️' : '🚄', label: id === '제주' ? '제주 왕복 항공권' : '왕복 교통·주유/톨비',
        sub: dt.label, raw: dt.amt, active: !o.noDomTrans, toggleKey: 'noDomTrans', tag: '추정',
      });
      const parkRaw = days * 12000;
      items.push({
        key: 'domMisc', icon: '🎟️', label: `주차·입장료·카페 예비 (${days}일)`, sub: '1인 1일 1.2만원 기준 (추정)',
        raw: parkRaw, active: !o.noIns, toggleKey: 'noIns', tag: '추정',
      });
    }

    const extraPerPax = items.reduce((a, x) => a + (x.active ? x.raw : 0), 0);
    const savedPerPax = items.reduce((a, x) => a + (!x.active ? x.raw : 0), 0);
    const truePerPax = basePerPax + extraPerPax;
    return { tp, id, pax, nights, days, basePerPax, extraPerPax, savedPerPax, truePerPax, items };
  }

  function renderTrueReceiptHtml(ctx, { collapsible = false, open = true } = {}) {
    const r = computeTrueReceipt(ctx);
    const o = S.tcoOpts || {};
    const toggles = r.tp === 'ovs' ? [
      { k: 'carryOnOnly', lbl: '🎒 기내수하물만', on: !!o.carryOnOnly },
      { k: 'travelCard', lbl: '💳 트래블카드 0%', on: !!o.travelCard },
      { k: 'noEsim', lbl: '📱 eSIM 제외', on: !!o.noEsim },
      { k: 'noIns', lbl: '🛡️ 보험 제외', on: !!o.noIns },
      { k: 'taxIncluded', lbl: '🏨 세금포함가 입력', on: !!o.taxIncluded },
    ] : [
      { k: 'noDomTrans', lbl: '🚗 왕복교통 제외', on: !!o.noDomTrans },
      { k: 'noIns', lbl: '🎟️ 예비비 제외', on: !!o.noIns },
    ];

    const summaryBar = collapsible ? `
      <button type="button" class="tco-trigger" id="btnToggleTcoPlan" aria-expanded="${open ? 'true' : 'false'}">
        <span style="display:inline-flex;align-items:center;gap:5px;min-width:0;">
          <span>🧾</span>
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>진짜 청구액(숨은비용 포함)</strong> · 1인 <strong style="color:var(--brand);">${fmtWon(r.truePerPax)}</strong></span>
        </span>
        <span style="display:inline-flex;align-items:center;gap:5px;flex:none;">
          ${r.savedPerPax > 0 ? `<span class="tco-save-pill">-${fmtMan(r.savedPerPax)} 절약</span>` : `<span class="tco-add-pill">+${fmtMan(r.extraPerPax)}</span>`}
          <span style="font-size:10px;color:var(--muted);">${open ? '▲' : '▼'}</span>
        </span>
      </button>
    ` : '';

    if (collapsible && !open) return `<div class="tco-wrap">${summaryBar}</div>`;

    return `
      <div class="tco-wrap">
        ${summaryBar}
        <div class="tco-box">
          <div class="tco-hd">
            <div>
              <div class="tco-kicker">ALL-IN TRUE RECEIPT · 1인 기준</div>
              <div class="tco-title">표시가 ${fmtWon(r.basePerPax)} → 진짜 청구액 <strong>${fmtWon(r.truePerPax)}</strong></div>
            </div>
            ${r.savedPerPax > 0
              ? `<span class="tco-save-pill">🎉 -${fmtWon(r.savedPerPax)} 절약 중</span>`
              : `<span class="tco-add-pill">숨은비용 +${fmtWon(r.extraPerPax)}</span>`}
          </div>
          <div class="tco-toggles" role="group" aria-label="절약 토글">
            ${toggles.map((tg) => `<button type="button" class="tco-toggle ${tg.on ? 'on' : ''}" data-tco-toggle="${tg.k}">${tg.on ? '✓ ' : ''}${tg.lbl}</button>`).join('')}
          </div>
          <div class="tco-rows">
            ${r.items.map((it) => `
              <div class="tco-row ${it.active ? '' : 'is-saved'}">
                <div style="min-width:0;">
                  <div class="tco-row-nm">${it.icon} ${esc(it.label)} <em class="tco-tag">${it.tag}</em></div>
                  <div class="tco-row-sub">${esc(it.sub)}</div>
                </div>
                <div class="tco-row-amt">${it.active ? `+${fmtWon(it.raw)}` : `<s>${fmtWon(it.raw)}</s> <b>0원</b>`}</div>
              </div>
            `).join('')}
          </div>
          <div class="tco-foot">※ 세금·숙박세는 2026~2027 공개 규정 기준, 수하물·eSIM·보험·수수료는 1인 추정치입니다. 토글을 눌러 절약 효과를 즉시 확인하세요.</div>
        </div>
      </div>
    `;
  }

  // --- (B) Leave Leverage & Local-Holiday Avoidance Scanner ---
  const EXTRA_LOCAL_PEAKS = {
    TW: [
      { d1: '2026-12-31', d2: '2027-01-03', n: '신정 연휴' },
      { d1: '2027-02-15', d2: '2027-02-22', n: '대만 춘절(설) 대연휴' },
      { d1: '2027-02-27', d2: '2027-03-01', n: '228 평화기념일 연휴' },
      { d1: '2027-04-03', d2: '2027-04-06', n: '청명절·어린이날 연휴' },
      { d1: '2027-05-01', d2: '2027-05-02', n: '노동절' },
    ],
    TH: [
      { d1: '2026-12-31', d2: '2027-01-03', n: '태국 신정 연휴' },
      { d1: '2027-02-21', d2: '2027-02-22', n: '마카부차(불교 휴일)' },
      { d1: '2027-04-06', d2: '2027-04-06', n: '짜끄리 왕조 기념일' },
      { d1: '2027-04-12', d2: '2027-04-16', n: '송크란 대축제(숙소 급등)' },
      { d1: '2027-05-01', d2: '2027-05-04', n: '노동절·대관식 연휴' },
    ],
    JP: [
      { d1: '2026-12-29', d2: '2027-01-04', n: '일본 연말연시(오쇼가츠)' },
      { d1: '2027-04-29', d2: '2027-05-05', n: '일본 골든위크(숙소 폭등)' },
    ],
    CN: [
      { d1: '2027-02-15', d2: '2027-02-23', n: '중국 춘절 대이동' },
      { d1: '2027-05-01', d2: '2027-05-05', n: '중국 노동절 황금연휴' },
    ],
    VN: [
      { d1: '2027-02-15', d2: '2027-02-22', n: '베트남 뗏(설) 연휴' },
      { d1: '2027-04-30', d2: '2027-05-02', n: '통일기념일·노동절 연휴' },
    ],
  };

  function getLocalPeakNotes(cc, d1, nights) {
    if (!cc || !d1) return [];
    const locMap = getHolidayMap(cc);
    const extras = EXTRA_LOCAL_PEAKS[cc] || [];
    const found = new Set();
    const days = Math.max(Number(nights) || 1, 1) + 1;
    for (let i = 0; i < days; i++) {
      const ds = addDays(d1, i);
      if (locMap.has(ds)) found.add(locMap.get(ds));
      for (const pk of extras) {
        if (ds >= pk.d1 && ds <= pk.d2) found.add(pk.n);
      }
    }
    return Array.from(found).slice(0, 3);
  }

  function countKrLeaveDays(d1, nights) {
    const krMap = getHolidayMap('KR');
    const days = Math.max(Number(nights) || 1, 1) + 1;
    let leave = 0;
    const krHols = [];
    for (let i = 0; i < days; i++) {
      const ds = addDays(d1, i);
      const dow = new Date(`${ds}T00:00:00Z`).getUTCDay();
      if (krMap.has(ds)) {
        krHols.push(krMap.get(ds));
      } else if (dow !== 0 && dow !== 6) {
        leave++;
      }
    }
    return { leave, krHols: [...new Set(krHols)] };
  }

  function estimateWindowPrice(tp, id, d1, nights, pax) {
    const ym = MONTHS.includes(d1.slice(0, 7)) ? d1.slice(0, 7) : S.month;
    if (tp === 'ovs') {
      const b = getCityValueBundle(id, ym, nights, pax, d1);
      const total = b.totalWithFoodPerPax || ((b.stayPerPax || 0) + (b.transitPerPax || 0) + (b.foodPerPax || 0));
      return { total, hasFlight: b.hasFlight, flight: b.flightPerPax, stay: b.stayPerPax, exact: b.isExactDate && b.fareExact };
    }
    const b = getDomValueBundle(id, nights, pax, d1);
    return { total: b.totalAllInPerPax || b.totalWithFoodPerPax || 0, hasFlight: true, flight: 0, stay: b.perPax || 0, exact: b.isExactDate };
  }

  function scanLeaveWindows({ tp = 'ovs', id = 'OSA', maxLeave = 1, pax = S.pax }) {
    const today = getTodayKstStr();
    const krMap = getHolidayMap('KR');
    const cc = tp === 'ovs' ? (OVS_INFO[id]?.cc || '') : '';
    const horizon = 155;
    const isOff = [];
    const dates = [];
    for (let i = 3; i <= horizon; i++) {
      const ds = addDays(today, i);
      const dow = new Date(`${ds}T00:00:00Z`).getUTCDay();
      dates.push(ds);
      isOff.push(dow === 0 || dow === 6 || krMap.has(ds));
    }

    const candidates = [];
    const nLen = dates.length;
    for (let s = 0; s < nLen; s++) {
      // Only start at a non-off day preceded by a work day, or a day that gives a strong contiguous block
      let used = 0;
      let e = s;
      while (e < nLen && (e - s) < 7) {
        if (!isOff[e]) {
          if (used + 1 > maxLeave) break;
          used++;
        }
        e++;
      }
      const span = e - s;
      const nights = span - 1;
      if (nights < 2 || nights > 6) continue;
      // Avoid sub-windows strictly inside a better same-leave block starting 1 day earlier
      if (s > 0 && isOff[s - 1]) continue;
      const d1 = dates[s];
      const d2 = addDays(d1, nights);
      const { leave, krHols } = countKrLeaveDays(d1, nights);
      if (leave > maxLeave) continue;
      const locPeaks = cc ? getLocalPeakNotes(cc, d1, nights) : [];
      const est = estimateWindowPrice(tp, id, d1, nights, pax);
      if (!est.total) continue;
      const leverage = leave > 0 ? +(span / leave).toFixed(1) : span;
      const isReverseGem = tp === 'ovs' && krHols.length > 0 && locPeaks.length === 0;
      const score = (span * 18) + (leverage * 14) + (isReverseGem ? 28 : 0) + (krHols.length ? 12 : 0) - (locPeaks.length ? 35 : 0) - (est.total / 35000);
      candidates.push({
        d1, d2, nights, days: span, leave, leverage, krHols, locPeaks, isReverseGem,
        total: est.total, hasFlight: est.hasFlight, exact: est.exact, score,
      });
    }

    // Deduplicate overlapping windows within 5 days (keep highest score)
    candidates.sort((a, b) => b.score - a.score);
    const picked = [];
    for (const c of candidates) {
      const t = Date.parse(`${c.d1}T00:00:00Z`);
      if (picked.some((p) => Math.abs(Date.parse(`${p.d1}T00:00:00Z`) - t) < 5 * 86400000)) continue;
      picked.push(c);
      if (picked.length >= 6) break;
    }
    return picked;
  }

  function scanDateShiftMatrix({ tp = 'ovs', id = 'OSA', d1 = '', nights = S.nights, pax = S.pax }) {
    const baseD1 = d1 || S.date || defaultDatesForMonth(S.month).d1;
    const today = getTodayKstStr();
    const cc = tp === 'ovs' ? (OVS_INFO[id]?.cc || '') : '';
    const specs = [
      { lbl: '-2일 앞당김', d1: addDays(baseD1, -2), n: nights, isBase: false },
      { lbl: '-1일 앞당김', d1: addDays(baseD1, -1), n: nights, isBase: false },
      { lbl: '현재 선택일', d1: baseD1, n: nights, isBase: true },
      { lbl: '+1일 미룸', d1: addDays(baseD1, 1), n: nights, isBase: false },
      { lbl: '+2일 미룸', d1: addDays(baseD1, 2), n: nights, isBase: false },
    ];
    if (nights >= 2) specs.push({ lbl: `1박 단축 (${nights - 1}박)`, d1: baseD1, n: nights - 1, isBase: false });

    const baseEst = estimateWindowPrice(tp, id, baseD1, nights, pax);
    return specs.filter((sp) => sp.d1 >= today).map((sp) => {
      const est = sp.isBase ? baseEst : estimateWindowPrice(tp, id, sp.d1, sp.n, pax);
      const { leave } = countKrLeaveDays(sp.d1, sp.n);
      const locPeaks = cc ? getLocalPeakNotes(cc, sp.d1, sp.n) : [];
      const diff = (est.total && baseEst.total) ? (est.total - baseEst.total) : 0;
      return { ...sp, d2: addDays(sp.d1, sp.n), total: est.total, diff, leave, locPeaks };
    });
  }

  function openLeaveScannerModal(presetTp = '', presetId = '') {
    let curTp = presetTp || (S.leaveTarget ? S.leaveTarget.split(':')[0] : S.scope || 'ovs');
    let curId = presetId || (S.leaveTarget ? S.leaveTarget.split(':')[1] : (curTp === 'ovs' ? 'OSA' : '제주'));
    if (curTp === 'ovs' && !CLIMATE[curId]) curId = 'OSA';
    if (curTp === 'dom' && !DOM_COORDS[curId]) curId = '제주';
    let curLeave = S.leaveMaxDays != null ? S.leaveMaxDays : 1;

    const renderBody = () => {
      const wins = scanLeaveWindows({ tp: curTp, id: curId, maxLeave: curLeave, pax: S.pax });
      const baseD1 = S.date || defaultDatesForMonth(S.month).d1;
      const matrix = scanDateShiftMatrix({ tp: curTp, id: curId, d1: baseD1, nights: S.nights, pax: S.pax });
      const bestShift = matrix.filter((x) => !x.isBase && x.diff < -5000).sort((a, b) => a.diff - b.diff)[0];
      const destNm = curTp === 'ovs' ? `${CLIMATE[curId].flag} ${CLIMATE[curId].name}` : `📍 ${curId}`;

      return `
        <div class="leave-modal-wrap">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
            <select class="select" id="lvTargetSel" style="flex:1;min-width:155px;padding:7px 10px;font-size:12.5px;">
              <optgroup label="해외 13개 도시">
                ${OVS_CODES.map((cd) => `<option value="ovs:${cd}" ${curTp === 'ovs' && curId === cd ? 'selected' : ''}>${CLIMATE[cd].flag} ${CLIMATE[cd].name}</option>`).join('')}
              </optgroup>
              <optgroup label="국내 주요 지역">
                ${Object.keys(DOM_COORDS).slice(0, 12).map((dk) => `<option value="dom:${esc(dk)}" ${curTp === 'dom' && curId === dk ? 'selected' : ''}>📍 ${esc(dk)}</option>`).join('')}
              </optgroup>
            </select>
            <div class="chip-strip">
              ${[0, 1, 2, 3].map((lv) => `<button type="button" class="chip brand ${curLeave === lv ? 'active' : ''}" data-lv-days="${lv}" style="font-size:11px;padding:5px 9px;">연차 ${lv}일</button>`).join('')}
            </div>
          </div>

          <div class="leave-sec-hd">
            <strong>🏆 연차 ${curLeave}일 이하 황금 구간 TOP ${wins.length} (${esc(destNm)})</strong>
            <span>한국·현지 공휴일 교차 분석</span>
          </div>
          ${wins.length ? `
            <div class="leave-list">
              ${wins.map((w, idx) => `
                <div class="leave-card ${w.isReverseGem ? 'is-gem' : (w.locPeaks.length ? 'is-warn' : '')}">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                      <span class="badge brand" style="font-size:10px;">${idx + 1}위 · 연차 ${w.leave}일 → ${w.days}일 휴식${w.leave > 0 ? ` (${w.leverage}배)` : ''}</span>
                      ${w.isReverseGem ? `<span class="badge good" style="font-size:9.8px;">💎 역발상 황금일(현지 평일)</span>` : ''}
                      ${w.locPeaks.length ? `<span class="badge bad" style="font-size:9.8px;">⚠ 현지 성수기: ${esc(w.locPeaks[0])}</span>` : ''}
                    </div>
                    <div style="font-size:13.5px;font-weight:900;margin-top:4px;color:var(--ink);">
                      ${fmtDateShort(w.d1)} ~ ${fmtDateShort(w.d2)} <small style="font-weight:700;color:var(--muted);">(${w.nights}박 ${w.days}일)</small>
                    </div>
                    <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">
                      ${w.krHols.length ? `🇰🇷 ${esc(w.krHols.join('·'))} 활용 · ` : ''}1인 예상 <strong style="color:var(--ink);">${fmtWon(w.total)}</strong>${!w.hasFlight ? ' (항공 별도)' : ''}
                    </div>
                  </div>
                  <button type="button" class="btn sm primary" data-lv-apply="${w.d1}|${w.nights}" style="flex:none;">적용</button>
                </div>
              `).join('')}
            </div>
          ` : `<div class="notice">연차 ${curLeave}일 이내로 2박 이상 가능한 구간이 적습니다. 연차 일수를 늘려 보세요.</div>`}

          <div class="leave-sec-hd" style="margin-top:14px;">
            <strong>💸 선택일(${fmtDateShort(baseD1)} · ${S.nights}박) ±2일 절약 매트릭스</strong>
            ${bestShift ? `<span style="color:#10b981;font-weight:800;">${esc(bestShift.lbl)} 시 ${fmtMan(Math.abs(bestShift.diff))} 절약!</span>` : `<span>인근 날짜 1인 총경비 비교</span>`}
          </div>
          <div class="leave-matrix">
            ${matrix.map((m) => `
              <button type="button" class="lv-mat-cell ${m.isBase ? 'is-base' : (m.diff < -10000 ? 'is-save' : '')}" data-lv-apply="${m.d1}|${m.n}">
                <div class="lv-mat-lbl">${esc(m.lbl)}</div>
                <div class="lv-mat-dt">${fmtDateShort(m.d1)} · 연차${m.leave}</div>
                <div class="lv-mat-px">${m.total > 0 ? fmtMan(m.total) : '확인중'}</div>
                <div class="lv-mat-diff ${m.diff < 0 ? 'down' : m.diff > 0 ? 'up' : ''}">
                  ${m.isBase ? '기준' : (m.diff < 0 ? `▼ ${fmtMan(Math.abs(m.diff))}` : (m.diff > 0 ? `▲ ${fmtMan(m.diff)}` : '동일'))}
                </div>
                ${m.locPeaks.length ? `<div style="font-size:9px;color:#f43f5e;font-weight:700;">⚠ ${esc(m.locPeaks[0].slice(0, 8))}</div>` : ''}
              </button>
            `).join('')}
          </div>
        </div>
      `;
    };

    const bind = () => {
      const sel = $('#lvTargetSel');
      if (sel) {
        sel.onchange = () => {
          const [t, i] = sel.value.split(':');
          curTp = t; curId = i;
          S.leaveTarget = sel.value;
          persist();
          $('#modalBody').innerHTML = renderBody();
          bind();
        };
      }
      $('#modalBody').querySelectorAll('[data-lv-days]').forEach((b) => {
        b.onclick = () => {
          curLeave = Number(b.dataset.lvDays);
          S.leaveMaxDays = curLeave;
          persist();
          $('#modalBody').innerHTML = renderBody();
          bind();
        };
      });
      $('#modalBody').querySelectorAll('[data-lv-apply]').forEach((b) => {
        b.onclick = () => {
          const [d1, nStr] = b.dataset.lvApply.split('|');
          const n = Math.max(1, Math.min(7, Number(nStr) || S.nights));
          S.date = d1;
          S.nights = n;
          if (MONTHS.includes(d1.slice(0, 7))) S.month = d1.slice(0, 7);
          S.scope = curTp;
          persist();
          closeModal();
          updateSearchPill();
          renderMain();
          openDetail(curTp, curId);
          showToast(`📅 ${fmtDateShort(d1)} (${n}박${n + 1}일) 황금일정을 적용했습니다!`);
        };
      });
    };

    openModal('📅 연차 레버리지 · 바가지 회피 스캐너', renderBody());
    bind();
  }

  // --- (C) Rain Plan B Auto-Swap (Verified Indoor Backups) ---
  const OUTDOOR_SPOT_RE = /해변|비치|해수욕|트레킹|산책|공원|오름|일출봉|올레|케이블카|전망대|루프탑|야시장|호핑|스노클|크루즈|보트|유람선|사찰|신사|궁|성지|폭포|계곡|숲|수목원|정원|거리|타운|마을|올드타운|성곽|해안|스카이|야경|호수|바다|섬|다리|브릿지|타워|산|능선|등대|비에이|예류|지우펀|스펀|바나힐|우도|만좌모|세나가|레일바이크|루지|디즈니|유니버설|워칭|십자가|요새|운하|한옥마을|동궁|월지|첨성대|불국사|오목대|오동도|동피랑|디피랑|수성못|센트럴파크|월미도|블루라인|감천|흰여울|남이섬|레고랜드|성산|중정기념당/i;
  const INDOOR_SPOT_RE = /박물관|미술관|아쿠아리움|수족관|온천|스파|마사지|쇼핑몰|백화점|아울렛|면세|지하상가|실내|팀랩|전시|극장|공연|아르떼|아쿠아플라넷|코엑스|더현대|스타필드|신세계|가이유칸|오르골당|아이콘시암|주얼 창이|아얄라|시장|마켓|플라자|9\.81|티뮤지엄/i;

  const INDOOR_PLANB_POOL = {
    TYO: [
      { name: '팀랩 플래닛츠 도요스 (실내 디지털 아트)', area: '도요스', desc: '우천 무관 100% 실내 몰입형 전시관 (사전 예약 권장)' },
      { name: '국립신미술관 & 롯폰기 힐즈 모리미술관', area: '롯폰기', desc: '지하철 직결 실내 미술관·카페 투어' },
      { name: '도쿄역 이치방가이 · 캐릭터 스트리트', area: '도쿄역', desc: '비 안 맞고 즐기는 지하 대형 쇼핑·라멘 스트리트' },
      { name: '스미다 수족관 & 도쿄 소라마치 몰', area: '스미다', desc: '스카이트리 실내 수족관과 대형 실내 쇼핑몰' },
    ],
    OSA: [
      { name: '오사카 가이유칸 (세계 최대급 실내 수족관)', area: '오사카코', desc: '고래상어가 유영하는 대형 실내 수족관 · 우천 1순위' },
      { name: '소라니와 온천 (벤텐초 실내 온천 테마파크)', area: '벤텐초', desc: '역 직결 천연온천·암반욕·유카타 체험 실내 공간' },
      { name: '난바 워크 · 신사이바시 아케이드 실내 쇼핑', area: '난바', desc: '지붕 있는 아케이드·지하상가에서 맛집·드럭스토어 완주' },
      { name: '오사카 시립 주택박물관 (기모노 실내 체험)', area: '텐진바시', desc: '에도 시대 거리를 실내에 재현한 인기 박물관' },
    ],
    FUK: [
      { name: '텐진 지하상가 & 파르코 실내 쇼핑', area: '텐진', desc: '약 600m 유럽풍 지하상가 · 비 한 방울 안 맞는 동선' },
      { name: '캐널시티 하카타 (실내 복합몰·분수쇼)', area: '하카타', desc: '실내 쇼핑·라멘 스타디움·분수쇼 원스톱 코스' },
      { name: '마린월드 우미노나카미치 (실내 수족관)', area: '히가시구', desc: '규슈 바다 생태 대형 수족관 & 실내 돌고래쇼' },
      { name: '하카타역 아뮤플라자 & 한큐 백화점 식품관', area: '하카타', desc: '역 직결 미식·기념품 쇼핑 최적 실내 코스' },
    ],
    SPK: [
      { name: '삿포로 맥주박물관 & 아리오 몰', area: '히가시구', desc: '실내 양조 역사 전시 및 3종 시음 체험' },
      { name: '시로이 코이비토 파크 (초콜릿 팩토리 실내)', area: '니시구', desc: '과자 제조 공정 관람·실내 디저트 카페' },
      { name: '삿포로 지하보도(치카호) & 다누키코지 아케이드', area: '오도리', desc: '눈·비 완벽 차단 지하 연결 쇼핑·미식 산책' },
      { name: 'AOAO SAPPORO (도심 실내 수족관)', area: '다누키코지', desc: '펭귄과 베이커리를 즐기는 모던 실내 아쿠아리움' },
    ],
    OKA: [
      { name: '오키나와 츄라우미 수족관 (실내 메인 탱크)', area: '모토부', desc: '고래상어 대형 수조 · 비 올 때 최고 만족도' },
      { name: '이온몰 오키나와 라이카무 (초대형 실내몰)', area: '기타나카구스쿠', desc: '수족관·쇼핑·푸드코트가 한 곳에 모인 대형 몰' },
      { name: 'DMM 카리유시 수족관 & 이아스 토요사키', area: '토미구스쿠', desc: '공항 근처 최신 미디어 실내 수족관·쇼핑몰' },
      { name: '나하 마키시 공설시장 & 헤이와도리 아케이드', area: '나하', desc: '지붕 있는 재래시장에서 해산물·기념품 투어' },
    ],
    TPE: [
      { name: '국립고궁박물원 (세계 4대 박물관 실내)', area: '스린', desc: '우천 시 3시간 순삭되는 국보급 실내 관람' },
      { name: '타이베이 101 쇼핑몰 & 신이 브리즈 아케이드', area: '신이구', desc: '지하·육교로 연결된 쾌적한 실내 쇼핑·딤섬 코스' },
      { name: '베이터우 온천 료칸 프라이빗 탕 (실내)', area: '베이터우', desc: '비 오는 날 더 운치 있는 유황 온천 힐링' },
      { name: '화산 1914 문화창의산업원구 실내 전시·카페', area: '중정구', desc: '감성 실내 팝업·전시·기념품 샵 투어' },
    ],
    DAD: [
      { name: '다낭 프리미엄 아로마 스파 & 마사지 (90분)', area: '미케/시내', desc: '스콜·비 올 때 가장 만족도 높은 실내 힐링' },
      { name: '롯데마트 다낭 & 빈컴 플라자 실내 쇼핑', area: '시내', desc: '기념품·커피·실내 미식 원스톱 해결' },
      { name: '참 조각 박물관 & 실내 코코넛 커피 카페', area: '한강변', desc: '참파 왕국 유물 실내 관람 후 감성 카페 휴식' },
      { name: '다낭 한시장 실내 투어 & 아오자이 맞춤', area: '시내', desc: '실내 재래시장 쇼핑·현지 먹거리 체험' },
    ],
    BKK: [
      { name: '아이콘시암 (ICONSIAM) 실내 수상시장·몰', area: '리버사이드', desc: '에어컨 쾌적한 실내 쑥시암 수상시장과 명품몰' },
      { name: '시암 파라곤 · 시암 오션월드 (실내 수족관)', area: '시암', desc: 'BTS 직결 초대형 실내 수족관·푸드코트' },
      { name: '아속·통로 프리미엄 타이 스파 (2시간)', area: '스쿰빗', desc: '스콜 피하며 피로 푸는 실내 아로마 마사지' },
      { name: '방콕 예술문화센터(BACC) & MBK 센터', area: '시암', desc: '무료 실내 현대미술 전시 + 쇼핑 연결 동선' },
    ],
    CEB: [
      { name: 'SM 시사이드 시티 세부 (초대형 실내몰)', area: '세부시티', desc: '호핑 취소·우천 시 쇼핑·아이스링크·맛집 완주' },
      { name: '세부 오션파크 (실내 대형 수족관)', area: '세부시티', desc: '해저터널·조류쇼 등 전천후 실내 아쿠아리움' },
      { name: '아얄라 센터 세부 & 프리미엄 90분 스파', area: '세부시티', desc: '실내 쇼핑·망고 디저트·아로마 마사지 코스' },
    ],
    HKG: [
      { name: 'M+ 미술관 & 홍콩 고궁박물관 (서구룡 실내)', area: '서구룡', desc: '아시아 최고 수준 현대미술·유물 실내 관람' },
      { name: 'K11 뮤제아 (K11 MUSEA) 아트 쇼핑몰', area: '침사추이', desc: '실내 예술작품·미식·하버뷰 카페 복합공간' },
      { name: '하버시티 실내 쇼핑 & 애프터눈 티', area: '침사추이', desc: '홍콩 최대 실내 몰에서 우천 무관 쇼핑·미식' },
    ],
    SIN: [
      { name: '가든스 바이 더 베이 클라우드 포레스트·플라워 돔', area: '마리나베이', desc: '거대 유리온실 실내 폭포·식물원 (우천 최적)' },
      { name: '아트사이언스 뮤지엄 (팀랩 실내 전시)', area: '마리나베이', desc: '마리나베이 샌즈 직결 인터랙티브 실내 미술관' },
      { name: '주얼 창이 실내 폭포 & 쇼핑 다이닝', area: '창이', desc: '세계 최대 실내 폭포 레인 보텍스 관람' },
      { name: 'S.E.A. 아쿠아리움 (센토사 실내 수족관)', area: '센토사', desc: '비 오는 날도 완벽한 초대형 실내 수족관' },
    ],
    SHA: [
      { name: '상하이 박물관 동관 / 상하이 자연사 박물관', area: '시내', desc: '압도적 규모의 실내 국보·자연사 전시관' },
      { name: 'IFC 몰 & 상하이 타워 실내 전망대', area: '푸둥', desc: '지하철 직결 초고층 실내 전망·미식 쇼핑' },
      { name: '신천지 실내 브런치·카페 & K11 아트몰', area: '푸시', desc: '비 오는 날 분위기 좋은 실내 갤러리·카페 투어' },
    ],
    TAO: [
      { name: '칭다오 맥주박물관 (실내 시음 투어)', area: '시북구', desc: '비 와도 100% 즐기는 원액 맥주 시음 코스' },
      { name: '믹스씨 (The MixC) 초대형 실내 쇼핑몰', area: '5·4광장', desc: '지하철 직결 실내 쇼핑·딤섬·훠궈 미식' },
      { name: '칭다오 극지해양세계 (실내 아쿠아리움)', area: '라오산', desc: '벨루가·돌고래 실내 공연 및 대형 수족관' },
    ],
    제주: [
      { name: '아르떼뮤지엄 제주 (실내 미디어아트)', area: '애월', desc: '비 오는 제주 만족도 1위 실내 몰입 전시관' },
      { name: '아쿠아플라넷 제주 (대형 실내 수족관)', area: '성산', desc: '동부 우천 시 최고 실내 아쿠아리움·공연' },
      { name: '오설록 티 뮤지엄 & 이니스프리 하우스', area: '안덕', desc: '실내 녹차 전시·디저트·기념품 힐링 코스' },
      { name: '본태박물관 / 제주항공우주박물관 (실내)', area: '서귀포', desc: '안도 다다오 건축 실내 미술관·전시 관람' },
    ],
    부산: [
      { name: '신세계 센텀시티 & 스파랜드 (실내 온천)', area: '해운대', desc: '세계 최대 백화점 실내 쇼핑 + 천연온천 스파' },
      { name: '씨라이프 부산 아쿠아리움 (해운대 실내)', area: '해운대', desc: '해운대 앞바다 지하 대형 실내 수족관' },
      { name: '아르떼뮤지엄 부산 (영도 실내 미디어아트)', area: '영도', desc: '비 오는 날 영도 감성 실내 전시 관람' },
    ],
    강릉: [
      { name: '아르떼뮤지엄 강릉 (실내 미디어아트)', area: '경포', desc: '강릉 우천 1순위 대형 실내 미디어아트 전시' },
      { name: '하슬라아트월드 실내 미술관·피노키오관', area: '정동진', desc: '바다 전망 실내 현대미술관 & 카페' },
      { name: '강릉 커피박물관 · 테라로사 커피공장 실내', area: '구정', desc: '비 오는 날 향긋한 스페셜티 로스터리 투어' },
    ],
    속초: [
      { name: '속초관광수산시장 실내 아케이드 먹거리', area: '중앙동', desc: '지붕 완비 실내 시장에서 닭강정·오징어순대 투어' },
      { name: '척산온천 휴양촌 / 설악 워터피아 실내 스파', area: '노학동', desc: '비 오는 날 피로 푸는 천연 온천수 힐링' },
      { name: '속초시립박물관 & 실내 오션뷰 카페', area: '노학동', desc: '실내 향토 전시 관람 후 바다 뷰 베이커리 휴식' },
    ],
    서울: [
      { name: '국립중앙박물관 (용산 실내 무료 관람)', area: '용산', desc: '사유의 방 등 비 오는 날 최고 품격 실내 코스' },
      { name: '더현대 서울 / 코엑스 별마당도서관·아쿠아리움', area: '여의도/강남', desc: '지하철 직결 대형 실내 정원·전시·미식' },
      { name: '리움미술관 / DDP 디자인전시 (실내)', area: '한남/동대문', desc: '건축미와 전시를 실내에서 쾌적하게 감상' },
    ],
    경주: [
      { name: '국립경주박물관 (신라 금관 실내 관람)', area: '인왕동', desc: '우천 시 신라 천년 유물을 쾌적하게 관람' },
      { name: '경주 솔거미술관 / 우양미술관 (보문 실내)', area: '보문', desc: '비 내리는 경주 풍경이 액자처럼 보이는 실내 미술관' },
      { name: '경주월드 캘리포니아 실내 카페·황리단 실내 공방', area: '황남동', desc: '실내 한옥 카페·기념품 소품샵 투어' },
    ],
    여수: [
      { name: '아쿠아플라넷 여수 (벨루가 실내 수족관)', area: '수정동', desc: '여수 우천 1순위 대형 실내 아쿠아리움' },
      { name: '아르떼뮤지엄 여수 (엑스포 실내 미디어아트)', area: '덕충동', desc: '엑스포장 내 100% 실내 몰입형 전시관' },
      { name: '여수 테디베어뮤지엄 & 실내 오션뷰 카페', area: '수정동', desc: '비 오는 바다 바라보며 실내 전시·티타임' },
    ],
    통영: [
      { name: '통영 수산과학관 & 통영시립박물관 (실내)', area: '산양/중앙', desc: '통영 바다 생태·역사 실내 관람 코스' },
      { name: '전혁림미술관 & 중앙활어시장 아케이드', area: '봉평/중앙', desc: '색채의 마술사 실내 미술관 + 지붕 있는 시장 미식' },
      { name: '통영 동피랑·미수동 실내 오션뷰 베이커리', area: '도심', desc: '비 오는 한려수도 조망 실내 카페 휴식' },
    ],
    전주: [
      { name: '국립전주박물관 & 어진박물관 (실내)', area: '효자/완산', desc: '조선 왕실 어진·전북 역사 실내 전시' },
      { name: '전주 남부시장 청년몰 실내 아케이드', area: '전동', desc: '지붕 있는 실내 골목에서 먹거리·소품 구경' },
      { name: '팔복예술공장 실내 전시·카페', area: '덕진구', desc: '폐공장 재생 감성 실내 갤러리·카페 투어' },
    ],
    춘천: [
      { name: '국립춘천박물관 (실내 전시·실감영상관)', area: '석사동', desc: '강원 유물과 대형 실감미디어 실내 관람' },
      { name: '춘천 애니메이션박물관 & 토이로봇관', area: '서면', desc: '의암호 뷰 실내 체험형 박물관' },
      { name: 'KT&G 상상마당 춘천 실내 갤러리·카페', area: '삼천동', desc: '비 내리는 의암호 조망 실내 전시·커피' },
    ],
    대구: [
      { name: '대구간송미술관 / 대구미술관 (실내)', area: '수성구', desc: '국보급 문화재·현대미술 쾌적한 실내 관람' },
      { name: '더현대 대구 & 동성로 스파크랜드 실내', area: '중구', desc: '지하철 직결 실내 전시·쇼핑·미식 완주' },
      { name: '서문시장 아케이드 & 대구근대역사관', area: '중구', desc: '비 피하며 즐기는 실내 시장 먹거리·역사관' },
    ],
    인천: [
      { name: '인스파이어 리조트 오로라·스플래시베이 (실내)', area: '영종도', desc: '초대형 실내 LED 쇼·워터파크·다이닝 원스톱' },
      { name: '송도 트리플스트리트·현대프리미엄아울렛 (실내)', area: '송도', desc: '우천 무관 지하·실내 쇼핑·맛집 동선' },
      { name: '국립세계문자박물관 (송도 실내)', area: '송도', desc: '무료 실내 전시와 센트럴파크 우중 전망' },
    ],
  };

  function isOutdoorSpot(it) {
    if (!it || it.cat !== 'act') return false;
    const txt = `${it.name || ''} ${it.note || ''}`;
    if (/야시장/i.test(txt)) return true;
    if (INDOOR_SPOT_RE.test(txt)) return false;
    if (OUTDOOR_SPOT_RE.test(txt)) return true;
    return false;
  }

  function getActiveDayRainInfo(meta, dayDs) {
    if (!meta || !meta.tp || !meta.id || !dayDs) return { hasWx: false, isRainy: false, pop: 0, code: 0 };
    const entry = dailyWxCache.get(`${meta.tp}:${meta.id}`);
    const rec = entry && entry.days ? entry.days[dayDs] : null;
    if (!rec) return { hasWx: false, isRainy: false, pop: 0, code: 0 };
    const pop = Number(rec.pop) || 0;
    const code = Number(rec.c) || 0;
    const isRainy = pop >= 50 || code >= 51;
    const info = WMO_INFO(code);
    return { hasWx: true, isRainy, pop, code, label: info.l, emoji: info.e };
  }

  function renderRainBSlotHtml(meta, dayNum, dayDs, dayItems) {
    if (!meta || !meta.id || !dayItems.length) return '';
    const hasBackup = Boolean(S.plan && S.plan.rainBackup && S.plan.rainBackup[dayNum]);
    if (hasBackup) {
      const swapCnt = dayItems.filter((x) => x._rainSwap).length;
      return `
        <div class="rain-b-banner is-active" id="planRainBSlot" data-rain-day="${dayNum}" data-rain-ds="${esc(dayDs)}">
          <div style="min-width:0;">
            <strong>☔ Day ${dayNum} 실내 플랜 B 적용 중</strong>
            <div style="font-size:10.5px;opacity:.9;margin-top:1px;">야외 코스 ${swapCnt}곳을 비 안 맞는 실내 명소로 대체했습니다.</div>
          </div>
          <button type="button" class="btn sm" data-rain-b="${dayNum}" style="flex:none;background:#fff;color:#0f172a;border:0;">☀️ 원래 일정 복원</button>
        </div>
      `;
    }
    const outdoorCnt = dayItems.filter(isOutdoorSpot).length;
    const wx = getActiveDayRainInfo(meta, dayDs);
    if (wx.isRainy && outdoorCnt > 0) {
      return `
        <div class="rain-b-banner is-alert" id="planRainBSlot" data-rain-day="${dayNum}" data-rain-ds="${esc(dayDs)}" data-outdoor-cnt="${outdoorCnt}">
          <div style="min-width:0;">
            <strong>${wx.emoji} Day ${dayNum} 비 예보${wx.pop ? ` (강수 ${wx.pop}%)` : ''} · 야외 코스 ${outdoorCnt}곳 감지</strong>
            <div style="font-size:10.5px;opacity:.92;margin-top:1px;">항공·숙소·식당은 유지하고 야외 일정만 실내 명소로 1초 전환합니다.</div>
          </div>
          <button type="button" class="btn sm primary" data-rain-b="${dayNum}" style="flex:none;">☂️ 실내 플랜 B</button>
        </div>
      `;
    }
    return `<div id="planRainBSlot" data-rain-day="${dayNum}" data-rain-ds="${esc(dayDs)}" data-outdoor-cnt="${outdoorCnt}"></div>`;
  }

  function refreshRainBSlotFromWx() {
    const slot = $('#planRainBSlot');
    if (!slot || slot.classList.contains('is-active')) return;
    const dayNum = Number(slot.dataset.rainDay) || S.activePlanDay;
    const dayDs = slot.dataset.rainDs || '';
    const outdoorCnt = Number(slot.dataset.outdoorCnt) || 0;
    const meta = S.plan && S.plan.meta;
    if (!meta || !dayDs || outdoorCnt <= 0) return;
    const wx = getActiveDayRainInfo(meta, dayDs);
    if (wx.isRainy) {
      slot.className = 'rain-b-banner is-alert';
      slot.innerHTML = `
        <div style="min-width:0;">
          <strong>${wx.emoji} Day ${dayNum} 비 예보${wx.pop ? ` (강수 ${wx.pop}%)` : ''} · 야외 코스 ${outdoorCnt}곳 감지</strong>
          <div style="font-size:10.5px;opacity:.92;margin-top:1px;">항공·숙소·식당은 유지하고 야외 일정만 실내 명소로 1초 전환합니다.</div>
        </div>
        <button type="button" class="btn sm primary" data-rain-b="${dayNum}" style="flex:none;">☂️ 실내 플랜 B</button>
      `;
      const btn = slot.querySelector('[data-rain-b]');
      if (btn) btn.onclick = () => toggleRainPlanB(dayNum);
    }
  }

  function toggleRainPlanB(dayNum) {
    if (!S.plan || !Array.isArray(S.plan.items)) return;
    if (!S.plan.rainBackup) S.plan.rainBackup = {};
    // Restore if active
    if (S.plan.rainBackup[dayNum]) {
      const orig = S.plan.rainBackup[dayNum];
      S.plan.items = S.plan.items.filter((x) => x.day !== dayNum).concat(orig);
      delete S.plan.rainBackup[dayNum];
      syncActivePlanToSaved();
      persist();
      renderMain();
      showToast(`☀️ Day ${dayNum} 원래 일정으로 복원했습니다`);
      return;
    }
    const meta = S.plan.meta || {};
    const dayItems = S.plan.items.filter((x) => x.day === dayNum);
    const outdoorItems = dayItems.filter(isOutdoorSpot);
    if (!outdoorItems.length) {
      showToast(`Day ${dayNum}에 교체할 야외 관광 코스가 없어요 (이미 실내·이동 위주)`);
      return;
    }
    const pool = (INDOOR_PLANB_POOL[meta.id] || [
      { name: `${meta.id || '현지'} 대표 실내 미술관·박물관`, area: '도심', desc: '비 오는 날 쾌적하게 둘러보는 실내 문화 코스' },
      { name: `${meta.id || '현지'} 대형 실내 복합몰·아케이드`, area: '중심가', desc: '우천 무관 쇼핑·카페·기념품 실내 코스' },
      { name: `${meta.id || '현지'} 실내 스파·온천 힐링`, area: '시내', desc: '비 내리는 날 피로를 푸는 실내 휴식 코스' },
    ]).slice();
    const usedNames = new Set(S.plan.items.map((x) => String(x.name || '').toLowerCase()));
    const avail = pool.filter((p) => !usedNames.has(p.name.toLowerCase()));
    const pickPool = avail.length ? avail : pool;

    S.plan.rainBackup[dayNum] = JSON.parse(JSON.stringify(dayItems));
    let pi = 0;
    let swapped = 0;
    S.plan.items = S.plan.items.map((it) => {
      if (it.day !== dayNum || !isOutdoorSpot(it)) return it;
      const rep = pickPool[pi % pickPool.length];
      pi++;
      swapped++;
      const isDom = meta.tp === 'dom';
      const cityHint = isDom ? (meta.id || '') : (CLIMATE[meta.id]?.name || '');
      return {
        ...it,
        name: rep.name,
        note: `☔ 우천 실내 대체 (${rep.area}) · ${rep.desc}`,
        mapUrl: isDom ? linkNaverMap(`${rep.name} ${cityHint}`) : linkGoogleMap(`${rep.name} ${cityHint}`),
        _rainSwap: true,
        _origName: it.name,
      };
    });
    syncActivePlanToSaved();
    persist();
    renderMain();
    showToast(`☔ Day ${dayNum} 야외 ${swapped}곳을 실내 플랜 B로 교체했습니다! (언제든 원복 가능)`);
  }

  // --- (D) Route Health Check & 1-Click Optimizer (Offline Coordinates) ---
  const SPOT_COORDS_DB = {
    TYO: [
      ['센소지|아사쿠사', 35.7148, 139.7967], ['시부야', 35.6595, 139.7004], ['메이지|오모테산도|하라주쿠', 35.6764, 139.6993],
      ['신주쿠|골든가이|오모이데', 35.6938, 139.7034], ['팀랩|도요스', 35.6491, 139.7898], ['긴자|도쿄역|마루노우치|이치방', 35.6762, 139.7653],
      ['롯폰기|국립신|모리미술', 35.6605, 139.7292], ['스미다|소라마치|스카이트리', 35.7101, 139.8107], ['우에노', 35.7141, 139.7774], ['오다이바', 35.6267, 139.7753],
    ],
    OSA: [
      ['도톤보리|신사이바시|난바', 34.6687, 135.5013], ['유니버설|USJ', 34.6654, 135.4323], ['오사카성', 34.6873, 135.5262],
      ['우메다|스카이빌딩', 34.7052, 135.4896], ['구로몬|덴덴타운', 34.6653, 135.5065], ['교토|나라', 35.0116, 135.7681],
      ['가이유칸|오사카코', 34.6545, 135.4290], ['소라니와|벤텐초', 34.6694, 135.4611], ['주택박물관|텐진바시', 34.7099, 135.5117],
    ],
    FUK: [
      ['나카스|캐널시티', 33.5902, 130.4090], ['오호리|후쿠오카성', 33.5861, 130.3764], ['텐진|다이묘', 33.5904, 130.3986],
      ['모모치|후쿠오카 타워', 33.5933, 130.3515], ['다자이후', 33.5215, 130.5349], ['유후인|벳푸', 33.2660, 131.3550],
      ['하카타|아뮤', 33.5897, 130.4207], ['마린월드', 33.6634, 130.3586],
    ],
    SPK: [
      ['오도리|TV타워|치카호', 43.0605, 141.3544], ['오타루|오르골', 43.1907, 140.9947], ['맥주박물관|아리오', 43.0712, 141.3693],
      ['비에이|후라노', 43.5869, 142.4673], ['모이와야마', 43.0226, 141.3222], ['스스키노|다누키코지|AOAO', 43.0555, 141.3534],
      ['시로이 코이비토', 43.0886, 141.2706], ['삿포로역', 43.0687, 141.3508],
    ],
    OKA: [
      ['츄라우미|모토부', 26.6943, 127.8780], ['아메리칸|차탄', 26.3165, 127.7579], ['만좌모|잔파곶', 26.5049, 127.8502],
      ['국제거리|마키시|나하', 26.2144, 127.6852], ['슈리성|긴조초', 26.2170, 127.7195], ['라이카무', 26.3143, 127.7959],
      ['카리유시|토요사키|세나가', 26.1566, 127.6505],
    ],
    TPE: [
      ['예류|스펀|지우펀|진과스', 25.1099, 121.8452], ['타이베이 101|신이', 25.0339, 121.5645], ['중정기념당|융캉제', 25.0347, 121.5219],
      ['스린|고궁박물', 25.0951, 121.5315], ['라오허제', 25.0509, 121.5775], ['용산사|시먼딩', 25.0419, 121.5050],
      ['베이터우', 25.1369, 121.5067], ['화산 1914', 25.0441, 121.5294],
    ],
    DAD: [
      ['호이안|올드타운', 15.8801, 108.3380], ['바나힐|골든브릿지', 15.9955, 107.9963], ['미케|용다리|스파', 16.0598, 108.2465],
      ['대성당|핑크성당|한시장|참 조각', 16.0678, 108.2242], ['오행산|마블', 16.0033, 108.2633], ['롯데마트', 16.0343, 108.2294],
    ],
    BKK: [
      ['왕궁|왓포|왓아룬', 13.7500, 100.4913], ['아이콘시암|짜오프라야', 13.7267, 100.5100], ['루프탑|사톤|실롬', 13.7234, 100.5292],
      ['짜뚜짝', 13.7999, 100.5506], ['조드페어', 13.7568, 100.5661], ['아속|통로|스쿰빗', 13.7367, 100.5608], ['시암|파라곤|BACC|MBK', 13.7466, 100.5347],
    ],
    CEB: [
      ['막탄|호핑', 10.2896, 124.0020], ['오슬롭|투말록', 9.4633, 123.3792], ['보홀', 9.8300, 124.1600],
      ['마젤란|산페드로', 10.2934, 123.9020], ['탑스힐|TOPS', 10.3705, 123.8709], ['아얄라|IT파크', 10.3181, 123.9052], ['시사이드|오션파크', 10.2816, 123.8806],
    ],
    HKG: [
      ['빅토리아 피크|피크 트램', 22.2759, 114.1455], ['침사추이|스타의 거리|K11|하버시티', 22.2943, 114.1722],
      ['센트럴|소호|미드레벨|스타페리', 22.2819, 114.1558], ['몽콕', 22.3193, 114.1694], ['디즈니랜드', 22.3130, 114.0413], ['서구룡|M+|고궁', 22.3010, 114.1594],
    ],
    SIN: [
      ['가든스|슈퍼트리|클라우드|플라워', 1.2816, 103.8636], ['마리나|머라이언|아트사이언스', 1.2839, 103.8588],
      ['센토사|유니버설|아쿠아리움', 1.2540, 103.8238], ['클락키', 1.2906, 103.8465], ['차이나타운|하지레인|리틀인디아', 1.2837, 103.8442], ['주얼|창이', 1.3602, 103.9898],
    ],
    SHA: [
      ['와이탄|난징동루', 31.2397, 121.4904], ['예원', 31.2272, 121.4921], ['디즈니랜드', 31.1440, 121.6570],
      ['동방명주|상하이 타워|IFC|푸둥', 31.2397, 121.4998], ['신천지|티엔즈팡|우캉루|K11', 31.2193, 121.4747], ['주가각', 31.1112, 121.0537], ['박물관', 31.2285, 121.4754],
    ],
    TAO: [
      ['맥주박물관', 36.0825, 120.3446], ['5\\.4|5·4|올림픽|믹스씨', 36.0631, 120.3826], ['잔교|미카엘', 36.0604, 120.3190],
      ['팔대관|제2해수욕', 36.0510, 120.3490], ['소어산', 36.0634, 120.3304], ['타이둥|잉커우', 36.0846, 120.3547], ['극지해양', 36.0616, 120.4534],
    ],
    제주: [
      ['성산|일출봉|우도|아쿠아플라넷|섭지', 33.4581, 126.9426], ['협재|한림|애월|아르떼', 33.3940, 126.2397],
      ['중문|오설록|안덕|산방산|본태|카멜리아', 33.2496, 126.4121], ['서귀포|천지연|올레시장|쇠소깍', 33.2489, 126.5612],
      ['제주시|동문시장|함덕|용두암|공항', 33.5104, 126.5260], ['한라산', 33.3617, 126.5292],
    ],
    부산: [
      ['해운대|블루라인|센텀|스파랜드|아쿠아리움|달맞이|기장', 35.1587, 129.1604], ['광안리', 35.1532, 129.1189],
      ['감천|자갈치|남포|송도', 35.0975, 129.0106], ['흰여울|영도|아르떼', 35.0785, 129.0445], ['서면|부산역', 35.1578, 129.0596],
    ],
    강릉: [
      ['안목|강문', 37.7729, 128.9472], ['경포|아르떼|초당|오죽', 37.7956, 128.8965], ['정동진|하슬라', 37.6911, 129.0339], ['테라로사|커피박물', 37.6952, 128.8919],
    ],
    속초: [
      ['중앙시장|수산시장|동명항', 38.2044, 128.5900], ['속초아이|속초해수욕장|외옹치', 38.1904, 128.6033], ['설악산|케이블카|척산|워터피아', 38.1731, 128.4903],
    ],
    경주: [
      ['황리단|대릉원|첨성대|교촌|월정교', 35.8347, 129.2190], ['동궁|월지|박물관', 35.8347, 129.2266], ['불국사', 35.7898, 129.3320], ['보문|솔거|우양', 35.8442, 129.2856],
    ],
    전주: [
      ['한옥마을|경기전|전동성당|오목대|어진', 35.8147, 127.1526], ['남부시장|청년몰', 35.8126, 127.1476], ['전주박물관', 35.8012, 127.0897], ['팔복', 35.8444, 127.1072],
    ],
    여수: [
      ['케이블카|돌산', 34.7313, 127.7460], ['오동도|아쿠아플라넷|아르떼|엑스포|테디', 34.7453, 127.7523], ['이순신|낭만포차', 34.7398, 127.7366],
    ],
    통영: [
      ['루지|케이블카|미륵산', 34.8266, 128.4193], ['디피랑|동피랑|강구안|중앙활어', 34.8448, 128.4258], ['수산과학관', 34.7972, 128.4043],
    ],
    춘천: [
      ['삼악산|의암호|상상마당', 37.8615, 127.6946], ['김유정|레일바이크', 37.8180, 127.7145], ['구봉산', 37.9036, 127.7830],
      ['소양강|스카이워크', 37.8935, 127.7286], ['레고랜드', 37.8842, 127.6989], ['남이섬', 37.7912, 127.5255], ['애니메이션', 37.8919, 127.6929], ['춘천박물관', 37.8644, 127.7532],
    ],
    서울: [
      ['경복궁|북촌|서촌|익선|인사|을지로|종로|명동', 37.5759, 126.9769], ['성수', 37.5446, 127.0560], ['N서울|남산|용산|중앙박물|리움', 37.5512, 126.9882],
      ['강남|코엑스|잠실|롯데', 37.5116, 127.0595], ['더현대|여의도', 37.5259, 126.9284], ['홍대|연남', 37.5572, 126.9245],
    ],
    대구: [
      ['김광석|동성로|더현대|서문|근대역사', 35.8682, 128.5944], ['앞산', 35.8260, 128.5877], ['수성못|간송|대구미술', 35.8280, 128.6177],
    ],
    인천: [
      ['송도|센트럴파크|트리플|문자박물', 37.3925, 126.6396], ['차이나타운|개항장|동화|월미도', 37.4754, 126.6177], ['영종|을왕리|인스파이어', 37.4488, 126.3730],
    ],
  };

  function haversineKm(a, b) {
    if (!a || !b) return 0;
    const R = 6371;
    const dLat = (b.lat - a.lat) * Math.PI / 180;
    const dLng = (b.lng - a.lng) * Math.PI / 180;
    const lat1 = a.lat * Math.PI / 180;
    const lat2 = b.lat * Math.PI / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))) * 1.28; // road winding factor
  }

  function lookupSpotCoordOffline(tp, id, rawName) {
    if (!id || !rawName) return null;
    const list = SPOT_COORDS_DB[id];
    if (!list) return null;
    const s = String(rawName);
    for (const [pat, lat, lng] of list) {
      if (new RegExp(pat, 'i').test(s)) return { lat, lng };
    }
    return null;
  }

  function computeBestMovableOrder(dayItems, coords) {
    // Anchor fixed start/end items (flight, check-out, check-in); reorder mid-day items with valid coords
    const isFixed = (it, i) => {
      const nm = String(it.name || '');
      if (it.cat === 'flight' || nm.includes('체크인') || nm.includes('체크아웃') || nm.includes('귀국') || nm.includes('공항')) return true;
      if (i === 0 && it.cat === 'stay') return true;
      return false;
    };
    const movableIdx = [];
    dayItems.forEach((it, i) => {
      if (!isFixed(it, i) && coords[i]) movableIdx.push(i);
    });
    if (movableIdx.length < 3) return null;
    // Start anchor = last fixed before first movable; End anchor = first fixed after last movable
    const firstM = movableIdx[0];
    const lastM = movableIdx[movableIdx.length - 1];
    const startPt = firstM > 0 ? coords[firstM - 1] : null;
    const endPt = lastM < dayItems.length - 1 ? coords[lastM + 1] : null;

    const pathLen = (order) => {
      let d = 0;
      let prev = startPt;
      for (const idx of order) {
        const pt = coords[idx];
        if (prev && pt) d += haversineKm(prev, pt);
        prev = pt;
      }
      if (prev && endPt) d += haversineKm(prev, endPt);
      return d;
    };

    const origDist = pathLen(movableIdx);
    let bestOrder = movableIdx.slice();
    let bestDist = origDist;

    if (movableIdx.length <= 7) {
      // Exact permutation search (<= 5040)
      const permute = (arr, l) => {
        if (l === arr.length - 1) {
          const d = pathLen(arr);
          if (d + 0.05 < bestDist) { bestDist = d; bestOrder = arr.slice(); }
          return;
        }
        for (let i = l; i < arr.length; i++) {
          [arr[l], arr[i]] = [arr[i], arr[l]];
          permute(arr, l + 1);
          [arr[l], arr[i]] = [arr[i], arr[l]];
        }
      };
      permute(movableIdx.slice(), 0);
    } else {
      // Nearest-neighbor + 2-opt
      const rem = movableIdx.slice();
      const ord = [];
      let cur = startPt || coords[rem[0]];
      while (rem.length) {
        let bi = 0;
        let bd = Infinity;
        rem.forEach((idx, ri) => {
          const d = cur ? haversineKm(cur, coords[idx]) : 0;
          if (d < bd) { bd = d; bi = ri; }
        });
        const picked = rem.splice(bi, 1)[0];
        ord.push(picked);
        cur = coords[picked];
      }
      bestOrder = ord;
      bestDist = pathLen(ord);
    }

    const savedKm = Math.max(0, origDist - bestDist);
    return { movableIdx, bestOrder, origDist, bestDist, savedKm };
  }

  function analyzePlanDayHealth(dayItems, meta) {
    if (!dayItems || !dayItems.length) return null;
    const cache = readPlanGeoCache();
    const coords = dayItems.map((it) => {
      const r = lookupPlanItemLocalCoord(it, meta, cache);
      if (r && r.lat != null) return { lat: r.lat, lng: r.lng };
      return null;
    });
    const validPts = [];
    let totalKm = 0;
    let hops = 0;
    for (let i = 0; i < coords.length; i++) {
      if (!coords[i]) continue;
      if (validPts.length) {
        const d = haversineKm(validPts[validPts.length - 1], coords[i]);
        if (d > 0.08) { totalKm += d; hops++; }
      }
      validPts.push(coords[i]);
    }
    const isDrive = Boolean(meta && meta.tp === 'dom' && (meta.id === '제주' || meta.id === '강릉' || meta.id === '춘천' || meta.id === '통영' || meta.id === '경주'));
    const speedKmh = isDrive ? 38 : 22;
    const transitMin = validPts.length >= 2 ? Math.round((totalKm / speedKmh) * 60 + hops * 10) : Math.max(0, (dayItems.length - 1) * 18);
    const activeStops = dayItems.filter((x) => x.cat === 'act' || x.cat === 'food').length;
    const opt = computeBestMovableOrder(dayItems, coords);
    const savedKm = opt ? opt.savedKm : 0;
    const savedMin = savedKm > 0 ? Math.max(5, Math.round((savedKm / speedKmh) * 60)) : 0;
    const canOptimize = Boolean(opt && (savedKm >= 1.2 || (opt.origDist > 2 && savedKm / opt.origDist >= 0.12)));

    let score = 96;
    score -= Math.max(0, activeStops - 4) * 7;
    score -= Math.max(0, Math.round((transitMin - 75) / 5));
    if (totalKm > 45 && !isDrive) score -= 12;
    if (canOptimize) score -= 8;
    score = Math.max(35, Math.min(99, score));
    const grade = score >= 80 ? { cls: 'good', ico: '🟢', lbl: '쾌적' }
      : score >= 62 ? { cls: 'mid', ico: '🟡', lbl: '적당' }
      : { cls: 'hard', ico: '🔴', lbl: '강행군' };

    return {
      totalKm: Math.round(totalKm * 10) / 10,
      transitMin,
      mappedCnt: validPts.length,
      activeStops,
      score,
      grade,
      canOptimize,
      savedKm: Math.round(savedKm * 10) / 10,
      savedMin,
      opt,
    };
  }

  function renderRouteHealthHtml(dayNum, dayItems, meta) {
    if (!dayItems || dayItems.length < 2) return '';
    const h = analyzePlanDayHealth(dayItems, meta);
    if (!h) return '';
    const hasUndo = Boolean(S.plan && S.plan.routeBackup && S.plan.routeBackup[dayNum]);
    const distTxt = h.mappedCnt >= 2 ? `이동 약 <strong>${h.totalKm}km · ${h.transitMin}분</strong> <small>(추정)</small>` : `일정 ${dayItems.length}건 · 이동 약 <strong>${h.transitMin}분</strong> <small>(추정)</small>`;
    return `
      <div class="route-health-bar is-${h.grade.cls}">
        <div class="rh-main">
          <span class="rh-badge">${h.grade.ico} ${h.grade.lbl} ${h.score}점</span>
          <span class="rh-txt">${distTxt}${h.canOptimize ? ` · <b style="color:var(--brand);">순서 최적화 시 -${h.savedKm}km(약 ${h.savedMin}분)</b>` : ''}</span>
        </div>
        <div style="display:inline-flex;gap:4px;flex:none;">
          ${h.canOptimize ? `<button type="button" class="btn sm primary" data-opt-route="${dayNum}" style="font-size:10.5px;padding:4px 9px;">⚡ 1초 동선 최적화</button>` : ''}
          ${hasUndo ? `<button type="button" class="mini-btn" data-undo-route="${dayNum}" style="font-size:10px;">↩ 원복</button>` : ''}
        </div>
      </div>
    `;
  }

  function optimizePlanDayRoute(dayNum) {
    const meta = S.plan && S.plan.meta;
    const dayItems = S.plan.items
      .filter((x) => x.day === dayNum)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    const h = analyzePlanDayHealth(dayItems, meta);
    if (!h || !h.opt || !h.canOptimize) {
      showToast('이미 동선이 가장 효율적인 순서예요!');
      return;
    }
    if (!S.plan.routeBackup) S.plan.routeBackup = {};
    if (!S.plan.routeBackup[dayNum]) {
      S.plan.routeBackup[dayNum] = JSON.parse(JSON.stringify(dayItems));
    }
    const { movableIdx, bestOrder } = h.opt;
    const origTimes = movableIdx.map((i) => dayItems[i].time || '');
    const nextDayItems = dayItems.slice();
    movableIdx.forEach((slotPos, k) => {
      const srcItem = dayItems[bestOrder[k]];
      nextDayItems[slotPos] = { ...srcItem, time: origTimes[k] || srcItem.time };
    });
    S.plan.items = S.plan.items.filter((x) => x.day !== dayNum).concat(nextDayItems);
    syncActivePlanToSaved();
    persist();
    renderMain();
    showToast(`⚡ 동선 최적화 완료! 이동거리 -${h.savedKm}km (약 ${h.savedMin}분 단축, 추정)`);
  }

  function undoOptimizePlanDayRoute(dayNum) {
    if (!S.plan || !S.plan.routeBackup || !S.plan.routeBackup[dayNum]) return;
    const orig = S.plan.routeBackup[dayNum];
    S.plan.items = S.plan.items.filter((x) => x.day !== dayNum).concat(orig);
    delete S.plan.routeBackup[dayNum];
    syncActivePlanToSaved();
    persist();
    renderMain();
    showToast(`↩ Day ${dayNum} 원래 순서로 되돌렸습니다`);
  }

  // --- (E) Live 'Now' Companion Mode & Offline Taxi Local-Language Card ---
  const CITY_CURRENCY_MAP = {
    TYO: 'JPY', OSA: 'JPY', FUK: 'JPY', SPK: 'JPY', OKA: 'JPY',
    TPE: 'TWD', DAD: 'VND', BKK: 'THB', CEB: 'PHP', HKG: 'HKD',
    SIN: 'SGD', SHA: 'CNY', TAO: 'CNY',
  };
  const LOCAL_DRIVER_PHRASES = {
    JP: { lang: '일본어', takeMe: 'ここへお願いします', read: '코코에 오네가이시마스 (여기로 가주세요)', airport: '空港へお願いします (공항으로 가주세요)', stop: 'ここで降ろしてください (여기서 내려주세요)' },
    TW: { lang: '대만 번체', takeMe: '請載我去這裡，謝謝', read: '칭 짜이 워 취 쩌리 (여기로 가주세요)', airport: '請載我去機場 (공항으로 가주세요)', stop: '請在這裡停車 (여기서 내려주세요)' },
    VN: { lang: '베트남어', takeMe: 'Làm ơn chở tôi đến đây', read: '람 언 쩌 또이 덴 더이 (여기로 가주세요)', airport: 'Làm ơn chở tôi ra sân bay (공항으로 가주세요)', stop: 'Cho tôi xuống ở đây (여기서 내려주세요)' },
    TH: { lang: '태국어', takeMe: 'กรุณาไปส่งที่นี่ครับ/ค่ะ', read: '까루나 빠이 송 티니 (여기로 가주세요)', airport: 'ไปสนามบินครับ/ค่ะ (공항으로 가주세요)', stop: 'จอดตรงนี้ครับ/ค่ะ (여기서 내려주세요)' },
    PH: { lang: '영어/현지', takeMe: 'Please take me here', read: '여기로 가주세요 (미터기 켜주세요: Meter please)', airport: 'Please take me to Mactan-Cebu Airport', stop: 'Please drop me off here' },
    HK: { lang: '광둥어·영어', takeMe: '唔該去呢度 (Please take me here)', read: '음고이 허이 네이도우 (여기로 가주세요)', airport: '唔該去機場 (Hong Kong Airport)', stop: '前面有落，唔該 (여기서 내려주세요)' },
    SG: { lang: '영어', takeMe: 'Please take me to this address', read: '여기로 가주세요', airport: 'Changi Airport, please', stop: 'You can drop me here, thanks' },
    CN: { lang: '중국어 간체', takeMe: '请带我去这里，谢谢', read: '칭 따이 워 취 쩌리 (여기로 가주세요)', airport: '请带我去机场 (공항으로 가주세요)', stop: '请在这里停车 (여기서 내려주세요)' },
    KR: { lang: '한국어', takeMe: '이곳으로 가주세요', read: '기사님께 화면을 바로 보여주세요', airport: '공항/역으로 가주세요', stop: '여기서 내려주세요' },
  };
  const LOCAL_PLACE_NAMES = [
    ['센소지|아사쿠사', '浅草寺 · 仲見世通り (Senso-ji, Asakusa)'],
    ['시부야 스카이|시부야 스크램블', '渋谷スカイ · 渋谷スクランブル交差点 (Shibuya Sky)'],
    ['메이지 신궁|오모테산도', '明治神宮 · 表参道 (Meiji Jingu)'],
    ['골든가이|오모이데|신주쿠', '新宿ゴールデン街 · 新宿駅 (Shinjuku)'],
    ['팀랩 플래닛츠|도요스', 'チームラボプラネッツ TOKYO (teamLab Planets Toyosu)'],
    ['긴자|도쿄역|마루노우치|이치방가이', '東京駅 · 銀座 (Tokyo Station / Ginza)'],
    ['국립신미술관|모리미술관|롯폰기', '六本木ヒルズ · 国立新美術館 (Roppongi)'],
    ['스미다 수족관|소라마치', '東京スカイツリー · すみだ水族館 (Tokyo Skytree)'],
    ['도톤보리|신사이바시', '道頓堀 · 心斎橋 (Dotonbori / Shinsaibashi)'],
    ['유니버설 스튜디오 재팬|USJ', 'ユニバーサル・スタジオ・ジャパン (USJ)'],
    ['오사카성', '大阪城公園 (Osaka Castle)'],
    ['우메다 스카이빌딩', '梅田スカイビル (Umeda Sky Building)'],
    ['구로몬 시장', '黒門市場 (Kuromon Market)'],
    ['가이유칸', '海遊館 (Osaka Aquarium Kaiyukan)'],
    ['소라니와 온천', '空庭温泉 OSAKA BAY TOWER (Solaniwa Onsen)'],
    ['난바 워크|난바역', '難波駅 · なんばウォーク (Namba Station)'],
    ['나카스 야타이', '中洲屋台 (Nakasu Yatai, Fukuoka)'],
    ['오호리 공원', '大濠公園 (Ohori Park)'],
    ['텐진 지하상가|다이묘', '天神地下街 (Tenjin Underground Mall)'],
    ['모모치 해변|후쿠오카 타워', '福岡タワー · シーサイドももち (Fukuoka Tower)'],
    ['다자이후', '太宰府天満宮 (Dazaifu Tenmangu)'],
    ['캐널시티', 'キャナルシティ博多 (Canal City Hakata)'],
    ['오도리 공원|TV타워', '大通公園 · さっぽろテレビ塔 (Odori Park)'],
    ['오타루 운하', '小樽運河 (Otaru Canal)'],
    ['삿포로 맥주박물관', 'サッポロビール博物館 (Sapporo Beer Museum)'],
    ['모이와야마', '藻岩山ロープウェイ (Mt. Moiwa Ropeway)'],
    ['스스키노|다누키코지', 'すすきの · 狸小路商店街 (Susukino)'],
    ['시로이 코이비토', '白い恋人パーク (Shiroi Koibito Park)'],
    ['츄라우미 수족관', '沖縄美ら海水族館 (Churaumi Aquarium)'],
    ['아메리칸 빌리지', '美浜アメリカンビレッジ (American Village)'],
    ['만좌모', '万座毛 (Cape Manzamo)'],
    ['국제거리|마키시', '那覇国際通り · 牧志公設市場 (Kokusai-dori)'],
    ['슈리성', '首里城公園 (Shurijo Castle)'],
    ['예류|스펀|지우펀', '野柳 · 十分 · 九份 (Yehliu / Shifen / Jiufen)'],
    ['타이베이 101', '台北101 (Taipei 101)'],
    ['중정기념당|융캉제', '中正紀念堂 · 永康街 (CKS Memorial Hall)'],
    ['스린 야시장', '士林夜市 (Shilin Night Market)'],
    ['라오허제', '饒河街觀光夜市 (Raohe Night Market)'],
    ['용산사|시먼딩', '龍山寺 · 西門町 (Longshan Temple / Ximending)'],
    ['베이터우', '北投溫泉 (Beitou Hot Springs)'],
    ['국립고궁박물원', '國立故宮博物院 (National Palace Museum)'],
    ['호이안 올드타운', 'Phố cổ Hội An (Hoi An Ancient Town)'],
    ['바나힐|골든브릿지', 'Sun World Bà Nà Hills (Ba Na Hills)'],
    ['미케 비치', 'Bãi biển Mỹ Khê (My Khe Beach)'],
    ['다낭 대성당|핑크성당|한시장', 'Nhà thờ Chính tòa Đà Nẵng · Chợ Hàn (Han Market)'],
    ['오행산|마블마운틴', 'Ngũ Hành Sơn (Marble Mountains)'],
    ['왕궁|왓포|왓아룬', 'พระบรมมหาราชวัง · วัดโพธิ์ (Grand Palace / Wat Pho)'],
    ['아이콘시암|ICONSIAM', 'ไอคอนสยาม (ICONSIAM)'],
    ['짜뚜짝', 'ตลาดนัดจตุจักร (Chatuchak Market)'],
    ['조드페어', 'จ๊อดแฟร์ (Jodd Fairs)'],
    ['시암 파라곤', 'สยามพารากอน (Siam Paragon)'],
    ['마젤란의 십자가|산페드로', 'Magellan’s Cross / Fort San Pedro, Cebu'],
    ['탑스힐|TOPS', 'TOPS Cebu Lookout'],
    ['아얄라 센터', 'Ayala Center Cebu'],
    ['SM 시사이드', 'SM Seaside City Cebu'],
    ['빅토리아 피크|피크 트램', '太平山頂 · 山頂纜車 (Victoria Peak Tram)'],
    ['침사추이|스타의 거리', '尖沙咀星光大道 (Avenue of Stars, Tsim Sha Tsui)'],
    ['센트럴|소호|미드레벨', '中環半山扶手電梯 · 蘇豪 (Central / SoHo)'],
    ['몽콕', '旺角女人街 (Mong Kok Ladies Market)'],
    ['K11 뮤제아', 'K11 MUSEA 尖沙咀 (Tsim Sha Tsui)'],
    ['가든스 바이 더 베이', 'Gardens by the Bay, Singapore'],
    ['마리나 베이 샌즈|머라이언', 'Marina Bay Sands / Merlion Park'],
    ['센토사', 'Sentosa Island / Resorts World Sentosa'],
    ['클락키', 'Clarke Quay, Singapore'],
    ['주얼 창이', 'Jewel Changi Airport'],
    ['와이탄|난징동루', '外滩 · 南京东路 (The Bund, Shanghai)'],
    ['예원', '豫园 (Yu Garden, Shanghai)'],
    ['상하이 디즈니랜드', '上海迪士尼乐园 (Shanghai Disney Resort)'],
    ['동방명주|상하이 타워', '东方明珠 · 上海中心大厦 (Lujiazui)'],
    ['신천지|티엔즈팡', '新天地 · 田子坊 (Xintiandi)'],
    ['칭다오 맥주박물관', '青岛啤酒博物馆 (Tsingtao Beer Museum)'],
    ['5\\.4 광장|5·4 광장', '五四广场 (May Fourth Square, Qingdao)'],
    ['잔교|성미카엘', '栈桥 · 圣弥厄尔教堂 (Zhanqiao Pier)'],
    ['팔대관', '八大关风景区 (Badaguan)'],
    ['타이둥 야시장', '台东步行街夜市 (Taidong Night Market)'],
  ];

  function resolveLocalPlaceLabel(rawName, meta) {
    const clean = cleanPlanPlaceName(rawName);
    if (meta && meta.tp === 'ovs') {
      for (const [pat, loc] of LOCAL_PLACE_NAMES) {
        if (new RegExp(pat, 'i').test(rawName)) return loc;
      }
      // If hotel name already has English characters, keep it prominent
      if (/[A-Za-z]{3,}/.test(clean)) return clean;
      const cName = CLIMATE[meta.id]?.name || '';
      return cName ? `${clean} (${cName})` : clean;
    }
    return meta && meta.id ? `${meta.id} ${clean}` : clean;
  }

  function getActiveTripNowInfo() {
    const today = getTodayKstStr();
    const list = S.savedPlans.length ? S.savedPlans : (S.plan && S.plan.items && S.plan.items.length ? [S.plan] : []);
    for (const p of list) {
      const d1 = (p.meta && p.meta.date) || p.date || '';
      const days = Math.max(p.days || 1, 1);
      if (!d1) continue;
      const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d1}T00:00:00Z`)) / 86400000);
      if (diff >= 0 && diff < days) {
        const dayNum = diff + 1;
        const dayItems = (p.items || []).filter((x) => x.day === dayNum).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
        const nextItem = dayItems.find((x) => !x.done) || dayItems[0] || null;
        return {
          plan: p, dayNum, totalDays: days, dayItems, nextItem,
          doneCnt: dayItems.filter((x) => x.done).length, totalCnt: dayItems.length,
        };
      }
    }
    return null;
  }

  function renderNowHomeBannerHtml() {
    const now = getActiveTripNowInfo();
    if (!now) return '';
    const m = now.plan.meta || {};
    const destLabel = m.tp === 'ovs' && CLIMATE[m.id] ? `${CLIMATE[m.id].flag} ${CLIMATE[m.id].name}` : (m.id || now.plan.title || '여행');
    return `
      <section class="now-home-banner" aria-label="지금 여행 중 현장 모드">
        <div class="now-hb-top">
          <span class="now-live-pill"><i></i> 지금 여행 중 · Day ${now.dayNum}/${now.totalDays}</span>
          <span style="font-size:10.8px;opacity:.88;font-weight:700;">${esc(destLabel)} · 완료 ${now.doneCnt}/${now.totalCnt}</span>
        </div>
        <div class="now-hb-mid">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10.5px;opacity:.8;">다음 일정${now.nextItem && now.nextItem.time ? ` (${esc(now.nextItem.time)})` : ''}</div>
            <div style="font-size:14.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(now.nextItem ? now.nextItem.name : '오늘 일정 완료! 🎉')}</div>
          </div>
          <div style="display:flex;gap:5px;flex:none;">
            ${now.nextItem ? `<button type="button" class="btn sm" id="btnNowHomeTaxi" style="background:rgba(255,255,255,.18);color:#fff;border:1px solid rgba(255,255,255,.3);">🚕 택시</button>` : ''}
            <button type="button" class="btn sm primary" id="btnNowHomeOpen">🧭 현장 모드</button>
          </div>
        </div>
      </section>
    `;
  }

  function openTaxiCardModal(item, meta) {
    const cc = (meta && meta.tp === 'ovs' && OVS_INFO[meta.id]) ? OVS_INFO[meta.id].cc : 'KR';
    const ph = LOCAL_DRIVER_PHRASES[cc] || LOCAL_DRIVER_PHRASES.KR;
    const rawName = (item && item.name) ? item.name : (meta && meta.id ? meta.id : '목적지');
    const localNm = resolveLocalPlaceLabel(rawName, meta);
    const krNm = cleanPlanPlaceName(rawName);
    let mode = 'dest'; // dest | airport | stop

    const renderCard = () => {
      const mainPhrase = mode === 'airport' ? ph.airport : mode === 'stop' ? ph.stop : ph.takeMe;
      const bigTarget = mode === 'airport'
        ? (meta && meta.tp === 'ovs' && CLIMATE[meta.id] ? `${CLIMATE[meta.id].airport} Airport (${CLIMATE[meta.id].name} 공항)` : '공항 / 기차역')
        : mode === 'stop' ? 'THANK YOU · 감사합니다' : localNm;
      return `
        <div class="taxi-card-wrap">
          <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;margin-bottom:10px;">
            <button type="button" class="chip brand ${mode === 'dest' ? 'active' : ''}" data-taxi-mode="dest">📍 목적지 가주세요</button>
            <button type="button" class="chip brand ${mode === 'airport' ? 'active' : ''}" data-taxi-mode="airport">✈ 공항으로</button>
            <button type="button" class="chip brand ${mode === 'stop' ? 'active' : ''}" data-taxi-mode="stop">🛑 여기서 하차</button>
          </div>
          <div class="taxi-screen">
            <div class="taxi-lang-badge">${esc(ph.lang)} · 오프라인 지원</div>
            <div class="taxi-phrase">${esc(mainPhrase)}</div>
            <div class="taxi-dest">${esc(bigTarget)}</div>
            ${mode === 'dest' ? `<div class="taxi-sub-kr">한국어: ${esc(krNm)}${item && item.bookRef ? ` · 예약번호 ${esc(item.bookRef)}` : ''}</div>` : ''}
            <div class="taxi-read">${esc(ph.read)}</div>
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;">
            <button type="button" class="btn soft" id="btnCopyTaxiDest" style="flex:1;">📋 주소·이름 복사</button>
            ${item && item.mapUrl ? `<a class="btn primary" href="${esc(item.mapUrl)}" target="_blank" rel="noopener" style="flex:1;">🗺 지도 열기 ↗</a>` : ''}
          </div>
        </div>
      `;
    };

    const bind = () => {
      $('#modalBody').querySelectorAll('[data-taxi-mode]').forEach((b) => {
        b.onclick = () => {
          mode = b.dataset.taxiMode;
          $('#modalBody').innerHTML = renderCard();
          bind();
        };
      });
      const cp = $('#btnCopyTaxiDest');
      if (cp) {
        cp.onclick = () => {
          const txt = `${ph.takeMe}\n${localNm}`;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => showToast('현지어 목적지를 복사했습니다')).catch(() => showToast('복사 완료'));
          } else {
            showToast('복사를 지원하지 않는 브라우저입니다');
          }
        };
      }
    };

    openModal('🚕 택시 기사님 보여주기 카드', renderCard());
    bind();
  }

  function openNowModeModal(planOverride = null, dayOverride = 0) {
    const plan = planOverride || S.plan;
    if (!plan || !Array.isArray(plan.items) || !plan.items.length) {
      showToast('먼저 일정을 자동 생성하거나 추가해 주세요!');
      return;
    }
    const meta = plan.meta || {};
    const days = Math.max(plan.days || 1, 1);
    const today = getTodayKstStr();
    const d1 = meta.date || plan.date || '';
    const diff = d1 ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d1}T00:00:00Z`)) / 86400000) : -1;
    let curDay = dayOverride || ((diff >= 0 && diff < days) ? (diff + 1) : (S.activePlanDay || 1));
    if (curDay > days) curDay = 1;
    const defCurr = (meta.tp === 'ovs' && CITY_CURRENCY_MAP[meta.id]) ? CITY_CURRENCY_MAP[meta.id] : 'KRW';
    const ovsInfo = (meta.tp === 'ovs' && OVS_INFO[meta.id]) ? OVS_INFO[meta.id] : null;
    const isDom = meta.tp === 'dom';

    const renderNow = () => {
      const dayItems = plan.items
        .filter((x) => x.day === curDay)
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
      const doneCnt = dayItems.filter((x) => x.done).length;
      const nextIt = dayItems.find((x) => !x.done) || null;
      const localClock = ovsInfo ? formatLocalClock(ovsInfo.tz) : formatLocalClock('Asia/Seoul');
      const bd = computePlanBudget(plan);
      const splitRes = computeSplitSettlement(S.split);
      const remBudget = bd.grandTotal > 0 ? (bd.grandTotal - splitRes.totalKrw) : 0;

      return `
        <div class="now-modal">
          <div class="now-meta-strip">
            <span>🕒 현지 ${esc(localClock || '')}</span>
            ${ovsInfo ? `<span>🔌 ${esc(ovsInfo.volt.split(' ')[0])} · 🆘 ${esc(ovsInfo.emg)}</span>` : `<span>📍 ${esc(meta.id || '국내 여행')} · 🆘 112/119</span>`}
          </div>
          <div class="chip-strip" style="margin:8px 0;">
            ${Array.from({ length: days }, (_, i) => `<button type="button" class="chip brand ${curDay === i + 1 ? 'active' : ''}" data-now-day="${i + 1}" style="font-size:11px;padding:4px 9px;">Day ${i + 1}</button>`).join('')}
            <span class="badge good" style="margin-left:auto;font-size:10px;">완료 ${doneCnt}/${dayItems.length}</span>
          </div>

          ${nextIt ? `
            <div class="now-next-card">
              <div class="now-next-kicker">▶ 지금 이동 · 할 일 ${nextIt.time ? `(${esc(nextIt.time)})` : ''}</div>
              <div class="now-next-title">${esc(nextIt.name)}</div>
              ${nextIt.note ? `<div class="now-next-note">${esc(nextIt.note)}</div>` : ''}
              ${nextIt.transit ? `<div class="now-next-tr">🚇 ${esc(nextIt.transit.mode)}${nextIt.transit.platform ? ` · ${esc(nextIt.transit.platform)}` : ''}${nextIt.transit.side ? ` (${esc(nextIt.transit.side)})` : ''}</div>` : ''}
              ${nextIt.bookRef ? `<div style="margin-top:6px;"><button type="button" class="mini-btn" data-now-copy="${esc(nextIt.bookRef)}">🔖 예약번호 ${esc(nextIt.bookRef)} 복사</button></div>` : ''}
              <div class="now-next-acts">
                <button type="button" class="btn sm primary" data-now-done="${esc(nextIt.id)}">✓ 완료 체크</button>
                <button type="button" class="btn sm soft" data-now-taxi="${esc(nextIt.id)}">🚕 택시 카드</button>
                ${nextIt.mapUrl ? `<a class="btn sm" href="${esc(nextIt.mapUrl)}" target="_blank" rel="noopener">🗺 길찾기</a>` : ''}
                ${!isDom && ovsInfo && TICKET_GUIDE[ovsInfo.cc] ? `<button type="button" class="btn sm" data-now-ticket="${esc(ovsInfo.cc)}">🎫 발권</button>` : ''}
                <button type="button" class="btn sm" data-now-sos="pharm">🛡️ 비상·약국</button>
              </div>
            </div>
          ` : `
            <div class="now-next-card is-done">
              <div style="font-size:20px;">🎉</div>
              <div style="font-weight:900;font-size:14px;">Day ${curDay} 일정을 모두 완료했습니다!</div>
            </div>
          `}

          <div class="now-quick-pay">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
              <strong style="font-size:12px;">⚡ 1초 현지 환산 & 지출 기록</strong>
              ${bd.grandTotal > 0 ? `<span style="font-size:10.5px;color:${remBudget >= 0 ? '#10b981' : '#f43f5e'};font-weight:800;">예산 잔액 ${fmtWon(Math.abs(remBudget))}${remBudget < 0 ? ' 초과' : ''}</span>` : ''}
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              <select class="select" id="nowPayCurr" style="width:76px;padding:7px 6px;font-size:12px;flex:none;">
                ${['KRW', 'JPY', 'USD', 'TWD', 'VND', 'THB', 'HKD', 'SGD', 'CNY', 'PHP', 'EUR'].map((c) => `<option value="${c}" ${c === defCurr ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
              <input class="input" id="nowPayAmt" type="number" min="0" step="any" placeholder="금액 (예: 2400)" style="flex:1;min-width:0;padding:7px 9px;font-size:13px;">
              <input class="input" id="nowPayMemo" type="text" placeholder="메모(선택)" style="width:88px;padding:7px 8px;font-size:12px;flex:none;">
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
              <span id="nowPayKrwPreview" style="font-size:12px;font-weight:800;color:var(--brand);">원화 환산: 0원</span>
              <button type="button" class="btn sm primary" id="btnNowAddSpend">+ 정산 기록</button>
            </div>
          </div>

          <div class="now-list">
            ${dayItems.map((it) => `
              <div class="now-row ${it.done ? 'is-done' : ''}">
                <button type="button" class="plan-done-btn ${it.done ? 'is-done' : ''}" data-now-done="${esc(it.id)}">✓</button>
                <div style="min-width:0;flex:1;">
                  <div style="font-size:12.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${it.time ? `<span style="color:var(--brand);margin-right:4px;">${esc(it.time)}</span>` : ''}${esc(it.name)}</div>
                </div>
                <button type="button" class="mini-btn" data-now-taxi="${esc(it.id)}" title="택시 카드">🚕</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    };

    const bind = () => {
      $('#modalBody').querySelectorAll('[data-now-day]').forEach((b) => {
        b.onclick = () => { curDay = Number(b.dataset.nowDay); $('#modalBody').innerHTML = renderNow(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-now-done]').forEach((b) => {
        b.onclick = () => {
          const it = plan.items.find((x) => x.id === b.dataset.nowDone);
          if (!it) return;
          it.done = !it.done;
          if (plan === S.plan) syncActivePlanToSaved();
          persist();
          renderMain();
          $('#modalBody').innerHTML = renderNow();
          bind();
        };
      });
      $('#modalBody').querySelectorAll('[data-now-taxi]').forEach((b) => {
        b.onclick = () => {
          const it = plan.items.find((x) => x.id === b.dataset.nowTaxi);
          if (it) openTaxiCardModal(it, meta);
        };
      });
      $('#modalBody').querySelectorAll('[data-now-copy]').forEach((b) => {
        b.onclick = () => {
          const txt = b.dataset.nowCopy;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => showToast(`예약번호 복사: ${txt}`)).catch(() => {});
          }
        };
      });
      $('#modalBody').querySelectorAll('[data-now-ticket]').forEach((b) => {
        b.onclick = () => openTicketingGuideModal(b.dataset.nowTicket);
      });
      $('#modalBody').querySelectorAll('[data-now-sos]').forEach((b) => {
        b.onclick = () => openSosBlackboxModal(b.dataset.nowSos || 'pharm', ovsInfo ? ovsInfo.cc : 'JP');
      });
      const amtInp = $('#nowPayAmt');
      const curSel = $('#nowPayCurr');
      const prevEl = $('#nowPayKrwPreview');
      const updPrev = () => {
        if (!prevEl || !amtInp || !curSel) return;
        const krw = splitToKrw(Number(amtInp.value) || 0, curSel.value);
        prevEl.textContent = `원화 환산: ${krw.toLocaleString('ko-KR')}원`;
      };
      if (amtInp) amtInp.oninput = updPrev;
      if (curSel) curSel.onchange = updPrev;
      const addBtn = $('#btnNowAddSpend');
      if (addBtn) {
        addBtn.onclick = () => {
          const val = Number(amtInp?.value) || 0;
          const curr = curSel ? curSel.value : 'KRW';
          if (val <= 0) { showToast('금액을 입력해 주세요'); return; }
          const memo = ($('#nowPayMemo')?.value || '').trim() || `Day ${curDay} 현장 지출`;
          if (!S.split || !Array.isArray(S.split.items)) S.split = { members: ['나', '친구1'], defaultCurr: curr, items: [] };
          S.split.items.unshift({
            id: 'sp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            title: memo,
            payer: S.split.members[0] || '나',
            amount: val,
            curr,
            participants: S.split.members.slice(),
            at: Date.now(),
          });
          persist();
          showToast(`💸 ${fmtOrigCurr(val, curr)} (≈${splitToKrw(val, curr).toLocaleString('ko-KR')}원) 정산에 기록!`);
          $('#modalBody').innerHTML = renderNow();
          bind();
        };
      }
    };

    openModal(`🧭 현장 모드 · ${plan.title || '내 여행'}`, renderNow());
    bind();
  }

  /* =========================================================================
     13.9 v7.5 QUANT, ARBITRAGE, PARETO & SOS BLACKBOX ENGINE
          (A) Quant Buy/Hold/Lock Signal & Free-Cancel Call Option Arbitrage
          (B) 1-Stop Location Arbitrage & Hourly-Value Radar
          (C) Companion Fight-Prevention Matcher & Split-Together Pareto Plan
          (D) 3-Second Offline SOS Blackbox (Claim Evaluator, PIR, Pharmacy)
     ========================================================================= */

  // --- (A) Quant Buy/Hold/Lock Signal & Free-Cancel 'Call Option' Tracker ---
  function computeQuantBuySignal(code, ym = S.month, d1 = '') {
    const city = CLIMATE[code];
    if (!city) return null;
    const curr = CITY_CURRENCY_MAP[code] || 'USD';
    const fxSeries = EXTRAS.fx_30d && EXTRAS.fx_30d.series ? EXTRAS.fx_30d.series[curr] : null;
    const fxPos = fxSeries && fxSeries.pos != null ? Number(fxSeries.pos) : null;
    const fxInfo = fxSeries ? {
      curr, unit: fxSeries.unit || 1, cur: fxSeries.cur, min: fxSeries.min, max: fxSeries.max, avg: fxSeries.avg, pos: fxPos,
      lbl: fxPos <= 30 ? '저평가 (매수 유리)' : fxPos >= 70 ? '단기 고점 (분할/관망)' : '최근 30일 중립',
      cls: fxPos <= 30 ? 'good' : fxPos >= 70 ? 'bad' : 'mid',
    } : { curr, pos: null, lbl: '최근 30일 시계열 미지원', cls: 'mid' };

    const targetD1 = d1 || S.date || defaultDatesForMonth(ym).d1;
    const fs = getCityFareSummary(code, ym, targetD1);
    const curFare = fs.picked || 0;
    const allFares = [];
    for (const m of MONTHS) {
      for (const r of getMonthFares(code, m)) {
        if (r[1] > 0) allFares.push(r[1]);
      }
    }
    allFares.sort((a, b) => a - b);
    let farePos = null;
    let fareMed = 0;
    let fareVsMedPct = 0;
    if (curFare > 0 && allFares.length >= 3) {
      fareMed = calcMedianPrice(allFares);
      const below = allFares.filter((x) => x <= curFare).length;
      farePos = Math.round((below / allFares.length) * 100);
      fareVsMedPct = fareMed > 0 ? Math.round(((curFare - fareMed) / fareMed) * 100) : 0;
    }
    const fareInfo = curFare > 0 ? {
      cur: curFare, med: fareMed, pos: farePos, vsPct: fareVsMedPct,
      lbl: farePos != null ? (farePos <= 35 ? `하위 ${farePos}% (특가 구간)` : farePos >= 70 ? `상위 ${100 - farePos}% (과열)` : `중위권 (${fareVsMedPct >= 0 ? '+' : ''}${fareVsMedPct}%)`) : '수집 표본 부족',
      cls: farePos != null ? (farePos <= 35 ? 'good' : farePos >= 70 ? 'bad' : 'mid') : 'mid',
    } : { cur: 0, pos: null, lbl: '선택월 운임 미수집', cls: 'mid' };

    const d2 = addDays(targetD1, S.nights);
    const col = collectCityStayPrices(false, code, targetD1, d2, S.pax);
    const curStayMed = col.isExactDate && col.exactPool.length ? calcMedianPrice(col.exactPool.map((x) => x._pn)) : 0;
    const baseStayMed = col.fallbackPool.length ? calcMedianPrice(col.fallbackPool.map((x) => x._pn)) : 0;
    const stayVsPct = (curStayMed > 0 && baseStayMed > 0) ? Math.round(((curStayMed - baseStayMed) / baseStayMed) * 100) : 0;
    const stayInfo = {
      cur: curStayMed || baseStayMed, base: baseStayMed, vsPct: stayVsPct, isExact: col.isExactDate,
      lbl: col.isExactDate ? (stayVsPct <= -8 ? `표본 대비 ${stayVsPct}% 저렴` : stayVsPct >= 12 ? `표본 대비 +${stayVsPct}% 성수기` : '표본 대비 보합') : '참고 표본 기준',
      cls: stayVsPct <= -8 ? 'good' : stayVsPct >= 12 ? 'bad' : 'mid',
    };

    const signals = [];
    if (fxPos != null) signals.push(fxPos);
    if (farePos != null) signals.push(farePos);
    if (col.isExactDate && baseStayMed > 0) signals.push(Math.max(5, Math.min(95, 50 + stayVsPct * 2)));
    const avgPos = signals.length ? Math.round(signals.reduce((a, b) => a + b, 0) / signals.length) : 50;

    let action = 'HOLD';
    let badgeCls = 'mid';
    let headline = '🔵 분할 예약 · 옵션 확보 구간';
    let advice = '환율·항공이 중위권입니다. 숙소는 무료취소로 먼저 잠그고 항공권은 1주 추이 확인을 권장합니다.';
    if (avgPos <= 38) {
      action = 'BUY';
      badgeCls = 'good';
      headline = '🟢 지금 선결제 유리 (매수 신호)';
      advice = '수집된 최근 환율·운임 분포 기준 저평가 구간입니다. 항공권 발권 + 환전 분할매수가 유리합니다.';
    } else if (avgPos >= 64) {
      action = 'LOCK';
      badgeCls = 'warn';
      headline = '🟡 숙소만 ‘무료취소 콜옵션’ 락인 · 항공 관망';
      advice = '단기 고점 구간입니다. 프리미엄 0원인 무료취소 숙소만 먼저 잡아두고(하락 시 재예약 차익), 항공·환전은 관망하세요.';
    }
    return { code, city, avgPos, action, badgeCls, headline, advice, fxInfo, fareInfo, stayInfo };
  }

  function renderQuantSignalCardHtml(code, ym = S.month, d1 = '') {
    const q = computeQuantBuySignal(code, ym, d1);
    if (!q) return '';
    return `
      <div class="quant-card is-${q.badgeCls}">
        <div class="quant-hd">
          <div>
            <div class="quant-kicker">TRAVEL QUANT SIGNAL · 매수 타이밍 판독</div>
            <div class="quant-headline">${esc(q.headline)}</div>
          </div>
          <button type="button" class="mini-btn" data-open-quant="${esc(code)}" style="flex:none;">📌 콜옵션·입지 ↗</button>
        </div>
        <div class="quant-grid">
          <div class="quant-cell">
            <small>💱 환율 (${esc(q.fxInfo.curr)})</small>
            <strong class="is-${q.fxInfo.cls}">${q.fxInfo.pos != null ? `30일 ${q.fxInfo.pos}%` : '참고'}</strong>
            <span>${esc(q.fxInfo.lbl)}</span>
          </div>
          <div class="quant-cell">
            <small>✈ 항공 분포</small>
            <strong class="is-${q.fareInfo.cls}">${q.fareInfo.cur > 0 ? fmtMan(q.fareInfo.cur) : '미수집'}</strong>
            <span>${esc(q.fareInfo.lbl)}</span>
          </div>
          <div class="quant-cell">
            <small>🏨 숙소 시세</small>
            <strong class="is-${q.stayInfo.cls}">${q.stayInfo.cur > 0 ? fmtMan(q.stayInfo.cur) : '참고'}</strong>
            <span>${esc(q.stayInfo.lbl)}</span>
          </div>
        </div>
        <div class="quant-adv">${esc(q.advice)}</div>
      </div>
    `;
  }

  function getLatestMarketPriceForOption(opt) {
    if (!opt || !opt.cityId) return { perNight: 0, src: '' };
    const winKey = (opt.d1 && opt.d2) ? `${opt.d1}~${opt.d2}` : '';
    const usdKrw = FX.rates.KRW || 1340.71;
    if (opt.tp === 'ovs') {
      // 1. Live verified stay cache
      if (opt.hotelKey && opt.d1 && opt.d2) {
        const vk = `xot:${opt.hotelKey}:${opt.d1}:${opt.d2}:${opt.pax || 2}`;
        const hit = readVerifyCache(vk);
        if (hit && hit.status === 'ok' && hit.krw > 0) return { perNight: hit.krw, src: '선택일 실시간 검증' };
      }
      // 2. Pre-collected samples_by_win
      if (winKey && opt.hotelKey && OVS_HOTELS_SAMPLES[winKey] && Array.isArray(OVS_HOTELS_SAMPLES[winKey][opt.hotelKey])) {
        const usd = Number(OVS_HOTELS_SAMPLES[winKey][opt.hotelKey][0]) || 0;
        if (usd > 0) return { perNight: Math.round((usd * usdKrw) / 100) * 100, src: '선택일 사전 표본' };
      }
      // 3. OVS_HOTELS catalog exact hotel match
      const list = OVS_HOTELS[opt.cityId] || [];
      const low = String(opt.hotelName || '').toLowerCase();
      const h = list.find((x) => (opt.hotelKey && x.key === opt.hotelKey) || String(x.name || '').toLowerCase() === low || (low.length >= 4 && String(x.name || '').toLowerCase().includes(low)));
      if (h && h.min_usd > 0) return { perNight: Math.round((h.min_usd * usdKrw) / 100) * 100, src: `최근 수집(${(OVS_HOTELS_META.collected_at || '').slice(5, 10)})` };
      // 4. Fallback city median for window
      const col = collectCityStayPrices(false, opt.cityId, opt.d1, opt.d2, opt.pax || 2);
      const pool = col.isExactDate ? col.exactPool : col.fallbackPool;
      if (pool.length) return { perNight: calcMedianPrice(pool.map((x) => x._pn)), src: '도시 보통가 시세' };
    } else {
      const col = collectCityStayPrices(true, opt.cityId, opt.d1, opt.d2, opt.pax || 2);
      const pool = col.isExactDate ? col.exactPool : col.fallbackPool;
      const low = String(opt.hotelName || '').toLowerCase();
      const hit = pool.find((x) => String(x.raw?.name || x.raw?.t || '').toLowerCase().includes(low.slice(0, 6)));
      if (hit && hit._pn > 0) return { perNight: hit._pn, src: col.isExactDate ? '선택일 검증가' : '최근 수집가' };
      if (pool.length) return { perNight: calcMedianPrice(pool.map((x) => x._pn)), src: '지역 보통가 시세' };
    }
    return { perNight: 0, src: '' };
  }

  function evaluateHotelOptions() {
    const today = getTodayKstStr();
    const list = Array.isArray(S.hotelOptions) ? S.hotelOptions : [];
    return list.map((opt) => {
      const nights = Math.max(Number(opt.nights) || 1, 1);
      const mkt = getLatestMarketPriceForOption(opt);
      const curPerNight = mkt.perNight || 0;
      const curTotal = curPerNight * nights;
      const bookedTotal = (Number(opt.bookedPerNight) || 0) * nights;
      const diffPerNight = curPerNight > 0 ? (curPerNight - opt.bookedPerNight) : 0;
      const diffTotal = curPerNight > 0 ? (curTotal - bookedTotal) : 0;
      const pct = (curPerNight > 0 && opt.bookedPerNight > 0) ? Math.round((diffPerNight / opt.bookedPerNight) * 100) : 0;
      const isArbitrage = curPerNight > 0 && (diffTotal <= -10000 || pct <= -5);
      const isDefended = curPerNight > 0 && diffTotal >= 10000;
      const dLeft = opt.freeCancelUntil ? Math.round((Date.parse(`${opt.freeCancelUntil}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000) : null;
      return { ...opt, nights, curPerNight, curTotal, bookedTotal, diffPerNight, diffTotal, pct, src: mkt.src, isArbitrage, isDefended, dLeft };
    });
  }

  function downloadOptionCancelIcs(opt) {
    if (!opt || !opt.freeCancelUntil) { showToast('무료취소 마감일이 설정되지 않았습니다'); return; }
    const dt = opt.freeCancelUntil.replace(/-/g, '');
    const remDay = addDays(opt.freeCancelUntil, -1).replace(/-/g, '');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TravelGuide//CallOption//KO',
      'BEGIN:VEVENT',
      `UID:tg-opt-${opt.id}@travel-guide`,
      `DTSTART;VALUE=DATE:${remDay}`,
      `DTEND;VALUE=DATE:${dt}`,
      `SUMMARY:[무료취소 마감 D-1] ${opt.hotelName} 시세 재확인 (차익 체크)`,
      `DESCRIPTION:예약가 ${fmtWon(opt.bookedPerNight)}/박 (${opt.d1}~${opt.d2}). 무료취소 마감일(${opt.freeCancelUntil}) 전 여행길잡이에서 하락 시 재예약 차익을 확인하세요.`,
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `free-cancel-${opt.cityId}-${opt.freeCancelUntil}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    showToast('📅 무료취소 마감 D-1 캘린더 알람을 저장했습니다!');
  }

  // --- (B) 1-Stop Location Arbitrage & Hourly-Value Radar ---
  const PRIME_HUB_COORDS = {
    TYO: { name: '신주쿠역 1열', altHint: '히가시신주쿠·니혼바시·우에노', lat: 35.6896, lng: 139.7006 },
    OSA: { name: '난바역 1열', altHint: '혼마치·신사이바시 동측·텐노지', lat: 34.6660, lng: 135.5005 },
    FUK: { name: '하카타·텐진 1열', altHint: '기온·나카스 외곽·야쿠인', lat: 33.5900, lng: 130.4100 },
    SPK: { name: '오도리·스스키노 1열', altHint: '나카지마공원·삿포로역 북측', lat: 43.0580, lng: 141.3535 },
    OKA: { name: '나하 국제거리 1열', altHint: '오모로마치·아사히바시', lat: 26.2155, lng: 127.6865 },
    TPE: { name: '시먼딩·타이베이역 1열', altHint: '중산·다안·송산', lat: 25.0445, lng: 121.5120 },
    DAD: { name: '미케비치 1열', altHint: '한강 서안·안트엉 외곽', lat: 16.0600, lng: 108.2468 },
    BKK: { name: '시암·아속 1열', altHint: '온눗·프라카농·실롬', lat: 13.7435, lng: 100.5460 },
    CEB: { name: '막탄 리조트 1열', altHint: '세부시티·IT파크·만다웨', lat: 10.2900, lng: 124.0000 },
    HKG: { name: '침사추이 1열', altHint: '조던·야우마테이·노스포인트', lat: 22.2975, lng: 114.1722 },
    SIN: { name: '마리나베이·오차드 1열', altHint: '부기스·라벤더·노베나', lat: 1.2870, lng: 103.8540 },
    SHA: { name: '와이탄·난징동루 1열', altHint: '징안·인민광장 외곽·푸둥', lat: 31.2385, lng: 121.4860 },
    TAO: { name: '5·4광장 1열', altHint: '시북구·구시가지·올림픽 외곽', lat: 36.0635, lng: 120.3825 },
  };

  function computeLocationArbitrage(code, nights = S.nights, pax = S.pax, d1 = '') {
    const hub = PRIME_HUB_COORDS[code];
    const hotels = OVS_HOTELS[code];
    if (!hub || !Array.isArray(hotels) || hotels.length < 4) return null;
    const usdKrw = FX.rates.KRW || 1340.71;
    const targetD1 = d1 || S.date || defaultDatesForMonth(S.month).d1;
    const targetD2 = addDays(targetD1, nights);
    const winKey = `${targetD1}~${targetD2}`;
    const sampleWin = OVS_HOTELS_SAMPLES[winKey] || null;

    const enriched = hotels.map((h) => {
      if (h.lat == null || h.lng == null) return null;
      const distKm = haversineKm({ lat: Number(h.lat), lng: Number(h.lng) }, hub);
      let pn = 0;
      let exact = false;
      if (sampleWin && h.key && Array.isArray(sampleWin[h.key])) {
        pn = Math.round((Number(sampleWin[h.key][0]) * usdKrw) / 100) * 100;
        exact = true;
      } else if (h.min_usd > 0) {
        pn = Math.round((Number(h.min_usd) * usdKrw) / 100) * 100;
      }
      if (!(pn > 0)) return null;
      return { raw: h, distKm, pn, exact, rating: Number(h.rating) || 0, reviews: Number(h.reviews) || 0 };
    }).filter(Boolean);

    const primePool = enriched.filter((x) => x.distKm <= 1.5);
    const altPool = enriched.filter((x) => x.distKm > 1.5 && x.distKm <= 6.5);
    if (primePool.length < 2 || altPool.length < 1) return null;

    const primeNight = calcMedianPrice(primePool.map((x) => x.pn));
    const primeRating = Math.round((primePool.reduce((a, x) => a + x.rating, 0) / primePool.length) * 10) / 10;
    const n = Math.max(Number(nights) || 1, 1);

    const picks = altPool
      .filter((x) => !MEDIAN_HOSTEL_RE.test(x.raw.name || '') && !MEDIAN_MOTEL_RE.test(x.raw.name || '') && x.rating >= Math.max(3.8, primeRating - 0.35) && x.pn >= primeNight * 0.42 && x.pn < primeNight * 0.90)
      .map((x) => {
        const savedPerNight = primeNight - x.pn;
        const savedTotal = savedPerNight * n;
        const extraOneWayMin = Math.max(3, Math.min(18, Math.round((x.distKm - 0.8) * 2.6)));
        const extraDayMin = extraOneWayMin * 2;
        const totalExtraMin = extraDayMin * n;
        const hourlyWage = Math.round(savedTotal / (totalExtraMin / 60));
        const per10Min = Math.round(savedTotal / (totalExtraMin / 10));
        return { ...x, savedPerNight, savedTotal, extraOneWayMin, extraDayMin, totalExtraMin, hourlyWage, per10Min };
      })
      .sort((a, b) => b.savedTotal - a.savedTotal || b.rating - a.rating)
      .slice(0, 3);

    if (!picks.length) return null;
    return { code, hub, n, pax, d1: targetD1, d2: targetD2, primeNight, primeRating, primeCnt: primePool.length, picks };
  }

  function renderLocationArbitrageHtml(code, nights = S.nights, pax = S.pax, d1 = '') {
    const arb = computeLocationArbitrage(code, nights, pax, d1);
    if (!arb) return '';
    const top = arb.picks[0];
    const cityNm = CLIMATE[code]?.name || code;
    return `
      <div class="arb-box">
        <div class="arb-hd">
          <div>
            <div class="arb-kicker">LOCATION ARBITRAGE · 1정거장 입지 차익거래</div>
            <div class="arb-title">📍 ${esc(arb.hub.name)} 보통 ${fmtWon(arb.primeNight)}/박 (★${arb.primeRating})</div>
          </div>
          <span class="badge good" style="font-size:10px;">시간당 ${fmtMan(top.hourlyWage)} 절약</span>
        </div>
        <div class="arb-lead">
          1정거장 옆(<strong>${esc(arb.hub.altHint)}</strong> · 편도 +${top.extraOneWayMin}분)으로 옮기면 ${arb.n}박 기준 <strong style="color:#10b981;">-${fmtWon(top.savedTotal)}</strong> 절약!
          <span>(1열 고집 시 이동 10분당 <b>${fmtWon(top.per10Min)}</b> 지불하는 셈)</span>
        </div>
        <div class="arb-list">
          ${arb.picks.map((p) => `
            <div class="arb-row">
              <div style="min-width:0;flex:1;">
                <div class="arb-nm">${esc(p.raw.name)}</div>
                <div class="arb-sub">★${p.rating} (${p.reviews}) · 중심 ${p.distKm.toFixed(1)}km (전철 +${p.extraOneWayMin}분) · <strong>${fmtWon(p.pn)}/박</strong></div>
              </div>
              <div style="text-align:right;flex:none;">
                <div style="font-size:11.5px;font-weight:900;color:#10b981;">-${fmtMan(p.savedTotal)} (${arb.n}박)</div>
                <div style="display:inline-flex;gap:4px;margin-top:2px;">
                  <button type="button" class="mini-btn" data-add-opt="${esc(JSON.stringify({ tp: 'ovs', cityId: code, hotelKey: p.raw.key || '', hotelName: p.raw.name, d1: arb.d1, d2: arb.d2, nights: arb.n, bookedPerNight: p.pn, url: linkBooking(p.raw.name, arb.d1, arb.d2, pax) }))}" style="font-size:9.5px;">📌 옵션</button>
                  <a class="mini-btn" href="${linkBooking(p.raw.name, arb.d1, arb.d2, pax)}" target="_blank" rel="noopener" style="font-size:9.5px;text-decoration:none;">예약↗</a>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function openQuantSignalModal(presetCode = '', defaultTab = 'signal') {
    let curCode = (presetCode && CLIMATE[presetCode]) ? presetCode : (S.plan?.meta?.tp === 'ovs' && CLIMATE[S.plan.meta.id] ? S.plan.meta.id : 'OSA');
    let curTab = defaultTab; // signal | option

    const renderBody = () => {
      const optsEval = evaluateHotelOptions();
      const arbCnt = optsEval.filter((x) => x.isArbitrage).length;
      const planStay = S.plan?.meta?.stays?.[0] || null;
      const planMeta = S.plan?.meta || null;

      const tabsHtml = `
        <div class="chip-strip" style="margin-bottom:10px;">
          <button type="button" class="chip brand ${curTab === 'signal' ? 'active' : ''}" data-qtab="signal" style="font-size:11.5px;padding:5px 10px;">📈 매수신호 · 1정거장 입지</button>
          <button type="button" class="chip brand ${curTab === 'option' ? 'active' : ''}" data-qtab="option" style="font-size:11.5px;padding:5px 10px;">📌 무료취소 콜옵션 (${optsEval.length}${arbCnt ? ` · 💰${arbCnt}` : ''})</button>
        </div>
      `;

      if (curTab === 'signal') {
        const d1 = S.date || defaultDatesForMonth(S.month).d1;
        return tabsHtml + `
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;">
            <select class="select" id="qCitySel" style="flex:1;padding:7px 10px;font-size:12.5px;">
              ${OVS_CODES.map((cd) => `<option value="${cd}" ${cd === curCode ? 'selected' : ''}>${CLIMATE[cd].flag} ${CLIMATE[cd].name} (${fmtMonthKo(S.month)})</option>`).join('')}
            </select>
            <button type="button" class="btn sm soft" id="btnQOpenCity">상세 보기</button>
          </div>
          ${renderQuantSignalCardHtml(curCode, S.month, d1)}
          <div style="margin-top:10px;">${renderLocationArbitrageHtml(curCode, S.nights, S.pax, d1) || '<div class="notice">이 도시는 1열 대비 가격 편차 표본이 적어 입지 차익거래 후보가 없습니다.</div>'}</div>
        `;
      }

      const defD1 = (planMeta && planMeta.date) || S.date || defaultDatesForMonth(S.month).d1;
      const defN = (planMeta && planMeta.nights) || S.nights || 3;
      const defCancel = addDays(defD1, -7);

      return tabsHtml + `
        <div class="notice" style="margin-bottom:10px;font-size:11px;">
          <strong>💡 무료취소 콜옵션 전략:</strong> 무료취소 숙소는 <b>프리미엄 0원짜리 옵션</b>입니다. 잡은 가격을 등록해두면 매일 갱신되는 시세와 자동 대조해 <b>하락 시 재예약 차익</b>을 알려드립니다.
        </div>
        ${optsEval.length ? `
          <div class="opt-list" style="margin-bottom:12px;">
            ${optsEval.map((o) => `
              <div class="opt-card ${o.isArbitrage ? 'is-arb' : (o.isDefended ? 'is-def' : '')}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                  <div style="min-width:0;">
                    <div style="font-size:12.5px;font-weight:900;color:var(--ink);">${esc(o.hotelName)}</div>
                    <div style="font-size:10.5px;color:var(--muted);">${esc(CLIMATE[o.cityId]?.name || o.cityId)} · ${fmtDateShort(o.d1)} (${o.nights}박) · 예약가 ${fmtWon(o.bookedPerNight)}/박</div>
                  </div>
                  <button type="button" class="mini-btn" data-del-opt="${esc(o.id)}" title="삭제">✕</button>
                </div>
                <div class="opt-verdict">
                  ${o.isArbitrage
                    ? `<span style="color:#10b981;font-weight:900;">💰 차익 발생! 현재 ${fmtWon(o.curPerNight)}/박 (${o.pct}%) → 취소 후 재예약 시 -${fmtWon(Math.abs(o.diffTotal))} 이익!</span>`
                    : (o.isDefended
                      ? `<span style="color:var(--brand);font-weight:800;">🛡️ 방어 성공! 현재 시세(${fmtWon(o.curPerNight)}/박)보다 ${fmtWon(o.diffTotal)} 싸게 선점 중</span>`
                      : `<span style="color:var(--muted);">현재 시세 ${o.curPerNight > 0 ? `${fmtWon(o.curPerNight)}/박 (${esc(o.src)})` : '수집 대기'} · 보합권</span>`)}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">
                  <span style="font-size:10px;color:var(--muted);">${o.freeCancelUntil ? `무료취소 마감 ${fmtDateShort(o.freeCancelUntil)}${o.dLeft != null ? ` (D${o.dLeft >= 0 ? '-' + o.dLeft : '+' + Math.abs(o.dLeft)})` : ''}` : '마감일 미설정'}</span>
                  <div style="display:inline-flex;gap:4px;">
                    ${o.freeCancelUntil ? `<button type="button" class="mini-btn" data-ics-opt="${esc(o.id)}">📅 D-1 알람</button>` : ''}
                    ${o.url ? `<a class="mini-btn" href="${esc(o.url)}" target="_blank" rel="noopener" style="text-decoration:none;">재예약 확인↗</a>` : ''}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <form id="optAddForm" class="card" style="padding:10px;display:flex;flex-direction:column;gap:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12px;">+ 무료취소 숙소 옵션 등록</strong>
            ${planStay ? `<button type="button" class="mini-btn" id="btnFillOptFromPlan">내 일정 숙소 채우기</button>` : ''}
          </div>
          <div style="display:flex;gap:6px;">
            <select class="select" name="city" style="width:110px;padding:6px 8px;font-size:12px;">
              ${OVS_CODES.map((cd) => `<option value="ovs:${cd}" ${cd === curCode ? 'selected' : ''}>${CLIMATE[cd].flag} ${CLIMATE[cd].name}</option>`).join('')}
              ${Object.keys(DOM_COORDS).slice(0, 10).map((dk) => `<option value="dom:${esc(dk)}">📍 ${esc(dk)}</option>`).join('')}
            </select>
            <input class="input" name="name" placeholder="숙소명 (예: Hotel Gracery)" required style="flex:1;padding:6px 8px;font-size:12px;">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
            <input class="input" name="price" type="number" min="1000" step="1000" placeholder="1박 예약가(원)" required style="padding:6px 8px;font-size:11.5px;">
            <input class="input" name="d1" type="date" value="${esc(defD1)}" required style="padding:6px 6px;font-size:11px;">
            <input class="input" name="cancel" type="date" value="${esc(defCancel)}" title="무료취소 마감일" style="padding:6px 6px;font-size:11px;">
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-size:10px;color:var(--muted);">체크인 · 무료취소 마감일 (${defN}박 기준)</span>
            <button type="submit" class="btn sm primary">📌 옵션 잠그기</button>
          </div>
        </form>
      `;
    };

    const bind = () => {
      $('#modalBody').querySelectorAll('[data-qtab]').forEach((b) => {
        b.onclick = () => { curTab = b.dataset.qtab; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      const sel = $('#qCitySel');
      if (sel) sel.onchange = () => { curCode = sel.value; $('#modalBody').innerHTML = renderBody(); bind(); };
      const openBtn = $('#btnQOpenCity');
      if (openBtn) openBtn.onclick = () => { closeModal(); openDetail('ovs', curCode, 'stay'); };
      $('#modalBody').querySelectorAll('[data-add-opt]').forEach((b) => {
        b.onclick = () => {
          const p = JSON.parse(b.dataset.addOpt);
          S.hotelOptions.unshift({
            ...p,
            id: 'opt_' + Date.now(),
            pax: S.pax,
            freeCancelUntil: addDays(p.d1, -7),
            savedAt: Date.now(),
          });
          persist();
          curTab = 'option';
          $('#modalBody').innerHTML = renderBody();
          bind();
          renderMain();
          showToast('📌 무료취소 옵션으로 등록했습니다! 매일 시세와 자동 비교됩니다.');
        };
      });
      $('#modalBody').querySelectorAll('[data-del-opt]').forEach((b) => {
        b.onclick = () => {
          S.hotelOptions = S.hotelOptions.filter((x) => x.id !== b.dataset.delOpt);
          persist();
          $('#modalBody').innerHTML = renderBody();
          bind();
          renderMain();
        };
      });
      $('#modalBody').querySelectorAll('[data-ics-opt]').forEach((b) => {
        b.onclick = () => {
          const o = S.hotelOptions.find((x) => x.id === b.dataset.icsOpt);
          if (o) downloadOptionCancelIcs(o);
        };
      });
      const fillBtn = $('#btnFillOptFromPlan');
      if (fillBtn) {
        fillBtn.onclick = () => {
          const st = S.plan?.meta?.stays?.[0];
          const m = S.plan?.meta;
          const f = $('#optAddForm');
          if (!st || !m || !f) return;
          const cVal = `${m.tp}:${m.id}`;
          if (f.city.querySelector(`option[value="${cVal}"]`)) f.city.value = cVal;
          f.name.value = st.name || '';
          f.price.value = st.perNight || 150000;
          if (m.date) {
            f.d1.value = m.date;
            f.cancel.value = addDays(m.date, -7);
          }
          showToast('내 일정의 숙소 정보를 채웠습니다');
        };
      }
      const form = $('#optAddForm');
      if (form) {
        form.onsubmit = (e) => {
          e.preventDefault();
          const [tp, cityId] = form.city.value.split(':');
          const d1 = form.d1.value;
          const nights = S.nights || 3;
          const d2 = addDays(d1, nights);
          const name = form.name.value.trim();
          const price = Number(form.price.value) || 0;
          if (!name || price <= 0) return;
          S.hotelOptions.unshift({
            id: 'opt_' + Date.now(),
            tp, cityId, hotelKey: '', hotelName: name, d1, d2, nights, pax: S.pax,
            bookedPerNight: price,
            freeCancelUntil: form.cancel.value || addDays(d1, -7),
            url: tp === 'ovs' ? linkBooking(name, d1, d2, S.pax) : yeogiQ(name),
            savedAt: Date.now(),
          });
          persist();
          $('#modalBody').innerHTML = renderBody();
          bind();
          renderMain();
          showToast('📌 무료취소 콜옵션을 등록했습니다!');
        };
      }
    };

    openModal('📈 매수 신호등 · 콜옵션 · 1정거장 입지', renderBody());
    bind();
  }

  // --- (C) Companion Fight-Prevention 60s Matcher & Split-Together Pareto ---
  function computeCompanionPareto(a, b) {
    const axes = [
      { k: 'wake', lbl: '기상 시간', low: '늦잠·10시+', high: '오픈런·7시', w: 1.35 },
      { k: 'walk', lbl: '도보·체력', low: '택시·휴양', high: '2만보 강행군', w: 1.25 },
      { k: 'budget', lbl: '지갑 눈높이', low: '초가성비', high: '호캉스·미식', w: 1.15 },
      { k: 'focus', lbl: '여행 목적', low: '힐링·카페', high: '관광·쇼핑 풀코스', w: 1.0 },
    ];
    let wDiff = 0;
    let maxW = 0;
    let worst = axes[0];
    let worstDiff = -1;
    const diffs = axes.map((ax) => {
      const d = Math.abs((Number(a[ax.k]) || 3) - (Number(b[ax.k]) || 3));
      wDiff += d * ax.w;
      maxW += 4 * ax.w;
      if (d * ax.w > worstDiff) { worstDiff = d * ax.w; worst = { ...ax, diff: d }; }
      return { ...ax, d, va: Number(a[ax.k]) || 3, vb: Number(b[ax.k]) || 3 };
    });
    const riskPct = Math.min(98, Math.max(8, Math.round((wDiff / maxW) * 100)));
    const riskLvl = riskPct >= 62 ? { cls: 'bad', ico: '🔥', txt: '충돌 고위험 (24시간 동행 비추)' }
      : riskPct >= 34 ? { cls: 'warn', ico: '⚠️', txt: '부분 충돌 주의 (전략적 분리 추천)' }
      : { cls: 'good', ico: '💚', txt: '찰떡 궁합 (공동 동선 무리 없음)' };

    const earlyPerson = a.wake >= b.wake ? a.name : b.name;
    const latePerson = a.wake >= b.wake ? b.name : a.name;
    const walkPerson = a.walk >= b.walk ? a.name : b.name;
    const restPerson = a.walk >= b.walk ? b.name : a.name;
    const luxPerson = a.budget >= b.budget ? a.name : b.name;
    const savePerson = a.budget >= b.budget ? b.name : a.name;

    const wakeGap = Math.abs(a.wake - b.wake);
    const walkGap = Math.abs(a.walk - b.walk);
    const budgetGap = Math.abs(a.budget - b.budget);

    const blocks = [];
    if (wakeGap >= 2) {
      blocks.push({
        time: '08:30 ~ 11:00', tag: '오전 전략 분리',
        aTxt: `${earlyPerson}: 아침 시장·모닝 커피·한산한 산책 (1인 자유)`,
        bTxt: `${latePerson}: 숙소 꿀잠·느긋한 조식·체력 비축`,
      });
    } else {
      blocks.push({
        time: '09:30 ~ 11:30', tag: '공동 출발',
        aTxt: `${a.name} & ${b.name}: 함께 여유롭게 첫 명소 이동`,
        bTxt: '',
      });
    }
    blocks.push({
      time: '11:30 ~ 17:30', tag: '핵심 공동 합류',
      aTxt: `두 사람 모두 만족하는 시그니처 점심 + 대표 스팟 (${walkGap >= 2 ? '중간 이동은 택시로 타협!' : '도보·대중교통 함께 이동'})`,
      bTxt: '',
    });
    if (walkGap >= 2 || Math.abs(a.focus - b.focus) >= 2) {
      blocks.push({
        time: '18:30 ~ 21:00', tag: '저녁 선택 분리 → 야식 합류',
        aTxt: `${walkPerson}: 야시장·로컬 쇼핑·야경 스팟 추가 공략`,
        bTxt: `${restPerson}: 스파·마사지·라운지 휴식 후 21시 숙소 근처 야식 합류`,
      });
    }

    const budgetDeal = budgetGap >= 2
      ? `숙소는 ${luxPerson} 취향(4성급↑)으로 업그레이드하되, 점심·간식은 ${savePerson} 취향(로컬 가성비)으로 맞춰 총예산은 중간값 유지 · 둘 다 핵심 만족!`
      : `예산 눈높이가 비슷해(차이 ${budgetGap}칸) 공동 회비 1/N 정산이 가장 깔끔합니다.`;

    const kakaoText = [
      `⚖️ [${a.name} × ${b.name}] 여행 싸움 방지 합의서`,
      `• 성향 충돌 지수: ${riskPct}% (${riskLvl.txt})`,
      `• 최대 주의 포인트: ${worst.lbl} (차이 ${worst.diff}칸)`,
      '',
      '🧭 파레토 분리·합류 룰',
      ...blocks.map((bl) => `• ${bl.time} [${bl.tag}]\n  - ${bl.aTxt}${bl.bTxt ? `\n  - ${bl.bTxt}` : ''}`),
      '',
      `💰 예산 합의: ${budgetDeal}`,
    ].join('\n');

    return { diffs, riskPct, riskLvl, worst, blocks, budgetDeal, kakaoText };
  }

  function applySplitTogetherToPlan(a, b, res) {
    if (!S.plan || !Array.isArray(S.plan.items) || !S.plan.items.length) {
      showToast('먼저 내 일정을 하나 만들어 두면 바로 반영할 수 있어요!');
      return;
    }
    const targetDay = S.plan.days >= 2 ? 2 : 1;
    if (!S.plan.splitTogetherBackup) {
      S.plan.splitTogetherBackup = JSON.parse(JSON.stringify(S.plan.items));
    }
    // Remove previous split-together markers if re-applying
    S.plan.items = S.plan.items.filter((x) => !x._splitTogether);
    const added = res.blocks.filter((bl) => bl.bTxt).map((bl, idx) => ({
      id: 'st_' + Date.now() + '_' + idx,
      day: targetDay,
      time: bl.time.slice(0, 5),
      cat: 'act',
      name: `⚖️ [${bl.tag}] ${a.name} / ${b.name} 따로 또 같이`,
      note: `① ${bl.aTxt} | ② ${bl.bTxt}`,
      cost: 0,
      _splitTogether: true,
    }));
    if (!added.length) {
      showToast('성향이 잘 맞아 별도 분리 없이 공동 일정으로 충분합니다! 💚');
      return;
    }
    S.plan.items = S.plan.items.concat(added);
    S.activePlanDay = targetDay;
    syncActivePlanToSaved();
    persist();
    closeModal();
    S.tab = 'plan';
    S.planExpandedId = S.activePlanId || '__current__';
    renderMain();
    showToast(`⚖️ Day ${targetDay}에 전략적 분리·합류 ${added.length}건을 반영했습니다!`);
  }

  function openCompMatchModal(fromLink = false) {
    const cm = S.compMatch || { a: { name: '나', wake: 4, walk: 4, budget: 2, focus: 4 }, b: { name: '동행자', wake: 2, walk: 2, budget: 4, focus: 2 } };
    const a = { ...cm.a };
    const b = { ...cm.b };
    const axes = [
      { k: 'wake', ico: '⏰', lbl: '기상', lo: '10시+ 늦잠', hi: '7시 오픈런' },
      { k: 'walk', ico: '👟', lbl: '체력', lo: '택시·휴양', hi: '2만보 걷기' },
      { k: 'budget', ico: '💳', lbl: '예산', lo: '가성비', hi: '호캉스·여유' },
      { k: 'focus', ico: '🎯', lbl: '목적', lo: '힐링·카페', hi: '관광·쇼핑' },
    ];

    const renderBody = () => {
      const res = computeCompanionPareto(a, b);
      return `
        <div class="cm-wrap">
          ${fromLink ? `<div class="notice" style="margin-bottom:8px;border-color:#10b981;">🔗 <strong>${esc(a.name)}</strong>님이 보낸 매칭 링크입니다. 오른쪽(B)만 내 취향으로 조절해 보세요!</div>` : ''}
          <div class="cm-risk-box is-${res.riskLvl.cls}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong>${res.riskLvl.ico} 여행 싸움 위험도 ${res.riskPct}%</strong>
              <span class="badge ${res.riskLvl.cls === 'good' ? 'good' : (res.riskLvl.cls === 'bad' ? 'bad' : '')}" style="font-size:10px;">${esc(res.riskLvl.txt)}</span>
            </div>
            <div class="cm-meter"><div style="width:${res.riskPct}%;"></div></div>
            <div style="font-size:10.8px;margin-top:4px;color:var(--ink-2);">최대 충돌 지점: <strong>${esc(res.worst.lbl)}</strong> (${res.worst.diff}칸 차이)</div>
          </div>

          <div class="cm-grid">
            <div class="cm-col">
              <input class="input cm-nm" id="cmNameA" value="${esc(a.name)}" maxlength="10" aria-label="A 이름">
              ${axes.map((ax) => `
                <label class="cm-slider-row">
                  <span>${ax.ico} ${ax.lbl} <b>${a[ax.k]}</b></span>
                  <input type="range" min="1" max="5" step="1" value="${a[ax.k]}" data-cm-a="${ax.k}">
                  <small>${ax.lo} ↔ ${ax.hi}</small>
                </label>
              `).join('')}
            </div>
            <div class="cm-col">
              <input class="input cm-nm" id="cmNameB" value="${esc(b.name)}" maxlength="10" aria-label="B 이름">
              ${axes.map((ax) => `
                <label class="cm-slider-row">
                  <span>${ax.ico} ${ax.lbl} <b>${b[ax.k]}</b></span>
                  <input type="range" min="1" max="5" step="1" value="${b[ax.k]}" data-cm-b="${ax.k}">
                  <small>${ax.lo} ↔ ${ax.hi}</small>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="cm-plan-box">
            <div style="font-size:11.5px;font-weight:900;margin-bottom:6px;">🧭 파레토 최적 ‘분리·합류’ 솔루션</div>
            ${res.blocks.map((bl) => `
              <div class="cm-block">
                <div class="cm-block-hd"><span>${esc(bl.time)}</span><span class="badge brand" style="font-size:9.5px;">${esc(bl.tag)}</span></div>
                <div class="cm-block-line">• ${esc(bl.aTxt)}</div>
                ${bl.bTxt ? `<div class="cm-block-line is-b">• ${esc(bl.bTxt)}</div>` : ''}
              </div>
            `).join('')}
            <div style="font-size:10.8px;color:var(--ink-2);margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);">
              <strong>💰 예산 타협안:</strong> ${esc(res.budgetDeal)}
            </div>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="btn sm primary" id="btnCmApplyPlan" style="flex:1;">✨ 내 일정에 분리·합류 적용</button>
            <button type="button" class="btn sm soft" id="btnCmCopyAgree">📋 합의서 복사</button>
            <button type="button" class="btn sm" id="btnCmShareLink">🔗 상대방 링크</button>
          </div>
        </div>
      `;
    };

    const saveAndRedraw = () => {
      S.compMatch = { a: { ...a }, b: { ...b } };
      persist();
      $('#modalBody').innerHTML = renderBody();
      bind();
    };

    const bind = () => {
      const nA = $('#cmNameA');
      const nB = $('#cmNameB');
      if (nA) nA.onchange = () => { a.name = nA.value.trim() || '나'; saveAndRedraw(); };
      if (nB) nB.onchange = () => { b.name = nB.value.trim() || '동행자'; saveAndRedraw(); };
      $('#modalBody').querySelectorAll('[data-cm-a]').forEach((el) => {
        el.oninput = () => { a[el.dataset.cmA] = Number(el.value); saveAndRedraw(); };
      });
      $('#modalBody').querySelectorAll('[data-cm-b]').forEach((el) => {
        el.oninput = () => { b[el.dataset.cmB] = Number(el.value); saveAndRedraw(); };
      });
      const ap = $('#btnCmApplyPlan');
      if (ap) ap.onclick = () => applySplitTogetherToPlan(a, b, computeCompanionPareto(a, b));
      const cp = $('#btnCmCopyAgree');
      if (cp) {
        cp.onclick = () => {
          const txt = computeCompanionPareto(a, b).kakaoText;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => showToast('📋 카톡용 여행 합의서를 복사했습니다!')).catch(() => {});
          }
        };
      }
      const sh = $('#btnCmShareLink');
      if (sh) {
        sh.onclick = () => {
          try {
            const payload = JSON.stringify({ a });
            const b64 = btoa(unescape(encodeURIComponent(payload)));
            const url = `${location.origin}${location.pathname}#match=${encodeURIComponent(b64)}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(url).then(() => showToast('🔗 동행자 15초 입력 링크를 복사했습니다!')).catch(() => {});
            }
          } catch (_) {}
        };
      }
    };

    openModal('⚖️ 동행자 싸움 방지 · 60초 성향 매칭', renderBody());
    bind();
  }

  // --- (D) 3-Second Offline SOS Blackbox (Claim Evaluator, PIR, Pharmacy) ---
  function evaluateFlightClaim({ route = 'intl', delay = '4h', cause = 'airline' }) {
    if (cause === 'weather') {
      const euCare = route === 'eu' ? '단, EU261 대상 노선은 천재지변이어도 <strong>식사·음료·호텔 숙박·공항 이동편</strong> 무료 제공 의무가 있습니다.' : '불가항력(기상·관제)은 항공사 현금 배상 면제 대상입니다. 대신 <strong>여행자보험 ‘항공기 지연(통상 4시간↑)’ 특약</strong>으로 식사·숙박 실비 청구가 가능합니다.';
      return {
        eligible: false,
        title: '기상·관제 등 불가항력 (항공사 현금 배상 면제 · 보험 청구 대상)',
        amount: route === 'eu' ? 'EU261 식사·숙박 무료 + 여행자보험 실비' : '여행자보험 지연 특약 실비 청구',
        basis: euCare,
        steps: [
          '항공사 카운터에서 [지연/결항 확인서 (Delay Certificate)] 반드시 수령',
          '공항 내 식사·음료·숙박 영수증 원본/사진 보관 (여행자보험 청구용)',
          '신용카드 자동부대 여행자보험 포함 여부 확인',
        ],
        eng: 'Could you please issue an official Flight Delay/Cancellation Certificate stating the exact cause and delayed duration for my travel insurance claim?',
      };
    }
    if (route === 'dom') {
      const map = {
        '1h': { amt: '해당 구간 순수 운임의 10%', lbl: '국내선 1~2시간 지연' },
        '2h': { amt: '해당 구간 순수 운임의 20%', lbl: '국내선 2~3시간 지연' },
        '3h': { amt: '해당 구간 순수 운임의 30%', lbl: '국내선 3시간 이상 지연' },
        '4h': { amt: '해당 구간 순수 운임의 30%', lbl: '국내선 3시간 이상 지연' },
        cancel: { amt: '운임의 20~30% 배상 또는 전액 환급', lbl: '국내선 결항·오버부킹' },
      };
      const m = map[delay] || map['2h'];
      return {
        eligible: true,
        title: `공정위 소비자분쟁해결기준 (${m.lbl})`,
        amount: m.amt,
        basis: '항공사 귀책(정비 불량·운항 사유 등) 시 유류할증료·공항세 제외 순수 운임 기준 권고 배상액입니다.',
        steps: ['카운터에서 항공사 귀책 명시된 [지연·결항 확인서] 발급', '항공사 고객센터/웹사이트 보상 접수 (미이행 시 한국소비자원 1372)'],
        eng: 'Please issue an official Delay/Cancellation Certificate confirming airline operational responsibility.',
      };
    }
    if (route === 'eu') {
      const ok = delay === '3h' || delay === '4h' || delay === 'cancel';
      return {
        eligible: ok,
        title: ok ? 'EU261 법정 정액 보상 대상 (최강 규정)' : 'EU261 3시간 미만 지연 (현금 보상 미달 · 돌봄 권리 확인)',
        amount: ok ? '€250 (≤1,500km) · €400 (≤3,500km) · €600 (한-유럽 등 3,500km↑)' : '2시간↑ 대기 시 식사·음료 바우처 요청 가능',
        basis: 'EU/영국 출발 전 항공사 또는 EU 도착 EU 국적 항공사 적용. 특가 항공권 가격과 무관하게 거리별 유로 정액 배상 + 식사·호텔 무료 제공.',
        steps: [
          '최종 목적지 실제 도착 시각(기체 문 열린 시점) 기준 3시간↑ 지연 기록',
          '카운터에 EU261 서면 권리 안내서 + 식사/호텔 바우처 즉시 요청',
          '대행 수수료(25~35%) 아끼려면 항공사 공식 EU261 클레임 폼으로 직접 청구',
        ],
        eng: 'Under EC Regulation 261/2004, this flight is delayed over 3 hours / cancelled due to airline reasons. Please provide meal/hotel vouchers and a written Delay Certificate for my €600 compensation claim.',
      };
    }
    // International (non-EU)
    const imap = {
      '1h': { ok: false, amt: '2시간 미만 (배상 기준 미달)', lbl: '국제선 2시간 미만' },
      '2h': { ok: true, amt: '해당 구간 순수 운임의 10%', lbl: '국제선 2~4시간 지연' },
      '3h': { ok: true, amt: '해당 구간 순수 운임의 10%', lbl: '국제선 2~4시간 지연' },
      '4h': { ok: true, amt: '운임의 20% (12h↑ 30%) + 몬트리올 실손', lbl: '국제선 4~12시간 지연' },
      cancel: { ok: true, amt: 'USD $200 ~ $600 정액 또는 전액 환급', lbl: '국제선 결항·오버부킹' },
    };
    const im = imap[delay] || imap['4h'];
    return {
      eligible: im.ok,
      title: `공정위 국제선 기준 + 몬트리올 협약 (${im.lbl})`,
      amount: im.amt,
      basis: '항공사 귀책 시 공정위 기준 배상 + 몬트리올 협약상 지연으로 발생한 추가 숙박·교통·식비 영수증 실손 배상 청구 가능.',
      steps: [
        '게이트/카운터에서 [지연·결항 확인서] + 식사/숙박 바우처 즉시 요청',
        '추가 지출(호텔·택시·식사) 상세 영수증 전부 보관',
        '귀국 후 항공사 공식 보상 페이지 청구 (필요 시 여행자보험 중복 확인)',
      ],
      eng: 'My flight is delayed/cancelled due to airline operational reasons. Please issue an official Delay Certificate with the reason, and provide meal/hotel vouchers under the Montreal Convention.',
    };
  }

  const PHARMACY_SYMS = [
    { k: 'stomach', ico: '🤢', lbl: '배탈·설사', otc: '로페라미드(Loperamide) · 지사제/소화제 (일본: 정로환·스트파 / 공통: Imodium)' },
    { k: 'fever', ico: '🤒', lbl: '발열·몸살·감기', otc: '아세트아미노펜(Acetaminophen) · 종합감기약 (일본: 파브론·루루 / 공통: Tylenol·Panadol)' },
    { k: 'headache', ico: '🤕', lbl: '두통·진통', otc: '이부프로펜(Ibuprofen) · 아세트아미노펜 (일본: 이브 EVE·버퍼린 / 공통: Advil)' },
    { k: 'allergy', ico: '🤧', lbl: '알레르기·두드러기', otc: '세티리진·로라타딘(Cetirizine / Loratadine) 항히스타민제 (공통: Zyrtec·Claritin)' },
    { k: 'motion', ico: '🚗', lbl: '멀미', otc: '디멘히드리네이트(Dimenhydrinate) (일본: 아네론 / 공통: Dramamine)' },
    { k: 'wound', ico: '🩹', lbl: '상처·소독·밴드', otc: '소독약(Povidone-iodine) · 방수 습윤밴드 (공통: Hydrocolloid Bandage)' },
  ];
  const PHARMACY_TEXT = {
    JP: {
      lang: '일본어',
      stomach: 'お腹が痛くて下痢をしています。胃腸薬か下痢止めをください。',
      fever: '熱と寒気があり、風邪のようです。総合感冒薬か解熱剤をください。',
      headache: '頭が痛いです。鎮痛剤をください。',
      allergy: 'アレルギー（じんましん・鼻炎）の薬をください。',
      motion: '乗り物酔いの薬をください。',
      wound: 'けがをしました。消毒液と防水絆創膏をください。',
      noAllergy: '薬のアレルギーはありません。',
      noDrowsy: '眠くなりにくい薬をお願いします。',
      notPreg: '妊娠していません。',
    },
    TW: {
      lang: '대만 번체',
      stomach: '我肚子痛且拉肚子，請給我腸胃藥或止瀉藥。',
      fever: '我發燒且感冒了，請給我退燒藥或綜合感冒藥。',
      headache: '我頭痛，請給我止痛藥。',
      allergy: '我有過敏症狀，請給我抗過敏藥。',
      motion: '請給我暈車（暈船）藥。',
      wound: '我受傷了，請給我消毒藥水和防水OK繃。',
      noAllergy: '我沒有藥物過敏。',
      noDrowsy: '請給我不會想睡的藥。',
      notPreg: '我沒有懷孕。',
    },
    VN: {
      lang: '베트남어',
      stomach: 'Tôi bị đau bụng và tiêu chảy. Xin cho tôi thuốc đau bụng.',
      fever: 'Tôi bị sốt và cảm cúm. Xin cho tôi thuốc hạ sốt.',
      headache: 'Tôi bị đau đầu. Xin cho tôi thuốc giảm đau.',
      allergy: 'Tôi bị dị ứng. Xin cho tôi thuốc chống dị ứng.',
      motion: 'Xin cho tôi thuốc chống say tàu xe.',
      wound: 'Tôi bị thương. Xin cho tôi thuốc sát trùng và băng cá nhân.',
      noAllergy: 'Tôi không bị dị ứng thuốc.',
      noDrowsy: 'Xin cho loại không gây buồn ngủ.',
      notPreg: 'Tôi không mang thai.',
    },
    TH: {
      lang: '태국어',
      stomach: 'ฉันปวดท้องและท้องเสีย ขอยาแก้ท้องเสียหน่อยครับ/ค่ะ',
      fever: 'ฉันเป็นไข้และเป็นหวัด ขอยาลดไข้หน่อยครับ/ค่ะ',
      headache: 'ฉันปวดหัว ขอยาแก้ปวดหน่อยครับ/ค่ะ',
      allergy: 'ฉันมีอาการแพ้ ขอยาแก้แพ้หน่อยครับ/ค่ะ',
      motion: 'ขอยาแก้เมารถ/เมาเรือหน่อยครับ/ค่ะ',
      wound: 'ฉันมีแผล ขอยาฆ่าเชื้อและพลาสเตอร์กันน้ำครับ/ค่ะ',
      noAllergy: 'ไม่แพ้ยาครับ/ค่ะ',
      noDrowsy: 'ขอชนิดไม่ง่วงนะครับ/คะ',
      notPreg: 'ไม่ได้ตั้งครรภ์ค่ะ',
    },
    CN: {
      lang: '중국어 간체',
      stomach: '我肚子疼而且拉肚子，请给我肠胃药或止泻药。',
      fever: '我发烧感冒了，请给我退烧药或感冒药。',
      headache: '我头痛，请给我止痛药。',
      allergy: '我过敏了，请给我抗过敏药。',
      motion: '请给我晕车药。',
      wound: '我受伤了，请给我消毒液和防水创可贴。',
      noAllergy: '我没有药物过敏。',
      noDrowsy: '请给我不嗜睡的药。',
      notPreg: '我没有怀孕。',
    },
    EN: {
      lang: '영어 (홍콩·싱가포르·필리핀·글로벌)',
      stomach: 'I have a stomachache and diarrhea. Please recommend OTC medicine.',
      fever: 'I have a fever and cold symptoms. Please recommend fever/cold medicine.',
      headache: 'I have a headache. Please recommend pain relief medicine.',
      allergy: 'I have allergy / hives symptoms. Please recommend an antihistamine.',
      motion: 'Please recommend motion sickness medicine.',
      wound: 'I have a minor cut/wound. Please give me antiseptic and waterproof bandages.',
      noAllergy: 'I have NO known drug allergies.',
      noDrowsy: 'Non-drowsy formula preferred, please.',
      notPreg: 'Not pregnant.',
    },
  };

  function openSosBlackboxModal(defaultTab = 'flight', ccOverride = '') {
    let tab = defaultTab; // flight | bag | pharm
    let route = 'intl';
    let delay = '4h';
    let cause = 'airline';
    const planCc = ccOverride || (S.plan?.meta?.tp === 'ovs' && OVS_INFO[S.plan.meta.id]?.cc) || 'JP';
    let pCc = PHARMACY_TEXT[planCc] ? planCc : 'EN';
    let pSym = 'stomach';
    const pFlags = { noAllergy: true, noDrowsy: true, notPreg: false };

    const renderBody = () => {
      const tabBar = `
        <div class="chip-strip" style="margin-bottom:10px;">
          <button type="button" class="chip brand ${tab === 'flight' ? 'active' : ''}" data-sostab="flight" style="font-size:11px;padding:5px 9px;">✈️ 지연·결항 보상</button>
          <button type="button" class="chip brand ${tab === 'bag' ? 'active' : ''}" data-sostab="bag" style="font-size:11px;padding:5px 9px;">🧳 수하물 PIR</button>
          <button type="button" class="chip brand ${tab === 'pharm' ? 'active' : ''}" data-sostab="pharm" style="font-size:11px;padding:5px 9px;">💊 약국 증상 카드</button>
        </div>
      `;

      if (tab === 'flight') {
        const res = evaluateFlightClaim({ route, delay, cause });
        return tabBar + `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div>
              <div class="sos-lbl">1. 노선 구분</div>
              <div class="chip-strip">
                <button type="button" class="chip ${route === 'dom' ? 'brand active' : ''}" data-sos-route="dom" style="font-size:11px;padding:4px 9px;">국내선</button>
                <button type="button" class="chip ${route === 'intl' ? 'brand active' : ''}" data-sos-route="intl" style="font-size:11px;padding:4px 9px;">국제선 (아시아·미주)</button>
                <button type="button" class="chip ${route === 'eu' ? 'brand active' : ''}" data-sos-route="eu" style="font-size:11px;padding:4px 9px;">유럽 (EU261)</button>
              </div>
            </div>
            <div>
              <div class="sos-lbl">2. 지연 시간 / 결항</div>
              <div class="chip-strip">
                ${[['1h', '1~2h'], ['2h', '2~3h'], ['3h', '3~4h'], ['4h', '4~12h'], ['cancel', '12h+·결항']].map(([k, l]) => `<button type="button" class="chip ${delay === k ? 'brand active' : ''}" data-sos-delay="${k}" style="font-size:11px;padding:4px 8px;">${l}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="sos-lbl">3. 지연·결항 사유</div>
              <div class="chip-strip">
                <button type="button" class="chip ${cause === 'airline' ? 'brand active' : ''}" data-sos-cause="airline" style="font-size:11px;padding:4px 9px;">항공사 귀책 (정비·운항·오버부킹)</button>
                <button type="button" class="chip ${cause === 'weather' ? 'brand active' : ''}" data-sos-cause="weather" style="font-size:11px;padding:4px 9px;">기상·천재지변·관제</button>
              </div>
            </div>
            <div class="sos-result ${res.eligible ? 'is-ok' : 'is-warn'}">
              <div style="font-size:11px;font-weight:800;opacity:.85;">${esc(res.title)}</div>
              <div style="font-size:15px;font-weight:900;margin:4px 0;color:${res.eligible ? '#10b981' : '#f59e0b'};">${esc(res.amount)}</div>
              <div style="font-size:11px;line-height:1.45;color:var(--ink-2);">${res.basis}</div>
              <ul class="sos-steps">${res.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
              <div class="sos-eng-box">
                <div style="font-size:10px;font-weight:800;color:var(--muted);margin-bottom:3px;">🗣️ 카운터 제시 영문 문구</div>
                <div style="font-size:11.5px;font-weight:700;line-height:1.4;">“${esc(res.eng)}”</div>
                <button type="button" class="mini-btn" id="btnCopySosEng" style="margin-top:6px;">📋 영문 문구 복사</button>
              </div>
            </div>
          </div>
        `;
      }

      if (tab === 'bag') {
        const pirEng = 'My checked baggage is missing / damaged. Please file a Property Irregularity Report (PIR) immediately and give me the reference number and copy.';
        return tabBar + `
          <div class="sos-pir-alert">
            <div style="font-size:15px;font-weight:900;">🚨 절대 세관(입국장) 밖으로 나가지 마세요!</div>
            <div style="font-size:11.5px;margin-top:3px;opacity:.92;">세관을 통과한 뒤 신고하면 항공사가 공항 외부 파손으로 간주해 보상을 거부하는 경우가 많습니다.</div>
          </div>
          <ol class="sos-pir-steps">
            <li><strong>수하물 수취대(Baggage Claim) 옆 항공사 사무소</strong>로 즉시 이동</li>
            <li><strong>수하물 태그(Baggage Tag) + 탑승권 + 여권</strong> 제시 후 <strong>PIR(수하물 사고 보고서) 접수번호</strong> 수령</li>
            <li>파손 부위는 <strong>현장 조명 아래 사진·영상</strong> 촬영 (지연 시 긴급 생필품 영수증 보관 → 몬트리올 협약 실손 청구)</li>
          </ol>
          <div class="sos-eng-box" style="margin-top:10px;">
            <div style="font-size:10px;font-weight:800;color:var(--muted);margin-bottom:3px;">🗣️ 수하물 데스크 바로 보여주기</div>
            <div style="font-size:13px;font-weight:800;line-height:1.45;">“${pirEng}”</div>
            <button type="button" class="mini-btn" id="btnCopyPirEng" style="margin-top:6px;">📋 PIR 요청 영문 복사</button>
          </div>
          <div class="notice" style="margin-top:10px;font-size:11px;">
            <strong>🛂 여권 분실 · 긴급 영사 도움 (24시간):</strong> 외교부 영사콜센터 <strong>+82-2-3210-0404</strong> (여권 사본·증명사진 2매 준비 시 긴급여권 당일~익일 발급)
          </div>
        `;
      }

      const pt = PHARMACY_TEXT[pCc] || PHARMACY_TEXT.EN;
      const symObj = PHARMACY_SYMS.find((x) => x.k === pSym) || PHARMACY_SYMS[0];
      const extraLines = [];
      if (pFlags.noAllergy) extraLines.push(pt.noAllergy);
      if (pFlags.noDrowsy) extraLines.push(pt.noDrowsy);
      if (pFlags.notPreg) extraLines.push(pt.notPreg);

      return tabBar + `
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
          ${[['JP', '🇯🇵 일본'], ['TW', '🇹🇼 대만'], ['VN', '🇻🇳 베트남'], ['TH', '🇹🇭 태국'], ['CN', '🇨🇳 중국'], ['EN', '🌐 영어']].map(([k, l]) => `<button type="button" class="chip ${pCc === k ? 'brand active' : ''}" data-pcc="${k}" style="font-size:10.5px;padding:4px 8px;">${l}</button>`).join('')}
        </div>
        <div class="sos-sym-grid">
          ${PHARMACY_SYMS.map((s) => `<button type="button" class="sos-sym-btn ${pSym === s.k ? 'active' : ''}" data-psym="${s.k}"><span>${s.ico}</span><small>${s.lbl}</small></button>`).join('')}
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin:8px 0;">
          <button type="button" class="tco-toggle ${pFlags.noAllergy ? 'on' : ''}" data-pflag="noAllergy">${pFlags.noAllergy ? '✓ ' : ''}알레르기 없음</button>
          <button type="button" class="tco-toggle ${pFlags.noDrowsy ? 'on' : ''}" data-pflag="noDrowsy">${pFlags.noDrowsy ? '✓ ' : ''}졸리지 않은 약</button>
          <button type="button" class="tco-toggle ${pFlags.notPreg ? 'on' : ''}" data-pflag="notPreg">${pFlags.notPreg ? '✓ ' : ''}임신 중 아님</button>
        </div>
        <div class="taxi-screen" style="border-color:#10b981;padding:16px 12px;">
          <div class="taxi-lang-badge" style="background:rgba(16,185,129,.22);color:#a7f3d0;">💊 약사님께 화면을 보여주세요 (${esc(pt.lang)} · 오프라인)</div>
          <div class="taxi-dest" style="font-size:21px;margin:10px 0;">${esc(pt[pSym])}</div>
          ${extraLines.length ? `<div style="font-size:13px;font-weight:700;color:#fde68a;line-height:1.45;margin-top:6px;">${extraLines.map((x) => `• ${esc(x)}`).join('<br>')}</div>` : ''}
          <div class="taxi-read" style="color:rgba(255,255,255,.78);">참고 성분·일반약: ${esc(symObj.otc)}<br><small>※ 반드시 현지 약사 상담·복용량 확인 후 복용하세요.</small></div>
        </div>
      `;
    };

    const bind = () => {
      $('#modalBody').querySelectorAll('[data-sostab]').forEach((b) => {
        b.onclick = () => { tab = b.dataset.sostab; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-sos-route]').forEach((b) => {
        b.onclick = () => { route = b.dataset.sosRoute; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-sos-delay]').forEach((b) => {
        b.onclick = () => { delay = b.dataset.sosDelay; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-sos-cause]').forEach((b) => {
        b.onclick = () => { cause = b.dataset.sosCause; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-pcc]').forEach((b) => {
        b.onclick = () => { pCc = b.dataset.pcc; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-psym]').forEach((b) => {
        b.onclick = () => { pSym = b.dataset.psym; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      $('#modalBody').querySelectorAll('[data-pflag]').forEach((b) => {
        b.onclick = () => { pFlags[b.dataset.pflag] = !pFlags[b.dataset.pflag]; $('#modalBody').innerHTML = renderBody(); bind(); };
      });
      const cp1 = $('#btnCopySosEng');
      if (cp1) {
        cp1.onclick = () => {
          const eng = evaluateFlightClaim({ route, delay, cause }).eng;
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(eng).then(() => showToast('영문 문구를 복사했습니다')).catch(() => {});
        };
      }
      const cp2 = $('#btnCopyPirEng');
      if (cp2) {
        cp2.onclick = () => {
          const pir = 'My checked baggage is missing / damaged. Please file a Property Irregularity Report (PIR) immediately and give me the reference number and copy.';
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pir).then(() => showToast('PIR 요청 문구를 복사했습니다')).catch(() => {});
        };
      }
    };

    openModal('🛡️ 3초 돌발 리스크 블랙박스 (오프라인)', renderBody());
    bind();
  }

  /* =========================================================================
     14. GLOBAL SHELL LISTENERS & INIT
     ========================================================================= */
  $('#fxBar').onclick = () => openFxModal();
  $('#fxBar').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFxModal(); } };
  $('#btnHomeLogo').onclick = () => { closeDetail(); S.tab = 'explore'; renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  $('#btnOpenSearch').onclick = (e) => openSearchSheet(e.target.closest('#pillTag') ? 'date' : 'search');
  $('#btnThemeToggle').onclick = () => { S.themeMode = S.themeMode === 'dark' ? 'light' : 'dark'; persist(); applyTheme(); };
  $('#btnShareApp').onclick = () => openShareModal();
  $('#btnSavedQuick').onclick = () => { closeDetail(); S.tab = 'tools'; S.toolsSub = 'saved'; persist(); renderAll(); };
  $('#btnCloseModal').onclick = () => closeModal();
  $('#modalBackdrop').onclick = (e) => { if (e.target === $('#modalBackdrop')) closeModal(); };
  $('#btnClearCompare').onclick = () => { S.compare = []; persist(); renderAll(); };
  $('#btnOpenCompare').onclick = () => openModal(`여행지 비교 (${fmtMonthKo(S.month)})`, `<div style="overflow-x:auto;">${renderCompareTableHtml()}</div>`);

  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.onclick = () => {
      closeDetail();
      S.tab = b.dataset.tab;
      if (S.tab === 'plan') {
        const ps = (S.plan && S.plan.meta && S.plan.meta.date) || S.plan?.date || '';
        const today = getTodayKstStr();
        const pdays = Math.max(S.plan?.days || 1, 1);
        const diff = ps ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${ps}T00:00:00Z`)) / 86400000) : -1;
        if (ps && diff >= 0 && diff < pdays) {
          S.activePlanDay = diff + 1;
          S.planExpandedId = S.activePlanId;
        } else {
          S.planExpandedId = null;
        }
        S.planView = 'detail';
      }
      renderMain();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });

  window.addEventListener('popstate', () => {
    if (_pendingBacks > 0) {
      _pendingBacks--;
      return;
    }
    if ($('#modalBackdrop').classList.contains('open')) {
      closeModal();
    } else if (S.detail) {
      closeDetail(true);
    }
  });

  // Boot
  checkShareHash();
  applyTheme();
  renderFxTicker();
  renderAll();
  fetchLiveFx();
  if (!(location.hash || '').startsWith('#share=') && !(location.hash || '').startsWith('#match=')) {
    try {
      if (sessionStorage.getItem('tg_ob_done') !== '1') openOnboard('gate');
    } catch (_) { openOnboard('gate'); }
  }
})();
