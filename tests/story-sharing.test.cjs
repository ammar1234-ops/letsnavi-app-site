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
  assert.match(stories, /phImg\.addEventListener\('load',\s*startMedia/);
  assert.match(stories, /activeVid\.addEventListener\('canplay',\s*startMedia/);
  assert.match(stories, /showLoadErr/);
  assert.match(stories, /setTimeout\(showLoadErr,\s*8000\)/);
  assert.match(stories, /openStoryById/);
  assert.match(stories, /openById:\s*openStoryById/);
  assert.match(stories, /new URLSearchParams\(location\.search\)\.get\('story'\)/);
});

test('your story shows active ring, preserves loaded state on transient failure, and busts cache in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(stories, /class="nst-ring\$\{mine \? ' new' : ''\}"/);
  assert.match(stories, /if \(!me\) me = st\.author;/);
  assert.match(stories, /if \(f\.status === 200 && f\.j && Array\.isArray\(f\.j\.people\)\)/);
  assert.match(html, /stories\.js\?v=20261224-fix1/);
});

test('City Legend badge does not collide with fixed map .legend class', () => {
  const titles = fs.readFileSync(path.join(ROOT, 'titles.js'), 'utf8');
  assert.doesNotMatch(titles, /\.nvt-pill\.legend\b/);
  assert.doesNotMatch(titles, /' legend'/);
  assert.match(titles, /\.nvt-pill\.nvt-legend\b/);
  assert.match(titles, /' nvt-legend'/);
});

test('Wallet cards act as buttons with top-right see-more text buttons removed', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const wallet = fs.readFileSync(path.join(ROOT, 'wallet.js'), 'utf8');
  assert.doesNotMatch(html, /<span class="more">All (?:tickets|XP|discounts and rewards)<\/span>/);
  assert.match(wallet, /\.wlh \.more\{display:none!important\}/);
  assert.match(wallet, /a\.classList\.add\('wl-btn'\)/);
  assert.match(wallet, /a\.setAttribute\('role',\s*'button'\)/);
});

test('Tag friends checkbox stays a 22px circle instead of stretching across the row', () => {
  assert.match(stories, /\.ig-friend-row>span:first-child\{flex:1;min-width:0\}/);
  assert.match(stories, /\.ig-friend-row \.ig-friend-chk\{[^}]*width:22px;height:22px;[^}]*border-radius:50%[^}]*flex:0 0 22px/);
  assert.match(stories, /\.ig-friend-row\[aria-pressed=true\] \.ig-friend-chk\{background:var\(--red,#ff1238\)/);
});
