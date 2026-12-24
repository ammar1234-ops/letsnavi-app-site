/* Wallet, complete (Ammar, 27 Nov 2026: "Build all the missing features now"). On the same backend as the app's own Wallet:
   - Tickets: GET /api/tickets, and a ticket's door code (GET /api/tickets/{id}/code, a QR that changes every 30 seconds).
     In the iPhone app the shell catches [data-ln-native="tickets"] and opens its own tickets screen; on the web this page draws them.
   - Rewards: GET /api/rewards?market= (what XP buys), redeem with a confirm step (POST /api/redemptions, one Idempotency-Key per
     confirm), and the codes already redeemed (GET /api/redemptions). OFF since 5 Dec 2026 (REWARDS_ON below): Apple turned down
     iPhone Build 40 under guideline 3.1.1 because codes unlocked discounts, and Ammar said "just leave xp for only the leaderboard like
     a game for now". Off, nothing here asks /api/rewards or /api/redemptions, no page or row leads to them, and XP is worded as a
     score, never as something to spend. The code is kept whole so the one flag brings it back.
   - XP and badges: GET /api/points (balance, places explored, badges, recent activity), in Wallet and Community.
   - City leaderboard: GET /api/leaderboard?market=&season=, the caller's rank in `me`; GET /api/leaderboard/me says whether they hide.
   - Quests: GET /api/quests?market= (organic, sponsored and chains, with the caller's progress).
   - Check in: a button on a place's card. Two location samples 90 seconds apart (POST /api/checkins, then /{id}/complete), or the
     six-letter code shown at the place (POST /api/checkins/venue-code). The server decides; this page only sends what the device says.
   Built in its own file; index.html's Wallet markup is filled in at runtime. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const S = () => window.NAVI_SOCIAL || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { S().needSignIn ? S().needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const said = t => { try { S().said ? S().said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  const okS = s => s >= 200 && s < 300;
  const num = n => (+n || 0).toLocaleString('en-US');
  const xp = n => `${num(n)} XP`;
  const market = () => { try { return typeof cityOf === 'function' ? cityOf() : 'houston-tx'; } catch (e) { return 'houston-tx'; } };
  const cityName = m => { try { return title(nice(m)); } catch (e) { return String(m || '').split('-').slice(0, -1).join(' ').replace(/\b\w/g, c => c.toUpperCase()) || 'your city'; } };
  const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const day = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: t.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  const utcDay = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }; // seasons are UTC months
  const newKey = () => 'web-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  /* One random id for this browser, so the server can group accounts that share a device. Not a fingerprint. */
  const deviceId = () => { try { let d = localStorage.getItem('atlas.device'); if (!d) { d = newKey(); localStorage.setItem('atlas.device', d); } return d; } catch (e) { return undefined; } };
  /* The shell's own tickets screen, when the iPhone app has one. */
  /* Rewards, redemption codes and spending XP: on only when index.html sets window.NAVI_REWARDS_ON to true (see the top of this file).
     The same flag hides guest passes (account_more.js) and index.html's [data-rewards] rows. */
  const REWARDS_ON = window.NAVI_REWARDS_ON === true;
  const nativeTickets = () => !!(window.LetsNaviApp && (!Array.isArray(LetsNaviApp.can) || LetsNaviApp.can.indexOf('tickets') >= 0));

  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const detail = (r, fb) => {
    const d = r && r.j && r.j.detail;
    if (typeof d === 'string' && d) return d;
    if (Array.isArray(d) && d[0] && d[0].msg) return String(d[0].msg).replace(/^Value error, /, '');
    return r && r.status === 0 ? 'LETSNAVI can’t be reached right now. Try again in a moment.' : fb;
  };
  /* Reads are kept for 20 seconds, so Wallet, Community and the pages over them do not ask twice; a write clears what it changed. */
  const kept = new Map();
  const get = (path, ttl = 20000) => { const k = kept.get(path); if (k && Date.now() - k.at < ttl) return k.p;
    const p = api(path).then(r => { if (r.status === 0 || r.status >= 500) kept.delete(path); return r; }); kept.set(path, { at: Date.now(), p }); return p; };
  const forget = (...pre) => { [...kept.keys()].forEach(k => { if (pre.some(x => k.startsWith(x))) kept.delete(k); }); };

  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const PIN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
  .nvw{padding:6px 16px 28px;max-width:560px;margin:0 auto;box-sizing:border-box}
  .nvw .pfsec{margin:22px 0 8px}
  .nvw .pfblock.rows>button.pfgo{padding-top:10px;padding-bottom:10px;gap:12px}
  .nvw .pfgo>span:first-child,.nvw .pfrow>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
  .nvw .pfgo small,.nvw .pfrow small{display:block;margin-top:3px;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.35}
  .nvw .pfrow{gap:12px;padding-top:10px;padding-bottom:10px;border-bottom:1px solid #222}
  .nvw .pfblock>.pfrow:last-child{border-bottom:0}
  .nvw .pfgo .v,.nvw .pfrow .v{flex:none;max-width:42%;text-align:right;font-family:var(--pixel);font-size:12px;color:var(--red,#ff1238);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvw .v.dim{color:var(--muted,#9b9ba1)}
  .nvw .pfnote{margin:10px 2px 0}
  .nvw .nvs-empty{padding:26px 10px}
  .nvw-hero{display:flex;align-items:center;gap:16px;padding:16px;border:1px solid #141417;background:#09090b;border-radius:16px;margin-top:10px}
  .nvw-hero .ring{width:84px;height:84px}
  .nvw-hero .ring b{font-size:22px}
  .nvw-hero>div:last-child{flex:1;min-width:0}
  .nvw-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
  .nvw-stats>div{border:1px solid #141417;background:#09090b;border-radius:16px;padding:12px 10px;min-width:0}
  .nvw-stats b{display:block;font-family:var(--pixel);font-size:17px;color:#fff;overflow:hidden;text-overflow:ellipsis}
  .nvw-stats span{display:block;margin-top:4px;font-size:12px;color:var(--muted,#9b9ba1);line-height:1.3}
  .nvw-badges{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .nvw-badge{border:1px solid #141417;background:#09090b;border-radius:16px;padding:12px 8px;text-align:center;min-width:0}
  .nvw-badge i{display:grid;place-items:center;width:40px;height:40px;margin:0 auto 8px;border-radius:50%;border:2px solid #222;color:#6c6c72;font-style:normal;font-family:var(--pixel);font-size:12px;box-sizing:border-box}
  .nvw-badge.on i{border-color:var(--red,#ff1238);color:var(--red,#ff1238)}
  .nvw-badge b{display:block;font-size:13px;color:#ececee;overflow-wrap:anywhere}
  .nvw-badge small{display:block;margin-top:3px;font-size:11px;color:var(--muted,#9b9ba1)}
  .nvw-badge:not(.on) b{color:#9b9ba1}
  .nvw-head{margin:14px 0 0}
  .nvw-head h3{margin:0;font:700 20px/1.25 var(--mono,"Roboto Mono",monospace);color:#fff;overflow-wrap:anywhere}
  .nvw-head p{margin:6px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
  .nvw-qr{display:block;width:min(240px,100%);aspect-ratio:1;margin:18px auto 0;padding:12px;border-radius:16px;background:#fff;box-sizing:border-box}
  .nvw-qr svg{display:block;width:100%;height:100%}
  .nvw-qrwrap{position:relative;width:min(264px,100%);margin:18px auto 0;padding:12px;box-sizing:border-box}
  .nvw-qrwrap .nvw-qr{width:100%;margin:0}
  .nvw-ring{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
  .nvw-ring path{fill:none;stroke-width:1.6}
  .nvw-ring .bg{stroke:#222}
  .nvw-ring .fg{stroke:var(--red,#ff1238);stroke-linecap:round;stroke-dasharray:100 100;transition:stroke-dasharray .25s linear}
  @media (prefers-reduced-motion:reduce){.nvw-ring .fg{transition:none}}
  html[data-theme=light] .nvw-ring .bg{stroke:#e4e5ea}
  .nvw-code{margin:14px auto 0;text-align:center;font-family:var(--pixel);font-size:24px;letter-spacing:.2em;color:#fff;overflow-wrap:anywhere}
  .nvw-code.big{padding:18px 10px;border:1.5px dashed var(--red,#ff1238);border-radius:16px;margin-top:16px}
  .nvw-left{margin-top:6px;text-align:center;font-size:13px;color:var(--muted,#9b9ba1)}
  .nvw .plgo{margin-top:16px}
  .nvw .plseg{margin-top:12px}
  .nvw-err{margin:10px 2px 0;color:var(--red,#ff1238);font-size:14px;min-height:1em}
  .nvw-lb{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #222;font-size:14px;color:#ececee}
  .nvw-lb:last-child{border-bottom:0}
  .nvw-lb .r{flex:none;width:34px;font-family:var(--pixel);font-size:12px;color:var(--muted,#9b9ba1)}
  .nvw-lb.top1 .r{color:#ff1238;text-shadow:0 0 10px rgba(255,18,56,.45)}
  .nvw-lb.top2 .r{color:#e5e7eb}
  .nvw-lb.top3 .r{color:#f59e0b}
  .nvw-lb .n{flex:1;min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .nvw-lb .n .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
  .nvw-lb .c{flex:none;font-family:var(--pixel);font-size:12px;color:var(--muted,#9b9ba1)}
  .nvw-lb.me .nm,.nvw-lb.me .r{color:var(--red,#ff1238);font-weight:700}
  .nvw-tbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:12px 14px;border-radius:16px;border:1px solid #141417;background:#09090b}
  .nvw-tbar button{flex:none;height:34px;padding:0 12px;border-radius:999px;border:1px solid #2a2c33;background:transparent;color:inherit;font:600 13px Inter,sans-serif;cursor:pointer}
  .nvw-key{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}
  .nvw-key>div{display:flex;align-items:center;gap:8px;padding:10px;border-radius:12px;border:1px solid #141417;background:#09090b;min-width:0}
  .nvw-key small{display:block;color:var(--muted,#9b9ba1);font-size:11px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .nvw-alltitles{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
  html[data-theme=light] .nvw-key>div{background:#fff;border-color:#e4e5ea}
  html[data-theme=light] .nvw-tbar{background:#fff;border-color:#e4e5ea}
  html[data-theme=light] .nvw-tbar button{border-color:#d6d7dd}
  .nvw-hero .ring{box-shadow:0 0 20px rgba(255,18,56,.18);animation:nvw-ringglow 3s ease-in-out infinite}
  @keyframes nvw-ringglow{50%{box-shadow:0 0 28px rgba(255,18,56,.34)}}
  @media (prefers-reduced-motion:reduce){.nvw-hero .ring{animation:none}}
  .nvw-pro{flex:none;margin-left:6px;padding:2px 6px;border-radius:6px;background:rgba(255,18,56,.14);color:var(--red,#ff1238);font-size:11px;font-weight:700;vertical-align:1px}
  .nvw-ck{padding:16px 18px 20px}
  .nvw-ck h3{margin:0;font:700 17px/1.3 var(--mono,"Roboto Mono",monospace);overflow-wrap:anywhere}
  .nvw-ck p{margin:8px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5}
  .nvw-ck .bar{margin-top:14px}
  .nvw-ck .bar i{transition:width 1s linear}
  .nvw-ck .plgo{margin-top:14px}
  .nvw-ck .nvw-link,.nvw .nvw-link{display:block;margin:14px auto 0;padding:6px;border:0;background:transparent;color:var(--muted,#9b9ba1);font:600 14px var(--mono,"Roboto Mono",monospace);text-decoration:underline;cursor:pointer}
  .nvw-ck input{display:block;width:100%;box-sizing:border-box;margin-top:14px;height:54px;border-radius:16px;border:1px solid #2a2c33;background:#09090b;color:#fff;text-align:center;font-family:var(--pixel);font-size:24px;letter-spacing:.3em;text-transform:uppercase;outline:none}
  .nvw-ck input:focus{border-color:var(--red,#ff1238)}
  /* Wallet's own cards: rows like the quest rows, as buttons */
  html body .wl .wlrow{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:10px 0;border:0;border-bottom:1px solid #222;border-radius:0;background:transparent;color:#ececee;font:inherit;font-size:14px;line-height:1.35;text-align:left;cursor:pointer;box-shadow:none;min-height:0;height:auto;margin:0}
  html body .wl .wlrow>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
  html body .wl .wlrow small{display:block;margin-top:2px;color:#9b9ba1;font-size:12px}
  html body .wl .wlrow>span.v{flex:none;font-family:var(--pixel);font-size:12px;color:var(--red);white-space:nowrap}
  html body .wl .wlrow>span.v.dim{color:#9b9ba1}
  html body .wl .wlrow.me>span:first-child{color:var(--red)}
  html body .wl .wlrow:last-child{border-bottom:0}
  .wl .nvw-slot:empty{display:none}
  .wl .nvw-slot{margin-top:8px}
  .wl .nvw-slot .faint{display:block;margin-top:8px}
  .wl .nvw-qbar{height:4px;border-radius:2px;background:#222;margin-top:6px;overflow:hidden}
  .wl .nvw-qbar i{display:block;height:100%;background:var(--red)}
  .wlh .more{display:none!important}
  article.wl.wl-btn{cursor:pointer;transition:transform .12s ease,border-color .15s ease}
  article.wl.wl-btn:active{transform:scale(.99)}
  article.wl.wl-btn:focus-visible{outline:2px solid var(--red,#ff1238);outline-offset:2px}
  html[data-theme=light] .nvw-hero,html[data-theme=light] .nvw-stats>div,html[data-theme=light] .nvw-badge{background:#fff;border-color:#e4e5ea}
  html[data-theme=light] .nvw-stats b,html[data-theme=light] .nvw-head h3,html[data-theme=light] .nvw-code{color:#111216}
  html[data-theme=light] .nvw-badge b{color:#2b2d36}
  html[data-theme=light] .nvw-badge:not(.on) b{color:#6a6c78}
  html[data-theme=light] .nvw-badge i{border-color:#e4e5ea;color:#9b9ba1}
  html[data-theme=light] .nvw-badge.on i{border-color:var(--red,#ff1238);color:var(--red,#ff1238)}
  html[data-theme=light] .nvw .pfrow{border-bottom-color:#e4e5ea}
  html[data-theme=light] .nvw-lb{border-bottom-color:#e4e5ea;color:#2b2d36}
  html[data-theme=light] .nvw-lb.me .n,html[data-theme=light] .nvw-lb.me .r{color:var(--red-text,var(--red,#ff1238))}
  html[data-theme=light] .nvw-ck input{background:#fff;border-color:#d6d7dd;color:#111216}
  html[data-theme=light] body .wl .wlrow{border-bottom-color:#e4e5ea;color:#2b2d36}
  html[data-theme=light] body .wl .wlrow small{color:#6a6c78}
  html[data-theme=light] body .wl .wlrow>span.v{color:var(--red-text,var(--red))}
  html[data-theme=light] body .wl .wlrow>span.v.dim{color:#6a6c78}
  html[data-theme=light] .wl .nvw-qbar{background:#e4e5ea}
  html[data-theme=light] .nvw .v.dim,html[data-theme=light] .nvw-lb .c,html[data-theme=light] .nvw-lb .r{color:#6a6c78}`;
  document.head.appendChild(css);

  /* ---- a full-screen page over the app, as follows.js and premium.js draw them */
  function layer(name) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', name); el.dataset.nvw = '1';
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(name)}</h2></div><div class="nvs-scroll"><div class="nvw"><div class="nvs-empty">Loading…</div></div></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); clearTimeout(el._t); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet') && [...document.querySelectorAll('.nvs-layer')].pop() === el) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvw'), close, live: () => el.isConnected };
  }
  /* A sheet from the bottom (social.js), or a page when that has not loaded. */
  function sheet(name) {
    if (S().sheet) { const s = S().sheet(name); const box = document.createElement('div'); box.className = 'nvw-ck'; s.el.appendChild(box); return { el: s.el, body: box, close: s.close, live: () => s.el.isConnected }; }
    const L = layer(name); L.body.className = 'nvw nvw-ck'; return L;
  }
  const signedOutPage = (L, what) => {
    L.body.innerHTML = `<div class="nvs-empty"><b>Sign in to see ${esc(what)}</b>Your wallet keeps what you buy, claim and earn around the city.</div><button type="button" class="plgo" data-in>Sign in</button>`;
    L.body.querySelector('[data-in]').addEventListener('click', () => { L.close(); needSignIn(); });
  };

  /* ================= QR: drawn with qrcode-generator, loaded the first time a ticket opens ================= */
  let qrLoad = null;
  const loadQr = () => qrLoad || (qrLoad = new Promise((ok, no) => {
    if (window.qrcode) { ok(window.qrcode); return; }
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.async = true;
    s.onload = () => window.qrcode ? ok(window.qrcode) : no(new Error('qr')); s.onerror = () => { qrLoad = null; no(new Error('qr')); };
    document.head.appendChild(s);
  }));
  function qrSvg(q, text) {
    const g = q(0, 'M'); g.addData(text); g.make();
    const n = g.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (g.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Ticket QR code"><path fill="#000" d="${d}"/></svg>`;
  }

  /* The countdown ring: a rounded square just outside the QR's white card, drawn from the top middle, clockwise. */
  const RING = 'M50 1.5H88.5A10 10 0 0 1 98.5 11.5V88.5A10 10 0 0 1 88.5 98.5H11.5A10 10 0 0 1 1.5 88.5V11.5A10 10 0 0 1 11.5 1.5Z';

  /* ================= Tickets ================= */
  const TSTATUS = { valid: 'Ready', used: 'Used', void: 'Cancelled' };
  const upcoming = t => t.status === 'valid' && new Date(t.event_start_at).getTime() > Date.now() - 6 * 3600e3;
  async function openTickets() {
    if (nativeTickets()) return; // the iPhone app opens its own screen
    if (!signedIn()) { needSignIn(); return; }
    const L = layer('Tickets');
    const r = await get('/api/tickets'); if (!L.live()) return;
    if (r.status === 401) { signedOutPage(L, 'your tickets'); return; }
    if (!okS(r.status) || !r.j) { L.body.innerHTML = `<div class="nvs-empty">${esc(detail(r, 'Your tickets did not load. Try again.'))}</div>`; return; }
    const all = (r.j && r.j.items) || [], soon = all.filter(upcoming), past = all.filter(t => !upcoming(t));
    const row = t => `<button type="button" class="pfgo" data-t="${esc(t.id)}"><span><b>${esc(t.event_title)}</b><small>${esc([when(t.event_start_at), t.venue_name].filter(Boolean).join(' · '))}</small><small>${esc(t.ticket_type_name)}</small></span><span class="v${t.status === 'valid' ? '' : ' dim'}">${esc(TSTATUS[t.status] || t.status)}</span></button>`;
    L.body.innerHTML = !all.length
      ? '<div class="nvs-empty">' + NAVI_FOLK.html('tickets') + '<b>No tickets yet</b>Tickets you buy or claim for events will appear here. Find events on the map and tap Get tickets.</div>'
      : `${soon.length ? `<h3 class="pfsec">Coming up</h3><div class="pfblock rows">${soon.map(row).join('')}</div>` : ''}
         ${past.length ? `<h3 class="pfsec">Past and used</h3><div class="pfblock rows">${past.map(row).join('')}</div>` : ''}
         <p class="pfnote">Show the code at the door. It changes every 30 seconds, so a screenshot will not work.</p>`;
    L.body.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => openTicket(all.find(t => String(t.id) === b.dataset.t))));
  }
  async function openTicket(t) {
    if (!t) return;
    const L = layer('Ticket');
    const head = `<div class="nvw-head"><h3>${esc(t.event_title)}</h3><p>${esc(when(t.event_start_at))}${t.venue_name ? `<br>${esc(t.venue_name)}` : ''}</p></div>
      <div class="pfblock" style="margin-top:14px"><div class="pfrow"><span>Ticket</span><span class="v dim">${esc(t.ticket_type_name)}</span></div>
      <div class="pfrow"><span>Status</span><span class="v${t.status === 'valid' ? '' : ' dim'}">${esc(TSTATUS[t.status] || t.status)}</span></div>
      <div class="pfrow"><span>Issued</span><span class="v dim">${esc(day(t.issued_at))}</span></div></div>`;
    if (t.status !== 'valid') { L.body.innerHTML = head + `<p class="pfnote">${t.status === 'used' ? 'This ticket was scanned at the door.' : 'This ticket was cancelled and cannot be used.'}</p>`; return; }
    /* The code changes when the server says (its expires_at, counted from seconds_left so a wrong phone clock does not matter), with a
       ring around the QR running down to it. Hidden (another app, the phone locked) nothing is asked; back on screen a fresh code
       is asked for at once, since the one shown may be stale. */
    L.body.innerHTML = head + `<div class="nvw-qrwrap"><svg class="nvw-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="bg" d="${RING}"/><path class="fg" data-ring pathLength="100" d="${RING}"/></svg>
      <div class="nvw-qr" data-qr><div class="nvs-empty" style="color:#555;padding:40px 0">Loading the code…</div></div></div><div class="nvw-code" data-code></div><div class="nvw-left" data-left aria-live="off"></div>
      <p class="pfnote" style="text-align:center">This code changes every 30 seconds, so a screenshot won’t work.</p>`;
    const TC = window.NAVI_TICKETCORE;
    let clock = null, tick = 0, asking = false, gen = 0;
    const stopTick = () => { clearInterval(tick); tick = 0; clearTimeout(L.el._t); };
    const gone = () => { stopTick(); document.removeEventListener('visibilitychange', onVis); };
    const paint = () => {
      if (!L.live()) { gone(); return; }
      if (!clock) return;
      const now = Date.now(), left = L.body.querySelector('[data-left]'), ring = L.body.querySelector('[data-ring]');
      if (left) left.textContent = `New code in ${clock.secondsLeft(now)} s`;
      if (ring) ring.style.strokeDasharray = `${(clock.fraction(now) * 100).toFixed(2)} 100`;
      if (now >= clock.refreshAt && !document.hidden) draw();
    };
    const draw = async () => {
      if (!L.live()) { gone(); return; }
      if (asking || document.hidden) return;
      asking = true; stopTick(); const my = ++gen;
      const r = await api(`/api/tickets/${encodeURIComponent(t.id)}/code`); asking = false;
      if (!L.live()) { gone(); return; }
      if (my !== gen) return;
      const box = L.body.querySelector('[data-qr]'), code = L.body.querySelector('[data-code]'), left = L.body.querySelector('[data-left]'), wrap = L.body.querySelector('.nvw-qrwrap');
      if (!box || !code || !left) return;
      if (!okS(r.status) || !r.j) {
        // a blip (no connection, too many asks, the server down): keep what is shown and keep trying
        if (r.status === 0 || r.status === 429 || r.status >= 500) { L.el._t = setTimeout(draw, r.status === 429 ? 15000 : 3000); left.textContent = r.status === 0 ? 'Offline. Trying again…' : 'Trying again…'; return; }
        (wrap || box).outerHTML = `<p class="nvw-err">${esc(detail(r, 'The code did not load. Try again.'))}</p><button type="button" class="plgo" data-again>Try again</button>`; code.textContent = ''; left.textContent = ''; gone();
        const again = L.body.querySelector('[data-again]'); if (again) again.addEventListener('click', () => { L.close(); openTicket(t); }); return;
      }
      clock = TC ? TC.codeClock(r.j, Date.now()) : null;
      code.textContent = r.j.code || '';
      try { const q = await loadQr(); if (L.live()) box.innerHTML = qrSvg(q, r.j.qr_payload); }
      catch (e) { box.innerHTML = '<div class="nvs-empty" style="color:#555;padding:30px 8px">The QR did not load. Show the code below instead.</div>'; }
      if (!clock) { // tickets_core.js missing: the old 30 s guess
        let s = Math.max(1, +r.j.seconds_left || 30);
        const old = () => { if (!L.live()) return; left.textContent = `New code in ${s} s`; if (s-- <= 0) { draw(); return; } L.el._t = setTimeout(old, 1000); };
        old(); return;
      }
      paint(); tick = setInterval(paint, 250);
    };
    const onVis = () => { if (!L.live()) { gone(); return; } if (document.hidden) stopTick(); else { gen++; asking = false; draw(); } };
    document.addEventListener('visibilitychange', onVis);
    draw();
  }

  /* ================= Rewards ================= */
  const RSTATUS = { issued: 'Ready to use', used: 'Used', expired: 'Expired', revoked: 'Cancelled' };
  const who = w => w.business_name || w.place_name || 'LETSNAVI';
  async function openRewards() {
    if (!REWARDS_ON) return;
    if (!signedIn()) { needSignIn(); return; }
    const L = layer('Discounts and rewards'), m = market();
    const [rw, rd] = await Promise.all([get(`/api/rewards?market=${encodeURIComponent(m)}`), get('/api/redemptions')]); if (!L.live()) return;
    if (rw.status === 401 || rd.status === 401) { signedOutPage(L, 'your rewards'); return; }
    if (!okS(rw.status)) { L.body.innerHTML = `<div class="nvs-empty">${esc(detail(rw, 'Rewards did not load. Try again.'))}</div>`; return; }
    const items = (rw.j && rw.j.items) || [], bal = rw.j ? +rw.j.spendable_balance || 0 : 0, mine = okS(rd.status) && rd.j ? rd.j.items || [] : [];
    const ready = mine.filter(x => x.status === 'issued'), old = mine.filter(x => x.status !== 'issued');
    const code = x => `<button type="button" class="pfgo" data-c="${esc(x.id)}"><span><b>${esc(x.reward_title)}</b><small>${x.status === 'issued' ? (x.expires_at ? `Use by ${esc(day(x.expires_at))}` : 'Show the code at the counter') : `${esc(RSTATUS[x.status] || x.status)} · ${esc(day(x.used_at || x.issued_at))}`}</small></span><span class="v${x.status === 'issued' ? '' : ' dim'}">${esc(x.status === 'issued' ? x.code : xp(x.point_cost))}</span></button>`;
    L.body.innerHTML = `<div class="nvw-stats"><div><b>${num(bal)}</b><span>XP to spend</span></div><div><b>${ready.length}</b><span>Codes ready</span></div><div><b>${items.length}</b><span>Rewards in ${esc(cityName(m))}</span></div></div>
      ${ready.length ? `<h3 class="pfsec">Your codes</h3><div class="pfblock rows">${ready.map(code).join('')}</div>` : ''}
      <h3 class="pfsec">Rewards in ${esc(cityName(m))}</h3>
      ${items.length ? `<div class="pfblock rows">${items.map(w => `<button type="button" class="pfgo" data-w="${esc(w.id)}"><span><b>${esc(w.title)}</b><small>${esc(who(w))}${w.remaining != null ? ` · ${num(w.remaining)} left` : ''}</small></span><span class="v${w.affordable ? '' : ' dim'}">${xp(w.point_cost)}</span></button>`).join('')}</div>
        <p class="pfnote">XP from a check-in still being reviewed can’t be spent until it clears. You can redeem one reward a day.</p>`
        : `<div class="nvs-empty"><b>No rewards here yet</b>Rewards from places in ${esc(cityName(m))} will show here. Keep checking in to build up XP.</div>`}
      ${old.length ? `<h3 class="pfsec">History</h3><div class="pfblock rows">${old.map(code).join('')}</div>` : ''}`;
    L.body.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => openReward(items.find(w => String(w.id) === b.dataset.w), bal, L)));
    L.body.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => openCode(mine.find(x => String(x.id) === b.dataset.c))));
  }
  function openReward(w, bal, parent) {
    if (!REWARDS_ON || !w) return;
    const L = layer('Reward');
    const facts = [['From', who(w)], w.place_name && w.place_name !== who(w) ? ['Where', w.place_name] : null, ['Cost', xp(w.point_cost)],
      w.remaining != null ? ['Left', num(w.remaining)] : null, w.ends_at ? ['Ends', day(w.ends_at)] : null].filter(Boolean);
    const draw = () => {
      L.body.innerHTML = `<div class="nvw-head"><h3>${esc(w.title)}</h3>${w.description ? `<p>${esc(w.description)}</p>` : ''}</div>
        <div class="pfblock" style="margin-top:14px">${facts.map(([k, v]) => `<div class="pfrow"><span>${esc(k)}</span><span class="v dim">${esc(v)}</span></div>`).join('')}</div>
        ${w.terms ? `<h3 class="pfsec">Terms</h3><p class="pfnote" style="margin-top:0">${esc(w.terms)}</p>` : ''}
        <button type="button" class="plgo" data-go${w.affordable ? '' : ' disabled'}>${w.affordable ? `Redeem for ${xp(w.point_cost)}` : `You need ${xp(Math.max(0, w.point_cost - bal))} more`}</button>
        <p class="nvw-err" data-err></p>`;
      const go = L.body.querySelector('[data-go]'); if (go && w.affordable) go.addEventListener('click', confirm);
    };
    /* The confirm step: what it costs, what is left, and that it cannot be taken back. One key per confirm, so a double tap or a
       dropped connection retried charges once. */
    const confirm = () => {
      const k = newKey();
      L.body.innerHTML = `<div class="nvw-head"><h3>Redeem ${esc(w.title)}?</h3><p>This spends ${xp(w.point_cost)}. You will have ${xp(Math.max(0, bal - w.point_cost))} left. Spent XP can’t be given back, and you can redeem one reward a day.</p></div>
        <button type="button" class="plgo stdanger" data-yes>Yes, spend ${xp(w.point_cost)}</button>
        <button type="button" class="plgo ghost" data-no style="margin-top:10px">Not now</button><p class="nvw-err" data-err></p>`;
      L.body.querySelector('[data-no]').addEventListener('click', draw);
      L.body.querySelector('[data-yes]').addEventListener('click', async e => {
        const b = e.currentTarget, err = L.body.querySelector('[data-err]'); b.disabled = true; b.textContent = 'Redeeming…'; err.textContent = '';
        const r = await api('/api/redemptions', { method: 'POST', headers: { 'Idempotency-Key': k }, body: JSON.stringify({ reward_id: w.id }) });
        if (!L.live()) return;
        if (r.status === 401) { L.close(); needSignIn(); return; }
        if (!okS(r.status) || !r.j || !r.j.redemption) { b.disabled = false; b.textContent = `Yes, spend ${xp(w.point_cost)}`; err.textContent = detail(r, 'That did not go through. Nothing was spent; try again.'); return; }
        forget('/api/rewards', '/api/redemptions', '/api/points'); refresh();
        L.close(); if (parent && parent.live()) { parent.close(); openRewards(); }
        openCode(r.j.redemption, r.j.balance);
      });
    };
    draw();
  }
  function openCode(x, balance) {
    if (!REWARDS_ON || !x) return;
    const L = layer('Your code'), on = x.status === 'issued';
    L.body.innerHTML = `<div class="nvw-head"><h3>${esc(x.reward_title)}</h3><p>${on ? 'Show this code at the counter. Staff there will claim it.' : esc(RSTATUS[x.status] || x.status)}</p></div>
      <div class="nvw-code big"${on ? '' : ' style="opacity:.5;border-style:solid"'}>${esc(x.code)}</div>
      <div class="pfblock" style="margin-top:16px"><div class="pfrow"><span>Spent</span><span class="v dim">${xp(x.point_cost)}</span></div>
      <div class="pfrow"><span>Redeemed</span><span class="v dim">${esc(day(x.issued_at))}</span></div>
      ${x.expires_at ? `<div class="pfrow"><span>${on ? 'Use by' : 'Expired'}</span><span class="v dim">${esc(day(x.expires_at))}</span></div>` : ''}
      ${x.used_at ? `<div class="pfrow"><span>Used</span><span class="v dim">${esc(day(x.used_at))}</span></div>` : ''}</div>
      ${balance != null ? `<p class="pfnote">You have ${xp(balance)} left.</p>` : ''}`;
  }

  /* ================= XP and badges ================= */
  const REASON = { checkin: 'Check-in', quest_complete: 'Quest done', chain_bonus: 'Quest chain bonus', reversal: 'Taken back after review',
    redemption: REWARDS_ON ? 'Spent on a reward' : 'Score change', redemption_revoked: REWARDS_ON ? 'Reward cancelled, XP back' : 'Score change' };
  /* The next badge, and how far along to it, from the places explored. */
  function nextBadge(pts) {
    const b = (pts && pts.badges) || [], n = pts ? +pts.places_explored || 0 : 0, next = b.find(x => !x.earned), prev = [...b].reverse().find(x => x.earned);
    if (!next) return { next: null, pct: 100, text: b.length ? 'Every badge earned. You know this city.' : '' };
    const from = prev ? prev.places_required : 0, pct = Math.max(0, Math.min(100, Math.round((n - from) / Math.max(1, next.places_required - from) * 100)));
    const left = Math.max(0, next.places_required - n);
    return { next, pct, text: n ? `${left} more ${left === 1 ? 'place' : 'places'} to ${next.title}.` : 'Check in at a place to earn your first XP.' };
  }
  async function openXP() {
    if (!signedIn()) { needSignIn(); return; }
    const L = layer('XP and badges'), m = market();
    const [r, lb] = await Promise.all([get('/api/points'), get(`/api/leaderboard?market=${encodeURIComponent(m)}&season=current`)]); if (!L.live()) return;
    if (r.status === 401) { signedOutPage(L, 'your XP'); return; }
    if (!okS(r.status) || !r.j) { L.body.innerHTML = `<div class="nvs-empty">${esc(detail(r, 'Your XP did not load. Try again.'))}</div>`; return; }
    const p = r.j, nb = nextBadge(p), me = okS(lb.status) && lb.j && lb.j.me;
    L.body.innerHTML = `<div class="nvw-hero"><div class="ring"><b>${num(p.balance)}</b><span>XP</span></div><div>
        <div class="nb">${nb.next ? `Next badge: <b>${esc(nb.next.title)}</b>` : 'All badges earned'}</div><div class="bar"><i style="width:${nb.pct}%"></i></div><span class="faint">${esc(nb.text)}</span></div></div>
      <div class="nvw-stats"><div><b>${num(p.lifetime_earned)}</b><span>XP earned in all</span></div><div><b>${num(p.places_explored)}</b><span>Places explored</span></div><div><b>${me ? '#' + num(me.rank) : '-'}</b><span>${esc(cityName(m))} this month</span></div></div>
      ${window.NAVI_TITLES ? `<div class="nvw-tbar"><div><span style="display:block;font-size:11px;color:var(--muted,#9b9ba1);margin-bottom:4px">YOUR LIFESTYLE TITLE</span>${NAVI_TITLES.badge({ is_me: true, name: 'you', rank: me ? me.rank : 1, places_explored: p.places_explored })}</div><button type="button" data-picktitle>Choose (100)</button></div>` : ''}
      <h3 class="pfsec">Badges</h3><div class="nvw-badges">${(p.badges || []).map(b => `<div class="nvw-badge${b.earned ? ' on' : ''}"><i>${b.earned ? TICK : esc(b.places_required)}</i><b>${esc(b.title)}</b><small>${b.earned ? 'Earned' : `${num(b.places_required)} ${b.places_required === 1 ? 'place' : 'places'}`}</small></div>`).join('')}</div>
      ${window.NAVI_TITLES ? `<h3 class="pfsec">Animated Badge &amp; Title Key (10 Categories)</h3>
      <div class="nvw-key">${NAVI_TITLES.categories.map(c => `<div><span class="nvt-pill nvt-a-${c.anim}" style="--nvt-c:${c.accent};padding:4px 6px"><i class="nvt-ic">${c.svg}</i></span><div style="min-width:0"><b style="display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name.split(',')[0])}</b><small>${esc(c.anim)} motion</small></div></div>`).join('')}</div>
      <h3 class="pfsec">All 100 Earnable Lifestyle Titles</h3>
      <div class="nvw-alltitles">${NAVI_TITLES.all.map(t => NAVI_TITLES.badge(t)).join('')}</div>` : ''}
      <h3 class="pfsec">Recent</h3>
      ${(p.recent || []).length ? `<div class="pfblock">${p.recent.map(e => `<div class="pfrow"><span>${esc(REASON[e.reason] || 'XP')}<small>${esc([e.place_name, day(e.created_at)].filter(Boolean).join(' · '))}</small></span><span class="v${e.delta < 0 ? ' dim' : ''}">${e.delta > 0 ? '+' : ''}${num(e.delta)}</span></div>`).join('')}</div>`
        : '<div class="nvs-empty"><b>No XP yet</b>Open a place on the map and tap Check in. A first visit earns 50 XP.</div>'}
      <div class="pfblock rows" style="margin-top:16px"><button type="button" class="pfgo" data-o="planet"><span>Your little planet</span></button><button type="button" class="pfgo" data-o="passport"><span>City passport</span></button><button type="button" class="pfgo" data-o="board"><span>City leaderboard</span></button><button type="button" class="pfgo" data-o="quests"><span>Quests</span></button>${REWARDS_ON ? '<button type="button" class="pfgo" data-o="rewards"><span>Spend XP on rewards</span></button>' : ''}</div>
      <p class="pfnote">${REWARDS_ON ? 'XP comes from checking in at places and finishing quests. Your rank counts new places you explore, so spending XP never costs you rank.'
        : 'XP is your explorer score, like points in a game. It comes from checking in at places and finishing quests. The city leaderboard ranks the new places you explore.'}</p>`;
    const ptBtn = L.body.querySelector('[data-picktitle]');
    if (ptBtn && window.NAVI_TITLES) ptBtn.addEventListener('click', () => NAVI_TITLES.openPicker(() => { // the new title goes on this page, not on another one over it
      const b = L.body.querySelector('.nvw-tbar .nvt-pill'); if (b) b.outerHTML = NAVI_TITLES.badge({ is_me: true, name: 'you', rank: me ? me.rank : 1, places_explored: p.places_explored }); }));
    L.body.querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => ({ planet: () => window.NAVI_PLANET && NAVI_PLANET.open(), passport: () => window.NAVI_PASSPORT && NAVI_PASSPORT.open(), board: openBoard, quests: openQuests, rewards: openRewards })[b.dataset.o]()));
  }

  /* ================= Leaderboard ================= */
  let season = 'current';
  const places = n => `${num(n)} ${+n === 1 ? 'place' : 'places'}`;
  const titleTag = x => window.NAVI_TITLES ? NAVI_TITLES.badge(x) : '';
  const boardRows = (j, max) => ((j && j.entries) || []).slice(0, max).map(x => `<div class="nvw-lb${x.is_me ? ' me' : ''}${x.rank <= 3 ? ' top' + x.rank : ''}"><span class="r">#${num(x.rank)}</span><span class="n"><span class="nm">${esc(x.is_me ? `${x.name} (you)` : x.name)}</span>${x.premium ? '<span class="nvw-pro">PRO</span>' : ''}${titleTag(x)}</span><span class="c">${places(x.places_explored)}</span></div>`).join('');
  async function openBoard() {
    const L = layer('City leaderboard'), m = market();
    const draw = async () => {
      const [r, s, pt] = await Promise.all([get(`/api/leaderboard?market=${encodeURIComponent(m)}&season=${season}`), signedIn() ? get('/api/leaderboard/me') : Promise.resolve(null), signedIn() ? get('/api/points') : Promise.resolve(null)]);
      if (!L.live()) return;
      if (!okS(r.status) || !r.j) { L.body.innerHTML = `<div class="nvs-empty">${esc(detail(r, 'The leaderboard did not load. Try again.'))}</div>`; return; }
      const j = r.j, me = j.me, hid = s && okS(s.status) && s.j && s.j.hidden, inTop = (j.entries || []).some(x => x.is_me);
      // the caller's own XP, shown beside their rank as a game score (the board's rows carry places explored, not XP)
      const myXp = pt && okS(pt.status) && pt.j ? num(pt.j.balance) : '-';
      L.body.innerHTML = `<div class="plseg" role="group" aria-label="Season"><button type="button" data-s="current" aria-pressed="${season === 'current'}">This month</button><button type="button" data-s="all-time" aria-pressed="${season === 'all-time'}">All time</button></div>
        <div class="nvw-stats"><div><b>${me ? '#' + num(me.rank) : '-'}</b><span>Your rank${season === 'current' ? ' this month' : ''}</span></div><div><b>${me ? num(me.places_explored) : '0'}</b><span>New places you explored</span></div><div><b data-lbxp>${myXp}</b><span>Your XP score</span></div></div>
        ${signedIn() && window.NAVI_TITLES ? `<div class="nvw-tbar"><div><span style="display:block;font-size:11px;color:var(--muted,#9b9ba1);margin-bottom:4px">YOUR TITLE ON THE BOARD</span>${NAVI_TITLES.badge({ is_me: true, name: 'you', rank: me ? me.rank : 1, places_explored: me ? me.places_explored : 0 })}</div><button type="button" data-picktitle>Titles (100)</button></div>` : ''}
        ${hid ? '<p class="pfnote">You are hidden from the leaderboard. Others do not see you; only you see your rank. Change it in Profile, Settings, Leaderboard.</p>' : ''}
        <h3 class="pfsec">Top explorers in ${esc(cityName(m))}</h3>
        ${(j.entries || []).length ? `<div class="pfblock">${boardRows(j, 100)}</div>${me && !inTop && !hid ? `<p class="pfnote">You are #${num(me.rank)}, outside the top ${num(j.entries.length)}.</p>` : ''}`
          : `<div class="nvs-empty"><b>No one yet</b>${season === 'current' ? 'No one has explored a new place here this month. Check in somewhere new to be first.' : 'Check in at a place to be first on the board.'}</div>`}
        ${!signedIn() ? '<p class="pfnote">Sign in to see your own rank.</p>' : ''}
        <p class="pfnote">Ranked by new places explored${j.season && season === 'current' ? `, ${esc(utcDay(j.season.starts_at))} to ${esc(utcDay(new Date(new Date(j.season.ends_at).getTime() - 1)))}` : ''}. Names are handles, never account names.</p>`;
      const ptBtn = L.body.querySelector('[data-picktitle]');
      if (ptBtn && window.NAVI_TITLES) ptBtn.addEventListener('click', () => NAVI_TITLES.openPicker(draw));
      L.body.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { if (season === b.dataset.s) return; season = b.dataset.s; draw(); }));
    };
    draw();
  }

  /* ================= Quests ================= */
  const allQuests = j => [...((j && j.quests) || []), ...((j && j.sponsored) || [])];
  const questLine = q => [q.place && q.place.name, q.sponsored && q.sponsor_name ? `With ${q.sponsor_name}` : '', q.ends_at ? `Ends ${day(q.ends_at)}` : ''].filter(Boolean).join(' · ');
  async function openQuests() {
    const L = layer('Quests'), m = market();
    const r = await get(`/api/quests?market=${encodeURIComponent(m)}`); if (!L.live()) return;
    if (!okS(r.status) || !r.j) { L.body.innerHTML = `<div class="nvs-empty">${esc(detail(r, 'Quests did not load. Try again.'))}</div>`; return; }
    const qs = allQuests(r.j), chains = r.j.chains || [], done = qs.filter(q => q.completed).length;
    const row = q => `<button type="button" class="pfgo" data-q="${esc(q.id)}"><span><b>${esc(q.title)}</b><small>${esc(questLine(q))}</small></span><span class="v${q.completed ? ' dim' : ''}">${q.completed ? 'Done' : '+' + num(q.points) + ' XP'}</span></button>`;
    L.body.innerHTML = !qs.length && !chains.length
      ? `<div class="nvs-empty"><b>No quests in ${esc(cityName(m))} yet</b>New quests show here when they open. Every check-in still earns XP.</div>`
      : `${signedIn() ? `<div class="nvw-stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><b>${done} of ${qs.length}</b><span>Quests done</span></div><div><b>${chains.filter(c => c.completed).length} of ${chains.length}</b><span>Chains done</span></div></div>` : '<p class="pfnote">Sign in to track your progress and earn XP.</p>'}
        ${chains.length ? `<h3 class="pfsec">Chains</h3><div class="pfblock">${chains.map(c => { const n = (c.quest_ids || []).length, pct = n ? Math.round(c.completed_quests / n * 100) : 0;
          return `<div class="pfrow" style="display:block"><div style="display:flex;justify-content:space-between;gap:12px"><span style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(c.title)}<small>${esc(c.description || `Finish all ${n} quests for a bonus.`)}</small></span><span class="v${c.completed ? ' dim' : ''}">${c.completed ? 'Done' : `${c.completed_quests} of ${n}`}</span></div><div class="bar" style="margin:10px 0 2px"><i style="width:${pct}%"></i></div>${c.bonus_points ? `<small>Bonus: +${num(c.bonus_points)} XP</small>` : ''}</div>`; }).join('')}</div>` : ''}
        ${(r.j.quests || []).length ? `<h3 class="pfsec">Quests</h3><div class="pfblock rows">${r.j.quests.map(row).join('')}</div>` : ''}
        ${(r.j.sponsored || []).length ? `<h3 class="pfsec">From places</h3><div class="pfblock rows">${r.j.sponsored.map(row).join('')}</div>` : ''}
        ${window.NAVI_TITLES ? `<h3 class="pfsec">Badge &amp; Title Key (10 Categories)</h3>
        <div class="nvw-key">${NAVI_TITLES.categories.map(c => `<div><span class="nvt-pill nvt-a-${c.anim}" style="--nvt-c:${c.accent};padding:4px 6px"><i class="nvt-ic">${c.svg}</i></span><div style="min-width:0"><b style="display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name.split(',')[0])}</b><small>${esc(c.anim)} motion</small></div></div>`).join('')}</div>
        <h3 class="pfsec">All 100 Lifestyle Titles</h3>
        <div class="nvw-alltitles">${NAVI_TITLES.all.map(t => NAVI_TITLES.badge(t)).join('')}</div>` : ''}
        <p class="pfnote">Finish a quest by checking in at its place.</p>`;
    L.body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => openQuest(qs.find(q => String(q.id) === b.dataset.q), r.j)));
  }
  function openQuest(q, j) {
    if (!q) return;
    const L = layer('Quest'), chain = q.chain_id && j ? (j.chains || []).find(c => String(c.id) === String(q.chain_id)) : null;
    const facts = [['XP', `+${xp(q.points)}`], ['Place', q.place && q.place.name], q.place && q.place.address ? ['Address', q.place.address] : null,
      q.sponsored && q.sponsor_name ? ['From', q.sponsor_name] : null, q.ends_at ? ['Ends', day(q.ends_at)] : null, q.remaining != null ? ['Spots left', num(q.remaining)] : null,
      chain ? ['Chain', `${chain.title}, ${chain.completed_quests} of ${(chain.quest_ids || []).length}`] : null,
      ['How', q.verification === 'venue_code' ? 'Check in with the code shown at the place' : 'Check in at the place']].filter(x => x && x[1]);
    L.body.innerHTML = `<div class="nvw-head"><h3>${esc(q.title)}</h3>${q.description ? `<p>${esc(q.description)}</p>` : ''}</div>
      <div class="pfblock" style="margin-top:14px">${facts.map(([k, v]) => `<div class="pfrow"><span>${esc(k)}</span><span class="v dim" style="white-space:normal;max-width:60%">${esc(v)}</span></div>`).join('')}</div>
      ${q.completed ? '<p class="pfnote">You finished this quest.</p>' : `<button type="button" class="plgo" data-ck>${q.verification === 'venue_code' ? 'Enter the place’s code' : 'Check in here'}</button>`}
      ${q.place ? `<button type="button" class="plgo ghost" data-map style="margin-top:10px">${PIN}Show on the map</button>` : ''}`;
    const ck = L.body.querySelector('[data-ck]');
    if (ck) ck.addEventListener('click', () => checkIn({ id: q.place.id, name: q.place.name }, { quest: q }));
    const mp = L.body.querySelector('[data-map]');
    if (mp) mp.addEventListener('click', () => {
      document.querySelectorAll('.nvs-layer[data-nvw]').forEach(x => x.remove());
      try { openSavedPlace({ name: q.place.name, m: q.market, xy: [q.place.longitude, q.place.latitude], db: String(q.place.id) }); }
      catch (e) { try { openTab('explore'); map.flyTo({ center: [q.place.longitude, q.place.latitude], zoom: 16.2, essential: true }); } catch (x) {} }
    });
  }

  /* ================= Check in ================= */
  const locate = () => new Promise((ok, no) => {
    if (!navigator.geolocation) { no(new Error('none')); return; }
    navigator.geolocation.getCurrentPosition(p => ok({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy_m: Math.min(10000, Math.max(0, p.coords.accuracy || 0)), is_mocked: false }),
      e => no(e), { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
  });
  const noLocation = e => e && e.code === 1 ? 'Location is off for LETSNAVI. Turn it on in your settings to check in.' : 'Your location could not be found. Step outside or wait a moment and try again.';
  const going = new Map(); // place id -> a check-in waiting out its 90 seconds, so a second tap shows it instead of starting another
  function done(res, place, s) {
    forget('/api/points', '/api/leaderboard', '/api/quests', '/api/rewards'); refresh();
    const c = res.checkin || {}, pts = +c.points_awarded || 0, q = res.quest, extra = q ? (+q.quest_points || 0) + (+q.chain_bonus || 0) : 0;
    const msg = `${c.is_first_visit ? 'First visit. ' : ''}+${num(pts)} XP${q ? `, and +${num(extra)} XP for the quest` : ''}. You have ${xp(res.balance)}.`;
    if (s && s.live()) {
      s.body.innerHTML = `<h3>Checked in at ${esc(place.name)}</h3><div data-planet></div><p>${esc(msg)}</p><button type="button" class="plgo" data-x>Done</button><button type="button" class="nvw-link" data-xp>See my XP</button>`;
      s.body.querySelector('[data-x]').addEventListener('click', s.close);
      s.body.querySelector('[data-xp]').addEventListener('click', () => { s.close(); openXP(); });
      if (c.is_first_visit && window.NAVI_PLANET) NAVI_PLANET.grew(s.body.querySelector('[data-planet]'), place.name).then(() => { const b = s.body.querySelector('[data-planet]'); if (b && window.NAVI_PASSPORT) return NAVI_PASSPORT.stamped(b, place.id); }).catch(e => console.error(e));
    } else said(`Checked in at ${place.name}. ${msg}`);
    if (window.NAVI_PLANET) NAVI_PLANET.refresh();
  }
  function failed(s, place, text, retry) {
    if (!s || !s.live()) { said(text); return; }
    s.body.innerHTML = `<h3>${esc(place.name)}</h3><p class="nvw-err" style="font-size:14px">${esc(text)}</p>${retry ? '<button type="button" class="plgo" data-again>Try again</button>' : ''}<button type="button" class="nvw-link" data-code>Enter the place’s code instead</button>`;
    const a = s.body.querySelector('[data-again]'); if (a) a.addEventListener('click', retry);
    s.body.querySelector('[data-code]').addEventListener('click', () => codeForm(s, place));
  }
  function checkIn(place, opt = {}) {
    if (!place || !place.id) return;
    if (!signedIn()) { needSignIn(); return; }
    const s = sheet('Check in'); s.quest = opt.quest || null;
    if (s.quest && s.quest.verification === 'venue_code') { codeForm(s, place); return; }
    const run = going.get(String(place.id)); if (run) { run.show(s); return; }
    start(s, place);
  }
  async function start(s, place) {
    s.body.innerHTML = `<h3>${esc(place.name)}</h3><p>Finding where you are…</p><button type="button" class="nvw-link" data-code>Enter the place’s code instead</button>`;
    s.body.querySelector('[data-code]').addEventListener('click', () => { s.abandoned = 1; codeForm(s, place); });
    let pos; try { pos = await locate(); } catch (e) { if (!s.abandoned) failed(s, place, noLocation(e), () => start(s, place)); return; }
    if (!s.live() || s.abandoned) return;
    s.body.innerHTML = `<h3>${esc(place.name)}</h3><p>Starting your check-in…</p>`;
    const r = await api('/api/checkins', { method: 'POST', headers: { 'Idempotency-Key': newKey() },
      body: JSON.stringify({ place_id: place.id, ...pos, device_id: deviceId(), quest_id: s.quest ? s.quest.id : undefined }) });
    if (r.status === 401) { s.close(); needSignIn(); return; }
    if (!okS(r.status) || !r.j || !r.j.id) { failed(s, place, detail(r, 'That check-in did not start. Try again.'), r.status === 409 || r.status === 429 || r.status === 404 ? null : () => start(s, place)); return; }
    wait(s, place, r.j);
  }
  /* The 90 seconds at the place. Closing the sheet does not stop it: the second sample is still taken, and a toast says how it went. */
  function wait(s0, place, ck) {
    const key = String(place.id), from = Date.now(), until = Math.max(from + 1000, new Date(ck.complete_after).getTime() + 1500 || from + 91500);
    let view = s0, timer = 0;
    const again = () => { const s = view && view.live() ? view : sheet('Check in'); start(s, place); };
    const paint = () => {
      if (!view || !view.live()) return;
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000)), pct = Math.min(100, Math.round((Date.now() - from) / Math.max(1, until - from) * 100));
      view.body.innerHTML = `<h3>Checking in at ${esc(place.name)}</h3><p>Stay here for ${left} more ${left === 1 ? 'second' : 'seconds'}. You can close this; the check-in finishes while you stay.</p><div class="bar"><i style="width:${pct}%"></i></div>`;
    };
    const finish = async () => {
      clearInterval(timer);
      if (view && view.live()) view.body.innerHTML = `<h3>Checking in at ${esc(place.name)}</h3><p>Taking your location again…</p>`;
      let pos; try { pos = await locate(); } catch (e) { going.delete(key); failed(view, place, noLocation(e), again); return; }
      const r = await api(`/api/checkins/${encodeURIComponent(ck.id)}/complete`, { method: 'POST', body: JSON.stringify(pos) });
      going.delete(key);
      if (okS(r.status) && r.j && r.j.checkin && r.j.checkin.status === 'verified') { done(r.j, place, view); return; }
      failed(view, place, detail(r, 'That check-in did not count. Try again.'), r.status === 409 || r.status === 429 ? null : again);
    };
    going.set(key, { show: s => { view = s; paint(); } });
    paint(); timer = setInterval(paint, 1000); setTimeout(finish, until - Date.now());
  }
  function codeForm(s, place) {
    s.body.innerHTML = `<h3>${esc(place.name)}</h3><p>Type the six-letter code shown at the place. It changes often, so use the one on screen now.</p>
      <form novalidate><input name="c" maxlength="6" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" aria-label="The place’s code" placeholder="ABC234">
      <p class="nvw-err" data-err></p><button type="submit" class="plgo" disabled>Check in</button></form>`;
    const f = s.body.querySelector('form'), inp = f.querySelector('input'), btn = f.querySelector('button'), err = f.querySelector('[data-err]');
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); btn.disabled = inp.value.length !== 6; });
    setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
    const k = newKey();
    f.addEventListener('submit', async e => {
      e.preventDefault(); if (inp.value.length !== 6) return;
      btn.disabled = true; btn.textContent = 'Checking in…'; err.textContent = '';
      let pos; try { pos = await locate(); } catch (x) { btn.disabled = false; btn.textContent = 'Check in'; err.textContent = noLocation(x); return; }
      const r = await api('/api/checkins/venue-code', { method: 'POST', headers: { 'Idempotency-Key': k },
        body: JSON.stringify({ place_id: place.id, ...pos, device_id: deviceId(), code: inp.value, quest_id: s.quest ? s.quest.id : undefined }) });
      if (!s.live()) return;
      if (r.status === 401) { s.close(); needSignIn(); return; }
      if (okS(r.status) && r.j && r.j.checkin && r.j.checkin.status === 'verified') { done(r.j, place, s); return; }
      btn.disabled = false; btn.textContent = 'Check in'; err.textContent = detail(r, 'That code did not work. Check it and try again.');
    });
  }

  /* ---- the Check in button on a place's card (#cbCard .lcard, drawn by showListing, filled in by listing.js) */
  let lastP = null;
  if (typeof showCard === 'function') { const base = showCard; showCard = function (p) { lastP = p || null; return base.apply(this, arguments); }; }
  const idMaps = new Map();
  function placeId(p) {
    if (!p || p.t) return Promise.resolve(null);
    if (p.id && UUID.test(p.id)) return Promise.resolve(String(p.id));
    if (p.i == null || !p.m) return Promise.resolve(null);
    if (!idMaps.has(p.m)) idMaps.set(p.m, fetch(typeof detailsIdUrl === 'function' ? detailsIdUrl(p.m) : `details/id/${p.m}.json`).then(r => r.ok ? r.json() : {}).catch(() => { idMaps.delete(p.m); return {}; }));
    return idMaps.get(p.m).then(j => { const u = j && j[p.i]; return u && UUID.test(u) ? u : null; });
  }
  function addCheckin() {
    const card = document.querySelector('#cbCard .lcard'); if (!card || card.classList.contains('mcard')) return;
    const row = card.querySelector('.lbtns'), p = lastP; if (!row || !p || p.t || row.querySelector('[data-wck]') || row._wck === p) return;
    row._wck = p;
    placeId(p).then(id => {
      if (!id || !row.isConnected || row.querySelector('[data-wck]') || lastP !== p) return;
      const b = document.createElement('button'); b.type = 'button'; b.dataset.wck = id; b.textContent = 'Check in';
      b.setAttribute('aria-label', `Check in at ${p.n || 'this place'}`);
      b.addEventListener('click', e => { e.stopPropagation(); checkIn({ id, name: p.n || 'This place' }); });
      const at = row.querySelector('.lsave'); if (at) at.before(b); else row.append(b);
    });
  }
  let pend = 0;
  const watchCards = () => { const box = $('cbCard'); if (!box || box._wck) return; box._wck = 1;
    new MutationObserver(() => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; addCheckin(); }); }).observe(box, { childList: true, subtree: true }); };
  watchCards(); if (!$('cbCard')) document.addEventListener('DOMContentLoaded', watchCards);

  /* ================= Wallet's own cards, and Community's XP ================= */
  const art = t => [...document.querySelectorAll('#pgWallet .wlgrid > article.wl')].find(a => { const b = a.querySelector('.wlh b'); return b && b.textContent.trim().toLowerCase().startsWith(t); });
  function slot(a) { let s = a.querySelector(':scope > .nvw-slot'); if (!s) { s = document.createElement('div'); s.className = 'nvw-slot'; const p = a.querySelector(':scope > p'); (p || a.querySelector('.wlh')).after(s); } return s; }
  const showEmpty = (a, on) => { const e = a && a.querySelector(':scope > .empty'); if (e) e.style.display = on ? '' : 'none'; };
  function more(a, text, run, native) {
    if (!a) return;
    const h = a.querySelector('.wlh');
    if (h) { const old = h.querySelector('.more'); if (old) old.remove(); }
    if (a._nvw) return; a._nvw = 1;
    a.classList.add('wl-btn');
    a.setAttribute('role', 'button'); a.tabIndex = 0; a.setAttribute('aria-label', text);
    if (native) a.dataset.lnNative = native;
    a.addEventListener('click', e => {
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
      run();
    });
    a.addEventListener('keydown', e => {
      if (e.target !== a) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); }
    });
  }
  function bind() {
    more(art('tickets'), 'All tickets', openTickets, 'tickets');
    if (REWARDS_ON) more(art('discounts'), 'All discounts and rewards', openRewards);
    more(art('xp'), 'All XP', openXP);
    const q = $('wlQuests'); if (q) more(q.closest('article'), 'All quests', openQuests);
    more(art('city leaderboard'), 'See all', openBoard);
  }
  let drawTok = 0;
  async function drawWallet() {
    const pg = $('pgWallet'); if (!pg) return; bind();
    const tok = ++drawTok, m = market(), inn = signedIn(), live = () => tok === drawTok;
    const T = art('tickets'), R = REWARDS_ON ? art('discounts') : null, X = art('xp'), Q = $('wlQuests'), B = art('city leaderboard'), rewards = inn && REWARDS_ON;
    const [tk, rd, rw, pts, qs, lb, ls] = await Promise.all([
      inn ? get('/api/tickets') : null, rewards ? get('/api/redemptions') : null, rewards ? get(`/api/rewards?market=${encodeURIComponent(m)}`) : null, inn ? get('/api/points') : null,
      get(`/api/quests?market=${encodeURIComponent(m)}`), get(`/api/leaderboard?market=${encodeURIComponent(m)}&season=current`), inn ? get('/api/leaderboard/me') : null]);
    if (!live()) return;
    // Tickets: the next three coming up
    if (T) { const s = slot(T), bad = tk && tk.status !== 401 && !(okS(tk.status) && tk.j), items = tk && okS(tk.status) && tk.j ? (tk.j.items || []).filter(upcoming) : [];
      s.innerHTML = items.slice(0, 3).map(t => `<button type="button" class="wlrow" data-t="${esc(t.id)}" data-ln-native="tickets"><span>${esc(t.event_title)}<small>${esc(when(t.event_start_at))}</small></span><span class="v">View</span></button>`).join('');
      if (bad) s.innerHTML = '<span class="faint">Your tickets did not load. Tap to try again.</span>';
      showEmpty(T, !bad && !items.length);
      s.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { if (!nativeTickets()) openTicket(items.find(t => String(t.id) === b.dataset.t)); })); }
    // Rewards: codes ready to use, else what XP can buy here
    if (R) { const s = slot(R), codes = rd && okS(rd.status) && rd.j ? (rd.j.items || []).filter(x => x.status === 'issued') : [], cat = rw && okS(rw.status) && rw.j ? rw.j.items || [] : [];
      if (codes.length) s.innerHTML = codes.slice(0, 2).map(x => `<button type="button" class="wlrow" data-c="${esc(x.id)}"><span>${esc(x.reward_title)}<small>Show the code at the counter</small></span><span class="v">${esc(x.code)}</span></button>`).join('');
      else s.innerHTML = cat.slice(0, 2).map(w => `<button type="button" class="wlrow" data-w="${esc(w.id)}"><span>${esc(w.title)}<small>${esc(who(w))}</small></span><span class="v${w.affordable ? '' : ' dim'}">${xp(w.point_cost)}</span></button>`).join('') + (cat.length > 2 ? `<span class="faint">${cat.length - 2} more in ${esc(cityName(m))}.</span>` : '');
      showEmpty(R, !codes.length && !cat.length);
      s.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => openCode(codes.find(x => String(x.id) === b.dataset.c))));
      s.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => openReward(cat.find(w => String(w.id) === b.dataset.w), +rw.j.spendable_balance || 0))); }
    // XP: the real balance and the next badge
    if (X) { const box = X.querySelector('.xp');
      if (box && pts && okS(pts.status) && pts.j) { const p = pts.j, nb = nextBadge(p);
        const ring = box.querySelector('.ring b'); if (ring) ring.textContent = num(p.balance);
        const nbx = box.querySelector('.nb'); if (nbx) nbx.innerHTML = nb.next ? `Next badge: <b>${esc(nb.next.title)}</b>` : 'All badges earned';
        const bar = box.querySelector('.bar i'); if (bar) bar.style.width = nb.pct + '%';
        const f = box.querySelector('.faint'); if (f) f.textContent = nb.text;
        const s = slot(X), got = (p.badges || []).filter(b => b.earned); if (s.previousElementSibling !== box) box.after(s);
        s.innerHTML = got.length ? `<span class="faint">Badges: ${got.map(b => esc(b.title)).join(', ')}</span>` : ''; } }
    // Quests: real ones, with progress; an honest line when none are open
    if (Q && qs && okS(qs.status) && qs.j) { const list = allQuests(qs.j), chains = qs.j.chains || [];
      const rows = list.slice(0, 4).map(q => `<button type="button" class="wlrow" data-q="${esc(q.id)}"><span>${esc(q.title)}<small>${esc(q.place ? q.place.name : '')}</small></span><span class="v${q.completed ? ' dim' : ''}">${q.completed ? 'Done' : '+' + num(q.points) + ' XP'}</span></button>`).join('');
      const ch = chains.slice(0, 2).map(c => { const n = (c.quest_ids || []).length; return `<button type="button" class="wlrow" data-ch><span>${esc(c.title)}<span class="nvw-qbar" style="display:block"><i style="width:${n ? Math.round(c.completed_quests / n * 100) : 0}%"></i></span></span><span class="v${c.completed ? ' dim' : ''}">${c.completed ? 'Done' : `${c.completed_quests}/${n}`}</span></button>`; }).join('');
      Q.innerHTML = list.length || chains.length ? ch + rows + (list.length > 4 ? `<div class="faint" style="margin-top:8px">${list.length - 4} more quests in ${esc(cityName(m))}.</div>` : '')
        : `<div class="faint" style="margin-top:10px">No quests are open in ${esc(cityName(m))} yet. New ones show here when they open, and every check-in still earns XP.</div>`;
      Q.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => openQuest(list.find(q => String(q.id) === b.dataset.q), qs.j)));
      Q.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', openQuests)); }
    // Leaderboard: the top five and where you stand
    if (B && lb && okS(lb.status) && lb.j) { const s = slot(B), e = lb.j.entries || [], me = lb.j.me, hid = ls && okS(ls.status) && ls.j && ls.j.hidden;
      s.innerHTML = (e.length ? e.slice(0, 5).map(x => `<button type="button" class="wlrow${x.is_me ? ' me' : ''}" data-b><span>#${num(x.rank)} ${esc(x.is_me ? `${x.name} (you)` : x.name)} ${titleTag(x)}</span><span class="v dim">${places(x.places_explored)}</span></button>`).join('')
        : `<span class="faint">No one has explored a new place in ${esc(cityName(m))} this month yet. Check in somewhere new to be first.</span>`)
        + (me && !e.slice(0, 5).some(x => x.is_me) ? `<button type="button" class="wlrow me" data-b><span>#${num(me.rank)} You</span><span class="v dim">${places(me.places_explored)}</span></button>` : '')
        + (hid ? '<span class="faint">You are hidden from the board. Only you see your rank.</span>' : '')
        + (pts && okS(pts.status) && pts.j ? `<span class="faint">Your score: ${xp(pts.j.balance)}</span>` : '');
      s.querySelectorAll('[data-b]').forEach(b => b.addEventListener('click', openBoard)); }
  }
  async function drawCommunity() {
    const box = document.querySelector('#pgCommunity .cmxp'); if (!box) return;
    const xb = box.querySelector('.xp b'), rk = $('cmRank'), m = market();
    if (!signedIn()) { if (xb) xb.textContent = '0'; if (rk) rk.textContent = 'Sign in to earn XP and a rank'; return; }
    const [pts, lb] = await Promise.all([get('/api/points'), get(`/api/leaderboard?market=${encodeURIComponent(m)}&season=current`)]);
    if (xb && pts && okS(pts.status) && pts.j) xb.textContent = num(pts.j.balance);
    if (rk && lb && okS(lb.status) && lb.j) rk.textContent = lb.j.me ? `#${num(lb.j.me.rank)} in ${cityName(m)} this month` : 'Not ranked this month yet';
  }
  function refresh() {
    try { if ($('pgWallet') && !$('pgWallet').hidden) drawWallet(); } catch (e) {}
    try { if ($('pgCommunity') && !$('pgCommunity').hidden) drawCommunity(); } catch (e) {}
  }

  /* Run after the page's own Wallet and Community draws (index.html PAGES). */
  if (window.PAGES) {
    const w = PAGES.wallet, c = PAGES.community;
    PAGES.wallet = function () { const r = w ? w.apply(this, arguments) : undefined; drawWallet(); return r; };
    PAGES.community = function () { const r = c ? c.apply(this, arguments) : undefined; drawCommunity(); return r; };
  }
  bind();
  /* index.html's rewards rows (Wallet's Discounts and rewards card, Profile's Rewards row) ship hidden: shown with the flag, else removed. */
  document.querySelectorAll('[data-rewards]').forEach(el => { if (REWARDS_ON) el.hidden = false; else el.remove(); });
  /* Profile's XP and badges row shows the XP score. */
  async function drawProfile() {
    const v = document.querySelector('#pgProfile [data-pfxp]'); if (!v) return;
    if (!signedIn()) { v.textContent = ''; return; }
    const r = await get('/api/points'); v.textContent = r && okS(r.status) && r.j ? xp(r.j.balance) : '';
  }
  if (window.PAGES) { const pr = PAGES.profile; PAGES.profile = function () { const r = pr ? pr.apply(this, arguments) : undefined; drawProfile(); return r; }; }
  /* Community's Badges, and Profile's XP and badges, Rewards and Leaderboard rows, open their page over Wallet. */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-go="wallet"]'); if (!b) return;
    const t = b.textContent.trim().toLowerCase();
    const run = b.classList.contains('badges') || t.startsWith('xp') ? openXP : REWARDS_ON && t.startsWith('rewards') ? openRewards : t.startsWith('leaderboard') ? openBoard : null;
    // AT-16 (5 Dec 2026, P55): a guest lands on Wallet itself, which shows its own sign-in card, not on the NAVI page's sign-in
    if (run && signedIn()) setTimeout(run, 0);
  });
  /* Any other [data-ln-native="tickets"] on the page opens the web list when the app's own screen is not there. */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-ln-native="tickets"]'); if (!b || b._nvw || b.closest('.nvw-slot') || nativeTickets()) return;
    openTickets();
  });
  /* Signing in or out in another tab redraws with the new account. */
  window.addEventListener('storage', e => { if (e.key === 'atlas.signedin') { kept.clear(); refresh(); } });
  /* and in this tab (AT-01, AT-09): a sign in, a sign-out or an expired session redraws Wallet as the account or as a guest */
  window.addEventListener('navi:auth', () => { kept.clear(); refresh(); });

  window.NAVI_WALLET = { rewardsOn: REWARDS_ON, points: () => get('/api/points'), page: layer, tickets: openTickets, ticket: openTicket, rewards: openRewards, xp: openXP, leaderboard: openBoard, quests: openQuests, checkIn, preload: () => Promise.all([drawWallet(), drawCommunity(), drawProfile()]), refresh: () => { kept.clear(); refresh(); } };
  if (signedIn()) setTimeout(() => { drawWallet(); drawCommunity(); drawProfile(); }, 0);
})();
