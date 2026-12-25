'use strict';
/* 24 Dec 2026, Ammar: "When you are doing a tour, the animations come out blurry. But when you actually click the pin, the animation is
   able to fully load and it isn't blurry. Fix this inconsistency." A stop of the tour is drawn by the same code as a tapped pin's card,
   beside the same lit pin, from the same camera. cardscene.js runs here whole, on a flat stand-in for the map. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const html = read('index.html');
const plain = v => JSON.parse(JSON.stringify(v));
const PLACE = [-95.36, 29.76], M = 111320, MX = M * Math.cos(PLACE[1] * Math.PI / 180);

/* An iPhone (440 x 956, three device pixels to one) with the search bar, the tour card, the Filter button and the chat bar where they are. */
function phone({ W = 440, H = 956, dpr = 3, reduced = false, reach = () => 20, card = { top: 80, foot: 500 } } = {}) {
  const frames = [], timers = [], draws = [], on = {}, heard = {}, names = { n: 0 };
  const classes = (...c) => { const s = new Set(c); return { contains: x => s.has(x), add: x => s.add(x), remove: x => s.delete(x) }; };
  const el = (l, t, r, b, more = {}) => ({ hidden: false, classList: classes(), offsetWidth: r - l, offsetTop: t, style: { setProperty(k, v) { this[k] = v; } }, getClientRects: () => [1], before() {}, append() {}, setAttribute() {},
    getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }), ...more });
  const els = { tourResume: el(0, 0, 0, 0), holo: el(55, card.top, 385, card.foot), askbar: el(12, H - 210, W - 12, H - 85), cbMsg: el(0, 0, 1, 1, { hidden: true }), cbCard: el(0, 0, 1, 1) };
  const page = { '.topbar': el(12, 12, W - 90, 64), '.filterbtn': el(12, H - 270, 125, H - 222), '#metroBtn': el(W - 130, 90, W - 12, 134), '.wxchip': el(W - 180, 12, W - 12, 64), '.mapctl': el(W - 60, H - 400, W - 12, H - 290), '#cbCard .lcard': null };
  // a canvas that knows how it is scaled when the scene is drawn on it
  const canvas = () => { const c = { width: 0, height: 0, style: {}, setAttribute() {} }; let m = [1, 0, 0], st = [];
    c.ctx = { canvas: c, save() { st.push([...m]); }, restore() { m = st.pop(); }, setTransform(a) { m = [a, 0, 0]; }, translate(x, y) { m[1] += m[0] * x; m[2] += m[0] * y; }, scale(k) { m[0] *= k; }, clearRect() { draws.length = 0; }, get m() { return m; } };
    c.getContext = () => c.ctx; return c; };
  const cam = { at: PLACE, zoom: 17, bearing: 0, pad: { left: 0, right: 0, top: 0, bottom: 0 }, moving: false, wait: [], eased: 0 };
  const px = () => 1 / (156543.034 * Math.cos(PLACE[1] * Math.PI / 180) / 2 ** cam.zoom / 2);
  const mid = () => [W / 2 + (cam.pad.left - cam.pad.right) / 2, H / 2 + (cam.pad.top - cam.pad.bottom) / 2];
  const map = { getZoom: () => cam.zoom, isMoving: () => cam.moving, on: (t, f) => { (on[t] ||= []).push(f); }, once: (t, f) => cam.wait.push(f), stop() {}, getSource: () => null,
    project(p) { const e = (p[0] - cam.at[0]) * MX, n = (p[1] - cam.at[1]) * M, b = cam.bearing * Math.PI / 180, [x, y] = mid(); return { x: x + (e * Math.cos(b) - n * Math.sin(b)) * px(), y: y - (e * Math.sin(b) + n * Math.cos(b)) * px() * 0.47 }; },
    unproject([x, y]) { const [X, Y] = mid(), u = (x - X) / px(), v = -(y - Y) / px() / 0.47, b = cam.bearing * Math.PI / 180; return { lng: cam.at[0] + (u * Math.cos(b) + v * Math.sin(b)) / MX, lat: cam.at[1] + (-u * Math.sin(b) + v * Math.cos(b)) / M }; },
    easeTo(o) { cam.at = o.center; cam.pad = o.padding; cam.moving = true; cam.eased++; } };
  const land = () => { cam.moving = false; const w = cam.wait; cam.wait = []; w.forEach(f => f()); };
  const body = classes(), S3 = { kinds: ['concert', 'happy', 'other'], reach: () => S3.r, r: 0, draw(c, m, at, scene, t, a) { S3.r = reach(t); if (c.canvas.width > 1) { const p = map.project(at); draws.push({ k: c.m[0], x: (c.m[1] + c.m[0] * p.x) / dpr, y: (c.m[2] + c.m[0] * p.y) / dpr, scene: scene.k, t, a }); } } };
  const cv = canvas(); let made = 0;
  const env = { console, Math, Number, isFinite, Promise, innerWidth: W, innerHeight: H, devicePixelRatio: dpr, REDUCED: reduced, map, showCard: async () => {}, cbOwner: '', detailOf: async () => ({}), groupOf: () => 'food', NAVI_PINS: { refresh: () => names.n++ },
    NAVI_SCENES3D: S3, NAVI_SCENES: { sceneOf: () => ({ k: 'concert' }) }, getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1' }), MutationObserver: class { constructor(f) { env.seen = f; } observe() {} },
    requestAnimationFrame: f => frames.push(f), setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: i => { timers[i - 1] = () => {}; }, addEventListener() {},
    document: { body: { classList: body }, documentElement: { dataset: {} }, addEventListener: (t, f) => { (heard[t] ||= []).push(f); }, head: { append() {} }, getElementById: id => els[id], querySelector: s => page[s] || null, createElement: t => t === 'canvas' ? (made++ ? canvas() : cv) : {} } };
  env.window = env; vm.runInNewContext(read('cardscene.js'), env);
  let now = 1000;
  return { env, els, page, body, cam, draws, names, cv, land, hear: t => heard[t].forEach(f => f()), state: () => env.NAVI_CARDSCENE.state(),
    // draws for ms at so many frames a second
    run(ms, fps = 60) { const end = now + ms; for (; now < end; now += 1000 / fps) { const f = frames.splice(0); f.forEach(g => g(now)); } return draws.at(-1); },
    timers() { timers.splice(0).forEach(f => f()); },
    stop(o = {}) { body.add('touring'); els.holo.classList.add('on'); const told = []; env.NAVI_CARDSCENE.stop({ n: 'House of Blues', c: 'Music', pid: 7 }, o.at || PLACE, {}, () => card.foot, () => told.push(1)); return told; } };
}

