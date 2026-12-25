'use strict';
/* 24 Dec 2026, from a review of the live app: "the map turns off the sharp satellite layer for the rest of the visit after 6 slow tiles, so
   the tour zooms into low-res imagery." satellite.js runs here whole, with a photo server that is slow, refuses, or is not there, and a
   clock of its own. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../tour_core.js');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'satellite.js'), 'utf8');
const near = v => Array.isArray(v) ? v.at(-1) : v; // a value that changes with the zoom, as a stop at zoom 17 has it
const PLACE = [-95.36395, 29.75382], tick = () => new Promise(r => setImmediate(r));

function page({ mode = 'satellite', saveData = false, light = false, server = () => ({ ok: 1 }) } = {}) {
  let now = 1e6, id = 0; const timers = new Map(), on = {}, layout = {}, paint = {}, asked = [], layers = {}, sources = {}, protocols = {}, toasts = [], seen = [];
  const config = { MAX_PARALLEL_IMAGE_REQUESTS: 16, MAX_PARALLEL_IMAGE_REQUESTS_PER_FRAME: 8, WORKER_URL: '' }, once = {};
  const map = { on: (t, f) => (on[t] ||= []).push(f), once: (t, f) => (once[t] ||= []).push(f), off() {}, getSource: i => sources[i], addSource: (i, s) => { sources[i] = s; }, getLayer: i => layers[i], addLayer: l => { layers[l.id] = l; },
    setLayoutProperty: (i, p, v) => { (layout[i] ||= {})[p] = v; }, setPaintProperty: (i, p, v) => { (paint[i] ||= {})[p] = v; if (i === 'sat' && p === 'raster-opacity') seen.push(near(v)); }, isSourceLoaded: () => false, querySourceFeatures: () => [] };
  const store = {}; if (mode === 'satellite') store['atlas.mapmode'] = 'satellite';
  // the photo server: server(address, how many times it was asked before) says {ok}, {status}, {drop: true}, and after how long
  const fetch = (url, o = {}) => new Promise((res, rej) => {
    const n = asked.filter(a => a.url === url).length, a = { url, at: now, o }; asked.push(a); const r = server(url, n) || {};
    if (o.signal) o.signal.addEventListener('abort', () => { a.cut = now; rej(Object.assign(new Error('aborted'), { name: 'AbortError' })); });
    const t = ++id; timers.set(t, { at: now + (r.ms || 0), f: () => { a.done = now; if (r.drop) rej(new TypeError('Failed to fetch')); else res({ ok: !!r.ok, status: r.ok ? 200 : r.status, arrayBuffer: async () => new TextEncoder().encode(url).buffer }); } });
  });
  const env = { console, map, maplibregl: { config, addProtocol: (k, f) => { protocols[k] = f; } }, fetch, AbortController, URLSearchParams, location: { search: '' }, navigator: { connection: { saveData } }, localStorage: { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } },
    document: { getElementById: () => null, documentElement: { classList: { contains: () => false, toggle() {} } } }, addEventListener() {}, dispatchEvent() {}, Event: class {}, requestAnimationFrame: f => f(), LT: () => light, MAP_LIGHT: [], jclone: v => JSON.parse(JSON.stringify(v)), layerOf: () => null, toast: t => toasts.push(t), NAVI_TOUR: T,
    Date: { now: () => now }, setTimeout: (f, ms) => { timers.set(++id, { at: now + (ms || 0), f }); return id; }, clearTimeout: t => timers.delete(t) };
  env.window = env; vm.runInNewContext(SRC, env);
  const p = { env, map, seen, layout, paint, asked, config, toasts, layers, sources, M: env.NAVI_MAP, now: () => now,
    async run(ms) { const end = now + ms; await tick(); for (;;) { const [k, t] = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0] || []; if (!t) break; timers.delete(k); now = Math.max(now, t.at); t.f(); await tick(); } now = end; await tick(); },
    // what a stop at zoom 17 stands on: the photo, or the Map's own ground
    stands() { assert.deepEqual(paint.sat['raster-opacity'], paint['sat-hi']['raster-opacity']); return near(paint.sat['raster-opacity']) ? 'photo' : 'ground'; }, moves() { (once.movestart || []).splice(0).forEach(f => f()); },
    fire: (t, e) => (on[t] || []).forEach(f => f(e)), async ready() { (once.load || []).forEach(f => f()); await p.run(5100); },
    // the map asks for one of its close-in tiles, as MapLibre does, and may take it back
    tile(t) { const ctl = new AbortController(), url = 'navi-hi://' + address(t), r = { state: 'loading', ctl }; r.p = Promise.resolve(protocols['navi-hi'](({ url }), ctl)).then(v => { r.state = 'loaded'; r.data = v.data; }, e => { r.state = 'errored'; r.status = e.status; }); return r; } };
  return p;
}
const PLUS = /const PLUS='([^']+)'/.exec(SRC)[1], address = t => T.tileUrl(PLUS, t), CLOSE = T.stopTiles(...PLACE, { bearing: 12 }).filter(t => t.src === 'sat-hi');

test('no number of failures takes the close-in photos off the map', async () => {
  const p = page(); await p.ready(); assert.equal(p.layout['sat-hi'].visibility, 'visible');
  for (let i = 0; i < 40; i++) { p.fire('error', { sourceId: 'sat-hi', error: new Error('Could not load image') }); assert.equal(p.layout['sat-hi'].visibility, 'visible', `after ${i + 1}`); }
  assert.equal(p.M.get(), 'satellite'); assert.deepEqual(p.toasts, []);
});

test('the photo the map asks for is the one the server draws, through the loader', async () => {
  const p = page(); await p.ready(); assert.equal(p.sources['sat-hi'].tiles[0], 'navi-hi://' + PLUS);
  const t = p.tile(CLOSE[0]); await p.run(10); assert.equal(t.state, 'loaded'); assert.equal(new TextDecoder().decode(t.data), address(CLOSE[0]));
});

test('a photo refused or cut off is asked for again while it is in view, and comes in with no help from the camera', async () => {
  for (const [what, r] of [['refused', { status: 504, ms: 10000 }], ['no network', { drop: true }]]) {
    const p = page({ server: (u, n) => n < 3 ? r : { ok: 1, ms: 9000 } }); await p.ready(); const from = p.asked.length, t = p.tile(CLOSE[0]);
    await p.run(5 * 60000); assert.equal(t.state, 'loaded', what); const a = p.asked.slice(from); assert.equal(a.length, 4, what);
    const waits = a.slice(1).map((x, i) => (x.at - a[i].done) / 1000); assert.deepEqual(waits, [2, 10, 15], `${what}: the waits grow`);
  }
});

test('a slow photo is waited for, not cut off at 15 seconds, and one that never answers is asked for again', async () => {
  const p = page({ server: () => ({ ok: 1, ms: 22000 }) }); await p.ready(); const t = p.tile(CLOSE[0]); await p.run(23000); assert.equal(t.state, 'loaded'); assert.equal(p.asked.length, 1);
  const q = page({ server: (u, n) => n ? { ok: 1 } : { ok: 1, ms: 1e9 } }); await q.ready(); const s = q.tile(CLOSE[0]); await q.run(48000); assert.equal(s.state, 'loaded'); assert.equal(q.asked.length, 2);
});

test('a photo out of view is let go: its request stops and it is not asked for again', async () => {
  const p = page({ server: () => ({ status: 504, ms: 10000 }) }); await p.ready(); const t = p.tile(CLOSE[0]); await p.run(4000); t.ctl.abort(); await p.run(10 * 60000);
  assert.equal(p.asked.length, 1); assert.equal(p.asked[0].cut !== undefined, true); assert.equal(t.state, 'errored');
  // let go while it waits to ask again
  const q = page({ server: () => ({ drop: true }) }); await q.ready(); const s = q.tile(CLOSE[0]); await q.run(1000); s.ctl.abort(); await q.run(10 * 60000); assert.equal(q.asked.length, 1);
});

test('where there is no photo (404) the map hears it, and it is not asked for again', async () => {
  const p = page({ server: () => ({ status: 404 }) }); await p.ready(); const t = p.tile(CLOSE[0]); await p.run(10 * 60000); assert.deepEqual([t.state, t.status, p.asked.length], ['errored', 404, 1]);
});

test('a stop’s photos fetched ahead are there at once when the camera lands, each asked for once', async () => {
  const p = page({ server: () => ({ ok: 1, ms: 12000 }) }); await p.ready(); const w = p.M.warm(PLACE, { bearing: 12 }); await p.run(6000);
  const early = p.tile(CLOSE[0]); await p.run(6500); assert.equal(early.state, 'loaded', 'the map waits on the request already under way'); await w.hi; await w.base;
  const tiles = CLOSE.map(t => p.tile(t)); await p.run(0); assert.deepEqual([...new Set(tiles.map(t => t.state))], ['loaded']);
  const close = p.asked.filter(a => a.url.startsWith('https://imagery.')); assert.equal(close.length, CLOSE.length); assert.equal(new Set(close.map(a => a.url)).size, CLOSE.length);
});

test('the photo map waiting behind slow close-in photos is not held up: each one waited for adds a place', async () => {
  const p = page({ server: () => ({ ok: 1, ms: 20000 }) }); await p.ready(); const tiles = CLOSE.map(t => p.tile(t)); await p.run(100);
  assert.deepEqual([p.config.MAX_PARALLEL_IMAGE_REQUESTS, p.config.MAX_PARALLEL_IMAGE_REQUESTS_PER_FRAME, p.config.WORKER_URL], [16 + CLOSE.length, 8 + CLOSE.length, '']);
  tiles[0].ctl.abort(); await p.run(100); assert.equal(p.config.MAX_PARALLEL_IMAGE_REQUESTS_PER_FRAME, 8 + CLOSE.length - 1);
  await p.run(20000); assert.deepEqual([p.config.MAX_PARALLEL_IMAGE_REQUESTS, p.config.MAX_PARALLEL_IMAGE_REQUESTS_PER_FRAME], [16, 8]);
});

test('a tour that flies on leaves the older stops’ photos, keeps the ones the next stop needs too, and stops asking after a minute', async () => {
  const p = page({ server: u => u.includes('imagery.') ? { status: 504, ms: 10000 } : { ok: 1 } }); await p.ready();
  const at = i => [PLACE[0] + i * 0.05, PLACE[1]], mine = i => new Set(T.stopTiles(...at(i), { bearing: 12 }).filter(t => t.src === 'sat-hi').map(address)), open = i => p.asked.filter(a => mine(i).has(a.url) && a.done === undefined && a.cut === undefined).length;
  for (const i of [0, 0, 1, 2]) p.M.warm(at(i), { bearing: 12 }); await p.run(10); assert.ok(open(0) > 0, 'asked for twice, dropped once: still wanted');
  p.M.warm(at(3), { bearing: 12 }); await p.run(10); assert.equal(open(0), 0); assert.ok(open(1) > 0 && open(2) > 0 && open(3) > 0);
  await p.run(61000); const n = p.asked.length; await p.run(10 * 60000); assert.equal(p.asked.length, n);
});

test('a photo-map tile the server failed is asked for again by the next stop; a place with none is not', async () => {
  for (const [r, times] of [[{ status: 503 }, 2], [{ status: 404 }, 1]]) { const p = page({ server: () => r }); await p.ready(); for (let i = 0; i < 2; i++) { p.M.warm(PLACE, { bearing: 12, hi: false }); await p.run(100); }
    const n = T.stopTiles(...PLACE, { bearing: 12, hi: false }).length; assert.equal(p.asked.length, n * times, String(r.status)); }
});

test('nothing is fetched ahead in Map mode or with Data Saver on', async () => {
  for (const o of [{ mode: 'map' }, { saveData: true }]) { const p = page(o); await p.ready(); p.M.warm(PLACE, { bearing: 12 }); await p.run(1000); assert.equal(p.asked.length, 0); }
});

test('with no photo map at all the plain map comes back, as before', async () => {
  const p = page(); await p.ready(); for (let i = 0; i < 8; i++) p.fire('error', { sourceId: 'sat', error: new Error('Could not load image') });
  assert.equal(p.M.get(), 'map'); assert.equal(p.layout['sat-hi'].visibility, 'none'); assert.match(p.toasts[0], /not loading right now/);
});

/* The same review: "so the tour zooms into low-res imagery". */
const NEXT = [-95.35884, 29.75461];

