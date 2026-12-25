'use strict';
/* 24 Dec 2026, Ammar (APR-000963): on an iPhone, tapping NAVI's box showed the map for a moment under it, and the page jumped.
   25 Dec 2026, Ammar (APR-000992): "it moves the entire top screen up, on explore and NAVI. Actual screen should never move, message box
   should just pop up." keyboard.js runs here against a stand-in phone: a screen 874 px high whose keyboard, with its bars, takes 380. The
   chat bar on the map and NAVI's box rest 78 px over the bottom (the tabs and a 12 px gap), so each has 380 - 78 + 10 = 312 px to rise. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const SCREEN = 874, KEYS = 380, REST = 78, LIFT = '312px';

/* `tap`, `report`, `slide` and `wait` are what a person and the phone do; `lift`, `kb` and `slid` are what the pages read. An element is made
   with the place it stands in: NAVI's box ('navi'), its page ('page'), the chat bar ('bar'), a conversation ('thread'), the map ('map'),
   or a form somewhere else ('form'). */
const PLACES = { navi: ['#askPanel', '.apform'], page: ['#askPanel'], bar: ['.askbar', '.cbrow'], thread: ['.nvs-layer', '.nvs-write'], story: ['.nst-view', '.nst-foot'], picture: ['.nst-view', '.nst-ph'], map: ['.maplibregl-map'], form: [] };
function phone({ agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', saved = null, slides = 0 } = {}) {
  let clock = 0, timers = []; const store = saved ? { 'atlas.kb': JSON.stringify(saved) } : {}, on = {}, seen = [], heard = [], style = {}, dataset = {};
  const listen = (type, f) => (on[type] = on[type] || []).push(f), fire = (type, e = {}) => { const ev = { timeStamp: clock, ...e }; (on[type] || []).slice().forEach(f => f(ev)); };
  const view = { height: SCREEN, offsetTop: 0, scale: 1, on: {}, addEventListener(type, f) { (this.on[type] = this.on[type] || []).push(f); } };
  const tell = type => (view.on[type] || []).forEach(f => f());
  const rows = {}, row = (sel, height) => rows[sel] || (rows[sel] = { sel, offsetHeight: height, offsetTop: SCREEN - REST - height, offsetParent: null, box: null, querySelector: q => (/input|textarea/.test(q) ? rows[sel].box : null),
    closest: q => { const all = q.split(','), page = { '.apform': '#askPanel', '.nvs-write': '.nvs-layer', '.nst-foot': '.nst-view' }[sel]; return all.includes(sel) ? rows[sel] : page && all.includes(page) ? row(page, 52) : null; } });
  const make = (tagName, where = 'navi', more = {}) => {
    const el = { tagName, type: 'text', parentElement: null, more, closest(q) { for (const one of q.split(',')) { if (one === tagName.toLowerCase() || (one === '[tabindex]' && more.tabindex)) return el;
      if (PLACES[where].includes(one)) return row(one === '.cbrow' ? '.askbar' : one, 52); } return null; },
      focus(o) { seen.push(['focus', o && o.preventScroll]); document.activeElement = el; fire('focusin', { target: el }); }, blur() { seen.push(['blur']); document.activeElement = document.body; fire('focusout', { target: el }); }, ...more };
    if (/^(?:TEXTAREA|INPUT)$/.test(tagName)) for (const one of PLACES[where]) row(one === '.cbrow' ? '.askbar' : one, 52).box = el;
    return el; };
  const document = { body: { tagName: 'BODY' }, activeElement: null, addEventListener: listen, removeEventListener: (type, f) => { on[type] = (on[type] || []).filter(x => x !== f); }, dispatchEvent: e => { heard.push(e.type); fire(e.type, e); },
    querySelector: () => null, getElementById: () => null, documentElement: { style: { setProperty: (k, v) => { style[k] = v; } }, dataset } };
  document.activeElement = document.body;
  const setTimeout_ = (f, ms = 0) => { const t = { f, at: clock + ms }; timers.push(t); return t; };
  const env = { window: { visualViewport: view }, document, navigator: { userAgent: agent, maxTouchPoints: 5 }, innerWidth: 402, innerHeight: SCREEN, performance: { now: () => clock }, Event: class { constructor(type) { this.type = type; } }, console, Math, JSON, parseFloat,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, setTimeout: setTimeout_, clearTimeout: t => { timers = timers.filter(x => x !== t); },
    requestAnimationFrame: f => setTimeout_(f, 16), getComputedStyle: el => ({ overflowY: 'visible', overflowX: 'visible', paddingBottom: el.sel === '.nst-foot' ? '50px' : '0' }), scrollTo: (x, y) => { seen.push(['scrollTo', x, y]); if (!slides) view.offsetTop = 0; } };
  vm.runInNewContext(read('keyboard.js'), env);
  const wait = ms => { const end = clock + ms; for (;;) { const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0]; if (!next) break; timers = timers.filter(t => t !== next); clock = Math.max(clock, next.at); next.f(); } clock = end; };
  const tap = (el, { hold = 60, move = 0 } = {}) => { let stopped = false; fire('touchstart', { touches: [{ clientX: 100, clientY: 700 }] }); wait(hold);
    fire('touchend', { target: el, changedTouches: [{ clientX: 100, clientY: 700 + move }], cancelable: true, preventDefault() { stopped = true; } });
    if (!stopped && document.activeElement !== el && !move) el.focus(); return stopped; };
  // a finger put down on el, resting `hold` ms, then moved by (dx, dy) in three steps and lifted; true when the phone's own scroll was stopped
  const swipe = (el, dx, dy, { hold = 20 } = {}) => {
    let stopped = false; const at = k => ({ clientX: 200 + dx * k, clientY: 500 + dy * k });
    fire('touchstart', { target: el, touches: [at(0)] }); wait(hold);
    for (const k of [0.34, 0.67, 1]) { fire('touchmove', { target: el, touches: [at(k)], cancelable: true, preventDefault() { stopped = true; } }); wait(16); }
    fire('touchend', { target: el, changedTouches: [at(1)], cancelable: true, preventDefault() {} }); return stopped; };
  const drag = el => { let stopped = false; fire('touchmove', { target: el, touches: [{}], cancelable: true, preventDefault() { stopped = true; } }); return stopped; };
  return { make, tap, drag, swipe, wait, seen, heard, store, view, on, document, dataset, report: (height, offsetTop = 0) => { view.height = SCREEN - height; view.offsetTop = offsetTop; tell('resize'); }, slide: by => { view.offsetTop = by; tell('scroll'); },
    get lift() { return style['--lift']; }, get kb() { return style['--kb']; }, get slid() { return style['--vvt']; }, get up() { return dataset.kbon === '1'; } };
}

