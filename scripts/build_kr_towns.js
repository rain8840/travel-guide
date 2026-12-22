// 전국 시·군(기존 추천 지역 제외)의 검색 목록과 가이드 자료를 만든다. 가격·평점은 만들지 않는다.
// 사용법: node build_kr_towns.js <경계 geojson> <wikidata 좌표 json> <osm 추출 json> <위키 캐시 json> [--core | --ext]
//   --core: 기본 추천 지역(서울·부산·담양 등)의 모자란 명소·식당을 data/domestic_fill.json 으로 만든다
//   --ext: 카탈로그의 국내 22곳(안동·포항 등)을 같은 방식으로 만들어 data/world_guides/kr.json 을 채운다
// 출처: 통계청 행정구역 경계(2018), Wikidata(CC0), OpenStreetMap(ODbL), 한국어 위키백과(CC BY-SA 4.0)
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CORE_MODE = process.argv.includes('--core');
const EXT_MODE = process.argv.includes('--ext');
const PICK_MODE = CORE_MODE || EXT_MODE;
const [muniF, wdF, osmF, cacheF] = process.argv.slice(2);
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const muni = rd(muniF), wd = rd(wdF), osm = rd(osmF);
const cache = fs.existsSync(cacheF) ? rd(cacheF) : { ent: {}, ext: {} };
cache.town = cache.town || {};

const PROV = { 26: '울산', 29: '세종', 31: '경기', 32: '강원', 33: '충북', 34: '충남', 35: '전북', 36: '전남', 37: '경북', 38: '경남', 22: '대구', 23: '인천' };
const SHARD = { 경기: 'kr_gg', 인천: 'kr_gg', 강원: 'kr_gw', 충북: 'kr_cc', 충남: 'kr_cc', 세종: 'kr_cc', 전북: 'kr_jl', 전남: 'kr_jl', 경북: 'kr_gs', 경남: 'kr_gs', 대구: 'kr_gs', 울산: 'kr_gs' };
const CORE = '가평 강릉 경주 남해 담양 무주 속초 아산 양양 여수 전주 정선 춘천 충주 통영 평창 화천'.split(' ');
const cat = rd(path.join(ROOT, 'data/world_catalog.json')).filter((w) => w.dom);
const WIKI_XY = { 김유정문학촌: [37.819, 127.719], 강원도립화목원: [37.9233, 127.7254] };
const METRO = { 11: ['서울', '서울특별시'], 21: ['부산', '부산광역시'], 22: ['대구', '대구광역시'], 23: ['인천', '인천광역시'], 39: ['제주', '제주특별자치도'] };
const EXT = '울릉 거제 포항 안동 목포 순천 군산 태안 단양 영월 제천 공주 부여 보령 고성 영덕 보성 하동 강화 수원'.split(' ');
const EXT_METRO = { 24: ['광주', '광주광역시'], 25: ['대전', '대전광역시'] };
const covered = new Set([...CORE, ...cat.map((w) => w.name.replace(/\s*\(.*\)/, '')), '울릉', '강화']);

const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const inRing = (la, ln, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > la) !== (yj > la) && ln < ((xj - xi) * (la - yi)) / (yj - yi) + xi) c = !c; } return c; };

// 1) 시·군 목록과 경계
const towns = new Map();
for (const f of muni.features) {
  const { code, name, name_eng: en } = f.properties;
  const metro = (CORE_MODE && !/^(강화|옹진|달성|군위)군$/.test(name) ? METRO[code.slice(0, 2)] : null) || (EXT_MODE ? EXT_METRO[code.slice(0, 2)] : null) || null;
  const prov = metro ? metro[0] : PROV[code.slice(0, 2)];
  if (!prov) continue;
  let full;
  if (metro) full = metro[1]; else
  if (prov === '울산') full = name === '울주군' ? '울주군' : '울산광역시';
  else if (prov === '세종') full = '세종특별자치시';
  else if (prov === '대구' || prov === '인천') { if (!/군$/.test(name)) continue; full = name; } else full = (name.match(/^(.+?시)(?=.+구$)/) || [0, name])[1];
  const base = full.replace(/(특별자치시|특별자치도|특별시|광역시|시|군)$/, '');
  const dup = (prov === '경기' && base === '광주') || (prov === '경남' && base === '고성');
  if (EXT_MODE ? (dup || !(metro || EXT.includes(base))) : (CORE_MODE ? !(metro || CORE.includes(base)) : (covered.has(base) && !dup))) continue;
  const k = `${prov}:${full}`;
  if (!towns.has(k)) {
    const enB = en.replace(/-(si|gun|gu).*$/i, '').replace(/(si|gun)[A-Z].*$/, '');
    towns.set(k, { prov, full, base, name: dup ? `${base} (${prov})` : base, en: base === '울산' ? 'Ulsan' : (base === '세종' ? 'Sejong' : enB), polys: [] });
  }
  const g = f.geometry;
  for (const poly of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)) {
    let a = 90, b = 180, c = 0, d = 0;
    for (const [x, y] of poly[0]) { if (y < a) a = y; if (y > c) c = y; if (x < b) b = x; if (x > d) d = x; }
    towns.get(k).polys.push({ R: poly[0], bb: [a, b, c, d] });
  }
}
const T = [...towns.values()];
const inside = (t, la, ln) => t.polys.some((p) => la >= p.bb[0] && la <= p.bb[2] && ln >= p.bb[1] && ln <= p.bb[3] && inRing(la, ln, p.R));

