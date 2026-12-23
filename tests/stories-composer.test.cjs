const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const storiesPath = path.join(__dirname, '..', 'stories.js');
const src = fs.readFileSync(storiesPath, 'utf8');

test('post composer removes Zoom / Shrink range slider, Reset button, and Recents/Camera/Library bar, and puts caption box below stage', () => {
  assert.equal(src.includes('Zoom / Shrink'), false);
  assert.equal(src.includes('data-zoom'), false);
  assert.equal(src.includes('data-reset'), false);
  assert.equal(src.includes('Recents ▾'), false);
  assert.equal(src.includes('data-cam'), false);
  assert.match(src, /Pinch to zoom/);
  assert.match(src, /startPinch/);
  assert.match(src, /Math\.hypot/);
  assert.match(src, /touch-action:\s*none/);
  assert.match(src, /\.ig-fit-btn\{[^}]*z-index:6/);
  assert.match(src, /fitBtn\.addEventListener\('click'[\s\S]*resetCrop\(\)/);
  assert.match(src, /<button type="button" class="ig-create-row" data-kind="experience">/);
  assert.match(src, /data-cap-inline/);
});

test('post composer includes video-style edge and center guidance markers', () => {
  assert.match(src, /class="ig-guides"/);
  assert.match(src, /ig-tick-t/);
  assert.match(src, /ig-tick-b/);
  assert.match(src, /ig-tick-l/);
  assert.match(src, /ig-tick-r/);
  assert.match(src, /snap-edge/);
  assert.match(src, /snap-x/);
  assert.match(src, /snap-y/);
});

test('post composer includes Preview step, Save Drafts, and Public/Friends audience with For You/Nearby notice', () => {
  assert.match(src, /data-preview/);
  assert.match(src, /data-pane="3"/);
  assert.match(src, /openPreview/);
  assert.match(src, /ig-preview-card/);
  assert.match(src, /ig-preview-cap/);
  assert.match(src, /atlas\.postDrafts\.v1/);
  assert.match(src, /data-save-draft1/);
  assert.match(src, /data-post1/);
  assert.match(src, /data-vis="public"/);
  assert.match(src, /data-vis="friends"/);
  assert.match(src, /For You \/ Nearby/);
  assert.match(src, /openDraftsSheet/);
  assert.match(src, /Save draft\?/);
});
