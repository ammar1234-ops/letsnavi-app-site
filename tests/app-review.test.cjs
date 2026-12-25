'use strict';
/* The app review, 24 Dec 2026 (Ammar: "Test the entire app for bugs. For speed, load speed."). Each fix has its own checks here; the
   page's own code runs in a small vm with stand-in people and places. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + from.length); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const plain = v => JSON.parse(JSON.stringify(v));
const html = read('index.html');
const box = o => { const s = new Map(Object.entries(o || {})); return { getItem: k => s.has(k) ? s.get(k) : null, setItem: (k, v) => s.set(k, String(v)), removeItem: k => s.delete(k), all: () => Object.fromEntries(s) }; };

/* ---- 1. The greeting uses the person's own name */
function greeting(store) {
  const said = [];
  const env = { console, Date, localStorage: box(store), cbOwner: '', welcomeRun: 0, title: t => String(t).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), nice: () => 'HOUSTON', TZ: { 'houston-tx': 'America/Chicago' },
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), cbSay: (owner, meta, words) => said.push(words) };
  vm.createContext(env);
  vm.runInContext(cut(html, 'function greetName(){', 'function greetLine(){') + cut(html, 'function welcome(m){', 'function hideWelcome(){') + "welcome('houston-tx')", env);
  return said[0].replace(/<[^>]+>/g, '');
}
const profile = me => ({ 'atlas.signedin': '1', 'atlas.profCache.v1': JSON.stringify({ me }) });

test('a member is greeted by the name on their profile', () => {
  assert.match(greeting(profile({ id: '1', username: 'sam_1', display_name: 'Sam Stone' })), /^Hello Sam Stone, it’s \d/);
});
test('a guest, a member with no name yet and an unread profile are greeted without a name, never as Guest', () => {
  for (const store of [{}, profile({ id: '1', username: 'sam_1', display_name: null }), { 'atlas.signedin': '1' }, { 'atlas.signedin': '1', 'atlas.profCache.v1': '{' },
    { 'atlas.profCache.v1': JSON.stringify({ me: { display_name: 'Sam Stone' } }) }]) {
    const words = greeting(store);
    assert.match(words, /^Hello, it’s \d/); assert.doesNotMatch(words, /Guest|Sam|undefined|null/);
  }
});
test('a name is shown as words, never run as markup', () => {
  assert.match(greeting(profile({ display_name: '<img src=x onerror=alert(1)>' })), /^Hello &lt;img src=x onerror=alert\(1\)&gt;, /);
});

/* ---- 2. Events: the server's upcoming ones, in the city's own time, each show once, none that is over */
const HOUR = 36e5, DAY = 24 * HOUR;
const heat = require('../heat_core.js');
const clockOf = () => { const w = {}; vm.runInNewContext(read('time_core.js'), { window: w, Intl, Date, Math }); return w.NAVI_TIME; };
const inCity = z => t => clockOf().instantOf(t, z);
// an event as GET /api/explore?type=event answers it: the clock on the poster, no zone, never start_at
const show = o => ({ type: 'event', id: 'e' + Math.random(), title: 'The Night Owls', primary_category: 'Music', latitude: 29.7509213, longitude: -95.3622173, address: '1510 Polk St, Houston, TX 77002', image_url: 'https://img.test/a.jpg',
  starts_local: '2026-12-26T19:30:00', ends_local: null, status: 'scheduled', venue_name: 'Toyota Center', price_text: null, ticket_url: 'https://tickets.test/1', ...o });

test('a time on a poster is read on the city’s own clock, summer and winter', () => {
  const at = (t, z) => new Date(clockOf().instantOf(t, z)).toISOString();
  assert.equal(at('2026-12-26T19:30:00', 'America/Chicago'), '2026-12-27T01:30:00.000Z');
  assert.equal(at('2026-12-26T19:30:00', 'America/New_York'), '2026-12-27T00:30:00.000Z');
  assert.equal(at('2027-07-04T21:00:00', 'America/Chicago'), '2027-07-05T02:00:00.000Z');
  assert.equal(at('2027-07-04T21:00:00', 'America/Phoenix'), '2027-07-05T04:00:00.000Z');
  // the night the clocks go forward (14 March 2027, 2 AM) and the day they go back (7 November 2027)
  assert.equal(at('2027-03-14T01:30:00', 'America/New_York'), '2027-03-14T06:30:00.000Z');
  assert.equal(at('2027-03-14T19:00:00', 'America/New_York'), '2027-03-14T23:00:00.000Z');
  assert.equal(at('2027-11-07T19:00:00', 'America/New_York'), '2027-11-08T00:00:00.000Z');
  assert.ok(Number.isNaN(clockOf().instantOf(null, 'America/Chicago')) && Number.isNaN(clockOf().instantOf('soon', 'America/Chicago')));
});

test('the glow lights the server’s own events: on now, or starting within six hours', () => {
  const now = Date.parse('2026-12-26T19:00:00-06:00');
  const rows = heat.readyEvents([show({ id: 'on', title: 'On now', starts_local: '2026-12-26T18:00:00' }), show({ id: 'soon', title: 'Soon', starts_local: '2026-12-26T21:00:00' }), show({ id: 'later', title: 'Later', starts_local: '2026-12-27T21:00:00' }),
    show({ id: 'over', title: 'Over', starts_local: '2026-12-26T14:00:00' })], inCity('America/Chicago'));
  const glow = heat.buildAtlasHeatData({ eventRows: rows, market: 'houston-tx', allCats: true, nowMs: now }).features.map(f => f.properties.state);
  assert.deepEqual(glow, ['live', 'upcoming']);
});

