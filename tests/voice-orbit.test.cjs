'use strict';
/* 24 Dec 2026: voice messages (voice.js), the plus at the top left, Orbits, and no errands in a planned day. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const T = require('../tour_core.js');

function voice({ ua = 'Mozilla/5.0', app, mic = true } = {}) {
  const el = () => ({ style: {}, set textContent(v) {}, appendChild() {} });
  const window = { MediaRecorder: mic ? function () {} : undefined, LetsNaviApp: app };
  vm.runInNewContext(read('voice.js'), { window, navigator: { userAgent: ua, mediaDevices: mic ? { getUserMedia() {} } : undefined }, document: { createElement: el, head: el() }, Math, String, Array });
  return window.NAVI_VOICE;
}
const IPHONE = 'Mozilla/5.0 (iPhone) LetsNaviApp/1';

test('the mic is never offered in an iPhone app that has no microphone permission: asking would close the app', () => {
  assert.equal(voice({ ua: IPHONE, app: { version: '1.0.0', can: ['geo'] } }).canRecord(), false);
  assert.equal(voice({ ua: IPHONE }).canRecord(), false, 'the app has not said its version yet');
  assert.equal(voice({ ua: IPHONE, app: { can: ['geo'] } }).canRecord(), false);
  for (const version of ['1.0.1', '1.0.2', '1.1', '2.0.0']) assert.equal(voice({ ua: IPHONE, app: { version, can: [] } }).canRecord(), true, version);
  assert.equal(voice({ ua: IPHONE, app: { version: '1.0.0', can: ['mic'] } }).canRecord(), true);
  assert.equal(voice().canRecord(), true);
  assert.equal(voice({ mic: false }).canRecord(), false);
});

/* Anyone can type the words of a voice message, so an address that is not our own storage would tell its owner who listened. */
test('only a real voice message plays, and only from our own storage', () => {
  const V = voice();
  const ours = 'https://cdn.letsnavi.com/messages/voice-0b1c2d3e-0000-4000-8000-000000000001.m4a';
  assert.deepEqual({ ...V.parse(`[[voice:7:${ours}]]`) }, { secs: 7, url: ours });
  assert.deepEqual({ ...V.parse('[[voice:7:/api/conversations/c1/messages/m1/voice?sig=a-b_c]]') }, { secs: 7, url: '/api/conversations/c1/messages/m1/voice?sig=a-b_c' });
  for (const bad of ['hello', '[[voice:7:javascript:alert(1)]]', '[[voice:7:http://x.test/a]]', '[[voice:7://x.test/a]]', '[[voice:x:https://a.test/b]]', 'say [[voice:7:https://a.test/b]]', '[[voice:7:https://a.test/messages/voice-1.m4a]]',
    '[[voice:7:https://cdn.letsnavi.com.a.test/messages/voice-1.m4a]]', '[[voice:7:https://cdn.letsnavi.com/messages/voice-/../../x]]', '[[voice:7:/api/auth/logout]]', null]) assert.equal(V.parse(bad), null, String(bad));
  const h = V.bubble({ secs: 65, url: 'https://a.test/"><img>' });
  assert.ok(!h.includes('"><img>') && h.includes('1:05') && h.includes('aria-label="Play voice message"'));
});

test('leaving a conversation closes the mic and stops playback', () => {
  assert.match(read('social.js'), /NAVI_VOICE\.stopAll\(\); if \(voice\) voice\.close\(\)/);
});

test('Profile and Community each have a plus at the top left that opens Create, story up or not', () => {
  assert.match(read('profile_social.js'), /<div class="pfstop"><span class="pfstl"><button type="button" class="pfgear pfnew" data-topnew aria-label="Create">/);
  assert.match(read('social.js'), /insertAdjacentHTML\('afterbegin', `<button type="button" class="nvs-ib nvs-new" data-new aria-label="Create">/);
  const s = read('stories.js');
  assert.match(s, /const create = \(\) => shareMenu\(\[\], \['experience', 'orbit', 'story'\]\)/);
  assert.match(s, /An Orbit is a video\. To share a photo, make a post\./);
  assert.match(read('profile_social.js'), /data-t="orbits"/);
  assert.match(read('follows.js'), /data-t="orbits"/);
});

test('voice.js loads before social.js', () => { const h = read('index.html'); assert.ok(h.indexOf('src="voice.js?') > 0 && h.indexOf('src="voice.js?') < h.indexOf('src="social.js?')); });

test('a planned day leaves out supermarkets, salons and other errands, and keeps markets worth a visit', () => {
  for (const [n, t] of [['H-E-B', 'supermarket'], ['HEB', ''], ['Fiesta', 'commercial.supermarket'], ['Lovely Nails', ''], ['Glow', 'beauty salon'], ['Spec’s', 'Liquor store'], ['Sam’s Club', '']]) assert.equal(T.isErrand(n, t), true, n);
  for (const [n, t] of [['Traders Village', 'Flea market'], ['Urban Harvest', "Farmers' market"], ['Macy’s', 'department store'], ['Hebrew Cafe', 'cafe'], ['Snail Bar', 'wine bar'], ['The Galleria', 'mall']]) assert.equal(T.isErrand(n, t), false, n);
  assert.match(read('index.html'), /T\.isErrand\(p\.n,d\.pt\)/);
});
