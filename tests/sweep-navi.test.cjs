const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, pieces, planner, summary } = require('./plan-compare.cjs');
const { createChipStore } = require('../constraint_chips.js');

const html = read('index.html'), cc = read('concierge.js'), api = read('navi_api.js'), brainSrc = read('navi_brain.js');
const FOOD = 'Food and Drink', M = 'houston-tx';
/* Runs a piece of the page's own code with the names it needs, and gives back what `out` lists. */
const run = (code, env, out) => vm.runInContext(`${code}\n;({${out}})`, vm.createContext({ console, ...env }));

/* ---- Plan my day */
const place = (i, c, extra = {}) => ({ geometry: { coordinates: [-95.37 + i * 0.0022, 29.76] }, properties: { n: `${c} ${i}`, c, m: M, r: 100 + i, ra: 4.5, i, ...extra } });
const town = [...Array(10)].map((_, i) => place(i, FOOD)).concat([...Array(4)].map((_, i) => place(20 + i, 'Arts and Culture')), [...Array(4)].map((_, i) => place(30 + i, 'Shopping')));
const base = { m: M, date: '2026-11-21', wd: 5, start: 600, end: 1320, mode: 'drive', maxLeg: 25, limit: 0, diet: '', origin: [-95.37, 29.76] };

test('a plan never holds two food stops in a row or two for the same meal', () => {
  const P = planner(html, { places: town });
  for (const ints of [[FOOD], [FOOD, 'Shopping'], [FOOD, 'Arts and Culture', 'Shopping'], [FOOD, 'Music']]) {
    const day = P.buildDay({ ...base, ints }, {}), s = summary(day);
    assert.equal(s.inARow, 0, ints.join());
    assert.equal(s.sameMeal, 0, ints.join());
    assert.ok(s.food >= 1 && s.stops >= 4, `${ints.join()}: ${s.stops} stops, ${s.food} food`);
  }
  assert.match(P.dayNotes(P.buildDay({ ...base, ints: [FOOD] }, {})).join(' '), /we added other kinds of stops/);
  assert.equal(P.dayNotes(P.buildDay({ ...base, ints: [FOOD, 'Shopping'] }, {})).length, 0);
});

test('a plan of one stop is not called a full day', () => {
  const P = planner(html, { places: [place(1, FOOD)] });
  const day = P.buildDay({ ...base, ints: [FOOD] }, {});
  assert.equal(day.stops.length, 1);
  assert.match(P.dayNotes(day).join(' '), /Only one stop fits/);
});

test('the dietary choice picks only places that show it, and the plan says what was checked', () => {
  const P = planner(html, { places: town }), o = { ...base, ints: [FOOD, 'Shopping'], diet: 'halal' };
  const some = P.buildDay(o, { 7: { f: [['halal', 'fact', 3]] } });
  assert.equal(some.stops.filter(s => s.f.properties.c === FOOD).map(s => s.f.properties.i).join(), '7');
  assert.match(P.dayNotes(some).join(' '), /halal match is from reviews and listings/);
  const none = P.buildDay(o, {});
  assert.equal(summary(none).food, 0);
  assert.ok(none.stops.length > 0);
  assert.match(P.dayNotes(none).join(' '), /No halal place we can confirm fits this day/);
});

test('a plan for today starts from now, another day keeps its own start', () => {
  const P = planner(html, { places: town, now: '2026-12-24T23:00:00Z' }); // 5 PM in Houston
  assert.equal(P.fromNow({ ...base, date: '2026-12-24' }).start, 17 * 60 + 15);
  assert.equal(P.fromNow({ ...base, date: '2026-12-25' }).start, 600);
  assert.match(html, /key0=m\+'\|'\+todayIn\(m\);if\(\$\('plDate'\)\.dataset\.m===key0\)return;/);
});

