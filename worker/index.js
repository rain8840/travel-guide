/**
 * Travel Guide Live Travel API Proxy (Cloudflare Worker — Free Tier: 100k req/day)
 * Wraps ALL travel-relevant SerpApi engines with:
 *  - Secret API key isolation (env.SERPAPI_KEY — never exposed to browser/GitHub)
 *  - Strict CORS allowlist (rain8840.github.io + local dev) + X-TG-Cache exposure
 *  - Strict input validation & privacy scrubbing (no emails / no reviewer names)
 *  - Tiered shared edge caching (saves SerpApi 250/mo free quota across devices)
 *
 * 한도를 쓰는 조회(flights·hotels·hotel-detail·explore·places·events·reviews)는 X-TG-Key 열쇠가 있는 자동 수집만 부를 수 있다 (비밀값 BATCH_KEY)
 * 여행 방은 Durable Object(env.ROOMS)에 방 하나씩 따로 저장한다
 *
 * Endpoints:
 *  - GET /health        (0 credits) Status, hasKey, cacheTtlSec, active endpoints
 *  - GET /account       (0 credits) Monthly limit, used, left, nextReset
 *  - GET /flights       (6h cache)  Google Flights round-trip (dep, arr, d1, d2, pax, nonstop)
 *  - GET /hotels        (6h cache)  Google Hotels search (q, d1, d2, pax, sort, cls)
 *  - GET /hotel-detail  (6h cache)  Google Hotels OTA price comparison (token, d1, d2, pax)
 *  - GET /explore       (12h cache) Google Travel Explore — 20~40 cities in 1 credit! (dep, month, dur | d1, d2)
 *  - GET /places        (24h cache) Google Maps restaurants/cafes/spots/parking (q, ll)
 *  - GET /events        (12h cache) Google Events local festivals/concerts/exhibitions (q, when)
 *  - GET /reviews       (24h cache) Google Maps latest anonymized reviews (dataId, sort)
 *
 * Deploy:
 *  Paste this file in Cloudflare Dashboard -> Workers -> travel-guide-live -> Edit code -> Deploy
 *  (Ensure Secret `SERPAPI_KEY` is set under Settings -> Variables and Secrets.)
 */

const CACHE_TTL_SEC = 21600;       // 6 hours — flights, hotels, hotel-detail
const EXPLORE_TTL_SEC = 43200;     // 12 hours — google_travel_explore & google_events
const PLACES_TTL_SEC = 86400;      // 24 hours — google_maps places & reviews
const EMPTY_CACHE_TTL_SEC = 10800; // 3 hours — valid empty results (e.g. seasonal no-flight routes)
const XOTELO_TTL_SEC = 10800;      // 3 hours — Xotelo free multi-OTA rates (0 SerpApi credits)
const YEOGI_TTL_SEC = 900;         // 15 min — Yeogi direct detail page (0 SerpApi credits)
const SERP_BASE = 'https://serpapi.com/search.json';
const ENDPOINTS = ['flights', 'hotels', 'hotel-detail', 'explore', 'places', 'events', 'reviews'];
const FREE_ENDPOINTS = ['xotelo', 'yeogi', 'room', 'watch', 'resolve-link', 'translate'];
const ROOM_KEEP_MS = 180 * 86400000; // 마지막으로 쓴 날부터 6개월 뒤 방을 지운다
const PAID = new Set(['/flights', '/hotels', '/hotel-detail', '/explore', '/places', '/events', '/reviews']); // 월 250회 한도를 쓰는 조회
const WATCH_TTL_SEC = 60 * 24 * 3600; // 60 days for Sniper Watchlist
const ROOM_MAX_BYTES = 180000;