test('a stop whose photos are not in yet stands on the Map’s own ground, and the photo comes in once they all are', async () => {
  const p = page({ server: () => ({ ok: 1, ms: 12000 }) }); await p.ready(); p.M.stop(PLACE, { bearing: 12 }); await p.run(400); assert.equal(p.stands(), 'photo', 'still flying');
  await p.run(200); assert.equal(p.stands(), 'ground'); assert.equal(p.paint.sat['raster-opacity'][4], 1, 'from above, where the photo map is sharp, the photo stays');
  await p.run(11000); assert.equal(p.stands(), 'ground'); await p.run(1000); assert.equal(p.stands(), 'photo');
});

test('a stop with one photo missing stays on the ground, however many fail', async () => {
  const last = address(CLOSE.filter(t => t.z >= 17).at(-1)), p = page({ server: u => u === last ? { status: 504, ms: 10000 } : { ok: 1, ms: 300 } }); await p.ready(); p.M.stop(PLACE, { bearing: 12 });
  await p.run(13400); assert.equal(p.stands(), 'ground');
});

test('photos fetched ahead, or quick ones, show no change at all', async () => {
  for (const early of [true, false]) { const p = page({ server: () => ({ ok: 1, ms: 300 }) }); await p.ready(); if (early) { p.M.warm(PLACE, { bearing: 12 }); await p.run(1000); }
    p.M.stop(PLACE, { bearing: 12 }); await p.run(5000); assert.deepEqual([...new Set(p.seen)], [1], early ? 'fetched ahead' : 'quick'); }
});