test('Swap stop and Build again rebuild from the plan on screen, not the form', async () => {
  let form = 0, got = null;
  const env = { plan: {}, current: M, REDUCED: true, fromNow: o => o, planOptions: () => { form++; return { m: M, ints: [FOOD], from: 'form' }; }, planStep() {}, enterCity() {}, details: async () => ({}),
    placesFor: async () => true, typeInto() {}, $: () => ({}), esc: String, title: String, nice: String, setTimeout: f => f(), buildDay: o => (got = o, { o, stops: [] }), showDay() {} };
  const { buildAndShow } = run(pieces(html, 'async function buildAndShow(', '/* What the plan has to say'), env, 'buildAndShow');
  await buildAndShow({ m: M, ints: ['Music'], from: 'saved' });
  assert.equal(got.from, 'saved'); assert.equal(form, 0);
  await buildAndShow();
  assert.equal(got.from, 'form');
  assert.equal(html.split('buildAndShow(day.o)').length - 1, 2);
});

test('a saved plan opens with the stops that were saved, and an old save is still rebuilt', async () => {
  const kept = {}; let shown = null, built = 0;
  const env = { plan: { banned: new Set(['p:1']) }, current: M, localStorage: { getItem: k => kept[k] || null, setItem: (k, v) => { kept[k] = v; } }, window: {}, title: String, nice: String, clock: String,
    openTab() {}, naviMode() {}, enterCity() {}, details: async () => ({ 3: { pt: 'cafe' } }), placesFor: async () => true, buildDay: o => { built++; return { o, stops: [] }; }, showDay: d => { shown = d; } };
  const code = pieces(html, 'const planKey=', '/* My plans in NAVI') + pieces(html, 'function savedPlans(){', '/* ------------------------------------------------------------ Pages */');
  const P = run(code, env, 'savePlan,savedPlans,openSaved');
  P.savePlan({ o: { ...base, ints: [FOOD], dateLabel: 'Today' }, stops: [{ kind: 'place', id: 'p:3', f: place(3, FOOD), d: { pt: 'cafe', big: 1 }, arr: 600, stay: 75, tr: 5 }], travel: 0, ends: 675, spend: 15 });
  const x = P.savedPlans()[0];
  assert.equal('d' in x.day.stops[0], false);
  await P.openSaved(x);
  assert.equal(built, 0);
  assert.equal(shown.stops[0].id, 'p:3'); assert.equal(shown.stops[0].d.pt, 'cafe'); assert.equal(shown.ends, 675);
  assert.equal(env.plan.banned.size, 0);
  delete x.day; await P.openSaved(x);
  assert.equal(built, 1);
});

/* ---- the chips and shortcuts over the question */
test('an unseen Tonight is not added to a later question, and a follow-up keeps it', () => {
  const s = createChipStore();
  const ask = q => { s.applyMessage(q); return s.formatQueryPrefix(q); };
  ask('What’s good tonight?');
  assert.equal(s.getState().time, 'Tonight');
  assert.match(ask('any cheaper ones?'), /tonight/);
  assert.match(ask('with a patio'), /tonight/);
  assert.equal(ask('Things to do this weekend'), 'Things to do this weekend');
  ask('What’s good tonight?');
  assert.equal(ask('Where can I take my parents'), 'Where can I take my parents');
});

test('a kept time that is on show stays for an added detail, and gives way to a time the person names', () => {
  const s = createChipStore();
  s.applyMessage('bars open late'); s.applyMessage('with a patio');
  assert.equal(s.getState().time, 'Open late');
  s.applyMessage('what about Friday');
  assert.equal(s.getState().time, null);
  s.applyMessage('tomorrow please');
  assert.equal(s.getState().time, 'Tomorrow');
});

