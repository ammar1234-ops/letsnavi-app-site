'use strict';
/* 24 Dec 2026, Ammar (APR-000963): on an iPhone, tapping NAVI's box showed the map for a moment under it, and the page jumped.
   keyboard.js runs here against a stand-in phone: a screen 874 px high whose keyboard, with its bars, takes 380. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const SCREEN = 874, KEYS = 380;

/* `tap`, `report`, `leave` and `wait` are what a person and the phone do; `kb` and `slid` are what the pages read. */
function phone({ agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', saved = null, slides = 0 } = {}) {
  let clock = 0, timers = []; const store = saved ? { 'atlas.kb': JSON.stringify(saved) } : {}, on = {}, seen = [], style = {}, dataset = {};
  const listen = (type, f) => (on[type] = on[type] || []).push(f), fire = (type, e = {}) => (on[type] || []).slice().forEach(f => f(e));
  const view = { height: SCREEN, offsetTop: 0, scale: 1, on: {}, addEventListener(type, f) { (this.on[type] = this.on[type] || []).push(f); } };
  const tell = type => (view.on[type] || []).forEach(f => f());
  const page = { querySelector: () => null, parentElement: null };
  const make = (tagName, inPage = true) => ({ tagName, type: 'text', closest: q => (/^#askPanel/.test(q) ? (inPage ? page : null) : /^(?:TEXTAREA|INPUT|BUTTON)$/.test(tagName) ? make(tagName) : null), parentElement: null,
    focus(o) { seen.push(['focus', o && o.preventScroll]); document.activeElement = this; fire('focusin', { target: this }); }, blur() { seen.push(['blur']); document.activeElement = document.body; fire('focusout', { target: this }); } });
  const document = { body: { tagName: 'BODY' }, activeElement: null, addEventListener: listen, removeEventListener: (type, f) => { on[type] = (on[type] || []).filter(x => x !== f); },
    querySelector: () => null, getElementById: () => page, documentElement: { style: { setProperty: (k, v) => { style[k] = v; } }, dataset } };
  document.activeElement = document.body;
  const setTimeout_ = (f, ms = 0) => { const t = { f, at: clock + ms }; timers.push(t); return t; };
  const env = { window: { visualViewport: view }, document, navigator: { userAgent: agent, maxTouchPoints: 5 }, innerWidth: 402, innerHeight: SCREEN, performance: { now: () => clock }, console, Math, JSON, parseFloat,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, setTimeout: setTimeout_, clearTimeout: t => { timers = timers.filter(x => x !== t); },
    requestAnimationFrame: f => setTimeout_(f, 16), getComputedStyle: () => ({ overflowY: 'visible', overflowX: 'visible', paddingBottom: '0' }), scrollTo: (x, y) => { seen.push(['scrollTo', x, y]); if (!slides) view.offsetTop = 0; } };
  vm.runInNewContext(read('keyboard.js'), env);
  const wait = ms => { const end = clock + ms; for (;;) { const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0]; if (!next) break; timers = timers.filter(t => t !== next); clock = Math.max(clock, next.at); next.f(); } clock = end; };
  const tap = (el, { hold = 60, move = 0 } = {}) => { let stopped = false; fire('touchstart', { touches: [{ clientX: 100, clientY: 700 }] }); wait(hold);
    fire('touchend', { target: el, changedTouches: [{ clientX: 100, clientY: 700 + move }], cancelable: true, preventDefault() { stopped = true; } });
    if (!stopped && document.activeElement !== el && !move) el.focus(); return stopped; };
  return { make, tap, wait, seen, store, view, on, document, report: (height, offsetTop = 0) => { view.height = SCREEN - height; view.offsetTop = offsetTop; tell('resize'); }, slide: by => { view.offsetTop = by; tell('scroll'); },
    get kb() { return style['--kb']; }, get slid() { return style['--vvt']; }, get up() { return dataset.kbon === '1'; } };
}

test('a tapped box is focused without the phone sliding the page, and the page rises at once by last time\'s height', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA');
  assert.equal(p.kb, '0px');
  assert.equal(p.tap(box), true, 'the phone\'s own focus, which slides the page, is stopped');
  assert.deepEqual(p.seen, [['focus', true]]);
  assert.equal(p.kb, '380px'); assert.equal(p.up, true);
  p.wait(300); p.report(KEYS); p.wait(2000);
  assert.equal(p.kb, '380px'); assert.equal(p.slid, '0px');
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
  const q = phone(), other = q.make('INPUT', false);
  assert.equal(q.tap(other), false); assert.equal(q.kb, '0px');
});

test('a tap on the page closes the keyboard; a button, a drag, or no keyboard does not', () => {
  const p = phone({ saved: [402, KEYS] }), box = p.make('TEXTAREA'), answer = p.make('P'), send = p.make('BUTTON');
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
  assert.equal(q.slid, '200px'); assert.equal(q.kb, '180px', 'the box still sits on the keyboard');
  qbox.blur(); q.report(0, 0); q.wait(1000); assert.equal(q.slid, '0px'); assert.equal(q.kb, '0px');
});

test('the bar on Explore needs the phone\'s slide to be seen, so it is not put back', () => {
  const p = phone(), bar = p.make('INPUT', false);
  p.tap(bar); p.wait(300); p.report(KEYS); p.slide(200); p.wait(40);
  assert.equal(p.seen.some(x => x[0] === 'scrollTo'), false); assert.equal(p.slid, '200px'); assert.equal(p.kb, '180px');
  bar.blur(); p.wait(40); p.slide(3); assert.deepEqual(p.seen.at(-1), ['scrollTo', 0, 0], 'once it is left, nothing stays slid');
});

test('other phones keep their own focus and still rise with the keyboard', () => {
  const p = phone({ agent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10)', saved: [402, 300] }), box = p.make('TEXTAREA');
  assert.equal(p.tap(box), false); assert.equal(p.kb, '300px'); p.report(300); p.wait(1200); assert.equal(p.kb, '300px');
});

test('every page that has a box reaches the bottom of the screen, so the map cannot show under it', () => {
  const css = read('concierge.js') + read('social.js') + read('concierge_controls.js');
  assert.ok(css.includes('html[data-kbon="1"] #askPanel.askpanel{bottom:0;padding-bottom:var(--kb,0px)}'));
  for (const name of ['nvs-layer', 'nvs-sheet', 'nvc-sheet']) {
    const rule = css.match(new RegExp(`\\.${name}\\{position:fixed;[^}]*\\}`))[0];
    assert.match(rule, /[;{]bottom:0;/, name); assert.match(rule, /padding-bottom:[^;}]*var\(--kb,0px\)/, name); assert.match(rule, /transition:padding-bottom/, name);
  }
  assert.doesNotMatch(css + read('voice.js'), /[;{]bottom:var\(--kb/, 'no page is cut off at the keyboard');
  const page = read('index.html');
  assert.ok(page.indexOf('src="keyboard.js?v=') > 0 && page.indexOf('src="keyboard.js?v=') < page.indexOf('src="social.js?v='));
  assert.match(page, /function readyToType\(\)\{if\(!matchMedia\('\(pointer:coarse\)'\)\.matches\)\$\('apInput'\)\.focus\(\);\}/, 'a phone\'s box is not selected before it is tapped');
});
