const test = require('node:test');
const assert = require('node:assert/strict');
const { applyFilters, dedupeWithLog, rankSearch, computeCounts } = require('../explore_filters.js');

const SAMPLE = [
  { id: '1', name: 'Menil Collection', address: '1533 Sul Ross St', lat: 29.737, lng: -95.398, category: 'Museum', rating: 4.8, distanceKm: 2.1, priceMax: 0, openNow: true, dietaryTiers: {} },
  { id: '2', name: 'Menil Collection', address: '1533 Sul Ross St', lat: 29.737, lng: -95.398, category: 'Museum', rating: 4.8, distanceKm: 2.1, priceMax: 0, openNow: true, dietaryTiers: {} },
  { id: '3', name: 'Halal Grill', address: '100 Main St', lat: 29.760, lng: -95.360, category: 'Food', rating: 4.6, distanceKm: 1.0, priceMax: 18, openNow: true, dietaryTiers: { halal: 'certified' } },
  { id: '4', name: 'Mystery Bistro', address: '200 Westheimer Rd', lat: 29.744, lng: -95.390, category: 'Food', rating: 4.7, distanceKm: 1.5, priceMax: null, openNow: true, dietaryTiers: { halal: 'unknown' } },
  { id: '5', name: 'Walmart', address: '111 Yale St', lat: 29.770, lng: -95.400, category: 'Shopping', rating: 3.9, distanceKm: 3.0, priceMax: 20, openNow: true, dietaryTiers: {} },
  { id: '6', name: 'Walmart', address: '2727 Dunvale Rd', lat: 29.736, lng: -95.510, category: 'Shopping', rating: 3.8, distanceKm: 8.5, priceMax: 20, openNow: true, dietaryTiers: {} },
];

test('filter halal + open now + price cap excludes unknown dietary and missing price', () => {
  const out = applyFilters(SAMPLE, { dietary: 'halal', openNow: true, maxPrice: 25 });
  assert.deepEqual(out.map(x => x.id), ['3']);
});

test('dedupe merges exact duplicates with reversible log while keeping distinct branches', () => {
  const res = dedupeWithLog(SAMPLE);
  assert.equal(res.items.length, 5);
  assert.equal(res.mergeLog.length, 1);
  assert.equal(res.mergeLog[0].keptId, '1');
  assert.equal(res.mergeLog[0].mergedId, '2');
  assert.equal(res.mergeLog[0].reversible, true);
});

test('fuzzy search ranks misspelled landmark first', () => {
  const deduped = dedupeWithLog(SAMPLE).items;
  const ranked = rankSearch(deduped, 'menil colection');
  assert.equal(ranked[0].name, 'Menil Collection');
});

test('single count source of truth labels scope consistently', () => {
  const filtered = applyFilters(SAMPLE, { freeNoCover: true });
  const counts = computeCounts(SAMPLE, filtered, 'Houston');
  assert.equal(counts.total, 6);
  assert.equal(counts.shown, 2);
  assert.equal(counts.label, 'Showing 2 of 6 (Houston)');
});