test('a show listed twice is kept once, at the listing with the full street address', () => {
  const twice = [show({ id: 'a', venue_name: 'Toyota Center - TX', address: '1510 Polk St', latitude: 29.759399, longitude: -95.362999 }), show({ id: 'b' }),
    show({ id: 'c', title: 'Sam Lane', venue_name: 'Improv Comedy Club- Houston', address: '7620 Katy Fwy.', latitude: 29.7698, longitude: -95.5164, ticket_url: 'https://tickets.test/2', ends_local: '2026-12-26T21:00:00' }),
    show({ id: 'd', title: 'SAM LANE', venue_name: 'Houston Improv', address: '7620 Katy Fwy #45, Houston, TX 77024', latitude: 29.7855562, longitude: -95.4639567, ticket_url: 'https://other.test/9' }),
    show({ id: 'e', title: 'A Tribute', venue_name: 'Tomball, TX, United States of America', address: 'Tomball, TX, United States of America', ticket_url: 'https://tickets.test/3' }),
    show({ id: 'f', title: 'A Tribute', venue_name: 'Main Street Crossing', address: '111 W Main St', ticket_url: 'https://tickets.test/3' })];
  const got = heat.readyEvents(twice, inCity('America/Chicago'));
  assert.deepEqual(got.map(r => r.id), ['b', 'd', 'f']);
  assert.equal(got[1].end_at, '2026-12-27T03:00:00.000Z', 'what only the other listing knew is kept');
});

test('shows that only share a title and an hour stay apart, and so do two showings of one show', () => {
  const rows = [show({ id: 'a', title: 'New Year’s Eve Party', venue_name: 'Berlin', address: '25 Avenue A', latitude: 40.7230, longitude: -73.9850, ticket_url: 'https://tickets.test/1' }),
    show({ id: 'b', title: 'New Year’s Eve Party', venue_name: 'Bowery Palace', address: '327 Bowery', latitude: 40.7253, longitude: -73.9917, ticket_url: 'https://tickets.test/2' }),
    show({ id: 'c', starts_local: '2026-12-27T14:00:00' }), show({ id: 'd', starts_local: '2026-12-27T19:30:00' })];
  assert.equal(heat.readyEvents(rows, inCity('America/New_York')).length, 4);
});

test('left out: cancelled or postponed, no place on the map, no title, no hour yet; a run of months is not on all night', () => {
  const read1 = o => heat.readyEvents([show(o)], inCity('America/New_York'));
  for (const o of [{ status: 'cancelled' }, { status: 'postponed' }, { latitude: null }, { title: '' }, { starts_local: null }, { starts_local: '2027-01-13T00:00:00' }, { type: 'place' }]) assert.equal(read1(o).length, 0, JSON.stringify(o));
  assert.equal(read1({ status: 'rescheduled' }).length, 1);
  const [run] = read1({ title: 'An exhibition', starts_local: '2026-07-15T10:00:00', ends_local: '2027-07-13T18:00:00' });
  assert.equal(run.end_at, null);
  assert.equal(heat.classifyEventHeat(run, Date.parse('2026-12-25T03:00:00-05:00')), null);
});

/* The page's own event code: a stand-in map, server and clock. */
function city({ m = 'houston-tx', pages = {}, bundle = [], now = '2026-12-24T18:00:00Z' } = {}) {
  const asked = [], heatDrawn = [], pins = [];
  let at = Date.parse(now);
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } }
  const w = { NAVI_EVENTS: { type: 'FeatureCollection', features: bundle.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [-95.36, 29.76] }, properties: { m, c: 'Music', v: 'A hall', ...p } })) }, NAVI_PLACES: { features: [] } };
  const env = { window: w, console: { error() {}, warn() {} }, Date: Clock, Intl, Math, Promise, AbortController, URLSearchParams, setTimeout: () => 1, clearTimeout() {}, setInterval() {}, document: { hidden: false, addEventListener() {} },
    LIVE_ICONS: { music: 1, comedy: 1, entertainment: 1 }, catKey: c => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, ''), MARKETS: [], picked: new Set(['Music']), cats: ['Music'], filter() {}, mode: 'city', current: m,
    refreshPins: () => pins.push(w.NAVI_EVENTS.features.length), map: { on() {}, getSource: id => id === 'eventHeat' ? { setData: d => heatDrawn.push(d.features.filter(f => f.properties.kind === 'event').length) } : null },
    fetch: async url => { const q = new URLSearchParams(url.split('?')[1]), key = `${q.get('market_slug')} ${q.get('open_now') ? 'on' : 'next'} ${q.get('cursor') || 1}`; asked.push(key); const page = pages[key];
      if (page === 'fail') throw new Error('offline'); return { ok: true, status: 200, json: async () => page || { items: [], next_cursor: null } }; } };
  vm.createContext(env);
  vm.runInContext(read('time_core.js'), env); vm.runInContext(read('heat_core.js'), env);
  env.NAVI_HEAT = w.NAVI_HEAT; env.NAVI_TIME = w.NAVI_TIME;
  vm.runInContext(cut(html, 'const TZQ=', '/* Per-city data (23 Nov 2026).') + cut(html, 'function eventHeatData(', "map.on('load',filter);"), env);
  const run = code => vm.runInContext(code, env);
  return { env, asked, heatDrawn, pins, run, settle: async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); }, later: ms => { at += ms; }, events: () => plain(w.NAVI_EVENTS.features.map(f => f.properties)) };
}

