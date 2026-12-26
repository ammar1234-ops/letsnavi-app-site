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

// the two real files, with a store and an account in memory. `net` says what the account answers to a write; the account keeps what it takes.
function phone(saved, state, account, { signed = true, net = () => 204 } = {}) {
  const kept = { 'atlas.saved': JSON.stringify(saved) }, calls = [], acc = new Map(account.map(x => typeof x === 'number' ? [id(x), { navi_id: id(x), kind: 'place', record: { title: `Place ${x}` } }] : [x.navi_id, x]));
  if (signed) kept['atlas.signedin'] = '1';
  if (state) kept['atlas.saved.account'] = JSON.stringify(state);
  class Storage { getItem(k) { return k in kept ? kept[k] : null; } setItem(k, v) { kept[k] = String(v); } removeItem(k) { delete kept[k]; } }
  const localStorage = new Storage(), nothing = () => {};
  const document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: nothing, createElement: () => ({ style: {}, dataset: {} }), head: { appendChild: nothing }, body: { appendChild: nothing }, documentElement: {} };
  const fetch = async (p, o) => {
    const method = (o && o.method) || 'GET'; calls.push(`${method} ${p}`);
    if (p === '/api/auth/me') return { status: 200, json: async () => ({ id: 'me' }) };
    if (p === '/api/saves' && method === 'GET') { const items = [...acc.values()]; return { status: 200, json: async () => ({ items }) }; }
    const status = net(method, p);
    if (status < 300 && method === 'POST') { const x = JSON.parse(o.body); acc.set(x.navi_id, { ...x, record: { title: 'Sent' } }); }
    if (status < 300 && method === 'DELETE') acc.delete(p.split('/').pop());
    return { status, json: async () => null };
  };
  const ctx = { Storage, localStorage, document, fetch, setTimeout: nothing, setInterval: nothing, clearTimeout: nothing, requestAnimationFrame: nothing, URLSearchParams, URL, MutationObserver: class { observe() {} }, location: { hash: '', search: '', pathname: '/' }, history: { replaceState: nothing }, addEventListener: nothing, console };
  ctx.window = ctx; vm.createContext(ctx);
  // a new start of the app: the same store and account, the page read anew
  vm.runInContext(read('saved_core.js'), ctx); vm.runInContext(read('account_more.js'), ctx);
  return { kept, calls, acc, ctx, sync: () => ctx.NAVI_ACCOUNT_MORE.syncSaves(), list: () => JSON.parse(kept['atlas.saved'] || '[]'), state: () => JSON.parse(kept['atlas.saved.account']),
    toggle: (e, on) => ctx.NAVI_SAVED.toggle(localStorage, e, on), has: (n, m, at) => ctx.NAVI_SAVED.has(localStorage, n, m, at), dels: () => calls.filter(c => c.startsWith('DELETE')) };
}
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const places = (from, to) => range(from, to).map(n => ({ name: `Place ${n}`, db: id(n) }));
const known = (from, to) => ({ uid: 'me', places: places(from, to).map(e => e.db), events: {} });
const settle = () => new Promise(r => setTimeout(r, 5));

test('150 saved places stay on the account and all come to the phone, start after start', async () => {
  const x = phone([], null, range(1, 150));
  for (let i = 0; i < 3; i++) { await x.sync(); assert.equal(x.list().length, 150); }
  assert.deepEqual(x.dels(), []);
});

test('whatever is missing from the phone comes back and is never deleted: a list cut at 100, a lost list, an unreadable one', async () => {
  for (const cut of [places(1, 100), []]) {
    const x = phone(cut, known(1, 150), range(1, 150));
    await x.sync(); await x.sync();
    assert.equal(x.list().length, 150); assert.equal(x.acc.size, 150); assert.deepEqual(x.dels(), []);
  }
  const y = phone([], known(1, 3), [1, 2, 3]); y.kept['atlas.saved'] = '[{"na';
  await y.sync(); assert.equal(y.list().length, 3); assert.deepEqual(y.dels(), []);
});

test('a phone that cannot store the list deletes nothing', async () => {
  const x = phone([], null, range(1, 20)); await x.sync();
  delete x.kept['atlas.saved']; Object.defineProperty(x.kept, 'atlas.saved', { get: () => undefined, set: () => { throw new Error('full'); }, configurable: true });
  await x.sync(); await x.sync(); assert.equal(x.acc.size, 20); assert.deepEqual(x.dels(), []);
});

