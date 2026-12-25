'use strict';
/* The app review, 24 Dec 2026 (Ammar: "Test the entire app for bugs. For speed, load speed."). Each fix has its own checks here; the
   page's own code runs in a small vm with stand-in people and places. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + from.length); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const plain = v => JSON.parse(JSON.stringify(v));
const html = read('index.html');
const box = o => { const s = new Map(Object.entries(o || {})); return { getItem: k => s.has(k) ? s.get(k) : null, setItem: (k, v) => s.set(k, String(v)), removeItem: k => s.delete(k), all: () => Object.fromEntries(s) }; };

/* ---- 1. The greeting uses the person's own name */
function greeting(store) {
  const said = [];
  const env = { console, Date, localStorage: box(store), cbOwner: '', welcomeRun: 0, title: t => String(t).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), nice: () => 'HOUSTON', TZ: { 'houston-tx': 'America/Chicago' },
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), cbSay: (owner, meta, words) => said.push(words) };
  vm.createContext(env);
  vm.runInContext(cut(html, 'function greetName(){', 'function greetLine(){') + cut(html, 'function welcome(m){', 'function hideWelcome(){') + "welcome('houston-tx')", env);
  return said[0].replace(/<[^>]+>/g, '');
}
const profile = me => ({ 'atlas.signedin': '1', 'atlas.profCache.v1': JSON.stringify({ me }) });

test('a member is greeted by the name on their profile', () => {
  assert.match(greeting(profile({ id: '1', username: 'sam_1', display_name: 'Sam Stone' })), /^Hello Sam Stone, it’s \d/);
});
test('a guest, a member with no name yet and an unread profile are greeted without a name, never as Guest', () => {
  for (const store of [{}, profile({ id: '1', username: 'sam_1', display_name: null }), { 'atlas.signedin': '1' }, { 'atlas.signedin': '1', 'atlas.profCache.v1': '{' },
    { 'atlas.profCache.v1': JSON.stringify({ me: { display_name: 'Sam Stone' } }) }]) {
    const words = greeting(store);
    assert.match(words, /^Hello, it’s \d/); assert.doesNotMatch(words, /Guest|Sam|undefined|null/);
  }
});
test('a name is shown as words, never run as markup', () => {
  assert.match(greeting(profile({ display_name: '<img src=x onerror=alert(1)>' })), /^Hello &lt;img src=x onerror=alert\(1\)&gt;, /);
});