test('flying on between two slow stops keeps the ground, with no stretched photo in between; a stop that is ready gets its photo at once', async () => {
  const p = page({ server: () => ({ ok: 1, ms: 20000 }) }); await p.ready(); p.M.stop(PLACE, { bearing: 12 }); await p.run(6000); assert.equal(p.stands(), 'ground');
  p.seen.length = 0; p.M.stop(NEXT, { bearing: 122 }); await p.run(6000); assert.deepEqual([...new Set(p.seen)], [0]);
  await p.run(20000); assert.equal(p.stands(), 'photo'); p.M.warm(PLACE, { bearing: 12 }); await p.run(21000); p.seen.length = 0; p.M.stop(PLACE, { bearing: 12 }); await p.run(3000); assert.deepEqual([...new Set(p.seen)], [1]);
});

test('after a Stop the ground stays until the camera moves, and then Satellite is as it was', async () => {
  const p = page({ server: () => ({ status: 504, ms: 10000 }) }); await p.ready(); p.M.stop(PLACE, { bearing: 12 }); await p.run(3000); p.M.stop(null); await p.run(3000); assert.equal(p.stands(), 'ground');
  p.moves(); assert.equal(p.stands(), 'photo'); const n = p.asked.length; await p.run(10 * 60000); assert.equal(p.asked.length, n, 'and nobody asks for the stop’s photos any more'); assert.equal(p.stands(), 'photo');
  // stopped in the first half second of the flight: nothing changes later
  const q = page({ server: () => ({ status: 504, ms: 10000 }) }); await q.ready(); q.M.stop(PLACE, { bearing: 12 }); await q.run(200); q.M.stop(null); await q.run(5000); assert.deepEqual([...new Set(q.seen)], [1]);
  // stopped, and on again from there
  const r = page({ server: () => ({ ok: 1, ms: 4000 }) }); await r.ready(); r.M.stop(PLACE, { bearing: 12 }); await r.run(1000); r.M.stop(null); r.M.stop(NEXT, { bearing: 52 }); r.moves(); await r.run(1000); assert.equal(r.stands(), 'ground'); await r.run(4000); assert.equal(r.stands(), 'photo');
});

