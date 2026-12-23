const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const conciergeSrc = fs.readFileSync(path.join(root, 'concierge.js'), 'utf8');
const chipsSrc = fs.readFileSync(path.join(root, 'constraint_chips.js'), 'utf8');

test('concierge.js defines single-source activeMode state and renders only active pill with x', () => {
  assert.match(conciergeSrc, /let activeMode=null;/);
  assert.match(conciergeSrc, /function renderQuickModes\(\)/);
  assert.match(conciergeSrc, /data-clear-mode="\$\{it\[0\]\}" aria-label="Remove \$\{E\(it\[1\]\)\} filter"/);
  assert.match(conciergeSrc, /getActiveMode:\(\)=>activeMode/);
  assert.match(conciergeSrc, /clearActiveMode/);
});

test('constraint_chips.js suppresses duplicate Time: Tonight chip when activeMode or Tonight is active', () => {
  assert.match(chipsSrc, /window\.NAVI_CC && window\.NAVI_CC\.getActiveMode/);
  assert.match(chipsSrc, /if \(k === 'time' && \(activeMode \|\| String\(st\[k\]\)\.toLowerCase\(\) === 'tonight'\)\) return false;/);
});
