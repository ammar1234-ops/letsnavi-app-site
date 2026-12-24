'use strict';

/* Getting around stories (Ammar, 24 Dec 2026): your photo plays your story, a swipe down closes it. The real files run in a small stand-in page. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const ME = '11111111-1111-1111-1111-111111111111', THEM = '22222222-2222-2222-2222-222222222222';
const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };

function page() {
  let clock = 1e12, timerId = 0;
  const timers = new Map(), stored = new Map(), calls = [], toasts = [], ids = new Map(), answers = [];
  class El {
    constructor(tag = 'div') {
      Object.assign(this, { tag, tagName: tag.toUpperCase(), kids: [], parent: null, on: {}, dataset: {}, style: { setProperty() {} }, attrs: {}, value: '', hidden: false,
        className: '', naturalWidth: 100, naturalHeight: 100, complete: true, clientWidth: 300, clientHeight: 400, html: '', found: new Map(), files: [] });
      const names = new Set();
      this.classList = { add: c => names.add(c), remove: c => names.delete(c), contains: c => names.has(c), toggle: (c, on) => (on ? names.add(c) : names.delete(c)) };
    }
    get innerHTML() { return this.html; }
    set innerHTML(v) { this.html = String(v); this.found.clear(); this.kids = []; }
    get markup() { return this.html || (this.inside ? this.parent.markup : ''); }
    get textContent() { return this.html; }
    set textContent(v) { this.innerHTML = v; }
    get isConnected() { return this === body || !!(this.parent && this.parent.isConnected); }
    insertAdjacentHTML(at, h) { this.html += h; }
    appendChild(k) { k.parent = this; this.kids.push(k); return k; }
    before() {} after() {} replaceWith() {} select() {} load() {} setPointerCapture() {} scrollIntoView() {}
    remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k]; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(t, f, o) { (this.on[t] = this.on[t] || []).push({ f, once: o && o.once }); }
    removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter(x => x.f !== f); }
    async fire(t, more = {}) {
      const e = { type: t, target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, ...more };
      if (this['on' + t]) this['on' + t](e);
      for (const x of (this.on[t] || []).slice()) { if (x.once) this.removeEventListener(t, x.f); x.f(e); }
      await flush();
    }
    click() { return this.fire('click'); }
    focus() { this.fire('focus'); }
    blur() { this.fire('blur'); }
    play() { return Promise.resolve(); }
    pause() {}
    closest() { return null; }
    getContext() { return { drawImage() {}, fillRect() {} }; }
    toBlob(f) { f({ blob: true }); }
    toDataURL() { return 'data:image/jpeg;base64,AA'; }
    querySelectorAll() { return []; }
    /* An element is there when its attribute, class or tag is in the markup that was drawn. */
    querySelector(sel) {
      if (!this.found.has(sel)) {
        const last = sel.split(/[ ,>]+/).pop(), attr = last.match(/\[([\w-]+)/), cls = last.match(/\.([\w-]+)/);
        if (!this.markup.includes(attr ? attr[1] : cls ? cls[1] : '<' + last)) return null;
        const k = new El(last); k.parent = this; k.inside = true; this.found.set(sel, k);
      }
      return this.found.get(sel);
    }
  }
  const body = new El('body');
  const doc = new El('document');
  Object.assign(doc, { body, head: new El('head'), documentElement: new El('html'), activeElement: null, createElement: t => new El(t),
    getElementById: id => ids.get(id) || null, querySelector: () => null });
  const setTimer = (f, ms) => { timers.set(++timerId, { f, at: clock + (ms || 0) }); return timerId; };
  const ctx = vm.createContext({
    document: doc, console, URLSearchParams, AbortController, CSS: { escape: String }, encodeURIComponent, innerHeight: 800,
    URL: class extends URL { static createObjectURL() { return 'blob:x'; } static revokeObjectURL() {} },
    FormData: class { constructor() { this.fields = {}; } append(k, v) { this.fields[k] = v; } },
    Image: class { set src(v) { this.naturalWidth = this.naturalHeight = 100; setImmediate(() => this.onload && this.onload()); } },
    MutationObserver: class { constructor(f) { this.f = f; } observe() {} },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } },
    location: { search: '', origin: 'https://app.test', href: 'https://app.test/' }, navigator: {}, addEventListener() {},
    localStorage: { getItem: k => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => { if (p.full) throw new Error('full'); stored.set(k, v); }, removeItem: k => stored.delete(k) },
    setTimeout: setTimer, clearTimeout: id => timers.delete(id), setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    toast: t => toasts.push(t), NAVI_FOLK: { html: () => '' },
    fetch: async (url, o = {}) => {
      calls.push({ url, method: o.method || 'GET', body: o.body });
      const a = answers.find(x => url.includes(x.has) && (!x.method || x.method === (o.method || 'GET')));
      const got = a ? (typeof a.give === 'function' ? await a.give(o) : a.give) : [404];
      if (!got[0]) throw new Error('offline');
      return { status: got[0], ok: got[0] < 300, json: async () => { if (got[1] === undefined) throw new Error('no body'); return got[1]; } };
    },
  });
  ctx.window = ctx;
  stored.set('atlas.signedin', '1');
  const p = {
    El, ctx, doc, body, ids, stored, calls, toasts, full: false,
    answer(has, give, method) { answers.unshift({ has, give, method }); },
    load(f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }); },
    top: cls => body.kids.filter(k => k.className === cls).pop(),
    sent: (has, method) => calls.filter(c => c.url.includes(has) && (!method || c.method === method)),
    async wait(ms) {
      const end = clock + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]); clock = Math.max(clock, due[1].at); due[1].f(); await flush();
      }
      clock = end; await flush();
    },
  };
  return p;
}
const hit = map => ({ target: { closest: sel => map[sel] || null } });
const held = () => { let done; const gate = new Promise(r => { done = r; }); return { give: () => gate, done }; };

