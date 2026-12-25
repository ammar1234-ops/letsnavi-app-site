'use strict';
/* 24 Dec 2026, Ammar: "When the Metro button is clicked and you're in Metro mode, all pins should be shadowed. So right now it only works
   when you press a white dot, one of the Metro stops, but it should work as soon as you press the Metro button."
   The page's own Metro, focus and heat code runs here against a map that keeps the values it is given. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const html = read('index.html');
const plain = v => JSON.parse(JSON.stringify(v));

// the heat's opacity as the map's own layer has it
const HEAT = vm.runInNewContext('(' + /'heatmap-opacity':(\[.*\]),\r?\n/.exec(html)[1] + ')');
const LAYERS = ['pins3d', 'pins-under', 'pins-db', 'pin-names', 'names-under', 'pin-glow', 'pin-shadow', 'pin-foot', 'heat', 'events-glow', 'events-ping', 'events-ping2',
  'bg', 'water', 'water-over', 'land-park', 'landuse', 'clusters', 'cluster-count', 'hits-halo', 'hits-ring', 'hits-num', 'country', 'metro-casing', 'metro-lines', 'metro-stations', 'metro-labels'];

function page({ zoom = 14, light = false } = {}) {
  const paint = {}, layout = {}, flights = [], hidden = [], el = {};
  const $ = id => el[id] ||= { on: {}, attrs: {}, dataset: {}, addEventListener(t, f) { this.on[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; } };
  const ground = { water: '#1', calmWater: '#2', park: '#3', calmPark: '#4' };
  const env = {
    console, $, cbOwner: null, cbHide: o => { hidden.push(o); env.cbOwner = null; vm.runInContext('unfocus(true)', env); }, GROUND: { dark: ground, light: ground },
    LT: () => light, REDUCED: false, jclone: v => JSON.parse(JSON.stringify(v)), layerOf: id => { assert.equal(id, 'heat'); return { paint: { 'heatmap-opacity': HEAT } }; },
    window: { NAVI_PINS: { BEHIND: 0.62 }, NAVI_DBPINS: { opacity: 0.85 } }, NAVI_PINS: { BEHIND: 0.62 }, NAVI_DBPINS: { opacity: 0.85 },
    MARKETS: [['houston-tx', '', 29.76, -95.36]], LAND: {}, pitchFor: () => 0, viewPad: () => ({}), setOrbit() {}, flyFlat: v => flights.push(v), flyRun: 0, touched: false,
    map: { getLayer: id => LAYERS.includes(id) && { id }, setPaintProperty: (id, p, v) => { (paint[id] ||= {})[p] = v; }, setLayoutProperty: (id, p, v) => { (layout[id] ||= {})[p] = v; },
      getZoom: () => zoom, getCenter: () => ({ lng: -95.3, lat: 29.7 }), isStyleLoaded: () => true, flyTo: v => flights.push(v), hits: [], queryRenderedFeatures(box, o) { assert.deepEqual(plain(o.layers), ['hits-ring']); return this.hits; } },
  };
  vm.createContext(env);
  vm.runInContext(`let focusSaved=null;const EV_FADE=['events-glow','events-ping','events-ping2'];
    ${cut(html, 'let metroOn=false;', 'let me=null;')}
    ${cut(html, 'function eventRings(){', 'window.focusOn=focusOn;')}
    ${cut(html, 'const HEAT_OP=', '/* A listing opened from its icon')}
    ${cut(html, 'const CALM=[', 'function tour(stops,m,kind){')}`, env);
  const run = code => vm.runInContext(code, env);
  run('focusPins(null);eventRings()');
  return { env, paint, layout, flights, hidden, run, press: () => $('metroBtn').on.click(), button: $('metroBtn'), box: $('cbMsg'), rest: () => plain(paint) };
}
// how strongly a layer shows the pin with this id: the 'case' the page writes, read as the map reads it
const shown = (v, pid, kind) => { if (!Array.isArray(v)) return v; const [, [, [, key], want], yes, no] = v; return (key === 'pid' ? pid : kind) === want ? yes : shown(no, pid, kind); };

for (const light of [false, true]) test(`pressing Metro puts every pin in shadow at once, no stop tapped (${light ? 'light' : 'dark'})`, () => {
  const p = page({ light }), before = p.rest();
  p.press();
  for (const id of ['pins3d', 'pins-under', 'pins-db']) for (const pid of ['a', 'db:7', null]) assert.equal(shown(p.paint[id]['icon-opacity'], pid), 0.08, `${id} ${pid}`);
  for (const id of ['pin-names', 'names-under']) assert.equal(shown(p.paint[id]['icon-opacity'], 'a'), 0, id);
  for (const id of ['pin-shadow', 'pin-foot']) assert.equal(shown(p.paint[id]['circle-opacity'], 'a'), 0, id);
  assert.equal(p.paint.heat['heatmap-opacity'], 0);
  assert.equal(p.paint['events-glow']['circle-opacity'], 0);
  for (const id of ['events-ping', 'events-ping2']) assert.equal(p.paint[id]['circle-stroke-opacity'], 0, id);
  assert.equal(p.layout['metro-lines'].visibility, 'visible'); assert.equal(p.layout['metro-stations'].visibility, 'visible');
  assert.equal(p.button.attrs['aria-pressed'], true);
  p.press();
  assert.deepEqual(p.rest(), before, 'switched off, the map is exactly as it was');
  assert.equal(p.layout['metro-lines'].visibility, 'none');
});

test('a place opened in Metro mode lights its own pin only, and the shadow is back when it closes', () => {
  const p = page(); p.press(); const shade = p.rest();
  p.run("focusSaved={center:[0,0],zoom:14,pitch:0,bearing:0};focusPins('a',true)");
  assert.equal(shown(p.paint.pins3d['icon-opacity'], 'a'), 1); assert.equal(shown(p.paint['pin-names']['icon-opacity'], 'a'), 1); assert.equal(shown(p.paint.pins3d['icon-opacity'], 'b'), 0.08);
  p.run('unfocus(true)');
  assert.deepEqual(p.rest(), shade);
  // opened from the search, with no flight of its own to come back from
  p.run("focusPins('a',true);unfocus(true)");
  assert.deepEqual(p.rest(), shade);
});

test('switched off with a stop open, the stop’s card goes with the lines and the pins are back', () => {
  const p = page(), before = p.rest(); p.press();
  p.run("focusSaved={center:[0,0],zoom:14,pitch:0,bearing:0};focusPins('__none__',true)");
  p.env.cbOwner = 'listing'; p.box.dataset.owner = 'metro';
  p.press();
  assert.deepEqual(p.hidden, ['listing']); assert.deepEqual(p.rest(), before);
  // a place's own card is not Metro's to close
  const q = page(); q.press(); q.env.cbOwner = 'listing'; q.box.dataset.owner = 'listing'; q.press(); assert.deepEqual(q.hidden, []);
});

test('in Metro mode a pin in shadow takes no tap; the lit pin and NAVI’s numbered answers do', () => {
  const p = page(), away = pid => p.run(`pinsAway({point:{x:9,y:9}},${JSON.stringify(pid)})`);
  assert.equal(away('a'), false, 'Metro off: every pin answers');
  p.press(); assert.equal(away('a'), true); assert.equal(away(undefined), true);
  p.run("focusPins('a',true)"); assert.equal(away('a'), false); assert.equal(away('b'), true);
  p.run('focusPins(null)'); p.env.map.hits = [{}]; assert.equal(away('a'), false);
  for (const [id, o] of [['hits-ring', 'circle-stroke-opacity'], ['hits-num', 'text-opacity']]) assert.equal(p.paint[id][o], 1, 'NAVI’s numbers stay over the shadow');
  for (const [f, n] of [['index.html', 2], ['pins.js', 2], ['dbpins.js', 1]]) assert.equal(read(f).match(/pinsAway\(e,/g).length - (f === 'index.html' ? 1 : 0), n, f);
});

test('Metro pressed from far out still goes into the nearest city', () => {
  const p = page({ zoom: 4 }); p.press();
  assert.equal(p.flights.length, 1); assert.equal(p.flights[0].zoom, 13); assert.equal(shown(p.paint.pins3d['icon-opacity'], 'a'), 0.08);
});

test('the red heat comes back on the zoomed-out map after a place is opened and closed', () => {
  assert.deepEqual(plain(HEAT.slice(3, 5)), [2, 0.82], 'the heat shows from the globe in');
  const p = page(); p.run("focusPins('a',true)"); assert.equal(p.paint.heat['heatmap-opacity'], 0);
  p.run('focusPins(null)'); assert.deepEqual(plain(p.paint.heat['heatmap-opacity']), plain(HEAT));
});

test('the rings, a theme change and pins that load late all keep to Metro’s shadow', () => {
  assert.match(cut(html, '(function ping(){', '/* Free roam'), /if\(metroOn\)return;/);
  assert.match(cut(html, 'function mapTheme(){', "map.on('style.load'"), /'events-glow','circle-opacity',metroOn\?0:/);
  assert.match(read('dbpins.js'), /metroOn&&!focusSaved\)focusPins\(null\)/);
  assert.match(read('metro.js'), /metroOn&&!focusSaved&&p&&!document\.body\.classList\.contains\('touring'\)/);
});

test('a stop’s card closed while its timetable loads does not come back when the answer lands', async () => {
  for (const [what, leave, said] of [['left open', () => {}, 2], ['closed', e => { e.cbOwner = ''; }, 1], ['another place opened', e => { e.box.dataset.owner = 'listing'; }, 1]]) {
    let land; const says = [], box = { dataset: {} }, any = () => new Proxy(function () {}, { get: (t, k) => k === 'querySelectorAll' ? () => [] : k === 'placeholder' || k === 'innerHTML' ? '' : any(), set: () => true, apply: () => any() });
    const env = { console, box, cbOwner: '', current: 'houston-tx', location: { hostname: 'app' }, NAVI_TIME: {}, showCard() {}, MutationObserver: class { observe() {} }, title: String, nice: String, encodeURIComponent,
      document: { getElementById: id => id === 'cbMsg' ? box : any(), createElement: any, head: any() }, map: { loaded: () => true, on() {} },
      cbSay(owner, meta, html) { env.cbOwner = owner; box.dataset.owner = 'metro'; says.push(html); }, fetch: () => new Promise(r => { land = r; }) };
    env.window = env; vm.runInNewContext(read('metro.js'), env);
    const open = env.NAVI_METRO.openAt(-95.36, 29.76, 'all', 'Main Street');
    leave(env); land({ ok: false, status: 502 }); await open;
    assert.equal(says.length, said, what);
  }
});