test('Satellite switched on or off by hand during a stop shows what was asked for, at once', async () => {
  const p = page({ server: () => ({ status: 504, ms: 10000 }) }); await p.ready(); p.M.stop(PLACE, { bearing: 12 }); await p.run(3000); assert.equal(p.stands(), 'ground');
  p.M.set('map', { quiet: true }); assert.equal(p.layout.sat.visibility, 'none'); p.M.set('satellite', { quiet: true }); assert.equal(p.stands(), 'photo'); await p.run(5000); assert.equal(p.stands(), 'photo');
  const q = page({ mode: 'map', server: () => ({ ok: 1 }) }); await q.ready(); q.M.stop(PLACE, { bearing: 12 }); await q.run(5000); assert.deepEqual([q.asked.length, q.seen.length], [0, 0], 'Map mode has no photos to wait for');
});

test('white mode: street names are dark on the ground and white again over the photo; dark mode leaves them white', async () => {
  for (const light of [true, false]) { const p = page({ light, server: () => ({ ok: 1, ms: 9000 }) }); await p.ready(); const ink = () => near(p.paint['sat-road-names']['text-color']).toLowerCase();
    p.M.stop(PLACE, { bearing: 12 }); await p.run(2000); assert.equal(ink(), light ? '#111216' : '#ffffff'); await p.run(8000); assert.equal(ink(), '#ffffff'); }
});

test('the tour says where it is flying and how it will stand there, and when it is over', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), body = (from, to) => { const a = html.indexOf(from); return html.slice(a, html.indexOf(to, a)); };
  const next = body('function nextStop(){', 'let shotTimer=0;'), halt = body('function haltTour(){', 'function stopTour(){');
  assert.match(next, /NAVI_MAP\.stop\(xy,\{bearing:flight\.bearing\}\)/); assert.ok(next.indexOf('NAVI_MAP.stop(') < next.indexOf('flyFlat(flight'), 'before the flight'); assert.match(halt, /NAVI_MAP\.stop\(null\)/);
});