function isValidRoomId(id) { return /^[a-z0-9]{6,16}$/.test(String(id || '')); }
function makeRoomId() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint8Array(8);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => chars[b % chars.length]).join('');
}
function cleanStr(v, max = 60) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
}
function cleanUid(v) {
  return String(v || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
}
function sanitizeCandidates(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 8).map((c, idx) => ({
    id: cleanStr(c?.id || `c${idx}`, 32) || `c${idx}`,
    tp: c?.tp === 'dom' ? 'dom' : 'ovs',
    code: cleanStr(c?.code || c?.id || '', 24),
    name: cleanStr(c?.name || '', 40),
    sub: cleanStr(c?.sub || '', 60),
    flag: cleanStr(c?.flag || '', 8),
    tag: cleanStr(c?.tag || '', 28),
    d1: isIsoDate(c?.d1) ? c.d1 : '',
    d2: isIsoDate(c?.d2) ? c.d2 : '',
    nights: Math.min(14, Math.max(1, Math.round(Number(c?.nights) || 3))),
    leave: Math.min(14, Math.max(0, Math.round(Number(c?.leave) || 0))),
    totalPerPax: Math.max(0, Math.round(Number(c?.totalPerPax) || 0)),
    flightPerPax: Math.max(0, Math.round(Number(c?.flightPerPax) || 0)),
    stayPerPax: Math.max(0, Math.round(Number(c?.stayPerPax) || 0)),
    weather: cleanStr(c?.weather || '', 30),
    ttang: Boolean(c?.ttang),
    seats: Math.max(0, Math.round(Number(c?.seats) || 0)),
    url: safeHttp(c?.url || ''),
  })).filter((c) => c.name);
}
function sanitizeRoles(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 20).map((r, idx) => ({
    id: cleanStr(r?.id || `r${idx}`, 24) || `r${idx}`,
    title: cleanStr(r?.title || '', 50),
    owner: cleanStr(r?.owner || '', 20),
    done: Boolean(r?.done),
    cancelBy: isIsoDate(r?.cancelBy) ? r.cancelBy : '',
    note: cleanStr(r?.note || '', 80),
  })).filter((r) => r.title);
}
function sanitizeShares(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const out = {};
  let cnt = 0;
  for (const [k, v] of Object.entries(obj)) {
    const mk = cleanStr(k, 20);
    const nv = Math.max(0, Math.round(Number(v) || 0));
    if (mk && nv > 0 && cnt < 12) { out[mk] = nv; cnt++; }
  }
  return cnt ? out : null;
}
function sanitizeExpenses(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 150).map((e, idx) => ({
    id: cleanStr(e?.id || `e${idx}`, 32) || `e${idx}`,
    title: cleanStr(e?.title || '', 44),
    amount: Math.max(0, Number(e?.amount) || 0),
    curr: cleanStr(e?.curr || 'KRW', 6).toUpperCase() || 'KRW',
    payer: cleanStr(e?.payer || '', 20),
    source: e?.source === 'pool' ? 'pool' : 'personal',
    splitType: e?.splitType === 'custom' ? 'custom' : 'equal',
    participants: Array.isArray(e?.participants) ? e.participants.slice(0, 12).map((p) => cleanStr(p, 20)).filter(Boolean) : [],
    shares: sanitizeShares(e?.shares),
    createdBy: cleanStr(e?.createdBy || e?.payer || '', 20),
    createdByUid: cleanUid(e?.createdByUid || ''),
    at: Number(e?.at) || Date.now(),
  })).filter((e) => e.title && e.amount > 0);
}
function sanitizeDeposits(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 60).map((d, idx) => ({
    id: cleanStr(d?.id || `dep${idx}`, 32) || `dep${idx}`,
    member: cleanStr(d?.member || '', 20),
    amount: Math.max(0, Math.round(Number(d?.amount) || 0)),
    note: cleanStr(d?.note || '', 40),
    createdByUid: cleanUid(d?.createdByUid || ''),
    at: Number(d?.at) || Date.now(),
  })).filter((d) => d.member && d.amount > 0);
}
function sanitizeVouchers(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 24).map((v, idx) => ({
    id: cleanStr(v?.id || `v${idx}`, 24) || `v${idx}`,
    title: cleanStr(v?.title || '', 48),
    code: cleanStr(v?.code || '', 48),
    url: safeHttp(v?.url || ''),
    note: cleanStr(v?.note || '', 90),
    by: cleanStr(v?.by || '', 20),
    createdByUid: cleanUid(v?.createdByUid || ''),
  })).filter((v) => v.title);
}
function sanitizePlan(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.items)) return null;
  const items = p.items.slice(0, 90).map((it, idx) => ({
    id: cleanStr(it?.id || `pi_${idx}`, 36) || `pi_${idx}`,
    day: Math.min(14, Math.max(1, Math.round(Number(it?.day) || 1))),
    time: cleanStr(it?.time || '', 12),
    cat: ['act', 'food', 'stay', 'flight'].includes(it?.cat) ? it.cat : 'act',
    name: cleanStr(it?.name || '', 90),
    note: cleanStr(it?.note || '', 160),
    cost: Math.max(0, Math.round(Number(it?.cost) || 0)),
    done: Boolean(it?.done),
    mapUrl: safeHttp(it?.mapUrl || ''),
    bookRef: cleanStr(it?.bookRef || '', 40),
    bookUrl: safeHttp(it?.bookUrl || ''),
    menu: cleanStr(it?.menu || '', 60),
    _rainSwap: Boolean(it?._rainSwap),
  })).filter((it) => it.name);
  return {
    title: cleanStr(p.title || '우리 여행 일정', 60),
    days: Math.min(14, Math.max(1, Math.round(Number(p.days) || 3))),
    date: isIsoDate(p.date) ? p.date : '',
    meta: (p.meta && typeof p.meta === 'object') ? {
      tp: p.meta.tp === 'dom' ? 'dom' : 'ovs',
      id: cleanStr(p.meta.id || '', 24),
      date: isIsoDate(p.meta.date) ? p.meta.date : '',
      nights: Math.min(14, Math.max(1, Math.round(Number(p.meta.nights) || 3))),
      pax: Math.min(12, Math.max(1, Math.round(Number(p.meta.pax) || 2))),
      style: cleanStr(p.meta.style || 'value', 16),
      stays: Array.isArray(p.meta.stays) ? p.meta.stays.slice(0, 3) : [],
    } : null,
    items,
  };
}
function sanitizePlanPoll(pp) {
  if (!pp || typeof pp !== 'object' || !Array.isArray(pp.slots)) return null;
  const slots = pp.slots.slice(0, 48).map((s, si) => {
    const opts = (Array.isArray(s?.options) ? s.options : []).slice(0, 6).map((o, oi) => ({
      id: cleanStr(o?.id || `o${oi}`, 20) || `o${oi}`,
      name: cleanStr(o?.name || '', 68),
      sub: cleanStr(o?.sub || '', 90),
      area: cleanStr(o?.area || '', 28),
      cost: Math.max(0, Math.round(Number(o?.cost) || 0)),
      lat: (typeof o?.lat === 'number' && Number.isFinite(o.lat)) ? Math.round(o.lat * 1e5) / 1e5 : null,
      lng: (typeof o?.lng === 'number' && Number.isFinite(o.lng)) ? Math.round(o.lng * 1e5) / 1e5 : null,
      url: safeHttp(o?.url || ''),
      note: cleanStr(o?.note || '', 120),
      tip: cleanStr(o?.tip || '', 120),
      menu: cleanStr(o?.menu || '', 60),
      modeKey: cleanStr(o?.modeKey || '', 20),
      distTxt: cleanStr(o?.distTxt || '', 32),
      isOrig: Boolean(o?.isOrig),
    })).filter((o) => o.name);
    const votes = {};
    if (s?.votes && typeof s.votes === 'object') {
      for (const [ok, arr] of Object.entries(s.votes)) {
        if (Array.isArray(arr)) votes[cleanStr(ok, 20)] = [...new Set(arr.map((m) => cleanStr(m, 16)).filter(Boolean))].slice(0, 12);
      }
    }
    return {
      id: cleanStr(s?.id || `sl_${si}`, 28) || `sl_${si}`,
      day: Math.min(14, Math.max(0, Math.round(Number(s?.day) || 0))),
      cat: ['stay', 'food', 'transit', 'act'].includes(s?.cat) ? s.cat : 'act',
      label: cleanStr(s?.label || '', 44),
      origTime: cleanStr(s?.origTime || '', 10),
      options: opts,
      votes,
      pickedId: cleanStr(s?.pickedId || (opts[0]?.id || ''), 20),
    };
  }).filter((s) => s.options.length > 0);
  if (!slots.length) return null;
  return {
    id: cleanStr(pp.id || `pp_${Date.now().toString(36).slice(-5)}`, 28),
    title: cleanStr(pp.title || '우리 여행 일정 투표', 56),
    tp: pp.tp === 'dom' ? 'dom' : 'ovs',
    cityId: cleanStr(pp.cityId || '', 24),
    date: isIsoDate(pp.date) ? pp.date : '',
    nights: Math.min(14, Math.max(1, Math.round(Number(pp.nights) || 3))),
    pax: Math.min(12, Math.max(1, Math.round(Number(pp.pax) || 2))),
    anchorLabel: cleanStr(pp.anchorLabel || '', 64),
    reachDesc: cleanStr(pp.reachDesc || '', 64),
    uploadedBy: cleanStr(pp.uploadedBy || '나', 16),
    uploadedAt: Number(pp.uploadedAt) || Date.now(),
    finalized: Boolean(pp.finalized),
    routeSummary: cleanStr(pp.routeSummary || '', 140),
    passVerdict: (pp.passVerdict && typeof pp.passVerdict === 'object') ? {
      recommend: cleanStr(pp.passVerdict.recommend || '', 24),
      passName: cleanStr(pp.passVerdict.passName || '', 44),
      passKrw: Math.max(0, Math.round(Number(pp.passVerdict.passKrw) || 0)),
      singleKrw: Math.max(0, Math.round(Number(pp.passVerdict.singleKrw) || 0)),
      diffKrw: Math.round(Number(pp.passVerdict.diffKrw) || 0),
      cashKrw: Math.max(0, Math.round(Number(pp.passVerdict.cashKrw) || 0)),
      summary: cleanStr(pp.passVerdict.summary || '', 140),
    } : null,
    slots,
  };
}
function defaultRolesFor(cand) {
  const isDom = cand && cand.tp === 'dom';
  return [
    { id: 'r_air', title: isDom ? '✈️ 항공·KTX·교통 예매' : '✈️ 왕복 항공권 발권', owner: '각자', done: false, cancelBy: '', note: '' },
    { id: 'r_stay', title: '🏨 숙소 예약 (무료취소 확인)', owner: '', done: false, cancelBy: '', note: '' },
    { id: 'r_net', title: isDom ? '🚗 렌터카·주차 예약' : '📱 유심·eSIM / 공항철도', owner: '', done: false, cancelBy: '', note: '' },
    { id: 'r_food', title: '🍽️ 대표 맛집·액티비티 예약', owner: '', done: false, cancelBy: '', note: '' },
  ];
}
function applyRoomAction(room, body) {
  const act = cleanStr(body?.action || '', 24);
  const uid = cleanUid(body?.uid || '');
  room.members = Array.isArray(room.members) ? room.members : [];
  room.uids = (room.uids && typeof room.uids === 'object') ? room.uids : {};
  room.treasurer = cleanStr(room.treasurer || room.host || '나', 16);
  room.votes = (room.votes && typeof room.votes === 'object') ? room.votes : {};
  room.roles = Array.isArray(room.roles) ? room.roles : [];
  room.pace = (room.pace && typeof room.pace === 'object') ? room.pace : {};
  room.expenses = Array.isArray(room.expenses) ? room.expenses : [];
  room.deposits = Array.isArray(room.deposits) ? room.deposits : [];
  room.shopList = Array.isArray(room.shopList) ? room.shopList : [];
  room.accounts = (room.accounts && typeof room.accounts === 'object') ? room.accounts : {};
  room.chat = Array.isArray(room.chat) ? room.chat : [];
  room.unavail = (room.unavail && typeof room.unavail === 'object') ? room.unavail : {};
  room.diet = (room.diet && typeof room.diet === 'object') ? room.diet : {};
  room.vouchers = Array.isArray(room.vouchers) ? room.vouchers : [];

  const isTreasurer = Boolean(
    (uid && room.uids[room.treasurer] && room.uids[room.treasurer] === uid)
    || (uid && room.uids[room.host] && room.uids[room.host] === uid)
    || (!room.uids[room.treasurer] && cleanStr(body?.member || '', 16) === room.treasurer)
  );
  const ensureMember = (name) => {
    const m = cleanStr(name, 16);
    if (!m) return '';
    // If this device's UID was previously registered under placeholder '나', cleanly rename '나' -> m
    if (uid && m !== '나' && room.uids['나'] === uid && !room.uids[m]) {
      room.members = room.members.map((x) => (x === '나' ? m : x));
      room.members = [...new Set(room.members)];
      delete room.uids['나'];
      room.uids[m] = uid;
      if (room.host === '나') room.host = m;
      if (room.treasurer === '나') room.treasurer = m;
      room.expenses.forEach((e) => {
        if (e.payer === '나') e.payer = m;
        if (e.createdBy === '나') e.createdBy = m;
        if (Array.isArray(e.participants)) e.participants = [...new Set(e.participants.map((p) => (p === '나' ? m : p)))];
      });
      room.deposits.forEach((d) => { if (d.member === '나') d.member = m; });
      room.chat.forEach((c) => { if (c.member === '나' && c.uid === uid) c.member = m; });
      return m;
    }
    if (!room.members.includes(m) && room.members.length < 12) room.members.push(m);
    if (uid && !room.uids[m]) room.uids[m] = uid;
    return m;
  };

  if (act === 'join') {
    ensureMember(body.member);
  } else if (act === 'set_treasurer') {
    const m = ensureMember(body.member);
    if (m && isTreasurer) room.treasurer = m;
  } else if (act === 'vote') {
    const m = ensureMember(body.member);
    const cid = cleanStr(body.candId, 32);
    const ch = ['up', 'veto', 'none'].includes(body.choice) ? body.choice : 'none';
    if (m && cid) {
      if (!room.votes[cid] || typeof room.votes[cid] !== 'object') room.votes[cid] = {};
      if (ch === 'none') delete room.votes[cid][m];
      else room.votes[cid][m] = ch;
    }
  } else if (act === 'add_cand') {
    const c = sanitizeCandidates([body.cand])[0];
    if (c) {
      room.candidates = (room.candidates || []).filter((x) => x.id !== c.id);
      room.candidates.push(c);
      if (room.candidates.length > 8) room.candidates = room.candidates.slice(-8);
    }
  } else if (act === 'lock') {
    const cid = cleanStr(body.candId, 32);
    room.lockedId = cid || '';
    const picked = (room.candidates || []).find((c) => c.id === cid) || null;
    if (picked && !room.roles.length) room.roles = defaultRolesFor(picked);
  } else if (act === 'role') {
    const rid = cleanStr(body.roleId, 24);
    const row = room.roles.find((r) => r.id === rid);
    if (row) {
      if (body.owner !== undefined) {
        const own = cleanStr(body.owner, 20);
        row.owner = own;
        if (own && own !== '각자') ensureMember(own);
      }
      if (body.done !== undefined) row.done = Boolean(body.done);
      if (body.cancelBy !== undefined) row.cancelBy = isIsoDate(body.cancelBy) ? body.cancelBy : '';
      if (body.note !== undefined) row.note = cleanStr(body.note, 80);
    }
  } else if (act === 'add_role') {
    const title = cleanStr(body.title, 50);
    if (title && room.roles.length < 20) {
      room.roles.push({
        id: 'r_' + Date.now().toString(36).slice(-5),
        title,
        owner: cleanStr(body.owner || '', 20),
        done: false,
        cancelBy: isIsoDate(body.cancelBy) ? body.cancelBy : '',
        note: cleanStr(body.note || '', 80),
      });
    }
  } else if (act === 'del_role') {
    const rid = cleanStr(body.roleId, 24);
    room.roles = room.roles.filter((r) => r.id !== rid);
  } else if (act === 'pace') {
    const m = ensureMember(body.member);
    if (m) {
      room.pace[m] = {
        wake: body.wake === 'late' ? 'late' : 'early',
        walk: body.walk === 'chill' ? 'chill' : 'walk',
        focus: body.focus === 'spot' ? 'spot' : 'food',
      };
    }
  } else if (act === 'unavail') {
    const m = ensureMember(body.member);
    if (m && Array.isArray(body.dates)) {
      room.unavail[m] = [...new Set(body.dates.filter(isIsoDate))].sort().slice(0, 45);
    }
  } else if (act === 'diet') {
    const m = ensureMember(body.member);
    if (m && Array.isArray(body.flags)) {
      room.diet[m] = [...new Set(body.flags.map((f) => cleanStr(f, 24)).filter(Boolean))].slice(0, 10);
    }
  } else if (act === 'chat') {
    const m = ensureMember(body.member);
    const text = cleanStr(body.text, 240);
    const cid = /^ch_[a-z0-9]{6,12}_[a-z0-9]{3,8}$/.test(String(body.cid || '')) ? body.cid : ''; // 응답을 못 받아 다시 보낸 글은 한 번만
    if (m && text && !(cid && room.chat.some((c) => c.id === cid))) {
      room.chat.push({
        id: cid || 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        member: m,
        uid,
        text,
        kind: cleanStr(body.kind || 'msg', 16),
        at: Date.now(),
      });
      if (room.chat.length > 80) room.chat = room.chat.slice(-80);
    }
  } else if (act === 'del_chat') {
    const cid = cleanStr(body.chatId, 36);
    room.chat = room.chat.filter((c) => !(c.id === cid && (!c.uid || c.uid === uid || isTreasurer)));
  } else if (act === 'anon_ping') {
    const kind = ['rest', 'hungry', 'budget'].includes(body.kind) ? body.kind : 'rest';
    room.anonPing = { kind, at: Date.now() };
  } else if (act === 'meetup') {
    if (body.clear) {
      room.meetup = null;
    } else {
      const m = ensureMember(body.member);
      const place = cleanStr(body.place, 60);
      if (place) {
        room.meetup = {
          place,
          time: cleanStr(body.time || '', 16),
          mapUrl: safeHttp(body.mapUrl || ''),
          by: m || '나',
          statuses: { [m || '나']: 'arrived' },
          at: Date.now(),
        };
      }
    }
  } else if (act === 'meetup_status') {
    const m = ensureMember(body.member);
    const st = ['going', 'browsing', 'arrived'].includes(body.status) ? body.status : 'going';
    if (m && room.meetup) {
      room.meetup.statuses = room.meetup.statuses || {};
      room.meetup.statuses[m] = st;
    }
  } else if (act === 'add_voucher') {
    const v = sanitizeVouchers([{ ...body.voucher, createdByUid: uid }])[0];
    if (v && room.vouchers.length < 24) {
      room.vouchers = room.vouchers.filter((x) => x.id !== v.id);
      room.vouchers.push(v);
    }
  } else if (act === 'del_voucher') {
    const vid = cleanStr(body.voucherId, 24);
    room.vouchers = room.vouchers.filter((v) => !(v.id === vid && (!v.createdByUid || v.createdByUid === uid || isTreasurer)));
  } else if (act === 'add_exp') {
    const exp = sanitizeExpenses([{ ...body.exp, createdByUid: uid || body.exp?.createdByUid }])[0];
    if (exp) {
      if (exp.payer && exp.source !== 'pool') ensureMember(exp.payer);
      const exIdx = room.expenses.findIndex((x) => x.id === exp.id);
      if (exIdx >= 0) {
        const prev = room.expenses[exIdx];
        if (!prev.createdByUid || prev.createdByUid === uid || isTreasurer) {
          room.expenses[exIdx] = { ...exp, createdByUid: prev.createdByUid || exp.createdByUid };
        }
      } else if (room.expenses.length < 150) {
        room.expenses.push(exp);
      }
    }
  } else if (act === 'del_exp') {
    const eid = cleanStr(body.expId, 32);
    room.expenses = room.expenses.filter((x) => !(x.id === eid && (!x.createdByUid || x.createdByUid === uid || isTreasurer)));
  } else if (act === 'add_deposit') {
    const dep = sanitizeDeposits([{ ...body.deposit, createdByUid: uid }])[0];
    if (dep && room.deposits.length < 60) {
      ensureMember(dep.member);
      room.deposits = room.deposits.filter((x) => x.id !== dep.id);
      room.deposits.push(dep);
    }
  } else if (act === 'batch_deposit') {
    const deps = sanitizeDeposits(Array.isArray(body.deposits) ? body.deposits.slice(0, 12).map((d) => ({ ...d, createdByUid: uid })) : []);
    for (const dep of deps) {
      if (room.deposits.length >= 60) break;
      ensureMember(dep.member);
      room.deposits = room.deposits.filter((x) => x.id !== dep.id);
      room.deposits.push(dep);
    }
  } else if (act === 'del_deposit') {
    const did = cleanStr(body.depositId, 32);
    room.deposits = room.deposits.filter((d) => !(d.id === did && (!d.createdByUid || d.createdByUid === uid || isTreasurer)));
  } else if (act === 'toggle_settled') {
    room.settledTransfers = (room.settledTransfers && typeof room.settledTransfers === 'object') ? room.settledTransfers : {};
    const sk = cleanStr(body.key || '', 48);
    if (sk) {
      if (body.settled) room.settledTransfers[sk] = Date.now();
      else delete room.settledTransfers[sk];
    }
  } else if (act === 'reset_split') {
    if (isTreasurer) {
      room.expenses = [];
      room.deposits = [];
      room.settledTransfers = {};
    }
  } else if (act === 'sync_plan') {
    const sp = sanitizePlan(body.plan);
    if (sp) room.plan = sp;
  } else if (act === 'upload_plan_poll') {
    const pp = sanitizePlanPoll(body.planPoll);
    if (pp) {
      room.planPoll = pp;
      const m = ensureMember(body.member || pp.uploadedBy);
      const sp = sanitizePlan(body.plan);
      if (sp) room.plan = sp;
      room.chat.push({
        id: 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        member: m || '나',
        uid,
        text: `📋 [${pp.title}] 일자·항목별 대안 투표(${pp.slots.length}개 항목)를 올렸습니다! 🗳️ 투표 탭에서 골라주세요.`,
        kind: 'poll',
        at: Date.now(),
      });
      if (room.chat.length > 80) room.chat = room.chat.slice(-80);
    }
  } else if (act === 'vote_plan_slot') {
    const m = ensureMember(body.member);
    const sid = cleanStr(body.slotId, 28);
    const oid = cleanStr(body.optId, 20);
    if (m && sid && oid && room.planPoll && Array.isArray(room.planPoll.slots)) {
      const slot = room.planPoll.slots.find((s) => s.id === sid);
      if (slot && slot.options.some((o) => o.id === oid)) {
        slot.votes = slot.votes || {};
        const curList = Array.isArray(slot.votes[oid]) ? slot.votes[oid] : [];
        const wasPicked = curList.includes(m);
        // Single-choice per slot: clear previous vote by this member in this slot
        for (const k of Object.keys(slot.votes)) {
          if (Array.isArray(slot.votes[k])) slot.votes[k] = slot.votes[k].filter((x) => x !== m);
        }
        if (!wasPicked) {
          slot.votes[oid] = [...(slot.votes[oid] || []), m];
        }
      }
    }
  } else if (act === 'pick_plan_slot') {
    const sid = cleanStr(body.slotId, 28);
    const oid = cleanStr(body.optId, 20);
    if (isTreasurer && sid && oid && room.planPoll && Array.isArray(room.planPoll.slots)) {
      const slot = room.planPoll.slots.find((s) => s.id === sid);
      if (slot && slot.options.some((o) => o.id === oid)) {
        slot.pickedId = oid;
      }
    }
  } else if (act === 'add_poll_opt') {
    const m = ensureMember(body.member);
    const sid = cleanStr(body.slotId, 28);
    const rawOpt = body.option || {};
    const nm = cleanStr(rawOpt.name || '', 68);
    if (m && sid && nm && room.planPoll && Array.isArray(room.planPoll.slots)) {
      const slot = room.planPoll.slots.find((s) => s.id === sid);
      if (slot && Array.isArray(slot.options) && slot.options.length < 6) {
        const oid = cleanStr(rawOpt.id || ('u_' + Date.now().toString(36).slice(-5)), 20);
        if (!slot.options.some((o) => o.id === oid)) {
          slot.options.push({
            id: oid,
            name: nm,
            sub: cleanStr(rawOpt.sub || `${m} 링크 추천`, 90),
            area: cleanStr(rawOpt.area || '', 28),
            cost: Math.max(0, Math.round(Number(rawOpt.cost) || 0)),
            lat: (typeof rawOpt.lat === 'number' && Number.isFinite(rawOpt.lat)) ? Math.round(rawOpt.lat * 1e5) / 1e5 : null,
            lng: (typeof rawOpt.lng === 'number' && Number.isFinite(rawOpt.lng)) ? Math.round(rawOpt.lng * 1e5) / 1e5 : null,
            url: safeHttp(rawOpt.url || ''),
            note: cleanStr(rawOpt.note || `${m} 추천 링크`, 120),
            tip: '',
            menu: '',
            modeKey: '',
            distTxt: cleanStr(rawOpt.distTxt || '', 32),
            isOrig: false,
          });
          slot.votes = slot.votes || {};
          for (const k of Object.keys(slot.votes)) {
            if (Array.isArray(slot.votes[k])) slot.votes[k] = slot.votes[k].filter((x) => x !== m);
          }
          slot.votes[oid] = [m];
        }
      }
    }
  } else if (act === 'finalize_plan_poll') {
    if (isTreasurer && room.planPoll) {
      const sp = sanitizePlan(body.plan);
      if (sp) room.plan = sp;
      room.planPoll.finalized = true;
      if (body.routeSummary) room.planPoll.routeSummary = cleanStr(body.routeSummary, 140);
      if (body.passVerdict && typeof body.passVerdict === 'object') {
        room.planPoll.passVerdict = {
          recommend: cleanStr(body.passVerdict.recommend || '', 24),
          passName: cleanStr(body.passVerdict.passName || '', 44),
          passKrw: Math.max(0, Math.round(Number(body.passVerdict.passKrw) || 0)),
          singleKrw: Math.max(0, Math.round(Number(body.passVerdict.singleKrw) || 0)),
          diffKrw: Math.round(Number(body.passVerdict.diffKrw) || 0),
          cashKrw: Math.max(0, Math.round(Number(body.passVerdict.cashKrw) || 0)),
          summary: cleanStr(body.passVerdict.summary || '', 140),
        };
      }
      if (body.picks && typeof body.picks === 'object') {
        room.planPoll.slots.forEach((s) => {
          const p = cleanStr(body.picks[s.id] || '', 20);
          if (p && s.options.some((o) => o.id === p)) s.pickedId = p;
        });
      }
      const m = ensureMember(body.member || room.treasurer);
      room.chat.push({
        id: 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        member: m || room.treasurer,
        uid,
        text: `✅ 총무 최종 확정! ${cleanStr(body.chatSummary || '최적 동선·웨이팅 회피·교통패스 계산 완료', 180)}`,
        kind: 'final',
        at: Date.now(),
      });
      if (room.chat.length > 80) room.chat = room.chat.slice(-80);
    }
  } else if (act === 'food_roulette') {
    const mode = cleanStr(body.mode || body.op || (body.clear ? 'clear' : 'start'), 12);
    if (mode === 'clear' || body.clear) {
      room.foodRoulette = null;
    } else if (mode === 'start' && Array.isArray(body.options)) {
      const m = ensureMember(body.member);
      const opts = body.options.slice(0, 4).map((o, i) => ({
        id: cleanStr(o?.id || `r${i}`, 16),
        name: cleanStr(o?.name || '', 56),
        sub: cleanStr(o?.sub || '', 84),
        area: cleanStr(o?.area || '', 30),
        distTxt: cleanStr(o?.distTxt || '', 32),
        mapUrl: safeHttp(o?.mapUrl || o?.url || ''),
      })).filter((o) => o.name);
      if (opts.length) {
        room.foodRoulette = {
          id: 'fr_' + Date.now().toString(36).slice(-5),
          title: cleanStr(body.title || '🎲 지금 뭐 먹지?', 44),
          by: m || '나',
          options: opts,
          votes: {},
          winnerId: '',
          at: Date.now(),
        };
      }
    } else if (mode === 'vote' && room.foodRoulette) {
      const m = ensureMember(body.member);
      const oid = cleanStr(body.optId, 16);
      if (m && oid && (room.foodRoulette.options || []).some((o) => o.id === oid)) {
        room.foodRoulette.votes = room.foodRoulette.votes || {};
        for (const k of Object.keys(room.foodRoulette.votes)) {
          if (Array.isArray(room.foodRoulette.votes[k])) {
            room.foodRoulette.votes[k] = room.foodRoulette.votes[k].filter((x) => x !== m);
          }
        }
        if (!Array.isArray(room.foodRoulette.votes[oid])) room.foodRoulette.votes[oid] = [];
        room.foodRoulette.votes[oid].push(m);
      }
    } else if (mode === 'spin' && room.foodRoulette) {
      const wid = cleanStr(body.winnerId || room.foodRoulette.options?.[0]?.id || '', 16);
      if (wid && (room.foodRoulette.options || []).some((o) => o.id === wid)) {
        room.foodRoulette.winnerId = wid;
        const win = room.foodRoulette.options.find((o) => o.id === wid);
        room.chat.push({
          id: 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          member: ensureMember(body.member) || '나', uid, kind: 'roulette', at: Date.now(),
          text: `🎲 [오늘 뭐 먹지? 확정] ${win.name}${win.distTxt ? ` (${win.distTxt})` : ''}`,
        });
        if (room.chat.length > 80) room.chat = room.chat.slice(-80);
      }
    }
  } else if (act === 'split_rejoin') {
    const mode = cleanStr(body.mode || body.op || (body.clear ? 'clear' : 'start'), 12);
    if (mode === 'clear' || body.clear) {
      room.splitRejoin = null;
    } else if (mode === 'start') {
      const m = ensureMember(body.member) || '나';
      const team = ['shop', 'cafe', 'arrived'].includes(body.team) ? body.team : 'shop';
      room.splitRejoin = {
        id: 'sr_' + Date.now().toString(36).slice(-5),
        rejoinTime: cleanStr(body.rejoinTime || body.time || '', 16),
        place: cleanStr(body.place || '중간 합류 지점', 56),
        mapUrl: safeHttp(body.mapUrl || ''),
        teams: { [m]: team },
        by: m,
        at: Date.now(),
      };
    } else if (mode === 'join' && room.splitRejoin) {
      const m = ensureMember(body.member);
      const team = ['shop', 'cafe', 'arrived'].includes(body.team) ? body.team : 'shop';
      if (m) {
        room.splitRejoin.teams = room.splitRejoin.teams || {};
        room.splitRejoin.teams[m] = team;
      }
    }
  } else if (act === 'shop_item') {
    room.shopList = Array.isArray(room.shopList) ? room.shopList : [];
    const mode = cleanStr(body.mode || body.op || 'add', 12);
    if (mode === 'add') {
      const it = body.item || body;
      const name = cleanStr(it.name || it.title || '', 56);
      if (name && room.shopList.length < 40) {
        room.shopList.push({
          id: cleanStr(it.id || ('sh_' + Date.now().toString(36).slice(-5)), 24),
          name,
          forWho: cleanStr(it.forWho || '', 20),
          store: cleanStr(it.store || '', 24),
          estAmt: Math.max(0, Number(it.estAmt ?? it.est) || 0),
          curr: cleanStr(it.curr || 'KRW', 5),
          done: false,
          by: ensureMember(body.member) || '나',
        });
      }
    } else if (mode === 'toggle') {
      const sid = cleanStr(body.itemId || body.id, 24);
      const row = room.shopList.find((x) => x.id === sid);
      if (row) row.done = !row.done;
    } else if (mode === 'del') {
      const sid = cleanStr(body.itemId || body.id, 24);
      room.shopList = room.shopList.filter((x) => x.id !== sid);
    }
  } else if (act === 'set_budget_cap') {
    room.budgetCaps = (room.budgetCaps && typeof room.budgetCaps === 'object') ? room.budgetCaps : {};
    const key = uid || ('anon_' + cleanStr(body.member || 'x', 16));
    const cap = Math.round(Number(body.maxKrw) || 0);
    if (cap > 0) room.budgetCaps[key] = Math.min(20000000, Math.max(50000, cap));
    else delete room.budgetCaps[key];
  } else if (act === 'set_flight_time') {
    room.flightTimer = {
      depTime: cleanStr(body.depTime || '', 10),
      moveMin: Math.min(180, Math.max(15, Math.round(Number(body.moveMin) || 50))),
      intl: body.intl !== false,
      label: cleanStr(body.label || '귀국 항공편', 40),
    };
  } else if (act === 'set_account') {
    const m = ensureMember(body.member);
    if (m) {
      const bank = cleanStr(body.bankInfo, 60);
      if (bank) room.accounts[m] = bank;
      else delete room.accounts[m];
    }
  } else if (act === 'sync_meta') {
    if (body.title) room.title = cleanStr(body.title, 48);
    if (isIsoDate(body.date)) room.date = body.date;
    if (body.nights) room.nights = Math.min(14, Math.max(1, Math.round(Number(body.nights) || 3)));
    if (body.pax) room.pax = Math.min(12, Math.max(1, Math.round(Number(body.pax) || 2)));
    if (Array.isArray(body.candidates) && body.candidates.length) room.candidates = sanitizeCandidates(body.candidates);
  }
  room.updatedAt = Date.now();
  return room;
}