test('the city’s events come from the server and stand on the map, in the search and in the glow, in the city’s own time', async () => {
  const x = city({ now: '2026-12-27T00:00:00Z', bundle: [{ t: 'Last month', s: '2026-11-19T19:00:00+00:00' }],
    pages: { 'houston-tx on 1': { items: [show({ id: 'on', title: 'On now', starts_local: '2026-12-26T17:00:00' })] }, 'houston-tx next 1': { items: [show({ id: 'n1', price_text: '$32 - $43' })], next_cursor: 'c2' }, 'houston-tx next c2': { items: [show({ id: 'n2', title: 'Next month', starts_local: '2027-01-15T20:00:00', price_text: 'From $0', ticket_url: null })] } } });
  await x.run('refreshEventHeat()'); await x.settle();
  assert.deepEqual(x.events().map(p => [p.t, p.when, p.v, p.p, p.tk]), [['On now', 'Sat 5:00 PM', 'Toyota Center', undefined, 1], ['The Night Owls', 'Sat 7:30 PM', 'Toyota Center', 32, 1], ['Next month', 'Fri, Jan 15, 8:00 PM', 'Toyota Center', undefined, undefined]]);
  assert.equal(x.heatDrawn.at(-1), 2); assert.equal(x.pins.at(-1), 3);
});
test('the list is read again after ten minutes, not every minute, and what is on screen stays while it is', async () => {
  const x = city({ pages: { 'houston-tx next 1': { items: [show({ starts_local: '2026-12-24T13:00:00' })] } } });
  await x.run('refreshEventHeat()'); await x.settle();
  const first = x.asked.length; assert.equal(first, 2);
  for (let i = 0; i < 9; i++) { x.later(6e4); await x.run('refreshEventHeat()'); await x.settle(); }
  assert.equal(x.asked.length, first); assert.ok(x.heatDrawn.every((n, i) => !i || n === 1), 'the glow never blinks: ' + x.heatDrawn);
  x.later(7e4); await x.run('refreshEventHeat()'); await x.settle();
  assert.equal(x.asked.length, first * 2);
});
test('when the server cannot answer, the events already here stay and it is asked again soon', async () => {
  const pages = { 'houston-tx next 1': { items: [show({ starts_local: '2026-12-24T19:00:00' })] } }, x = city({ pages });
  await x.run('refreshEventHeat()'); await x.settle();
  pages['houston-tx next 1'] = pages['houston-tx on 1'] = 'fail'; x.later(11 * 6e4);
  await x.run('refreshEventHeat()'); await x.settle();
  assert.equal(x.events().length, 1); const n = x.asked.length;
  x.later(31e3); await x.run('refreshEventHeat()'); await x.settle();
  assert.equal(x.asked.length, n + 2);
});
test('a long list draws from its first page, and a page that never comes costs only the pages after it', async () => {
  const x = city({ pages: { 'houston-tx next 1': { items: [show({ id: 'a' })], next_cursor: 'c2' }, 'houston-tx next c2': 'fail' } });
  await x.run('refreshEventHeat()'); await x.settle();
  assert.equal(x.pins[0], 1); assert.equal(x.events().length, 1);
});
test('the bundle keeps its own list, so a city’s own data still matches its fingerprint', async () => {
  const x = city({ bundle: [{ t: 'Last month', s: '2026-11-19T19:00:00+00:00' }], pages: { 'houston-tx next 1': { items: [show({})] } } });
  await x.run('refreshEventHeat()'); await x.settle();
  assert.deepEqual(plain(x.run('evBundle.map(f=>f.properties.t)')), ['Last month']);
  assert.match(cut(html, 'function mergeRest(', 'let restTry=0'), /mine=evBundle/); assert.match(cut(html, 'const placesRef=', 'function moreFor('), /placesPrint\(window\.NAVI_PLACES\.features,evBundle\)/);
});

test('an event that is over is never a pin or a search row', () => {
  const x = city({ now: '2026-12-26T23:00:00Z' }), over = p => x.run(`evOver(${JSON.stringify(p)})`);
  assert.equal(over({ s: '2026-11-19T19:00:00+00:00' }), true);
  assert.equal(over({ s: '2026-12-26T19:59:00Z' }), true, 'three hours after it began, with no end given');
  assert.equal(over({ s: '2026-12-26T20:30:00Z' }), false);
  assert.equal(over({ s: '2026-12-26T21:00:00Z', e: '2026-12-26T22:30:00Z' }), true, 'its own end counts');
  assert.equal(over({ s: '2026-12-26T18:00:00Z', e: '2026-12-26T23:30:00Z' }), false);
  assert.equal(over({ s: 'soon' }), true);
  // the search, run for real over one past and one coming show
  const rows = vm.runInNewContext(`${cut(html, 'const fold=s=>', 'function queryOf(')}${cut(html, 'function nameScore(', 'const STRONG=')}
    (function(m,Q){${/const ev=m&&window\.NAVI_EVENTS\?[^\n]*/.exec(html)[0]} return ev;})('houston-tx',{q:'night owls',flat:'nightowls',words:['night','owls']})`,
    { evOver: p => over(p), window: { NAVI_EVENTS: 1 }, NAVI_EVENTS: { features: [{ properties: { m: 'houston-tx', t: 'Night Owls', s: '2026-11-19T19:00:00+00:00' } }, { properties: { m: 'houston-tx', t: 'The Night Owls', s: '2026-12-27T01:30:00Z' } }] } });
  assert.deepEqual(plain(rows.map(r => r.f.properties.t)), ['The Night Owls']);
  const pins = read('pins.js'); assert.equal(pins.split('evOver(p,now)').length - 1, 2, 'the pins, and a pressed building');
});

