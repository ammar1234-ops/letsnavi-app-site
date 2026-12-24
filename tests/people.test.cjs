const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
require('../people.js');
const P = globalThis.NAVI_FOLK;
const files = ['index.html', ...fs.readdirSync(root).filter(f => f.endsWith('.js') && f !== 'people.js')];
const uses = f => [...read(f).matchAll(/NAVI_FOLK\.html\('(\w+)'/g)].map(m => m[1]);

test('every scene draws and is hidden from screen readers', () => {
  assert.equal(P.scenes.length, 11);
  for (const s of P.scenes) { const h = P.html(s); assert.match(h, /aria-hidden="true"/); assert.doesNotMatch(h, /undefined|NaN/); }
  assert.equal(P.html('nobody'), '');
});
test('two scenes on one page never share a mask id', () => {
  const id = h => h.match(/<mask id="(\w+)"/)[1];
  assert.notEqual(id(P.html('plans')), id(P.html('plans')));
});
test('no brand red on the people', () => {
  for (const s of P.scenes) assert.doesNotMatch(P.html(s), /#ff1238/i);
});
test('every screen asks for a scene that exists', () => {
  const all = files.flatMap(uses);
  assert.ok(all.length >= 14);
  for (const s of all) assert.ok(P.scenes.includes(s), s);
});
test('the map, pins and place cards have no people on them', () => {
  for (const f of ['pins.js', 'dbpins.js', 'pin_look_core.js', 'cardscene.js', 'tiers.js', 'heat_core.js', 'satellite.js', 'listing.js']) assert.equal(uses(f).length, 0, f);
});
test('people.js loads before the scripts that use it, and nothing else sets NAVI_FOLK', () => {
  const page = read('index.html'), at = page.indexOf('<script src="people.js');
  assert.ok(at > 0);
  for (const f of ['social.js', 'profile_social.js', 'follows.js', 'wallet.js', 'bookings_ui.js']) assert.ok(at < page.indexOf(`<script src="${f}`), f);
  for (const f of files) assert.doesNotMatch(read(f), /NAVI_FOLK\s*=[^=]/, f);
});
test('the people\'s style names belong to them alone', () => {
  const names = t => new Set([...t.matchAll(/\.(nv[a-z]*[\w-]*)(?=[^;{}()"'`]*\{)/g)].map(m => m[1])), dir = path.join(__dirname, '..');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')), mine = ['people.js', 'planet.js', 'postcard.js', 'passport.js', 'tonight.js'];
  const used = new Set(files.filter(f => !mine.includes(f)).flatMap(f => [...names(fs.readFileSync(path.join(dir, f), 'utf8'))]));
  for (const f of mine) for (const c of names(fs.readFileSync(path.join(dir, f), 'utf8'))) assert.ok(!used.has(c), `${f} shares .${c}`);
});
