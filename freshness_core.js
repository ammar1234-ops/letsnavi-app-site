/* LETSNAVI LN5 — Fact Freshness & Honest Stale-Decay Helper.
   Pure JS module (browser: window.NAVI_FRESHNESS, Node: module.exports).
   Any fact older than its class threshold is marked stale & labeled honestly
   so stale data never masquerades as live verified truth. */
(function (root) {
  'use strict';

  const MAX_AGE_MS = {
    place: 30 * 86400 * 1000,   // 30 days
    hours: 14 * 86400 * 1000,   // 14 days
    event: 6 * 3600 * 1000,     // 6 hours
    weather: 2 * 3600 * 1000,   // 2 hours
    dietary: 60 * 86400 * 1000, // 60 days (explicit sourced facts only)
  };

  function evaluateFreshness(isoTimestamp, kind, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const maxAge = MAX_AGE_MS[kind] || MAX_AGE_MS.place;
    if (!isoTimestamp) {
      return { fresh: false, stale: true, label: 'Unverified (no timestamp)', ageHours: null };
    }
    const ts = Date.parse(isoTimestamp);
    if (isNaN(ts)) {
      return { fresh: false, stale: true, label: 'Unverified (invalid timestamp)', ageHours: null };
    }
    const ageMs = Math.max(0, now - ts);
    const ageHours = Math.round((ageMs / 3600000) * 10) / 10;
    const dateLabel = new Date(ts).toISOString().slice(0, 10);
    if (ageMs > maxAge) {
      return { fresh: false, stale: true, label: `Stale · last updated ${dateLabel} (unverified)`, ageHours };
    }
    return { fresh: true, stale: false, label: `Updated ${dateLabel}`, ageHours };
  }

  function referralStateLabel(used, limit) {
    const u = Math.max(0, Number(used) || 0);
    const lim = Math.max(0, Number(limit) || 0);
    const left = Math.max(0, lim - u);
    if (lim > 0 && left === 0) {
      return `All ${lim} referral slots used. Your existing bonus time stays active; no additional free weeks can be claimed from this code.`;
    }
    return `${left} of ${lim} referral slots remaining.`;
  }

  const API = { MAX_AGE_MS, evaluateFreshness, referralStateLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.NAVI_FRESHNESS = API;
})(typeof window !== 'undefined' ? window : null);
