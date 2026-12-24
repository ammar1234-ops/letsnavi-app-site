/* Plan my day before and after a change, for one city:
     node tests/plan-compare.cjs [city] [commit to compare with] [date]
   Prints how many stops, and how many food stops, each planner gives. Loads one city's data, once.
   sweep-navi.test.cjs uses pieces() and planner() from here. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
/* The source from one text up to another. */
function pieces(src, from, to) {
  const a = src.indexOf(from), b = src.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`Not found in the source: ${a < 0 ? from : to}`);
  return src.slice(a, b);
}
const line = (src, from) => pieces(src, from, '\n') + '\n';

/* The planner's own code from index.html, run on the places, events and clock given. */
function planner(src, { places, events = [], now } = {}) {
  const RealDate = Date;
  class FixedDate extends RealDate { constructor(...a) { if (a.length || !now) super(...a); else super(now); } static now() { return now ? RealDate.parse(now) : RealDate.now(); } }
  const window = { NAVI_PLACES: { features: places }, NAVI_EVENTS: { features: events } };
  const ctx = vm.createContext({ window, Date: FixedDate, Intl, console });
  vm.runInContext(read('tour_core.js'), ctx);
  vm.runInContext(read('time_core.js'), ctx);
  const NOW = src.includes('function fromNow(o){');
  const code = [
    'const NAVI_TIME=window.NAVI_TIME;',
    line(src, 'const TZQ=m=>'), line(src, 'const DAYN=['), line(src, 'const KM=(a,b)=>'), line(src, 'const dateKey='), line(src, 'const minOf='), line(src, 'function localNow(m)'),
    pieces(src, 'const plan={ints:null', 'function planStep(n){'),
    NOW ? pieces(src, 'const todayIn=', 'function fillTimes(){') : '',
    pieces(src, 'function openAt(', 'async function buildAndShow('),
    NOW ? pieces(src, '/* What the plan has to say', 'function showDay(day){') : '',
    `;({plan,buildDay,cityInts${NOW ? ',fromNow,dayNotes' : ''}})`,
  ].join('\n');
  // the comment over buildAndShow is cut with it
  return vm.runInContext(code, ctx);
}
const FOOD = 'Food and Drink';
const catOf = s => (s.kind === 'event' ? s.e : s.f).properties.c;
const mealOf = min => (min < 660 ? 'breakfast' : min < 960 ? 'lunch' : 'dinner');
function summary(day) {
  const cats = day.stops.map(catOf), meals = day.stops.filter(s => catOf(s) === FOOD).map(s => mealOf(s.arr));
  return { stops: cats.length, food: meals.length, inARow: cats.filter((c, i) => i && c === FOOD && cats[i - 1] === FOOD).length, sameMeal: meals.length - new Set(meals).size, cats };
}

module.exports = { read, pieces, planner, summary };

if (require.main === module) {
  const city = process.argv[2] || 'houston-tx', base = process.argv[3] || '7bdc20e', date = process.argv[4] || '2026-11-21';
  const w = {}; vm.runInContext(read(`data/${city}.js`), vm.createContext({ window: w }));
  const places = w.NAVI_PLACES.features, events = (w.NAVI_EVENTS || { features: [] }).features;
  const D = JSON.parse(read(`details/${city}.json`));
  const old = execFileSync('git', ['show', `${base}:index.html`], { cwd: root, encoding: 'utf8', maxBuffer: 64e6 }).replace(/\r\n/g, '\n');
  const before = planner(old, { places, events }), after = planner(read('index.html'), { places, events });
  const mid = i => places.map(f => f.geometry.coordinates[i]).sort((a, b) => a - b)[places.length >> 1];
  const o = { m: city, date, wd: (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7, start: 600, end: 1320, mode: 'drive', maxLeg: 25, limit: 0, diet: '', origin: [mid(0), mid(1)] };
  const sets = [[FOOD], [FOOD, 'Shopping'], [FOOD, 'Arts and Culture'], [FOOD, 'Shopping', 'Nightlife'], [FOOD, 'Arts and Culture', 'Outdoor'], ['Arts and Culture'], ['Shopping', 'Outdoor']];
  console.log(`${city}, ${date}, 10 AM to 10 PM. Before is ${base}.`);
  for (const ints of sets) {
    console.log(`\n${ints.join(' + ')}`);
    for (const [name, P] of [['before', before], ['after ', after]]) {
      const s = summary(P.buildDay({ ...o, ints }, D));
      console.log(`  ${name}  ${s.stops} stops, ${s.food} food, ${s.inARow} food in a row, ${s.sameMeal} extra for the same meal  [${s.cats.join(', ')}]`);
    }
  }
}
