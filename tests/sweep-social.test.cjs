'use strict';

/* The 24 Dec sweep: follows.js, stories.js, social.js and profile_social.js are loaded whole, in a small stand-in page, and used. */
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

/* ---- follows.js */
test('opening a person closes the sheet above, and only when the person is found', async () => {
  const p = page(); let closed = 0;
  p.doc.querySelector = sel => (sel === '.nvs-sheet [data-x]' ? { click: () => { closed++; } } : null);
  p.load('follows.js');
  p.ctx.NAVI_PEOPLE.open('nobody'); await flush();
  assert.equal(closed, 0);
  assert.deepEqual(p.toasts, ['That profile is not available.']);
  p.answer('/api/people/' + THEM, [404]);
  p.ctx.NAVI_PEOPLE.open(THEM); await flush();
  assert.equal(closed, 1);
  assert.ok(p.top('nvs-layer'));
});

/* ---- social.js */
test('Activity, Messages, a chat and Comments say they did not load, and only say empty when they are', async () => {
  for (const status of [0, 500, 200]) {
    const p = page(); p.load('social.js');
    const N = p.ctx.NAVI_SOCIAL, body = o => (status ? (status === 200 ? [200, o] : [status, {}]) : [0]);
    p.answer('/api/people/me', [200, { id: ME }]);
    p.answer('/api/notifications?', body({ notifications: [] })); p.answer('/api/conversations', body({ conversations: [], messages: [] })); p.answer('/comments', body({ comments: [] }));
    const look = (html, empty) => { assert.equal(html.includes('Did not load'), status !== 200); assert.equal(html.includes(empty), status === 200); };
    N.activity(); await flush(); look(p.top('nvs-layer').querySelector('.nvs-scroll').innerHTML, 'Nothing yet');
    N.messages(); await flush(); look(p.top('nvs-layer').querySelector('.nvs-scroll').innerHTML, 'No messages yet');
    N.comments({ id: 'm1' }); await flush(); look(p.top('nvs-sheet').querySelector('.nvs-list').innerHTML, 'No comments yet');
    N.thread({ id: 'c1', person: { id: THEM, username: 'bo' } }); await flush();
    look(p.top('nvs-layer').querySelector('.nvs-msgs').innerHTML, 'Say hello.');
    assert.equal(p.sent('/c1/read', 'POST').length, status === 200 ? 1 : 0);
  }
});

async function chat() {
  const p = page(); p.load('social.js');
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/messages', [200, { messages: [] }], 'GET');
  p.ctx.NAVI_SOCIAL.thread({ id: 'c1', person: { id: THEM, username: 'bo' } }); await flush();
  const L = p.top('nvs-layer'), form = L.querySelector('form');
  const attach = async name => {
    await form.querySelector('.nvs-att').click();
    await p.top('nvs-sheet').querySelector('.nvs-menu').fire('click', hit({ '[data-i]': { dataset: { i: '1' } } }));
    const fi = p.body.kids.filter(k => k.type === 'file').pop();
    fi.files = [{ name, type: 'video/mp4', size: 10 }];
    const make = p.doc.createElement; let probe;
    p.doc.createElement = t => { const e = make(t); if (t === 'video') probe = e; return e; };
    await fi.fire('change'); p.doc.createElement = make;
    probe.duration = 3; probe.onloadedmetadata(); await flush();
  };
  return { p, form, attach, input: form.querySelector('input'), btn: form.querySelector('[type=submit]'), prev: L.querySelector('.nvs-att-prev') };
}
test('a photo message goes once, and text or a new photo added meanwhile is kept', async () => {
  const { p, form, input, btn, prev, attach } = await chat(), up = held();
  p.answer('/photos', up.give);
  await attach('one.mp4');
  assert.equal(btn.disabled, false);
  await form.fire('submit');
  input.value = 'next words'; await input.fire('input');
  assert.equal(btn.disabled, true);
  await form.fire('submit');
  assert.equal(p.sent('/photos').length, 1);
  await attach('two.mp4');
  up.done([201, { id: 'x', author: { id: ME }, photo_url: '/a.mp4' }]); await flush();
  assert.equal(input.value, 'next words');
  assert.equal(prev.hidden, false);
  assert.equal(btn.disabled, false);
  await form.fire('submit');
  assert.equal(p.sent('/photos')[1].body.fields.photo.name, 'two.mp4');
  assert.equal(input.value, '');
  assert.equal(prev.hidden, true);
});
test('a message that fails can be sent again', async () => {
  const { p, form, input, btn } = await chat();
  p.answer('/messages', [500], 'POST');
  input.value = 'hi'; await form.fire('submit');
  assert.equal(input.value, 'hi'); assert.equal(btn.disabled, false);
  await form.fire('submit');
  assert.equal(p.sent('/messages', 'POST').length, 2);
});
test('a menu calls onClose when nothing was chosen, once, and not when something was', async () => {
  const p = page(); p.load('social.js'); let closed = 0, ran = 0;
  const open = () => { p.ctx.NAVI_SOCIAL.menu('Story', [{ label: 'Go', run: () => { ran++; } }], { onClose: () => { closed++; } }); return p.top('nvs-sheet'); };
  let s = open(); const x = s.querySelector('[data-x]'); await x.click(); await x.click();
  assert.equal(closed, 1);
  s = open(); await s.querySelector('.nvs-menu').fire('click', hit({ '[data-i]': { dataset: { i: '0' } } }));
  assert.deepEqual([closed, ran], [1, 1]);
});

