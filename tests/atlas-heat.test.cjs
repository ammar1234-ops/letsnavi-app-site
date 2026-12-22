const { test } = require('node:test');
const assert = require('node:assert/strict');
const heat = require('../heat_core.js');

const NOW = Date.parse('2026-12-22T20:00:00Z');

function makeEvent(overrides) {
  return Object.assign(
    {
      type: 'event',
      id: 'ev-1',
      title: 'Live Concert',
      primary_category: 'Music',
      latitude: 30.2672,
      longitude: -97.7431,
      status: 'scheduled',
      start_at: '2026-12-22T19:00:00Z',
      end_at: '2026-12-22T22:00:00Z',
    },
    overrides
  );
}

function makePlace(id, lon, lat, reviews, rating = 4.6, market = 'austin-tx', cat = 'Food and Drink') {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: { i: id, m: market, c: cat, r: reviews, s: rating },
  };
}

test('expired events with past end_at or stale start_at without end_at are strictly excluded', () => {
  assert.equal(
    heat.classifyEventHeat(makeEvent({ id: 'past-end', end_at: '2026-12-22T19:59:00Z' }), NOW),
    null
  );
  // 5-month-old event with null end_at (matches stale DB rows)
  assert.equal(
    heat.classifyEventHeat(makeEvent({ id: 'stale-null-end', start_at: '2026-07-17T19:00:00Z', end_at: null }), NOW),
    null
  );
  // 4 hours ago with default 180m duration -> ended 1h ago
  assert.equal(
    heat.classifyEventHeat(makeEvent({ id: 'ended-default', start_at: '2026-12-22T16:00:00Z', end_at: null }), NOW),
    null
  );
  // Cancelled / postponed
  assert.equal(heat.classifyEventHeat(makeEvent({ status: 'cancelled' }), NOW), null);
  assert.equal(heat.classifyEventHeat(makeEvent({ status: 'postponed' }), NOW), null);
});

test('live and imminent upcoming events are weighted cleanly and far-future events are excluded', () => {
  const live = heat.classifyEventHeat(makeEvent({ id: 'live-1' }), NOW);
  assert.deepEqual(live, { weight: 1.0, state: 'live' });

  const upcoming2h = heat.classifyEventHeat(
    makeEvent({
      id: 'soon-1',
      start_at: '2026-12-22T22:00:00Z',
      end_at: '2026-12-23T01:00:00Z',
    }),
    NOW
  );
  assert.ok(upcoming2h && upcoming2h.state === 'upcoming');
  assert.ok(upcoming2h.weight >= 0.45 && upcoming2h.weight < 1.0);

  const nextWeek = heat.classifyEventHeat(
    makeEvent({
      id: 'later-1',
      start_at: '2026-12-29T20:00:00Z',
      end_at: '2026-12-29T23:00:00Z',
    }),
    NOW
  );
  assert.equal(nextWeek, null);
});

test('popular place hotspots only include top-percentile high-review places and clamp below live events', () => {
  const places = [];
  // 20 ordinary places with 10-45 reviews (should never turn red)
  for (let i = 0; i < 20; i++) {
    places.push(makePlace(i, -97.70 - i * 0.01, 30.20 + i * 0.005, 10 + i * 2, 4.2));
  }
  // 3 clustered downtown hotspots with high reviews
  places.push(makePlace(101, -97.7430, 30.2670, 1800, 4.8));
  places.push(makePlace(102, -97.7435, 30.2674, 1500, 4.7));
  places.push(makePlace(103, -97.7425, 30.2668, 1200, 4.6));
  // 1 isolated high-review place far away
  places.push(makePlace(104, -97.8500, 30.3800, 1500, 4.7));
  // Other market place (must be ignored)
  places.push(makePlace(201, -95.3698, 29.7604, 5000, 4.9, 'houston-tx'));

  const hotspots = heat.computePopularPlaceHotspots(places, 'austin-tx', null, true);
  assert.ok(hotspots.length >= 3 && hotspots.length <= 4);
  for (const f of hotspots) {
    assert.equal(f.properties.kind, 'popular');
    assert.ok(f.properties.w >= heat.POPULAR_WEIGHT_MIN && f.properties.w <= heat.POPULAR_WEIGHT_MAX);
  }
  // Clustered venue should weigh more than equally-reviewed isolated venue
  const clustered = hotspots.find((f) => Math.abs(f.geometry.coordinates[0] - -97.7435) < 1e-6);
  const isolated = hotspots.find((f) => Math.abs(f.geometry.coordinates[0] - -97.85) < 1e-6);
  assert.ok(clustered && isolated);
  assert.ok(clustered.properties.w > isolated.properties.w);
});