test('two branches of a chain are two places: both are kept, and removing one leaves the other', async () => {
  const branch = (n, xy) => ({ navi_id: id(n), kind: 'place', record: { title: 'Taco Stand', longitude: xy[0], latitude: xy[1] } });
  const x = phone([], null, [branch(1, [-95.36, 29.76]), branch(2, [-95.41, 29.74])]);
  await x.sync(); await x.sync();
  assert.equal(x.list().length, 2); assert.deepEqual(x.dels(), []);
  assert.equal(x.toggle({ name: 'Taco Stand', m: 'houston-tx', db: id(2), xy: [-95.41, 29.74] }, false), false); await settle();
  assert.deepEqual(x.dels(), [`DELETE /api/saves/${id(2)}`]);
  assert.deepEqual(x.list().map(e => e.db), [id(1)]);
  assert.equal(x.has('Taco Stand', 'houston-tx', { db: id(2) }), false); assert.equal(x.has('Taco Stand', 'houston-tx', { xy: [-95.36, 29.7601] }), true);
});

test('a place that comes without its details stays on the account', async () => {
  const x = phone([], null, [1, { navi_id: id(2), kind: 'place', record: null }]);
  await x.sync(); await x.sync();
  assert.equal(x.acc.size, 2); assert.deepEqual(x.dels(), []);
});

test('a place the person removes leaves the account: at once, or at the next start when signed out or without a connection', async () => {
  const at = phone(places(1, 5), known(1, 5), range(1, 5)); await at.sync();
  at.toggle({ name: 'Place 1', db: id(1) }, false); await settle(); assert.equal(at.acc.has(id(1)), false); assert.deepEqual(at.state().gone, []);

  let up = false; const off = phone(places(1, 5), known(1, 5), range(1, 5), { net: () => up ? 204 : 500 }); await off.sync();
  off.toggle({ name: 'Place 2', db: id(2) }, false); await settle();
  await off.sync(); assert.equal(off.list().length, 4, 'it does not come back while the account still has it');
  up = true; await off.sync(); assert.equal(off.acc.has(id(2)), false); assert.equal(off.acc.size, 4);

  const out = phone(places(1, 5), known(1, 5), range(1, 5), { signed: false });
  out.toggle({ name: 'Place 3', db: id(3) }, false); out.kept['atlas.signedin'] = '1';
  await out.sync(); assert.equal(out.acc.has(id(3)), false); assert.equal(out.acc.size, 4); assert.equal(out.list().length, 4);
});

test('a save the account did not take is sent again, not lost, and one taken back is not deleted', async () => {
  let up = false; const x = phone([], null, [], { net: () => up ? 204 : 500 }); await x.sync();
  x.toggle({ name: 'Place 7', db: id(7) }, true); await settle();
  await x.sync(); assert.equal(x.list().length, 1); up = true; await x.sync(); assert.equal(x.acc.has(id(7)), true);
  x.toggle({ name: 'Place 7', db: id(7) }, false); x.toggle({ name: 'Place 7', db: id(7) }, true); await settle(); await x.sync();
  assert.equal(x.list().length, 1); assert.equal(x.acc.has(id(7)), true);
});

test('removed on another device: removed here too, and nothing is sent back', async () => {
  const x = phone(places(1, 5), known(1, 5), [1, 2, 3, 4]); await x.sync();
  assert.equal(x.list().length, 4); assert.deepEqual(x.calls.filter(c => /POST|DELETE/.test(c)), []);
});

test('another account signing in never gets this one\'s saves, sent or not', async () => {
  const x = phone(places(1, 3), { uid: 'someone else', places: [id(1), id(2)], sent: [id(3)], gone: [id(9)], events: {} }, [9]); await x.sync();
  assert.deepEqual(x.list().map(e => e.db), [id(9)]); assert.deepEqual(x.calls.filter(c => /POST|DELETE/.test(c)), []);
});

test('the same place saved without its id takes the id from the account, so it can be removed there too', async () => {
  const x = phone([{ name: 'Place 1' }], null, [1]); await x.sync();
  assert.equal(x.list().length, 1); x.toggle({ name: 'Place 1' }, false); await settle(); assert.equal(x.acc.size, 0);
});

test('a saved event stays until the person removes it', async () => {
  const x = phone([], null, [{ navi_id: id(50), kind: 'event', record: { title: 'Concert', starts_local: '2026-12-31T20:00' } }]); await x.sync();
  x.kept['atlas.saved'] = '[]'; await x.sync(); assert.equal(x.list().length, 1); assert.deepEqual(x.dels(), []);
  x.toggle({ name: 'Concert', at: '2026-12-31T20:00' }, false); await settle(); await x.sync(); assert.equal(x.acc.size, 0); assert.equal(x.list().length, 0);
});

