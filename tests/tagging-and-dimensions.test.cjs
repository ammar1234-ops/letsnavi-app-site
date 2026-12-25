'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('post composer locks dimensions to 3:4 and removes dimension/aspect-ratio editing UI', () => {
  const stories = read('stories.js');
  assert.equal(stories.includes('ig-ratios'), false, 'aspect ratio switcher must be removed');
  assert.equal(stories.includes('data-ratio'), false, 'data-ratio buttons must be removed');
  assert.match(stories, /const ratio = '3\/4';/);
  assert.match(stories, /const RATIO_NUM = 0\.75;/);
  // a photo is 3:4; an Orbit (a video) keeps the shape it was filmed in (24 Dec 2026)
  assert.match(stories, /style="aspect-ratio:\$\{isVid && vidRatio \? vidRatio\.toFixed\(4\) : '3\/4'\}"/);
});

test('post composer supports tagging friends via picker sheet and @mentions and submits tagged UUIDs', () => {
  const stories = read('stories.js');
  assert.match(stories, /data-tag-friends1/);
  assert.match(stories, /data-tag-friends2/);
  assert.match(stories, /pickFriends/);
  assert.match(stories, /req\('\/api\/friends'\)/);
  assert.match(stories, /fd\.append\('tagged',\s*Array\.from\(taggedPeople\.keys\(\)\)\.join\(','\)\)/);
  assert.match(stories, /NAVI_PEOPLE\.attachMentions/);
});

test('tagged users see tag notifications in Profile Tagged tab with Accept and Remove actions', () => {
  const profile = read('profile_social.js');
  const momentsMore = read('moments_more.js');
  assert.match(profile, /pfsPendingTags/);
  assert.match(profile, /tab === 'tagged'\s*\?\s*get\('\/api\/notifications\?limit=50'\)/);
  assert.match(profile, /n\.kind === 'tag'/);
  assert.match(profile, /\/tags\/me\/accept/);
  assert.match(profile, /\/tags\/me['`]/);
  assert.match(momentsMore, /function tagNotices/);
  assert.match(momentsMore, /\/tags\/me\/accept/);
});
