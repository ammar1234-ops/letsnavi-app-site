'use strict';
/* 24 Dec 2026, Ammar: "Make the Navi concierge button the same as the explore button." "Show these on the map", under a NAVI answer,
   wears the look of the Ask NAVI bar on Explore: its glass, line, shadow, corners, height and round red arrow. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const page = read('index.html'), css = read('concierge.js');
/* the declarations of the first rule with exactly this selector */
const rule = (text, selector) => { const at = text.indexOf(`${selector}{`); assert.notEqual(at, -1, selector);
  return text.slice(at + selector.length + 1, text.indexOf('}', at)); };
const says = (block, name) => { const m = block.match(new RegExp(`(?:^|[;{\\s])${name}:([^;]+)`)); return m && m[1].replace(/\s*!important/, '').trim(); };
const BTN = '#askPanel .aplog .navi .acts .cctour';

test('the button is the Ask NAVI bar: the same glass, line, shadow, corners, height and inner space', () => {
  const button = rule(css, BTN), glass = page.match(/html\[data-theme\] \.askbar,html\[data-theme\] \.askbar\.hasmsg,html\[data-theme\] \.askpanel,[^{]*\{([^}]*)\}/)[1];
  assert.equal(says(button, 'background'), says(glass, 'background'));
  assert.equal(says(button, 'background'), 'var(--navi-glass)');
  assert.equal(says(button, 'backdrop-filter'), says(glass, 'backdrop-filter'));
  assert.equal(says(button, '-webkit-backdrop-filter'), 'blur(var(--navi-blur))');
  assert.equal(says(button, 'box-shadow'), page.match(/html\[data-theme\] \.askbar,html\[data-theme\] \.askbar\.hasmsg\{box-shadow:([^ ]+)/)[1]);
  assert.equal(says(button, 'box-shadow'), 'var(--shadow-glass)');
  assert.equal(says(button, 'border'), '1px solid var(--glass-line)');
  assert.equal(says(button, 'border-radius'), says(rule(page, '.askbar:not(.hasmsg):not(:focus-within)'), 'border-radius'));
  const row = rule(page, '.askbar:not(.hasmsg):not(:focus-within) .cbrow');
  assert.equal(parseInt(says(button, 'height'), 10), parseInt(says(row, 'height'), 10) + 2, 'the row and its 1px line, top and bottom');
  assert.equal(says(button, 'padding'), says(row, 'padding'));
  assert.equal(says(button, 'gap'), says(row, 'gap'));
});

test('the same round red arrow stands at its right end, and the thin red outline is gone', () => {
  const arrow = rule(css, `${BTN}::after`), go = rule(page, '.askbar:not(.hasmsg):not(:focus-within) .go');
  assert.equal(says(arrow, 'width'), says(go, 'width'));
  assert.equal(says(arrow, 'height'), says(go, 'height'));
  assert.equal(says(arrow, 'border-radius'), '50%');
  assert.equal(says(arrow, 'box-shadow'), 'var(--shadow-primary)');
  assert.match(arrow, /background:var\(--accent\) url\("data:image\/svg\+xml,/);
  const drawn = page.match(/id="askGo"[^>]*><svg[^>]*><path d="([^"]+)"/)[1];
  assert.ok(arrow.includes(`d='${drawn}'`), 'the bar\'s own arrow');
  assert.match(arrow, /center\/18px 18px no-repeat/);
  for (const line of css.split('\n').filter(l => l.includes('.cctour'))) assert.doesNotMatch(line, /border:[^;}]*--cc-red/);
});

test('its icon, words and action stay, for an answer and for a plan', () => {
  const has = (text, part) => assert.ok(text.includes(part), part);
  has(css, `'Show this plan on the map':'Show these on the map'`);
  has(css, '<button class="cctour" data-cc="tour">${I.map}<span>${label}</span></button>');
  has(read('concierge_controls.js'), 'class="cctour" data-nvc="planmap">${I.map}<span>Show this plan on the map</span></button>');
  has(css, `if(act==='tour'){if(box&&box._tour)box._tour();`);
});

test('share and + keep their own round look', () => {
  const round = rule(css, '#askPanel .aplog .navi .acts button');
  assert.equal(says(round, 'background'), 'transparent');
  assert.equal(says(round, 'box-shadow'), 'none');
  assert.equal(says(round, 'border'), '1px solid var(--cc-ln)');
  assert.equal(says(round, 'width'), '44px');
});
