const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
/* The map, pins, place cards, films and the demo draw their own text and are left out. */
const OWN = new Set(['people.js', 'pins.js', 'dbpins.js', 'pin_look_core.js', 'dbpins_core.js', 'scenes.js', 'scenes3d.js', 'cardscene.js', 'film.js', 'demo.js', 'heat_core.js', 'satellite.js', 'sun.js', 'tiers.js', 'data.js']);
const SIZES = new Set([11, 12, 13, 14, 15, 16, 17, 20, 22, 24, 28, 34]);
const files = ['index.html', ...fs.readdirSync(root).filter(f => f.endsWith('.js') && !OWN.has(f))];

test('no half-pixel text sizes on pages, sheets and buttons', () => {
  for (const f of files) for (const m of read(f).matchAll(/font-size:\s*(\d+\.\d+)px/g)) assert.fail(`${f}: ${m[0]}`);
});
test('the pages outside index.html use only the twelve sizes', () => {
  for (const f of files.slice(1)) for (const m of read(f).matchAll(/font-size:\s*(\d+)px/g)) assert.ok(SIZES.has(+m[1]), `${f}: ${m[0]}`);
});
test('labels and numbers use the same font as the text', () => {
  assert.match(read('look/tokens.css'), /--pixel: var\(--nv-font-sans\);/);
});