// the map's own pins: `i` finds a place's id in its city's file (listing.js idOf); an event carries its own
const pins = (x, { places: pl = [], events = [], slow } = {}) => {
  x.ctx.NAVI_PLACES = { features: pl.map(([n, no, xy]) => ({ geometry: { coordinates: xy }, properties: { n, m: 'houston-tx', i: no } })) };
  x.ctx.NAVI_EVENTS = { features: events.map(([t, no, s]) => ({ geometry: { coordinates: [-95.36, 29.76] }, properties: { t, m: 'houston-tx', s, ev: no && id(no) } })) };
  x.ctx.NAVI_LISTING = { idOf: async p => { if (slow) await slow; return p.i == null ? null : id(p.i); } };
  return x;
};
const pin = (name, xy = [-95.36, 29.76], at) => ({ name, m: 'houston-tx', xy, ...(at ? { at } : {}) });

test('a map pin saved by its name goes to the account with its id, at once and from an older list, and never twice', async () => {
  const x = pins(phone([pin('Old Cafe')], null, []), { places: [['Old Cafe', 1, [-95.36, 29.76]], ['New Cafe', 2, [-95.36, 29.76]], ['No Id', null, [-95.36, 29.76]]] });
  await x.sync(); assert.deepEqual([...x.acc.keys()], [id(1)]);
  x.toggle(pin('New Cafe'), true); await settle(); assert.equal(x.acc.has(id(2)), true);
  x.toggle(pin('No Id'), true); await settle(); await x.sync(); await x.sync();
  assert.equal(x.list().length, 3); assert.equal(x.acc.size, 2); assert.equal(x.calls.filter(c => c.startsWith('POST')).length, 2);
  assert.equal(x.has('New Cafe', 'houston-tx', { xy: [-95.36, 29.76] }), true);
  x.toggle(pin('New Cafe'), false); await settle(); assert.equal(x.acc.has(id(2)), false); assert.deepEqual(x.dels(), [`DELETE /api/saves/${id(2)}`]);
});

test('two branches of a chain each get their own id', async () => {
  const x = pins(phone([pin('Taco Stand'), pin('Taco Stand', [-95.41, 29.74])], null, []), { places: [['Taco Stand', 1, [-95.36, 29.76]], ['Taco Stand', 2, [-95.41, 29.74]]] });
  await x.sync(); assert.deepEqual(x.list().map(e => e.db), [id(1), id(2)]); assert.equal(x.acc.size, 2);
});

test('a place removed while its id was being looked up stays removed', async () => {
  let go; const x = pins(phone([pin('Old Cafe')], null, []), { places: [['Old Cafe', 1, [-95.36, 29.76]]], slow: new Promise(r => { go = r; }) });
  const run = x.sync(); await settle(); x.toggle(pin('Old Cafe'), false); go(); await run; await settle(); await x.sync();
  assert.equal(x.list().length, 0); assert.equal(x.acc.size, 0);
});

test('a saved event goes to the account once, comes off it when removed, and can be saved again', async () => {
  const at = '2026-12-31T20:00:00-06:00', e = pin('Concert', undefined, at), x = pins(phone([], null, []), { events: [['Concert', 50, at]] });
  await x.sync(); x.toggle(e, true); await settle(); await x.sync(); await x.sync();
  assert.equal(x.acc.get(id(50)).kind, 'event'); assert.equal(x.calls.filter(c => c.startsWith('POST')).length, 1);
  x.toggle(e, false); await settle(); await x.sync(); assert.equal(x.acc.size, 0); assert.equal(x.list().length, 0);
  x.toggle(e, true); await settle(); await x.sync(); assert.equal(x.acc.has(id(50)), true); assert.equal(x.list().length, 1);
});

test('an event the account did not take is sent again, and one removed on another phone does not come back', async () => {
  let up = false; const at = '2026-12-31T20:00:00-06:00', x = pins(phone([pin('Concert', undefined, at)], null, [], { net: () => up ? 204 : 500 }), { events: [['Concert', 50, at]] });
  await x.sync(); assert.equal(x.acc.size, 0); assert.equal(x.list().length, 1);
  up = true; await x.sync(); assert.equal(x.acc.size, 1);
  x.acc.clear(); await x.sync(); await x.sync(); assert.equal(x.list().length, 0); assert.equal(x.acc.size, 0);
});

test('a lookup that fails never stops the other saves, and the page really has the lookup', async () => {
  assert.match(read('listing.js'), /window\.NAVI_LISTING=\{[^}]*idOf:uuidOf/);
  const x = pins(phone([pin('Old Cafe'), { name: 'Place 7', db: id(7) }], null, [3]), { places: [['Old Cafe', 1, [-95.36, 29.76]]] });
  x.ctx.NAVI_LISTING = {}; await x.sync();
  assert.deepEqual([...x.acc.keys()].sort(), [id(3), id(7)]); assert.equal(x.list().length, 3);
});
