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
  assert.equal(new Set(T.all.map(t => t.slug)).size, 100);
  assert.equal(T.bySlug('morning-walker').title, 'Morning Walker');
});

test('a badge is drawn only when it was earned, and says its level', () => {
  const T = loadTitles();
  const html = T.badge({ slug: 'city-legend', title: 'City Legend', level: 3, level_name: 'Elite' });
  assert.ok(html.includes('nvt-pill') && html.includes('City Legend') && html.includes('Elite') && html.includes('nvt-legend'));
  assert.ok(!T.badge({ slug: 'city-legend', level: 1, level_name: 'Rookie' }).includes('nvt-legend'));
  assert.equal(T.badge(null), '');
  assert.equal(T.badge({ slug: 'made-up', title: 'Made up' }), '');
  assert.equal(T.badge({ name: 'someone', rank: 1, places_explored: 30 }), '');
});

test('a club badge shows the club\u2019s own name, made safe', () => {
  const html = loadTitles().badge({ slug: 'club-1a2b', title: '<b>Run</b> Club', level: 1, level_name: 'Rookie' });
  assert.ok(html.includes('&lt;b&gt;Run&lt;/b&gt; Club') && html.includes('Rookie'));
});