test('a tapped box is focused without the phone sliding the screen, on the map and on NAVI, and it alone rises at once', () => {
  for (const where of ['bar', 'navi']) {
    const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA', where);
    assert.equal(p.kb, '0px'); assert.equal(p.lift, '0px');
    assert.equal(p.tap(box), true, 'the phone\'s own focus, which slides the screen, is stopped');
    assert.deepEqual(p.seen, [['focus', true]], where);
    assert.equal(p.lift, LIFT); assert.equal(p.kb, '380px'); assert.equal(p.up, true);
    p.wait(300); p.report(KEYS); p.wait(2000);
    assert.equal(p.lift, LIFT); assert.equal(p.slid, '0px'); assert.deepEqual(p.seen, [['focus', true]]);
  }
});

test('a reply to a story is typed over the keyboard while the story stays; a tap on its picture only closes the keyboard', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', 'story'), next = p.make('BUTTON', 'picture');
  assert.equal(p.tap(box), true); assert.deepEqual(p.seen, [['focus', true]]); assert.equal(p.lift, '262px', 'the 50 px kept for the home bar under the row are left out'); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
  assert.equal(p.tap(next), true, 'the tap does not turn to the next story'); assert.deepEqual(p.seen, [['blur']]); p.wait(1500); assert.equal(p.lift, '0px');
  assert.equal(p.tap(next), false, 'at rest it does'); p.seen.length = 0;
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0; p.swipe(box, 0, 40); assert.deepEqual(p.seen, [['blur']]);
  for (const [file, call] of [['stories.js', 'msgIn.focus({ preventScroll: true })'], ['stories.js', 'box.focus({ preventScroll: true })'], ['social.js', 'input.focus({ preventScroll: true })']]) assert.ok(read(file).includes(call), `${file}: ${call}`);
});

