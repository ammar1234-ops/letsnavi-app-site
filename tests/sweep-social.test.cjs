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
    insertAdjacentHTML(at, h) { if (at === 'afterbegin') this.html = h + this.html; else if (at === 'beforeend' || !this.parent) this.html += h; else this.parent.html += h; }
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

test('Activity, Messages, a chat and Comments that did not load ask again when Try again is pressed', async () => {
  const p = page(); p.load('social.js');
  const N = p.ctx.NAVI_SOCIAL, scroll = () => p.top('nvs-layer').querySelector('.nvs-scroll');
  p.answer('/api/people/me', [200, { id: ME }]);
  for (const [has, open, at, good, shows] of [
    ['/api/notifications?', () => N.activity(), scroll, { notifications: [] }, 'Nothing yet'],
    ['/api/conversations', () => N.messages(), scroll, { conversations: [] }, 'No messages yet'],
    ['/comments', () => N.comments({ id: 'm1' }), () => p.top('nvs-sheet').querySelector('.nvs-list'), { comments: [] }, 'No comments yet'],
    ['/c1/messages', () => N.thread({ id: 'c1', person: { id: THEM, username: 'bo' } }), () => p.top('nvs-layer').querySelector('.nvs-msgs'), { messages: [] }, 'Say hello.'],
  ]) {
    p.answer(has, [500]); open(); await flush();
    const box = at(); assert.match(box.innerHTML, /Did not load\..*Try again/, has);
    await box.querySelector('[data-again]').click(); assert.match(box.innerHTML, /Did not load\./, has + ' failed twice');
    p.answer(has, [200, good]); await box.querySelector('[data-again]').click();
    assert.ok(box.innerHTML.includes(shows) && !box.innerHTML.includes('Did not load'), has);
  }
});
test('Activity lists every notice the red number counts, in words, and a tap opens what it is about', async () => {
  const p = page(); p.load('social.js'); const did = [], max = { id: THEM, username: 'max' };
  Object.assign(p.ctx, { NAVI_PEOPLE: { open: id => did.push('person ' + id) }, openTab: t => did.push('tab ' + t),
    NAVI_WALLET: { rewardsOn: false, xp: () => did.push('xp'), rewards: () => did.push('rewards'), placeQuests: m => did.push('quests ' + m) } });
  const note = (kind, more = {}) => ({ id: kind, kind, actor: null, moment_id: null, created_at: '2026-12-24T10:00:00Z', read: false, title: null, points: null, quests: null, market_slug: null, ...more });
  const want = [
    [note('welcome'), 'Welcome to LETSNAVI. Ask NAVI what to do today.', 'tab navi'],
    [note('xp_earned', { title: 'Blue Door Cafe', points: 50 }), 'You earned 50 XP from Blue Door Cafe', 'xp'],
    [note('new_quests', { title: 'Houston', quests: 2, market_slug: 'houston-tx' }), '2 new quests in Houston', 'quests houston-tx'],
    [note('new_quests', { title: 'Austin', quests: 1, market_slug: 'austin-tx' }), '1 new quest in Austin', 'quests austin-tx'],
    [note('purchase', { title: 'LetsNavi Premium' }), 'You now have LetsNavi Premium', 'tab wallet'],
    [note('reward_redeemed', { title: 'Free coffee' }), 'Your XP changed', 'xp'],
    [note('guest_pass', { actor: max }), 'max sent you a day of Premium', 'person ' + THEM],
    [note('follow_request', { actor: max }), 'max asked to follow you', 'person ' + THEM],
    [note('friend_request', { actor: max }), 'max wants to be friends', 'person ' + THEM],
    [note('like', { actor: max, moment_id: 'm1' }), 'max liked your moment', undefined], // moments_more.js opens the post
    [note('like', { actor: max }), 'max liked your moment', 'person ' + THEM],
    [note('something_new'), 'You have an update', undefined],
    [note('message', { actor: max }), 'max sent you a message', undefined],
  ];
  p.answer('/api/notifications?', [200, { notifications: want.map(w => w[0]) }]);
  for (const [i, [n, says, opens]] of want.entries()) {
    p.ctx.NAVI_SOCIAL.activity(); await flush();
    const L = p.top('nvs-layer'), body = L.querySelector('.nvs-scroll'), rows = body.innerHTML.split('<div class="nvs-row').slice(1);
    assert.equal(rows.length, want.length); assert.ok(rows[i].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').includes(says), `${says}: ${rows[i]}`);
    did.length = 0; await body.fire('click', hit({ '[data-n]': { dataset: { n: String(i) } } }));
    assert.equal(did[0], opens, says); assert.equal(L.isConnected, !/^tab/.test(opens || ''), 'another tab closes Activity');
  }
  assert.ok(p.sent('/api/notifications?').every(c => c.url.includes('all_kinds=true')));
  assert.equal(p.sent('/api/conversations').length, 1); // the message opened Messages
  assert.equal(JSON.parse(p.sent('/api/notifications/read')[0].body).up_to, 'welcome');
  p.ctx.NAVI_WALLET.rewardsOn = true; p.ctx.NAVI_SOCIAL.activity(); await flush();
  assert.match(p.top('nvs-layer').querySelector('.nvs-scroll').innerHTML, /You redeemed Free coffee/);
});
test('Activity and Messages show the way back in when the session has ended', async () => {
  for (const [name, has, says] of [['activity', '/api/notifications?', 'Your activity lives here'], ['messages', '/api/conversations', 'Your messages live here']]) {
    const p = page(); p.load('social.js');
    p.answer(has, () => { p.stored.delete('atlas.signedin'); return [401, {}]; }); // what auth_state.js does on a 401
    p.ctx.NAVI_SOCIAL[name](); await flush();
    assert.ok(p.top('nvs-layer').querySelector('.nvs-scroll').innerHTML.includes(says), name);
    assert.equal(p.body.kids.filter(k => k.className === 'nvs-layer').length, 1);
  }
});
test('a message or a comment sent after a failed load brings back everything, not only itself', async () => {
  const p = page(); p.load('social.js'); p.answer('/api/people/me', [200, { id: ME }]);
  const say = (id, text, who = THEM) => ({ id, text, author: { id: who, username: 'bo' }, created_at: '2026-12-24T10:0' + id + ':00Z' });
  p.answer('/c1/messages', [500], 'GET');
  p.ctx.NAVI_SOCIAL.thread({ id: 'c1', person: { id: THEM, username: 'bo' } }); await flush();
  const L = p.top('nvs-layer'), form = L.querySelector('form'), input = form.querySelector('input');
  p.answer('/c1/messages', [201, say(3, 'on my way', ME)], 'POST'); p.answer('/c1/messages', [200, { messages: [say(3, 'on my way', ME), say(2, 'where?'), say(1, 'hi')] }], 'GET');
  input.value = 'on my way'; await form.fire('submit');
  assert.match(L.querySelector('.nvs-msgs').innerHTML, /hi[\s\S]*where\?[\s\S]*on my way/);
  p.answer('/m1/comments', [500], 'GET'); p.ctx.NAVI_SOCIAL.comments({ id: 'm1' }); await flush();
  const s = p.top('nvs-sheet'), f = s.querySelector('form'), box = f.querySelector('input');
  p.answer('/m1/comments', [201, say(2, 'me too', ME)], 'POST'); p.answer('/m1/comments', [200, { comments: [say(1, 'first'), say(2, 'me too', ME)] }], 'GET');
  box.value = 'me too'; await f.fire('submit');
  assert.match(s.querySelector('.nvs-list').innerHTML, /first[\s\S]*me too/);
});
test('followers and following that did not load say so, never none', async () => {
  const p = page(); p.load('social.js'); p.load('follows.js');
  const tabs = ['followers', 'following'].map(k => Object.assign(new p.El('button'), { dataset: { ctab: k } }));
  p.El.prototype.querySelectorAll = sel => (sel === '[data-ctab]' ? tabs : []);
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/followers', [500]); p.answer('/following', [200, { people: [{ id: '3', username: 'cy' }] }]);
  p.ctx.NAVI_PEOPLE.connections({ id: THEM, username: 'bo' }); await flush();
  const body = p.top('nvs-layer').querySelector('.nvs-scroll');
  assert.match(body.innerHTML, /Did not load\./); assert.doesNotMatch(body.innerHTML, /No followers yet/);
  assert.deepEqual(tabs.map(t => t.textContent), ['Followers', '1 following']);
  await tabs[1].click(); assert.match(body.innerHTML, /@cy/);
  await tabs[0].click(); p.answer('/followers', [200, { people: [] }]); await body.querySelector('[data-again]').click();
  assert.match(body.innerHTML, /No followers yet/); assert.equal(tabs[0].textContent, '0 followers');
});
test('Find people: friends or a search that did not load say so, never no one', async () => {
  const p = page(); p.load('social.js'); p.load('follows.js');
  p.answer('/api/follows/requests', [200, { incoming: [] }]); p.answer('/api/friends', [0]);
  p.ctx.NAVI_PEOPLE.find(); await flush();
  const L = p.top('nvs-layer'), body = L.querySelector('.nvs-scroll'), q = L.querySelector('.nvf-search input');
  assert.match(body.innerHTML, /Did not load\./);
  p.answer('/api/friends', [200, { friends: [{ id: '3', username: 'cy' }] }]); await body.querySelector('[data-again]').click();
  assert.match(body.innerHTML, /@cy/); assert.doesNotMatch(body.innerHTML, /Did not load/);
  p.answer('/api/people?query=', [500]); q.value = 'zed'; await q.fire('input'); await p.wait(400);
  assert.match(body.innerHTML, /Did not load\./); assert.doesNotMatch(body.innerHTML, /No one called/);
  p.answer('/api/people?query=', [200, { people: [] }]); await body.querySelector('[data-again]').click();
  assert.match(body.innerHTML, /No one called “zed”/);
});
test('a person’s page and their posts that did not load can be asked again', async () => {
  const p = page(); p.load('social.js'); p.load('follows.js');
  p.answer('/api/people/' + THEM, [500]); p.ctx.NAVI_PEOPLE.open(THEM); await flush();
  const at = () => p.top('nvs-layer').querySelector('.nvs-scroll');
  assert.match(at().innerHTML, /Did not load\./); assert.doesNotMatch(at().innerHTML, /not available/);
  p.answer('/api/people/' + THEM, [404]); await at().querySelector('[data-again]').click();
  assert.match(at().innerHTML, /not on LETSNAVI/); assert.equal(p.body.kids.filter(k => k.className === 'nvs-layer').length, 1);
});
test('Community tells posts that did not load from no posts at all', async () => {
  const p = page(); p.load('social.js'); const N = p.ctx.NAVI_SOCIAL, box = new p.El(); p.body.appendChild(box);
  const got = async give => { p.answer('/api/community', give); const r = []; for (const k of ['foryou', 'following', 'nearby']) r.push(await N.feedInto(box, k, 'houston-tx', [-95, 29])); return r; };
  assert.deepEqual(await got([500]), [null, null, null]); assert.deepEqual(await got([0]), [null, null, null]);
  assert.deepEqual(await got([200, { moments: [] }]), [0, 0, 0]);
  p.stored.delete('atlas.signedin'); assert.equal(await N.feedInto(box, 'following'), 0); // signed out is not a failure
  // the page: the empty card waits for the answer, and a failure has a button that loads the page again
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), a = html.indexOf('function cmFeed('), code = html.slice(a, html.indexOf('PAGES.wallet=', a));
  const run = async n => {
    const card = new p.El(), body = new p.El(); p.body.appendChild(body); body.appendChild(card); card.innerHTML = 'No posts for you yet'; let open = 0, seen;
    body.querySelector = () => card; body.querySelectorAll = () => [card];
    const env = { document: p.doc, PAGES: { community: () => { open++; } }, NAVI_SOCIAL: { feedInto: async () => { seen = card.innerHTML; return n; } }, b: body }; env.window = env;
    vm.runInNewContext(code + ';cmFeed(b,"foryou","houston-tx")', env); await flush();
    return { card, seen, opened: () => open };
  };
  const bad = await run(null); assert.match(bad.seen, /Loading/); assert.match(bad.card.innerHTML, /Did not load[\s\S]*Try again/); assert.doesNotMatch(bad.card.innerHTML, /No posts/);
  await bad.card.querySelector('button').click(); assert.equal(bad.opened(), 1);
  assert.equal((await run(0)).card.innerHTML, 'No posts for you yet'); assert.equal((await run(3)).card.isConnected, false);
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
test('friends to tag that did not load say so, and are asked again', async () => {
  const c = await composer(); c.p.answer('/api/friends', [500]);
  await c.q('[data-tag-friends2]').click();
  const s = c.p.top('nvs-sheet'), list = s.querySelector('.ig-tag-list'), find = s.querySelector('input');
  assert.match(list.innerHTML, /Did not load\./); find.value = 'c'; await find.fire('input'); assert.doesNotMatch(list.innerHTML, /No friends yet/);
  c.p.answer('/api/friends', [200, { friends: [{ id: '3', username: 'cy' }] }]); await list.querySelector('[data-again]').click();
  assert.match(list.innerHTML, /@cy/);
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
    ['pfsAv', 'pfsGrid', 'pfsPosts', 'pfsFollowers', 'pfsFollowing', 'pfsName', 'pfsUser', 'pfsBio', 'pfsAct'].forEach(id => p.ids.set(id, new p.El()));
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

/* A long chat: 120 messages, each 40 high, 50 to a page, newest first as the server sends them. `watch`: the browser can tell of a new height. */
async function longChat(watch) {
  const p = page(), tall = {}, told = []; p.ctx.requestAnimationFrame = f => { f(); return 0; }; p.load('social.js');
  if (watch) p.ctx.ResizeObserver = class { constructor(f) { told.push(f); } observe() {} };
  const some = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => ({ id: 'm' + (from - i), author: { id: (from - i) % 2 ? ME : THEM }, text: 'words', created_at: new Date(1e12 + (from - i) * 6e4).toISOString() }));
  p.answer('/api/people/me', [200, { id: ME }]); p.answer('/messages?limit=50', [200, { messages: some(120, 71), next_cursor: 'c2' }], 'GET');
  p.answer('cursor=c2', [200, { messages: some(70, 21), next_cursor: 'c3' }]); p.answer('cursor=c3', [200, { messages: some(20, 1), next_cursor: null }]);
  p.ctx.NAVI_SOCIAL.thread({ id: 'c1', person: { id: THEM, username: 'bo' } });
  const box = p.top('nvs-layer').querySelector('.nvs-msgs'), ids = () => [...box.innerHTML.matchAll(/data-mid="m(\d+)"/g)].map(x => +x[1]);
  const high = list => list.reduce((s, n) => s + 40 + (tall[n] || 0), 0), row = n => ({ n, isConnected: true, getBoundingClientRect: () => ({ top: 60 - box.scrollTop + high(ids().slice(0, ids().indexOf(n))) }) }), rows = new Map();
  Object.defineProperty(box, 'scrollHeight', { get: () => high(ids()) }); box.getBoundingClientRect = () => ({ top: 60 });
  Object.defineProperty(box, 'children', { get: () => ids().map(n => rows.get(n) || rows.set(n, row(n)).get(n)) }); await flush();
  const scroll = async y => { box.scrollTop = y; await box.fire('scroll'); };
  return { p, box, ids, scroll, tall, told, asked: () => p.sent('cursor=').length };
}
const upTo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
test('older messages come as you scroll up, and what you are reading stays where it is', async () => {
  const c = await longChat(); assert.deepEqual(c.ids(), upTo(71, 120)); assert.equal(c.box.scrollTop, 2000, 'it opens at the newest');
  await c.scroll(1200); assert.equal(c.asked(), 0, 'nothing is asked for near the end');
  c.box.scrollTop = 300; c.box.fire('scroll'); await c.box.fire('scroll'); // two scrolls, one question
  assert.deepEqual(c.ids(), upTo(21, 120)); assert.equal(c.asked(), 1); assert.equal(c.box.scrollTop, 300 + 50 * 40, 'the same message is under the finger');
  await c.scroll(100); assert.deepEqual(c.ids(), upTo(1, 120)); assert.equal(c.box.scrollTop, 100 + 20 * 40);
  await c.scroll(0); assert.equal(c.asked(), 2, 'the first message is the end of it');
});
test('older messages that do not load say so, and scrolling up again tries again', async () => {
  const c = await longChat(); c.p.answer('cursor=c2', [0]);
  await c.scroll(200); await c.scroll(150); assert.equal(c.asked(), 1); assert.deepEqual(c.p.toasts, ['Older messages did not load. Scroll up to try again.']);
  assert.deepEqual(c.ids(), upTo(71, 120)); assert.equal(c.box.scrollTop, 150);
  c.p.answer('cursor=c2', [200, { messages: [{ id: 'm70', author: { id: ME }, text: 'words', created_at: '2001-09-09T02:56:40Z' }], next_cursor: null }]);
  await c.p.wait(3000); await c.scroll(100); assert.deepEqual(c.ids(), upTo(70, 120)); assert.equal(c.p.toasts.length, 1);
});
test('a photo that arrives late never moves what you are reading, and at the end the end stays in view', async () => {
  for (const watch of [true, false]) {
    const c = await longChat(watch), photos = [1, 2, 3].map(() => new c.p.El('img')); c.box.querySelectorAll = () => photos;
    const arrives = async n => { c.tall[n] = 240; if (watch) c.told.forEach(f => f()); else await photos.pop().fire('load'); };
    await c.scroll(300); const y = c.box.scrollTop; // the page before is here, its photos are not
    await arrives(110); assert.equal(c.box.scrollTop, y, 'below'); await arrives(30); assert.equal(c.box.scrollTop, y + 240, 'above');
    await c.scroll(c.box.scrollHeight - 400); await arrives(118); assert.equal(c.box.scrollTop, c.box.scrollHeight, 'at the end');
  }
});