test('buildAtlasHeatData blends valid events and calibrated hotspots while respecting category filters', () => {
  const events = [
    makeEvent({ id: 'live-1', primary_category: 'Music' }),
    // Duplicate id with lower weight should not overwrite live weight
    makeEvent({ id: 'live-1', primary_category: 'Music', start_at: '2026-12-22T22:00:00Z', end_at: '2026-12-23T01:00:00Z' }),
    makeEvent({ id: 'expired-1', primary_category: 'Music', end_at: '2026-12-22T18:00:00Z' }),
  ];
  const places = [];
  for (let i = 0; i < 20; i++) {
    places.push(makePlace(i, -97.70 - i * 0.01, 30.20, 15, 4.1, 'austin-tx', 'Food and Drink'));
  }
  places.push(makePlace(101, -97.7430, 30.2670, 2000, 4.8, 'austin-tx', 'Food and Drink'));
  places.push(makePlace(102, -97.7432, 30.2671, 1800, 4.7, 'austin-tx', 'Food and Drink'));

  const all = heat.buildAtlasHeatData({
    eventRows: events,
    placeFeatures: places,
    market: 'austin-tx',
    selectedCats: new Set(['Music', 'Food and Drink']),
    allCats: true,
    nowMs: NOW,
  });
  const evPts = all.features.filter((f) => f.properties.kind === 'event');
  const popPts = all.features.filter((f) => f.properties.kind === 'popular');
  assert.equal(evPts.length, 1);
  assert.equal(evPts[0].properties.w, 1.0);
  assert.equal(popPts.length, 2);

  // Filter to Music only -> popular Food and Drink hotspots drop out, Music event remains
  const musicOnly = heat.buildAtlasHeatData({
    eventRows: events,
    placeFeatures: places,
    market: 'austin-tx',
    selectedCats: new Set(['Music']),
    allCats: false,
    nowMs: NOW,
  });
  assert.equal(musicOnly.features.length, 1);
  assert.equal(musicOnly.features[0].properties.kind, 'event');
});

test('buildAtlasHeatData emits calibrated market hotspots in Global mode (market = null)', () => {
  const markets = [
    ['new-york-ny', 97881, 40.7363, -73.9819],
    ['houston-tx', 31792, 29.7698, -95.4289],
    ['breckenridge-co', 1295, 39.5404, -106.0465],
  ];
  const globalHeat = heat.buildAtlasHeatData({
    eventRows: [],
    placeFeatures: [],
    markets,
    market: null,
    nowMs: NOW,
  });
  assert.equal(globalHeat.features.length, 3);
  const byMarket = new Map(globalHeat.features.map((f) => [f.properties.market, f]));
  assert.equal(byMarket.get('new-york-ny').properties.kind, 'market');
  assert.ok(byMarket.get('new-york-ny').properties.w > byMarket.get('houston-tx').properties.w);
  assert.ok(byMarket.get('houston-tx').properties.w > byMarket.get('breckenridge-co').properties.w);
  assert.ok(byMarket.get('breckenridge-co').properties.w >= 0.36);
});