test('a stop shows the pin with its scene beside it, whole, in the gap between the tour card and the chat bar', () => {
  const p = phone(), told = p.stop(); p.run(60);
  assert.equal(p.draws.length, 0, 'nothing is drawn while the pin is still on its way into the gap');
  p.land(); const d = p.run(1800), s = p.state(), box = p.env.NAVI_CARDSCENE.rect();
  assert.deepEqual([told.length, s.tour, s.framed, s.scene, s.a, s.pinInGap], [1, true, true, 'concert', 1, true]);
  assert.ok(box[0] > s.pin[0] + 20 || box[2] < s.pin[0] - 20, `the scene ${box.map(Math.round)} stands clear of the pin at ${s.pin}`);
  assert.ok(box[1] >= 500 && box[3] <= 956 - 210, `${box.map(Math.round)} is under the card and over the chat bar`);
  assert.ok(Math.abs(d.x - s.anchor[0]) < 1 && Math.abs(d.y - s.anchor[1]) < 1, 'and that is where it is drawn');
  assert.ok(p.names.n > 0, 'the pins’ names are placed clear of it');
  assert.equal(p.els.holo.style['--stem'], `${s.pin[0] - 55}px`, 'the card’s line hangs over the pin');
});

test('it is as sharp as the phone can show: one drawing unit is the screen’s own three pixels', () => {
  const p = phone(); p.stop(); p.land(); const d = p.run(1000);
  assert.deepEqual([p.cv.width, p.cv.height], [440 * 3, 956 * 3]); assert.equal(d.k, 3);
});

test('it comes in by the clock: just as soon on a phone that manages four pictures a second', () => {
  for (const fps of [60, 4]) { const p = phone(); p.stop(); p.land(); assert.ok(p.run(1250, fps).a > 0.95, `${fps} a second`); }
});

