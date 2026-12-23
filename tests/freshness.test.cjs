const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateFreshness, referralStateLabel } = require('../freshness_core.js');

const NOW = Date.parse('2026-12-22T18:00:00Z');

test('fresh place fact returns Updated date label', () => {
  const res = evaluateFreshness('2026-12-20T12:00:00Z', 'place', NOW);
  assert.equal(res.fresh, true);
  assert.equal(res.stale, false);
  assert.equal(res.label, 'Updated 2026-12-20');
});

test('33-day-old place fact decays to stale / unverified', () => {
  const res = evaluateFreshness('2026-11-19T12:00:00Z', 'place', NOW);
  assert.equal(res.fresh, false);
  assert.equal(res.stale, true);
  assert.match(res.label, /Stale.*2026-11-19.*unverified/);
});

test('missing timestamp is labeled unverified', () => {
  const res = evaluateFreshness(null, 'weather', NOW);
  assert.equal(res.fresh, false);
  assert.match(res.label, /Unverified/);
});

test('exhausted referral slots explain honestly what happens next', () => {
  const txt = referralStateLabel(3, 3);
  assert.match(txt, /All 3 referral slots used/);
  assert.match(txt, /no additional free weeks/);
  assert.equal(referralStateLabel(1, 3), '2 of 3 referral slots remaining.');
});