// 2) 좌표: Wikidata 값이 경계 안에 있을 때만 사용
const noWd = [];
for (const t of T) {
  const c = wd.filter((x) => x.ko && x.ko.value === t.full).map((x) => x.c.value.match(/Point\(([\d.]+) ([\d.]+)\)/)).filter(Boolean).map((m) => [Number(m[2]), Number(m[1])]).filter(([a, b]) => inside(t, a, b));
  const pl = osm.filter((o) => o.k === 'pl' && inside(t, o.la, o.ln)).sort((a, b) => (Number(b.population) || 0) - (Number(a.population) || 0));
  const ex = pl.find((o) => o.name === t.full) || pl.find((o) => o.name.startsWith(t.base)) || pl[0];
  const wdOk = c.length && !(ex && km(c[0][0], c[0][1], ex.la, ex.ln) > 12);
  if (wdOk) { [t.la, t.ln] = c[0]; t.gap = ex ? km(t.la, t.ln, ex.la, ex.ln) : null; } else if (ex) { t.la = ex.la; t.ln = ex.ln; noWd.push(`${t.full}<-${ex.name}`); } else { const b = t.polys.sort((p, q) => q.R.length - p.R.length)[0].bb; t.la = (b[0] + b[2]) / 2; t.ln = (b[1] + b[3]) / 2; noWd.push(`${t.full}<-경계중심`); }
  t.la = Math.round(t.la * 1e4) / 1e4; t.ln = Math.round(t.ln * 1e4) / 1e4;
}
console.log('시·군', T.length, '| Wikidata 좌표 없음:', noWd.join(', ') || '없음');

// 3) 장소를 경계로 배정
for (const t of T) { t.sp = []; t.st = []; t.fd = []; }
const key = (n) => n.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
for (const o of osm) {
  if (o.k === 'pl') continue;
  const n = (o['name:ko'] || o.name || '').trim();
  if (!/[가-힣]/.test(n) || n.length > 30) continue;
  const t = T.find((x) => inside(x, o.la, o.ln));
  if (t) t[o.k].push({ ...o, n });
}
const BAD_SP = /^벅스앤미$|^제4땅굴$|(?<!종)묘$|(묘역|묘소|비|비각|공덕비|선정비|기념비|사적비|신도비|충혼탑|현충탑|현충원|추모|터|지|지석묘|안내소|안내도|주차장|화장실|입구|매표소|포토존|교육지원청|캠핑장|체험농장|조망점|굿)$|^전망대$|스탬프|리조트|휴양콘도|아파트|모텔|유치원|학교/;
const BAD_ST = /모텔|무인텔|motel|여인숙|고시|원룸|러브|기숙|수련원|연수원/i;
const BAD_FD = /맥도날드|롯데리아|버거킹|김밥천국|써브웨이|맘스터치|구내식당|휴게소|피자헛|도미노|파파존스|노브랜드|kfc|본죽|한솥|보신탕|영양탕|개고기|급식|학생식당|카지노/i;

async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }
async function getJson(u) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'place-data-build/1.0' }, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); await new Promise((s) => setTimeout(s, (Number(r.headers.get('retry-after')) || 2 * (i + 1)) * 1000)); } catch (_) { await new Promise((s) => setTimeout(s, 1500)); }
  }
  return null;
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