/* ---- 4. Every address opens in this app: nothing goes on to classic.letsnavi.com, which answers with a payment notice */
const arrive = url => { // the head's own script, run for one address
  const at = new URL(url, 'https://app.letsnavi.com'), seen = { went: null, bar: at.pathname + at.search + at.hash };
  vm.runInNewContext(cut(html, '/* Every address opens in this app', '</script>'), { URLSearchParams, window: {},
    location: { pathname: at.pathname, search: at.search, hash: at.hash, replace: x => { seen.went = x; } }, history: { replaceState: (a, b, x) => { seen.bar = x; } } });
  return seen;
};
test('no page of this site sends anyone to the old app', () => {
  const files = fs.readdirSync(path.join(__dirname, '..')).filter(f => /\.(js|html)$/.test(f) && f !== 'data.js').concat(['gate/gate.js', 'gate/index.html', 'look/splash.js']);
  assert.deepEqual(files.filter(f => /classic\.letsnavi\.com|NAVI_CLASSIC/.test(read(f).replace(/\/\*[\s\S]*?\*\//g, ''))), []);
});
test('an address the map does not know stays in the app, with everything it carried', () => {
  for (const u of ['/', '/?tab=navi', '/?utm_source=x&fbclid=1', '/?place=1&whatever=2', '/?story=1', '/?moment=1', '/?film=1', '/index.html?new=1', '/?q=tacos#plan=abc']) assert.deepEqual(arrive(u), { went: null, bar: u });
  assert.equal(arrive('/some/old/page').went, '/');
  assert.equal(arrive('/wallet?tab=wallet&x=1#plan=abc').went, '/?tab=wallet&x=1#plan=abc');
});
test('a payment comes back to the map with what it needs; without the map’s own marker, Stripe’s one-time words leave the address bar', () => {
  const ours = '/?premium=done&setup_intent=seti_1&setup_intent_client_secret=s_1&redirect_status=succeeded', order = '/?tickets_order=o1&tickets_event=e1&payment_intent=pi_1&payment_intent_client_secret=s_2&redirect_status=succeeded';
  assert.deepEqual(arrive(ours), { went: null, bar: ours }); assert.deepEqual(arrive(order), { went: null, bar: order });
  assert.deepEqual(arrive('/?payment_intent=pi_1&payment_intent_client_secret=s_2&redirect_status=succeeded'), { went: null, bar: '/' });
  assert.deepEqual(arrive('/?a=1&setup_intent_client_secret=s_2#x'), { went: null, bar: '/?a=1#x' });
  assert.equal(arrive('/back?payment_intent_client_secret=s_2').went, '/');
});

const ID = '2ec2381c-bd54-435c-aa77-5e93c3516115';
async function follow(search, { place = { id: ID, name: 'Space Center', primary_navi_category: 'Arts and Culture', latitude: 29.55, longitude: -95.09 }, touched = false } = {}) {
  const did = [], $ = id => ({ click: () => did.push('press ' + id) });
  const env = { URLSearchParams, $, did, touched, metroOn: false, current: 'houston-tx', MARKETS: [['houston-tx', 1, 29.76, -95.37], ['new-york-ny', 1, 40.7, -74]], location: { pathname: '/', search, hash: '' },
    history: { replaceState: (a, b, x) => { env.location.bar = x; } }, openTab: t => did.push('tab ' + t), naviMode: m => did.push('navi ' + m), toast: s => did.push('says ' + s), openHome: () => did.push('home'),
    cityLanded: async () => {}, nearestMarket: at => env.MARKETS.reduce((b, r) => Math.hypot(r[3] - at[0], r[2] - at[1]) < Math.hypot(b[3] - at[0], b[2] - at[1]) ? r : b), openSavedPlace: x => did.push(['place', x]),
    window: { NAVI_PEOPLE: 1, NAVI_DBCORE: 1 }, NAVI_PEOPLE: { open: id => did.push('person ' + id) }, NAVI_DBCORE: { profileOf: async id => { did.push('ask ' + id); return place; } } };
  vm.createContext(env); vm.runInContext(cut(html, 'const LINK_WORDS=', "map.once('load',openLink);") + ';openLink();', env);
  for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r));
  return { did: plain(did), bar: env.location.bar };
}
test('the welcome email opens NAVI, and the other pages open by name', async () => {
  assert.deepEqual(await follow('?tab=navi&utm_source=welcome'), { did: ['tab navi'], bar: '/?utm_source=welcome' });
  assert.deepEqual((await follow('?tab=wallet')).did, ['tab wallet']);
  assert.deepEqual((await follow('?tab=nothing')).did, []);
  assert.deepEqual((await follow('?mode=plan')).did, ['tab navi', 'navi plan']);
  assert.deepEqual(await follow('?q=tacos&city=houston-tx'), { did: [], bar: undefined });
});
test('a place, a person and a Metro link shared from the older app open what they named', async () => {
  assert.deepEqual((await follow('?place=' + ID)).did, ['ask ' + ID, ['place', { db: ID, name: 'Space Center', c: 'Arts and Culture', m: 'houston-tx', xy: [-95.09, 29.55] }]]);
  assert.deepEqual((await follow('?place=' + ID, { place: null })).did, ['ask ' + ID, 'says That place could not be opened.', 'home']);
  assert.deepEqual((await follow('?place=' + ID, { place: null, touched: true })).did, ['ask ' + ID, 'says That place could not be opened.']);
  assert.deepEqual((await follow('?place=../me')).did, ['says That place could not be opened.', 'home']);
  assert.deepEqual((await follow('?person=' + ID)).did, ['person ' + ID]);
  assert.deepEqual((await follow('?metro=1&city=houston-tx&to=29.7,-95.3')).did, ['press metroBtn']);
  assert.match(read('moments_more.js'), /u\.get\('moment'\) \|\| u\.get\('post'\)/);
  // the flight home waits for the place a link names
  assert.match(html, /!\/\[\?&\]\(q\|city\|place\)=\/\.test\(location\.search\)/);
});

/* ---- 6. A thumb says what really happens to it: it is kept on this device and sent nowhere */
test('a thumb up or down says where it is kept', async () => {
  for (const act of ['up', 'down']) {
    let go; const said = [], kept = box(), answer = { dataset: { q: 'tacos' }, querySelector: () => null, querySelectorAll: () => [] };
    const button = { dataset: { act }, closest: s => (s === '[data-act]' ? button : answer), getAttribute: () => 'false', setAttribute() {} };
    const env = vm.createContext({ $: () => ({ addEventListener: (t, f) => { go = f; } }), toast: t => said.push(t), localStorage: kept });
    vm.runInContext(cut(html, "$('apLog').addEventListener('click',async e=>{\n  const b=e.target.closest('[data-act]')", "  else if(act==='copy')") + '});', env);
    await go({ target: button });
    assert.deepEqual(said, ['Saved on this device.']); assert.equal(JSON.parse(kept.getItem('atlas.feedback'))[0].v, act);
  }
});

/* ---- 7. Open now follows the map to another city, and never empties the map when the hours do not load */
function openNow(files) {
  let tap; const said = [], asked = [], env = { drawn: 0, console, Date, NAVI_TIME: clockOf(), TZQ: () => 'America/Chicago', whenIdle() {}, detailsPt() {}, paintChips() {}, toast: t => said.push(t),
    $: () => ({ addEventListener: (t, f) => { tap = f; } }), fetch: async u => { const m = /details\/([\w-]+)\.json/.exec(u)[1]; asked.push(m); if (!files[m]) throw new Error('offline'); return { ok: true, json: async () => files[m] }; } };
  env.window = env; env.filter = () => { env.drawn++; }; vm.createContext(env);
  vm.runInContext("let current='houston-tx';const go=m=>{current=m;cityDetails(m);};" + cut(html, 'const DETAILS={};', 'const DETAILS_PT={};') + cut(html, 'function cityDetails(m){', '\n')
    + cut(html, 'function localNow(m){', '\n') + cut(html, 'const OPEN_HOURS={};', "$('chips').addEventListener('click'"), env);
  const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  return { env, said, asked, files, ok: m => env.NAVI_OPEN_OK({ m, i: 0 }), tap: async () => { tap({ stopPropagation() {} }); await settle(); }, go: async m => { vm.runInContext(`go('${m}')`, env); await settle(); } };
}
const allDay = { 0: { h: [0, 1, 2, 3, 4, 5, 6].map(d => [d, 0, 1440]) } }; // open day and night, every day
test('Open now keeps working in the next city', async () => {
  const a = openNow({ 'houston-tx': allDay, 'austin-tx': allDay });
  await a.tap(); assert.equal(a.env.NAVI_OPEN_NOW, true); assert.equal(a.ok('houston-tx'), true); assert.equal(a.ok('austin-tx'), false);
  const before = a.env.drawn; await a.go('austin-tx');
  assert.equal(a.ok('austin-tx'), true); assert.ok(a.env.drawn > before, 'the pins are drawn again'); assert.deepEqual(a.said, []);
  await a.tap(); assert.equal(a.env.NAVI_OPEN_NOW, false); a.asked.length = 0; await a.go('dallas-tx'); assert.deepEqual(a.asked, [], 'off, nothing extra is fetched');
});
test('when a city’s hours do not load, Open now goes off and says so, and the next tap tries again', async () => {
  const a = openNow({ 'houston-tx': allDay });
  await a.tap(); await a.go('austin-tx');
  assert.equal(a.env.NAVI_OPEN_NOW, false); assert.deepEqual(a.said, ['Opening hours did not load. Try again.']);
  a.files['austin-tx'] = allDay; await a.tap();
  assert.equal(a.env.NAVI_OPEN_NOW, true); assert.equal(a.ok('austin-tx'), true); assert.equal(a.said.length, 1);
});

/* ---- 8. Find me says why nothing happened */
test('Find me with location off says to turn it on; a phone that cannot be found says so', () => {
  const run = geolocation => {
    let tap; const said = [];
    vm.runInNewContext(cut(html, "$('locBtn').addEventListener('click',()=>{", "$('askGo').addEventListener('click'"), { navigator: { geolocation }, toast: t => said.push(t), $: () => ({ addEventListener: (t, f) => { tap = f; } }) });
    tap(); return said;
  };
  const off = ['Turn on location for LETSNAVI to find you.'];
  assert.deepEqual(run(undefined), off); assert.deepEqual(run({ getCurrentPosition: (ok, no) => no({ code: 1 }) }), off);
  assert.deepEqual(run({ getCurrentPosition: (ok, no) => no({ code: 3 }) }), ['Could not find you. Try again.']);
});

/* ---- 9. A shared plan is still there after the sign-up page: the plan is the part after the #, which never reaches a server */
async function gateway(next, hash, reply) {
  const went = [], made = {}, el = () => new Proxy({ elements: new Proxy({}, { get: (o, k) => (o[k] = o[k] || el()) }), value: '', addEventListener(t, f) { this['on' + t] = f; }, appendChild() {}, setAttribute() {}, focus() {} }, {});
  const env = { console, URLSearchParams, AbortController, setTimeout, clearTimeout, localStorage: box(), location: { search: next === null ? '' : '?next=' + encodeURIComponent(next), hash, replace: x => went.push(x) },
    document: { getElementById: id => (made[id] = made[id] || el()), createElement: el, createTextNode: t => t }, fetch: async u => ({ status: reply[u] ? 200 : 401, json: async () => reply[u] || {} }) };
  env.window = env; vm.createContext(env);
  vm.runInContext(read('account_core.js'), env); vm.runInContext(read('gate/gate.js'), env);
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)); };
  await settle(); return { went, made, settle };
}
test('signing in goes on to the page asked for, with the plan its link carries', async () => {
  const me = { '/api/auth/me': { id: '1' } };
  assert.deepEqual((await gateway('/plan.html', '#plan=abc', me)).went, ['/plan.html#plan=abc']);
  assert.deepEqual((await gateway(null, '#plan=abc', me)).went, ['/#plan=abc']);
  assert.deepEqual((await gateway('/?tab=navi', '', me)).went, ['/?tab=navi']);
  assert.deepEqual((await gateway('/#plan=abc', '#x', me)).went, ['/#plan=abc'], 'never two');
  assert.deepEqual((await gateway('https://bad.test/', '#plan=abc', me)).went, ['/#plan=abc'], 'never another site');
  const a = await gateway('/plan.html', '#plan=abc', { '/api/auth/login': { user: { id: '1' } } }); assert.deepEqual(a.went, []);
  a.made.tabIn.onclick(); a.made.form.elements.identifier.value = 'sam@test.test'; a.made.form.elements.password.value = 'stand-in'; a.made.form.onsubmit({ preventDefault() {} });
  await a.settle(); assert.deepEqual(a.went, ['/plan.html#plan=abc']);
});
test('the shared plan page says what is true, in plain words', () => {
  const page = read('plan.html');
  assert.doesNotMatch(page, /no sign-up|guest preview|could not be decoded|—/i);
  assert.match(page, /Open it in LETSNAVI to save it or change it\./);
});

