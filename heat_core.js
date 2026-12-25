/* Calibrated Atlas heat: combines fresh live/upcoming events with high-percentile
   popular-area place hotspots so genuine hotspots glow red without flooding
   ordinary neighborhoods or showing expired/ended events. */
(function (root) {
  'use strict';

  var ASSUMED_EVENT_MS = 180 * 60 * 1000;
  var UPCOMING_HORIZON_MS = 6 * 60 * 60 * 1000;
  var POPULAR_MIN_REVIEWS = 75;
  var POPULAR_TOP_PERCENTILE = 0.85;
  var POPULAR_CLUSTER_RADIUS_KM = 0.45;
  var POPULAR_MAX_POINTS = 250;
  var POPULAR_WEIGHT_MIN = 0.16;
  var POPULAR_WEIGHT_MAX = 0.52;
  var INACTIVE_STATUS_RE = /cancel|postpon|resched|ended|past/i;

  function clamp(value, lo, hi) {
    return value < lo ? lo : value > hi ? hi : value;
  }

  function validCoords(lon, lat) {
    return (
      typeof lon === 'number' &&
      typeof lat === 'number' &&
      Number.isFinite(lon) &&
      Number.isFinite(lat) &&
      Math.abs(lon) <= 180 &&
      Math.abs(lat) <= 90
    );
  }

  /**
   * Strict expiration and status guard for event heat points.
   * Returns { weight, state: 'live' | 'upcoming' } or null if expired/invalid.
   */
  function classifyEventHeat(item, nowMs) {
    if (!item || item.type !== 'event' || !item.id) return null;
    if (!validCoords(item.longitude, item.latitude)) return null;
    if (INACTIVE_STATUS_RE.test(item.status || '')) return null;

    var now = Number.isFinite(nowMs) ? nowMs : Date.now();
    var startMs = item.start_at ? Date.parse(item.start_at) : NaN;
    var endMs = item.end_at ? Date.parse(item.end_at) : NaN;

    var effectiveEndMs;
    if (Number.isFinite(endMs)) {
      effectiveEndMs = endMs;
    } else if (Number.isFinite(startMs)) {
      var durMin = Number(item.duration_minutes);
      var durMs = Number.isFinite(durMin) && durMin > 0 ? durMin * 60000 : ASSUMED_EVENT_MS;
      effectiveEndMs = startMs + durMs;
    } else {
      return null;
    }

    // Strict guard: never draw ended or expired events.
    if (effectiveEndMs <= now) return null;

    if (!Number.isFinite(startMs) || startMs <= now) {
      return { weight: 1.0, state: 'live' };
    }

    var untilStartMs = startMs - now;
    if (untilStartMs > UPCOMING_HORIZON_MS) return null;

    var upcomingWeight = 0.75 - 0.30 * (untilStartMs / UPCOMING_HORIZON_MS);
    return { weight: Math.round(upcomingWeight * 1000) / 1000, state: 'upcoming' };
  }

  function approxKm(lat1, lon1, lat2, lon2) {
    var dLat = (lat2 - lat1) * 111.32;
    var dLon = (lon2 - lon1) * 111.32 * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
    return Math.hypot(dLat, dLon);
  }

  /* The server's events (GET /api/explore?type=event) made ready for the map: one list for the pins, the search and the glow, in the
     order they start, so a show stands on the map once. The server gives the clock on the poster (starts_local, no zone);
     instant(local) turns it into a moment in ms, and each row gets start_at and end_at (review, 24 Dec 2026: the glow waited for a
     start_at the server never sends, so no event ever glowed).
     Left out: cancelled and postponed shows, ones with no title or no place on the map, and ones with no hour yet, which the server
     gives as midnight. An end more than RUN_MAX_MS after the start is a run of days whose hours are not known: it is not used.
     A show is often listed twice, under two names for one venue ("Toyota Center - TX", "Toyota Center"), one of them up to 5 km from
     the building. The listing with the fuller street address is the one on the building, so that one is kept. */
  var RUN_MAX_MS = 12 * 60 * 60 * 1000;
  var CALLED_OFF_RE = /cancel|postpon|ended|past/i;

  function plainWords(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f'`\u2018\u2019]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // "1510 Polk St" and "1510 Polk St, Houston, TX 77002" are the same door: its number and the street's first word
  function doorOf(address) {
    var w = plainWords(address).split(' ');
    return /^\d/.test(w[0]) && w[1] ? w[0] + ' ' + w[1] : '';
  }

  function holdsWords(a, b) {
    var x = plainWords(a).split(' ').filter(Boolean), y = plainWords(b).split(' ').filter(Boolean);
    var few = x.length <= y.length ? x : y, many = few === x ? y : x;
    return few.length > 0 && few.every(function (w) { return many.indexOf(w) >= 0; });
  }

  // two rows with one title and one start: the same show, or two that only share them (a New Year's Eve party at two bars)?
  function sameShow(a, b) {
    var ta = String(a.ticket_url || '').split('?')[0], tb = String(b.ticket_url || '').split('?')[0], da = doorOf(a.address);
    return (ta !== '' && ta === tb) || (da !== '' && da === doorOf(b.address)) || holdsWords(a.venue_name, b.venue_name) ||
      approxKm(a.latitude, a.longitude, b.latitude, b.longitude) < 0.3;
  }

  function addressRank(row) {
    return (doorOf(row.address) ? 1000 : 0) + String(row.address || '').length;
  }

  function readyEvents(rows, instant) {
    var ids = new Set(), shows = new Map(), out = [];
    (rows || []).forEach(function (row) {
      if (!row || row.type !== 'event' || !row.id || ids.has(row.id)) return;
      ids.add(row.id);
      var start = instant(row.starts_local);
      if (!row.title || !Number.isFinite(start) || /T00:00(:00)?$/.test(row.starts_local) || !validCoords(row.longitude, row.latitude) || CALLED_OFF_RE.test(row.status || '')) return;
      var end = instant(row.ends_local), item = Object.assign({}, row, {
        start_at: new Date(start).toISOString(),
        end_at: end > start && end - start <= RUN_MAX_MS ? new Date(end).toISOString() : null
      });
      var key = plainWords(row.title) + '|' + start, same = shows.get(key) || [];
      var i = same.findIndex(function (other) { return sameShow(other, item); });
      if (i < 0) { same.push(item); shows.set(key, same); return; }
      var other = same[i], keep = addressRank(item) > addressRank(other) ? item : other, drop = keep === item ? other : item;
      ['end_at', 'price_text', 'image_url', 'ticket_url'].forEach(function (k) { if (!keep[k]) keep[k] = drop[k]; });
      same[i] = keep;
    });
    shows.forEach(function (same) { out.push.apply(out, same); });
    return out.sort(function (a, b) { return a.start_at < b.start_at ? -1 : a.start_at > b.start_at ? 1 : 0; });
  }

  function percentile(sortedAsc, q) {
    if (!sortedAsc.length) return 0;
    var idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.floor(q * (sortedAsc.length - 1))));
    return sortedAsc[idx];
  }

  /**
   * Selects only top-percentile, high-review places in the active market and
   * weights them by popularity + local cluster density, clamped below live events.
   */
  function computePopularPlaceHotspots(placeFeatures, market, selectedCats, allCats, opts) {
    if (!Array.isArray(placeFeatures) || !placeFeatures.length) return [];
    var options = opts || {};
    var minReviews = Number.isFinite(options.minReviews) ? options.minReviews : POPULAR_MIN_REVIEWS;
    var topPercentile = Number.isFinite(options.topPercentile) ? options.topPercentile : POPULAR_TOP_PERCENTILE;
    var maxPoints = Number.isFinite(options.maxPoints) ? options.maxPoints : POPULAR_MAX_POINTS;
    var clusterRadiusKm = Number.isFinite(options.clusterRadiusKm)
      ? options.clusterRadiusKm
      : POPULAR_CLUSTER_RADIUS_KM;

    var allScores = [];
    var candidates = [];

    for (var i = 0; i < placeFeatures.length; i++) {
      var f = placeFeatures[i];
      if (!f || !f.geometry || !Array.isArray(f.geometry.coordinates)) continue;
      var p = f.properties;
      if (!p) continue;
      if (market && p.m !== market) continue;
      if (!allCats && selectedCats && !selectedCats.has(p.c)) continue;

      var lon = f.geometry.coordinates[0];
      var lat = f.geometry.coordinates[1];
      if (!validCoords(lon, lat)) continue;

      var reviews = Number(p.r) || 0;
      if (reviews <= 0) continue;

      var rating = Number(p.ra != null ? p.ra : p.s) || 0;
      var ratingFactor = rating > 0 ? clamp(rating / 4.3, 0.5, 1.2) : 0.85;
      var score = ratingFactor * Math.log1p(reviews);
      allScores.push(score);

      if (reviews >= minReviews) {
        candidates.push({ lon: lon, lat: lat, score: score, reviews: reviews, category: p.c });
      }
    }

    if (!candidates.length || !allScores.length) return [];

    allScores.sort(function (a, b) { return a - b; });
    var threshold = percentile(allScores, topPercentile);

    var hotspots = candidates
      .filter(function (c) { return c.score >= threshold; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, maxPoints);

    if (!hotspots.length) return [];

    var maxScore = hotspots[0].score;
    var span = Math.max(1e-6, maxScore - threshold);
    var features = [];

    for (var j = 0; j < hotspots.length; j++) {
      var h = hotspots[j];
      var neighbors = 0;
      for (var k = 0; k < hotspots.length; k++) {
        if (j === k) continue;
        if (approxKm(h.lat, h.lon, hotspots[k].lat, hotspots[k].lon) <= clusterRadiusKm) {
          neighbors++;
          if (neighbors >= 4) break;
        }
      }
      var clusterFactor = neighbors > 0 ? Math.min(1, 0.58 + 0.14 * Math.min(neighbors, 3)) : 0.45;
      var norm = clamp((h.score - threshold) / span, 0, 1);
      var rawWeight = POPULAR_WEIGHT_MIN + norm * (POPULAR_WEIGHT_MAX - POPULAR_WEIGHT_MIN) * clusterFactor;
      var weight = Math.round(clamp(rawWeight, POPULAR_WEIGHT_MIN, POPULAR_WEIGHT_MAX) * 1000) / 1000;

      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [h.lon, h.lat] },
        properties: { w: weight, kind: 'popular', c: h.category }
      });
    }

    return features;
  }

  /**
   * Computes calibrated Global-mode hotspots from live market summary rows
   * ([slug, placeCount, lat, lon]) so Globe zoom shows real major-market glow
   * immediately even before per-city places load.
   */
  function computeGlobalMarketHotspots(markets) {
    if (!Array.isArray(markets) || !markets.length) return [];
    var rows = [];
    var maxLog = 0;
    for (var i = 0; i < markets.length; i++) {
      var m = markets[i];
      if (!m) continue;
      var slug = Array.isArray(m) ? m[0] : m.slug;
      var count = Number(Array.isArray(m) ? m[1] : m.place_count) || 0;
      var lat = Number(Array.isArray(m) ? m[2] : m.lat);
      var lon = Number(Array.isArray(m) ? m[3] : (m.lng !== undefined ? m.lng : m.lon));
      if (!validCoords(lon, lat) || count <= 0) continue;
      var score = Math.log1p(count);
      if (score > maxLog) maxLog = score;
      rows.push({ slug: slug, lon: lon, lat: lat, score: score, count: count });
    }
    if (!rows.length || maxLog <= 0) return [];

    var features = [];
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      var norm = clamp(r.score / maxLog, 0, 1);
      var weight = Math.round((0.36 + 0.59 * norm) * 1000) / 1000;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
        properties: { w: weight, kind: 'market', market: r.slug || '' }
      });
    }
    return features;
  }

  /**
   * Builds the combined GeoJSON FeatureCollection for the Atlas `heat` layer.
   */
  function buildAtlasHeatData(params) {
    var opts = params || {};
    var eventRows = Array.isArray(opts.eventRows) ? opts.eventRows : [];
    var placeFeatures = Array.isArray(opts.placeFeatures) ? opts.placeFeatures : [];
    var markets = Array.isArray(opts.markets) ? opts.markets : [];
    var selectedCats = opts.selectedCats || null;
    var allCats = opts.allCats !== undefined ? !!opts.allCats : true;
    var nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
    var market = opts.market || null;

    var uniqueEvents = new Map();
    for (var i = 0; i < eventRows.length; i++) {
      var item = eventRows[i];
      if (!item || (!allCats && selectedCats && !selectedCats.has(item.primary_category))) continue;
      var classified = classifyEventHeat(item, nowMs);
      if (!classified) continue;

      var prev = uniqueEvents.get(item.id);
      if (!prev || classified.weight > prev.properties.w) {
        uniqueEvents.set(item.id, {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [item.longitude, item.latitude] },
          properties: { w: classified.weight, kind: 'event', state: classified.state }
        });
      }
    }

    var popularFeatures = market
      ? computePopularPlaceHotspots(placeFeatures, market, selectedCats, allCats, opts.popularOptions)
      : computeGlobalMarketHotspots(markets);

    return {
      type: 'FeatureCollection',
      features: Array.from(uniqueEvents.values()).concat(popularFeatures)
    };
  }

  var api = {
    ASSUMED_EVENT_MS: ASSUMED_EVENT_MS,
    UPCOMING_HORIZON_MS: UPCOMING_HORIZON_MS,
    POPULAR_MIN_REVIEWS: POPULAR_MIN_REVIEWS,
    POPULAR_TOP_PERCENTILE: POPULAR_TOP_PERCENTILE,
    POPULAR_WEIGHT_MIN: POPULAR_WEIGHT_MIN,
    POPULAR_WEIGHT_MAX: POPULAR_WEIGHT_MAX,
    readyEvents: readyEvents,
    classifyEventHeat: classifyEventHeat,
    computePopularPlaceHotspots: computePopularPlaceHotspots,
    computeGlobalMarketHotspots: computeGlobalMarketHotspots,
    buildAtlasHeatData: buildAtlasHeatData
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NAVI_HEAT = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
