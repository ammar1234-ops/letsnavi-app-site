/* Get tickets (ticketing spec §1 B, 4 Dec 2026): buying a Navi-sold event's tickets inside Atlas.
   - GET /api/events/{id}/tickets lists the ticket types. An empty list (or an event Navi does not know) keeps today's behaviour:
     the seller's own page opens, as the card's Tickets button always did.
   - Free: POST /api/tickets/orders with an Idempotency-Key, confirmed at once, "You're in", the ticket opens in Wallet.
   - Paid: the same POST answers a pending order with Stripe's client_secret and publishable_key; the card goes in Stripe's Payment
     Element, loaded and mounted exactly as premium.js does it. A pk_test_ key shows a TEST MODE note. Atlas never tells the backend
     a payment succeeded: after Stripe says yes it asks GET /api/tickets/orders/{id} until the order is confirmed or something else.
     The seats are held until order.hold_expires_at, and the page counts that down.
   Wired to the event card: the Tickets button (listing.js, data-act="tix") opens this sheet when the event has a Navi id (navi_api.js
   stopOf sets p.eid from NAVI's record); an event with a Navi id and no seller link gets a Get tickets button once Navi sells it. */
(() => {
  'use strict';
  const C = () => window.NAVI_TICKETCORE;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.needSignIn ? NAVI_SOCIAL.needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const said = t => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.said ? NAVI_SOCIAL.said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  const okS = s => s >= 200 && s < 300;
  const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const nativeTickets = () => !!(window.LetsNaviApp && (!Array.isArray(LetsNaviApp.can) || LetsNaviApp.can.indexOf('tickets') >= 0));
  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  /* The seller's page, as the card's Tickets button opened it before (listing.js go). Only an http(s) link. */
  const openSeller = url => { if (url && /^https?:\/\//i.test(url)) { window.open(url, '_blank', 'noopener'); return true; } return false; };

  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const TICK = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
  .nvt{padding:6px 16px 28px;max-width:560px;margin:0 auto;box-sizing:border-box}
  .nvt-head{margin:14px 0 0}
  .nvt-head h3{margin:0;font:700 20px/1.25 var(--mono,"Roboto Mono",monospace);color:#fff;overflow-wrap:anywhere}
  .nvt-head p{margin:6px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
  .nvt-types{display:flex;flex-direction:column;gap:10px;margin-top:16px}
  .nvs-layer .nvt .nvt-type{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:14px 16px;border-radius:16px;border:1px solid #1a1a1e!important;background:#09090b;color:#ececee;cursor:pointer;font:inherit;box-sizing:border-box}
  .nvs-layer .nvt .nvt-type[aria-checked=true]{border-color:var(--red,#ff1238)!important;box-shadow:0 0 0 1px var(--red,#ff1238) inset}
  .nvt-type:disabled{opacity:.5;cursor:default}
  .nvt-type .n{flex:1;min-width:0;overflow-wrap:anywhere}.nvt-type .n b{display:block;font:700 15px/1.3 var(--mono,"Roboto Mono",monospace);color:#fff}
  .nvt-type .n small{display:block;margin-top:4px;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.4}
  .nvt-type .n small.st{color:var(--red,#ff1238)}.nvt-type .n small.st.dim{color:var(--muted,#9b9ba1)}
  .nvt-type .p{flex:none;font-family:var(--pixel);font-size:14px;color:#fff;white-space:nowrap}
  .nvt-qty{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;padding:12px 16px;border:1px solid #141417;background:#09090b;border-radius:16px}
  .nvt-qty>span{font:600 14px var(--mono,"Roboto Mono",monospace);color:#ececee}
  .nvt-qty small{display:block;margin-top:3px;color:var(--muted,#9b9ba1);font:400 12px Inter,system-ui,sans-serif}
  .nvt-step{display:flex;align-items:center;gap:6px}
  .nvt-step button{width:40px;height:40px;border-radius:50%;border:1px solid #2a2c33;background:transparent;color:#fff;font:700 20px/1 var(--mono,"Roboto Mono",monospace);cursor:pointer;padding:0}
  .nvt-step button:disabled{opacity:.35;cursor:default}
  .nvt-step output{min-width:30px;text-align:center;font-family:var(--pixel);font-size:17px;color:#fff}
  .nvt-total{display:flex;justify-content:space-between;gap:12px;margin:14px 4px 0;font:600 14px var(--mono,"Roboto Mono",monospace);color:#ececee}
  .nvt-total b{font-family:var(--pixel);font-size:16px;color:#fff}
  .nvt .plgo{margin-top:16px}
  .nvt .plgo:disabled{opacity:.55;cursor:default}
  .nvt-err{margin:10px 2px 0;color:var(--red,#ff1238);font-size:14px;line-height:1.45;min-height:1em}
  .nvt-fine{margin:12px 2px 0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.5}
  .nvt-test{margin-top:14px;padding:10px 14px;border-radius:12px;border:1.5px dashed #f5a524;color:#f5a524;font:700 12px/1.45 var(--mono,"Roboto Mono",monospace);letter-spacing:.02em}
  .nvt-test span{display:block;font-weight:400;color:#d9d9de;margin-top:3px}
  .nvt-hold{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;padding:10px 14px;border-radius:12px;background:rgba(255,18,56,.1);color:#ececee;font-size:14px}
  .nvt-hold b{font-family:var(--pixel);font-size:15px;color:var(--red,#ff1238)}
  .nvt .nvt-card{margin-top:14px;padding:14px;border-radius:16px;background:#fff;min-height:120px}
  .nvt-done{text-align:center;padding:28px 8px 6px}
  .nvt-done i{display:grid;place-items:center;width:68px;height:68px;margin:0 auto 14px;border-radius:50%;background:var(--red,#ff1238);color:#fff}
  .nvt-done i.no{background:#2a2c33}
  .nvt-done h3{margin:0;font:700 22px/1.25 var(--mono,"Roboto Mono",monospace);color:#fff}
  .nvt-done p{margin:8px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5}
  .nvt-spin{width:28px;height:28px;margin:6px auto 12px;border-radius:50%;border:3px solid #2a2c33;border-top-color:var(--red,#ff1238);animation:nvt-spin 1s linear infinite}
  @keyframes nvt-spin{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.nvt-spin{animation:none}}
  .nvt-link{display:block;margin:12px auto 0;padding:6px;border:0;background:transparent;color:var(--muted,#9b9ba1);font:600 14px var(--mono,"Roboto Mono",monospace);text-decoration:underline;cursor:pointer}
  html[data-theme=light] .nvt-head h3,html[data-theme=light] .nvt-done h3,html[data-theme=light] .nvt-type .n b,html[data-theme=light] .nvt-type .p,html[data-theme=light] .nvt-step output,html[data-theme=light] .nvt-total b{color:#111216}
  html[data-theme=light] .nvs-layer .nvt .nvt-type,html[data-theme=light] .nvt-qty{background:#fff;border-color:#e4e5ea!important;color:#2b2d36}
  html[data-theme=light] .nvt-qty>span,html[data-theme=light] .nvt-total,html[data-theme=light] .nvt-hold{color:#2b2d36}
  html[data-theme=light] .nvt-step button{border-color:#d6d7dd;color:#111216}
  html[data-theme=light] .nvt-test{color:#a35f00;border-color:#d08a12}
  html[data-theme=light] .nvt-test span{color:#4a4c57}`;
  document.head.appendChild(css);

  function layer(name) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', name); el.dataset.nvt = '1';
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(name)}</h2></div><div class="nvs-scroll"><div class="nvt"><div class="nvs-empty">Loading…</div></div></div>`;
    const timers = new Set();
    const close = () => { el.remove(); document.removeEventListener('keydown', key); timers.forEach(t => clearInterval(t)); timers.clear(); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet') && [...document.querySelectorAll('.nvs-layer')].pop() === el) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el);
    return { el, body: el.querySelector('.nvt'), close, live: () => el.isConnected, every: (fn, ms) => { const t = setInterval(fn, ms); timers.add(t); return t; }, stop: t => { clearInterval(t); timers.delete(t); } };
  }
  const headHtml = ev => `<div class="nvt-head"><h3>${esc(ev.title || 'Tickets')}</h3>${ev.starts_at || ev.venue ? `<p>${esc([when(ev.starts_at), ev.venue].filter(Boolean).join(' · '))}</p>` : ''}</div>`;

  /* One Idempotency-Key per checkout attempt, per event: the same choice retried reuses it. */
  const keepers = new Map();
  const keeperOf = id => { if (!keepers.has(id)) keepers.set(id, C().keyKeeper()); return keepers.get(id); };
  /* A paid order still holding seats, per event, so Get tickets reopened after closing goes back to the card form. */
  const pending = new Map();

  /* ================= the sheet ================= */
  /* ev: {id (Navi event id), title, starts_at, venue, fallbackUrl (the seller's page)} */
  async function open(ev) {
    ev = ev || {};
    if (!C() || !UUID.test(String(ev.id || ''))) { openSeller(ev.fallbackUrl); return; }
    document.querySelectorAll('.nvs-layer[data-nvt]').forEach(x => x.remove());
    const L = layer('Get tickets');
    const r = await api(`/api/events/${encodeURIComponent(ev.id)}/tickets`); if (!L.live()) return;
    const items = okS(r.status) && r.j && Array.isArray(r.j.items) ? r.j.items : null;
    // Navi does not sell this event (an empty list, or one it may not show): the seller's page, as before
    if ((items && !items.length) || r.status === 404) {
      L.close();
      if (!openSeller(ev.fallbackUrl)) said('Tickets for this event are not sold on LETSNAVI.');
      return;
    }
    if (!items) {
      L.body.innerHTML = `${headHtml(ev)}<p class="nvt-err">${esc(r.status === 0 ? 'LETSNAVI can’t be reached right now. Try again in a moment.' : 'Tickets did not load. Try again.')}</p><button type="button" class="plgo" data-again>Try again</button>${ev.fallbackUrl ? '<button type="button" class="nvt-link" data-seller>See the seller’s page instead</button>' : ''}`;
      L.body.querySelector('[data-again]').addEventListener('click', () => { L.close(); open(ev); });
      const s = L.body.querySelector('[data-seller]'); if (s) s.addEventListener('click', () => openSeller(ev.fallbackUrl));
      return;
    }
    const held = pending.get(ev.id);
    if (held && !C().holdLeft(held.hold_expires_at).over) { resume(L, ev, held.id); return; }
    choose(L, ev, C().sortTypes(items));
  }

  function choose(L, ev, items) {
    const T = C();
    let pick = (items.find(t => T.typeState(t).canBuy) || {}).id || null, qty = 1;
    const cur = () => items.find(t => t.id === pick) || null;
    const typeRow = t => { const s = T.typeState(t);
      return `<button type="button" class="nvt-type" role="radio" data-k="${esc(t.id)}" aria-checked="${t.id === pick}"${s.canBuy ? '' : ' disabled'}>
        <span class="n"><b>${esc(t.name)}</b>${t.description ? `<small>${esc(t.description)}</small>` : ''}<small class="st${s.state === 'on_sale' ? ' dim' : ''}">${esc(s.text)}</small></span>
        <span class="p">${esc(T.price(t.price_cents, t.currency))}</span></button>`; };
    const anyBuy = items.some(t => T.typeState(t).canBuy);
    L.body.innerHTML = `${headHtml(ev)}
      <div class="nvt-types" role="radiogroup" aria-label="Choose a ticket">${items.map(typeRow).join('')}</div>
      ${anyBuy ? `<div class="nvt-qty"><span>Tickets<small data-lim></small></span><span class="nvt-step"><button type="button" data-q="-1" aria-label="One fewer">−</button><output data-n aria-live="polite">1</output><button type="button" data-q="1" aria-label="One more">+</button></span></div>
      <div class="nvt-total"><span>Total</span><b data-tot></b></div>
      <button type="button" class="plgo" data-go></button><p class="nvt-err" data-err role="alert"></p>
      <p class="nvt-fine">Your tickets go in Wallet. Show the code at the door; it changes every 30 seconds, so a screenshot won’t work.</p>`
      : `<div class="nvs-empty"><b>Nothing on sale right now</b>${items.every(t => T.typeState(t).state === 'sold_out') ? 'Every ticket is sold out.' : 'Check back when sales open.'}</div>`}
      ${ev.fallbackUrl ? '<button type="button" class="nvt-link" data-seller>See the seller’s page instead</button>' : ''}`;
    const sell = L.body.querySelector('[data-seller]'); if (sell) sell.addEventListener('click', () => openSeller(ev.fallbackUrl));
    if (!anyBuy) return;
    const go = L.body.querySelector('[data-go]'), err = L.body.querySelector('[data-err]');
    const paint = () => {
      const t = cur(); if (!t) return; qty = T.clampQty(qty, t);
      const hi = T.qtyMax(t);
      L.body.querySelector('[data-n]').textContent = String(qty);
      L.body.querySelector('[data-q="-1"]').disabled = qty <= 1;
      L.body.querySelector('[data-q="1"]').disabled = qty >= hi;
      L.body.querySelector('[data-lim]').textContent = qty >= hi ? T.qtyLimitText(t) : '';
      const free = T.isFree(t);
      L.body.querySelector('[data-tot]').textContent = free ? 'Free' : T.money(t.price_cents * qty, t.currency);
      go.textContent = !signedIn() ? 'Sign in to get tickets' : free ? `Get ${qty === 1 ? 'my free ticket' : `${qty} free tickets`}` : `Continue to payment · ${T.money(t.price_cents * qty, t.currency)}`;
    };
    L.body.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
      pick = b.dataset.k; L.body.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-checked', String(x === b))); err.textContent = ''; paint(); }));
    L.body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { qty += +b.dataset.q; err.textContent = ''; paint(); }));
    go.addEventListener('click', async () => {
      if (!signedIn()) { L.close(); needSignIn(); return; }
      const t = cur(); if (!t) return;
      go.disabled = true; const was = go.textContent; go.textContent = T.isFree(t) ? 'Getting your tickets…' : 'Holding your seats…'; err.textContent = '';
      const k = keeperOf(ev.id).key(t.id, qty);
      const r = await api('/api/tickets/orders', { method: 'POST', headers: { 'Idempotency-Key': k }, body: JSON.stringify({ ticket_type_id: t.id, quantity: qty }) });
      if (!L.live()) return;
      if (r.status === 401) { try { if (window.NAVI_AUTH) NAVI_AUTH.out('expired'); else localStorage.removeItem('atlas.signedin'); } catch (e) {} L.close(); needSignIn(); return; }
      if (!okS(r.status) || !r.j || !r.j.order) {
        go.disabled = false; go.textContent = was; err.textContent = T.orderRefusal(r.status, r.j);
        // a refusal that is final for this choice (sold out, not on sale, over the limit) frees the key for the next try
        if (r.status === 409 || r.status === 404 || r.status === 422) keeperOf(ev.id).reset();
        return;
      }
      settle(L, ev, r.j, t);
    });
    paint();
  }

  /* What the order says next: confirmed, the card form, or a final word. */
  function settle(L, ev, res, t) {
    const o = res.order, v = C().orderView(o);
    if (v.state === 'confirmed') { done(L, ev, res); return; }
    if (v.state === 'pending' && res.payment && res.payment.client_secret) { pending.set(ev.id, { id: o.id, hold_expires_at: o.hold_expires_at }); pay(L, ev, res, t); return; }
    if (v.state === 'pending') { wait(L, ev, o.id); return; }
    final(L, ev, v);
  }

  /* ================= paying: Stripe's Payment Element, as premium.js mounts it ================= */
  let stripeLoad = null;
  const loadStripe = () => stripeLoad || (stripeLoad = new Promise((ok, no) => {
    if (window.Stripe) { ok(window.Stripe); return; }
    const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.async = true;
    s.onload = () => ok(window.Stripe); s.onerror = () => { stripeLoad = null; no(new Error('stripe')); };
    document.head.appendChild(s);
  }));
  async function pay(L, ev, res, t) {
    const T = C(), o = res.order, p = res.payment, test = T.isTestKey(p.publishable_key);
    const total = T.money(o.total_cents, o.currency);
    L.body.innerHTML = `${headHtml(ev)}
      ${test ? '<div class="nvt-test" role="note">TEST MODE · no real money moves<span>Use the test card 4242 4242 4242 4242, any future date and any CVC.</span></div>' : ''}
      <div class="nvt-hold" data-holdbox><span>${esc(o.quantity)} × ${esc(t ? t.name : 'ticket')} held for you</span><b data-hold></b></div>
      <div class="nvt-total"><span>Total</span><b>${esc(total)}</b></div>
      <div class="nvt-card" data-card><div class="nvs-empty" style="color:#555">Loading the secure card form…</div></div>
      <p class="nvt-err" data-err role="alert"></p><button type="button" class="plgo" data-pay disabled>Pay ${esc(total)}</button>
      <p class="nvt-fine">Card details go straight to Stripe. LETSNAVI never sees your card number. Your tickets appear once Stripe confirms the payment.</p>`;
    const err = L.body.querySelector('[data-err]'), btn = L.body.querySelector('[data-pay]'), hold = L.body.querySelector('[data-hold]');
    let paying = false;
    const tick = () => {
      const h = T.holdLeft(o.hold_expires_at); if (!hold.isConnected) { L.stop(timer); return; }
      hold.textContent = h.text;
      if (h.over && !paying) { L.stop(timer); wait(L, ev, o.id, true); }
    };
    const timer = L.every(tick, 1000); tick();
    let stripe, elements;
    try {
      const S = await loadStripe(); if (!L.live()) return;
      stripe = S(p.publishable_key);
      elements = stripe.elements({ clientSecret: p.client_secret, appearance: { theme: 'stripe', variables: { colorPrimary: '#ff1238', borderRadius: '12px', fontFamily: 'Inter, system-ui, sans-serif' } } });
      const box = L.body.querySelector('[data-card]'); box.innerHTML = '';
      const el = elements.create('payment', { layout: 'tabs' }); el.mount(box);
      el.on('ready', () => { btn.disabled = false; });
    } catch (e) { err.textContent = 'The card form did not load. Check your connection and try again.'; return; }
    btn.addEventListener('click', async () => {
      btn.disabled = true; err.textContent = ''; paying = true; btn.textContent = 'Paying…';
      const back = location.origin + location.pathname + '?tickets_order=' + encodeURIComponent(o.id) + '&tickets_event=' + encodeURIComponent(ev.id);
      const r = await stripe.confirmPayment({ elements, confirmParams: { return_url: back }, redirect: 'if_required' });
      if (!L.live()) return;
      if (r.error) { paying = false; err.textContent = r.error.message || 'Your card was not accepted. Nothing was charged.'; btn.disabled = false; btn.textContent = `Pay ${total}`; return; }
      L.stop(timer); wait(L, ev, o.id);
    });
  }

  /* After Stripe said yes (or a hold ran out): ask the backend until the order is settled. Only Stripe's webhook confirms it. */
  async function wait(L, ev, orderId, holdOver) {
    const T = C();
    L.body.innerHTML = `${headHtml(ev)}<div class="nvt-done"><div class="nvt-spin" aria-hidden="true"></div><h3>${holdOver ? 'Checking your order' : 'Confirming your payment'}</h3><p>${holdOver ? 'Your seat hold has run out. Checking whether a payment arrived…' : 'This usually takes a few seconds.'}</p></div>`;
    const t0 = Date.now();
    for (let i = 0; ; i++) {
      const r = await api(`/api/tickets/orders/${encodeURIComponent(orderId)}`); if (!L.live()) return;
      if (r.status === 401) { L.close(); needSignIn(); return; }
      if (okS(r.status) && r.j && r.j.order) {
        const v = T.orderView(r.j.order);
        if (v.state === 'confirmed') { done(L, ev, r.j); return; }
        if (v.done) { final(L, ev, v); return; }
        // still pending and its hold not over: someone came back early, so the card form again
        if (holdOver && r.j.payment && !T.holdLeft(r.j.order.hold_expires_at).over) { pay(L, ev, r.j, null); return; }
      }
      const d = T.pollDelay(i, Date.now() - t0);
      if (d == null) break;
      await new Promise(ok => setTimeout(ok, d)); if (!L.live()) return;
    }
    pending.delete(ev.id);
    L.body.innerHTML = `${headHtml(ev)}<div class="nvt-done"><i class="no">${TICK}</i><h3>Payment sent</h3><p>Stripe has not confirmed it yet. Your tickets appear in Wallet as soon as it does, usually within a minute. If the payment does not go through, nothing is charged.</p></div>
      <button type="button" class="plgo" data-w${nativeTickets() ? ' data-ln-native="tickets"' : ''}>Open Wallet tickets</button>`;
    L.body.querySelector('[data-w]').addEventListener('click', () => { L.close(); if (!nativeTickets() && window.NAVI_WALLET) { NAVI_WALLET.refresh(); NAVI_WALLET.tickets(); } });
  }
  /* Reopened while a paid order still holds seats: straight back to the card form. */
  async function resume(L, ev, orderId) {
    const r = await api(`/api/tickets/orders/${encodeURIComponent(orderId)}`); if (!L.live()) return;
    if (okS(r.status) && r.j && r.j.order) { settle(L, ev, r.j, null); return; }
    pending.delete(ev.id); L.close(); open(ev);
  }

  function done(L, ev, res) {
    pending.delete(ev.id); keeperOf(ev.id).reset();
    const tickets = (res && res.tickets) || [], n = tickets.length || (res && res.order && res.order.quantity) || 1;
    try { window.NAVI_WALLET && NAVI_WALLET.refresh(); } catch (e) {}
    L.body.innerHTML = `<div class="nvt-done"><i>${TICK}</i><h3>You’re in</h3><p>${n === 1 ? 'Your ticket is' : `Your ${n} tickets are`} in Wallet for ${esc(ev.title || 'the event')}. Show the code at the door.</p></div>
      <button type="button" class="plgo" data-w${nativeTickets() ? ' data-ln-native="tickets"' : ''}>${n === 1 ? 'See my ticket' : 'See my tickets'}</button>
      <button type="button" class="nvt-link" data-x>Done</button>`;
    L.body.querySelector('[data-x]').addEventListener('click', L.close);
    L.body.querySelector('[data-w]').addEventListener('click', () => {
      L.close(); if (nativeTickets() || !window.NAVI_WALLET) return; // the iPhone app's own tickets screen takes the tap
      if (tickets.length === 1) NAVI_WALLET.ticket(tickets[0]); else NAVI_WALLET.tickets();
    });
  }
  function final(L, ev, v) {
    pending.delete(ev.id); keeperOf(ev.id).reset();
    L.body.innerHTML = `${headHtml(ev)}<div class="nvt-done"><i class="no">${TICK}</i><h3>${esc(v.title)}</h3><p>${esc(v.text)}</p></div>
      <button type="button" class="plgo" data-again>Start again</button><button type="button" class="nvt-link" data-x>Close</button>`;
    L.body.querySelector('[data-x]').addEventListener('click', L.close);
    L.body.querySelector('[data-again]').addEventListener('click', () => { L.close(); open(ev); });
  }

  /* ================= the event card ================= */
  /* The place the action row stands for (listing.js fillRow keeps it on the row as _place). */
  const eventOf = el => { const row = el && el.closest && el.closest('.lbtns,.pfbtns'); const p = row && row._place && row._place.p; return p && p.t ? p : null; };
  const evArgs = (p, href) => ({ id: p.eid, title: p.t, starts_at: p.s, venue: p.v, fallbackUrl: href || p.tu || '' });
  /* The Tickets button: Navi's own sheet for an event with a Navi id, else the seller's page as before (listing.js's own listener). */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-act="tix"]'); if (!b) return;
    const p = eventOf(b); if (!p || !UUID.test(String(p.eid || ''))) return;
    e.preventDefault(); e.stopImmediatePropagation(); open(evArgs(p, b.dataset.href));
  }, true);
  /* An event with a Navi id but no seller link (a host's own event) gets a Get tickets button once Navi sells it. */
  const sells = new Map(); // event id -> Promise<boolean>, for this page's life
  const sellsTickets = id => { if (!sells.has(id)) sells.set(id, api(`/api/events/${encodeURIComponent(id)}/tickets`).then(r => { const y = okS(r.status) && r.j && Array.isArray(r.j.items) && r.j.items.length > 0; if (r.status === 0 || r.status >= 500) sells.delete(id); return y; })); return sells.get(id); };
  function addButtons() {
    document.querySelectorAll('#cbCard .lbtns, #pfSheet .pfbtns').forEach(row => {
      const p = row._place && row._place.p; if (!p || !p.t || !UUID.test(String(p.eid || '')) || row.querySelector('[data-act="tix"]') || row._nvt === p) return;
      row._nvt = p;
      sellsTickets(p.eid).then(y => {
        if (!y || !row.isConnected || row.querySelector('[data-act="tix"]') || !row._place || row._place.p !== p) return;
        const b = document.createElement('button'); b.type = 'button'; b.dataset.act = 'tix'; b.dataset.href = ''; b.textContent = 'Get tickets';
        b.setAttribute('aria-label', `Get tickets for ${p.t}`);
        const at = row.querySelector('[data-act="dir"]'); if (at) at.after(b); else row.prepend(b);
      });
    });
  }
  let pend = 0;
  new MutationObserver(() => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; addButtons(); }); }).observe(document.body, { childList: true, subtree: true });

  /* Back from a bank check (3-D Secure) or a redirecting payment method: carry on confirming that order. */
  try {
    const q = new URLSearchParams(location.search), oid = q.get('tickets_order'), eid = q.get('tickets_event');
    if (oid && UUID.test(oid)) {
      q.delete('tickets_order'); q.delete('tickets_event'); q.delete('payment_intent'); q.delete('payment_intent_client_secret'); q.delete('redirect_status');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
      window.addEventListener('load', () => setTimeout(() => { const L = layer('Get tickets'); wait(L, { id: eid && UUID.test(eid) ? eid : '', title: 'Your tickets' }, oid); }, 1200));
    }
  } catch (e) {}

  window.NAVI_TICKETS = { open };
})();