/* ---- 10. The home city picked on Profile reaches the account too */
async function pickHome(store, answer) {
  let pick; const said = [], sent = [], entered = [], kept = box(store);
  const env = { $: () => ({ addEventListener: (t, f) => { pick = f; } }), localStorage: kept, homeGuess: () => kept.getItem('atlas.home') || 'dallas-tx', title: t => t, nice: () => 'Austin', toast: t => said.push(t), enterCity: m => entered.push(m), JSON,
    fetch: async (url, o) => { sent.push([o.method, url, JSON.parse(o.body)]); return answer(); } };
  vm.createContext(env); vm.runInContext(cut(html, "const HOME_KEY='atlas.home';", 'const TZ_CITY=') + cut(html, "$('pfCity').addEventListener('change'", '(function(){'), env);
  const list = { value: 'austin-tx' }; await pick({ target: list }); await new Promise(r => setImmediate(r));
  return { said, sent, entered, shows: list.value, home: kept.getItem('atlas.home') };
}
test('Profile shows the home city, not the city on the map', () => {
  const list = {}, env = vm.createContext({ $: () => list, MARKETS: [['houston-tx'], ['austin-tx']], homeGuess: () => 'austin-tx', cityOf: () => 'houston-tx', title: t => t, nice: k => k });
  vm.runInContext('{' + cut(html, '  const home=homeGuess();', '};\n') + '}', env);
  assert.match(list.innerHTML, /value="austin-tx" selected/); assert.doesNotMatch(list.innerHTML, /value="houston-tx" selected/);
});
test('a home city picked on Profile is saved on this device and on the account', async () => {
  const put = [['PUT', '/api/auth/me/home-city', { home_market_slug: 'austin-tx' }]], inside = { 'atlas.signedin': '1' };
  const a = await pickHome(inside, () => ({ ok: true })); assert.equal(a.home, 'austin-tx'); assert.deepEqual(a.entered, ['austin-tx']);
  assert.deepEqual(a.sent, put); assert.deepEqual(a.said, ['Home city set to Austin.']);
  const guest = await pickHome({}, () => ({ ok: true })); assert.equal(guest.home, 'austin-tx'); assert.deepEqual(guest.sent, []); assert.deepEqual(guest.said, ['Home city set to Austin.']);
  for (const fail of [() => ({ ok: false, status: 500 }), () => { throw new Error('offline'); }]) {
    const b = await pickHome({ ...inside, 'atlas.home': 'houston-tx' }, fail), first = await pickHome(inside, fail);
    assert.equal(b.home, 'houston-tx'); assert.equal(b.shows, 'houston-tx'); assert.equal(first.home, null); assert.equal(first.shows, 'dallas-tx');
    assert.deepEqual(b.said, ['Home city did not save. Try again.']);
  }
});