test('its pin, its place and its size hold still while the camera turns, whatever its figures do', () => {
  const p = phone({ reach: t => 11 + 13 * Math.abs(Math.sin(t)) }); p.stop(); p.land(); p.run(1200); const was = p.state(), first = p.draws.at(-1), sizes = new Set(), spots = new Set();
  for (let b = 0; b <= 70; b += 2) { p.cam.bearing = b; const d = p.run(120), s = p.state(); sizes.add(d.k.toFixed(3)); spots.add(`${Math.round(d.x)},${Math.round(d.y)} ${s.pin}`); }
  assert.deepEqual([...sizes], [first.k.toFixed(3)]); assert.deepEqual([...spots], [`${was.anchor} ${was.pin}`]);
  // the camera rises over a tower in its way (tourLift): the figures keep their size on screen
  const U = z => Math.max(0.5, Math.min(1.6, (z - 14) / 2.2)); p.cam.zoom = 16.4; const d = p.run(120); assert.ok(Math.abs(d.k * U(16.4) - first.k * U(17)) < 0.01);
});

test('when the tour flies on, the scene goes and the next one waits for its own pin', () => {
  const p = phone(); p.stop(); p.land(); p.run(1200);
  p.els.holo.classList.remove('on'); p.run(100); assert.ok(p.draws.at(-1).a < 1); p.run(900); assert.equal(p.draws.length, 0); assert.equal(p.state().scene, null);
  // Next pressed while a stop is still being put in its gap: the stop left behind says nothing and starts no circle
  const q = phone(), told = q.stop(); q.els.holo.classList.remove('on'); q.run(40); q.land(); q.run(600); assert.deepEqual([told.length, q.draws.length], [0, 0]);
});

test('See more over the tour hides it, Back brings it back; a turned phone puts the pin in its new gap', () => {
  const p = phone(); p.stop(); p.land(); p.run(1200);
  p.body.add('pfopen'); p.env.seen(); p.run(1500); assert.equal(p.state().a, 0.02); p.body.remove('pfopen'); p.env.seen(); p.run(1800); assert.equal(p.state().a, 1);
  const eased = p.cam.eased; p.env.seen(); p.timers(); assert.equal(p.cam.eased, eased, 'nothing changed: the camera is left turning');
  p.env.innerHeight = 700; p.els.askbar.offsetTop = 640; p.env.seen(); p.timers(); assert.equal(p.cam.eased, eased + 1);
});

test('while the phone\'s keyboard is up the map does not move, whatever the chat bar does; it looks again once the keyboard is down (Ammar, 25 Dec 2026)', () => {
  const p = phone(); p.stop(); p.land(); p.run(1200); const eased = p.cam.eased, root = p.env.document.documentElement;
  root.dataset.kbon = '1'; p.els.askbar.getBoundingClientRect = () => ({ left: 12, top: 380, right: 428, bottom: 540, width: 416, height: 160 }); p.els.askbar.offsetTop = 600; p.env.seen(); p.timers(); assert.equal(p.cam.eased, eased);
  delete root.dataset.kbon; p.hear('navikeysdown'); p.timers(); assert.equal(p.cam.eased, eased + 1, 'the bar grew meanwhile, so the pin is put in its new gap');
});

test('with reduced motion a stop shows one still picture, at once', () => {
  const p = phone({ reduced: true }); p.stop(); p.land(); const d = p.run(50, 60); assert.equal(d.a, 1); const t = d.t; p.run(1000); assert.equal(p.draws.at(-1).t, t);
});

test('a tapped pin’s card is drawn as before, and opens its own even on the pin the tour is at', async () => {
  const p = phone(); p.stop(); p.land(); p.run(1200);
  p.els.holo.classList.remove('on'); p.body.remove('touring'); p.els.cbMsg.hidden = false; p.env.cbOwner = 'listing'; p.page['#cbCard .lcard'] = { classList: { contains: () => false } };
  await p.env.showCard({ n: 'House of Blues', c: 'Music', pid: 7 }, PLACE); p.land(); p.run(1500); const s = p.state();
  assert.deepEqual([s.tour, s.on, s.framed, s.scene, s.a, s.pinInGap], [false, true, true, 'concert', 1, true]); assert.equal(p.draws.at(-1).k, 3 * s.k);
});