test('a tap on the words "Ask NAVI" or beside the line to type in is a tap in the box', () => {
  for (const where of ['bar', 'navi']) for (const tag of ['LABEL', 'DIV']) {
    const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', where), beside = p.make(tag, where, tag === 'LABEL' ? { control: box } : {});
    assert.equal(p.tap(beside), true); assert.deepEqual(p.seen, [['focus', true]], `${where} ${tag}`); assert.equal(p.lift, LIFT);
    p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
    assert.equal(p.tap(beside), true, 'typing already: the keyboard stays'); assert.deepEqual(p.seen, []); assert.equal(p.lift, LIFT);
  }
});

test('a message or a form in an answer does not send the box up: there the page makes room', () => {
  for (const where of ['thread', 'page']) {
    const p = phone({ saved: [402, KEYS] }); p.tap(p.make('INPUT', where));
    assert.equal(p.lift, '0px', where); assert.equal(p.kb, '380px');
  }
});

test('the box goes down with the keyboard, and the page hears when everything is at rest again', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', 'bar');
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); assert.deepEqual(p.heard, []);
  box.blur(); p.wait(40); assert.equal(p.lift, '0px'); assert.equal(p.dataset.kbon, '0', 'on its way down');
  p.wait(200); assert.equal(p.dataset.kbon, '0'); assert.deepEqual(p.heard, []);
  p.wait(200); assert.equal('kbon' in p.dataset, false); assert.deepEqual(p.heard, ['navikeysdown']);
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); box.blur(); p.wait(100); p.tap(box); p.wait(2000);
  assert.equal(p.dataset.kbon, '1', 'tapped again while going down: it stays up'); assert.deepEqual(p.heard, ['navikeysdown']);
});

test('while typing, a finger moves the map or a list, never the whole screen; a tap on the map closes the keyboard', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', 'bar'), map = p.make('CANVAS', 'map', { tabindex: 0 }), top = p.make('DIV', 'form');
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
  assert.equal(p.drag(top), true); assert.equal(p.drag(map), false);
  p.tap(map, { hold: 50 }); assert.deepEqual(p.seen[0], ['blur']);
  const q = phone(); q.make('INPUT', 'bar'); assert.equal(q.drag(q.make('DIV', 'form')), false, 'at rest nothing is held');
});

test('the first time, an iPhone\'s usual height is used and then the real one is kept', () => {
  const p = phone(), box = p.make('TEXTAREA');
  p.tap(box); assert.equal(p.kb, '380px', '43.5% of 874');
  p.wait(300); p.report(396); assert.equal(p.kb, '396px');
  assert.equal(p.store['atlas.kb'], '[402,396]');
  const other = phone({ saved: [874, 300] }); other.tap(other.make('TEXTAREA')); assert.equal(other.kb, '380px', 'a height kept from the phone on its side is not used upright');
});

test('leaving the box lowers the page with the keyboard, and a late report does not lift it again', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA');
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000);
  box.blur(); p.wait(40); assert.equal(p.kb, '0px'); assert.equal(p.up, false);
  p.report(KEYS); assert.equal(p.kb, '0px'); p.wait(200); p.report(0); p.wait(1000); assert.equal(p.kb, '0px');
});

test('moving from one box to the next keeps the page up', () => {
  const p = phone({ saved: [402, KEYS] }), a = p.make('INPUT'), b = p.make('INPUT');
  p.tap(a); p.wait(300); p.report(KEYS); p.wait(1000);
  a.blur(); b.focus(); p.wait(40); assert.equal(p.kb, '380px'); p.wait(2000); assert.equal(p.kb, '380px');
});