/* ---- stories.js: the viewer */
async function viewer({ loaded = true, count = 3, video = false } = {}) {
  const p = page(); p.load('social.js'); p.load('stories.js');
  const stories = Array.from({ length: count }, (_, i) => ({ id: 's' + (i + 1), photo_url: `/${i + 1}.${video ? 'mp4' : 'jpg'}`, created_at: 0 }));
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/api/stories/feed', [200, { people: [{ author: { id: THEM, username: 'bo' }, stories }] }]);
  p.answer('/seen', [204]);
  const make = p.El.prototype.querySelector;
  p.doc.createElement = t => { const e = new p.El(t); e.querySelector = function (sel) { const k = make.call(this, sel); if (k && /img|video/.test(sel) && this.className === 'nst-view') { k.complete = p.loaded; k.readyState = p.loaded ? 4 : 0; } return k; }; return e; };
  p.loaded = loaded;
  await p.ctx.NAVI_STORIES.openForUser(THEM); await flush();
  const v = p.top('nst-view');
  return { p, v, q: sel => v.querySelector(sel), seen: () => p.sent('/seen').map(c => c.url.match(/stories\/(\w+)/)[1]) };
}
test('a story closed before it loads marks no later story seen', async () => {
  const { p, v, q, seen } = await viewer({ loaded: false });
  const img = q('.nst-ph img');
  await q('[data-x]').click();
  assert.equal(v.isConnected, false);
  await img.fire('load'); await p.wait(60000);
  assert.deepEqual(seen(), ['s1']);
});
test('a skipped story that loads late does not reset the next one', async () => {
  const { p, q, seen } = await viewer({ loaded: false });
  const old = q('.nst-ph img');
  p.loaded = true; await q('.r').click(); await p.wait(250);
  assert.deepEqual(seen(), ['s1', 's2']);
  await p.wait(4000); await old.fire('load'); await p.wait(1000);
  assert.deepEqual(seen(), ['s1', 's2', 's3']);
});
test('touching a story while it loads does not skip it, and it gets its full time once loaded', async () => {
  const { p, q, seen } = await viewer({ loaded: false });
  const ph = q('.nst-ph'), img = q('.nst-ph img');
  await ph.fire('pointerdown', hit({})); await p.wait(100); await ph.fire('pointerup');
  await p.wait(6000);
  assert.deepEqual(seen(), ['s1']);
  await img.fire('load'); await p.wait(4900);
  assert.deepEqual(seen(), ['s1']);
  await p.wait(200);
  assert.deepEqual(seen(), ['s1', 's2']);
});
test('a story held while it loads waits for the finger to lift', async () => {
  const { p, q, seen } = await viewer({ loaded: false });
  const ph = q('.nst-ph');
  await ph.fire('pointerdown', hit({})); await q('.nst-ph img').fire('load'); await p.wait(7000);
  assert.deepEqual(seen(), ['s1']);
  await ph.fire('pointerup'); await p.wait(5000);
  assert.deepEqual(seen(), ['s1', 's2']);
});
test('a video story touched while it loads plays again', async () => {
  const { q } = await viewer({ loaded: false, video: true });
  let plays = 0; q('.nst-ph video').play = () => { plays++; return Promise.resolve(); };
  await q('.nst-ph').fire('pointerdown', hit({})); await q('.nst-ph').fire('pointerup');
  assert.equal(plays, 1);
});
test('a story moves on after its menu, its report sheet or its block sheet is closed', async () => {
  for (const pick of [null, '0', '1']) {
    const { p, q, seen } = await viewer();
    await q('[data-more]').click();
    if (pick) await p.top('nvs-sheet').querySelector('.nvs-menu').fire('click', hit({ '[data-i]': { dataset: { i: pick } } }));
    await p.wait(9000);
    assert.deepEqual(seen(), ['s1'], 'paused while a sheet is open');
    await p.top('nvs-sheet').querySelector(pick === '1' ? '[data-no]' : '[data-x]').click();
    await p.wait(5000);
    assert.deepEqual(seen(), ['s1', 's2']);
  }
});
test('closing the viewer with its menu open does not start the clock again', async () => {
  const { p, q, seen } = await viewer();
  await q('[data-more]').click(); const s = p.top('nvs-sheet');
  await p.doc.fire('keydown', { key: 'Escape' });
  assert.equal(s.isConnected, false);
  await p.wait(30000);
  assert.deepEqual(seen(), ['s1']);
});
test('a reply stays in the box until it is sent', async () => {
  for (const status of [0, 500]) {
    const { p, q, seen } = await viewer(), box = q('[data-msg]'), wait = held();
    p.answer('/reply', wait.give);
    await box.fire('focus'); box.value = 'so good';
    await box.fire('keydown', { key: 'Enter' }); await box.fire('keydown', { key: 'Enter' });
    assert.equal(p.sent('/reply').length, 1);
    await p.wait(9000); wait.done([status, {}]); await flush();
    assert.equal(box.value, 'so good'); assert.equal(box.readOnly, false);
    assert.deepEqual(p.toasts, ['Could not send message.']);
    assert.deepEqual(seen(), ['s1']);
    p.answer('/reply', [201, {}]); await box.fire('keydown', { key: 'Enter' });
    assert.equal(box.value, '');
    await p.wait(5000);
    assert.deepEqual(seen(), ['s1', 's2']);
  }
});

