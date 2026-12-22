/* LETSNAVI LN4 — Explore Filters, Reversible Dedupe, Fuzzy Ranking, and Single Count Source of Truth.
   Pure JS module (works in browser via window.NAVI_EXPLORE_FILTERS and in Node via module.exports). */
(function (root) {
  'use strict';

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  function applyFilters(items, f) {
    const opts = f || {};
    return (items || []).filter(it => {
      if (opts.openNow && it.openNow !== true) return false;
      if (opts.freeNoCover && !(it.priceMax === 0 || it.freeNoCover === true)) return false;
      if (opts.maxPrice != null) {
        // Strict: unverified price never passes a hard maxPrice cap.
        if (it.priceMax == null || it.priceMax > opts.maxPrice) return false;
      }
      if (opts.maxDistanceKm != null) {
        if (it.distanceKm == null || it.distanceKm > opts.maxDistanceKm) return false;
      }
      if (opts.minRating != null) {
        if (it.rating == null || it.rating < opts.minRating) return false;
      }
      if (opts.dietary) {
        const tiers = it.dietaryTiers || {};
        const tier = tiers[opts.dietary];
        // Evidence tier required: certified or kitchen_reported; unknown/missing excluded.
        if (!tier || tier === 'unknown') return false;
      }
      return true;
    });
  }

  function dedupeWithLog(items) {
    const seen = new Map();
    const kept = [];
    const mergeLog = [];
    for (const it of items || []) {
      const nameKey = norm(it.name || it.title);
      const addrKey = norm(it.address || '');
      const lat = typeof it.lat === 'number' ? Math.round(it.lat * 1000) / 1000 : '';
      const lng = typeof it.lng === 'number' ? Math.round(it.lng * 1000) / 1000 : '';
      const key = addrKey ? `${nameKey}|${addrKey}` : `${nameKey}|${lat},${lng}`;
      if (!seen.has(key)) {
        seen.set(key, it);
        kept.push(it);
      } else {
        const primary = seen.get(key);
        mergeLog.push({
          keptId: primary.id,
          mergedId: it.id,
          key,
          reason: addrKey ? 'same_name_and_address' : 'same_name_and_coords',
          reversible: true,
        });
      }
    }
    return { items: kept, mergeLog };
  }

  function rankSearch(items, query) {
    const q = norm(query);
    if (!q) return (items || []).slice();
    const qTokens = q.split(' ').filter(Boolean);
    return (items || [])
      .map(it => {
        const n = norm(it.name || it.title);
        const exact = n === q ? 100 : 0;
        const prefix = n.startsWith(q) ? 70 : 0;
        const contains = n.includes(q) ? 45 : 0;
        const dist = levenshtein(q, n.slice(0, Math.max(q.length + 4, n.length)));
        const maxLen = Math.max(q.length, 1);
        const fuzzy = dist <= Math.ceil(maxLen * 0.35) ? Math.max(0, 40 - dist * 5) : 0;
        const tokenHits = qTokens.filter(tok => n.includes(tok) || norm(it.category).includes(tok)).length * 15;
        const ratingScore = (typeof it.rating === 'number' ? it.rating : 0) * 1.5;
        const distPenalty = typeof it.distanceKm === 'number' ? Math.min(10, it.distanceKm * 0.4) : 0;
        return { it, score: exact + prefix + contains + fuzzy + tokenHits + ratingScore - distPenalty };
      })
      .sort((a, b) => b.score - a.score)
      .map(x => x.it);
  }

  function computeCounts(allItems, filteredItems, scopeLabel) {
    const total = Array.isArray(allItems) ? allItems.length : 0;
    const shown = Array.isArray(filteredItems) ? filteredItems.length : 0;
    return {
      scope: scopeLabel || 'city',
      total,
      shown,
      label: `Showing ${shown} of ${total} (${scopeLabel || 'city'})`,
    };
  }

  const API = { applyFilters, dedupeWithLog, rankSearch, computeCounts, levenshtein };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.NAVI_EXPLORE_FILTERS = API;
})(typeof window !== 'undefined' ? window : null);
