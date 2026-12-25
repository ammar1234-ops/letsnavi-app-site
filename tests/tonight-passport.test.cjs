const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
require('../tonight.js'); require('../passport.js');
const T = globalThis.NAVI_TONIGHT, P = globalThis.NAVI_PASSPORT;

/* ---- One tap tonight */
const M = 'houston-tx', FOOD = 'Food and Drink', at = i => [-95.37 + i * 0.002, 29.76];
const place = (i, c, extra = {}) => ({ geometry: { coordinates: at(i) }, properties: { n: `${c} ${i}`, c, m: M, r: 500, ra: 4.5, i, ...extra } });
const EVENING = { h: 'evening' }, D = {}, places = [];
const add = (i, c, pt, extra, open = EVENING) => { places.push(place(i, c, extra)); D[i] = { pt, ...(open ? { h: open } : {}) }; };
add(1, FOOD, 'Italian restaurant'); add(2, FOOD, 'catering.restaurant.mexican'); add(3, FOOD, 'catering.fast_food.burger', { r: 90000, ra: 5 });
add(4, FOOD, 'Coffee shop', { r: 90000, ra: 5 }); add(5, 'Nightlife', 'Cocktail bar'); add(6, 'Nightlife', 'Adult entertainment club', { r: 90000, ra: 5 });
add(7, 'Music', 'Live music venue'); add(8, FOOD, 'Steak house', { r: 90000, ra: 5 }, { h: 'shut' });
const h = { km: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100, leg: (a, b) => ({ mode: 'drive', min: 3 + Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 100) }),
  open: (d, wd, min) => (!d.h ? null : d.h.h === 'evening' ? min >= 1020 || min < 120 : false) };
const show = (t, hm, i = 5) => ({ min: hm, geometry: { coordinates: at(i) }, properties: { t, n: t, c: 'Music', m: M, s: `2026-12-24T${hm}` } });
const go = (x = {}) => T.night({ o: { m: M, date: '2026-12-24', wd: 3, origin: at(0), mode: 'drive', maxLeg: 25 }, table: 1110, places, events: [], D, h, ...x });

test('an evening is a real dinner, then something to do, in order and close together', () => {
  const n = go(), [a, b] = n.stops;
  assert.equal(a.f.properties.c, FOOD); assert.match(a.d.pt, /restaurant/); assert.ok(b.arr >= a.arr + a.stay + b.tr); assert.ok(b.tr <= 15);
  assert.equal(n.ends, b.arr + b.stay); assert.ok(a.op === true && b.op === true);
});
test('no fast food, coffee, closed place or adult club, however well rated, in any shuffle', () => {
  const banned = new Set(), seen = []; let n;
  while ((n = go({ banned }))) { for (const s of n.stops) { seen.push(s.f.properties.i); banned.add(s.id); } assert.ok(seen.length < 20); }
  assert.ok(seen.length >= 4); for (const bad of [3, 4, 6, 8]) assert.ok(!seen.includes(bad), String(bad));
});
test('a show tonight comes first, with dinner over before it starts', () => {
  const n = go({ events: [show('Jazz', 1260)] }), [a, b] = n.stops;
  assert.equal(b.kind, 'event'); assert.equal(b.arr, 1260); assert.ok(a.arr >= 1110 && a.arr + 75 + b.tr <= 1260);
});
test('a matinee, a parking pass or a midnight start is not an evening show', () => {
  for (const e of [show('Matinee', 810), show('Jazz parking', 1260), show('Late', 1400)]) assert.equal(go({ events: [e] }).stops[1].kind, 'place', e.properties.t);
});
test('a place with no hours on file is used only when nothing else fits, and is not called open', () => {
  const bare = [place(20, FOOD), place(21, 'Nightlife')], d = { 20: { pt: 'Restaurant' }, 21: { pt: 'Bar' } };
  const n = go({ places: bare, D: d }); assert.equal(n.stops[0].op, null);
  assert.equal(go({ places: [...places, ...bare], D: { ...D, ...d } }).stops.every(s => s.op === true), true);
});
test('dinner is not a pancake house', () => {
  const p = [place(30, FOOD, { n: 'Pancake House', r: 90000, ra: 5 }), ...places], n = go({ places: p, D: { ...D, 30: { pt: 'Restaurant', h: EVENING } } }); assert.notEqual(n.stops[0].f.properties.i, 30);
});
test('nothing to offer gives null, never half an evening', () => { assert.equal(go({ places: [places[0]] }), null); assert.equal(go({ places: [] }), null); });
test('the hour decides which evening, and a table can always still be had', () => {
  assert.deepEqual(T.when(9 * 60), { day: 0, table: 1110 }); assert.deepEqual(T.when(19 * 60), { day: 0, table: 1185 }); assert.equal(T.when(21 * 60).day, 1);
  for (let m = 0; m < 1440; m++) { const w = T.when(m); assert.ok(w.table <= 21 * 60, String(m)); assert.ok(w.day === 1 || w.table >= m + 40, String(m)); assert.ok(go({ table: w.table }), String(m)); }
});
test('the live feed is read for one day, in the city\'s own time, without cancelled shows', () => {
  const x = { title: 'A', starts_local: '2026-12-24T19:30:00', latitude: 29.7, longitude: -95.3, venue_name: 'Hall', primary_category: 'Music' };
  const r = T.shows([x, { ...x, status: 'cancelled' }, { ...x, starts_local: '2026-12-25T19:30:00' }, { ...x, latitude: null }, { ...x, starts_local: null }, null], M, '2026-12-24');
  assert.equal(r.length, 1); assert.equal(r[0].min, 1170); assert.equal(r[0].properties.v, 'Hall');
});