/* ---- stories.js: drafts and posting */
const DRAFTS = 'atlas.postDrafts.v1';
async function composer({ kind = 'experience', drafts = 0, type = 'image/jpeg', fit = false } = {}) {
  const p = page(); let username = 0;
  p.ctx.NAVI_SETTINGS = { username: () => { username++; } };
  p.load('social.js'); p.load('stories.js'); p.ctx.NAVI_SOCIAL.shrink = async f => f;
  const old = Array.from({ length: drafts }, (_, i) => ({ id: 'old' + i, dataUrl: 'data:x' }));
  p.stored.set(DRAFTS, JSON.stringify(old));
  const make = p.doc.createElement;
  p.doc.createElement = t => { const e = make(t); if (t === 'video') setImmediate(() => { e.duration = 3; if (e.onloadedmetadata) e.onloadedmetadata(); }); return e; };
  p.ctx.NAVI_SHARE.share(kind, { name: 'a', type, size: 10 }, { caption: 'hello', fit, place: { id: 'pl', name: 'Cafe' } }); await flush();
  const comp = p.top('ig-comp');
  return { p, comp, q: sel => comp.querySelector(sel), saved: () => JSON.parse(p.stored.get(DRAFTS)), username: () => username,
    menuPick: i => p.top('nvs-sheet').querySelector('.nvs-menu').fire('click', hit({ '[data-i]': { dataset: { i } } })) };
}
test('saving a draft never removes older ones', async () => {
  let c = await composer({ drafts: 9 });
  await c.q('[data-save-draft]').click();
  assert.equal(c.saved().length, 10); assert.equal(c.saved()[0].caption, 'hello');
  assert.deepEqual(c.p.toasts, ['Draft saved.']);
  c = await composer({ drafts: 10 });
  await c.q('[data-save-draft]').click();
  assert.equal(c.saved().length, 10); assert.equal(c.saved()[9].id, 'old9');
  assert.match(c.p.toasts[0], /Storage full/); assert.equal(c.comp.isConnected, true);
  c = await composer({ drafts: 5 }); c.p.full = true;
  await c.q('[data-save-draft]').click();
  assert.equal(c.saved().length, 5); assert.match(c.p.toasts[0], /Storage full/);
});
test('posting without a username keeps the photo as a draft', async () => {
  const c = await composer(); c.p.answer('/api/moments', [409, {}]);
  await c.q('[data-share]').click();
  assert.equal(c.saved()[0].caption, 'hello'); assert.equal(c.saved()[0].place.name, 'Cafe');
  assert.equal(c.comp.isConnected, false); assert.equal(c.username(), 1);
  assert.equal(c.p.toasts.pop(), 'Choose a username first. Your photo is saved in Drafts.');
});
test('posting without a username when drafts are full keeps the composer open and usable', async () => {
  const c = await composer({ drafts: 10 }); c.p.answer('/api/moments', [409, {}]);
  await c.q('[data-share]').click();
  assert.equal(c.comp.isConnected, true); assert.equal(c.username(), 0);
  assert.match(c.p.toasts.pop(), /^Choose a username first\..*still here/);
  for (const b of ['[data-share]', '[data-post1]', '[data-save-draft]', '[data-save-draft1]']) assert.equal(c.q(b).disabled, false, b);
});
test('posting a video without a username still opens the username page', async () => {
  const c = await composer({ type: 'video/mp4' }); c.p.answer('/api/moments', [409, {}]);
  await c.q('[data-share]').click();
  assert.equal(c.username(), 1); assert.equal(c.comp.isConnected, false); assert.equal(c.saved().length, 0);
});
const uploading = async c => {
  let signal; const gate = held();
  c.p.answer('/api/moments', o => { signal = o.signal; return Promise.race([gate.give(), new Promise(r => o.signal.addEventListener('abort', () => r([0])))]); });
  await c.q('[data-share]').click();
  return { signal: () => signal, done: gate.done };
};
test('Discard during an upload stops it and says nothing more', async () => {
  const c = await composer(), up = await uploading(c);
  assert.equal(c.q('[data-save-draft]').disabled, true);
  await c.q('[data-close]').click(); await c.menuPick('1');
  assert.equal(up.signal().aborted, true); assert.equal(c.comp.isConnected, false);
  assert.deepEqual(c.p.toasts, []); assert.equal(c.saved().length, 0);
});
test('Discard before the upload starts sends nothing', async () => {
  const c = await composer({ fit: true }); let go;
  c.p.El.prototype.toBlob = f => { go = () => f({ blob: true }); };
  await c.q('[data-share]').click(); await c.q('[data-close]').click(); await c.menuPick('1');
  go(); await flush();
  assert.equal(c.p.sent('/api/moments', 'POST').length, 0);
});
test('Save draft during an upload stops it and keeps one draft', async () => {
  const c = await composer(), up = await uploading(c);
  await c.q('[data-close]').click(); await c.menuPick('0');
  assert.equal(up.signal().aborted, true); assert.equal(c.saved().length, 1);
  assert.deepEqual(c.p.toasts, ['Draft saved.']);
});
test('a failed upload gives every button back', async () => {
  const c = await composer(); c.p.answer('/api/moments', [500]);
  await c.q('[data-share]').click();
  for (const b of ['[data-share]', '[data-post1]', '[data-save-draft]', '[data-save-draft1]']) assert.equal(c.q(b).disabled, false, b);
  assert.deepEqual(c.p.toasts, ['It did not go up. Try again.']);
});

