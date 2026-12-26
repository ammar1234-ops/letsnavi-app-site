// The page's own question box, and saved places that must never be deleted because a list was full (26 December 2026).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('no page file asks with the browser: the iPhone app answers those with a silent no', () => {
  const files = fs.readdirSync(root).filter(f => f.endsWith('.js'));
  assert.ok(files.includes('ask.js'));
  for (const f of [...files, 'index.html']) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    const found = code.match(/(?:window\.|[^\w.$])(?:confirm|prompt|alert)\([^)]/g);
    assert.equal(found, null, `${f}: ${found}`);
  }
  assert.ok(read('index.html').indexOf('ask.js') < read('index.html').indexOf('src="settings.js'), 'ask.js loads first');
});

test('a full Premium note says who has to cancel at Apple', () => {
  assert.match(read('settings.js'), /Apple keeps charging until you cancel it/);
  assert.doesNotMatch(read('settings.js'), /Premium is cancelled/);
});

// the two real files, with a store and an account in memory
function phone(saved, state, account) {
  const kept = { 'atlas.signedin': '1', 'atlas.saved': JSON.stringify(saved) }, calls = [];
  if (state) kept['atlas.saved.account'] = JSON.stringify(state);
  class Storage { getItem(k) { return k in kept ? kept[k] : null; } setItem(k, v) { kept[k] = String(v); } removeItem(k) { delete kept[k]; } }
  const localStorage = new Storage(), nothing = () => {};
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: nothing, createElement: () => ({ style: {}, dataset: {} }), head: { appendChild: nothing }, body: { appendChild: nothing }, documentElement: {} };
  const fetch = async (p, o) => {
    const method = (o && o.method) || 'GET'; calls.push(`${method} ${p}`);
    if (p === '/api/auth/me') return { status: 200, json: async () => ({ id: 'me' }) };
    if (p === '/api/saves' && method === 'GET') return { status: 200, json: async () => ({ items: account.map(n => ({ navi_id: id(n), kind: 'place', record: { title: `Place ${n}` } })) }) };
    return { status: 204, json: async () => null };
  };
  const ctx = { Storage, localStorage, document, fetch, setTimeout: nothing, setInterval: nothing, clearTimeout: nothing, requestAnimationFrame: nothing, URLSearchParams, URL, MutationObserver: class { observe() {} }, location: { hash: '', search: '', pathname: '/' }, history: { replaceState: nothing }, addEventListener: nothing, console };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read('saved_core.js'), ctx); vm.runInContext(read('account_more.js'), ctx);
  return { kept, calls, sync: () => ctx.NAVI_ACCOUNT_MORE.syncSaves(), list: () => JSON.parse(kept['atlas.saved']) };
}
const places = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ name: `Place ${from + i}`, db: id(from + i) }));
const ids = (from, to) => places(from, to).map(e => e.db);

test('150 saved places stay on the account and all come to the phone, start after start', async () => {
  const x = phone([], null, Array.from({ length: 150 }, (_, i) => i + 1));
  await x.sync(); assert.equal(x.list().length, 150);
  await x.sync(); await x.sync();
  assert.equal(x.list().length, 150);
  assert.deepEqual(x.calls.filter(c => c.startsWith('DELETE')), []);
});

test('a phone whose list the old version had cut at 100 gets the rest back, and deletes nothing', async () => {
  const x = phone(places(1, 100), { uid: 'me', places: ids(1, 150), events: {} }, Array.from({ length: 150 }, (_, i) => i + 1));
  await x.sync();
  assert.equal(x.list().length, 150);
  assert.deepEqual(x.calls.filter(c => c.startsWith('DELETE')), []);
});

test('a place removed on this phone while signed out still leaves the account', async () => {
  const x = phone(places(2, 5), { uid: 'me', places: ids(1, 5), events: {} }, [1, 2, 3, 4, 5]);
  await x.sync();
  assert.deepEqual(x.calls.filter(c => c.startsWith('DELETE')), [`DELETE /api/saves/${id(1)}`]);
  assert.equal(x.list().length, 4);
});
