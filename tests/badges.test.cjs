// Badges and quests: the real file in a small vm, with stand-in pages and replies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const wait = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };

class El {
  constructor(d = {}) { this.dataset = d; this.on = {}; this.kids = {}; this.innerHTML = ''; this.textContent = ''; this.value = ''; this.style = {}; this.isConnected = true; }
  querySelector(s) { const a = /^\[(data-[a-z]+)\]$/.exec(s); if (a && !this.innerHTML.includes(a[1])) return null; return this.kids[s] || (this.kids[s] = new El()); }
  querySelectorAll() { return []; }
  addEventListener(t, f) { this.on[t] = f; }
  setAttribute() {} appendChild() {} focus() {} scrollIntoView() {}
  remove() { this.isConnected = false; }
}
const button = d => { const b = new El(d); b.closest = s => s === 'button' || Object.keys(d).some(k => s === `[data-${k}]`) ? b : null; return b; };
const level = (n, need, have = 0) => ({ level: n, name: ['Rookie', 'Devoted', 'Elite'][n - 1], xp: 100, unlocked: false, tasks: [{ text: `Walk ${need} mornings`, have, need, unit: 'days', done: have >= need }] });
const morning = o => ({ slug: 'morning-walker', title: 'Morning Walker', category: 'outdoors', about: 'Morning walks', started: true, level: 0, level_name: null, equipped: false, outing: ['walk', 'run'], levels: [level(1, 3, 1), level(2, 5), level(3, 10)], ...o });
const badgesPage = list => ({ level_names: ['Rookie', 'Devoted', 'Elite'], max_equipped: 3, categories: [{ key: 'outdoors', name: 'Outdoors' }], badges: list, equipped: [], badge_xp: 0, unlocked: [] });

function load(replies, signed = true) {
  const calls = [], pages = [], store = new Map(signed ? [['atlas.signedin', '1']] : []), events = {}; let watch = null;
  const page = name => { const body = new El(), el = new El(); el.innerHTML = 'data-back'; const L = { name, el, body, live: () => el.isConnected, close: () => el.remove() }; pages.push(L); return L; };
  const document = { head: new El(), body: new El(), visibilityState: 'visible', createElement: () => new El(), addEventListener() {}, removeEventListener() {} };
  const window = { NAVI_WALLET: { page, placeQuests() {}, cityBoard() {} }, NAVI_SOCIAL: { said: t => calls.push(['said', t]) }, addEventListener: (k, f) => { events[k] = f; } };
  const localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const spot = (lat, lon, accuracy = 8) => ({ coords: { latitude: lat, longitude: lon, accuracy }, timestamp: Date.now() });
  const navigator = { geolocation: { getCurrentPosition: ok => ok(spot(29.76, -95.37)), watchPosition: ok => { watch = ok; return 1; }, clearWatch() { watch = null; } } };
  const fetch = async (p, o) => { calls.push([o.method, p, o.body && JSON.parse(o.body)]); const k = `${o.method} ${p.split('?')[0]}`, r = typeof replies[k] === 'function' ? replies[k]() : replies[k]; return { status: r === undefined ? 404 : 200, json: async () => r }; };
  const ctx = vm.createContext({ window, document, localStorage, navigator, fetch, console, Intl, NAVI_WALLET: window.NAVI_WALLET, setTimeout: f => 0, setInterval: () => 1, clearInterval() {}, encodeURIComponent });
  vm.runInContext(read('titles.js'), ctx); vm.runInContext(read('badges.js'), ctx);
  return { B: window.NAVI_BADGES, calls, pages, store, events, spot, move: p => watch(p), last: () => pages[pages.length - 1], tap: (L, d) => L.body.on.click({ target: button(d) }) };
}

test('a badge page lists what each level asks for, and starting its quest tells the server', async () => {
  const a = load({ 'GET /api/badges': badgesPage([morning({ started: false })]), 'POST /api/badges/morning-walker/start': {} });
  await a.B.badge('morning-walker'); await wait();
  const h = a.last().body.innerHTML;
  for (const w of ['Rookie', 'Devoted', 'Elite', 'Walk 3 mornings', 'Walk 5 mornings', 'Walk 10 mornings', 'Start quest']) assert.ok(h.includes(w), w);
  a.tap(a.last(), { start: '' }); await wait();
  assert.ok(a.calls.some(c => c[0] === 'POST' && c[1] === '/api/badges/morning-walker/start'));
});

test('a walk draws its route on the phone, saves it there, and never sends a route to keep', async () => {
  const outing = { id: 'o1', kind: 'walk', status: 'active', started_at: new Date().toISOString(), finished_at: null, distance_m: 0, duration_s: 0, morning: true, note: null };
  const a = load({ 'GET /api/badges': badgesPage([morning()]), 'GET /api/outings': { active: null, recent: [] }, 'POST /api/outings': outing, 'POST /api/outings/o1/finish': { ...outing, status: 'counted', distance_m: 1700, duration_s: 1200 } });
  await a.B.walk('walk'); await wait(); const L = a.last();
  assert.ok(L.body.innerHTML.includes('Your route stays on this phone'));
  a.tap(L, { go: '' }); await wait(); assert.ok(a.B.tracking());
  a.move(a.spot(29.761, -95.37)); a.move(a.spot(29.761, -95.37)); // standing still adds nothing
  a.move(a.spot(29.9, -95.37, 400)); // a wild reading is left out of the line
  a.move(a.spot(29.762, -95.371));
  assert.equal(JSON.parse(a.store.get('atlas.walk')).pts.length, 3);
  a.tap(L, { end: '' }); await wait();
  assert.ok(!a.B.tracking()); assert.equal(a.store.has('atlas.walk'), false);
  assert.equal(JSON.parse(a.store.get('atlas.walks'))[0].pts.length, 3);
  assert.ok(L.body.innerHTML.includes('Morning walk saved') && L.body.innerHTML.includes('1.06'));
  a.store.delete('atlas.signedin'); a.events['navi:auth'](); assert.equal(a.store.has('atlas.walks'), false);
});

