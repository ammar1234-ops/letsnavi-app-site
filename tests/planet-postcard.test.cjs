const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
require('../people.js'); require('../planet.js'); require('../postcard.js');
const P = globalThis.NAVI_PLANET, C = globalThis.NAVI_POSTCARD, folk = globalThis.NAVI_FOLK;
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };

const buildings = n => { let k = 0; for (let s = 1; s <= P.SPOTS; s++) if (P.floorsOf(s, n) >= 0) k++; return k; };
const floors = n => { let k = 0; for (let s = 1; s <= P.SPOTS; s++) k += Math.max(0, P.floorsOf(s, n)); return k; };

test('one building for each place, then one floor for each place, until the planet is full', () => {
  for (const n of [0, 1, 14, 23, 24]) { assert.equal(buildings(n), n); assert.equal(floors(n), 0); }
  for (const n of [25, 48, 95, 96]) { assert.equal(buildings(n), P.SPOTS); assert.equal(floors(n), n - P.SPOTS); }
  assert.equal(floors(500), P.FULL - P.SPOTS);
});
test('the newest place is the one that pops up', () => {
  for (let n = 1; n <= P.FULL; n++) { const s = P.newest(n); assert.ok(P.floorsOf(s, n) > P.floorsOf(s, n - 1), `place ${n}`); }
  assert.equal(P.newest(0), 0); assert.equal(P.newest(P.FULL + 1), 0);
});
test('the words match the count', () => {
  assert.equal(P.line(0), 'Check in at a place to put up your first building.');
  assert.equal(P.line(1), '1 place explored. 23 spots left to fill.');
  assert.equal(P.line(23), '23 places explored. 1 spot left to fill.');
  assert.equal(P.line(30), '30 places explored. Each new place adds a floor.');
  assert.equal(P.line(1200), '1,200 places explored. Your planet is full.');
});
test('drawings are whole, carry no brand red and are hidden from screen readers', () => {
  for (const n of [0, 1, 24, 60, 96, 400, undefined]) for (const o of [{}, { walk: true }, { pop: true }]) {
    const h = P.svg(n, o); assert.match(h, /aria-hidden="true"/); assert.doesNotMatch(h, /undefined|NaN|#ff1238/i);
  }
  assert.equal((P.svg(5, { pop: true }).match(/nvpl-new/g) || []).length, 1);
  assert.doesNotMatch(folk.scene('postcard') + P.art(9), /undefined|NaN|#ff1238/i);
});
test('a postcard lists up to five stops and counts the rest', () => {
  const s = n => [...Array(n)].map((_, i) => ({ n: `Stop ${i + 1}`, tm: `${i + 1}:00 PM` }));
  assert.equal(C.words({ t: 'Fri in Houston', s: s(5) }).rows.length, 5);
  const w = C.words({ t: 'Fri in Houston', s: s(8) });
  assert.equal(w.rows.length, 5); assert.equal(w.rows[4].n, 'and 4 more stops'); assert.equal(w.sub, '8 stops · starts 1:00 PM');
  assert.equal(C.words({ s: s(1) }).sub, '1 stop · starts 1:00 PM');
});

/* The page's own link maker, reader and rebuild, run together: what goes in is what a friend opens. */
const mm = read('moments_more.js'), html = read('index.html');
const link = vm.runInNewContext(`${cut(mm, '  const b64 = s =>', '  const cityName =')}
  const cityName = () => 'Houston', clk = m => m + 'm', UUID = /^[0-9a-f-]{36}$/;
  ${cut(mm, '  const dayLabel =', '  async function shareLink')}
  ${cut(mm, '  function dayPayload', '  async function naviPayload')}
  ${cut(mm, '  function readShared', '  function openShared')}
  ({ dayPayload, planUrl, readShared })`, { btoa, atob, escape, unescape, encodeURIComponent, decodeURIComponent, SITE: 'https://x.test/' });
const place = (i, x) => ({ geometry: { coordinates: [x, 29.76] }, properties: { m: 'houston-tx', i, n: `Place ${i}`, c: 'Shopping' } });
const show = { geometry: { coordinates: [-95.36, 29.75] }, properties: { m: 'houston-tx', t: 'Late show', s: '2026-12-26T02:00:00Z', c: 'Music', v: 'The Hall' } };
const places = [place(1, -95.37), place(2, -95.35)], HOME = [-95.51234, 29.61234];
const o = { m: 'houston-tx', ints: ['Shopping', 'Music'], date: '2026-12-25', wd: 4, start: 600, end: 1320, mode: 'drive', maxLeg: 25, limit: 0, origin: HOME };
const day = { o, travel: 21, ends: 1310, spend: 40, stops: [
  { kind: 'place', id: 'p:1', f: places[0], arr: 615, stay: 60, tr: 12, lm: 'drive', xy: places[0].geometry.coordinates },
  { kind: 'place', id: 'p:2', f: places[1], arr: 700, stay: 75, tr: 9, lm: 'walk', xy: places[1].geometry.coordinates },
  { kind: 'event', id: 'e:Late show2026-12-26T02:00:00Z', e: show, arr: 1200, stay: 110, tr: 12, lm: 'drive', xy: show.geometry.coordinates }] };
const rebuild = (list, events) => vm.runInNewContext(`${cut(html, 'function sharedDay', 'async function openSaved')};sharedDay`, {
  window: { NAVI_PLACES: { features: list }, NAVI_EVENTS: { features: events } }, KM: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100, openAt: () => true });
const opened = () => link.readShared(link.planUrl(link.dayPayload(day)).split('#plan=')[1]);

test('a friend opens the same day, stop for stop and time for time', () => {
  const sp = opened(); assert.ok(sp && sp.k === 'day' && sp.h);
  const d = rebuild(places, [show])(sp.o, { s: sp.s, h: sp.h }, {});
  assert.deepEqual([...d.stops].map(s => [s.id, s.arr, s.stay, s.lm]), day.stops.map(s => [s.id, s.arr, s.stay, s.lm]));
  assert.deepEqual([d.travel, d.ends, d.spend], [21, 1310, 40]);
});
test('a place that is gone sends the plan back to be built again', () => {
  const sp = opened(); assert.equal(rebuild(places.slice(1), [show])(sp.o, sp, {}), null);
});
test('a show from the live feed travels in the link itself', () => {
  const sp = opened(), d = rebuild(places, [])(sp.o, sp, {}), e = d.stops[2];
  assert.equal(e.id, 'e:Late show2026-12-26T02:00:00Z'); assert.equal(e.e.properties.v, 'The Hall'); assert.deepEqual([...e.xy], [-95.36, 29.75]);
});
test('a link made before today still opens', () => {
  const p = JSON.parse(JSON.stringify(link.dayPayload(day))); delete p.h; p.s.forEach(x => ['a', 'd', 'r', 'l', 'e'].forEach(k => delete x[k]));
  const sp = link.readShared(link.planUrl(p).split('#plan=')[1]); assert.equal(sp.k, 'day'); assert.equal(sp.h, null);
});
test('the link never says where the sender is standing', () => {
  const raw = JSON.stringify(link.dayPayload(day)); assert.doesNotMatch(raw, /95\.51234|29\.61234/);
});
test('both load after what they use', () => {
  const at = f => { const i = html.indexOf(`<script src="${f}?`); assert.ok(i > 0, f); return i; };
  assert.ok(at('people.js') < at('planet.js') && at('wallet.js') < at('planet.js') && at('social.js') < at('postcard.js') && at('postcard.js') < at('moments_more.js'));
});