/* ---- the viewer, with people `who` */
const at = (x, y, more = {}) => ({ pointerId: 1, clientX: x, clientY: y, target: { closest: () => null }, ...more });
const st = (id, seen) => ({ id, photo_url: `/${id}.jpg`, created_at: 0, seen_by_me: !!seen });
async function app(people) {
  const p = page(), av = new p.El(); av.classList.add('mine'); p.ids.set('pfsAv', av); p.body.appendChild(av);
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/api/stories/feed', [200, { people }]); p.answer('/seen', [204]);
  p.load('social.js'); p.load('stories.js');
  const tapPhoto = plus => p.doc.fire('click', { target: { closest: s => (s === '#pfsAv' ? av : s === '.pfscam' && plus ? {} : null) } });
  return { p, av, tapPhoto, view: () => p.top('nst-view'), sheet: () => p.top('ig-sheet-bg'), seen: () => p.sent('/seen').map(c => c.url.match(/stories\/(\w+)/)[1]) };
}
const mine = (...s) => ({ author: { id: ME, username: 'me' }, stories: s });
const other = (id, ...s) => ({ author: { id, username: 'u' + id.slice(0, 2) }, stories: s });
const drag = async (v, from, to, p, ms = 400) => {
  await v.fire('pointerdown', at(...from));
  await v.fire('pointermove', at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)); await v.fire('pointermove', at(...to));
  await p.wait(ms); await v.fire('pointerup', at(...to));
};