test('a box that was already selected without a keyboard gets a fresh focus when it is tapped', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT');
  box.focus(); p.wait(3000); assert.equal(p.kb, '0px', 'no tap, no keyboard, no rise'); p.seen.length = 0;
  p.tap(box); assert.deepEqual(p.seen, [['blur'], ['focus', true]]); assert.equal(p.kb, '380px');
  p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
  assert.equal(p.tap(box), false, 'while typing, a tap places the cursor'); assert.deepEqual(p.seen, []);
});

test('with a real keyboard attached the page comes back down', () => {
  const p = phone(), box = p.make('TEXTAREA');
  p.tap(box); assert.equal(p.up, true); p.wait(1000); assert.equal(p.kb, '0px'); assert.equal(p.up, false);
});

test('a drag, a long press and a box outside these pages are left to the phone', () => {
  const p = phone(), box = p.make('TEXTAREA');
  assert.equal(p.tap(box, { move: 30 }), false); assert.equal(p.tap(box, { hold: 600 }), false);
  const q = phone(), other = q.make('INPUT', 'form');
  assert.equal(q.tap(other), false); assert.equal(q.kb, '0px');
});

test('a tap on the page closes the keyboard; a button, a drag, or no keyboard does not', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA'), answer = p.make('P', 'page'), send = p.make('BUTTON');
  const touch = (el, move = 0) => { p.on.touchstart.forEach(f => f({ touches: [{ clientX: 100, clientY: 300 }] })); p.wait(60);
    p.on.touchend.forEach(f => f({ target: el, changedTouches: [{ clientX: 100, clientY: 300 + move }], cancelable: true, preventDefault() {} })); };
  touch(answer); assert.deepEqual(p.seen, [], 'nothing to close');
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
  touch(send); touch(answer, 40); assert.deepEqual(p.seen, []); assert.equal(p.kb, '380px');
  touch(answer); assert.deepEqual(p.seen, [['blur']]); p.wait(40); assert.equal(p.kb, '0px');
});

test('if the phone slides the page all the same it is put back, or followed when it cannot be', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA');
  p.tap(box); p.wait(300); p.report(KEYS); p.slide(200); assert.deepEqual(p.seen.at(-1), ['scrollTo', 0, 0]); p.wait(40);
  assert.equal(p.kb, '380px'); assert.equal(p.slid, '0px');
  const q = phone({ saved: [402, KEYS], slides: 1 }), qbox = q.make('TEXTAREA');
  q.tap(qbox); q.wait(300); q.report(KEYS); q.slide(200); q.wait(40);
  assert.equal(q.slid, '200px'); assert.equal(q.kb, '180px'); assert.equal(q.lift, '112px', 'the box still sits on the keyboard');
  qbox.blur(); q.report(0, 0); q.wait(1000); assert.equal(q.slid, '0px'); assert.equal(q.kb, '0px');
});

test('a box in a form somewhere else needs the phone\'s slide to be seen, so it is not put back; the chat bar\'s is', () => {
  const p = phone(), other = p.make('INPUT', 'form');
  p.tap(other); p.wait(300); p.report(KEYS); p.slide(200); p.wait(40);
  assert.equal(p.seen.some(x => x[0] === 'scrollTo'), false); assert.equal(p.slid, '200px'); assert.equal(p.kb, '180px');
  other.blur(); p.wait(40); p.slide(3); assert.deepEqual(p.seen.at(-1), ['scrollTo', 0, 0], 'once it is left, nothing stays slid');
  const q = phone(), bar = q.make('INPUT', 'bar'); q.tap(bar); q.wait(300); q.report(KEYS); q.slide(200);
  assert.deepEqual(q.seen.at(-1), ['scrollTo', 0, 0]); q.wait(40); assert.equal(q.slid, '0px'); assert.equal(q.lift, LIFT);
});

test('other phones keep their own focus and still rise with the keyboard', () => {
  const p = phone({ agent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10)', saved: [402, 300] }), box = p.make('TEXTAREA');
  assert.equal(p.tap(box), false); assert.equal(p.kb, '300px'); p.report(300); p.wait(1200); assert.equal(p.kb, '300px');
});

const cut = (src, from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i + 1); assert.ok(i >= 0 && j > i, from); return src.slice(i, j); };

