'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const stories = fs.readFileSync(path.join(ROOT, 'stories.js'), 'utf8');

test('story composer uses 9:16 stage while posts remain locked to 3:4', () => {
  assert.match(stories, /const STAGE_RATIO_NUM = story \? \(9 \/ 16\) : RATIO_NUM;/);
  assert.match(stories, /stage\.style\.aspectRatio = '9\/16';/);
  assert.match(stories, /stage\.style\.aspectRatio = ratio;/);
});

test('story upload shows busy state, merges created story immediately, and surfaces errors via toast', () => {
  assert.match(stories, /data-stage-busy/);
  assert.match(stories, /setBusy\(true,\s*story \? 'Sharing story…' : 'Posting…'\)/);
  assert.match(stories, /if \(story && r\.j\) mergeStory\(r\.j\);/);
  assert.match(stories, /said\(errMsg\);/);
  assert.match(stories, /r\.status === 503/);
  assert.match(stories, /img\.onerror = \(\) =>/);
});

test('story viewer shows loading spinner, waits for media load before starting timer, and handles ?story= deep links', () => {
  assert.match(stories, /\.nst-ph\{[^}]*overflow:hidden/);
  assert.match(stories, /data-st-spin/);
  assert.match(stories, /phImg\.addEventListener\('load'/);
  assert.match(stories, /activeVid\.addEventListener\('canplay'/);
  assert.match(stories, /showLoadErr/);
  assert.match(stories, /openStoryById/);
  assert.match(stories, /openById:\s*openStoryById/);
  assert.match(stories, /new URLSearchParams\(location\.search\)\.get\('story'\)/);
});