/* ---- The night shading replaces its own first picture; the cancelled one is not a map that failed, so the splash still waits its full time */
test('a cancelled map picture is not counted as a failure; a real one is', () => {
  const heard = {}, env = { console: { error() {} }, map: { on: (t, f) => { heard[t] = f; } }, ready: false, rebuilt: 0 }; env.window = env; env.rebuildMap = () => { env.rebuilt++; };
  vm.runInNewContext(cut(html, "map.on('error',ev=>{", 'function geography(m){'), env);
  // the map library's own (its message is the word) and the browser's (its name is)
  heard.error({ error: new Error('AbortError') }); heard.error({ error: Object.assign(new Error('signal is aborted without reason'), { name: 'AbortError' }) }); assert.equal(env.NAVI_MAP_ERRORS || 0, 0);
  heard.error({ error: new Error('Failed to fetch') }); assert.equal(env.NAVI_MAP_ERRORS, 1);
  heard.error({ error: new Error('WebGL context lost') }); assert.equal(env.rebuilt, 1);
});

/* ---------------------------------------------------------------- Speed 2. The globe opens without names nobody sees */
test('the names the globe never shows start at zoom 4, and the globe is still read out as the United States', () => {
  const layer = html.split('\n').find(l => l.includes("{id:'loc-probe'"));
  assert.match(layer, /minzoom:4,/); assert.match(layer, /'text-opacity':0/);
  const seen = {}, $ = id => (seen[id] = seen[id] || { dataset: {} }), env = { $, mode: 'global', current: null, title: s => s, nice: s => s, map: { getLayer: () => true, getZoom: () => 2.1, queryRenderedFeatures: () => [] } };
  vm.createContext(env); vm.runInContext(cut(html, 'function locate(){', "map.on('move',()=>{const t"), env);
  env.locate(); assert.equal(seen.loc.textContent, 'UNITED STATES'); assert.equal(seen.search.placeholder, 'Global');
  env.mode = 'city'; env.current = 'Austin'; env.locate(); assert.equal(seen.search.placeholder, 'Austin'); // the flight has begun
});

