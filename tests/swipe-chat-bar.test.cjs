'use strict';
/* 25 Dec 2026, Ammar (APR-000998): "And you should be able to swipe down the chatbar". What the chat bar on Explore shows (NAVI's words, a
   place's card, the tour) goes down with the finger and closes, as with its X. The page's own code runs here on a stand-in bar whose line to
   type in is 58 px high. The same swipe while the keyboard is up is in keyboard.test.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => { const a = page.indexOf(from), b = page.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return page.slice(a, b); };
const names = (...c) => { const s = new Set(c); return { contains: x => s.has(x), add: x => s.add(x), remove: (...x) => x.forEach(y => s.delete(y)), toggle: (x, on) => (on === undefined ? !s.has(x) : on) ? s.add(x) : s.delete(x), has: x => s.has(x) }; };

function explore({ words = true, owner = 'welcome', high = 164, fits = true, arrow = false, reduced = false } = {}) {
  const on = {}, timers = [], did = []; let clock = 0, id = 0;
  const listen = (key, type, f) => { (on[key + type] ||= []).push(f); }, fire = (key, type, e) => (on[key + type] || []).forEach(f => f(e));
  const row = { offsetHeight: 58 }, msg = { hidden: !words }, ask = { blur() { did.push('blur'); } };
  const bar = { classList: names(...(words ? ['hasmsg'] : [])), style: {}, offsetHeight: words ? high : 46, clientHeight: words ? high : 46, scrollHeight: words && !fits ? high + 120 : high, scrollTop: 0, querySelector: () => row, setPointerCapture() {}, addEventListener: (t, f) => listen('bar', t, f) };
  const env = { console, Math, innerHeight: 874, REDUCED: reduced, cbOwner: words ? owner : '', getSelection: () => ({ removeAllRanges() {} }), ResizeObserver: class { observe() {} },
    $: x => ({ askbar: bar, ask, cbMsg: msg, askPanel: { querySelector: () => ({ style: {}, addEventListener() {} }) }, cbUp: { addEventListener() {} }, cbX: { addEventListener: (t, f) => { env.x = f; } } })[x],
    document: { body: { classList: names(...(arrow ? ['navidown'] : [])) }, documentElement: { dataset: {} }, activeElement: null }, addEventListener: (t, f) => listen('window', t, f),
    setTimeout: (f, ms) => { timers.push({ id: ++id, at: clock + ms, f }); return id; }, clearTimeout: i => { const t = timers.find(x => x.id === i); if (t) t.at = Infinity; },
    pauseTour: () => did.push('tour waits'), cbHide: () => { did.push('closed'); msg.hidden = true; }, naviUp: () => did.push('NAVI opens') };
  vm.createContext(env); vm.runInContext(cut('function cbShut(){', '/* The city picker') + cut('function swipeY(el,o){', "  // and back down: swiping NAVI's header") + '})();', env);
  const wait = ms => { clock += ms; for (const t of timers.splice(0).filter(x => x.at <= clock || (x.at < Infinity && !timers.push(x)))) t.f(); };
  const target = (inRow = false) => ({ closest: q => (inRow && q === '.cbrow' ? row : null) });
  const p = { env, bar, did, wait, msg, stopped: 0, heights: [], down(where = target(), type = 'touch') { p.where = where; const at = { target: where, pointerId: 1, pointerType: type, button: 0, clientX: 200, clientY: 700, timeStamp: clock }; fire('bar', 'pointerdown', at); fire('bar', 'touchstart', { target: where, touches: [at] }); return p; },
    to(dx, dy, ms = 16) { clock += ms; const at = { target: p.where, pointerId: 1, clientX: 200 + dx, clientY: 700 + dy, timeStamp: clock, preventDefault() {} }; fire('bar', 'pointermove', at); fire('bar', 'touchmove', { target: p.where, touches: [at], cancelable: true, preventDefault() { p.stopped++; } }); p.heights.push(bar.style.maxHeight || ''); return p; },
    up(type = 'pointerup', ms = 16) { clock += ms; fire('window', type, { pointerId: 1, timeStamp: clock, type }); return p; }, target };
  return p;
}

test('the top edge of the bar goes down with the finger, then what it shows is closed', () => {
  const p = explore(); p.down().to(0, 20).to(1, 60); assert.deepEqual(p.heights, ['144px', '104px']); assert.ok(p.bar.classList.has('shutting')); assert.equal(p.bar.style.transform, '', 'the bar itself stays where it is');
  p.to(1, 400); assert.equal(p.heights.at(-1), '60px', 'never smaller than the line to type in');
  p.up(); assert.equal(p.bar.style.maxHeight, '60px'); assert.deepEqual(p.did, []); p.wait(210); assert.deepEqual(p.did, ['closed']);
  assert.deepEqual([p.bar.style.maxHeight, p.bar.style.transition, p.bar.classList.has('shutting'), p.bar.classList.has('dragging')], ['', '', false, false]);
});

test('a small pull goes back, a quick flick closes, a cancelled one goes back', () => {
  const p = explore(); p.down().to(0, 12, 200).to(0, 25, 200).up('pointerup', 200); assert.equal(p.bar.style.maxHeight, '164px'); p.wait(210); assert.deepEqual(p.did, []); assert.equal(p.bar.style.maxHeight, '');
  const q = explore(); q.down().to(0, 24, 30).up(); q.wait(210); assert.deepEqual(q.did, ['closed']);
  const r = explore(); r.down().to(0, 20).to(0, 90).up('pointercancel'); assert.equal(r.bar.style.maxHeight, '164px'); r.wait(210); assert.deepEqual(r.did, []);
});

test('it does what the X does: a tour waits where it is, a card or NAVI\'s words are closed', () => {
  for (const [owner, does] of [['tour', 'tour waits'], ['listing', 'closed'], ['navi', 'closed'], ['plan', 'closed']]) {
    const p = explore({ owner }); p.down(p.target(true)).to(0, 30).to(0, 90).up(); p.wait(210); assert.deepEqual(p.did, [does], owner);
    const q = explore({ owner }); q.env.x({ stopPropagation() {} }); assert.deepEqual(q.did, [does], owner);
  }
});

test('a long card scrolls: it is pulled down only from its top, and the phone does not scroll it then', () => {
  const p = explore({ owner: 'listing', high: 420, fits: false }); p.down().to(0, 30).to(0, 90); assert.equal(p.stopped, 2); p.up(); p.wait(210); assert.deepEqual(p.did, ['closed']);
  const q = explore({ owner: 'listing', high: 420, fits: false }); q.bar.scrollTop = 80; q.down().to(0, 30).to(0, 90).up(); q.wait(210); assert.deepEqual([q.did, q.stopped, q.bar.style.maxHeight], [[], 0, undefined]);
  const r = explore({ owner: 'listing', high: 420, fits: false }); r.down().to(0, -30).to(0, -90).up(); r.wait(210); assert.deepEqual([r.did, r.stopped, r.bar.style.maxHeight], [[], 0, undefined], 'up scrolls the card');
  const s = explore({ owner: 'listing', high: 420, fits: false }); s.down().to(40, 10).to(90, 20).up(); s.wait(210); assert.deepEqual([s.did, s.stopped], [[], 0], 'sideways moves its photos');
});

test('with nothing to close it stays as it was; the way up still opens NAVI', () => {
  const p = explore({ words: false }); p.down(p.target(true)).to(0, 30).to(0, 90).up(); p.wait(210); assert.deepEqual([p.did, p.bar.style.maxHeight], [[], undefined]);
  const q = explore({ arrow: true }); q.down().to(0, -20).to(0, -50).up(); q.wait(210); assert.deepEqual(q.did, ['blur', 'NAVI opens']);
  const r = explore({ arrow: true }); r.down().to(0, 20).to(0, 70).up(); r.wait(210); assert.deepEqual(r.did, ['closed']);
  const s = explore(); s.down(s.target(), 'mouse').to(0, 30).to(0, 90).up(); s.wait(210); assert.deepEqual(s.did, [], 'a mouse selects the words');
});

test('while the keyboard is up, or a word is being typed, the bar\'s own swipe waits', () => {
  const p = explore(); p.env.document.documentElement.dataset.kbon = '1'; p.down(p.target(true)).to(0, 30).to(0, 90).up(); p.wait(210); assert.deepEqual([p.did, p.stopped], [[], 0]);
  const q = explore(); q.env.document.activeElement = q.env.$('ask'); q.down(q.env.$('ask')).to(0, 90).up(); q.wait(210); assert.deepEqual(q.did, []);
});