/* 방 읽는 사람에게 보여 줄 모습.
   uid는 그 휴대폰만 아는 값이고 총무·작성자 확인에 쓴다 → 남의 uid는 방 안에서만 쓰는 가명(pids)으로 바꿔 내보낸다 */
function namePids(room) {
  room.pids = (room.pids && typeof room.pids === 'object') ? room.pids : {};
  let added = false;
  const need = [
    ...Object.values(room.uids || {}),
    ...(room.chat || []).map((c) => c.uid),
    ...[...(room.expenses || []), ...(room.deposits || []), ...(room.vouchers || [])].map((x) => x.createdByUid),
  ];
  for (const u of need) {
    if (u && !Object.hasOwn(room.pids, u)) { room.pids[u] = `p${makeRoomId()}`; added = true; }
  }
  return added;
}
function roomView(room, uid) {
  const { pids, ...rest } = room;
  const show = (u) => (!u || u === uid ? (u || '') : (pids[u] || ''));
  const byUid = (list) => (list || []).map((x) => ({ ...x, createdByUid: show(x.createdByUid) }));
  // 비공개 예산 한도: 금액만 필요하다 → 누구 것인지 이어지지 않게 금액 순서로 번호만 붙인다
  const caps = Object.entries(room.budgetCaps || {}).sort((a, b) => a[1] - b[1]);
  return {
    ...rest,
    me: (uid && pids[uid]) || '',
    uids: Object.fromEntries(Object.entries(room.uids || {}).map(([n, u]) => [n, show(u)])),
    chat: (room.chat || []).map((c) => ({ ...c, uid: show(c.uid) })),
    expenses: byUid(room.expenses),
    deposits: byUid(room.deposits),
    vouchers: byUid(room.vouchers),
    budgetCaps: Object.fromEntries(caps.map(([k, v], i) => [uid && k === uid ? k : `x${i}`, v])),
  };
}
function newRoom(id, body) {
  const host = cleanStr(body?.host || '나', 16) || '나';
  const hostUid = cleanUid(body?.uid || '');
  const cands = sanitizeCandidates(body?.candidates);
  const members = Array.isArray(body?.members) && body.members.length
    ? [...new Set(body.members.map((m) => cleanStr(m, 16)).filter(Boolean))].slice(0, 12)
    : [host];
  if (!members.includes(host)) members.unshift(host);
  const lockedId = cleanStr(body?.lockedId || '', 32);
  const roles = sanitizeRoles(body?.roles).length ? sanitizeRoles(body?.roles) : defaultRolesFor(cands[0]);
  const uids = {};
  if (hostUid) uids[host] = hostUid;
  const room = {
    v: 2,
    id,
    title: cleanStr(body?.title || '우리 여행 본부', 48) || '우리 여행 본부',
    host,
    treasurer: host,
    uids,
    date: isIsoDate(body?.date) ? body.date : '',
    nights: Math.min(14, Math.max(1, Math.round(Number(body?.nights) || 3))),
    pax: Math.min(12, Math.max(1, Math.round(Number(body?.pax) || members.length || 2))),
    members,
    candidates: cands,
    votes: (body?.votes && typeof body.votes === 'object') ? body.votes : {},
    lockedId,
    roles,
    pace: (body?.pace && typeof body.pace === 'object') ? body.pace : {},
    unavail: (body?.unavail && typeof body.unavail === 'object') ? body.unavail : {},
    diet: (body?.diet && typeof body.diet === 'object') ? body.diet : {},
    chat: [],
    anonPing: null,
    meetup: null,
    flightTimer: null,
    vouchers: sanitizeVouchers(body?.vouchers),
    plan: sanitizePlan(body?.plan),
    planPoll: sanitizePlanPoll(body?.planPoll),
    foodRoulette: null,
    splitRejoin: null,
    shopList: [],
    budgetCaps: {},
    expenses: sanitizeExpenses(body?.expenses),
    deposits: sanitizeDeposits(body?.deposits),
    settledTransfers: {},
    accounts: (body?.accounts && typeof body.accounts === 'object') ? body.accounts : {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  return room;
}

// 방 하나 = 객체 하나. 요청을 한 줄로 처리하므로 여럿이 같은 순간에 저장해도 서로 덮어쓰지 않는다
export class CrewRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async load(id) {
    const room = await this.state.storage.get('room');
    if (room) return room;
    // 예전 저장소(KV)에 있던 방은 처음 열 때 한 번만 옮긴다. 옮기는 동안 다른 요청은 기다린다
    return this.state.blockConcurrencyWhile(async () => {
      const now = await this.state.storage.get('room');
      if (now || !this.env.CREW_ROOMS) return now || null;
      const raw = await this.env.CREW_ROOMS.get(`room:${id}`);
      if (!raw) return null;
      const old = JSON.parse(raw);
      namePids(old);
      await this.save(old);
      return old;
    });
  }

  async save(room) {
    await this.state.storage.put('room', room);
    const at = await this.state.storage.getAlarm();
    if (!at || at < Date.now() + ROOM_KEEP_MS - 86400000) await this.state.storage.setAlarm(Date.now() + ROOM_KEEP_MS);
  }

  // 오래 아무도 쓰지 않은 방은 계좌번호까지 모두 지운다
  async alarm() {
    await this.state.storage.deleteAll();
  }

  async fetch(request) {
    const { op, id, uid, body } = await request.json();
    if (op === 'make') {
      const room = newRoom(id, body);
      namePids(room);
      if (JSON.stringify(room).length > ROOM_MAX_BYTES) return Response.json({ ok: false, error: 'Payload too large' }, { status: 413 });
      await this.save(room);
      return Response.json({ ok: true, id, room: roomView(room, uid) });
    }
    const room = await this.load(id);
    if (!room) return Response.json({ ok: false, error: 'Room not found' }, { status: 404 });
    if (op === 'act') {
      applyRoomAction(room, body || {});
      namePids(room);
      if (JSON.stringify(room).length > ROOM_MAX_BYTES) return Response.json({ ok: false, error: 'Room limit reached' }, { status: 413 });
      await this.save(room);
    }
    return Response.json({ ok: true, room: roomView(room, uid) });
  }
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (origin === 'https://rain8840.github.io') return true;
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const allow = origin && isAllowedOrigin(origin) ? origin : 'https://rain8840.github.io';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-TG-Cache',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function jsonResp(data, status, origin, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

function isIsoDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function isIata(s) { return /^[A-Z]{3}$/.test(String(s || '').toUpperCase()); }
function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}
function safeHttp(u) {
  const s = String(u || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

function mapFlightOption(opt) {
  const legs = Array.isArray(opt.flights) ? opt.flights : [];
  const first = legs[0] || {};
  const last = legs[legs.length - 1] || {};
  const depT = String(first.departure_airport?.time || '').slice(11, 16);
  const arrT = String(last.arrival_airport?.time || '').slice(11, 16);
  const airlines = [...new Set(legs.map((l) => l.airline).filter(Boolean))];
  return {
    price: num(opt.price),
    airline: airlines.join(' · ') || first.airline || '항공사',
    flightNo: legs.map((l) => l.flight_number).filter(Boolean).join(', '),
    logo: safeHttp(opt.airline_logo || first.airline_logo),
    stops: Math.max(0, legs.length - 1),
    durMin: num(opt.total_duration),
    depAp: first.departure_airport?.id || '',
    arrAp: last.arrival_airport?.id || '',
    depTime: depT,
    arrTime: arrT,
    overnight: !!opt.overnight,
    token: opt.departure_token || opt.booking_token || '',
  };
}

function mapOtaPrices(rawList, limit = 6) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((x) => ({
      ota: String(x.source || '').trim(),
      perNight: num(x.rate_per_night?.extracted_lowest) || num(x.rate_per_night?.extracted_before_taxes_fees),
      perNightTaxIncl: num(x.rate_per_night?.extracted_lowest) > 0,
      total: num(x.total_rate?.extracted_lowest) || num(x.total_rate?.extracted_before_taxes_fees),
      totalTaxIncl: num(x.total_rate?.extracted_lowest) > 0,
      official: !!x.official,
      remarks: Array.isArray(x.remarks) ? x.remarks.slice(0, 2).map((r) => String(r)) : [],
      link: safeHttp(x.link),
    }))
    .filter((x) => x.ota && (x.perNight || x.total))
    .slice(0, limit);
}

function mapHotel(p) {
  const rpn = p.rate_per_night || {};
  const tot = p.total_rate || {};
  const perNight = num(rpn.extracted_lowest);
  const perNightPre = num(rpn.extracted_before_taxes_fees);
  const total = num(tot.extracted_lowest);
  const totalPre = num(tot.extracted_before_taxes_fees);
  const prices = mapOtaPrices(p.prices, 4);
  const img = Array.isArray(p.images) && p.images[0] ? (p.images[0].thumbnail || p.images[0].original_image || '') : '';
  return {
    name: String(p.name || '').trim(),
    type: String(p.type || '').trim(),
    stars: num(p.extracted_hotel_class),
    rating: Number(p.overall_rating) || 0,
    reviews: num(p.reviews),
    perNight: perNight || perNightPre,
    perNightTaxIncl: perNight > 0,
    perNightPreTax: perNightPre,
    total: total || totalPre,
    totalTaxIncl: total > 0,
    deal: String(p.deal || '').trim(),
    dealDesc: String(p.deal_description || '').trim(),
    lat: typeof p.gps_coordinates?.latitude === 'number' ? Math.round(p.gps_coordinates.latitude * 1e4) / 1e4 : null,
    lng: typeof p.gps_coordinates?.longitude === 'number' ? Math.round(p.gps_coordinates.longitude * 1e4) / 1e4 : null,
    img: safeHttp(img),
    link: safeHttp(p.link),
    token: String(p.property_token || ''),
    prices,
  };
}

function mapPlace(p) {
  return {
    title: String(p.title || '').trim(),
    rating: Number(p.rating) || 0,
    reviews: num(p.reviews),
    price: String(p.price || '').trim(),
    type: String(p.type || (Array.isArray(p.types) ? p.types[0] : '') || '').trim(),
    openState: String(p.open_state || '').trim(),
    address: String(p.address || '').trim(),
    phone: String(p.phone || '').trim(),
    lat: typeof p.gps_coordinates?.latitude === 'number' ? Math.round(p.gps_coordinates.latitude * 1e4) / 1e4 : null,
    lng: typeof p.gps_coordinates?.longitude === 'number' ? Math.round(p.gps_coordinates.longitude * 1e4) / 1e4 : null,
    thumb: safeHttp(p.thumbnail),
    dataId: String(p.data_id || ''),
    link: safeHttp(p.link || p.website),
  };
}

function mapEvent(ev) {
  const addr = Array.isArray(ev.address) ? ev.address.filter(Boolean).join(' · ') : String(ev.address || '');
  const tickets = Array.isArray(ev.ticket_info)
    ? ev.ticket_info.map((t) => ({ src: String(t.source || '').trim(), link: safeHttp(t.link) })).filter((t) => t.src && t.link).slice(0, 3)
    : [];
  return {
    title: String(ev.title || '').trim(),
    startDate: String(ev.date?.start_date || '').trim(),
    when: String(ev.date?.when || '').trim(),
    address: addr,
    venue: String(ev.venue?.name || '').trim(),
    desc: String(ev.description || '').trim().slice(0, 180),
    thumb: safeHttp(ev.thumbnail || ev.image),
    link: safeHttp(ev.link),
    tickets,
  };
}

async function fetchSerp(params) {
  const u = new URL(SERP_BASE);
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== undefined && v !== null) u.searchParams.set(k, String(v));
  }
  const resp = await fetch(u.toString(), { headers: { 'User-Agent': 'TravelGuideWorker/2.0' } });
  const data = await resp.json().catch(() => null);
  return { status: resp.status, data };
}