/* ---- the page around it */
test('a stop is seen from where a tapped pin is seen, and the page draws nothing of its own over it', () => {
  assert.deepEqual(plain(vm.runInNewContext('(' + /const CLOSE_UP=(\{[^}]*\})/.exec(html)[1] + ')')), { zoom: 17, pitch: 62 });
  assert.match(cut(html, 'function focusOn(', '/* The event rings at rest'), /zoom:Math\.max\(CLOSE_UP\.zoom,map\.getZoom\(\)\),pitch:CLOSE_UP\.pitch/);
  const next = cut(html, 'function nextStop(){', 'let shotTimer=0;'); assert.match(next, /flight=\{center:xy,\.\.\.CLOSE_UP,/); assert.match(next, /lightStop\(p\)/);
  assert.match(cut(html, 'function tourCenter(', 'function whenDrawn'), /NAVI_CARDSCENE\.stop\(p,holoAt,d,holoFoot,circle\)/);
  assert.doesNotMatch(html, /id="crowd"|seedCrowd|crowdFolk|holoScene|NAVI_SCENES3D\.draw/, 'no second drawing of the scene and no crowd over it');
  // each of these files changed for this, so its mark is from 24 December or later: a phone fetches it again
  for (const f of ['cardscene.js', 'pins.js', 'dbpins.js', 'tour_core.js']) assert.ok(+(new RegExp(`<script src="${f.replace('.', '\\.')}\\?v=(\\d{8})-`).exec(html) || [])[1] >= 20261224, f);
});

test('each stop’s own pin is the one lit from the start of its flight, and none when the tour lets go', () => {
  const lit = [], pins = { held: null }, db = { held: null };
  const P = (o, own) => ({ hold(id, draw) { assert.equal(draw, false, 'not drawn in flight'); o.held = id; }, drop(id) { if (o.held === id) o.held = null; } });
  const env = { console, focusPins: (pid, listing) => lit.push([pid, listing]), dimRings() {}, window: { NAVI_PINS: P(pins), NAVI_DBPINS: P(db) } };
  vm.createContext(env); vm.runInContext(cut(html, 'let tourPin=null;\nfunction lightStop', 'function tour(stops,m,kind){'), env); const go = c => vm.runInContext(c, env);
  go("lightStop({pid:7,n:'A'})"); assert.deepEqual([pins.held, db.held], [7, null]);
  go("lightStop({pid:'db:9',id:'9',kind:'dbplace'})"); assert.deepEqual([pins.held, db.held], [null, '9']);
  go("lightStop({t:'A show'})"); assert.equal(db.held, null); assert.deepEqual(plain(lit), [[7, true], ['db:9', true], ['__none__', true]]);
  go('lightStop({pid:7})'); pins.held = 8; go('dropStop()'); assert.equal(pins.held, 8, 'a pin tapped meanwhile keeps the light');
  assert.match(cut(html, 'function haltTour(){', 'function stopTour('), /dropStop\(\);\s*if\(map\.getLayer\('pins3d'\)\)\{focusPins\(null\);eventRings\(\);\}/);
});

test('pins.js draws the held pin even when the filter hides its kind, and lets go of it only by its own id', () => {
  const src = read('pins.js'), rule = /if\(p\.pid!==front&&\((.*)\)\)continue;/.exec(cut(src, 'function order(z,now){', '\nfunction '));
  assert.ok(rule); const skip = (front, pid, c) => vm.runInNewContext(`!!(p.pid!==front&&(${rule[1]}))`, { front, p: { pid, c }, picked: new Set(['Food']), window: {} });
  assert.deepEqual([skip(7, 7, 'Music'), skip(7, 8, 'Music'), skip(7, 8, 'Food'), skip(null, 7, 'Music')], [false, true, false, true]);
  const env = { n: 0 }; vm.createContext(env); vm.runInContext(`let front=null;const refresh=()=>n++;${cut(src, 'function hold(pid', 'window.NAVI_PINS=')}`, env); const go = c => vm.runInContext(c, env);
  go('hold(7,false)'); assert.equal(env.n, 0); go('hold(7)'); assert.equal(env.n, 1); go('drop(8)'); assert.equal(go('front'), 7); go('drop(7)'); assert.equal(go('front'), null);
});

test('an answer’s number steps back with its ring while a place is lit', () => {
  const calm = cut(html, 'function calm(on){', '/* The ground under the pins'), off = /const off=.*;/.exec(calm)[0]; assert.ok(off);
  for (const id of ['hits-ring', 'hits-num']) assert.match(calm, new RegExp(`set\\('${id}','(circle-stroke|text)-opacity',off\\?0:1\\)`), id);
});