test('New chat clears the kept filters and the shortcut, but not a stated allergy', () => {
  for (const [q, diet] of [['I have celiac disease, dinner in Montrose under $30 tonight', 'Gluten-free'], ['vegan dinner in Montrose under $30 tonight', null]]) {
    const store = createChipStore(); store.applyMessage(q);
    let cleared = 0; const el = {};
    const { newConversation } = run(pieces(html, 'function newConversation(){', 'function answerText(box)'),
      { window: { _naviChipStore: store, NAVI_CC: { clearActiveMode: () => cleared++ } }, NAVI_CC: { clearActiveMode: () => cleared++ }, sessionId: 1, $: () => ({ focus() {}, ...el }), readyToType() {}, naviMode() {}, typeInto() {}, greetLine: () => '' }, 'newConversation');
    newConversation();
    const st = store.getState();
    assert.equal(cleared, 1);
    assert.equal(st.budget, null); assert.equal(st.area, null); assert.equal(st.time, null);
    assert.equal(st.dietary, diet);
  }
});

test('a shortcut stays only for its own question, and Plan my day leaves the row as it was', async () => {
  const row = { innerHTML: '' }, asked = []; let planned = 0, api_ = null;
  const env = { INTENTS: [['eat', 'Eat', '', '', 'Where should I eat right now?'], ['plan', 'Plan my day', '', '', '']], $: () => row, E: String, window: {}, naviMode: () => planned++, askFromPanel: q => { asked.push(q); api_.setActiveMode(null); } };
  api_ = run(pieces(cc, 'let activeMode=null;', 'async function detailsFor') + pieces(cc, 'async function onClick(e){', '/* ---------------------------------------------------------------- a booking question'), env, 'onClick,setActiveMode,mode:()=>activeMode');
  const tap = k => api_.onClick({ target: { closest: s => (s === '[data-intent]' ? { dataset: { intent: k }, closest: () => null } : null) } });
  await tap('eat');
  assert.equal(asked.length, 1); assert.equal(api_.mode(), 'eat');
  await tap('plan');
  assert.equal(planned, 1); assert.equal(api_.mode(), null);
  assert.match(row.innerHTML, /data-intent="eat"/);
  assert.match(pieces(html, 'function askFromPanel(', '/* The map\'s own data, used only'), /NAVI_CC\.setActiveMode\(null\)/);
});

/* ---- NAVI's brain: dates and meal times */
function brain(places, events = []) {
  const window = { NAVI_PLACES: { features: places }, NAVI_EVENTS: { features: events } };
  const KM = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100;
  const ctx = vm.createContext({ window, console, Intl, current: M, cityOf: () => M, cityIn: () => null, TZQ: () => 'UTC', KM, travel: () => 5, LAND: {}, MARKETS: [[M, 'Houston', 29.76, -95.37]],
    localNow: () => ({ min: 0, h: 0, wd: 0 }), clock: String, title: String, nice: String, busyRows: () => null,
    dateKey: iso => iso.slice(0, 10), minOf: iso => +iso.slice(11, 13) * 60 + +iso.slice(14, 16) });
  vm.runInContext(read('time_core.js'), ctx); ctx.NAVI_TIME = window.NAVI_TIME;
  vm.runInContext(brainSrc, ctx);
  return window.NAVI_BRAIN;
}
const dayFromNow = n => new Date(Date.now() + n * 864e5);
const keyOf = d => d.toISOString().slice(0, 10);

test('dinner after a museum waits for dinner time', () => {
  const B = brain([place(1, 'Arts and Culture'), place(2, FOOD)]);
  const { plan } = B.solve(B.understand('a museum then dinner tomorrow'), {});
  assert.equal(plan.stops.length, 2);
  assert.equal(plan.stops[0].arr, 11 * 60);
  assert.equal(plan.stops[1].arr, 19 * 60);
});

test('dinner after an afternoon concert is not before 5 PM', () => {
  const show = { geometry: { coordinates: [-95.37, 29.76] }, properties: { t: 'Afternoon Quartet', v: 'Some Hall', c: 'Music', m: M, s: `${keyOf(dayFromNow(1))}T14:00:00Z` } };
  const B = brain([place(2, FOOD)], [show]);
  const { plan } = B.solve(B.understand('a concert then dinner tomorrow'), {});
  assert.equal(plan.stops.length, 2);
  assert.equal(plan.stops[1].arr, 17 * 60);
});

