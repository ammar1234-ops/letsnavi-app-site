const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const storiesJs = fs.readFileSync(path.join(root, 'stories.js'), 'utf8');
const socialJs = fs.readFileSync(path.join(root, 'social.js'), 'utf8');

test('index.html exposes NAVI_HAPTIC, smooth directional page transitions, prewarmTab, and pull-to-refresh haptics', () => {
  assert.match(indexHtml, /window\.NAVI_HAPTIC=/);
  assert.match(indexHtml, /nvPageInRight/);
  assert.match(indexHtml, /nvPageInLeft/);
  assert.match(indexHtml, /function prewarmTab/);
  assert.match(indexHtml, /addEventListener\('pointerdown'/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.selection\(\)/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.impact\('medium'\)/);
  assert.match(indexHtml, /window\.NAVI_HAPTIC\.notify\('success'\)/);
});

test('stories.js and social.js trigger haptics on post, comment, DM send, and story reply', () => {
  assert.match(storiesJs, /NAVI_HAPTIC\.impact\('medium'\)/);
  assert.match(storiesJs, /NAVI_HAPTIC\.impact\('light'\)/);
  assert.match(storiesJs, /NAVI_HAPTIC\.notify\('success'\)/);
  assert.match(socialJs, /NAVI_HAPTIC\.impact\('light'\)/);
  assert.match(socialJs, /NAVI_HAPTIC\.notify\('success'\)/);
});