test('a guest cannot start a walk', async () => {
  const a = load({}, false); await a.B.walk('walk'); await wait();
  assert.equal(a.pages.length, 0); assert.equal(a.calls.length, 0);
});

test('an anonymous row never shows who it is, and a named one opens the person', async () => {
  const row = { rank: 1, token: 't1', name: 'Explorer 4821', person: null, is_me: false, relation: 'none', xp: 350, places: 4, badge_count: 1, badges: [{ slug: 'morning-walker', title: 'Morning Walker', category: 'outdoors', level: 1, level_name: 'Rookie' }] };
  const a = load({ 'GET /api/badges': badgesPage([morning()]), 'GET /api/boards': { entries: [row], me: null }, 'PUT /api/boards/t1/follow': { relation: 'requested', person: null } });
  await a.B.boards(); await wait(); const L = a.last(), h = L.body.querySelector('[data-list]').innerHTML;
  assert.ok(h.includes('Explorer 4821') && h.includes('Morning Walker'));
  a.tap(L, { r: 't1' }); const P = a.last();
  assert.ok(P.body.innerHTML.includes('Request to follow') && !P.body.innerHTML.includes('Message'));
  const ask = button({ ask: '' }); await P.body.on.click({ target: ask }); await wait();
  assert.ok(P.body.innerHTML.includes('Requested') && P.body.innerHTML.includes('Explorer 4821'));
});

test('club quests show beside the 100 and are not counted among them', async () => {
  const club = morning({ slug: 'club-1', title: 'Sunrise Run Club', category: 'club', started: false, outing: [] });
  const a = load({ 'GET /api/badges': badgesPage([morning()]), 'GET /api/clubs/quests': { badges: [club] } });
  await a.B.open(); await wait(); const h = a.last().body.innerHTML;
  assert.ok(h.includes('Clubs near you') && h.includes('Sunrise Run Club') && h.includes('All 1 badges'));
  await a.B.badge('club-1'); await wait();
  assert.ok(a.last().body.innerHTML.includes('Their events count from the moment you start the quest.'));
});

test('worn badges: nothing for a visitor when there are none, a way in for the owner', () => {
  const { B } = load({});
  assert.equal(B.worn([]), ''); assert.equal(B.worn(undefined), '');
  assert.ok(B.worn([], true).includes('Earn your first badge'));
  assert.ok(B.worn([{ slug: 'morning-walker', title: 'Morning Walker', level: 2, level_name: 'Devoted' }]).includes('Devoted'));
});

test('a session that only ran out keeps the routes, for the person they belong to and nobody else', async () => {
  const outing = { id: 'o1', kind: 'walk', status: 'active', started_at: new Date().toISOString(), finished_at: null, distance_m: 0, duration_s: 0, morning: true, note: null }, who = { id: 'me' };
  const a = load({ 'GET /api/auth/me': () => ({ ...who }), 'GET /api/badges': badgesPage([morning()]), 'GET /api/outings': { active: null, recent: [] }, 'POST /api/outings': outing, 'POST /api/outings/o1/finish': { ...outing, status: 'counted', distance_m: 1700, duration_s: 1200 } });
  const walk = async () => { await a.B.walk('walk'); await wait(); return a.last(); }, out = why => { a.store.delete('atlas.signedin'); a.events['navi:auth']({ detail: { signedIn: false, why } }); };
  const back = id => { who.id = id; a.store.set('atlas.signedin', '1'); a.events['navi:auth']({ detail: { signedIn: true, why: 'signin' } }); };
  let L = await walk(); a.tap(L, { go: '' }); await wait(); a.move(a.spot(29.761, -95.37)); a.move(a.spot(29.762, -95.371));
  out('expired'); assert.ok(!a.B.tracking()); assert.ok(a.store.has('atlas.walk'), 'a walk under way is not lost'); back('me');
  L = await walk(); a.tap(L, { go: '' }); await wait(); assert.equal(JSON.parse(a.store.get('atlas.walk')).pts.length, 4, 'it goes on from its first three points'); a.move(a.spot(29.763, -95.372)); a.tap(L, { end: '' }); await wait();
  out('expired'); assert.ok(a.store.has('atlas.walks')); back('me'); assert.ok((await walk()).body.innerHTML.includes('Your routes'));
  out('expired'); back('someone else'); assert.ok(!(await walk()).body.innerHTML.includes('Your routes')); assert.equal(a.store.has('atlas.walks'), false);
  for (const why of ['signout', 'delete']) { a.store.set('atlas.walks', JSON.stringify([{ id: 'o1', pts: [[1, 1], [2, 2]] }])); out(why); assert.equal(a.store.has('atlas.walks'), false); back('me'); }
});
