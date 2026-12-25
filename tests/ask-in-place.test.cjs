'use strict';
/* 25 Dec 2026, Ammar: "When you tap Ask Navi on Explore from anywhere zoomed in on the map, it takes you to the Houston skyline, which
   shouldn't happen. It should just stay where it is. It should only move when the response is given." The area on screen is the area
   searched, and "anytime someone says near me, Navi should take the location". The page's own code runs here on a stand-in map. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const html = read('index.html'), api = read('navi_api.js');
const plain = v => JSON.parse(JSON.stringify(v));

/* ---- Tapping Ask NAVI */
function bar({ mode = 'city', current = 'houston-tx', owner = '', open = null, touring = false } = {}) {
  const said = [], moves = [];
  const env = { document: { body: { classList: { contains: c => c === 'touring' && touring } } }, tourPaused: null, cbOwner: owner, openPlace: open, mode, current,
    welcome: m => said.push(m), enterCity: m => moves.push(['enterCity', m]), openHome: () => moves.push(['openHome']), map: new Proxy({}, { get: (_, k) => () => moves.push([k]) }) };
  vm.createContext(env);
  vm.runInContext(cut(html, 'function replayWelcome(){', "$('ask').addEventListener('focus',replayWelcome)") + ';replayWelcome()', env);
  return { said, moves };
}

test('tapping Ask NAVI greets the person and leaves the map exactly where it is', () => {
  const b = bar();
  assert.deepEqual(b.said, ['houston-tx']);
  assert.deepEqual(b.moves, []);
});

test('on the globe, with a place open or while NAVI answers, tapping it does not move the map either', () => {
  for (const s of [{ mode: 'global', current: null }, { open: { name: 'El Gato' } }, { owner: 'navi' }, { owner: 'tour' }, { touring: true }]) {
    const b = bar(s);
    assert.deepEqual([b.said, b.moves], [[], []], JSON.stringify(s));
  }
});