/* ---- booking */
const bookDay = () => run(pieces(cc, 'const DAYW=', 'const CUISINE='), { window: { NAVI_BRAIN: brain([]) }, get NAVI_BRAIN() { return this.window.NAVI_BRAIN; }, TZQ: () => 'UTC' }, 'dayOf').dayOf;
const words = d => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

test('a booking for a calendar date is for that date', () => {
  const dayOf = bookDay(), d = dayFromNow(20), r = dayOf(`Book a table for 4 on ${words(d)}`, M);
  assert.equal(r.day, keyOf(d));
  assert.notEqual(r.said, 'tonight');
  assert.equal(dayOf('Book a table for 2 tonight', M).said, 'tonight');
  assert.equal(dayOf('Book a table for 2 tomorrow', M).day, keyOf(dayFromNow(1)));
  assert.equal(dayOf('Book a table for 2', M).said, 'tonight');
});

test('a booking for a day that has passed asks for a day, with days to tap', async () => {
  const dayOf = bookDay();
  assert.equal(dayOf(`Book a table for 4 on ${words(dayFromNow(-10))}`, M), null);
  const w = {};
  const { booking } = run(pieces(cc, 'async function booking(', '/* NAVI 1.0 cannot be reached: a booking'),
    { cityM: () => M, dayOf: () => null, C: { partyOf: () => 4 }, E: String, capKind: s => s[0].toUpperCase() + s.slice(1), document: { createElement: () => w } }, 'booking');
  await booking({ querySelector: () => ({ after() {} }) }, 'q');
  assert.match(w.innerHTML, /That day has passed/);
  assert.equal(w.innerHTML.split('data-nq="Book a table for 4 ').length - 1, 3);
});

/* ---- an answer's places on the map, from History */
test('Show these on the map works in a chat opened from History, and opens the map on a phone', () => {
  const calls = [], env = width => ({ innerWidth: width, openTab: t => calls.push(t), showPts: p => calls.push(JSON.stringify(p)), setTimeout: f => f() });
  const make = w => run(pieces(html, 'function showAnswer(box){', 'function showPts(pts){'), env(w), 'showAnswer').showAnswer;
  make(390)({ dataset: { pts: '[[1,2]]' }, querySelectorAll: () => [] });
  assert.deepEqual(calls.splice(0), ['explore', '[[1,2]]']);
  make(1200)({ dataset: {}, querySelectorAll: () => [{ dataset: { xy: '3,4' } }, { dataset: { xy: 'x' } }] });
  assert.deepEqual(calls.splice(0), ['[[3,4]]']);
  const box = { _pts: [[5, 6]], dataset: { q: '' }, classList: { contains: () => false },
    querySelector: s => (s === '.txt' ? { textContent: 'Here' } : s === '.acts' ? { querySelector: () => ({ textContent: 'Show these on the map' }) } : null) };
  run(pieces(cc, 'function finish(box){', 'function watch(){'), { C: { intentOf: () => '' }, I: {} }, 'finish').finish(box);
  assert.equal(box.dataset.pts, '[[5,6]]');
  assert.match(cc, /else if\(box\)showAnswer\(box\)/);
});

