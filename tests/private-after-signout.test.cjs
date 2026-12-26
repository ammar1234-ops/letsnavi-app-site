// Signing out leaves nothing of the person on the phone, and cleared NAVI history stays cleared (phone review, 26 Dec 2026).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const OWN = ['atlas.saved', 'atlas.plans', 'atlas.asks', 'atlas.sessions', 'atlas.bookings', 'atlas.postDrafts.v1', 'atlas.storyLikes.v1', 'atlas.profCache.v1'];

// the real auth_state.js over a small localStorage
function page() {
  class Storage { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
  const localStorage = new Storage(), heard = [], told = [];
  const window = { localStorage, addEventListener() {}, dispatchEvent: e => heard.push(e.detail), LetsNaviNative: { postMessage: m => told.push(m) },
    fetch: async () => ({ status: 401 }) };
  const ctx = { window, Storage, localStorage, document: { readyState: 'loading', addEventListener() {} }, location: { href: 'https://app.letsnavi.com/', host: 'app.letsnavi.com', replace() {} },
    navigator: { userAgent: 'LetsNaviApp/1.0.2' }, CustomEvent: class { constructor(t, o) { this.detail = o.detail; } }, URL, setTimeout() {} };
  vm.runInNewContext(read('auth_state.js'), ctx);
  localStorage.setItem('atlas.signedin', '1'); localStorage.setItem('atlas.theme', 'dark');
  for (const k of OWN) localStorage.setItem(k, 'mine');
  heard.length = 0;
  return { window, localStorage, heard, told, left: () => OWN.filter(k => localStorage.getItem(k) === 'mine') };
}

test('a sign-out forgets the person, whoever takes the mark away', () => {
  for (const leave of [p => p.window.NAVI_AUTH.out('signout'), p => p.window.NAVI_AUTH.out('delete'), p => p.localStorage.removeItem('atlas.signedin')]) {
    const p = page(); leave(p);
    assert.deepEqual(p.left(), []); assert.equal(p.localStorage.getItem('atlas.theme'), 'dark');
    assert.equal(p.heard.length, 1); assert.equal(p.heard[0].forgot, true); assert.equal(p.told.length, 1);
  }
});

test('the app removing the mark first, then the page, forgets once and tells once', () => {
  const p = page(); p.localStorage.removeItem('atlas.signedin'); p.window.NAVI_AUTH.out('signout');
  assert.deepEqual(p.left(), []); assert.equal(p.heard.length, 1);
});

test('a session that ended by itself, or a new password, keeps the person’s things', async () => {
  for (const why of ['expired', 'reset']) { const p = page(); p.window.NAVI_AUTH.out(why); assert.deepEqual(p.left(), OWN); assert.equal(p.heard[0].forgot, false); }
  const p = page(); await p.window.fetch('/api/saves'); await new Promise(r => setImmediate(r));
  assert.deepEqual(p.left(), OWN); assert.equal(p.window.NAVI_AUTH.signedIn(), false);
  assert.match(read('tickets.js'), /status === 401\) \{ try \{ if \(window\.NAVI_AUTH\) NAVI_AUTH\.out\('expired'\)/);
  assert.match(read('account_more.js'), /NAVI_AUTH\.out\('reset'\)/);
});

test('cleared history is gone from the open page too, and is not written back', () => {
  const src = read('index.html'), take = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  const on = {}, store = { 'atlas.sessions': JSON.stringify([{ id: '1', title: 'My private question', html: 'x' }]) };
  const log = { children: [1], innerHTML: 'My private question', querySelector: () => null };
  const ctx = { store, log, on, window: { addEventListener: (t, f) => { on[t] = f; } }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    $: () => log, clearTimeout() {}, setTimeout: () => 1, current: '', MutationObserver: class { observe() {} } };
  vm.runInNewContext("let askHist=['My private question'];function newConversation(){sessionId=null;log.innerHTML='';log.children=[];}\n"
    + take("let sessions=[];try", 'function openSession(id){') + '\nthis.state=()=>({sessions,askHist});this.snapshot=snapshot;this.saveSessions=saveSessions;', ctx);
  assert.equal(ctx.state().sessions.length, 1);
  on['navi:auth']({ detail: { signedIn: false, forgot: false } }); assert.equal(ctx.state().sessions.length, 1);
  for (const say of [() => on['navi:history-cleared']({}), () => on['navi:auth']({ detail: { signedIn: false, forgot: true } })]) {
    delete store['atlas.sessions']; say(); ctx.snapshot();
    assert.equal(ctx.state().sessions.length, 0); assert.equal(ctx.state().askHist.length, 0); assert.equal(store['atlas.sessions'], undefined);
  }
  assert.match(read('settings.js'), /removeItem\('atlas\.sessions'\)[\s\S]{0,200}navi:history-cleared/);
});

test('a member without a username is not told the connection failed', () => {
  const src = read('profile_social.js'), at = src.indexOf('async function loadGrid()'), body = src.slice(at, at + 420);
  assert.match(body, /if \(!me\.username\) \{ items = \[\]; pendingTags = \[\]; grid\(\); return; \}/);
  assert.ok(body.indexOf('!me.username') < body.indexOf('await Promise.all'));
});