test('nothing replays the flight into a city any more; opening a city still flies there and greets', () => {
  assert.ok(!/replay:true|opts\.replay/.test(html));
  assert.match(cut(html, 'function enterCity(', 'function enterGlobal('), /if\(switching&&!opts\.quiet\)welcome\(m\);/);
  assert.match(cut(html, 'function enterCity(', 'function enterGlobal('), /flyFlat\(\{center:opts\.center/);
});

/* ---- A new question after a tour */
function tour({ at = 2, answerOpen = true, touring = true, home = { center: [-95.45, 29.7], zoom: 14, pitch: 50 }, camera = { center: [-95.36, 29.76], zoom: 17.2, pitch: 62 }, left = false } = {}) {
  const back = [], cls = new Set(touring ? ['touring', 'asking'] : ['asking']);
  const env = { document: { body: { classList: { contains: c => cls.has(c), remove: c => cls.delete(c) } } }, $: id => ({ hidden: false, classList: { contains: () => id === 'answer' && answerOpen } }), window: {},
    haltTour: () => { cls.delete('touring'); env.halted = true; }, tourBack: h => back.push(h), landView: () => ({ center: [-95.37, 29.76], zoom: 13.4, pitch: 56 }), mode: 'city', current: 'houston-tx', NAVI_TOUR: require('../tour_core.js'),
    map: { getCenter: () => camera.center, getZoom: () => camera.zoom, getPitch: () => camera.pitch } };
  vm.createContext(env);
  vm.runInContext(`let tourHome=${JSON.stringify(home)},tourPaused=${touring ? 'null' : JSON.stringify({ stops: [1, 2, 3], at })},tourLeft=${left};` + cut(html, 'function stopTour(', 'window.tourRest=tourRest;'), env);
  return { env, back, cls, run: code => plain(vm.runInContext(code, env) ?? null) };
}

test('a new question ends the tour but the map waits where it is for the answer', () => {
  for (const touring of [true, false]) {
    const t = tour({ touring }); t.run('stopTour(true)');
    assert.deepEqual(t.back, []);
    assert.equal(t.env.halted, true);
    assert.deepEqual(t.run('tourHome').center, [-95.45, 29.7]); // the view to go back to when it is all over is still known
  }
});

test('ending a tour goes back to the map as it was, as before', () => {
  const t = tour(); t.run('stopTour()');
  assert.deepEqual(t.back.map(h => h.zoom), [14]);
  assert.equal(t.run('tourHome'), null);
});

test('someone who moved the map off a paused tour is not taken back to where the tour began', () => {
  const t = tour({ touring: false, left: true }); t.run('stopTour(true)');
  assert.equal(t.run('tourHome'), null);
  t.run('tourRest()'); assert.deepEqual(t.back, []);
});

test('an answer with no places to fly to takes a close-up back, and leaves an ordinary view alone', () => {
  const close = tour(); close.run('stopTour(true)'); close.run('tourRest()');
  assert.equal(close.back.length, 1);
  const wide = tour({ camera: { center: [-95.4, 29.75], zoom: 14, pitch: 50 } }); wide.run('stopTour(true)'); wide.run('tourRest()');
  assert.deepEqual(wide.back, []);
  const none = tour({ home: null }); none.run('tourRest()'); assert.deepEqual(none.back, []);
});

test('the question box ends a tour in place for a question over the map, and both kinds of empty answer let the view rest', () => {
  assert.match(cut(html, 'function askFromPanel(', 'function askLocal('), /if\(ready\)\{stopTour\(!!opts\.explore\);if\(\$\('answer'\)/);
  assert.match(cut(api, 'function refuse(', '/* '), /if\(opts\.explore\)\{\s*if\(typeof tourRest==='function'\)tourRest\(\);/);
  assert.match(api, /if\(stops\.length\)return;\s*if\(typeof tourRest==='function'\)tourRest\(\);/);
});

/* ---- What a question carries */
const MARKETS = [['houston-tx', 1, 29.76, -95.37], ['austin-tx', 1, 30.27, -97.74], ['dallas-tx', 1, 32.78, -96.8]];
const SHARPSTOWN = [-95.55, 29.7], HEIGHTS = [-95.4, 29.8];
/* The map over `at`, about `span` degrees across on screen; unproject is a plain stretch of it, wider towards the top as a tilted camera is. */
function phone({ at = HEIGHTS, span = 0.03, zoom = 15, mode = 'city', current = 'houston-tx', me = null, here = null, wait = 0, open = null, now = 1e6 } = {}) {
  const sent = [], asked = []; let clock = now;
  const W = 390, H = 844;
  const unproject = ([x, y]) => { const up = (H / 2 - y) / H, wide = 1 + Math.max(0, up) * 2; return { lng: at[0] + (x / W - 0.5) * span * wide, lat: at[1] + up * span * 2 * wide }; };
  const marker = p => ({ getLngLat: () => ({ lng: p[0], lat: p[1] }) });
  const env = { console: { error() {} }, Math, Number, isFinite, Promise, Date: { now: () => clock }, MARKETS, mode, current, ready: true, placeAsk: open, me: me && marker(me),
    setTimeout: (f, ms, ...a) => setTimeout(f, Math.min(ms, 25), ...a), clearTimeout,
    navigator: { geolocation: { getCurrentPosition: (ok, no) => { asked.push(clock); setTimeout(() => here ? ok({ coords: { longitude: here[0], latitude: here[1] } }) : no(), wait); } } },
    map: { getZoom: () => zoom, unproject, getContainer: () => ({ clientWidth: W, clientHeight: H }), getCanvasContainer: () => ({ addEventListener() {} }) }, document: { addEventListener() {} },
    title: s => s, nice: s => s, cityIn: q => (/\baustin\b/.test(q) ? 'austin-tx' : /\bdallas\b/.test(q) ? 'dallas-tx' : null), cityOf: () => 'houston-tx', homeCity: async () => 'houston-tx',
    setMe: p => { env.me = marker(p); }, cbSay() {}, css() {}, offline() {}, send: async b => { sent.push(plain(b)); throw new Error('the answer is not this test\'s'); } };
  vm.createContext(env);
  vm.runInContext("let sid=null,lastView=null,viaTour=false,seq=0,pending=null;" + cut(api, 'const cityName=', 'async function post(') + cut(api, 'async function ask(', '/* NAVI 1.0 said no'), env);
  const ask = async (q, opts = { explore: true }) => { const box = {}; env.q = q; env.box = box; env.opts = opts; await vm.runInContext('ask(q,box,opts)', env); return { ...sent.at(-1), shown: box._view }; };
  return { ask, env, asked, later: ms => { clock += ms; }, via: v => vm.runInContext(`viaTour=${v}`, env), run: c => vm.runInContext(c, env) };
}
const inside = (b, [x, y]) => b.south <= y && y <= b.north && b.west <= x && x <= b.east;

test('a question over the map carries the part of town on screen, not what the tilted camera sees beyond it', async () => {
  const p = phone(), b = await p.ask('tacos');
  assert.ok(inside(b.view, HEIGHTS));
  assert.ok(b.view.north - b.view.south < 0.06 && b.view.east - b.view.west < 0.05, JSON.stringify(b.view));
  assert.equal(b.near, undefined);
  assert.equal(p.asked.length, 0); // nobody is asked for their location for a question that does not need it
});

test('the box follows the map: another part of town, zoomed further in', async () => {
  const wide = await phone({ at: SHARPSTOWN }).ask('coffee'), tight = await phone({ at: SHARPSTOWN, span: 0.008, zoom: 17 }).ask('coffee');
  assert.ok(inside(wide.view, SHARPSTOWN) && !inside(wide.view, HEIGHTS));
  assert.ok(tight.view.east - tight.view.west < (wide.view.east - wide.view.west) / 2);
});

test('no box from the globe, from far out, or for a question typed on the NAVI page', async () => {
  assert.equal((await phone({ mode: 'global', current: null, zoom: 3 }).ask('tacos')).view, undefined);
  assert.equal((await phone({ zoom: 8 }).ask('tacos')).view, undefined);
  assert.equal((await phone().ask('tacos', {})).view, undefined);
});

test('"near me" is where the person is, wherever the map is', async () => {
  for (const q of ['food near me', 'Coffee close to me', 'bars around me', 'parks near us', 'the nearest gas station', 'tacos nearby', 'a museum within walking distance', 'comida cerca de mí', 'somewhere 5 minutes from me', 'things to do near my location']) {
    const b = await phone({ me: SHARPSTOWN, here: SHARPSTOWN }).ask(q);
    assert.equal(b.near, '29.70000,-95.55000', q);
    assert.equal(b.view, undefined, q);
    assert.equal(b.shown, null, q);
  }
});

test('"near US 59" is a road on the map, not "near us"', async () => {
  for (const q of ['food near US 59', 'bars around US-290']) {
    const b = await phone({ me: SHARPSTOWN, here: SHARPSTOWN }).ask(q);
    assert.ok(b.view, q);
  }
});

test('"near me" asks for the location when it is not known yet', async () => {
  const p = phone({ here: SHARPSTOWN }), b = await p.ask('food near me');
  assert.equal(p.asked.length, 1);
  assert.equal(b.near, '29.70000,-95.55000');
  assert.equal(b.view, undefined);
});

test('someone who refuses their location still gets the part of town on screen', async () => {
  const b = await phone().ask('food near me');
  assert.equal(b.near, undefined);
  assert.ok(inside(b.view, HEIGHTS));
});

test('"around here" and a part of town in the words stay with the map', async () => {
  for (const q of ['tacos around here', 'bars in this area', 'brunch', 'live music tonight']) {
    const b = await phone({ me: SHARPSTOWN }).ask(q);
    assert.ok(inside(b.view, HEIGHTS), q);
  }
});

test('"nearby" asked about an open place is near that place; "near me" is still the person', async () => {
  assert.ok((await phone({ me: SHARPSTOWN, open: 'El Gato' }).ask('parking nearby')).view);
  assert.equal((await phone({ me: SHARPSTOWN, here: SHARPSTOWN, open: 'El Gato' }).ask('parking near me')).view, undefined);
});

test('the location is read again once it is over two minutes old, and the answer never waits long for it', async () => {
  const p = phone({ me: HEIGHTS, here: SHARPSTOWN });
  assert.equal((await p.ask('food near me')).near, '29.70000,-95.55000'); // moved since the app opened
  await p.ask('food near me'); assert.equal(p.asked.length, 1);           // just read
  p.later(3 * 60000); await p.ask('food near me'); assert.equal(p.asked.length, 2);
  const slow = phone({ me: HEIGHTS, here: SHARPSTOWN, wait: 400 });       // a phone that takes its time: the last known place is used
  assert.equal((await slow.ask('food near me')).near, '29.80000,-95.40000');
});

test('looking at another city, "near me" is answered in the person\'s own; a city in the words wins', async () => {
  const over = { at: [-97.74, 30.27], current: 'austin-tx', me: SHARPSTOWN, here: SHARPSTOWN };
  const mine = await phone(over).ask('food near me');
  assert.deepEqual([mine.market_slug, mine.near, mine.view], ['houston-tx', '29.70000,-95.55000', undefined]);
  assert.equal((await phone(over).ask('food near me in Austin')).market_slug, 'austin-tx');
  assert.equal((await phone(over).ask('tacos')).market_slug, 'austin-tx');
  // far from every city: the city on the map, and no made-up position
  const away = await phone({ ...over, me: [-122.4, 37.8], here: [-122.4, 37.8] }).ask('food near me');
  assert.deepEqual([away.market_slug, away.near], ['austin-tx', undefined]);
});

test('during the tour of a "near me" answer a follow-up stays around the person; moving the map changes that', async () => {
  const p = phone({ me: SHARPSTOWN, here: SHARPSTOWN });
  await p.ask('food near me'); p.via(true);
  assert.ok(inside((await p.ask('something cheaper')).view, SHARPSTOWN));
  p.via(false);
  assert.ok(inside((await p.ask('something cheaper')).view, HEIGHTS));
});

test('after an answer in another part of town, a follow-up during its tour is about that part of town, not the map from before', async () => {
  const MONTROSE = [[-95.391, 29.742], [-95.397, 29.747], [-95.386, 29.739]], stops = at => JSON.stringify(at.map(xy => ({ xy })));
  const p = phone(); await p.ask('tacos in Montrose');
  p.run(`viaTour=true;answerArea(${stops(MONTROSE)},'houston-tx')`);
  const b = (await p.ask('something cheaper')).view;
  assert.ok(MONTROSE.every(at => inside(b, at)) && !inside(b, HEIGHTS), JSON.stringify(b));
  p.via(false); assert.ok(inside((await p.ask('coffee')).view, HEIGHTS)); // the person moved the map: what is on screen again
  // an answer on the map it was asked over keeps that map's box, one stop past its edge or not
  const q = phone(), first = (await q.ask('tacos')).view;
  q.run(`viaTour=true;answerArea(${stops([HEIGHTS, [-95.401, 29.801], [-95.3, 29.7]])},'houston-tx')`);
  assert.deepEqual((await q.ask('something cheaper')).view, first);
  assert.match(api, /viaTour=true;answerArea\(stops,m\);tour\(feats,m\);/);
});

/* ---- Food is never a grocery store: the app's own answers, used when NAVI cannot be reached */
const T = require('../tour_core.js');
test('the errand rule knows grocery and liquor stores, and keeps the restaurants, food halls and markets that sound like one', () => {
  for (const n of ['H-E-B', 'H‑E‑B'.replace(/‑/g, '-'), 'HEB', 'Walmart Supercenter', 'Kroger', 'Whole Foods Market', 'Trader Joe’s', 'Fiesta Mart #29', 'Food Town', 'Randalls', 'H Mart', '99 Ranch Market', 'Sprouts Farmers Market', 'Target', 'Total Wine & More', 'Spec’s Wines, Spirits & Finer Foods']) assert.equal(T.isErrand(n, ''), true, n);
  for (const n of ['Puckett’s Grocery', 'The Denver Central Market', 'Mercado Little Spain', 'POST Market (Food Hall)', 'Hill Country Barbecue Market', 'Atlanta Fish Market', 'Bodegas Taco Shop', 'On Target Grill', 'The Special', 'Specter’s', 'Fiesta Jalisco', 'Ranch 99 BBQ']) assert.equal(T.isErrand(n, 'restaurant'), false, n);
});

test('the app\'s own answer to "food near me" leaves an H-E-B out, however well reviewed; asked for shopping it stays', () => {
  const place = (n, c, r) => ({ geometry: { type: 'Point', coordinates: HEIGHTS }, properties: { n, c, m: 'houston-tx', r, ra: 4.6, i: r } });
  const list = [place('H-E-B', 'Food and Drink', 9000), place('Walmart Supercenter', 'Food and Drink', 8000), place('Nice Tacos', 'Food and Drink', 500), place('Sam’s Club', 'Shopping', 700)];
  const code = cut(html, 'const [,cs,named,label,namedOnly]=want', 'const byName=');
  const inCity = cs => plain(vm.runInContext(`(()=>{const want=[null,${JSON.stringify(cs)}],m='houston-tx';${code};return inCity.map(f=>f.properties.n)})()`, vm.createContext({ window: { NAVI_PLACES: { features: list } }, NAVI_TOUR: T })));
  assert.deepEqual(inCity(['Food and Drink']), ['Nice Tacos']);
  assert.deepEqual(inCity(['Shopping']), ['Sam’s Club']);
  assert.match(read('navi_brain.js'), /if\(kind\.k!=='shopping'&&typeof NAVI_TOUR!=='undefined'&&NAVI_TOUR\.isErrand\(p\.n,pt\)\)continue;/);
});