function cacheAndReturn(payload, ttl, origin, cache, cacheKey, ctx) {
  const out = jsonResp(payload, 200, origin, {
    'Cache-Control': `public, max-age=${ttl}`,
    'X-TG-Cache': 'MISS',
  });
  if (cache) {
    const putP = cache.put(cacheKey, out.clone());
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putP);
  }
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    if (!isAllowedOrigin(origin)) {
      return jsonResp({ ok: false, error: 'Origin not allowed' }, 403, '');
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // 여행 방: 방 하나가 Durable Object 하나 (env.ROOMS)
    if (path === '/room' || path.startsWith('/room/')) {
      if (!env || !env.ROOMS) {
        return jsonResp({ ok: false, error: 'rooms_unconfigured', message: 'ROOMS binding not set' }, 503, origin, { 'Cache-Control': 'no-store' });
      }
      const parts = path.split('/').filter(Boolean); // ['room'] or ['room', id] or ['room', id, 'action']
      const making = request.method === 'POST' && parts.length === 1;
      const acting = request.method === 'POST' && parts.length === 3 && parts[2] === 'action';
      if (!making && !acting && !(request.method === 'GET' && parts.length === 2)) {
        return jsonResp({ ok: false, error: 'Method or path not allowed' }, 405, origin);
      }
      const id = making ? makeRoomId() : parts[1];
      if (!isValidRoomId(id)) return jsonResp({ ok: false, error: 'Invalid room id' }, 400, origin);
      let body = null;
      if (making || acting) {
        try { body = await request.json(); } catch (_) { return jsonResp({ ok: false, error: 'Invalid JSON' }, 400, origin); }
      }
      const op = making ? 'make' : (acting ? 'act' : 'read');
      const uid = cleanUid(op === 'read' ? url.searchParams.get('u') : body?.uid);
      const res = await env.ROOMS.get(env.ROOMS.idFromName(id)).fetch('https://room/', { method: 'POST', body: JSON.stringify({ op, id, uid, body }) });
      return jsonResp(await res.json(), res.status, origin, { 'Cache-Control': 'no-store' });
    }

    // FREE Link Place Resolver (0 SerpApi credits): extracts public title & map coordinates from Google Maps / YouTube / blogs
    // Strictly public HTTPS URLs only (blocks private IPs/localhost). Never bypasses CAPTCHA/WAF.
    if (path === '/resolve-link' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (_) { return jsonResp({ ok: false, error: 'Invalid JSON' }, 400, origin); }
      const rawUrl = safeHttp(body?.url || '');
      if (!rawUrl) return jsonResp({ ok: false, error: 'Invalid URL' }, 400, origin);
      let uObj;
      try { uObj = new URL(rawUrl); } catch (_) { return jsonResp({ ok: false, error: 'Invalid URL' }, 400, origin); }
      const host = uObj.hostname.toLowerCase();
      if (uObj.protocol !== 'https:' || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[::1\]|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || /\.(local|internal)$/.test(host)) {
        return jsonResp({ ok: false, error: 'Disallowed host' }, 400, origin);
      }
      const decodeHtml = (s) => String(s || '')
        .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ').trim();
      const guessCat = (t) => (/호텔|리조트|숙소|료칸|호스텔|펜션|에어비앤비|hotel|resort|inn/i.test(t) ? 'stay'
        : (/라멘|스시|맛집|식당|카페|베이커리|이자카야|야키니쿠|우동|돈까스|덮밥|고기|국밥|디저트|시장|ramen|sushi|cafe|restaurant|bakery/i.test(t) ? 'food' : 'act'));
      const parseMapCoords = (str) => {
        const m1 = String(str || '').match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (m1) return { lat: Number(m1[1]), lng: Number(m1[2]) };
        const m2 = String(str || '').match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
        if (m2) return { lat: Number(m2[1]), lng: Number(m2[2]) };
        const m3 = String(str || '').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (m3) return { lat: Number(m3[1]), lng: Number(m3[2]) };
        return { lat: null, lng: null };
      };

      let title = '';
      let finalUrl = rawUrl;
      let lat = null;
      let lng = null;
      let site = host.replace(/^www\./, '');
      let blocked = false;

      const parseGooglePlaceUrl = (uStr) => {
        const c = parseMapCoords(uStr);
        let nm = '';
        const pm = String(uStr || '').match(/\/maps\/place\/([^/?#]+)/i);
        if (pm) {
          try { nm = decodeURIComponent(pm[1].replace(/\+/g, ' ')).replace(/\+/g, ' ').trim().slice(0, 64); } catch (_) {}
        }
        return { nm, lat: c.lat, lng: c.lng };
      };

      // Parse full Google Maps URLs directly without making unnecessary upstream requests
      const pre = parseGooglePlaceUrl(rawUrl);
      if (pre.nm) { title = pre.nm; site = 'Google Maps'; }
      if (pre.lat != null) { lat = pre.lat; lng = pre.lng; }

      try {
        if (!title && /(^|\.)(youtube\.com|youtu\.be)$/.test(host)) {
          site = 'YouTube';
          const oe = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`);
          if (oe.ok) {
            const j = await oe.json().catch(() => null);
            if (j && j.title) title = decodeHtml(j.title).slice(0, 64);
          }
        }
        if (!title) {
          const resp = await fetch(rawUrl, {
            redirect: 'follow',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml',
              'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.7',
            },
          });
          const candUrl = safeHttp(resp.url) || rawUrl;
          if (/\/sorry\/|consent\.google\.com/i.test(candUrl)) {
            blocked = true;
            finalUrl = rawUrl;
          } else {
            finalUrl = candUrl;
            const post = parseGooglePlaceUrl(finalUrl);
            if (post.nm) { title = post.nm; site = 'Google Maps'; }
            if (lat == null && post.lat != null) { lat = post.lat; lng = post.lng; }
            if (resp.ok) {
              const html = (await resp.text().catch(() => '')).slice(0, 48000);
              if (!title) {
                const ogM = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
                  || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)
                  || html.match(/<title[^>]*>([^<]+)<\/title>/i);
                if (ogM) {
                  title = decodeHtml(ogM[1])
                    .replace(/\s*[-–|·]\s*(Google\s*지도|Google\s*Maps|네이버\s*지도|네이버\s*블로그|YouTube)\s*$/i, '')
                    .slice(0, 64);
                }
              }
              if (lat == null) {
                const c2 = parseMapCoords(html);
                lat = c2.lat;
                lng = c2.lng;
              }
            } else {
              blocked = true;
            }
          }
        }
      } catch (_) {
        blocked = true;
      }
      if (!title || /^google\s*(maps|지도)$/i.test(title)) {
        const c0 = parseMapCoords(finalUrl);
        if (lat == null) { lat = c0.lat; lng = c0.lng; }
        title = '';
      }
      return jsonResp({
        ok: true,
        blocked,
        title: cleanStr(title, 64),
        lat: (typeof lat === 'number' && Number.isFinite(lat)) ? Math.round(lat * 1e5) / 1e5 : null,
        lng: (typeof lng === 'number' && Number.isFinite(lng)) ? Math.round(lng * 1e5) / 1e5 : null,
        url: finalUrl,
        site: cleanStr(site, 32),
        catGuess: guessCat(`${title} ${finalUrl}`),
      }, 200, origin, { 'Cache-Control': 'no-store' });
    }

    // FREE Sniper Watchlist (KV: watch:<id>) + Optional ntfy.sh 0-won test push
    if (path === '/watch' || path.startsWith('/watch/')) {
      const kv = env && env.CREW_ROOMS;
      if (!kv) {
        return jsonResp({ ok: false, error: 'kv_unconfigured' }, 503, origin, { 'Cache-Control': 'no-store' });
      }
      const parts = path.split('/').filter(Boolean);
      if (request.method === 'POST' && parts.length === 1) {
        let body;
        try { body = await request.json(); } catch (_) { return jsonResp({ ok: false, error: 'Invalid JSON' }, 400, origin); }
        const wid = isValidRoomId(body?.id) ? body.id : makeRoomId();
        const topic = cleanStr(body?.ntfyTopic || '', 48).replace(/[^a-zA-Z0-9_-]/g, '');
        const rule = {
          id: wid,
          dep: ['all', 'metro', 'local'].includes(body?.dep) ? body.dep : 'all',
          reg: cleanStr(body?.reg || 'all', 10),
          maxLeave: Math.min(10, Math.max(-1, Math.round(Number(body?.maxLeave ?? 2)))),
          maxPrice: Math.min(2000000, Math.max(100000, Math.round(Number(body?.maxPrice || 350000)))),
          minPax: Math.min(8, Math.max(1, Math.round(Number(body?.minPax || 1)))),
          ntfyTopic: topic,
          updatedAt: Date.now(),
        };
        await kv.put(`watch:${wid}`, JSON.stringify(rule), { expirationTtl: WATCH_TTL_SEC });
        return jsonResp({ ok: true, id: wid, rule }, 200, origin, { 'Cache-Control': 'no-store' });
      }
      if (request.method === 'POST' && parts.length === 2 && parts[1] === 'test-ntfy') {
        let body;
        try { body = await request.json(); } catch (_) { return jsonResp({ ok: false, error: 'Invalid JSON' }, 400, origin); }
        const topic = cleanStr(body?.ntfyTopic || '', 48).replace(/[^a-zA-Z0-9_-]/g, '');
        if (!topic || topic.length < 5) return jsonResp({ ok: false, error: 'Invalid topic (min 5 chars)' }, 400, origin);
        const msg = cleanStr(body?.message || '🎯 여행 길잡이 땡처리 스나이퍼 알림이 정상 연결되었습니다!', 200);
        const r = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
          method: 'POST',
          headers: { Title: 'Travel Guide Sniper', Priority: 'default' },
          body: msg,
        });
        return jsonResp({ ok: r.ok, status: r.status }, r.ok ? 200 : 502, origin, { 'Cache-Control': 'no-store' });
      }
      if (parts.length === 2 && isValidRoomId(parts[1])) {
        if (request.method === 'GET') {
          const raw = await kv.get(`watch:${parts[1]}`);
          if (!raw) return jsonResp({ ok: false, error: 'Not found' }, 404, origin);
          return jsonResp({ ok: true, rule: JSON.parse(raw) }, 200, origin, { 'Cache-Control': 'no-store' });
        }
        if (request.method === 'DELETE') {
          await kv.delete(`watch:${parts[1]}`);
          return jsonResp({ ok: true }, 200, origin, { 'Cache-Control': 'no-store' });
        }
      }
      return jsonResp({ ok: false, error: 'Method or path not allowed' }, 405, origin);
    }

    // FREE Real-Time Korean Translation Proxy (0 SerpApi credits, 1:1 JSON array — zero line bleed!)
    if (path === '/translate' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (_) { return jsonResp({ ok: false, error: 'Invalid JSON' }, 400, origin); }
      const rawArr = Array.isArray(body?.texts) ? body.texts.slice(0, 36).map((t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, 220)) : [];
      if (!rawArr.length) return jsonResp({ ok: true, translated: [] }, 200, origin);
      const out = rawArr.slice();
      const params = new URLSearchParams();
      rawArr.forEach((t) => params.append('q', t || ' '));
      for (const host of ['translate.googleapis.com', 'clients5.google.com']) {
        try {
          const gResp = await fetch(`https://${host}/translate_a/t?client=dict-chrome-ex&sl=auto&tl=ko`, {
            method: 'POST',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            },
            body: params.toString(),
          });
          if (gResp.ok) {
            const gJson = await gResp.json().catch(() => null);
            if (Array.isArray(gJson) && gJson.length === rawArr.length) {
              gJson.forEach((entry, idx) => {
                const tr = Array.isArray(entry) ? String(entry[0] || '').trim() : String(entry || '').trim();
                if (tr) out[idx] = tr;
              });
              break;
            }
          }
        } catch (_) {}
      }
      return jsonResp({ ok: true, translated: out }, 200, origin, { 'Cache-Control': 'no-store' });
    }

    if (request.method !== 'GET') {
      return jsonResp({ ok: false, error: 'Method not allowed' }, 405, origin);
    }

    if (path === '/' || path === '/health') {
      return jsonResp({
        ok: true,
        service: 'travel-guide-live-proxy',
        version: '6.0',
        hasKey: Boolean(env && env.SERPAPI_KEY),
        hasCrewKv: Boolean(env && env.ROOMS),
        cacheTtlSec: CACHE_TTL_SEC,
        endpoints: ENDPOINTS,
        freeEndpoints: FREE_ENDPOINTS,
      }, 200, origin);
    }

    // Shared Cloudflare edge cache lookup (strip nocache so forced refresh updates shared entry)
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const isNoCache = url.searchParams.get('nocache') === '1';
    const cacheUrl = new URL(url.toString());
    cacheUrl.searchParams.delete('nocache');
    const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
    if (cache && !isNoCache && path !== '/account') {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const cloned = new Response(hit.body, hit);
        for (const [k, v] of Object.entries(corsHeaders(origin))) cloned.headers.set(k, v);
        cloned.headers.set('X-TG-Cache', 'HIT');
        return cloned;
      }
    }

    // FREE (0 SerpApi credits): A. Xotelo (TripAdvisor) exact-date multi-OTA rates
    if (path === '/xotelo') {
      const key = String(url.searchParams.get('key') || '').trim();
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      if (!/^g\d+-d\d+$/.test(key) || !isIsoDate(d1) || !isIsoDate(d2) || d2 <= d1) {
        return jsonResp({ ok: false, error: 'Invalid key/d1/d2 parameters' }, 400, origin);
      }
      const xUrl = `https://data.xotelo.com/api/rates?hotel_key=${encodeURIComponent(key)}&chk_in=${d1}&chk_out=${d2}&currency=USD`;
      let xResp;
      try {
        xResp = await fetch(xUrl, { headers: { 'User-Agent': 'TravelGuideWorker/3.0' } });
      } catch (err) {
        return jsonResp({ ok: false, error: 'Xotelo upstream unreachable' }, 502, origin);
      }
      const xData = await xResp.json().catch(() => null);
      if (!xResp.ok || !xData || xData.error) {
        return jsonResp({ ok: true, source: 'Xotelo (TripAdvisor)', key, d1, d2, available: null, blocked: true, httpStatus: xResp.status, rates: [] }, 200, origin, { 'Cache-Control': 'public, max-age=180' });
      }
      const rawRates = Array.isArray(xData.result?.rates) ? xData.result.rates : [];
      const rates = rawRates
        .map((r) => ({
          ota: String(r.name || r.code || '').trim(),
          code: String(r.code || '').trim(),
          usd: num(r.rate),
          taxUsd: num(r.tax),
        }))
        .filter((r) => r.ota && r.usd > 0)
        .sort((a, b) => a.usd - b.usd)
        .slice(0, 8);
      const payload = {
        ok: true,
        source: 'Xotelo (TripAdvisor · 세전 USD)',
        at: new Date().toISOString(),
        key, d1, d2,
        currency: 'USD',
        available: rates.length > 0,
        rates,
      };
      return cacheAndReturn(payload, XOTELO_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // FREE (0 SerpApi credits): B. Yeogi-eottae direct detail page (robots.txt Allow: /)
    // Strictly accesses /domestic-accommodations/<digits> only (never keyword search).
    // Never bypasses CAPTCHA/WAF; returns blocked:true honestly if upstream declines.
    if (path === '/yeogi') {
      const aid = String(url.searchParams.get('id') || '').trim();
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      if (!/^\d{1,8}$/.test(aid) || !isIsoDate(d1) || !isIsoDate(d2) || d2 <= d1) {
        return jsonResp({ ok: false, error: 'Invalid id/d1/d2 parameters' }, 400, origin);
      }
      const yUrl = `https://www.yeogi.com/domestic-accommodations/${aid}?checkIn=${d1}&checkOut=${d2}&personal=${pax}`;
      let yResp;
      try {
        yResp = await fetch(yUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml',
            'Accept-Language': 'ko-KR,ko;q=0.9',
          },
        });
      } catch (_) {
        return jsonResp({ ok: true, blocked: true, available: null, httpStatus: 0, id: aid, d1, d2, url: yUrl }, 200, origin, { 'Cache-Control': 'public, max-age=180' });
      }
      if (yResp.status !== 200) {
        return jsonResp({ ok: true, blocked: true, available: null, httpStatus: yResp.status, id: aid, d1, d2, url: yUrl }, 200, origin, { 'Cache-Control': 'public, max-age=300' });
      }
      const html = await yResp.text().catch(() => '');
      const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!m) {
        return jsonResp({ ok: true, blocked: true, available: null, httpStatus: 200, id: aid, d1, d2, url: yUrl }, 200, origin, { 'Cache-Control': 'public, max-age=300' });
      }
      let nd = null;
      try { nd = JSON.parse(m[1]); } catch (_) {}
      const ai = nd?.props?.pageProps?.accommodationInfo || {};
      const meta = ai.meta || {};
      const name = String(meta.name || '').trim();
      if (!name) {
        return jsonResp({ ok: true, blocked: true, available: null, httpStatus: 200, id: aid, d1, d2, url: yUrl }, 200, origin, { 'Cache-Control': 'public, max-age=300' });
      }
      const catMap = { 1: '모텔', 2: '호텔·리조트', 3: '펜션', 5: '게스트하우스', 6: '캠핑·글램핑' };
      const grade = String(meta.grade || catMap[meta.category] || '').trim();
      const dayUseRe = /숙박\s*불가|대실|데이\s*유즈|day\s*-?\s*use|당일\s*\d+\s*[-~]\s*\d+\s*시|시간\s*이용권/i;
      const rooms = Array.isArray(ai.rooms) ? ai.rooms : [];
      const avail = [];
      for (const rm of rooms) {
        const stay = rm && typeof rm.stay === 'object' ? rm.stay : null;
        if (!stay || stay.soldOut || !stay.price) continue;
        const rawRoomName = String(rm.name || stay.name || '').trim();
        if (dayUseRe.test(rawRoomName)) continue;
        const px = stay.price;
        const sale = num(px.salePrice || px.strikePrice);
        const disc = num(px.discountPrice);
        const eff = (disc > 0 && (sale === 0 || disc <= sale)) ? disc : sale;
        if (eff <= 0) continue;
        const totSale = num(px.totalPrice || sale);
        const totDisc = num(px.discountTotalPrice);
        const effTot = (totDisc > 0 && (totSale === 0 || totDisc <= totSale)) ? totDisc : totSale;
        const lbl = stay.label || {};
        avail.push({
          eff,
          sale: sale || eff,
          tot: effTot || eff,
          totSale: totSale || effTot || eff,
          room: String(rm.name || stay.name || '').trim().slice(0, 48),
          remain: String(lbl.remain || '').trim().slice(0, 40),
          cancel: String(lbl.cancel || '').trim().slice(0, 44),
        });
      }
      avail.sort((a, b) => (a.eff - b.eff) || (a.sale - b.sale));
      const payload = {
        ok: true,
        source: '여기어때 (직접 확인 · 세금포함)',
        at: new Date().toISOString(),
        id: aid, d1, d2, pax,
        httpStatus: 200,
        url: yUrl,
        name, grade,
        rate: Number(meta.review?.rate) || 0,
        cnt: num(meta.review?.count),
        totalRooms: rooms.length,
        saleRooms: avail.length,
        available: avail.length > 0,
        cheapest: avail[0] || null,
      };
      return cacheAndReturn(payload, YEOGI_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    if (!env || !env.SERPAPI_KEY) {
      return jsonResp({ ok: false, error: 'SERPAPI_KEY secret is not configured on this Worker.' }, 503, origin);
    }
    // 앱은 매일 아침 모아 둔 자료만 쓴다 → 한도를 쓰는 조회는 열쇠를 가진 자동 수집만 할 수 있다
    if (PAID.has(path) && (!env.BATCH_KEY || request.headers.get('X-TG-Key') !== env.BATCH_KEY)) {
      return jsonResp({ ok: false, error: 'batch_only' }, 403, origin, { 'Cache-Control': 'no-store' });
    }

    if (path === '/account') {
      const r = await fetch(`https://serpapi.com/account.json?api_key=${encodeURIComponent(env.SERPAPI_KEY)}`);
      const d = await r.json().catch(() => null);
      if (!r.ok || !d || d.error) {
        return jsonResp({ ok: false, error: d?.error || 'Account lookup failed' }, 502, origin);
      }
      return jsonResp({
        ok: true,
        plan: d.plan_name || 'Free',
        monthlyLimit: Number(d.searches_per_month) || 0,
        used: Number(d.this_month_usage) || 0,
        left: Number(d.total_searches_left) || 0,
        nextReset: String(d.next_reset_at || '').slice(0, 10),
      }, 200, origin, { 'Cache-Control': 'public, max-age=60' });
    }

    // 1. Google Flights round-trip
    if (path === '/flights') {
      const dep = String(url.searchParams.get('dep') || 'ICN').trim().toUpperCase();
      const arr = String(url.searchParams.get('arr') || '').trim().toUpperCase();
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      const nonstop = url.searchParams.get('nonstop') === '1';
      const deep = url.searchParams.get('deep') === '1';
      if (!isIata(dep) || !isIata(arr) || !isIsoDate(d1) || !isIsoDate(d2) || d2 <= d1) {
        return jsonResp({ ok: false, error: 'Invalid dep/arr/d1/d2 parameters' }, 400, origin);
      }
      const { status, data } = await fetchSerp({
        engine: 'google_flights',
        departure_id: dep,
        arrival_id: arr,
        outbound_date: d1,
        return_date: d2,
        adults: pax,
        currency: 'KRW',
        hl: 'ko',
        gl: 'kr',
        type: '1',
        stops: nonstop ? '1' : '',
        deep_search: deep ? 'true' : '',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      const best = (data.best_flights || []).map(mapFlightOption).filter((x) => x.price > 0).slice(0, 6);
      const other = (data.other_flights || []).map(mapFlightOption).filter((x) => x.price > 0).slice(0, 6);
      const all = [...best, ...other].sort((a, b) => a.price - b.price);
      const lowestTotal = all.length ? all[0].price : num(data.price_insights?.lowest_price);
      const payload = {
        ok: true,
        source: 'Google Flights (SerpApi)',
        at: new Date().toISOString(),
        dep, arr, d1, d2, pax,
        currency: 'KRW',
        lowestTotal,
        lowestPerPax: lowestTotal ? Math.round(lowestTotal / pax) : 0,
        priceLevel: data.price_insights?.price_level || '',
        googleUrl: safeHttp(data.search_metadata?.google_flights_url),
        best,
        other: other.slice(0, Math.max(0, 8 - best.length)),
      };
      return cacheAndReturn(payload, (all.length > 0 || lowestTotal > 0) ? CACHE_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 2. Google Hotels list / single-hotel query
    if (path === '/hotels') {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      const sortBy = String(url.searchParams.get('sort') || '').trim();
      const cls = String(url.searchParams.get('cls') || '').trim();
      if (!q || !isIsoDate(d1) || !isIsoDate(d2) || d2 <= d1) {
        return jsonResp({ ok: false, error: 'Invalid q/d1/d2 parameters' }, 400, origin);
      }
      const { status, data } = await fetchSerp({
        engine: 'google_hotels',
        q,
        check_in_date: d1,
        check_out_date: d2,
        adults: pax,
        currency: 'KRW',
        hl: 'ko',
        gl: 'kr',
        sort_by: (sortBy === '3' || sortBy === '8') ? sortBy : '',
        hotel_class: /^[2-5]$/.test(cls) ? cls : '',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      let hotels = [];
      if (Array.isArray(data.properties) && data.properties.length) {
        hotels = data.properties.map(mapHotel).filter((h) => h.name && (h.perNight > 0 || h.total > 0)).slice(0, 18);
      } else if (data.name && (data.rate_per_night || data.prices || data.featured_prices)) {
        hotels = [mapHotel({ ...data, prices: data.prices || data.featured_prices })];
      }
      const payload = {
        ok: true,
        source: 'Google Hotels (SerpApi)',
        at: new Date().toISOString(),
        q, d1, d2, pax,
        currency: 'KRW',
        googleUrl: safeHttp(data.search_metadata?.google_hotels_url),
        hotels,
      };
      return cacheAndReturn(payload, hotels.length > 0 ? CACHE_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 3. Google Hotels property detail (full OTA price comparison)
    if (path === '/hotel-detail') {
      const token = String(url.searchParams.get('token') || '').trim().slice(0, 180);
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      if (!token || !/^[a-zA-Z0-9_-]+$/.test(token) || !isIsoDate(d1) || !isIsoDate(d2) || d2 <= d1) {
        return jsonResp({ ok: false, error: 'Invalid token/d1/d2 parameters' }, 400, origin);
      }
      const { status, data } = await fetchSerp({
        engine: 'google_hotels',
        property_token: token,
        check_in_date: d1,
        check_out_date: d2,
        adults: pax,
        currency: 'KRW',
        hl: 'ko',
        gl: 'kr',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      const seen = new Set();
      const otas = [...mapOtaPrices(data.featured_prices, 10), ...mapOtaPrices(data.prices, 12)]
        .filter((x) => { const k = x.ota.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
        .sort((a, b) => (a.perNight || a.total || 9e9) - (b.perNight || b.total || 9e9))
        .slice(0, 10);
      const payload = {
        ok: true,
        source: 'Google Hotels Detail (SerpApi)',
        at: new Date().toISOString(),
        d1, d2, pax,
        name: String(data.name || '').trim(),
        stars: num(data.extracted_hotel_class),
        rating: Number(data.overall_rating) || 0,
        reviews: num(data.reviews),
        checkIn: String(data.check_in_time || '').trim(),
        checkOut: String(data.check_out_time || '').trim(),
        address: String(data.address || '').trim(),
        phone: String(data.phone || '').trim(),
        amenities: Array.isArray(data.amenities) ? data.amenities.slice(0, 12).map(String) : [],
        link: safeHttp(data.link || data.search_metadata?.google_hotels_url),
        otas,
      };
      return cacheAndReturn(payload, otas.length > 0 ? CACHE_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 4. Google Travel Explore — 20~40 destinations worldwide in 1 single credit!
    if (path === '/explore') {
      const dep = String(url.searchParams.get('dep') || 'ICN').trim().toUpperCase();
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const month = String(url.searchParams.get('month') || '').trim();
      const dur = String(url.searchParams.get('dur') || '1').trim();
      const area = String(url.searchParams.get('area') || '').trim();
      if (!isIata(dep)) return jsonResp({ ok: false, error: 'Invalid dep airport' }, 400, origin);
      const hasDates = isIsoDate(d1) && isIsoDate(d2) && d2 > d1;
      const mNum = parseInt(month || '0', 10);
      const params = {
        engine: 'google_travel_explore',
        departure_id: dep,
        arrival_area_id: /^\/[mg]\/[a-zA-Z0-9_]+$/.test(area) ? area : '',
        adults: 1,
        currency: 'KRW',
        hl: 'ko',
        gl: 'kr',
        api_key: env.SERPAPI_KEY,
      };
      if (hasDates) {
        params.outbound_date = d1;
        params.return_date = d2;
      } else {
        params.month = (Number.isInteger(mNum) && mNum >= 0 && mNum <= 12) ? String(mNum) : '0';
        params.travel_duration = ['1', '2', '3'].includes(dur) ? dur : '1';
      }
      const { status, data } = await fetchSerp(params);
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      const destinations = (Array.isArray(data.destinations) ? data.destinations : [])
        .map((x) => ({
          id: String(x.destination_id || ''),
          name: String(x.name || '').trim(),
          country: String(x.country || '').trim(),
          ap: String(x.destination_airport?.code || '').trim().toUpperCase(),
          startDate: String(x.start_date || '').trim(),
          endDate: String(x.end_date || '').trim(),
          flightPrice: num(x.flight_price),
          hotelPrice: num(x.hotel_price),
          durMin: num(x.flight_duration),
          stops: Number.isFinite(Number(x.number_of_stops)) ? Math.max(0, Number(x.number_of_stops)) : 0,
          airline: String(x.airline || '').trim(),
          thumb: safeHttp(x.thumbnail),
          lat: typeof x.gps_coordinates?.latitude === 'number' ? Math.round(x.gps_coordinates.latitude * 1e4) / 1e4 : null,
          lng: typeof x.gps_coordinates?.longitude === 'number' ? Math.round(x.gps_coordinates.longitude * 1e4) / 1e4 : null,
          link: safeHttp(x.link),
        }))
        .filter((x) => x.name && (x.flightPrice > 0 || x.hotelPrice > 0))
        .sort((a, b) => (a.flightPrice || 9e9) - (b.flightPrice || 9e9))
        .slice(0, 40);
      const payload = {
        ok: true,
        source: 'Google Travel Explore (SerpApi)',
        at: new Date().toISOString(),
        dep,
        d1: hasDates ? d1 : '',
        d2: hasDates ? d2 : '',
        month: hasDates ? '' : params.month,
        currency: 'KRW',
        destinations,
      };
      return cacheAndReturn(payload, destinations.length > 0 ? EXPLORE_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 5. Google Maps places (restaurants, cafes, attractions, parking)
    if (path === '/places') {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
      const ll = String(url.searchParams.get('ll') || '').trim();
      if (!q) return jsonResp({ ok: false, error: 'Missing q parameter' }, 400, origin);
      const { status, data } = await fetchSerp({
        engine: 'google_maps',
        type: 'search',
        q,
        ll: /^@-?\d+(\.\d+)?,-?\d+(\.\d+)?,\d+(\.\d+)?z$/.test(ll) ? ll : '',
        hl: 'ko',
        gl: 'kr',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      let places = [];
      if (Array.isArray(data.local_results) && data.local_results.length) {
        places = data.local_results.map(mapPlace).filter((x) => x.title).slice(0, 12);
      } else if (data.place_results && data.place_results.title) {
        places = [mapPlace(data.place_results)];
      }
      const payload = {
        ok: true,
        source: 'Google Maps (SerpApi)',
        at: new Date().toISOString(),
        q,
        places,
      };
      return cacheAndReturn(payload, places.length > 0 ? PLACES_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 6. Google Events (festivals, concerts, exhibitions, pop-ups)
    if (path === '/events') {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
      const when = String(url.searchParams.get('when') || '').trim();
      if (!q) return jsonResp({ ok: false, error: 'Missing q parameter' }, 400, origin);
      const allowedWhen = new Set(['date:today', 'date:week', 'date:weekend', 'date:next_week', 'date:month']);
      const { status, data } = await fetchSerp({
        engine: 'google_events',
        q,
        htichips: allowedWhen.has(when) ? when : '',
        hl: 'ko',
        gl: 'kr',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      const events = (Array.isArray(data.events_results) ? data.events_results : [])
        .map(mapEvent)
        .filter((x) => x.title)
        .slice(0, 12);
      const payload = {
        ok: true,
        source: 'Google Events (SerpApi)',
        at: new Date().toISOString(),
        q,
        events,
      };
      return cacheAndReturn(payload, events.length > 0 ? EXPLORE_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    // 7. Google Maps latest reviews (anonymized — no reviewer names exposed)
    if (path === '/reviews') {
      const dataId = String(url.searchParams.get('dataId') || '').trim().slice(0, 140);
      const sort = String(url.searchParams.get('sort') || 'newestFirst').trim();
      if (!dataId || !/^[a-zA-Z0-9:_x-]+$/.test(dataId)) {
        return jsonResp({ ok: false, error: 'Invalid dataId parameter' }, 400, origin);
      }
      const { status, data } = await fetchSerp({
        engine: 'google_maps_reviews',
        data_id: dataId,
        sort_by: (sort === 'qualityScore' || sort === 'newestFirst') ? sort : 'newestFirst',
        hl: 'ko',
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      const reviews = (Array.isArray(data.reviews) ? data.reviews : [])
        .map((r) => ({
          rating: Number(r.rating) || 0,
          date: String(r.date || '').trim(),
          isoDate: String(r.iso_date || '').slice(0, 10),
          snippet: String(r.snippet || r.extracted_snippet?.translated || r.extracted_snippet?.original || '').trim().slice(0, 260),
          likes: num(r.likes),
        }))
        .filter((r) => r.snippet)
        .slice(0, 6);
      const payload = {
        ok: true,
        source: 'Google Maps Reviews (SerpApi)',
        at: new Date().toISOString(),
        title: String(data.place_info?.title || '').trim(),
        rating: Number(data.place_info?.rating) || 0,
        reviewsCount: num(data.place_info?.reviews),
        reviews,
      };
      return cacheAndReturn(payload, reviews.length > 0 ? PLACES_TTL_SEC : EMPTY_CACHE_TTL_SEC, origin, cache, cacheKey, ctx);
    }

    return jsonResp({ ok: false, error: 'Not found' }, 404, origin);
  },
};
