/* One sign-in state for the whole page (5 Dec 2026, ammar_hq/work/app_paths_2026-12-05/PROPOSALS.md AT-01, AT-05, AT-09).
   The page keeps "signed in" as localStorage atlas.signedin, written from many files. Every change to it, from any of them, now:
   - tells this page at once with a "navi:auth" event (detail {signedIn, why}), so Profile, Settings, Wallet and Community redraw
     right after a sign in or out in this same tab (AT-01; the "storage" event they used only fires in other tabs);
   - on a sign-out or an account delete, removes what this browser kept for that account (saves, plans, NAVI history, bookings),
     so the next person on a shared phone or browser never sees it and it is never copied into their account (AT-05);
   - tells the iPhone app {type:"signout"} when the page stops being signed in, so the app drops its saved sign-in too (PH-03).
   And one rule for an expired or dead session (AT-09): any 401 from LETSNAVI's own /api while the page thinks it is signed in turns
   the whole page back to guest. Sign-in, sign-up, password and delete answers are left out: there a 401 means a wrong password. */
(function () {
  'use strict';
  const SIGNED = 'atlas.signedin';
  // What this browser keeps for the person signed in. Display choices (theme, map, unit, home city) stay: they are the device's.
  const ACCOUNT_KEYS = ['atlas.saved', 'atlas.saved.account', 'atlas.plans', 'atlas.asks', 'atlas.sessions', 'atlas.naviplans',
    'atlas.polldrafts', 'atlas.bookings', 'atlas.bookings.pending', 'atlas.bookings.planned', 'atlas.savedOpen', 'atlas.passport',
    // unposted drafts with their pictures, liked stories, and the name and posts on Profile (review of 26 Dec 2026: the next person found them)
    'atlas.postDrafts.v1', 'atlas.storyLikes.v1', 'atlas.profCache.v1'];
  // The person's things stay only for these two: they come back when the same person signs in again. Any other sign-out, also one that
  // gives no reason (the iPhone app takes the mark away itself, often before the page can say why), is a real one.
  const KEEPS = ['expired', 'reset'];
  // a 401 from these is about the password typed, not the session
  const NOT_SESSION = /^\/api\/auth\/(login|register|logout|password(\/|$)|account$|referral$|verify\/)/;
  const store = () => { try { return window.localStorage; } catch (e) { return null; } };
  const rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
  const isIn = () => { const s = store(); try { return !!s && rawGet.call(s, SIGNED) === '1'; } catch (e) { return false; } };
  let why = null; // the reason given by out() for the change being made now

  function tellApp() {
    try { if (window.LetsNaviNative) window.LetsNaviNative.postMessage(JSON.stringify({ type: 'signout' })); } catch (e) {}
  }
  function forget() {
    const s = store(); if (!s) return;
    for (const k of ACCOUNT_KEYS) { try { s.removeItem(k); } catch (e) {} }
  }
  function changed(on) {
    const w = why; why = null;
    const forgot = !on && !KEEPS.includes(w);
    if (!on) { if (forgot) forget(); tellApp(); }
    try { window.dispatchEvent(new CustomEvent('navi:auth', { detail: { signedIn: on, forgot, why: w || (on ? 'signin' : 'signout') } })); } catch (e) {}
    // app.letsnavi.com is for members only (APR-000526): once nobody is signed in, the page goes back to the sign-up gateway. Sign out
    // and delete reach the server before the flag goes, so the gateway finds no session and stays.
    // In the iPhone app (Ammar, 12 Dec 2026) anyone who downloads it may use the map at once, signed in or not, so signing out keeps them
    // on the map as a guest; only the web goes back to the gateway.
    const inApp = /LetsNaviApp\//.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    if (!on && !inApp) { try { setTimeout(() => { try { location.replace('/gate/'); } catch (e) {} }, 600); } catch (e) {} }
  }
  // Every write of the flag, whoever makes it, is seen here (the page writes it from navi_api, settings, account_more, tickets).
  Storage.prototype.setItem = function (k, v) {
    if (this !== store() || k !== SIGNED) return rawSet.apply(this, arguments);
    const was = isIn(), out = rawSet.apply(this, arguments);
    if (!was && isIn()) changed(true);
    return out;
  };
  Storage.prototype.removeItem = function (k) {
    if (this !== store() || k !== SIGNED) return rawRemove.apply(this, arguments);
    const was = isIn(), out = rawRemove.apply(this, arguments);
    if (was) changed(false); else why = null;
    return out;
  };
  /* Sign out on purpose (why "signout"), after deleting the account ("delete"), or because the server said the session is over
     ("expired": the person's things stay, they are theirs and come back when they sign in again). */
  function out(reason) { why = reason || 'signout'; const s = store(); try { if (s) s.removeItem(SIGNED); else why = null; } catch (e) { why = null; } }

  /* AT-09: a 401 from LETSNAVI's own API (this host, or api.letsnavi.com from the iPhone app) while signed in ends the session. */
  function sessionEnded(url, status) {
    if (status !== 401 || !isIn()) return false;
    let u = null; try { u = new URL(url, location.href); } catch (e) { return false; }
    const own = u.host === location.host || /(^|\.)letsnavi\.com$/.test(u.hostname);
    return own && /^\/api\//.test(u.pathname) && !NOT_SESSION.test(u.pathname);
  }
  const realFetch = window.fetch;
  if (typeof realFetch === 'function') {
    window.fetch = function (input, init) {
      const p = realFetch.apply(this, arguments);
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || String(input || '');
        p.then(r => { if (r && sessionEnded(url, r.status)) out('expired'); }).catch(() => {});
      } catch (e) {}
      return p;
    };
  }
  /* AT-18: a guest's pages (Profile, Settings) ask the server who is signed in once per visit, not on every open, and make no
     account-only call when nobody is. A browser whose cookie still works without the flag (signed in on another LETSNAVI page) is
     found by this one check, and Profile and Settings show its account as they did before; the flag is left as it is, so a sign-out
     whose logout did not reach the server is not undone. After a sign-out the answer is known: nobody. */
  let checked = null;
  function check() {
    if (isIn()) return Promise.resolve(true);
    if (!checked) checked = window.fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(r => r.status === 200 ? r.json().then(j => !!(j && j.id)).catch(() => false) : false).catch(() => false);
    return checked;
  }
  window.addEventListener('navi:auth', e => { checked = Promise.resolve(!!(e.detail && e.detail.signedIn)); });
  // the visit's one check is made as the page opens, so opening Profile or Settings later asks nothing more
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => check()); else check();
  window.NAVI_AUTH = { signedIn: isIn, out, check, sessionEnded, ACCOUNT_KEYS };
})();