(async () => {
  // 4) 명소 인지도: Wikidata 문서 연결 수
  const ids = [...new Set(T.flatMap((t) => t.sp.map((o) => o.wikidata)).filter((x) => /^Q\d+$/.test(x || '')))].filter((x) => !cache.ent[x]);
  await pool(chunk(ids, 50), 3, async (c) => {
    const d = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${c.join('|')}&props=sitelinks&format=json`);
    for (const id of c) { const e = d && d.entities && d.entities[id]; if (e) cache.ent[id] = { n: Object.keys(e.sitelinks || {}).length, ko: (e.sitelinks && e.sitelinks.kowiki && e.sitelinks.kowiki.title) || '' }; }
  });
  // 시·군 위키백과 본문(관광 항목)에 이름이 나오는 곳을 우선한다
  const koTitle = (t) => (t.base === '고성' ? (EXT_MODE ? '고성군 (강원특별자치도)' : '고성군 (경상남도)') : (t.base === '광주' && !EXT_MODE ? '광주시' : t.full));
  const save = () => fs.writeFileSync(cacheF, JSON.stringify(cache));
  save();
  for (const c of chunk(T.map(koTitle).filter((x) => !cache.town[x]), 40)) {
    let cont = '';
    for (let i = 0; i < 6; i++) {
      const d = await getJson(`https://ko.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(c.join('|'))}&format=json${cont}`);
      if (!d || !d.query) break;
      const back = {}; for (const r of [...(d.query.normalized || []), ...(d.query.redirects || [])]) back[r.to] = back[r.from] || r.from;
      for (const p of Object.values(d.query.pages || {})) { const x = p.revisions && p.revisions[0].slots.main['*']; if (x) cache.town[back[p.title] || p.title] = x.replace(/\s+/g, ''); }
      if (!d.continue || !d.continue.rvcontinue) break;
      cont = `&rvcontinue=${encodeURIComponent(d.continue.rvcontinue)}`;
    }
    save();
  }
  console.log('위키 본문', Object.keys(cache.town).length);
  const MINOR = /향교|당간지주|석탑|석불|부도|석등|고분|고인돌|탑$|서원$|정려|고택$|가옥$|교회|성당/;
  const kindOf = (o) => {
    if (o.natural === 'beach') return ['해수욕장·해변', 5];
    if (o.tourism === 'theme_park') return ['테마파크', 5];
    if (o.tourism === 'zoo') return ['동물원', 4];
    if (o.tourism === 'aquarium') return ['아쿠아리움', 4];
    if (o.amenity === 'place_of_worship') return ['사찰', 4];
    if (/성$|읍성|산성/.test(o.n) || o.historic === 'castle' || o.historic === 'fort') return ['성곽·유적', 4];
    if (o.leisure === 'garden') return ['정원·수목원', 4];
    if (o.leisure === 'nature_reserve') return ['자연 명소', 3];
    if (o.tourism === 'attraction') return ['관광 명소', 4];
    if (o.tourism === 'museum') return ['박물관·전시관', 2];
    if (o.tourism === 'viewpoint') return ['전망 명소', 1.5];
    if (o.tourism === 'gallery') return ['미술관·갤러리', 1.5];
    return ['역사 유적', 1.5];
  };
  // 기본 추천 지역은 널리 알려진 곳 목록(dom_fill_pick.json)을 순서대로 쓰고, 지도 자료에 없으면 이름으로 좌표를 찾는다
  const picks = PICK_MODE ? rd(path.join(__dirname, 'dom_fill_pick.json')) : null;
  if (PICK_MODE) {
    cache.geo = cache.geo || {};
    // 지도 자료에 없을 때 쓰는 좌표: 기존 앱 자료, 한국어 위키백과 (지명 검색 서버를 쓰기 전에 먼저 본다)
    const old = EXT_MODE ? rd(path.join(ROOT, 'data/world_guides/kr.json')).cities : {};
    const oldSp = (t) => ((old[(cat.find((w) => w.name.startsWith(t.base)) || {}).id] || {}).sp || []).filter((x) => x.la != null);
    const anyMuni = (la, ln) => muni.features.some((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).some((p) => inRing(la, ln, p[0])));
    const okXY = (t, la, ln) => inside(t, la, ln) || (km(t.la, t.ln, la, ln) < 35 && !anyMuni(la, ln)); // 해변·섬은 좌표가 경계 밖 바다에 찍히기도 한다
    cache.kxy = cache.kxy || {};
    if (EXT_MODE) {
      const ti = [...new Set(T.flatMap((t) => (picks[t.base] || []).flatMap((p) => p.split('|').flatMap((a) => [a, `${t.base} ${a}`]))))].filter((x) => !(x in cache.kxy));
      await pool(chunk(ti, 50), 2, async (c) => {
        const d = await getJson(`https://ko.wikipedia.org/w/api.php?action=query&prop=coordinates&colimit=50&redirects=1&titles=${encodeURIComponent(c.join('|'))}&format=json`);
        if (!d || !d.query) return;
        const back = {}; for (const r of [...(d.query.normalized || []), ...(d.query.redirects || [])]) (back[r.to] = back[r.to] || []).push(...(back[r.from] || []), r.from);
        for (const p of Object.values(d.query.pages || {})) for (const t of [p.title, ...(back[p.title] || [])]) cache.kxy[t] = p.coordinates ? [p.coordinates[0].lat, p.coordinates[0].lon, p.title] : 0;
        for (const x of c) if (!(x in cache.kxy)) cache.kxy[x] = 0;
      });
      save();
    }
    for (const t of T) {
      const out = [];
      for (const pat of picks[t.base] || []) {
        const re = new RegExp(pat.replace(/ /g, ' ?'));
        const o = EXT_MODE ? null : t.sp.filter((x) => re.test(x.n)).sort((x, y) => x.n.length - y.n.length)[0];
        if (o) { const e = cache.ent[o.wikidata]; out.push({ o, lbl: kindOf(o)[0], ko: (e && e.ko) || ((o.wikipedia || '').match(/^ko:(.+)/) || [])[1] || '' }); continue; }
        const nm = pat.split('|')[0].replace(/[\^$]/g, '');
        const q = `${t.base} ${nm}`;
        if (EXT_MODE) {
          // 이름이 정확히 같은 지도 자료 → 백과·지도 좌표 → 기존 앱 좌표 → 이름이 비슷한 지도 자료 순
          const alts = pat.split('|').flatMap((a) => [a, `${t.base} ${a}`]);
          const eq = new Set(alts.map(key));
          const nameOf = (x) => (x['name:ko'] || x.name || '').trim();
          const like = osm.filter((x) => x.k === 'sp' && re.test(nameOf(x)) && km(t.la, t.ln, x.la, x.ln) < 35 && okXY(t, x.la, x.ln)).sort((x, y) => nameOf(x).length - nameOf(y).length);
          const same = like.find((x) => eq.has(key(nameOf(x))));
          const kw = alts.map((x) => cache.kxy[x]).find((x) => x && okXY(t, x[0], x[1]));
          const od = oldSp(t).find((x) => re.test(x.n) && okXY(t, x.la, x.ln));
          const at = (la, ln, ko, o) => ({ o: { ...(o || {}), n: nm, la, ln }, lbl: o ? kindOf({ ...o, n: nm })[0] : (/해수욕장|해변/.test(nm) ? '해수욕장·해변' : (/박물관|전시관|미술관|문학관/.test(nm) ? '박물관·전시관' : '관광 명소')), ko });
          const hit = same ? at(same.la, same.ln, (cache.ent[same.wikidata] || {}).ko || '', same)
            : (kw ? at(kw[0], kw[1], kw[2] || '')
              : (od ? at(od.la, od.ln, '')
                : (like[0] ? { o: { ...like[0], n: nameOf(like[0]) }, lbl: kindOf({ ...like[0], n: nm })[0], ko: '' }
                  : (cache.geo[q] ? at(cache.geo[q].la, cache.geo[q].ln, (cache.geo[q].w.match(/^ko:(.+)/) || [])[1] || '') : null))));
          if (hit && out.some((x) => key(x.o.n) === key(hit.o.n))) continue;
          if (hit) out.push(hit); else console.log('  좌표 없음:', q);
          continue;
        }
        if (WIKI_XY[nm]) cache.geo[q] = { n: nm, la: WIKI_XY[nm][0], ln: WIKI_XY[nm][1], y: '', w: `ko:${nm}` };
        if (!(q in cache.geo)) {
          let hit = null;
          for (const query of [q, nm]) {
            const r = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&countrycodes=kr&limit=5&accept-language=ko&q=${encodeURIComponent(query)}`);
            await new Promise((z) => setTimeout(z, 1050));
            hit = (r || []).map((x) => ({ n: x.name, la: Number(x.lat), ln: Number(x.lon), c: x.category, y: x.type, w: (x.extratags && x.extratags.wikipedia) || '' })).find((x) => x.n && inside(t, x.la, x.ln) && !['highway', 'railway', 'office', 'shop'].includes(x.c)) || null;
            if (hit) break;
          }
          cache.geo[q] = hit; save();
        }
        const g = cache.geo[q];
        if (g) out.push({ o: { n: nm, la: g.la, ln: g.ln, natural: g.y === 'beach' ? 'beach' : '' }, lbl: g.y === 'museum' ? '박물관·전시관' : (g.y === 'beach' ? '해수욕장·해변' : '관광 명소'), ko: (g.w.match(/^ko:(.+)/) || [])[1] || '' });
        else console.log('  못 찾음:', q);
      }
      t.pick = out;
    }
  }
  if (!PICK_MODE) for (const t of T) {
    const seen = new Set(); const cap = {};
    t.pick = t.sp.filter((o) => !BAD_SP.test(o.n) && !['tomb', 'memorial', 'monument', 'wayside_shrine', 'boundary_stone', 'grave'].includes(o.historic)).map((o) => {
      const [lbl, b0] = kindOf(o); const e = cache.ent[o.wikidata];
      const nk = o.n.replace(/\s+/g, ''); const core = nk.startsWith(t.base) && nk.length > t.base.length + 2 ? nk.slice(t.base.length) : nk;
      const said = core.length >= 3 && (cache.town[koTitle(t)] || '').includes(core);
      const b = b0 + (said ? 5 : 0) - (MINOR.test(o.n) && !said ? 3 : 0) - (o.amenity === 'place_of_worship' && !e && !o.tourism && !said ? 3 : 0);
      return { o, lbl, ko: (e && e.ko) || ((o.wikipedia || '').match(/^ko:(.+)/) || [])[1] || '', sc: b + (e ? 1 + Math.min(5, e.n) * 1.2 + (e.ko ? 2 : 0) : 0) + (o.website ? 1 : 0) + (o['name:en'] ? 0.7 : 0) + (o.opening_hours ? 0.7 : 0) + Math.min(1.5, Math.log10(1 + (o.sz || 0)) * 0.5) - Math.max(0, km(t.la, t.ln, o.la, o.ln) - 30) * 0.1 };
    }).sort((a, b) => b.sc - a.sc).filter((x) => {
      const k0 = key(x.o.n); const k = k0.startsWith(t.base) && k0.length > t.base.length + 2 ? k0.slice(t.base.length) : k0;
      if (k.length < 2 || [...seen].some((z) => z === k || (z.length > 2 && k.includes(z)) || (k.length > 2 && z.includes(k)))) return false;
      const lim = ({ '박물관·전시관': 3, '전망 명소': 2, '미술관·갤러리': 2, '사찰': 3, '역사 유적': 2, '성곽·유적': 3 }[x.lbl] || 9);
      if ((cap[x.lbl] || 0) >= lim) return false;
      cap[x.lbl] = (cap[x.lbl] || 0) + 1; seen.add(k); return true;
    }).slice(0, 10);
  }
  // 5) 한국어 위키백과 설명
  const titles = [...new Set([...T.map(koTitle), ...T.flatMap((t) => t.pick.map((x) => x.ko)).filter(Boolean)])].filter((x) => !(x in cache.ext));
  await pool(chunk(titles, 20), 2, async (c) => {
    const d = await getJson(`https://ko.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=2&exlimit=20&redirects=1&titles=${encodeURIComponent(c.join('|'))}&format=json`);
    if (!d || !d.query) return;
    const back = {}; for (const r of [...(d.query.normalized || []), ...(d.query.redirects || [])]) back[r.to] = back[r.from] || r.from;
    for (const p of Object.values(d.query.pages || {})) cache.ext[back[p.title] || p.title] = String(p.extract || '').replace(/\s+/g, ' ').trim();
  });
  save();
  console.log('설명 못 받은 문서', titles.filter((x) => !(x in cache.ext)).length);
  const cut = (s, n) => { const x = String(s || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : x; };
  const addr = (o) => [o['addr:street'], o['addr:housenumber']].filter(Boolean).join(' ');
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const CUI = { korean: '한식', seafood: '해산물', fish: '생선·회', barbecue: '고기구이', noodle: '국수·면', chicken: '닭요리', chinese: '중식', japanese: '일식', sushi: '초밥', italian: '이탈리안', pizza: '피자', regional: '향토음식', beef: '소고기', pork: '돼지고기', soup: '국·탕', steak_house: '스테이크', bibimbap: '비빔밥', dumpling: '만두' };
  const shards = {}; const list = []; const thin = [];
  const fill = {};
  for (const t of T) {
    const ko = koTitle(t);
    const uniq = (a, n) => { const s = new Set(); return a.filter((x) => { const k = key(x.o.n); if (!k || s.has(k)) return false; s.add(k); return true; }).slice(0, n); };
    const st = uniq(t.st.filter((o) => !BAD_ST.test(o.n) && o.tourism !== 'motel').map((o) => ({ o, sc: ({ resort: 3, hotel: 3, chalet: 1.5, guest_house: 1.5, hostel: 1 }[o.tourism] || 0) + (Number(o.stars) || 0) + (/리조트|호텔|콘도|한옥/.test(o.n) ? 2 : 0) + (o.website ? 1.5 : 0) + (o.phone || o['contact:phone'] ? 1 : 0) + (o['name:en'] ? 0.5 : 0) - Math.max(0, km(t.la, t.ln, o.la, o.ln) - 20) * 0.1 })).sort((a, b) => b.sc - a.sc), 8);
    const fd = uniq(t.fd.filter((o) => !BAD_FD.test(o.n) && !o.brand).map((o) => ({ o, sc: (/korean|seafood|regional|fish|barbecue|noodle|beef|pork|soup/.test(o.cuisine || '') ? 3 : (o.cuisine ? 1 : 0)) + (/횟집|회관|식당|국밥|칼국수|막국수|냉면|갈비|한우|한정식|게장|순두부|매운탕|장어|쌈밥|가든/.test(o.n) ? 2 : 0) + (o.website ? 1 : 0) + (o.phone || o['contact:phone'] ? 1 : 0) + (o.opening_hours ? 1.5 : 0) + (o['name:en'] ? 0.5 : 0) + (o['addr:street'] ? 0.5 : 0) - Math.max(0, km(t.la, t.ln, o.la, o.ln) - 12) * 0.15 })).sort((a, b) => b.sc - a.sc), 8);
    if (EXT_MODE) { // 이름난 식당이 지도 자료나 기존 앱 자료에 있으면 맨 앞에 둔다
      const was = ((rd(path.join(ROOT, 'data/world_guides/kr.json')).cities[(cat.find((w) => w.name.startsWith(t.base)) || {}).id] || {}).fd || []).filter((x) => x.la != null);
      const top = ((picks['맛집'] || {})[t.base] || []).map((x) => x.split('|')).map(([n, c]) => {
        const o = t.fd.filter((x) => key(x.n) === key(n)).sort((x, y) => km(t.la, t.ln, x.la, x.ln) - km(t.la, t.ln, y.la, y.ln))[0] || was.filter((x) => key(x.n) === key(n)).map((x) => ({ n: x.n, la: x.la, ln: x.ln }))[0];
        if (!o) console.log('  식당 없음:', t.base, n);
        return o ? { o: { ...o, n: o.n.replace(/\s*\([A-Za-z ]+\)$/, ''), kind: c } } : null;
      }).filter(Boolean);
      const names = new Set(top.map((x) => key(x.o.n)));
      fd.splice(0, fd.length, ...[...top, ...fd.filter((x) => !names.has(key(x.o.n)))].slice(0, 8));
    }
    const mk = (o, d, tier) => { const x = { n: o.n, t: tier, la: r4(o.la), ln: r4(o.ln), d }; const a = addr(o); if (a) x.ad = a; if (o.opening_hours && o.opening_hours.length <= 40) x.h = o.opening_hours; x.s = 'osm'; return x; };
    const rec = {
      wv: '', sum: cut(cache.ext[ko], 160), ks: [],
      sp: t.pick.map(({ o, lbl, ko: k }) => mk(o, cut(cache.ext[k], 110) || `${lbl} · ${t.full}`, 'S')),
      fd: fd.map(({ o }) => { const c = String(o.cuisine || '').split(/[;,]/).map((z) => CUI[z.trim()]).filter(Boolean).slice(0, 2).join('·'); return mk(o, `${o.kind || c || '음식점'} · ${t.full}`, /분식|국수|noodle|국밥|만두/.test(`${o.n} ${o.cuisine || ''}`) ? 'V' : 'M'); }),
      st: st.map(({ o }) => mk(o, `${{ hotel: '호텔', resort: '리조트', guest_house: '게스트하우스·민박', hostel: '호스텔', chalet: '펜션' }[o.tourism] || '숙소'} · ${t.full}`, o.tourism === 'resort' || Number(o.stars) >= 4 || /리조트/.test(o.n) ? 'L' : (o.tourism === 'hostel' || o.tourism === 'guest_house' ? 'V' : 'M'))),
    };
    if (PICK_MODE) for (const x of rec.sp) x.n = x.n.replace(/\s*\([^가-힣]*\)$/, '').replace(/입구$| 실외동물원$/, '');
    if (EXT_MODE) { fill[t.base] = rec; continue; }
    if (CORE_MODE) { fill[t.base] = { sp: rec.sp.map(({ s, t: _t, ...x }) => x), fd: rec.fd.map(({ s, t: _t, ...x }) => x) }; continue; }
    const sh = SHARD[t.prov]; const id = `kr-${t.en.toLowerCase().replace(/[^a-z]/g, '')}${/\(/.test(t.name) ? `-${sh.slice(3)}` : ''}`;
    if (rec.sp.length < 3 || rec.st.length < 1 || rec.fd.length < 2) thin.push(`${t.full} ${rec.sp.length}/${rec.st.length}/${rec.fd.length}`);
    (shards[sh] = shards[sh] || { cities: {} }).cities[id] = rec;
    const top = rec.sp.map((x) => x.n);
    list.push({ id, name: t.name, en: t.en, wv: '', ctry: '한국', reg: '한국', sh, cc: 'KR', flag: '🇰🇷', ap: '', lat: t.la, lng: t.ln, kw: `국내 ${t.prov} ${t.full} ${top.join(' ')}`, th: rec.sp.some((x) => /해수욕장|해변/.test(x.n + x.d)) ? ['relax', 'food', 'act'] : ['act', 'relax', 'food'], tag: `${t.prov} ${t.full}${top.length ? ` · ${top.slice(0, 3).join('·')}` : ''}`, dom: 1 });
  }
  if (EXT_MODE) {
    const f = path.join(ROOT, 'data/world_guides/kr.json');
    const kr = rd(f);
    for (const w of cat) {
      const b = Object.keys(fill).find((x) => w.name.startsWith(x));
      if (!b) { console.log('짝 없음', w.id, w.name); continue; }
      const old = kr.cities[w.id] || {};
      kr.cities[w.id] = { ...old, ...fill[b], wv: old.wv || '', sum: fill[b].sum || old.sum || '' };
      console.log(w.id, fill[b].sp.length, fill[b].fd.length, fill[b].st.length, '|', fill[b].sp.map((x) => x.n).join(', '));
    }
    fs.writeFileSync(f, JSON.stringify(kr));
    return;
  }
  if (CORE_MODE) {
    fs.writeFileSync(path.join(ROOT, 'data/domestic_fill.json'), JSON.stringify({ meta: { src: 'OpenStreetMap(ODbL) · Wikidata(CC0) · 한국어 위키백과(CC BY-SA 4.0)' }, cities: fill }));
    for (const [k, v] of Object.entries(fill)) console.log(k, v.sp.length, v.fd.length, '|', v.sp.map((x) => x.n).join(', '));
    return;
  }
  const ids2 = list.map((x) => x.id); const dupId = ids2.filter((x, i) => ids2.indexOf(x) !== i);
  if (dupId.length) throw new Error(`중복 id: ${dupId}`);
  for (const [k, v] of Object.entries(shards)) fs.writeFileSync(path.join(ROOT, `data/world_guides/${k}.json`), JSON.stringify(v));
  fs.writeFileSync(path.join(ROOT, 'data/kr_towns.json'), JSON.stringify(list));
  console.log('저장', list.length, Object.entries(shards).map(([k, v]) => `${k} ${Object.keys(v.cities).length}`).join(', '));
  console.log('자료 적음(명소/숙소/식당):', thin.join(', ') || '없음');
  for (const x of list.filter((_, i) => i % 12 === 3 || /서산|당진|양평/.test(list[i].name))) console.log(x.name, x.lat, x.lng, '|', shards[x.sh].cities[x.id].sp.map((z) => z.n).join(', '));
})();