/* ---- City passport */
const area = (id, label, latitude, longitude, kind = 'suburb') => ({ id, label, latitude, longitude, kind });
const AREAS = [area('heights', 'The Heights', 29.7987, -95.3984), area('downtown', 'Downtown', 29.7589, -95.3677), area('midtown', 'Midtown', 29.7404, -95.3779), area('woodlands', 'The Woodlands', 30.17317, -95.51318, 'city')];
test('a place is stamped for its own neighborhood, else the nearest one, else none', () => {
  assert.equal(P.areaOf({ neighborhood: 'Heights', latitude: 29.76, longitude: -95.37 }, AREAS).id, 'heights');
  assert.equal(P.areaOf({ neighborhood: null, latitude: 29.757, longitude: -95.366 }, AREAS).id, 'downtown');
  assert.equal(P.areaOf({ latitude: 30.21, longitude: -95.51 }, AREAS).id, 'woodlands');
  assert.equal(P.areaOf({ latitude: 29.5518, longitude: -95.0981 }, AREAS), null);
  assert.equal(P.areaOf({ latitude: null, longitude: null }, AREAS), null);
});
test('the busiest neighborhoods in town come first, far suburbs last, nine to a page', () => {
  assert.deepEqual(P.inOrder(AREAS, 29.7604, -95.3698).map(a => a.id), ['heights', 'downtown', 'midtown', 'woodlands']);
  assert.deepEqual(P.inOrder([...AREAS, area('typo', 'Down Town', 29.7601, -95.3680)], 29.7604, -95.3698).map(a => a.id), ['heights', 'downtown', 'midtown', 'woodlands']);
  assert.deepEqual(P.inOrder([AREAS[3], ...AREAS.slice(0, 3)], 29.7604, -95.3698).map(a => a.id), ['heights', 'downtown', 'midtown', 'woodlands']);
  const many = [...Array(20)].map((_, i) => area('a' + i, 'A' + i, 29 + i, -95)), st = ids => Object.fromEntries(ids.map(i => ['a' + i, {}]));
  assert.deepEqual(P.pagesOf(many, {}).map(p => p.n), [1]);
  assert.deepEqual(P.pagesOf(many, st([0, 12])).map(p => [p.n, p.got]), [[1, 1], [2, 1]]);
  const full = P.pagesOf(many, st([0, 1, 2, 3, 4, 5, 6, 7, 8])); assert.deepEqual(full.map(p => [p.n, p.full]), [[1, true], [2, false]]);
  assert.equal(P.pagesOf(many, st([...Array(20).keys()])).every(p => p.full), true); assert.deepEqual(P.pagesOf([], {}), []);
});
test('stamps leave this phone with the account', () => assert.match(read('auth_state.js'), /ACCOUNT_KEYS = \[[^\]]*'atlas\.passport'/));
test('both load after what they use', () => {
  const html = read('index.html'), i = f => { const n = html.indexOf(`<script src="${f}?`); assert.ok(n > 0, f); return n; };
  assert.ok(i('people.js') < i('tonight.js') && i('weather.js') < i('tonight.js') && i('wallet.js') < i('passport.js'));
});
test('an answer that comes late never replaces a newer one', () => assert.match(read('tonight.js'), /^\s*if \(mine !== run\) return;/m));
test('every postcard button can be reached: the sheet scrolls when it is taller than the screen', () => assert.match(read('postcard.js'), /\.nvpc\{[^}]*min-height:0;overflow:auto/));
