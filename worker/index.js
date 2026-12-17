/**
 * Travel Guide Live Travel API Proxy (Cloudflare Worker — Free Tier: 100k req/day)
 * Wraps ALL travel-relevant SerpApi engines with:
 *  - Secret API key isolation (env.SERPAPI_KEY — never exposed to browser/GitHub)
 *  - Strict CORS allowlist (rain8840.github.io + local dev) + X-TG-Cache exposure
 *  - Strict input validation & privacy scrubbing (no emails / no reviewer names)
 *  - Tiered shared edge caching (saves SerpApi 250/mo free quota across devices)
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
const FREE_ENDPOINTS = ['xotelo', 'yeogi'];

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
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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
    if (request.method !== 'GET') {
      return jsonResp({ ok: false, error: 'Method not allowed' }, 405, origin);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/' || path === '/health') {
      return jsonResp({
        ok: true,
        service: 'travel-guide-live-proxy',
        version: '3.2',
        hasKey: Boolean(env && env.SERPAPI_KEY),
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
