/**
 * Travel Guide Live Price Proxy (Cloudflare Worker — Free Tier: 100k req/day)
 * Wraps SerpApi Google Flights & Google Hotels with:
 *  - Secret API key isolation (env.SERPAPI_KEY — never exposed to browser/GitHub)
 *  - Strict CORS allowlist (rain8840.github.io + local dev)
 *  - Strict input validation
 *  - Edge caching (30 min TTL via caches.default; SerpApi also caches 1h free)
 *
 * Deploy:
 *   1) npx wrangler login
 *   2) npx wrangler deploy
 *   3) npx wrangler secret put SERPAPI_KEY
 * Or paste this file directly in Cloudflare Dashboard -> Workers -> Create Worker,
 * then add Secret variable `SERPAPI_KEY` under Settings -> Variables and Secrets.
 */

const CACHE_TTL_SEC = 21600; // 6 hours shared edge cache (saves SerpApi 250/mo quota across devices)
const EMPTY_CACHE_TTL_SEC = 10800; // 3 hours cache for valid empty results (e.g. seasonal/no-flight routes)
const SERP_BASE = 'https://serpapi.com/search.json';

function isAllowedOrigin(origin) {
  if (!origin) return true; // direct /health or non-browser check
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

function isIsoDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
}

function isIata(s) {
  return /^[A-Z]{3}$/.test(String(s || '').toUpperCase());
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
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
    logo: opt.airline_logo || first.airline_logo || '',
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

function mapHotel(p) {
  const rpn = p.rate_per_night || {};
  const tot = p.total_rate || {};
  const perNight = num(rpn.extracted_lowest);
  const perNightPre = num(rpn.extracted_before_taxes_fees);
  const total = num(tot.extracted_lowest);
  const totalPre = num(tot.extracted_before_taxes_fees);
  const prices = Array.isArray(p.prices)
    ? p.prices
        .map((x) => ({
          ota: String(x.source || '').trim(),
          perNight: num(x.rate_per_night?.extracted_lowest),
          total: num(x.total_rate?.extracted_lowest),
          link: typeof x.link === 'string' && x.link.startsWith('http') ? x.link : '',
        }))
        .filter((x) => x.ota && (x.perNight || x.total))
        .slice(0, 4)
    : [];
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
    img: typeof img === 'string' && img.startsWith('http') ? img : '',
    link: typeof p.link === 'string' && p.link.startsWith('http') ? p.link : '',
    token: p.property_token || '',
    prices,
  };
}

async function fetchSerp(params) {
  const u = new URL(SERP_BASE);
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== undefined && v !== null) u.searchParams.set(k, String(v));
  }
  const resp = await fetch(u.toString(), {
    headers: { 'User-Agent': 'TravelGuideWorker/1.0' },
  });
  const data = await resp.json().catch(() => null);
  return { status: resp.status, data };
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
        hasKey: Boolean(env && env.SERPAPI_KEY),
        cacheTtlSec: CACHE_TTL_SEC,
      }, 200, origin);
    }

    if (!env || !env.SERPAPI_KEY) {
      return jsonResp({ ok: false, error: 'SERPAPI_KEY secret is not configured on this Worker.' }, 503, origin);
    }

    // Free account quota check (0 SerpApi credits; never returns email/key)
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

    // Shared Cloudflare edge cache lookup (strip nocache so forced refresh refreshes the shared entry)
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const isNoCache = url.searchParams.get('nocache') === '1';
    const cacheUrl = new URL(url.toString());
    cacheUrl.searchParams.delete('nocache');
    const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
    if (cache && !isNoCache) {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const cloned = new Response(hit.body, hit);
        for (const [k, v] of Object.entries(corsHeaders(origin))) cloned.headers.set(k, v);
        cloned.headers.set('X-TG-Cache', 'HIT');
        return cloned;
      }
    }

    if (path === '/flights') {
      const dep = String(url.searchParams.get('dep') || 'ICN').trim().toUpperCase();
      const arr = String(url.searchParams.get('arr') || '').trim().toUpperCase();
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      const nonstop = url.searchParams.get('nonstop') === '1';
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
        type: '1', // round trip
        stops: nonstop ? '1' : '', // 1 = nonstop only in SerpApi google_flights
        deep_search: 'true',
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
        googleUrl: data.search_metadata?.google_flights_url || '',
        best,
        other: other.slice(0, Math.max(0, 8 - best.length)),
      };
      const ttl = (all.length > 0 || lowestTotal > 0) ? CACHE_TTL_SEC : EMPTY_CACHE_TTL_SEC;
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

    if (path === '/hotels') {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 90);
      const d1 = String(url.searchParams.get('d1') || '').trim();
      const d2 = String(url.searchParams.get('d2') || '').trim();
      const pax = Math.min(6, Math.max(1, parseInt(url.searchParams.get('pax') || '2', 10) || 2));
      const sortBy = String(url.searchParams.get('sort') || '').trim(); // 3=lowest price, 8=highest rating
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
        api_key: env.SERPAPI_KEY,
      });
      if (status !== 200 || !data || data.error) {
        return jsonResp({ ok: false, error: data?.error || `Upstream HTTP ${status}` }, status === 429 ? 429 : 502, origin);
      }
      let hotels = [];
      if (Array.isArray(data.properties) && data.properties.length) {
        hotels = data.properties.map(mapHotel).filter((h) => h.name && (h.perNight > 0 || h.total > 0)).slice(0, 18);
      } else if (data.name && (data.rate_per_night || data.prices)) {
        hotels = [mapHotel(data)];
      }
      const payload = {
        ok: true,
        source: 'Google Hotels (SerpApi)',
        at: new Date().toISOString(),
        q, d1, d2, pax,
        currency: 'KRW',
        googleUrl: data.search_metadata?.google_hotels_url || '',
        hotels,
      };
      const ttl = hotels.length > 0 ? CACHE_TTL_SEC : EMPTY_CACHE_TTL_SEC;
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

    return jsonResp({ ok: false, error: 'Not found' }, 404, origin);
  },
};
