/* LETSNAVI Premium: buy, manage, cancel (Ammar, 27 Nov 2026: "Build all the missing features now, follows and Premium first").
   Settings > LETSNAVI Premium opens this page.
   - In the iPhone app: one button hands over to the app's own Premium screen (Apple in-app purchase, restore included). The
     shell catches [data-ln-native="premium"] and opens it; card payments never show inside the app.
   - On the web: the plans (GET /api/billing/premium/plans: one monthly plan and eligible free trial days), then checkout
     (POST /api/billing/premium/checkout {plan}; a billing address first when Stripe Tax asks for one), the card in Stripe's
     Payment Element, and Premium turning on once Stripe tells LETSNAVI (the page checks /api/auth/me for a little while).
     Subscribers get Manage or cancel (POST /api/billing/premium/portal, Stripe's portal). Premium billed by Apple is managed
     in the iPhone's Settings, and the page says so.
   Built in its own file: settings.js draws the row; this page replaces the status-only page it used to open. */
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inApp = () => !!(window.LetsNaviApp && Array.isArray(LetsNaviApp.can) && LetsNaviApp.can.indexOf('premium') >= 0);
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.needSignIn ? NAVI_SOCIAL.needSignIn() : NAVI_API.signin(); } catch (e) {} };
  const said = t => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.said ? NAVI_SOCIAL.said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  /* The app's own Premium screen needs the app to hold this map's session. It used to learn it only from a sign in made
     inside the app, so a person already signed in was asked to sign in again before the free trial (Ammar, 13 Dec 2026).
     The page hands the session over (POST /api/auth/app-session answers only the app's WebView) when it loads signed in,
     and again just before Premium opens; the app reads the account before the screen shows. */
  let handed = null, handedAt = 0;
  function handOver(again) {
    if (!inApp() || !signedIn() || !window.LetsNaviNative) return Promise.resolve(false);
    if (handed && !again) return handed;
    handed = fetch('/api/auth/app-session', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' } })
      .then(r => r.ok ? r.json() : null)
      .then(j => {
        if (!j || typeof j.token !== 'string') { handed = null; return false; }
        LetsNaviNative.postMessage(JSON.stringify({ type: 'session', token: j.token })); handedAt = Date.now(); return true;
      })
      .catch(() => { handed = null; return false; });
    return handed;
  }
  async function openInApp(btn) {
    const was = btn.textContent; btn.disabled = true; btn.textContent = 'Opening…';
    const stale = !handedAt || Date.now() - handedAt >= 5 * 60 * 1000;
    const ok = await handOver(stale);
    // the app reads the account for the session it was just given; give it a moment before its screen asks
    const wait = ok ? Math.max(0, 1500 - (Date.now() - handedAt)) : 0;
    if (wait) await new Promise(r => setTimeout(r, wait));
    btn.disabled = false; btn.textContent = was;
    if (!ok) { said('Could not verify your session with the app. Please try again.'); return; }
    try { LetsNaviNative.postMessage(JSON.stringify({ type: 'open', screen: 'premium' })); } catch (e) {}
  }
  if (inApp()) {
    setTimeout(() => handOver(false), 1200);
    window.addEventListener('navi:auth', e => { if (e.detail && e.detail.signedIn) handOver(true); });
  }
  // Every Premium button ([data-ln-native="premium"], this page's or one the app adds) gets the session first.
  // on window, so it runs before the app's own click catcher on the document
  window.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-ln-native="premium"]');
    if (!b || !inApp() || !signedIn() || Date.now() - handedAt < 5 * 60 * 1000) return;
    e.preventDefault(); e.stopImmediatePropagation(); openInApp(b);
  }, true);
  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const detail = (r, fallback) => { const d = r && r.j && r.j.detail; return typeof d === 'string' ? d : (d && d.message) || fallback; };
  const money = (cents, cur) => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: (cur || 'usd').toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100); } catch (e) { return '$' + (cents / 100).toFixed(2); } };
  const PLAN = { monthly: 'Monthly' };
  const PER = { month: 'a month', year: 'a year' };
  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
  .nvp{padding:16px;display:flex;flex-direction:column;gap:14px;font-family:var(--sans,Inter,system-ui,-apple-system,sans-serif)}
  .nvp h3{margin:0;font:700 22px/1.2 Inter,system-ui,sans-serif}
  .nvp .lead{margin:0;color:var(--muted,#9b9ba1);font-size:15px;line-height:1.5}
  .nvp ul{margin:0;padding:0 0 0 18px;font-size:15px;line-height:1.6}
  .nvp label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted,#9b9ba1)}
  .nvp input{width:100%;box-sizing:border-box;font:500 15px Inter,system-ui,sans-serif;color:var(--text,#fff);background:var(--fill-2,#15161b);border:1px solid var(--line-2,#2a2c33);border-radius:12px;padding:12px 14px;outline:none}
  .nvp input:focus{border-color:var(--red,#ff1238)}
  html[data-theme=light] .nvp input{background:#fff;color:#111216;border-color:#d6d7dd}
  .nvp-plans{display:flex;flex-direction:column;gap:10px}
  .nvp-plan{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:14px 16px;border-radius:16px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:inherit;cursor:pointer;font:inherit}
  .nvs-layer .nvp .nvp-plan{border:1px solid var(--line-2,#2a2c33)!important}
  .nvs-layer .nvp .nvp-plan[aria-checked=true]{border-color:var(--red,#ff1238)!important;box-shadow:0 0 0 1px var(--red,#ff1238) inset!important}
  .nvp-plan:disabled{opacity:.55;cursor:default}
  .nvp-plan .n{flex:1;min-width:0}.nvp-plan .n b{display:block;font-size:15px}.nvp-plan .n small{display:block;color:var(--muted,#9b9ba1);font-size:13px;margin-top:3px;line-height:1.35}
  .nvp-plan .p{flex:none;font-weight:700;font-size:15px}
  .nvp-go{min-height:50px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:700 16px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .nvp-go.alt{background:transparent;color:var(--text,#fff);border:1px solid var(--line-2,#2a2c33)}
  .nvp-go:disabled{opacity:.55}
  .nvp .fine{margin:0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.5}
  .nvp .err{color:var(--red,#ff1238);font-size:14px;min-height:1em;margin:0}
  .nvp-card{padding:14px;border-radius:16px;background:#fff}
  .nvp-badge{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;padding:7px 14px;border-radius:999px;background:var(--red,#ff1238);color:#fff;font:700 13px/1 Inter,system-ui,sans-serif}
  html[data-theme=light] .nvp-plan{background:#fff}
  html[data-theme=light] .nvp-go.alt{color:#111216}`;
  document.head.appendChild(css);

  function layer(title) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title); el.dataset.nvp = '1';
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const close = () => { el.remove(); try { window.NAVI_SETTINGS && NAVI_SETTINGS.reload(); } catch (e) {} };
    el.querySelector('[data-back]').addEventListener('click', close);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }

  let stripeLoad = null;
  const loadStripe = () => stripeLoad || (stripeLoad = new Promise((ok, no) => {
    if (window.Stripe) { ok(window.Stripe); return; }
    const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.async = true;
    s.onload = () => ok(window.Stripe); s.onerror = () => { stripeLoad = null; no(new Error('stripe')); };
    document.head.appendChild(s);
  }));

  /* Premium turns on when Stripe's webhook reaches LETSNAVI, a few seconds after the card goes through. */
  async function waitForPremium(seconds = 30) {
    for (let i = 0; i < seconds / 2; i++) {
      const r = await api('/api/auth/me'); if (r.status === 200 && r.j && r.j.premium) return true;
      await new Promise(ok => setTimeout(ok, 2000));
    }
    return false;
  }

  async function open() {
    if (!signedIn()) { needSignIn(); return; }
    document.querySelectorAll('.nvs-layer[aria-label="LETSNAVI Premium"]').forEach(x => x.remove());
    const L = layer('LETSNAVI Premium'); L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const [me, pl] = await Promise.all([api('/api/auth/me'), api('/api/billing/premium/plans')]);
    if (me.status === 401) { L.close(); needSignIn(); return; }
    // no answer is not "no Premium": never show the plans to someone who may already pay
    if (me.status !== 200 || !me.j) {
      L.body.innerHTML = '<div class="nvp"><p class="lead">Your membership did not load.</p><button type="button" class="nvp-go alt" data-again>Try again</button></div>';
      L.body.querySelector('[data-again]').addEventListener('click', () => open()); return;
    }
    const on = !!me.j.premium;
    const perks = '<ul><li>Ask NAVI as much as you like, with no monthly limit</li><li>Plan full days and tours with NAVI</li><li>Support LETSNAVI as it grows to more cities</li></ul>';
    if (on) { drawOn(L, perks); addOwnReferral(L); return; }
    if (inApp()) {
      const trial = pl.j && +pl.j.trial_days === 14 ? 14 : 0;
      const trialNote = trial ? `${trial} days free for eligible new subscribers` : 'Cancel any time';
      const cta = trial ? `Start your ${trial}-day free trial` : 'Subscribe to Premium';
      const fine = trial
        ? `Free for ${trial} days, then $4.99 a month until you cancel. Cancel any time before the trial ends and you pay nothing. Premium in the app is bought, restored and cancelled with your Apple ID.`
        : '$4.99 a month until you cancel. Premium in the app is bought, restored and cancelled with your Apple ID.';
      L.body.innerHTML = `<div class="nvp"><h3>LETSNAVI Premium</h3>${perks}
        <div class="nvp-plans" role="radiogroup" aria-label="Choose a plan">
          <button type="button" class="nvp-plan" role="radio" data-k="monthly" aria-checked="true">
            <span class="n"><b>Monthly</b><small>${trialNote}</small></span>
            <span class="p">$4.99 <small style="font-weight:500;color:var(--muted,#9b9ba1)">a month</small></span>
          </button>
        </div>
        <button type="button" class="nvp-go" data-ln-native="premium">${cta}</button>
        <p class="fine">${fine}</p></div>`;
      return;
    }
    const plans = pl.status === 200 && pl.j && Array.isArray(pl.j.plans) ? pl.j.plans.filter(p => p.key === 'monthly' && p.available && p.amount_cents === 499 && p.currency === 'usd' && p.interval === 'month') : [];
    const trial = pl.j && +pl.j.trial_days === 14 ? 14 : 0;
    if (!plans.length) { L.body.innerHTML = `<div class="nvp"><h3>LETSNAVI Premium</h3>${perks}<p class="lead">The $4.99 monthly offer is being updated. Please try again shortly.</p></div>`; if (pl.j && pl.j.referral_access_days === 14) { addReferral(L); addOwnReferral(L); } return; }
    let pick = (plans.find(p => p.eligible && p.key === 'monthly') || plans.find(p => p.eligible) || {}).key;
    L.body.innerHTML = `<div class="nvp"><h3>LETSNAVI Premium</h3>${perks}
      <div class="nvp-plans" role="radiogroup" aria-label="Choose a plan">${plans.map(p => {
        const yearNote = p.interval === 'year' ? `About ${money(Math.round(p.amount_cents / 12), p.currency)} a month` : '';
        const why = p.eligible ? yearNote : (p.why_not || 'Not available on this account.');
        return `<button type="button" class="nvp-plan" role="radio" data-k="${esc(p.key)}" aria-checked="${p.key === pick}"${p.eligible ? '' : ' disabled'}>
          <span class="n"><b>${esc(PLAN[p.key] || p.key)}</b>${why ? `<small>${esc(why)}</small>` : ''}</span><span class="p">${money(p.amount_cents, p.currency)} <small style="font-weight:500;color:var(--muted,#9b9ba1)">${PER[p.interval] || ''}</small></span></button>`; }).join('')}</div>
      <button type="button" class="nvp-go" data-go${pick ? '' : ' disabled'}>${trial ? `Start your ${trial}-day free trial` : 'Continue'}</button>
      <p class="err" data-err></p>
      <p class="fine">${trial ? `Free for ${trial} days, then the price above until you cancel. Cancel any time before the trial ends and you pay nothing. ` : 'Renews until you cancel. '}You can cancel in Settings > LETSNAVI Premium.</p></div>`;
    const body = L.body;
    body.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
      pick = b.dataset.k; body.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      body.querySelector('[data-go]').disabled = false; }));
    body.querySelector('[data-go]').addEventListener('click', e => checkout(L, pick, null, e.currentTarget));
    if (pl.j && pl.j.referral_access_days === 14) { addReferral(L); addOwnReferral(L); }
  }

  async function addOwnReferral(L) {
    const box = document.createElement('div'); box.className = 'nvp';
    box.innerHTML = `<h3>Give 2 weeks, get 2 weeks</h3><p>Share your code so friends get 14 days of Premium free without subscribing with Apple ID, and you get 14 days free too (up to 3 uses).</p><p class="fine" data-ref-meta>Loading your referral code…</p>
      <div data-ref-edit><label>Your referral code <input name="code" autocomplete="off" minlength="2" maxlength="32"></label>
      <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="nvp-go alt" data-ref-save style="flex:1;margin-top:0">Save code</button><button type="button" class="nvp-go alt" data-ref-copy style="flex:none;width:auto;padding:0 16px;margin-top:0">Copy</button></div>
      <p role="status" aria-live="polite"></p></div>`;
    L.body.appendChild(box);
    const input = box.querySelector('input[name="code"]'), meta = box.querySelector('[data-ref-meta]'), status = box.querySelector('[role="status"]'), saveBtn = box.querySelector('[data-ref-save]');
    const r = await api('/api/billing/premium/referral');
    if (r.status === 200 && r.j) {
      input.value = r.j.code || '';
      const used = typeof r.j.uses_count === 'number' ? r.j.uses_count : 0;
      const maxU = typeof r.j.max_uses === 'number' ? r.j.max_uses : 3;
      meta.textContent = `${used} / ${maxU} uses used · ${Math.max(0, maxU - used)} remaining`;
    } else {
      meta.textContent = 'Set a username or custom code (2–32 chars).';
    }
    box.querySelector('[data-ref-copy]').addEventListener('click', async () => {
      if (!input.value.trim()) return;
      try { await navigator.clipboard.writeText(input.value.trim()); status.textContent = 'Referral code copied.'; } catch (e) { status.textContent = 'Code: ' + input.value.trim(); }
    });
    saveBtn.addEventListener('click', async () => {
      const code = input.value.trim();
      if (code.length < 2) { status.textContent = 'Code must be at least 2 characters.'; return; }
      saveBtn.disabled = true; status.textContent = 'Saving…';
      const res = await api('/api/billing/premium/referral/code', { method: 'PUT', body: JSON.stringify({ code }) });
      saveBtn.disabled = false;
      if (res.status === 200 && res.j) {
        input.value = res.j.code || code;
        const used = typeof res.j.uses_count === 'number' ? res.j.uses_count : 0;
        const maxU = typeof res.j.max_uses === 'number' ? res.j.max_uses : 3;
        meta.textContent = `${used} / ${maxU} uses used · ${Math.max(0, maxU - used)} remaining`;
        status.textContent = 'Referral code saved.';
      } else {
        status.textContent = detail(res, 'Could not update referral code.');
      }
    });
  }

  // This is free access, not a trial subscription: no StoreKit or card call.
  function addReferral(L) {
    const box = document.createElement('div'); box.className = 'nvp';
    box.innerHTML = `<h3>Have a referral code?</h3><p>Get 14 days of Premium without subscribing. No payment method and no automatic renewal.</p>
      <form><label>Referral code <input name="referral" autocomplete="off" required minlength="2" maxlength="32"></label>
      <button type="submit" class="nvp-go alt">Redeem free access</button><p role="status" aria-live="polite"></p></form>`;
    L.body.appendChild(box);
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const button = box.querySelector('button'), status = box.querySelector('[role="status"]');
      button.disabled = true; status.textContent = 'Checking code…';
      const username = box.querySelector('input').value.trim();
      const r = await api('/api/billing/premium/referral/redeem', {method:'POST',body:JSON.stringify({username})});
      const until = r.j && Date.parse(r.j.until);
      if (r.status === 200 && r.j && r.j.premium === true && r.j.will_renew === false && Number.isFinite(until) && until > Date.now()) {
        status.textContent = 'Premium access is on until ' + new Date(until).toLocaleDateString() + '. No subscription was started.';
        box.querySelector('input').disabled = true;
        try { window.dispatchEvent(new CustomEvent('navi:auth', {detail:{signedIn:true}})); } catch (e) {}
        setTimeout(() => { L.close(); open(); }, 1500);
      } else {
        status.textContent = r.status === 404 && (!r.j || typeof r.j.detail !== 'string' || r.j.detail === 'Not Found') ? 'Referral access is being updated. Please try again shortly.' : detail(r, 'That code could not be redeemed. Try again.');
        button.disabled = false;
      }
    });
  }

  function drawOn(L, perks) {
    // In the iPhone app everything goes through Apple (Ammar, 6 Dec 2026): Manage or cancel opens the app's own Premium
    // screen (Apple's subscriptions sheet, Restore purchases), never a card or Stripe page (App Review 3.1.1).
    if (inApp()) {
      L.body.innerHTML = `<div class="nvp"><span class="nvp-badge">Premium is on</span><h3>Thanks for supporting LETSNAVI</h3>${perks}
        <button type="button" class="nvp-go alt" data-ln-native="premium">Manage or cancel</button>
        <p class="fine">Premium in the app is managed, restored and cancelled with your Apple ID.</p></div>`;
      return;
    }
    L.body.innerHTML = `<div class="nvp"><span class="nvp-badge">Premium is on</span><h3>Thanks for supporting LETSNAVI</h3>${perks}
      <button type="button" class="nvp-go alt" data-manage>Manage or cancel</button><p class="err" data-err></p></div>`;
    L.body.querySelector('[data-manage]').addEventListener('click', async e => {
      const b = e.currentTarget, err = L.body.querySelector('[data-err]'); b.disabled = true; err.textContent = '';
      const r = await api('/api/billing/premium/portal', { method: 'POST' });
      if (r.status === 200 && r.j && r.j.portal_url) { location.href = r.j.portal_url; return; }
      b.disabled = false;
      err.textContent = r.status === 409 ? 'Your Premium is billed by Apple. Manage it in the iPhone’s Settings, under your Apple ID and Subscriptions.' : detail(r, 'That did not open. Try again.');
    });
  }

  async function checkout(L, plan, billing, btn) {
    const err = L.body.querySelector('[data-err]'); if (err) err.textContent = '';
    if (btn) btn.disabled = true;
    const r = await api('/api/billing/premium/checkout', { method: 'POST', body: JSON.stringify({ plan, ...(billing || {}) }) });
    if (btn) btn.disabled = false;
    if (r.status === 409 && /already/i.test(detail(r, ''))) { said('You already have LETSNAVI Premium.'); open(); return; }
    if (!(r.status === 201 || r.status === 200) || !r.j) { if (err) err.textContent = detail(r, 'Payments could not be reached. Nothing was charged; try again.'); return; }
    if (r.j.needs_address) { address(L, plan); return; }
    if (r.j.client_secret) { card(L, plan, r.j); return; }
    if (r.j.hosted_invoice_url) { location.href = r.j.hosted_invoice_url; return; }
    if (err) err.textContent = 'Payments could not be reached. Nothing was charged; try again.';
  }

  /* Stripe Tax needs a billing address before the first invoice. */
  function address(L, plan) {
    L.body.innerHTML = `<form class="stf nvp" novalidate><h3>Billing address</h3><p class="lead">Needed for sales tax. It is only used for billing.</p>
      <label>Name on the card<input name="name" autocomplete="cc-name" maxlength="200" required></label>
      <label>Address<input name="line1" autocomplete="address-line1" maxlength="200" required></label>
      <label>Apartment, suite (optional)<input name="line2" autocomplete="address-line2" maxlength="200"></label>
      <div class="two"><label>City<input name="city" autocomplete="address-level2" maxlength="120" required></label><label>State<input name="state" autocomplete="address-level1" maxlength="120"></label></div>
      <div class="two"><label>ZIP code<input name="postal_code" autocomplete="postal-code" inputmode="numeric" maxlength="20" required></label><label>Country<input name="country" autocomplete="country" maxlength="2" value="US" required></label></div>
      <p class="err" data-err></p><button type="submit" class="nvp-go">Continue</button></form>`;
    const f = L.body.querySelector('form');
    f.addEventListener('submit', e => {
      e.preventDefault(); const v = k => f[k].value.trim();
      if (!v('name') || !v('line1') || !v('city') || !v('postal_code') || v('country').length !== 2) { f.querySelector('[data-err]').textContent = 'Fill in your name, address, city, ZIP code and a two-letter country.'; return; }
      checkout(L, plan, { name: v('name'), address: { line1: v('line1'), line2: v('line2') || null, city: v('city'), state: v('state') || null, postal_code: v('postal_code'), country: v('country').toUpperCase() } }, f.querySelector('button'));
    });
  }

  async function card(L, plan, pay) {
    L.body.innerHTML = `<div class="nvp"><h3>Your card</h3>
      <p class="lead">${pay.intent === 'setup' ? `Nothing is charged today.${pay.trial_days ? ` Your ${pay.trial_days}-day trial starts now.` : ''}` : pay.amount_due != null ? `Due today: ${money(pay.amount_due, 'usd')}.` : ''}</p>
      <div class="nvp-card" data-card><div class="nvs-empty" style="color:#555">Loading the secure card form…</div></div>
      <p class="err" data-err></p><button type="button" class="nvp-go" data-pay disabled>${pay.intent === 'setup' ? 'Start my trial' : 'Pay and turn on Premium'}</button>
      <p class="fine">Card details go straight to Stripe. LETSNAVI never sees your card number.</p></div>`;
    const err = L.body.querySelector('[data-err]'), btn = L.body.querySelector('[data-pay]');
    let stripe, elements;
    try {
      const S = await loadStripe(); stripe = S(pay.publishable_key);
      elements = stripe.elements({ clientSecret: pay.client_secret, appearance: { theme: 'stripe', variables: { colorPrimary: '#ff1238', borderRadius: '12px', fontFamily: 'Inter, system-ui, sans-serif' } } });
      const box = L.body.querySelector('[data-card]'); box.innerHTML = '';
      const el = elements.create('payment', { layout: 'tabs' }); el.mount(box);
      el.on('ready', () => { btn.disabled = false; });
    } catch (e) { err.textContent = 'The card form did not load. Check your connection and try again.'; return; }
    btn.addEventListener('click', async () => {
      btn.disabled = true; err.textContent = '';
      const back = location.origin + location.pathname + '?premium=done';
      const res = pay.intent === 'setup'
        ? await stripe.confirmSetup({ elements, confirmParams: { return_url: back }, redirect: 'if_required' })
        : await stripe.confirmPayment({ elements, confirmParams: { return_url: back }, redirect: 'if_required' });
      if (res.error) { err.textContent = res.error.message || 'Your card was not accepted. Nothing was charged.'; btn.disabled = false; return; }
      finish(L);
    });
  }

  async function finish(L) {
    L.body.innerHTML = '<div class="nvp"><h3>Turning on Premium…</h3><p class="lead">This takes a few seconds.</p></div>';
    const on = await waitForPremium();
    if (on) { said('Premium is on.'); open(); try { window.NAVI_SETTINGS && NAVI_SETTINGS.reload(); } catch (e) {} }
    else L.body.innerHTML = '<div class="nvp"><h3>Payment received</h3><p class="lead">Premium turns on as soon as Stripe confirms it, usually within a minute. Pull down or reopen Settings to see it.</p></div>';
  }

  /* Settings > LETSNAVI Premium opens this page instead of the status-only one. */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#pfSetAcct [data-act="premium"]');
    if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); open();
  }, true);

  /* Back from a bank check (3-D Secure) or a redirecting payment method. */
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('premium') === 'done') {
      const failed = q.get('redirect_status') === 'failed'; // Stripe's word for a bank check that did not pass
      history.replaceState(null, '', location.pathname + location.hash);
      window.addEventListener('load', () => setTimeout(async () => {
        if (failed) { said('Your card was not accepted. Premium is not on.'); open(); return; }
        said(await waitForPremium(20) ? 'Premium is on.' : 'Premium is not on yet. It turns on when Stripe confirms it. Check Settings in a minute.');
      }, 1500));
    }
  } catch (e) {}

  window.NAVI_PREMIUM = { open };
})();
// Present the membership offer only after a verified free session. Keep checkout in the existing billing flow.
(() => {
  const community = document.querySelector('#pgCommunity');
  const feed = community.querySelector('.cmin');
  const wallet = document.querySelector('#pgWallet .wlgrid');
  const pfAbout = document.querySelector('#pgProfile .pfabout');
  const profileAnchor = pfAbout || document.querySelector('#pfSettings');
  const promo = document.createElement('dialog');
  promo.className = 'ln-offer';
  promo.setAttribute('aria-labelledby', 'ln-offer-title');
  promo.innerHTML = '<h2 id="ln-offer-title">LETSNAVI Premium</h2><p>Explore Community, ask NAVI unlimited questions and plan full days.</p><button class="plgo" data-upgrade>See plans and trial options</button><form method="dialog"><button autofocus>Maybe later</button></form>';
  document.body.append(promo);
  const css = document.createElement('style');
  css.textContent = `
    .ln-offer,.ln-lock{color:var(--text,#eee);background:#09090b;border:1px solid #141417;border-radius:16px;padding:24px;width:min(360px,88vw);box-sizing:border-box}
    .ln-offer::backdrop{background:#0009}
    .ln-offer h2,.ln-lock h2{margin:0;font-size:22px}
    .ln-offer p,.ln-lock p{font-size:16px;line-height:1.5}
    .ln-offer form button,.ln-rate{display:block;color:inherit;background:none;border:0;padding:14px;margin:auto;font-size:15px}
    .ln-lock{margin:12vh auto 24px;text-align:center}
    .ln-preview{filter:blur(6px);opacity:.48;height:104px;margin-bottom:24px;background:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 24px,transparent 24px 37px);border-radius:16px}
    html[data-theme=light] .ln-offer,html[data-theme=light] .ln-lock{background:white;color:#191a20;border-color:#e4e5ea}
    html[data-theme=light] .ln-preview{background:repeating-linear-gradient(0deg,#8395a650 0 24px,transparent 24px 37px)}
    .ln-offer .plgo,.ln-lock .plgo{width:100%;min-height:46px;height:auto;white-space:normal}
    .ln-prem-card{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .ln-prem-card .wlh{margin:0}
    .ln-prem-card .plgo.sm{margin:0;height:38px;padding:0 16px;font-size:13px;white-space:nowrap;border-radius:999px}
    .ln-rate{text-align:center;text-decoration:underline}
    #pgCommunity .cmin[hidden],.ln-lock[hidden]{display:none!important}`;
  document.head.append(css);
  wallet.insertAdjacentHTML('afterbegin','<article class="wl wide ln-prem-card"><div class="wlh"><b>LETSNAVI Premium</b></div><button type="button" class="plgo sm" data-upgrade>Membership options</button></article>');
  if (pfAbout) pfAbout.insertAdjacentHTML('beforebegin','<a class="ln-rate" href="https://apps.apple.com/us/app/letsnavi/id6834323303?action=write-review">Rate LETSNAVI on the App Store</a>');
  else if (profileAnchor) profileAnchor.insertAdjacentHTML('beforeend','<a class="ln-rate" href="https://apps.apple.com/us/app/letsnavi/id6834323303?action=write-review">Rate LETSNAVI on the App Store</a>');
  const lock = document.createElement('div');
  lock.className = 'ln-lock';
  lock.innerHTML = '<div aria-hidden="true" class="ln-preview"></div><h2>Community</h2><p role="status"></p><button class="plgo" data-upgrade>View Premium</button><button class="ln-rate" data-refresh>Check membership</button>';
  community.prepend(lock);
  const message = lock.querySelector('p');
  const action = lock.querySelector('[data-upgrade]');
  const billing = () => window.NAVI_AUTH?.signedIn() && window.NAVI_PREMIUM &&
    (!(window.LetsNaviApp || /LetsNaviApp\//.test(navigator.userAgent)) || window.LetsNaviApp?.can?.includes('premium'));
  const PREM_CACHE = 'atlas.premCache.v1';
  const readPremCache = () => {
    try {
      if (localStorage.getItem('atlas.signedin') !== '1') return null;
      const x = JSON.parse(localStorage.getItem(PREM_CACHE) || 'null');
      return x && typeof x.state === 'boolean' ? x.state : null;
    } catch (_) { return null; }
  };
  const writePremCache = state => {
    try {
      if (typeof state === 'boolean') localStorage.setItem(PREM_CACHE, JSON.stringify({ state, ts: Date.now() }));
      else localStorage.removeItem(PREM_CACHE);
    } catch (_) {}
  };
  let ticket = 0, member = readPremCache(), shown = false, pending = false;
  const paint = state => {
    member = state;
    feed.hidden = state !== true;
    feed.inert = feed.hidden;
    community.dispatchEvent(new Event("membershipchange"));
    lock.hidden = !feed.hidden;
    const guest = !window.NAVI_AUTH?.signedIn();
    action.hidden = state !== false && !guest;
    action.textContent = guest ? 'Sign in' : 'View Premium';
    message.textContent = state === false ? 'Unlock friends, stories and local posts with Premium.' :
      state === null ? 'Checking membership…' : guest ? 'Sign in to see Community.' : 'Your membership did not load. Try again.';
    wallet.querySelector('[data-upgrade]').textContent = state === true ? 'Manage membership' : state === false ? 'Explore Premium' : 'Membership options';
  };
  // Paint cached membership immediately so signed-in Premium users never see a lock/loading flash.
  if (member !== null) paint(member);
  const original = window.PAGES.community;
  window.PAGES.community = () => {
    if (member === true) return original();
    if (!pending) verify();
  };
  async function verify(offer = false) {
    const id = ++ticket;
    pending = true;
    // Never flash "Checking membership…" if we already know the user's state.
    if (member === null) paint(null);
    try {
      const res = await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(9000)});
      const me = res.ok && await res.json();
      if (ticket !== id) return;
      if (!me?.id || typeof me.premium !== 'boolean') { writePremCache(null); paint('unknown'); return; }
      writePremCache(me.premium);
      const changed = member !== me.premium;
      if (changed) paint(me.premium);
      // drawn even while Community is closed: a tap in the 2 s after the first warm-up does not draw it again (openTab), and it stayed blank
      if (me.premium && (changed || !document.querySelector('#cmBody').childElementCount || (!community.hidden && !document.querySelector('#cmBody .nvs-feed')))) original();
      if (!offer || me.premium || shown || !billing() || !community.hidden || document.hidden ||
          document.querySelector('dialog[open],.nvdemo,.nvs-layer,body.touring,body.askopen,body.pageopen,input:focus,textarea:focus,[aria-modal=true]:not([hidden])')) return;
      const key = 'atlas.offer.v1.' + me.id;
      const last = Number(localStorage.getItem(key));
      if (last > 0 && Date.now()-last < 72*3600000) return;
      promo.showModal();
      shown = true;
      localStorage.setItem(key,String(Date.now()));
    } catch (_) { if (ticket === id && member === null) paint('unknown'); }
    finally { if (ticket === id) pending = false; }
  }
  document.addEventListener('click',e=>{
    if (!e.target.closest('[data-upgrade]')) return;
    if (promo.open) promo.close();
    shown = true;
    if (!window.NAVI_AUTH?.signedIn()) { window.NAVI_SOCIAL?.needSignIn(); return; }
    if (billing()) window.NAVI_PREMIUM.open();
    else window.NAVI_SOCIAL?.said('Membership options are unavailable in this version.');
  });
  lock.querySelector('[data-refresh]').onclick=()=>verify();
  function reset(authChanged){
    ++ticket; pending = false; shown = false;
    if (promo.open) promo.close();
    if (authChanged) {
      writePremCache(null);
      paint(null);
      document.querySelector('#cmBody').replaceChildren();
    }
    if (authChanged || !community.hidden || !document.querySelector('#pgWallet').hidden || readPremCache() !== null) verify();
    schedule();
  }
  let timer;
  function schedule(){
    clearTimeout(timer);
    timer=setTimeout(()=>{if(!shown && !document.hidden && billing() && community.hidden)verify(true);},15000);
  }
  window.addEventListener('navi:auth',()=>reset(true));
  window.addEventListener('storage',e=>{if(e.key==='atlas.signedin')reset(true);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)reset(false);});
  window.NAVI_PREM_CHECK = () => verify(false);
  // Pre-verify silently right away when signed in.
  if (window.NAVI_AUTH?.signedIn?.() || localStorage.getItem('atlas.signedin') === '1') {
    setTimeout(() => verify(false), 0);
  }
  new MutationObserver(()=>{
    if (community.hidden) { schedule(); }
  }).observe(community,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(()=>{if(!document.querySelector('#pgWallet').hidden && member === null)verify();}).observe(document.querySelector('#pgWallet'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('click',e=>{if(e.target.closest('[data-tab="explore"]')&&!shown)schedule();});
  reset(false);
})();