/* ---- NAVI 1.0's answers */
test('an answer NAVI did not read keeps its words and always has something to tap', () => {
  const answer = j => {
    let out = ''; const typed = [];
    const env = { window: {}, sid: null, current: M, mode: 'city', enterCity() {}, stopOf: () => null, MAX_STOPS: 8, warmStop() {}, tourPrefetch() {}, cityName: String, esc: String, map: {}, tourRun: 0, startTour() {}, setTimeout() {},
      typeInto: (el, t, n, cb) => { typed.push(t); cb(); }, $: () => ({}) };
    const { show } = run(pieces(api, 'function render(box,j,stops,nearSent){', '/* Every answer with places can end') + pieces(api, 'function show(box,', '/* ---- the buttons, read from the card'), env, 'show');
    show({ classList: { add() {} }, querySelector: () => ({ insertAdjacentHTML: (w, h) => { out += h; } }) }, j, M, {}, false);
    return { out, typed };
  };
  const a = answer({ kind: 'degraded', reply: 'No entendí esa.', items: [] });
  assert.equal(a.typed[0], 'No entendí esa.');
  assert.equal(a.out.split('data-nq=').length - 1, 3);
  assert.match(a.out, /data-nv="local"/);
  const b = answer({ kind: 'degraded', reply: 'Hm.', items: [], next_steps: ['One way on'] });
  assert.equal(b.out.split('data-nq=').length - 1, 1);
  assert.doesNotMatch(answer({ kind: 'answer', reply: 'Yes.', items: [] }).out, /data-nv="local"/);
});

test('sign in closes every page over it first, even one drawn again by a close', () => {
  let open = [], atOpen = -1, listing = 0;
  const node = (kind, onClose) => { const n = { kind, isConnected: true, remove() { n.isConnected = false; open = open.filter(x => x !== n); }, querySelector: () => ({ click() { n.remove(); if (onClose) onClose(); } }) }; open.push(n); return n; };
  node('.nvs-layer', () => node('.nvs-layer')); node('.nvs-layer'); node('.nvs-scrim'); node('.nvs-sheet');
  const el = { querySelectorAll: () => [], insertAdjacentHTML() {} };
  const { signinPanel } = run(pieces(api, 'function signinPanel(){', '/* why \'signout\''), { css() {}, openAsk: () => { atOpen = open.length; }, naviMode() {}, signForm: () => '', $: () => el, NAVI_LISTING: { closeProfile: () => listing++ },
    window: { NAVI_LISTING: { closeProfile() {} } }, document: { getElementById: () => null, querySelectorAll: s => open.filter(n => s.includes(n.kind)) } }, 'signinPanel');
  signinPanel();
  assert.equal(atOpen, 0);
  assert.equal(listing, 1);
});

test('Sign out says so when it did not go through, and keeps the person signed in', async () => {
  const code = `async function out(b){${pieces(api, '  b.disabled=true;let o=null;', '});\n\n/* sid and resume')}}`;
  for (const [status, leaves] of [[200, 1], [204, 1], [401, 1], [500, 0], [0, 0]]) {
    let left = 0, said = ''; const b = {};
    await run(code, { LOGOUT: '/x', post: async () => { if (!status) throw new Error('offline'); return { status }; }, toast: t => { said = t; }, signedOut: () => left++ }, 'out').out(b);
    assert.equal(left, leaves, String(status));
    if (!leaves) { assert.match(said, /still signed in/); assert.equal(b.disabled, false); }
  }
});

/* ---- the phone's Back */
test('Back closes Share or History before NAVI', () => {
  const clicked = [], env = found => ({ document: { querySelectorAll: s => (s.startsWith('.nvc-sheet') ? found : []), body: { classList: { contains: () => true } } }, $: () => ({ hidden: false }), cbOwner: '', openTab: t => clicked.push(t) });
  const back = found => run(pieces(html, 'const backTop=()=>{', 'let backHeld=false;'), env(found), 'backTop').backTop();
  const btn = name => ({ click: () => clicked.push(name) });
  back([{ querySelector: s => (s === '[data-x]' ? btn('close') : null) }])();
  back([{ querySelector: s => btn(s === '[data-back]' ? 'back' : 'close') }])();
  back([])();
  assert.deepEqual(clicked, ['close', 'back', 'explore']);
});

test('offline, a cat cafe is never passed off as a plain cafe', () => {
  const B = brain([place(1, FOOD)]);
  assert.match(B.understand('cat cafe').notes.join(' '), /can't check for a cat cafe/);
  assert.equal(B.understand('coffee downtown').notes.length, 0);
});
