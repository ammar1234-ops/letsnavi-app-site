const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadTitles() {
  const code = fs.readFileSync(path.join(__dirname, '..', 'titles.js'), 'utf8');
  const styleEl = { textContent: '' };
  const window = {
    document: {
      head: { appendChild() {} },
      createElement() { return styleEl; },
    },
    localStorage: {
      _m: new Map(),
      getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
      setItem(k, v) { this._m.set(k, String(v)); },
      removeItem(k) { this._m.delete(k); },
    },
  };
  window.window = window;
  vm.runInNewContext(code, { ...window, console });
  return window.NAVI_TITLES;
}

test('master list has all 100 lifestyle titles across 10 categories with animations', () => {
  const T = loadTitles();
  assert.equal(T.categories.length, 10);
  assert.equal(T.all.length, 100);
  const seen = new Set();
  for (const item of T.all) {
    assert.ok(item.title && item.desc && item.anim && item.svg.includes('<svg'));
    assert.ok(!seen.has(item.title), `Duplicate title: ${item.title}`);
    seen.add(item.title);
  }
  const html = T.badge({ name: 'ammar', rank: 1, places_explored: 30 });
  assert.ok(html.includes('nvt-pill') && html.includes('City Legend') && html.includes('legend'));
});