test('on the map and on NAVI nothing but the box is moved by the keyboard', () => {
  const css = read('concierge.js') + read('stories.js') + read('index.html').match(/<style>[\s\S]*?<\/style>/g).join(''), rules = [...css.matchAll(/([^{}]*data-kbon[^{}]*)\{([^}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
  const moved = rules.filter(([, body]) => /(?:^|;)\s*(?:top|bottom|height|margin[^:]*|transform|translate)\s*:/.test(body)).map(([sel, body]) => [sel.replace(/\s+/g, ' ').split('*/').pop().trim(), body.match(/translate:[^;]*/)?.[0] || body]);
  assert.deepEqual(moved, [
    ['html[data-kbon="1"] #askPanel>.apform,html[data-kbon="1"] #askPanel>.nv-chips', 'translate:0 calc(var(--lift,0px)*-1)'],
    ['html[data-kbon="1"] .nst-foot:focus-within', 'translate:0 calc(var(--lift,0px)*-1)'],
    ['html[data-kbon="1"] .askbar:focus-within', 'translate:0 calc(var(--lift,0px)*-1)'],
    ['html[data-kbon="1"] .askbar.hasmsg:not(.cbfit):focus-within .cbrow', 'position:sticky;bottom:0;z-index:2;background:linear-gradient(var(--navi-glass),var(--navi-glass)),var(--glass-solid)']]);
  assert.match(css, /#askPanel\.askpanel\{top:var\(--vvt,0px\)\}/); assert.doesNotMatch(css, /#askPanel\.askpanel\{[^}]*(?:bottom|padding)/, 'the page itself never gets shorter');
  assert.match(css, /html\[data-kbon="1"\] #askPanel>\.apbody\{padding-bottom:calc\(24px \+ max\(0px,var\(--kb,0px\) - var\(--tabh,58px\)\)\) !important\}/, 'the last line of a conversation can be pulled up into sight');
});

test('no line of the conversation shows beside the box, and the tabs are not covered while it rests', () => {
  const css = read('concierge.js'), form = css.match(/\n#askPanel>\.apform\{([^}]*)\}/)[1];
  assert.match(form, /margin:8px auto 12px !important/); assert.match(form, /box-shadow:0 0 0 60px var\(--cc-bg\) !important/); assert.match(form, /clip-path:inset\(-8px -60px -12px\)/);
  assert.match(css, /html\[data-kbon="1"\] #askPanel>\.apform\{clip-path:inset\(-8px -60px -40px\)\}/); assert.match(css, /html\[data-kbon\] #askPanel>\.nv-chips\{background:var\(--cc-bg\)\}/);
});

test('the map\'s buttons, pins and card stay where they are while the bar is up, and see its new height when it is down', () => {
  const page = read('index.html'), said = [], root = { dataset: {}, style: { setProperty: (k, v) => said.push(v) } }, on = {}, bar = { offsetHeight: 44 }; let grew;
  const env = { document: { documentElement: root, addEventListener: (t, f) => { on[t] = f; } }, $: () => bar, ResizeObserver: class { constructor(f) { grew = f; } observe() { grew(); } } };
  vm.runInNewContext(cut(page, 'const roomForBar=', 'function focusStop('), env); assert.deepEqual(said, ['44px']);
  root.dataset.kbon = '1'; bar.offsetHeight = 190; grew(); root.dataset.kbon = '0'; grew(); assert.deepEqual(said, ['44px']);
  delete root.dataset.kbon; bar.offsetHeight = 120; on.navikeysdown(); assert.deepEqual(said, ['44px', '120px']);
  for (const file of ['pins.js', 'dbpins.js']) {
    const at = { left: 12, top: 750, right: 390, bottom: 796, width: 378, height: 46 }, doc = { documentElement: { dataset: {} }, querySelectorAll: () => [{ getBoundingClientRect: () => ({ ...at }) }] };
    const e = { document: doc, CONTROLS: '', getComputedStyle: () => ({ display: 'flex', visibility: 'visible', opacity: '1' }) };
    vm.runInNewContext(cut(read(file), 'let restingControls=[];', 'return restingControls=out;') + 'return restingControls=out;}', e);
    const plain = v => JSON.parse(JSON.stringify(v)); assert.deepEqual(plain(vm.runInNewContext('controls()', e)), [[12, 750, 390, 796]]);
    doc.documentElement.dataset.kbon = '1'; at.top = 438; at.bottom = 484; assert.deepEqual(plain(vm.runInNewContext('controls()', e)), [[12, 750, 390, 796]], file);
  }
  const scene = read('cardscene.js'); assert.match(scene, /bottom=Math\.min\(bottom,ab\.offsetTop\)/); assert.match(cut(scene, 'function check(){', '/* The place\'s own scene'), /'kbon' in document\.documentElement\.dataset\)return;/);
  assert.match(page, /const ab=\$\('askbar'\),free=ab\.offsetHeight\?ab\.offsetTop-holoTop\(\):1e9;/);
});

test('once a question is asked the phone\'s keyboard goes, so the answer and the map can be seen', () => {
  const ask = cut(read('index.html'), 'function askFromPanel(', '/* The map\'s own data');
  assert.ok(ask.indexOf("if(document.documentElement.dataset.kbon==='1')document.activeElement.blur();") > ask.indexOf("if(!q)return;"));
});

test('a swipe down on the bar closes the keyboard and takes the box back to its place: map, NAVI and messages (Ammar, 25 Dec 2026)', () => {
  for (const where of ['bar', 'navi', 'thread']) for (const on of ['INPUT', 'DIV', 'BUTTON']) {
    const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', where), under = on === 'INPUT' ? box : p.make(on, where);
    p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
    assert.equal(p.swipe(under, 4, 40), true); assert.deepEqual(p.seen[0], ['blur'], `${where} ${on}`);
    p.wait(40); assert.equal(p.lift, '0px'); assert.equal(p.kb, '0px'); p.wait(400); assert.equal('kbon' in p.dataset, false);
  }
});

test('what is not a swipe down on that bar leaves the keyboard up', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('INPUT', 'bar'), scrolled = p.make('DIV', 'bar', { scrollTop: 30 }), page = p.make('DIV', 'form');
  p.tap(box); p.wait(300); p.report(KEYS); p.wait(1000); p.seen.length = 0;
  p.swipe(box, 2, 9); p.swipe(box, 3, -60); p.swipe(box, 60, 20); // too short, up, sideways
  p.swipe(box, 0, 60, { hold: 600 });  // a long press moves the cursor; the time is the finger's own, not when a busy phone gets to it
  p.swipe(scrolled, 0, 60);            // a long card goes back to its top first
  p.swipe(page, 0, 60);                // elsewhere on the screen
  assert.deepEqual(p.seen, []); assert.equal(p.lift, LIFT);
  const q = phone(), rested = q.make('INPUT', 'bar'); q.swipe(rested, 0, 60); assert.deepEqual(q.seen, [], 'at rest the bar has its own swipe');
});

test('messages, comments and sheets reach the bottom of the screen, so the map cannot show under them', () => {
  const css = read('concierge.js') + read('social.js') + read('concierge_controls.js');
  for (const name of ['nvs-layer', 'nvs-sheet', 'nvc-sheet']) {
    const rule = css.match(new RegExp(`\\.${name}\\{position:fixed;[^}]*\\}`))[0];
    assert.match(rule, /[;{]bottom:0;/, name); assert.match(rule, /padding-bottom:[^;}]*var\(--kb,0px\)/, name); assert.match(rule, /transition:padding-bottom/, name);
  }
  assert.doesNotMatch(css + read('voice.js'), /[;{]bottom:var\(--kb/, 'no page is cut off at the keyboard');
  const page = read('index.html');
  assert.ok(page.indexOf('src="keyboard.js?v=') > 0 && page.indexOf('src="keyboard.js?v=') < page.indexOf('src="social.js?v='));
  assert.match(page, /function readyToType\(\)\{if\(!matchMedia\('\(pointer:coarse\)'\)\.matches\)\$\('apInput'\)\.focus\(\);\}/, 'a phone\'s box is not selected before it is tapped');
});