/* ---------------------------------------------------------------- Speed 1. Where you are is read while the globe turns, if it is already allowed */
const inHead = env => { vm.createContext(env); vm.runInContext(cut(html, 'window.NAVI_TZ_CITY=', 'window.NAVI_DATA_URL='), env); return env; }; // what <head> decides before anything loads
function opening({ state, search = '', geo = true, kept = {} }) {
  const calls = [], entered = [], fetched = [], timers = [], env = { MARKETS: [['houston-tx', 1, 29.76, -95.37], ['austin-tx', 1, 30.27, -97.74]], location: { search }, localStorage: box(kept), Promise, Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: 'America/Chicago' }) }) },
    navigator: { geolocation: geo ? { getCurrentPosition: (ok, no) => calls.push({ ok, no }) } : undefined, permissions: state ? { query: async () => ({ state }) } : undefined }, setTimeout: f => timers.push(f), clearTimeout() {},
    touched: false, current: null, me: true, enterCity: m => { entered.push(m); env.touched = true; env.current = m; }, placesFor: m => fetched.push(m) };
  env.window = env; env.URLSearchParams = URLSearchParams; inHead(env); vm.runInContext(cut(html, "const HOME_KEY='atlas.home';", 'renderCities();\n/* Tapping'), env);
  const there = { coords: { longitude: -97.7, latitude: 30.3 } }, tick = () => new Promise(r => setImmediate(r));
  return { env, calls, entered, fetched, there, tick, kept: env.localStorage };
}
test('a person who already allows location is read at once, and the city opens without a second wait', async () => {
  const o = opening({ state: 'granted' }); await o.tick();
  assert.equal(o.calls.length, 1, 'read while the globe turns'); assert.deepEqual(o.entered, [], 'the globe is not cut short');
  o.calls[0].ok(o.there); await o.tick(); assert.deepEqual(o.fetched, ['austin-tx'], 'its places are on their way');
  o.env.openHome(); await o.tick(); assert.deepEqual(o.entered, ['austin-tx']); assert.equal(o.calls.length, 1, 'not read twice');
});
test('anyone else is asked only when the globe has turned, as before', async () => {
  for (const state of ['prompt', 'denied', undefined]) {
    const o = opening({ state }); await o.tick(); assert.equal(o.calls.length, 0, 'never over a blank screen: ' + state);
    o.env.openHome(); assert.equal(o.calls.length, 1); o.calls[0].no({ code: 1 }); await o.tick(); assert.deepEqual(o.entered, ['houston-tx']);
  }
  const link = opening({ state: 'granted', search: '?city=austin-tx' }); await link.tick(); assert.equal(link.calls.length, 0, 'a link has its own city');
  const none = opening({ geo: false }); await none.tick(); none.env.openHome(); assert.deepEqual(none.entered, ['houston-tx']);
});
test('a first reading that failed is asked for again', async () => {
  const o = opening({ state: 'granted' }); await o.tick(); o.calls[0].no({ code: 3 }); await o.tick();
  o.env.openHome(); assert.equal(o.calls.length, 2); o.calls[1].ok(o.there); await o.tick(); assert.deepEqual(o.entered, ['austin-tx']);
});