test('tapping your photo plays your story at once, with no menu', async () => {
  const a = await app([mine(st('m1'))]); await a.tapPhoto();
  assert.ok(a.view()); assert.equal(a.sheet(), undefined);
  assert.equal(a.av.classList.contains('has-story'), true); assert.equal(a.av.attrs['aria-label'], 'See your story');
});
test('with no story up, tapping your photo offers Add to story and Make a post', async () => {
  const a = await app([other(THEM, st('t1'))]); await a.tapPhoto();
  assert.equal(a.view(), undefined);
  const html = a.sheet().innerHTML;
  assert.ok(html.indexOf('Add to story') > 0 && html.indexOf('Add to story') < html.indexOf('Make a post'));
  assert.ok(html.includes('Edit profile photo')); assert.ok(!html.includes('See your story'));
  assert.equal(a.av.classList.contains('has-story'), false);
});
test('the plus on your photo adds another while a story is up', async () => {
  const a = await app([mine(st('m1'))]); await a.tapPhoto(true);
  assert.equal(a.view(), undefined); assert.ok(a.sheet().innerHTML.includes('Add to story'));
});
test('two quick taps on your photo open one viewer', async () => {
  const a = await app([mine(st('m1'))]); await Promise.all([a.tapPhoto(), a.tapPhoto()]);
  assert.equal(a.p.body.kids.filter(k => k.className === 'nst-view').length, 1);
});
test('swiping down closes the story; a short pull puts it back and it plays on', async () => {
  const a = await app([mine(st('m1'), st('m2'))]); await a.tapPhoto(); const v = a.view();
  await drag(v, [150, 200], [155, 240], a.p, 900);
  assert.equal(v.isConnected, true); assert.equal(v.style.transform, '');
  await a.p.wait(5000); assert.deepEqual(a.seen(), ['m1', 'm2']);
  await drag(v, [150, 200], [160, 400], a.p); await a.p.wait(200);
  assert.equal(v.isConnected, false);
  await a.p.wait(30000); assert.deepEqual(a.seen(), ['m1', 'm2']);
});
test('a quick flick down closes it too, and a cancelled touch does not', async () => {
  const a = await app([mine(st('m1'))]); await a.tapPhoto(); const v = a.view();
  await v.fire('pointerdown', at(150, 200)); await v.fire('pointermove', at(150, 420)); await v.fire('pointercancel', at(150, 420)); await a.p.wait(300);
  assert.equal(v.isConnected, true);
  await drag(v, [150, 200], [150, 260], a.p, 80); await a.p.wait(200);
  assert.equal(v.isConnected, false);
});
test('the story waits while a finger is dragging it', async () => {
  const a = await app([mine(st('m1'), st('m2'))]); await a.tapPhoto(); const v = a.view();
  await v.fire('pointerdown', at(150, 200)); await v.fire('pointermove', at(150, 240)); await a.p.wait(20000);
  assert.deepEqual(a.seen(), ['m1']);
});
test('the tap that ends a swipe does not skip the story', async () => {
  const a = await app([mine(st('m1'), st('m2'))]); await a.tapPhoto(); const v = a.view();
  await drag(v, [150, 200], [150, 240], a.p, 900); await v.querySelector('.r').click();
  assert.deepEqual(a.seen(), ['m1']);
});
test('sideways goes to the next person and back, starting at what you have not seen', async () => {
  const B = '33333333-3333-3333-3333-333333333333';
  const p = page(), row = new p.El(), cm = new p.El();
  p.ids.set('pgCommunity', cm);
  cm.querySelector = s => (s === '.nst-row' ? (row.ready ? row : null) : s === '.cmbar' ? { after() {} } : null);
  const make = p.doc.createElement; p.doc.createElement = t => { if (!row.ready && t === 'div') { row.ready = true; return row; } return make(t); };
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/seen', [204]);
  p.answer('/api/stories/feed', [200, { people: [other(THEM, st('a1')), other(B, st('b1', true), st('b2'))] }]);
  p.load('social.js'); p.load('stories.js'); await p.ctx.NAVI_STORIES.load(); await flush();
  const seen = () => p.sent('/seen').map(c => c.url.match(/stories\/(\w+)/)[1]);
  assert.equal(row._others.length, 2);
  await row.fire('click', { target: { closest: s => (s === '.nst-b' ? { hasAttribute: () => false, dataset: { p: '0' } } : null) } });
  const v = p.top('nst-view'); assert.deepEqual(seen(), ['a1']);
  await drag(v, [300, 300], [180, 305], p); assert.deepEqual(seen(), ['a1', 'b2'], 'the next person, at the first one not seen');
  await drag(v, [100, 300], [240, 305], p); assert.ok(v.innerHTML.includes('/a1.jpg'));
  await drag(v, [300, 300], [180, 305], p); await drag(v, [300, 300], [180, 305], p); assert.equal(v.isConnected, false, 'past the last person closes');
});
test('swiping up starts a reply; swiping down then only puts the keyboard away', async () => {
  const a = await app([other(THEM, st('t1'))]); await a.p.ctx.NAVI_STORIES.openForUser(THEM); const v = a.view(), box = v.querySelector('[data-msg]');
  let focused = 0, blurred = 0; box.focus = () => { focused++; a.p.doc.activeElement = box; }; box.blur = () => { blurred++; a.p.doc.activeElement = null; };
  await drag(v, [150, 400], [150, 300], a.p); assert.equal(focused, 1);
  box.value = 'so good';
  await drag(v, [150, 200], [150, 400], a.p); await a.p.wait(300);
  assert.equal(blurred, 1); assert.equal(v.isConnected, true); assert.equal(box.value, 'so good');
});
test('a tap moves on at once, and quick taps never like the story', async () => {
  const a = await app([other(THEM, st('t1'), st('t2'), st('t3'))]); await a.p.ctx.NAVI_STORIES.openForUser(THEM); const v = a.view();
  await v.querySelector('.r').click(); await v.querySelector('.r').click();
  assert.deepEqual(a.seen(), ['t1', 't2', 't3']); assert.equal(a.p.sent('/like').length, 0);
});
