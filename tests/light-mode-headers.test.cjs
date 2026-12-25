'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('light mode sticky top headers and page canvases never use grey #f6f6f8', () => {
  const indexHtml = read('index.html');
  const profileJs = read('profile_social.js');
  const badgesJs = read('badges.js');
  const storiesJs = read('stories.js');
  const conciergeJs = read('concierge.js');

  // 1. Community sticky header (.cmbar) must be solid white in light mode, never #f6f6f8
  assert.doesNotMatch(
    indexHtml,
    /html\[data-theme=light\]\s*\.cmbar\s*\{[^}]*background\s*:\s*#f6f6f8/i,
    '.cmbar must never use #f6f6f8 in light mode'
  );
  assert.match(
    indexHtml,
    /html\[data-theme=light\]\s*\.cmbar\s*\{[^}]*background\s*:\s*#ffffff/i,
    '.cmbar must explicitly use #ffffff in light mode'
  );

  // 2. Centralized light-mode header guard in index.html must enforce #ffffff !important on all sticky page headers
  assert.match(
    indexHtml,
    /html\[data-theme=light\]\s+body\s+\.cmbar\s*,\s*html\[data-theme=light\]\s+body\s+\.pfstop\s*,\s*html\[data-theme=light\]\s+body\s+\.nvw-tbar\s*\{\s*background\s*:\s*#ffffff\s*!important\s*\}/i,
    'Centralized light-mode guard for .cmbar, .pfstop, and .nvw-tbar must enforce #ffffff !important'
  );

  // 3. Profile sticky header (.pfstop) must be white in light mode, never #f6f6f8
  assert.doesNotMatch(
    profileJs,
    /html\[data-theme=light\]\s*\.pfstop\s*\{[^}]*background\s*:\s*#f6f6f8/i,
    '.pfstop must never use #f6f6f8 in light mode'
  );
  assert.match(
    profileJs,
    /html\[data-theme=light\]\s*\.pfstop\s*\{[^}]*background\s*:\s*#fff(?:fff)?/i,
    '.pfstop must use #fff/#ffffff in light mode'
  );

  // 4. Badge tiles must be white in light mode, never #f6f6f8 (the wallet's own title bar went when titles became earned badges)
  assert.doesNotMatch(
    badgesJs,
    /html\[data-theme=light\]\s*\.nvb-tile\s*\{[^}]*background\s*:\s*#f6f6f8/i,
    '.nvb-tile must never use #f6f6f8 in light mode'
  );
  assert.match(
    badgesJs,
    /html\[data-theme=light\]\s*\.nvb-tile[^{]*\{[^}]*background\s*:\s*#fff(?:fff)?/i,
    '.nvb-tile must use #fff/#ffffff in light mode'
  );

  // 5. Status-bar safe-area ::before strip & full-page canvases must enforce #ffffff !important in light mode
  assert.match(
    indexHtml,
    /html\.in-app\[data-theme=light\]\s+body\.pageopen::before\s*,\s*html\.in-app\[data-theme=light\]\s+body\.askopen::before\s*\{\s*background\s*:\s*#ffffff\s*!important\s*\}/i,
    'in-app pageopen/askopen ::before strip must enforce #ffffff !important in light mode'
  );
  assert.match(
    indexHtml,
    /html\[data-theme=light\]\s+body\s+\.page\s*,\s*html\[data-theme=light\]\s+body\s+\.pfsheet\s*,\s*html\[data-theme=light\]\s+body\s+\.listsheet\s*\{\s*background\s*:\s*#ffffff\s*!important/i,
    'Full-screen page canvases must enforce #ffffff !important in light mode'
  );

  // 6. Avatar rings sitting on white Community/Profile canvas must use #ffffff, not #f6f6f8
  for (const sel of ['.nst-av', '.nst-plus', '.pfsav .pfscam']) {
    const escaped = sel.replace('.', '\\.');
    assert.doesNotMatch(
      storiesJs,
      new RegExp(`html\\[data-theme=light\\]\\s*${escaped}[^}]*#f6f6f8`, 'i'),
      `${sel} ring on white canvas must not use #f6f6f8 in light mode`
    );
  }

  // 7. NAVI concierge panel background must stay #ffffff in light mode
  assert.match(
    conciergeJs,
    /html\[data-theme=light\]\s*#askPanel\s*\{[^}]*--cc-bg\s*:\s*#ffffff/i,
    'NAVI #askPanel --cc-bg must be #ffffff in light mode'
  );
});