/* ---------------------------------------------------------------- Speed 3. The city about to open loads first, not all 30, and Wallet does not hold the splash */
const firstCity = (kept, { search = '', zone = 'America/Chicago' } = {}) => { const env = { location: { search }, localStorage: box(kept), URLSearchParams, Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) } }; env.window = env; return inHead(env).NAVI_START; };
test('the first places to load are those of the city about to open', () => {
  assert.equal(firstCity({}), 'houston-tx'); assert.equal(firstCity({}, { zone: 'America/Los_Angeles' }), 'los-angeles-ca'); assert.equal(firstCity({}, { zone: 'Europe/Paris' }), 'houston-tx');
  assert.equal(firstCity({ 'atlas.home': 'miami-fl' }), 'miami-fl'); assert.equal(firstCity({ 'atlas.home': 'miami-fl', 'atlas.lastcity': 'austin-tx' }), 'austin-tx', 'where they were last time comes first, as it does on the map');
  assert.equal(firstCity({ 'atlas.lastcity': 'gone-tx' }), 'houston-tx'); assert.equal(firstCity({ 'atlas.lastcity': 'austin-tx' }, { search: '?city=dallas-tx' }), 'dallas-tx');
  // links that may be about any city load every city, as before
  assert.equal(firstCity({ 'atlas.home': 'miami-fl' }, { search: '?q=tacos' }), null); assert.equal(firstCity({}, { search: '?city=nowhere' }), null); assert.equal(firstCity({}, { search: '?place=1' }), null);
});
test('the city their location opened is kept for next time, and forgotten when location is off', async () => {
  const o = opening({ state: 'granted' }); await o.tick(); o.env.openHome(); o.calls[0].ok(o.there); await o.tick(); assert.equal(o.kept.getItem('atlas.lastcity'), 'austin-tx');
  const off = opening({ state: 'denied', kept: { 'atlas.lastcity': 'austin-tx' } }); await off.tick(); off.env.openHome(); off.calls[0].no({ code: 1 }); await off.tick();
  assert.equal(off.kept.getItem('atlas.lastcity'), null); assert.deepEqual(off.entered, ['houston-tx']);
});
test('Wallet never holds the splash, and drawn ahead of time it fetches nothing', async () => {
  const wallet = (hidden, ready) => {
    const did = [], heard = {}, quests = { innerHTML: '', querySelector: () => /data-wait/.test(quests.innerHTML) ? {} : null }, env = { PAGES: {}, $: id => id === 'wlQuests' ? quests : { hidden }, document: { querySelectorAll: () => [] }, cityOf: () => 'austin-tx', title: s => s, nice: s => s, esc: s => s,
      placesReady: () => ready, cityInts: () => ['Food', 'Music'], placesFor: async m => { did.push('fetch ' + m); return true; }, NAVI_SPLASH: { hold: () => did.push('hold'), release: () => did.push('release') }, addEventListener: (t, f) => { heard[t] = f; } };
    env.window = env; vm.createContext(env); vm.runInContext(cut(html, 'PAGES.wallet=()=>{', '/* A saved place opens its card'), env); env.PAGES.wallet(); return { did, heard, quests };
  };
  const ahead = wallet(true, false); await new Promise(r => setImmediate(r)); assert.deepEqual(ahead.did, []); assert.doesNotMatch(ahead.quests.innerHTML, /places in/); ahead.heard['navi:places'](); assert.match(ahead.quests.innerHTML, /3 Food places/);
  const open = wallet(false, false); await new Promise(r => setImmediate(r)); assert.deepEqual(open.did, ['fetch austin-tx']); assert.match(open.quests.innerHTML, /3 Food places/);
  const late = wallet(true, false); late.quests.innerHTML = 'the quests from the server'; late.heard['navi:places'](); assert.equal(late.quests.innerHTML, 'the quests from the server');
  assert.match(wallet(false, true).quests.innerHTML, /3 Music places/);
});

test('a city has all its places by the time the map lands on it, the first city too', () => {
  const did = [], quiet = () => {}, env = { MARKETS: [['houston-tx', 1, 29.76, -95.37]], LAND: {}, NAVI_SPLIT: { m: 'houston-tx' }, touched: false, current: null, mode: 'global', landedCity: null, landing: null, landRun: 0, flyRun: 0, placesAll: false, setOrbit: quiet, closeMenus: quiet, unlock: quiet, cityDetails: quiet, geography: quiet, renderCities: quiet, viewPad: quiet, sweep: quiet, moreNear: quiet, cityHasLanded: quiet, welcome: quiet,
    placesReady: () => true, placesFor: async () => true, whenIdle: quiet, moreFor: async m => { did.push('all of ' + m); return true; }, refreshPins: () => did.push('pins'), flyFlat: (to, landed) => { did.push('flight'); env.land = landed; } };
  env.window = env; vm.createContext(env); vm.runInContext(cut(html, 'function enterCity(m,opts={}){', 'function enterGlobal(){'), env);
  env.enterCity('houston-tx'); assert.deepEqual(did, ['all of houston-tx', 'flight']); env.land(); assert.deepEqual(did, ['all of houston-tx', 'flight', 'pins']);
});