/* ---- profile_social.js */
test('a failed posts request keeps the posts and the saved copy, and tries again next time', async () => {
  for (const saved of [[{ id: 'm1', photo_url: '/1.jpg' }], undefined]) {
    const p = page(), pg = new p.El(); pg.html = '<div class="pgin">'; p.ids.set('pgProfile', pg);
    ['pfsAv', 'pfsGrid', 'pfsPosts', 'pfsFollowers', 'pfsFollowing', 'pfsName', 'pfsUser', 'pfsBio', 'pfsXp', 'pfsAct'].forEach(id => p.ids.set(id, new p.El()));
    p.ids.get('pfsXp').html = '<b>';
    p.stored.set('atlas.profCache.v1', JSON.stringify({ me: { id: ME, username: 'al' }, moments: saved }));
    p.answer('/api/people/' + ME, [200, { moment_count: 1 }]); p.answer('/api/people/me', [200, { id: ME, username: 'al' }]); p.answer('/moments?', [500]);
    p.load('profile_social.js'); await p.wait(10);
    const grid = p.ids.get('pfsGrid'), kept = () => JSON.parse(p.stored.get('atlas.profCache.v1')).moments;
    assert.equal(p.sent('/moments?').length, 1);
    assert.equal(grid.innerHTML.includes('data-i="0"'), !!saved);
    assert.equal(grid.innerHTML.includes('Posts did not load'), !saved);
    assert.doesNotMatch(grid.innerHTML, /No experiences yet/);
    assert.deepEqual(kept(), saved);
    p.answer('/moments?', [200, { moments: [] }]);
    p.ctx.NAVI_PROFILE.preload(); await flush();
    assert.equal(p.sent('/moments?').length, 2);
    assert.match(grid.innerHTML, /No experiences yet/); assert.deepEqual(kept(), []);
  }
});
test('Community is drawn as soon as Premium is known, open or not', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'premium.js'), 'utf8');
  assert.match(src, /if \(me\.premium && \(changed \|\| !document\.querySelector\('#cmBody'\)\.childElementCount \|\| /);
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const fn = html.match(/function prewarmTab\(t\)\{[\s\S]*?\n\}/)[0], warm = {}, w = { PAGES: { community() { throw new Error('still loading'); } } };
  new Function('window', 'PAGES', '_warmAt', fn + ';prewarmTab("community");')(w, w.PAGES, warm);
  assert.equal(warm.community, undefined, 'a page that failed to draw is not marked as drawn');
});
