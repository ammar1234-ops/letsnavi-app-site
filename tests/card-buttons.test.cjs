// A place's card: Directions, Website, Photos, Check in, then Save (Ammar, 26 Dec 2026: "Move check in to the right, and make the button red.")
// Photos (moments_more.js) and Check in (wallet.js) are added separately, in any order, and the actions (listing.js) can come last.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('Photos goes in front of Check in, and the actions in front of both', () => {
  assert.match(read('moments_more.js'), /const at = row\.querySelector\(':scope > \[data-wck\]'\) \|\| row\.querySelector\(':scope > \.lsave'\)/);
  assert.match(read('wallet.js'), /const at = row\.querySelector\('\.lsave'\); if \(at\) at\.before\(b\)/);
  assert.match(read('listing.js'), /const at=row\.querySelector\('\[data-nvgal\],\[data-wck\],\.lsave'\)/);
});

test('Check in is the app\'s own red in dark and light', () => {
  assert.match(read('index.html'), /html\[data-theme\] \.lbtns button\[data-wck\]\{background:var\(--accent\) !important/);
});