test('a tap on the pin the tour is at opens that place, not the other one at its address', () => {
  // the finger's touch pauses the tour and puts the pin out; the tap is read after that
  let now = 5000; const down = {}, env = { console, Date: { now: () => now }, tourAt: 0, paused: 0, setOrbit() {}, map: { getCanvasContainer: () => ({ addEventListener: (t, f) => { down[t] = f; } }) }, pauseTour() { env.paused++; env.tourAt = -1; vm.runInContext('fpAt=[null,null]', env); } };
  vm.createContext(env); vm.runInContext(`let touched=false;${cut(html, 'let calmed=false,fpAt=', 'function calm(on){')}${cut(html, "['mousedown','touchstart','wheel'].forEach", '\n')}${cut(html, 'const litOr=', "map.on('click','pins3d'")}`, env);
  const pick = (...a) => { env.fs = a.map(pid => ({ properties: { pid } })); return vm.runInContext('litOr(fs).properties.pid', env); };
  vm.runInContext('fpAt=[7,true]', env); assert.equal(pick(3, 7), 7, 'a tapped pin’s own card is open'); assert.equal(pick(3, 4), 3);
  down.touchstart(); now += 120; down.mousedown(); assert.equal(env.paused, 1, 'the mouse press a phone makes up after the touch is not a second one');
  assert.equal(pick(3, 7), 7); assert.equal(pick(3, 4), 3, 'a tap elsewhere is for what is there');
  now += 2000; assert.equal(pick(3, 7), 3); assert.equal(pick(undefined, 7), undefined, 'a bundle on top is still the one pressed');
  // the pins are laid again after the tap, not under the finger; Stop and the card's cross lay them at once
  const src = cut(html, 'function haltTour(){', 'function stopTour('); assert.match(src, /refreshPins\(\);\},Date\.now\(\)-touchedAt<50\?400:0\)/);
});

/* The photo tiles MapLibre 5.8.0 drew for three stops at 390 x 844 (zoom 17, pitch 62, the pin in its gap), noted from the page. */
const SEEN = [
  { at: [-95.45892,30.16029], bearing: 71, tiles: 'sat/16/15390/27004 sat/16/15390/27005 sat/16/15389/27004 sat/16/15389/27005 sat/16/15391/27004 sat/16/15391/27003 sat/16/15392/27004 sat/16/15392/27003 sat-hi/17/30780/54009 sat-hi/17/30780/54010 sat-hi/17/30781/54009 sat-hi/17/30781/54010 sat-hi/17/30781/54008 sat-hi/16/15391/27004 sat-hi/16/15391/27003 sat-hi/15/7696/13502 sat-hi/15/7696/13501 sat-hi/18/61558/108019 sat-hi/18/61559/108019 sat-hi/18/61558/108020 sat-hi/18/61559/108020' },
  { at: [-95.70828,29.65073], bearing: 130, tiles: 'sat/16/15344/27111 sat/16/15345/27111 sat/16/15344/27112 sat/16/15345/27112 sat/16/15346/27112 sat/16/15345/27113 sat/16/15346/27113 sat/16/15347/27112 sat/16/15347/27113 sat-hi/17/30689/54223 sat-hi/17/30690/54223 sat-hi/17/30689/54224 sat-hi/17/30691/54223 sat-hi/16/15345/27113 sat-hi/16/15345/27112 sat-hi/15/7673/13557 sat-hi/15/7673/13556 sat-hi/18/61377/108445 sat-hi/18/61378/108445 sat-hi/18/61377/108446 sat-hi/18/61379/108445' },
  { at: [-95.32896,29.87051], bearing: 150, tiles: 'sat/16/15413/27065 sat/16/15414/27065 sat/16/15413/27066 sat/16/15414/27066 sat/16/15414/27067 sat/16/15415/27067 sat-hi/17/30827/54131 sat-hi/17/30828/54131 sat-hi/16/15415/27067 sat-hi/16/15414/27067 sat-hi/16/15414/27066 sat-hi/16/15413/27066 sat-hi/18/61654/108260 sat-hi/18/61653/108261 sat-hi/18/61654/108261 sat-hi/18/61655/108261' },
];
test('the satellite photos fetched ahead of a stop are the ones its camera draws', () => {
  const T = require('../tour_core.js'); let hit = 0, drawn = 0, asked = 0;
  for (const s of SEEN) { const got = new Set(T.stopTiles(...s.at, { bearing: s.bearing }).map(t => `${t.src}/${t.z}/${t.x}/${t.y}`)), want = s.tiles.split(' '); hit += want.filter(k => got.has(k)).length; drawn += want.length; asked += got.size; }
  assert.ok(hit / drawn >= 0.9, `${hit} of ${drawn}`); assert.ok(asked / SEEN.length <= 32, `${asked} asked for`);
});
