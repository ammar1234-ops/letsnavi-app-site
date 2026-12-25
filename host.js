/* Host events (ticketing spec §1 A and E, §2, §4; 4 Dec 2026): a verified host's own events and tickets, in Atlas.
   Settings > Account > Host events opens it. A verified host is an owner or manager of an approved business (the business portal's
   path); anyone else is told how to become one and sent to the business portal application (apply_url).
   - GET /api/host/me; GET /api/host/events; POST /api/host/events; PATCH /api/host/events/{id} (details, publish, cancel)
   - POST /api/host/events/{id}/ticket-types; PATCH /api/host/ticket-types/{id} (pause or resume, capacity, name, sales window)
   - GET /api/host/events/{id}/summary (Sales and check-ins, every 10 s while on screen) and /scans (the live scan log)
   - POST /api/host/businesses/{id}/stripe and /stripe/refresh (payments, Stripe test mode)
   Scan tickets opens Navi Door (door.js, window.NAVI_DOOR.open). Every word a host typed is escaped before it is drawn. */
(() => {
  'use strict';
  const C = () => window.NAVI_TICKETCORE;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.needSignIn ? NAVI_SOCIAL.needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const said = t => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.said ? NAVI_SOCIAL.said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  const okS = s => s >= 200 && s < 300;
  const num = n => (+n || 0).toLocaleString('en-US');
  const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const clock = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
  const cats = () => { const t = window.NAVI_TIERS && Array.isArray(NAVI_TIERS.top) && NAVI_TIERS.top.length ? NAVI_TIERS.top : null; return t || (C() ? C().CATEGORY_FALLBACK : []); };
  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const refusal = (r, fb) => C() ? C().hostRefusal(r.status, r.j, fb) : fb;
  /* A link the backend gives (apply_url, onboarding_url) is followed only over https or on this site. */
  const safeHref = u => { const s = String(u || ''); if (/^\/(?!\/)/.test(s)) return s; try { const x = new URL(s); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };

  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const SCAN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px;margin-right:10px"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
  .nvh{padding:6px 16px 28px;max-width:600px;margin:0 auto;box-sizing:border-box}
  .nvh .pfsec{margin:22px 0 8px}
  .nvh .pfgo>span:first-child,.nvh .pfrow>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
  .nvh .pfgo small,.nvh .pfrow small{display:block;margin-top:3px;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.35}
  .nvh .pfblock.rows>button.pfgo,.nvh .pfrow{gap:12px;padding-top:10px;padding-bottom:10px}
  .nvh .pfrow{border-bottom:1px solid #222}.nvh .pfblock>.pfrow:last-child{border-bottom:0}
  .nvh .v{flex:none;max-width:45%;text-align:right;font-family:var(--pixel);font-size:12px;color:var(--red,#ff1238);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvh .v.dim{color:var(--muted,#9b9ba1)}
  .nvh .pfnote{margin:10px 2px 0}
  .nvh .plgo{margin-top:14px}
  .nvh .plgo:disabled{opacity:.55;cursor:default}
  .nvh-head{margin:14px 0 0}
  .nvh-head h3{margin:0;font:700 20px/1.25 var(--mono,"Roboto Mono",monospace);color:#fff;overflow-wrap:anywhere}
  .nvh-head p{margin:6px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
  .nvh-img{display:block;width:100%;max-height:200px;object-fit:cover;border-radius:16px;margin-top:12px;background:#09090b}
  .nvh-tag{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;font:700 11px/1.6 var(--mono,"Roboto Mono",monospace);letter-spacing:.04em;vertical-align:2px;background:#222;color:#d9d9de}
  .nvh-tag.published{background:rgba(255,18,56,.16);color:var(--red,#ff1238)}.nvh-tag.cancelled{background:#2a2c33;color:#9b9ba1}
  .nvh-scan{display:flex;align-items:center;justify-content:center;height:64px;font-size:17px;letter-spacing:.02em}
  .nvh-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
  .nvh-two .plgo{margin-top:10px;height:44px;font-size:14px}
  .nvh-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .nvh-stats>div{border:1px solid #141417;background:#09090b;border-radius:16px;padding:12px 10px;min-width:0}
  .nvh-stats b{display:block;font-family:var(--pixel);font-size:17px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .nvh-stats span{display:block;margin-top:4px;font-size:12px;color:var(--muted,#9b9ba1);line-height:1.3}
  .nvh-prog{margin-top:12px;padding:12px 14px;border:1px solid #141417;background:#09090b;border-radius:16px}
  .nvh-prog .bar{height:10px;border-radius:999px;background:#222;overflow:hidden}
  .nvh-prog .bar i{display:block;height:100%;background:var(--red,#ff1238);transition:width .6s ease}
  .nvh-prog p{margin:8px 0 0;font:600 13px var(--mono,"Roboto Mono",monospace);color:#ececee}
  .nvh-live{display:inline-flex;align-items:center;gap:6px;font:600 11px var(--mono,"Roboto Mono",monospace);color:var(--muted,#9b9ba1);letter-spacing:.06em}
  .nvh-live i{width:7px;height:7px;border-radius:50%;background:#2fbf71}
  .nvh-type .nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px;font-size:12px;color:var(--muted,#9b9ba1)}
  .nvh-type .nums b{display:block;font-family:var(--pixel);font-size:13px;color:#ececee}
  .nvh .pfblock.rows>button.nvh-type::after{content:none}
  .nvh-type .bar{display:block;height:4px;border-radius:2px;background:#222;margin-top:8px;overflow:hidden}.nvh-type .bar i{display:block;height:100%;background:var(--red,#ff1238)}
  .nvh-log{font-size:13px}
  .nvh-log .pfrow{min-height:0}
  .nvh-log .ok{color:#2fbf71}.nvh-log .no{color:var(--red,#ff1238)}.nvh-log .warn{color:#f5a524}
  .nvh-form{display:flex;flex-direction:column;gap:14px;margin-top:14px}
  .nvh-form label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted,#9b9ba1);min-width:0}
  .nvh-form input,.nvh-form textarea,.nvh-form select{width:100%;min-width:0;box-sizing:border-box;font:500 15px Inter,system-ui,sans-serif;color:var(--text,#fff);background:var(--fill-2,#15161b);border:1px solid var(--line-2,#2a2c33);border-radius:12px;padding:12px 14px;outline:none}
  .nvh-form textarea{min-height:96px;resize:vertical}
  .nvh-form input:focus,.nvh-form textarea:focus,.nvh-form select:focus{border-color:var(--red,#ff1238)}
  .nvh-form .bad input,.nvh-form .bad textarea,.nvh-form .bad select{border-color:var(--red,#ff1238)}
  .nvh-form .fe{color:var(--red,#ff1238);font-size:13px;line-height:1.4}
  .nvh-form .fe:empty{display:none}
  .nvh-form .hint{margin:0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.45}
  .nvh-err{margin:10px 2px 0;color:var(--red,#ff1238);font-size:14px;line-height:1.45;min-height:1em}
  .nvh-test{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:6px;border:1px dashed #f5a524;color:#f5a524;font:700 11px/1.6 var(--mono,"Roboto Mono",monospace)}
  html[data-theme=light] .nvh-head h3,html[data-theme=light] .nvh-stats b{color:#111216}
  html[data-theme=light] .nvh-stats>div,html[data-theme=light] .nvh-prog{background:#fff;border-color:#e4e5ea}
  html[data-theme=light] .nvh-prog p,html[data-theme=light] .nvh-type .nums b{color:#2b2d36}
  html[data-theme=light] .nvh-prog .bar,html[data-theme=light] .nvh-type .bar{background:#e4e5ea}
  html[data-theme=light] .nvh .pfrow{border-bottom-color:#e4e5ea}
  html[data-theme=light] .nvh .v.dim{color:#6a6c78}
  html[data-theme=light] .nvh-form input,html[data-theme=light] .nvh-form textarea,html[data-theme=light] .nvh-form select{background:#fff;border-color:#d6d7dd;color:#111216}
  html[data-theme=light] .nvh-tag{background:#e8e8ec;color:#2b2d36}
  html[data-theme=light] .nvh-log .ok{color:#157a4a}html[data-theme=light] .nvh-log .warn{color:#8f5a00}
  html[data-theme=light] .nvh-live i{background:#157a4a}
  html[data-theme=light] .nvh-test{color:#8f5a00;border-color:#8f5a00}`;
  document.head.appendChild(css);

  function layer(name) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', name); el.dataset.nvh = '1';
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(name)}</h2></div><div class="nvs-scroll"><div class="nvh"><div class="nvs-empty">Loading…</div></div></div>`;
    const timers = new Set(), onClose = [];
    const close = () => { el.remove(); document.removeEventListener('keydown', key); timers.forEach(t => clearInterval(t)); timers.clear(); onClose.splice(0).forEach(f => { try { f(); } catch (e) {} }); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet') && top() === el) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el);
    return { el, body: el.querySelector('.nvh'), close, live: () => el.isConnected, onTop: () => top() === el,
      every: (fn, ms) => { const t = setInterval(fn, ms); timers.add(t); return t; }, then: f => onClose.push(f) };
  }
  const top = () => [...document.querySelectorAll('.nvs-layer')].pop();
  const loadingFail = (L, r, fb, retry) => {
    L.body.innerHTML = `<div class="nvs-empty">${esc(refusal(r, fb))}</div>${retry ? '<button type="button" class="plgo" data-again>Try again</button>' : ''}`;
    const a = L.body.querySelector('[data-again]'); if (a) a.addEventListener('click', retry);
  };

  /* ================= Host events: who you are, your events ================= */
  let me = null; // the last GET /api/host/me
  async function open() {
    if (!signedIn()) { needSignIn(); return; }
    document.querySelectorAll('.nvs-layer[data-nvh]').forEach(x => x.remove());
    const L = layer('Host events');
    const draw = async () => {
      const [m, ev, cq] = await Promise.all([api('/api/host/me'), api('/api/host/events'), api('/api/host/quests')]); if (!L.live()) return;
      if (m.status === 401) { L.body.innerHTML = '<div class="nvs-empty"><b>Sign in to host events</b>Hosting is for owners and managers of a verified business.</div><button type="button" class="plgo" data-in>Sign in</button>';
        L.body.querySelector('[data-in]').addEventListener('click', () => { L.close(); needSignIn(); }); return; }
      if (!okS(m.status) || !m.j) { loadingFail(L, m, 'Hosting did not load. Try again.', draw); return; }
      me = m.j;
      if (!me.verified) { notVerified(L, me); return; }
      const items = okS(ev.status) && ev.j ? (ev.j.items || ev.j.events || []) : [];
      const soon = items.filter(e => e.status !== 'cancelled' && new Date(e.ends_at || e.starts_at).getTime() > Date.now() - 6 * 3600e3);
      const rest = items.filter(e => !soon.includes(e));
      const row = e => { const a = C().eventActions(e);
        return `<button type="button" class="pfgo" data-e="${esc(e.id)}"><span><b>${esc(e.title)}</b><small>${esc([when(e.starts_at), e.business_name || e.place_name || e.venue_name].filter(Boolean).join(' · '))}</small></span><span class="v${e.status === 'published' ? '' : ' dim'}">${esc(a.word)}</span></button>`; };
      const biz = me.businesses || [];
      L.body.innerHTML = `<div class="nvh-head"><h3>Your events</h3><p>Create events for ${biz.length === 1 ? esc(biz[0].name) : 'your businesses'}, sell or give away tickets, and scan them at the door.</p></div>
        <button type="button" class="plgo" data-new>New event</button>
        ${!okS(ev.status) ? `<p class="nvh-err">${esc(refusal(ev, 'Your events did not load.'))}</p>` : ''}
        ${soon.length ? `<h3 class="pfsec">Coming up</h3><div class="pfblock rows">${soon.map(row).join('')}</div>` : ''}
        ${rest.length ? `<h3 class="pfsec">Past and cancelled</h3><div class="pfblock rows">${rest.map(row).join('')}</div>` : ''}
        ${okS(ev.status) && !items.length ? '<div class="nvs-empty"><b>No events yet</b>Tap New event to create your first one. It stays a draft until you publish it.</div>' : ''}
        ${okS(cq.status) && cq.j ? `<h3 class="pfsec">Club quest</h3>${(cq.j.items || []).length ? `<div class="pfblock rows">${cq.j.items.map(q => `<button type="button" class="pfgo" data-q="${esc(q.id)}"><span><b>${esc(q.title)}</b><small>${esc(q.business_name)}, ${q.members} ${q.members === 1 ? 'member' : 'members'}</small></span><span class="v${q.status === 'active' ? '' : ' dim'}">${esc(QWORD[q.status] || q.status)}</span></button>`).join('')}</div>` : '<p class="pfnote" style="margin-top:0">Give your club its own badge. Members earn it, and XP, when their tickets are scanned at your events.</p>'}
        <button type="button" class="plgo ghost" data-newq>New club quest</button>` : ''}
        <h3 class="pfsec">Payments</h3><div class="pfblock" data-pay>${biz.map(payRow).join('')}</div>
        <p class="pfnote">Free tickets work right away. Paid tickets need the business’s payments set up with Stripe. Payments here are in test mode: no real money moves.</p>`;
      L.body.querySelector('[data-new]').addEventListener('click', () => eventForm(null, () => { draw(); }));
      L.body.querySelectorAll('[data-e]').forEach(b => b.addEventListener('click', () => eventPage(items.find(e => String(e.id) === b.dataset.e), draw)));
      const nq = L.body.querySelector('[data-newq]'); if (nq) nq.addEventListener('click', () => questForm(draw));
      L.body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => questPage(cq.j.items.find(q => String(q.id) === b.dataset.q), draw)));
      wirePay(L.body.querySelector('[data-pay]'), draw);
    };
    draw();
  }
  function notVerified(L, m) {
    const href = safeHref(m.apply_url || '/business');
    L.body.innerHTML = `<div class="nvh-head"><h3>Host events on LETSNAVI</h3><p>Hosting is for owners and managers of a verified business. Once your business is approved, you can create events here, sell or give away tickets, and scan them at the door with your phone.</p></div>
      <div class="pfblock" style="margin-top:16px"><div class="pfrow"><span>1. Apply with your business<small>Tell us about the business and the place.</small></span></div>
      <div class="pfrow"><span>2. Verify your email<small>We send a code to the business email.</small></span></div>
      <div class="pfrow"><span>3. We review it<small>Usually within a few working days. You will get an email.</small></span></div></div>
      ${href ? '<button type="button" class="plgo" data-apply>Apply as a business</button>' : ''}
      <p class="pfnote">Already applied? You can host as soon as the business is approved and you are its owner or a manager.</p>`;
    const a = L.body.querySelector('[data-apply]'); if (a) a.addEventListener('click', () => { if (/^\//.test(href)) location.href = href; else window.open(href, '_blank', 'noopener'); });
  }

  /* ---- payments: one row per business, with Set up payments (test mode) until Stripe says charges are on */
  const payOf = b => !!(b && b.payments && b.payments.charges_enabled);
  const payRow = b => `<div class="pfrow" data-b="${esc(b.id)}"><span>${esc(b.name)}<small>${esc([b.place_name, b.role === 'owner' ? 'Owner' : b.role === 'manager' ? 'Manager' : b.role].filter(Boolean).join(' · '))}</small></span>
    ${payOf(b) ? '<span class="v">Payments on</span>' : `<span style="display:flex;gap:6px;flex:none"><button type="button" class="plgo sm" data-setup>${b.payments && b.payments.has_account ? 'Finish setup' : 'Set up payments'}<span class="nvh-test">TEST</span></button><button type="button" class="plgo sm ghost" data-check aria-label="Check payments again">Check</button></span>`}</div>`;
  function wirePay(box, after) {
    if (!box) return;
    box.querySelectorAll('[data-b]').forEach(row => {
      const id = row.dataset.b, s = row.querySelector('[data-setup]'), c = row.querySelector('[data-check]');
      if (s) s.addEventListener('click', async () => {
        s.disabled = true;
        const r = await api(`/api/host/businesses/${encodeURIComponent(id)}/stripe`, { method: 'POST' });
        s.disabled = false;
        const u = okS(r.status) && r.j ? safeHref(r.j.onboarding_url) : '';
        if (okS(r.status) && r.j && r.j.charges_enabled) { said('Payments are on for this business.'); if (after) after(); return; }
        if (!u) { said(refusal(r, 'Payments could not be set up. Try again.')); return; }
        window.open(u, '_blank', 'noopener');
        said('Finish with Stripe in the new tab, then tap Check.');
      });
      if (c) c.addEventListener('click', async () => {
        c.disabled = true;
        const r = await api(`/api/host/businesses/${encodeURIComponent(id)}/stripe/refresh`, { method: 'POST' });
        c.disabled = false;
        if (okS(r.status) && r.j && r.j.charges_enabled) { said('Payments are on. You can sell paid tickets.'); if (after) after(); return; }
        said(okS(r.status) ? 'Stripe has not finished checking the business yet. Try again in a few minutes.' : refusal(r, 'That did not work. Try again.'));
      });
    });
  }
  const bizOf = id => ((me && me.businesses) || []).find(b => String(b.id) === String(id)) || null;

  const field = (name, label, input, hint) => `<label data-f="${name}">${label}${input}${hint ? `<span class="hint">${hint}</span>` : ''}<span class="fe" data-fe="${name}"></span></label>`;

  /* ================= Club quests: a club's own badge, earned at its events ================= */
  const QWORD = { pending: 'In review', active: 'On', declined: 'Not approved', ended: 'Ended' };
  function questForm(after) {
    const biz = (me && me.businesses) || [], L = layer('New club quest');
    L.body.innerHTML = `<form class="nvh-form" novalidate>
      ${biz.length > 1 ? field('business_id', 'Club', `<select name="business_id">${biz.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>`) : `<input type="hidden" name="business_id" value="${esc(biz[0] ? biz[0].id : '')}">`}
      ${field('title', 'Badge name', '<input name="title" maxlength="32" autocomplete="off" placeholder="Sunrise Run Club">')}
      ${field('about', 'What it is for', '<input name="about" maxlength="120" autocomplete="off" placeholder="Saturday runs with the club">')}
      <p class="hint">Members reach Rookie at 3 of your events, Devoted at 5 and Elite at 10. Each scanned event also earns them 50 XP. LETSNAVI reviews the name before it shows.</p>
      <p class="nvh-err" data-err role="alert"></p><button type="submit" class="plgo">Send for review</button></form>`;
    const f = L.body.querySelector('form'), err = L.body.querySelector('[data-err]'), btn = f.querySelector('[type=submit]'), F = n => f.elements.namedItem(n);
    f.addEventListener('submit', async e => {
      e.preventDefault(); const title = F('title').value.trim(), about = F('about').value.trim();
      if (title.length < 3) { err.textContent = 'Give the badge a name of at least 3 letters.'; F('title').focus(); return; }
      if (about.length < 3) { err.textContent = 'Say what the badge is for.'; F('about').focus(); return; }
      err.textContent = ''; btn.disabled = true;
      const r = await api('/api/host/quests', { method: 'POST', body: JSON.stringify({ business_id: F('business_id').value, title, about }) });
      if (!L.live()) return; btn.disabled = false;
      if (!okS(r.status)) { err.textContent = refusal(r, 'That did not save. Try again.'); return; }
      L.close(); said('Sent for review.'); after();
    });
  }
  function questPage(q, after) {
    if (!q) return; const L = layer('Club quest'), n = q.earned || [];
    L.body.innerHTML = `<div class="nvh-head"><h3>${esc(q.title)}</h3><p>${esc(q.about)}</p></div>
      <div class="pfblock" style="margin-top:14px"><div class="pfrow"><span>Status</span><span class="v${q.status === 'active' ? '' : ' dim'}">${esc(QWORD[q.status] || q.status)}</span></div><div class="pfrow"><span>Members on it</span><span class="v dim">${q.members}</span></div>
      ${['Rookie, 3 events', 'Devoted, 5 events', 'Elite, 10 events'].map((w, i) => `<div class="pfrow"><span>${w}</span><span class="v dim">${n[i] || 0}</span></div>`).join('')}</div>
      <p class="pfnote">${q.status === 'pending' ? 'LETSNAVI is reviewing it. Members can start it once it is on.' : 'Every ticket you scan at your events counts for the member who holds it. You see how many, not who.'}</p>
      ${q.status === 'pending' || q.status === 'active' ? '<button type="button" class="plgo ghost" data-end>End this quest</button><p class="pfnote">Members keep the badges they earned.</p>' : ''}`;
    const b = L.body.querySelector('[data-end]'); if (!b) return;
    b.addEventListener('click', async () => {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to end it for good'; return; }
      b.disabled = true; const r = await api(`/api/host/quests/${encodeURIComponent(q.id)}`, { method: 'PATCH', body: JSON.stringify({ status: 'ended' }) });
      if (!L.live()) return; if (!okS(r.status)) { b.disabled = false; said(refusal(r, 'That did not go through. Try again.')); return; }
      L.close(); said('Club quest ended.'); after();
    });
  }

  /* ================= New event and Edit details ================= */
  function eventForm(ev, after) {
    const editing = !!ev, T = C(), biz = (me && me.businesses) || [];
    const L = layer(editing ? 'Edit event' : 'New event');
    const cs = cats(), cat = ev && ev.category && cs.indexOf(ev.category) < 0 ? [ev.category, ...cs] : cs;
    const started = editing && new Date(ev.starts_at).getTime() <= Date.now();
    L.body.innerHTML = `<form class="nvh-form" novalidate>
      ${editing ? '' : biz.length > 1 ? field('business_id', 'Hosted by', `<select name="business_id"><option value="">Choose a business</option>${biz.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>`) : `<input type="hidden" name="business_id" value="${esc(biz[0] ? biz[0].id : '')}">${biz[0] ? `<p class="hint">Hosted by <b>${esc(biz[0].name)}</b>${biz[0].place_name ? `, at ${esc(biz[0].place_name)}` : ''}.</p>` : ''}`}
      ${field('title', 'Event name', `<input name="title" maxlength="140" autocomplete="off" value="${esc(ev ? ev.title : '')}" placeholder="Rooftop jazz night">`)}
      ${field('description', 'Description (optional)', `<textarea name="description" maxlength="2000" placeholder="What happens, who it is for, what to bring">${esc(ev && ev.description || '')}</textarea>`)}
      <div class="nvh-two">${field('starts_at', 'Starts', `<input type="datetime-local" name="starts_local" value="${esc(ev ? T.isoToLocal(ev.starts_at) : '')}"${started ? ' readonly' : ''}>`)}
      ${field('ends_at', 'Ends (optional)', `<input type="datetime-local" name="ends_local" value="${esc(ev && ev.ends_at ? T.isoToLocal(ev.ends_at) : '')}">`)}</div>
      <p class="hint">Times are in your phone’s time zone.</p>
      ${field('category', 'Category', `<select name="category"><option value="">Choose a category</option>${cat.map(c => `<option${ev && ev.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}
      ${field('image_url', 'Image link (optional)', `<input name="image_url" type="url" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(ev && ev.image_url || '')}" placeholder="https://">`, 'A photo for the event, from a link that starts with https://.')}
      <p class="nvh-err" data-err role="alert"></p>
      <button type="submit" class="plgo">${editing ? 'Save changes' : 'Create draft'}</button>
      ${editing ? '' : '<p class="hint">The event is a draft until you publish it. Add tickets first.</p>'}</form>`;
    const f = L.body.querySelector('form'), err = L.body.querySelector('[data-err]'), btn = f.querySelector('[type=submit]');
    const F = n => f.elements.namedItem(n); // never f.title or f.name: those are the form's own attributes
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const v = T.validateEvent({ business_id: editing ? undefined : F('business_id') && F('business_id').value, title: F('title').value, description: F('description').value,
        starts_local: F('starts_local').value, ends_local: F('ends_local').value, category: F('category').value, image_url: F('image_url').value }, { categories: cat, editing, started });
      f.querySelectorAll('[data-f]').forEach(l => l.classList.toggle('bad', !!v.errors[l.dataset.f]));
      f.querySelectorAll('[data-fe]').forEach(s => { s.textContent = v.errors[s.dataset.fe] || ''; });
      if (!editing && v.errors.business_id && !f.querySelector('[data-fe="business_id"]')) err.textContent = v.errors.business_id;
      if (!v.ok) { const bad = f.querySelector('.bad input,.bad textarea,.bad select'); if (bad) bad.focus(); return; }
      const body = { ...v.body }; if (started) delete body.starts_at;
      btn.disabled = true;
      const r = editing ? await api(`/api/host/events/${encodeURIComponent(ev.id)}`, { method: 'PATCH', body: JSON.stringify(body) })
        : await api('/api/host/events', { method: 'POST', body: JSON.stringify(body) });
      if (!L.live()) return; btn.disabled = false;
      if (r.status === 401) { L.close(); needSignIn(); return; }
      if (!okS(r.status) || !r.j) { err.textContent = refusal(r, 'That did not save. Try again.'); return; }
      const saved = r.j.event || r.j;
      L.close(); said(editing ? 'Saved.' : 'Draft created. Add tickets, then publish.');
      if (after) after(saved);
      if (!editing) eventPage(saved, after);
    });
  }

  /* ================= One event: actions, Scan tickets, Sales and check-ins, ticket types, the scan log ================= */
  function eventPage(ev0, after) {
    if (!ev0) return;
    let ev = ev0, sum = null, scans = [];
    const T = C(), L = layer('Event');
    const base = () => `${ev.image_url && T.httpsUrl(ev.image_url) ? `<img class="nvh-img" src="${esc(T.httpsUrl(ev.image_url))}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
      <div class="nvh-head"><h3>${esc(ev.title)}<span class="nvh-tag ${esc(ev.status || '')}">${esc(T.eventActions(ev).word)}</span></h3>
      <p>${esc([when(ev.starts_at) + (ev.ends_at ? ' to ' + when(ev.ends_at) : ''), ev.business_name || ev.place_name || ev.venue_name, ev.category].filter(Boolean).join(' · '))}</p>
      ${ev.description ? `<p>${esc(ev.description)}</p>` : ''}</div>`;
    const draw = () => {
      const a = T.eventActions(ev), b = bizOf(ev.business_id), tot = T.summaryTotals(sum), cur = T.summaryCurrency(sum), types = T.mergeTypes(ev.ticket_types, sum);
      const scroll = L.el.querySelector('.nvs-scroll'), y = scroll ? scroll.scrollTop : 0;
      L.body.innerHTML = `${base()}
        ${ev.status !== 'cancelled' && ev.event_status !== 'cancelled' ? `<button type="button" class="plgo nvh-scan" data-scan>${SCAN}Scan tickets</button>` : ''}
        <div class="nvh-two">${a.canPublish ? '<button type="button" class="plgo" data-pub>Publish</button>' : ''}${a.canEdit ? '<button type="button" class="plgo ghost" data-edit>Edit details</button>' : ''}${a.canCancel ? '<button type="button" class="plgo ghost" data-cancel>Cancel event</button>' : ''}</div>
        <p class="nvh-err" data-err role="alert"></p>
        <h3 class="pfsec" style="display:flex;justify-content:space-between;align-items:center">Sales and check-ins<span class="nvh-live"><i></i>LIVE</span></h3>
        ${sum ? `<div class="nvh-stats"><div><b>${num(tot.sold)}</b><span>Sold of ${num(tot.capacity)}</span></div><div><b>${num(tot.checked_in)}</b><span>Checked in</span></div><div><b>${esc(T.money(tot.gross_cents, cur))}</b><span>Gross sales</span></div></div>
          <div class="nvh-prog" role="group" aria-label="Check-in progress"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${tot.checkin_pct}"><i style="width:${tot.checkin_pct}%"></i></div><p>${esc(T.checkinLine(tot))}${tot.held ? ` · ${num(tot.held)} held at checkout` : ''}</p></div>`
          : '<div class="nvs-empty" data-sumwait>Loading sales…</div>'}
        <h3 class="pfsec">Tickets</h3>
        ${types.length ? `<div class="pfblock rows">${types.map(t => typeRow(t, cur)).join('')}</div>` : sum ? '<div class="nvs-empty"><b>No tickets yet</b>Add a ticket type: free or paid, with how many there are.</div>' : ''}
        ${a.canAddTickets ? '<button type="button" class="plgo ghost" data-addtype>Add ticket type</button>' : ''}
        ${b ? `<h3 class="pfsec">Payments</h3><div class="pfblock" data-pay>${payRow(b)}</div>` : ''}
        <h3 class="pfsec">Scans</h3>
        ${scans.length ? `<div class="pfblock nvh-log">${scans.map(scanRow).join('')}</div>` : '<div class="nvs-empty" style="padding:18px 10px">No scans yet. Scans from every door show here as they happen.</div>'}
        <p class="pfnote">Sales and scans refresh every 10 seconds while this page is open. The scan log never shows buyers’ contact details.</p>`;
      if (scroll) scroll.scrollTop = y;
      const on = (sel, fn) => { const el = L.body.querySelector(sel); if (el) el.addEventListener('click', fn); };
      on('[data-scan]', () => scan(ev));
      on('[data-pub]', () => setStatus('published'));
      on('[data-cancel]', () => confirmCancel());
      on('[data-edit]', () => eventForm(ev, saved => { if (saved && saved.id) { ev = { ...ev, ...saved }; draw(); } if (after) after(); }));
      on('[data-addtype]', () => typeForm(ev, null, refresh));
      L.body.querySelectorAll('[data-t]').forEach(x => x.addEventListener('click', () => typeForm(ev, types.find(t => String(t.id) === x.dataset.t), refresh)));
      wirePay(L.body.querySelector('[data-pay]'), async () => { const m = await api('/api/host/me'); if (okS(m.status) && m.j) me = m.j; if (L.live()) draw(); });
    };
    const setStatus = async status => {
      const err = L.body.querySelector('[data-err]'); err.textContent = '';
      if (status === 'published' && !T.mergeTypes(ev.ticket_types, sum).length) { err.textContent = 'Add at least one ticket type before publishing.'; return; }
      const r = await api(`/api/host/events/${encodeURIComponent(ev.id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }); if (!L.live()) return;
      if (!okS(r.status) || !r.j) { err.textContent = refusal(r, 'That did not save. Try again.'); return; }
      ev = { ...ev, ...(r.j.event || r.j) }; said(status === 'published' ? 'Published. People can find it and get tickets.' : 'The event is cancelled.'); draw(); if (after) after();
    };
    const confirmCancel = () => {
      const err = L.body.querySelector('[data-err]');
      err.innerHTML = `Cancel ${esc(ev.title)}? Free tickets stop working and it leaves the map. This can’t be undone. <button type="button" class="plgo stdanger" data-yes style="margin-top:10px">Yes, cancel the event</button><button type="button" class="plgo ghost" data-no style="margin-top:8px">Keep it</button>`;
      err.querySelector('[data-yes]').addEventListener('click', () => setStatus('cancelled'));
      err.querySelector('[data-no]').addEventListener('click', () => { err.textContent = ''; });
    };
    let busy = false;
    async function refresh() {
      if (busy || !L.live()) return; busy = true;
      const id = encodeURIComponent(ev.id);
      const [e, s, sc] = await Promise.all([api(`/api/host/events/${id}`), api(`/api/host/events/${id}/summary`), api(`/api/host/events/${id}/scans?limit=50`)]);
      busy = false; if (!L.live()) return;
      if (s.status === 401) { L.close(); needSignIn(); return; }
      if (s.status === 404 || s.status === 403) { loadingFail(L, s, 'This event is not available.'); return; }
      if (okS(e.status) && e.j && e.j.id) ev = { ...ev, ...e.j };
      if (okS(s.status) && s.j) sum = s.j;
      if (okS(sc.status) && sc.j) scans = sc.j.items || sc.j.scans || [];
      // a form or confirm open on this page is not redrawn under the person's fingers
      if (L.body.querySelector('[data-yes]')) return;
      draw();
      if (!okS(s.status) || !s.j) { // say so: in place of "Loading sales", or above the older numbers still shown
        const w = L.body.querySelector('[data-sumwait]') || L.body.querySelector('[data-err]');
        w.textContent = `${sum ? 'These numbers may be old.' : 'Sales did not load.'} Trying again every 10 seconds.`;
      }
    }
    draw(); refresh();
    L.every(() => { if (!document.hidden && L.onTop()) refresh(); }, 10000);
    const vis = () => { if (!L.live()) { document.removeEventListener('visibilitychange', vis); return; } if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', vis); L.then(() => document.removeEventListener('visibilitychange', vis));
  }
  function typeRow(t, cur) {
    const T = C(), cap = +t.capacity || 0, sold = +t.sold || 0, paused = t.active === false;
    return `<button type="button" class="pfgo nvh-type" data-t="${esc(t.id)}" style="display:block"><span style="display:flex;justify-content:space-between;gap:12px"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${esc(t.name)}</b>
      <small>${esc(T.price(t.price_cents, t.currency || cur))}${paused ? ' · Paused' : ''}${t.sales_end_at ? ` · Sales end ${esc(when(t.sales_end_at))}` : ''}</small></span><span class="v${paused ? ' dim' : ''}">${esc(T.money(t.gross_cents || 0, t.currency || cur))}</span></span>
      <span class="bar"><i style="width:${T.pct(sold, cap)}%"></i></span>
      <span class="nums"><span><b>${num(sold)}</b>sold</span><span><b>${num(t.held)}</b>held</span><span><b>${num(t.remaining)}</b>left</span><span><b>${num(t.checked_in)}</b>in</span></span></button>`;
  }
  function scanRow(s) {
    const T = C(), cls = s.result === 'admitted' ? 'ok' : s.result === 'already_used' ? 'warn' : 'no';
    return `<div class="pfrow"><span><span class="${cls}">${esc(T.scanWord(s.result))}</span><small>${esc([s.ticket_type_name, s.scanner_name].filter(Boolean).join(' · '))}</small></span><span class="v dim">${esc(clock(s.at || s.scanned_at || s.created_at))}</span></div>`;
  }
  /* Navi Door (door.js), built alongside; until it loads, say so instead of failing silently. */
  function scan(ev) {
    if (window.NAVI_DOOR && typeof NAVI_DOOR.open === 'function') { NAVI_DOOR.open({ id: ev.id, title: ev.title, starts_at: ev.starts_at }); return; }
    said('The ticket scanner did not load. Reload LETSNAVI and try again.');
  }

  /* ================= Add or edit a ticket type ================= */
  function typeForm(ev, t, after) {
    const T = C(), editing = !!t, b = bizOf(ev.business_id), canPay = b ? payOf(b) : undefined;
    const L = layer(editing ? 'Ticket type' : 'Add ticket type');
    const paused = editing && t.active === false;
    L.body.innerHTML = `${editing ? `<div class="nvh-head"><h3>${esc(t.name)}</h3><p>${esc(T.price(t.price_cents, t.currency))} · ${num(t.sold)} sold, ${num(t.held)} held${paused ? ' · Paused' : ''}</p></div>
      <button type="button" class="plgo ghost" data-pause>${paused ? 'Resume sales' : 'Pause sales'}</button>` : ''}
      <form class="nvh-form" novalidate>
      ${field('name', 'Name', `<input name="name" maxlength="80" autocomplete="off" value="${esc(editing ? t.name : '')}" placeholder="General admission">`)}
      ${editing ? '' : field('price', 'Price in US dollars', '<input name="price" inputmode="decimal" autocomplete="off" placeholder="0 for free">', canPay === false ? 'Free tickets work now. Paid tickets need payments set up for this business.' : 'Use 0 for a free ticket. Paid tickets start at $0.50.')}
      <div class="nvh-two">${field('capacity', 'How many', `<input name="capacity" type="number" min="1" max="100000" step="1" inputmode="numeric" value="${esc(editing ? t.capacity : '')}" placeholder="100">`)}
      ${editing ? '' : field('max_per_person', 'Per person', '<input name="max_per_person" type="number" min="1" max="10" step="1" inputmode="numeric" placeholder="10">')}</div>
      <div class="nvh-two">${field('sales_start_at', 'Sales start (optional)', `<input type="datetime-local" name="sales_start_local" value="${esc(editing && t.sales_start_at ? T.isoToLocal(t.sales_start_at) : '')}">`)}
      ${field('sales_end_at', 'Sales end (optional)', `<input type="datetime-local" name="sales_end_local" value="${esc(editing && t.sales_end_at ? T.isoToLocal(t.sales_end_at) : '')}">`)}</div>
      <p class="hint">With no dates, sales open now and close when the event ends, so tickets can be bought at the door.${editing ? ' The price can’t change once a ticket type exists.' : ''}</p>
      <p class="nvh-err" data-err role="alert"></p>
      <button type="submit" class="plgo">${editing ? 'Save' : 'Add tickets'}</button></form>`;
    const f = L.body.querySelector('form'), err = L.body.querySelector('[data-err]'), btn = f.querySelector('[type=submit]');
    const p = L.body.querySelector('[data-pause]');
    if (p) p.addEventListener('click', async () => {
      p.disabled = true;
      const r = await api(`/api/host/ticket-types/${encodeURIComponent(t.id)}`, { method: 'PATCH', body: JSON.stringify({ active: paused }) });
      if (!L.live()) return; p.disabled = false;
      if (!okS(r.status)) { err.textContent = refusal(r, 'That did not save. Try again.'); return; }
      said(paused ? 'Sales resumed.' : 'Sales paused. Tickets already sold still work.'); L.close(); if (after) after();
    });
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const F = n => f.elements.namedItem(n); // never f.name: that is the form's own name
      const v = T.validateTicketType({ name: F('name').value, price: F('price') ? F('price').value : undefined, capacity: F('capacity').value === '' ? NaN : Number(F('capacity').value),
        max_per_person: F('max_per_person') ? F('max_per_person').value : '', sales_start_local: F('sales_start_local').value, sales_end_local: F('sales_end_local').value },
        { editing, sold: t && t.sold, held: t && t.held, eventStartsAt: ev.starts_at, eventEndsAt: ev.ends_at, canTakePayments: canPay });
      f.querySelectorAll('[data-f]').forEach(l => l.classList.toggle('bad', !!v.errors[l.dataset.f]));
      f.querySelectorAll('[data-fe]').forEach(s => { s.textContent = v.errors[s.dataset.fe] || ''; });
      if (!v.ok) { const bad = f.querySelector('.bad input'); if (bad) bad.focus(); return; }
      btn.disabled = true;
      const r = editing ? await api(`/api/host/ticket-types/${encodeURIComponent(t.id)}`, { method: 'PATCH', body: JSON.stringify(v.body) })
        : await api(`/api/host/events/${encodeURIComponent(ev.id)}/ticket-types`, { method: 'POST', body: JSON.stringify(v.body) });
      if (!L.live()) return; btn.disabled = false;
      if (r.status === 401) { L.close(); needSignIn(); return; }
      if (!okS(r.status)) { err.textContent = refusal(r, 'That did not save. Try again.'); return; }
      said(editing ? 'Saved.' : 'Tickets added.'); L.close(); if (after) after();
    });
  }

  /* Settings > Account > Host events (settings.js draws the row). */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#pfSetAcct [data-act="host"]');
    if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); open();
  }, true);

  window.NAVI_HOST = { open };
})();
