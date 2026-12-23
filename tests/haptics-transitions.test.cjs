const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const storiesJs = fs.readFileSync(path.join(root, 'stories.js'), 'utf8');
const socialJs = fs.readFileSync(path.join(root, 'social.js'), 'utf8');

test('index.html exposes NAVI_HAPTIC, prewarmTab, and pull-to-refresh haptics without directional slide transitions', () => {
  assert.match(indexHtml, /window\.NAVI_HAPTIC=/);
  assert.doesNotMatch(indexHtml, /nvPageInRight|nvPageInLeft|nv-in-r|nv-in-l/);
  assert.match(indexHtml, /function prewarmTab/);
  assert.match(indexHtml, /addEventListener\('pointerdown'/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.selection\(\)/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.impact\('medium'\)/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.notify\('success'\)/);
});

test('social.js sheet z-index sits above ig-comp and DM photo uses native file picker', () => {
  assert.match(socialJs, /\.nvs-sheet\{[^}]*z-index:91/);
  assert.match(socialJs, /\.nvs-scrim\{[^}]*z-index:90/);
  assert.match(socialJs, /\.nvs-b\{[^}]*flex:none/);
  assert.match(socialJs, /pickDmMedia\('image\/\*'/);
  assert.match(storiesJs, /NAVI_HAPTIC\.impact\('medium'\)/);
  assert.match(storiesJs, /NAVI_HAPTIC\.impact\('light'\)/);
  assert.match(socialJs, /NAVI_HAPTIC\.impact\('light'\)/);
});
