// The account pages when the server fails: the real files run in a small vm with stub elements and offline replies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const wait = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)); };

class El {
  constructor() { this._h = ''; this._k = {}; this.on = {}; this.dataset = {}; this.style = {}; this.children = []; this.textContent = ''; this.value = ''; this.disabled = false; this.isConnected = true;
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  get innerHTML() { return this._h; }
  set innerHTML(v) { this._h = String(v); this._k = {}; }
  // a [data-x] element is found only when this one's own markup has it; anything else is made on demand
  querySelector(s) {
    const a = /^\[(data-[a-z]+)\]$/.exec(s);
    if (a && this._h && !new RegExp(a[1] + '(?![a-z-])').test(this._h)) return null;
    return this._k[s] || (this._k[s] = new El());
  }
  querySelectorAll() { return []; }
  addEventListener(t, f) { this.on[t] = f; }
  setAttribute() {} removeAttribute() {} insertAdjacentElement() {} insertAdjacentHTML() {} prepend() {} append() {} after() {} replaceWith() {}
  appendChild(c) { this.children.push(c); return c; }
  remove() { this.isConnected = false; }
  closest() { return null; }
  click() { return this.on.click && this.on.click({ target: this, currentTarget: this, preventDefault() {} }); }
}
// replies: path -> {status, j} or a function giving one; nothing there means no connection
function load(file, { replies = {}, signed = true, search = '', win = {}, cut } = {}) {
  const toasts = [], timers = [], winOn = {}, ids = {}, store = { 'atlas.signedin': signed ? '1' : null };
  const document = { head: new El(), body: new El(), hidden: false, createElement: () => new El(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
    getElementById: id => ids[id] || (ids[id] = new El()) };
  const window = Object.assign(win, { addEventListener(t, f) { winOn[t] = f; }, dispatchEvent() {} });
  const ctx = { document, location: { search, pathname: '/', hash: '', origin: 'https://x.test' }, history: { replaceState() {} }, URLSearchParams, URL,
    localStorage: { getItem: k => store[k] == null ? null : store[k], setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } },
    MutationObserver: class { constructor(f) { this.f = f; } observe(el) { (el.seen = el.seen || []).push(this.f); } }, CustomEvent: class {}, Storage: class { setItem() {} removeItem() {} }, toast: t => toasts.push(t), confirm: () => true, requestAnimationFrame() {},
    setTimeout(f, ms) { timers.push({ f, ms }); return timers.length; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
    fetch: async (p, o) => { const k = replies[`${(o && o.method) || 'GET'} ${p}`] || replies[p], r = typeof k === 'function' ? k() : k; if (!r) throw new Error('offline'); return { status: r.status, json: async () => r.j }; } };
  // window.X and a bare X are the same thing, as in a browser
  ctx.window = new Proxy(window, { set(t, k, v) { t[k] = v; ctx[k] = v; return true; } });
  for (const k of Object.keys(window)) if (/^(NAVI_|LetsNavi)/.test(k)) ctx[k] = window[k];
  let src = read(file); if (cut) src = src.split(cut)[0];
  vm.runInNewContext(src, ctx, { filename: file });
  return { window, document, toasts, timers, winOn, store, css: document.head.children.map(c => c.textContent).join('\n'), layers: document.body.children };
}
const CUT = '// Present the membership offer';

test('premium: no answer about the account shows Try again, not the plans, in the app and on the web', async () => {
  for (const native of [true, false]) {
    const replies = { '/api/billing/premium/plans': { status: 200, j: { trial_days: 14, plans: [] } }, '/api/auth/me': { status: 500, j: null } };
    const x = load('premium.js', { cut: CUT, replies, win: native ? { LetsNaviApp: { can: ['premium'] } } : {} });
    await x.window.NAVI_PREMIUM.open();
    const body = x.layers.at(-1).querySelector('.nvs-scroll');
    assert.match(body.innerHTML, /Your membership did not load/); assert.doesNotMatch(body.innerHTML, /4\.99|free trial/);
    replies['/api/auth/me'] = { status: 200, j: { premium: true } };
    body.querySelector('[data-again]').click(); await wait();
    assert.match(x.layers.at(-1).querySelector('.nvs-scroll').innerHTML, /Premium is on/);
  }
});

test('premium: coming back from a bank check always says what happened', async () => {
  const back = async (status, premium) => {
    const x = load('premium.js', { cut: CUT, search: `?premium=done&redirect_status=${status}`, replies: { '/api/auth/me': { status: 200, j: { premium } }, '/api/billing/premium/plans': { status: 200, j: {} } } });
    x.winOn.load(); x.timers.find(t => t.ms === 1500).f();
    for (let i = 0; i < 12; i++) { await wait(); x.timers.filter(t => t.ms === 2000 && !t.ran).forEach(t => { t.ran = true; t.f(); }); }
    return x;
  };
  assert.deepEqual((await back('succeeded', true)).toasts, ['Premium is on.']);
  assert.match((await back('succeeded', false)).toasts[0], /not on yet\. It turns on when Stripe confirms it/);
  const bad = await back('failed', false);
  assert.match(bad.toasts[0], /card was not accepted/); assert.equal(bad.layers.length, 1);
});

test('Community: the button says Sign in to a guest and View Premium to a member', () => {
  const src = read('premium.js'), at = src.indexOf('const paint = state =>'), code = src.slice(at, src.indexOf('// Paint cached membership', at));
  const paint = (state, signedIn) => {
    const c = { window: { NAVI_AUTH: { signedIn: () => signedIn } }, feed: new El(), community: { dispatchEvent() {} }, lock: new El(), action: new El(), message: new El(), wallet: new El(), Event: class {}, member: null, state };
    vm.runInNewContext(`${code};paint(state)`, c); return c;
  };
  const guest = paint('unknown', false);
  assert.equal(guest.action.hidden, false); assert.equal(guest.action.textContent, 'Sign in'); assert.equal(guest.message.textContent, 'Sign in to see Community.');
  assert.doesNotMatch(paint('unknown', true).message.textContent, /Sign in/);
  const free = paint(false, true); assert.equal(free.action.hidden, false); assert.equal(free.action.textContent, 'View Premium');
  assert.equal(paint(true, true).lock.hidden, true);
});

const ME = { status: 200, j: { id: 'u1', email: 'a@b.co', premium: false } };
const PERSON = { status: 200, j: { username: 'sam', private: true, bio: 'hi' } };
// Settings adds its two sections with insertAdjacentElement: keep them
function openSettings(replies) {
  const made = [], was = El.prototype.insertAdjacentElement; El.prototype.insertAdjacentElement = (w, el) => { made.push(el); };
  try { const x = load('settings.js', { replies }); [x.top, x.foot] = made; return x; } finally { El.prototype.insertAdjacentElement = was; }
}
const tap = async (box, act) => { const b = { dataset: { act }, disabled: false }; await box.on.click({ target: { closest: s => s === '[data-act]' ? b : null } }); return b; };

test('settings: an account that did not load says so and can be asked again', async () => {
  const replies = { '/api/auth/me': { status: 503, j: null } }, x = openSettings(replies);
  assert.equal(x.top.innerHTML, ''); // still loading: nothing flashes
  await x.window.NAVI_SETTINGS.reload(); assert.match(x.top.innerHTML, /Your account did not load/);
  x.window.NAVI_SETTINGS.username(); await wait(); assert.match(x.toasts.at(-1), /account did not load/);
  Object.assign(replies, { '/api/auth/me': ME, '/api/people/me': PERSON });
  await tap(x.top, 'reload'); await wait(); assert.match(x.top.innerHTML, /@sam/); assert.doesNotMatch(x.top.innerHTML, /did not load/);
  replies['/api/auth/me'] = { status: 500, j: null };
  await x.window.NAVI_SETTINGS.reload(); assert.match(x.top.innerHTML, /@sam/); // a failed refresh keeps the account
});

test('settings: a form whose values did not load does not open', async () => {
  const replies = { '/api/auth/me': ME }, x = openSettings(replies); await x.window.NAVI_SETTINGS.reload();
  for (const act of ['profile', 'prefs', 'board']) { await tap(x.top, act); assert.match(x.toasts.at(-1), /did not load/); await wait(); }
  assert.equal(x.layers.length, 0);
  Object.assign(replies, { '/api/people/me': PERSON, '/api/auth/preferences': { status: 200, j: { interests: [], accessibility: [] } }, '/api/leaderboard/me': { status: 200, j: { hidden: true } } });
  await x.window.NAVI_SETTINGS.reload();
  for (const act of ['profile', 'prefs', 'board']) await tap(x.top, act);
  assert.equal(x.layers.length, 3); assert.match(x.layers[0].querySelector('.nvs-scroll').innerHTML, /value="sam"/);
  replies['/api/people/me'] = { status: 404, j: null }; await x.window.NAVI_SETTINGS.reload(); // no profile yet: the form opens
  await tap(x.top, 'profile'); assert.equal(x.layers.length, 4);
});

test('settings: blocked people that did not load say so, never that no one is blocked', async () => {
  const replies = { '/api/auth/me': ME, '/api/blocks': { status: 500, j: null } }, x = openSettings(replies); await x.window.NAVI_SETTINGS.reload();
  await tap(x.top, 'blocked'); await wait();
  const body = x.layers.at(-1).querySelector('.nvs-scroll');
  assert.match(body.innerHTML, /Did not load\./); assert.doesNotMatch(body.innerHTML, /haven’t blocked/);
  replies['/api/blocks'] = { status: 200, j: { people: [{ id: 'p2', username: 'max' }] } }; body.querySelector('[data-again]').click(); await wait();
  assert.match(body.innerHTML, /@max/);
  replies['DELETE /api/blocks/p2'] = { status: 204, j: null };
  await body.on.click({ target: { closest: () => ({ dataset: { i: '0' }, disabled: false }) } }); await wait();
  assert.match(body.innerHTML, /haven’t blocked anyone/);
});

test('plans kept on the account that did not load say so, never that there are none', async () => {
  const replies = { '/api/itineraries': { status: 500, j: null } }, asked = [], gone = [];
  const x = load('account_more.js', { replies, win: { NAVI_SOCIAL: { notLoaded: (box, again) => { box.innerHTML = 'Did not load.'; asked.push(again); } } } });
  const host = x.document.getElementById('pfPlans'); host.innerHTML = '<div class="empty">No plans yet</div>';
  host.querySelectorAll = s => (/empty/.test(s) ? [{ remove: () => gone.push(s) }] : []);
  host.seen[0](); await wait();
  assert.deepEqual(gone, [':scope>.empty']); assert.match(host.children[0].innerHTML, /Did not load/); // Plan my day stays
  replies['/api/itineraries'] = { status: 200, j: { items: [{ id: 'i1', title: 'Saturday out', stop_count: 3 }] } };
  asked[0](); await wait(); assert.match(host.children[1].innerHTML, /Saturday out/);
});

test('settings: Signed out is said only when the server signed the person out', async () => {
  for (const [status, out] of [[500, false], [0, false], [204, true], [401, true]]) {
    const x = openSettings({ '/api/auth/me': ME, 'POST /api/auth/logout': status ? { status, j: null } : undefined });
    const b = await tap(x.foot, 'signout');
    assert.equal(x.toasts.includes('Signed out.'), out, String(status)); assert.equal(!x.store['atlas.signedin'], out);
    if (!out) { assert.equal(b.disabled, false); assert.match(x.toasts[0], /still signed in/); }
  }
});

test('wallet: the ticket code survives a failed refresh, and a refusal has Try again', async () => {
  const TICKET = { id: 't1', status: 'valid', event_title: 'Show' };
  const show = async first => { let reply = first; const x = load('wallet.js', { signed: false, replies: { '/api/tickets/t1/code': () => reply } });
    x.window.NAVI_WALLET.ticket(TICKET); await wait(); return { x, page: x.layers.at(-1).querySelector('.nvw'), next: r => { reply = r; } }; };
  for (const [status, ms] of [[503, 3000], [429, 15000], [0, 3000]]) {
    const { x, page, next } = await show(status ? { status, j: null } : undefined);
    assert.match(page.querySelector('[data-left]').textContent, /Trying again/); assert.equal(page.querySelector('.nvw-qrwrap').outerHTML, undefined);
    const again = x.timers.filter(t => t.ms === ms).at(-1); assert.ok(again, `${status} asks again after ${ms}`);
    next({ status: 200, j: { code: 'NEW456', seconds_left: 30 } }); again.f(); await wait();
    assert.equal(page.querySelector('[data-code]').textContent, 'NEW456');
  }
  const { page } = await show({ status: 409, j: { detail: 'This ticket was used.' } }), html = page.querySelector('.nvw-qrwrap').outerHTML;
  assert.match(html, /This ticket was used/); assert.match(html, /data-again/);
});

test('wallet: No tickets yet is not shown when tickets did not load', () => {
  const src = read('wallet.js'), at = src.indexOf('if (T) { const s = slot(T)'), block = src.slice(at, src.indexOf('// Rewards: codes ready', at));
  for (const [tk, bad] of [[{ status: 500, j: null }, true], [{ status: 0, j: null }, true], [{ status: 200, j: { items: [] } }, false], [{ status: 401, j: null }, false], [null, false]]) {
    const slot = new El(); let shown = null;
    vm.runInNewContext(block, { T: {}, tk, slot: () => slot, okS: s => s >= 200 && s < 300, upcoming: () => true, showEmpty: (a, on) => { shown = on; }, esc: String, when: String });
    assert.equal(/did not load/.test(slot.innerHTML), bad); assert.equal(shown, !bad);
  }
});

test('wallet: the XP page leads to badges and quests, and gives no one a title they did not earn', async () => {
  let opened = 0;
  const x = load('wallet.js', { win: { NAVI_BADGES: { open: () => { opened++; }, earned() {} } }, replies: { '/api/points': { status: 200, j: { balance: 5, places_explored: 1, badges: [], recent: [] } } } });
  await x.window.NAVI_WALLET.xp(); assert.equal(x.layers.length, 1);
  const html = x.layers[0].querySelector('.nvw').innerHTML;
  assert.ok(html.includes('data-o="badges"') && !html.includes('nvt-pill'));
  x.window.NAVI_WALLET.quests(); assert.equal(opened, 1);
});

test('host: sales that did not load say so', async () => {
  const src = read('host.js'), at = src.indexOf('let busy = false;\n    async function refresh()'); assert.ok(at > 0);
  const code = src.slice(at, src.indexOf('draw(); refresh();', at));
  const run = async (status, sum) => {
    const w = { textContent: 'Loading sales…' }, err = { textContent: '' };
    await vm.runInNewContext(`${code};refresh()`, { sum, scans: [], ev: { id: 'e' }, draw() {}, okS: s => s >= 200 && s < 300,
      L: { live: () => true, body: { querySelector: s => s === '[data-sumwait]' ? (sum ? null : w) : s === '[data-err]' ? err : null } },
      api: async p => p.endsWith('/summary') ? { status, j: status === 200 ? {} : null } : { status: 0, j: null } });
    return [w.textContent, err.textContent];
  };
  assert.match((await run(500, null))[0], /^Sales did not load/);
  assert.match((await run(0, {}))[1], /^These numbers may be old/);
  assert.equal((await run(200, {}))[1], '');
});

// WCAG contrast on white
const ratio = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return 1.05 / (.2126 * v[0] + .7152 * v[1] + .0722 * v[2] + .05); };
test('host and tickets: amber and green can be read on white', () => {
  const host = load('host.js').css, tickets = load('tickets.js').css;
  for (const [css, sel] of [[host, '.nvh-log .ok'], [host, '.nvh-log .warn'], [host, '.nvh-test'], [tickets, '.nvt-test']]) {
    const at = css.indexOf(`html[data-theme=light] ${sel}{`); assert.ok(at >= 0, sel);
    assert.ok(ratio(/color:(#[0-9a-f]{6})/.exec(css.slice(at))[1]) >= 4.5, sel);
  }
});

test('tickets: the card box style stays on the payment page, whose box is inside .nvt', () => {
  const css = load('tickets.js').css, src = read('tickets.js');
  assert.match(css, /\.nvt \.nvt-card\{/); assert.doesNotMatch(css, /(^|[},])\s*\.nvt-card\{/m);
  assert.match(src, /body: el\.querySelector\('\.nvt'\)/);
  assert.match(src.slice(src.indexOf('async function pay('), src.indexOf('async function wait(')), /L\.body\.innerHTML = [\s\S]*class="nvt-card" data-card/);
});

test('referral sheet: words use the text colour, not the page background', () => {
  const css = load('referral_ask.js').css;
  assert.match(css, /\.nvr\{[^}]*;color:var\(--text,/); assert.doesNotMatch(css, /color:var\(--ink/);
});
