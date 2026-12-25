// Messages in glass (24 Dec 2026): the size, edge and shadow of the Explore buttons, deep red for mine, readable everywhere.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const social = read('social.js'), voice = read('voice.js'), tokens = read('look/tokens.css'), index = read('index.html');
const dark = tokens.slice(0, tokens.indexOf('html[data-theme="light"]')), light = tokens.slice(tokens.indexOf('html[data-theme="light"]'));
const token = (css, name) => { const m = css.match(new RegExp(`--nv-${name}: ([^;]+);`)); return m && m[1]; };

test('a message has the size of an Explore button', () => {
  const rule = social.match(/\n\s*\.nvs-b\{([^}]*)\}/)[1];
  assert.match(rule, /min-height:44px/);
  assert.match(rule, /padding:11\.5px 16px/);       // 11.5 + 21 + 11.5 = 44
  assert.match(rule, /border-radius:22px/);
  assert.match(rule, /box-shadow:var\(--nv-shadow-glass\)/);
  assert.match(index, /#metroBtn\{[^}]*height:44px;padding:0 16px/);
});

test('mine is red glass, never the flat red', () => {
  assert.match(social, /\.nvs-b\.me,\.nvs-chat button\[type=submit\]\{background:var\(--nv-msg-mine\)/);
  assert.doesNotMatch(social, /\.nvs-b\.me\{[^}]*background:var\(--red/);
  assert.match(voice, /\.nvv-send\{[^}]*var\(--nv-msg-mine\)/);
  assert.match(social, /class="nvs-write nvs-chat"/);
});

test('the glass has its colours in dark and in light', () => {
  for (const n of ['msg-mine', 'msg-mine-light', 'msg-mine-edge', 'msg-theirs', 'msg-theirs-light', 'msg-theirs-edge', 'msg-theirs-text']) assert.ok(token(dark, n), n);
  for (const n of ['msg-mine-edge', 'msg-theirs', 'msg-theirs-light', 'msg-theirs-edge', 'msg-theirs-text']) assert.ok(token(light, n), 'light ' + n);
});

test('white words stay readable on the red glass', () => {
  const body = [...token(dark, 'msg-mine').matchAll(/linear-gradient\(180deg, rgba\((\d+), (\d+), (\d+), ([\d.]+)\), rgba\((\d+), (\d+), (\d+), ([\d.]+)\)\)/g)][0].slice(1).map(Number);
  const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, L = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  for (const page of [[5, 5, 6], [246, 246, 248]]) for (const i of [0, 4]) {
    const c = [0, 1, 2].map(k => body[i + k] * body[i + 3] + page[k] * (1 - body[i + 3]));
    assert.ok(1.05 / (L(c) + 0.05) >= 4.5, `${c.map(Math.round)}`);
  }
});

test('a voice message is one round pill and reactions stay on the screen', () => {
  assert.match(social, /\.nvs-b\.nvs-voice\{padding:4px 16px 4px 4px;border-radius:999px\}/);
  assert.match(social, /isVoice && vm && !imgUrl \? ' nvs-voice'/);
  assert.match(social, /\.nvs-b\.me \.nvs-rx-chips\{justify-content:flex-end\}/);
});
