/* account_more: the account features the page was missing (Ammar, 27 Nov 2026: "Build all the missing features now").
   Everything is on the same backend endpoints as the app, and hooks into the page by watching it, so no other file is changed:
   1. Forgot password. A "Forgot password?" link under every sign in form (navi_api.js signForm), then the two steps of
      /api/auth/password/forgot {identifier} (a code is emailed; 202 whether or not the address has an account) and
      /api/auth/password/reset {identifier, code, new_password} (204; every device is signed out). Reset is by email only.
      A link that lands with #reset (optionally #reset&email=..&code=..) opens it.
   2. Settings > Personal information: verify the email or phone (/api/auth/verify/{email|phone}, then .../confirm {code}),
      and add or change the phone number (PUT /api/auth/phone {password, phone}).
   3. Saved places follow the account: GET/POST /api/saves, DELETE /api/saves/{id}. A save is kept by its record id, so only a
      database place (entry.db) and an event that came from the account can be sent; a place from the map's own files has no id.
   4. Plans on the account (GET /api/itineraries, GET and DELETE /api/itineraries/{id}) show under Profile > Your plans.
   5. Guest passes on the Premium page: this month's passes (GET /api/billing/guest-passes), making one (POST), and spending a
      friend's code (POST /api/billing/guest-passes/redeem {code}). Off while window.NAVI_REWARDS_ON is not true (index.html, 5 Dec 2026):
      a code that turns Premium on is the kind of unlock Apple's guideline 3.1.1 turned down in iPhone Build 40. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = t => { try { if (window.NAVI_SOCIAL && NAVI_SOCIAL.said) return NAVI_SOCIAL.said(t); if (typeof toast === 'function') toast(t); } catch (e) {} };
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { window.NAVI_SOCIAL && NAVI_SOCIAL.needSignIn ? NAVI_SOCIAL.needSignIn() : NAVI_API.signin(); } catch (e) {} };
  const PW_MIN = (window.NAVI_ACCOUNT_CORE && +NAVI_ACCOUNT_CORE.PASSWORD_MIN) || 8;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  async function api(path, method, body) {
    try {
      const r = await fetch(path, { method: method || 'GET', credentials: 'same-origin', cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const ok = s => s >= 200 && s < 300;
  const detail = (r, fb) => {
    if (r && r.status === 0) return 'LETSNAVI can’t be reached right now. Try again in a moment.';
    const d = r && r.j && r.j.detail;
    if (typeof d === 'string' && d) return d;
    if (Array.isArray(d) && d[0] && d[0].msg) return String(d[0].msg).replace(/^Value error, /, '');
    return fb;
  };

  const css = document.createElement('style'); css.id = 'accountMoreCss';
  css.textContent = `
  .nv-in[data-mode=up] [data-nvforgot],.nv-in[data-mode=check] [data-nvforgot]{display:none}
  .amrow{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:10px 16px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .amrow:last-child{border-bottom:0}
  .amrow>span{min-width:0;font-size:15px}
  .amrow small{display:block;margin-top:3px;color:var(--muted,#9b9ba1);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .amrow small.yes{color:#2fbf71}
  .amrow button{flex:none;height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;cursor:pointer;font:600 13px Inter,system-ui,sans-serif}
  .amrow button:disabled{opacity:.5;cursor:default}
  .amrow .code{font-family:var(--mono,"Roboto Mono",monospace);letter-spacing:.06em}
  .amblock{margin:0 16px;border:1px solid var(--line-2,#2a2c33);border-radius:16px;overflow:hidden}
  .amsec{margin:20px 16px 8px;font:600 12px/1 var(--mono,"Roboto Mono",monospace);letter-spacing:.12em;color:var(--muted,#9b9ba1)}
  .amnote{margin:8px 18px 0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.45}
  .amalt{align-self:flex-start;padding:2px 0;border:0;background:none;color:var(--muted,#9b9ba1);font:500 13px Inter,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
  .stf .ok{color:#2fbf71;font-size:14px;margin:0}
  .amgp{display:flex;flex-direction:column;gap:10px;margin-top:6px}
  .amgp h4{margin:0;font:700 16px/1.3 Inter,system-ui,sans-serif}
  .amgp .amblock{margin:0}
  .amgp form{display:flex;gap:8px}
  .amgp input{flex:1;min-width:0;height:46px;box-sizing:border-box;padding:0 14px;border-radius:12px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:var(--text,#fff);font:500 16px Inter,system-ui,sans-serif;text-transform:uppercase;outline:none}
  .amgp input::placeholder{text-transform:none}
  .amgp input:focus{border-color:var(--red,#ff1238)}
  .amgp form .nvp-go{flex:none;min-height:46px;padding:0 18px;font-size:15px}
  .amplans .pfsec{margin:0;padding:12px 16px 6px;border-top:1px solid #222}
  html[data-theme=light] .amplans .pfsec{border-top-color:#e4e5ea}
  html[data-theme=light] .amrow,html[data-theme=light] .amblock{border-color:#e4e5ea}
  html[data-theme=light] .amrow button{border-color:#d6d7dd;color:#111216}
  html[data-theme=light] .amrow small,html[data-theme=light] .amnote,html[data-theme=light] .amsec,html[data-theme=light] .amalt{color:#6a6c78}
  html[data-theme=light] .amrow small.yes,html[data-theme=light] .stf .ok{color:#1a8f50}
  html[data-theme=light] .amblock{background:#fff}
  html[data-theme=light] .amgp input{border-color:#d6d7dd;background:#fff;color:#111216}`;
  document.head.appendChild(css);

  /* A full-screen layer like the others (.nvs-layer). Escape closes only the top one: it is caught on window before the layers
     underneath hear it on document. */
  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  function layer(title) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title); el.dataset.am = '1';
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const key = e => {
      if (e.key !== 'Escape' || document.querySelector('.nvs-sheet')) return;
      const all = document.querySelectorAll('body>.nvs-layer'); if (all[all.length - 1] !== el) return;
      e.stopPropagation(); close();
    };
    const close = () => { el.remove(); window.removeEventListener('keydown', key, true); };
    el.querySelector('[data-back]').addEventListener('click', close); window.addEventListener('keydown', key, true);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }
  const busy = (btn, on, text) => { if (!btn) return; btn.disabled = on; if (text) btn.textContent = text; };

  /* ============================================================ 1. Forgot password */
  const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  function forgot(start) {
    start = start || {};
    let email = start.email || '';
    document.querySelectorAll('.nvs-layer[aria-label="Reset password"]').forEach(x => x.remove());
    const L = layer('Reset password');
    function ask() {
      L.body.innerHTML = `<form class="stf" novalidate><p class="hint">Enter the email on your account. We’ll send you a code to choose a new password.</p>
        <label>Email<input name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" value="${esc(email)}" required></label>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Send code</button>
        <button type="button" class="amalt" data-have>I already have a code</button></form>`;
      const f = L.body.querySelector('form'), err = f.querySelector('.err');
      f.querySelector('[data-have]').addEventListener('click', () => { const v = f.email.value.trim(); if (!isEmail(v)) { err.textContent = 'Enter the email on your account first.'; return; } email = v; enter(false); });
      f.addEventListener('submit', async e => {
        e.preventDefault(); err.textContent = '';
        const v = f.email.value.trim();
        if (!v) { err.textContent = 'Enter your email.'; return; }
        if (!isEmail(v)) { err.textContent = /^[+\d][\d\s().-]{5,}$/.test(v) ? 'A password can only be reset by email. Enter the email on your account.' : 'That doesn’t look like an email.'; return; }
        const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Sending');
        const r = await api('/api/auth/password/forgot', 'POST', { identifier: v });
        busy(btn, false, 'Send code');
        if (r.status === 202 || ok(r.status)) { email = v; enter(true); return; }
        err.textContent = r.status === 429 ? detail(r, 'Too many tries. Wait a moment and try again.') : detail(r, 'That didn’t work. Try again.');
      });
      setTimeout(() => { try { f.email.focus(); } catch (x) {} }, 50);
    }
    function enter(sent) {
      L.body.innerHTML = `<form class="stf" novalidate>${sent ? `<p class="ok">Code sent.</p>` : ''}<p class="hint">If <b>${esc(email)}</b> has a LETSNAVI account, a six-digit code is on its way. It can take a minute. Check spam too.</p>
        <label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" value="${esc(start.code || '')}" required></label>
        <label>New password<input name="pw" type="password" autocomplete="new-password" minlength="${PW_MIN}" placeholder="At least ${PW_MIN} characters" required></label>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Set new password</button>
        <button type="button" class="amalt" data-again>Send a new code</button><button type="button" class="amalt" data-other>Use a different email</button></form>`;
      start.code = '';
      const f = L.body.querySelector('form'), err = f.querySelector('.err');
      f.querySelector('[data-other]').addEventListener('click', ask);
      f.querySelector('[data-again]').addEventListener('click', async e => {
        const b = e.currentTarget; b.disabled = true; err.textContent = '';
        const r = await api('/api/auth/password/forgot', 'POST', { identifier: email }); b.disabled = false;
        if (r.status === 202 || ok(r.status)) say('A new code is on its way.'); else err.textContent = detail(r, 'That didn’t work. Try again.');
      });
      f.addEventListener('submit', async e => {
        e.preventDefault(); err.textContent = '';
        const code = f.code.value.replace(/\s+/g, ''), pw = f.pw.value;
        if (code.length < 4) { err.textContent = 'Enter the code from the email.'; return; }
        if (pw.length < PW_MIN) { err.textContent = `The new password needs at least ${PW_MIN} characters.`; return; }
        const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Saving');
        const r = await api('/api/auth/password/reset', 'POST', { identifier: email, code, new_password: pw });
        busy(btn, false, 'Set new password'); f.pw.value = '';
        if (ok(r.status)) { done(); return; }
        err.textContent = r.status === 400 ? 'That code is not right, or it has expired. Check it, or send a new one.' : detail(r, 'That didn’t work. Try again.');
      });
      setTimeout(() => { try { (f.code.value ? f.pw : f.code).focus(); } catch (x) {} }, 50);
    }
    function done() {
      try { if (window.NAVI_AUTH) NAVI_AUTH.out('reset'); else localStorage.removeItem('atlas.signedin'); } catch (x) {} // a reset signs every device out, this one too
      L.body.innerHTML = `<div class="stf"><p class="ok">Your password is changed.</p><p class="hint">For your safety, every device was signed out. Sign in with your new password.</p>
        <button class="plgo" type="button" data-in>Sign in</button></div>`;
      L.body.querySelector('[data-in]').addEventListener('click', () => {
        L.close();
        // the reset can be opened from Settings or a link, over other pages: those close so the sign in form is in view
        document.querySelectorAll('body>.nvs-layer').forEach(x => x.remove());
        try { NAVI_API.signin(); } catch (x) {}
        setTimeout(() => { const f = document.querySelector('#apLog [data-nv-signin] form.nv-in'); if (f && f.elements.identifier) { f.elements.identifier.value = email; try { f.elements.password.focus(); } catch (x) {} } }, 60);
      });
      try { window.NAVI_SETTINGS && NAVI_SETTINGS.reload(); } catch (x) {}
    }
    if (start.step === 'code' && isEmail(email)) enter(false); else ask();
    return L;
  }
  /* The link sits under every sign in form NAVI draws (Profile, Wallet, a refused question); hidden while it is Create account. */
  function addForgot(root) {
    root.querySelectorAll('form.nv-in').forEach(f => {
      if (f.querySelector('[data-nvforgot]') || !f.elements.password || !f.querySelector('[data-nvmode]')) return;
      f.querySelector('[data-nvmode]').insertAdjacentHTML('beforebegin', '<button type="button" class="nv-alt" data-nvforgot>Forgot password?</button>');
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-nvforgot]'); if (!b) return;
    e.preventDefault();
    const f = b.closest('form'), v = f && f.elements.identifier ? f.elements.identifier.value.trim() : '';
    forgot({ email: isEmail(v) ? v : '' });
  });
  function watchSignin() {
    const log = document.getElementById('apLog'); if (!log) return;
    addForgot(log);
    new MutationObserver(() => addForgot(log)).observe(log, { childList: true, subtree: true });
  }
  /* #reset, #reset=CODE, #reset&email=a@b.com&code=123456: open the reset, then take the code out of the address bar. */
  function fromLink() {
    const h = (location.hash || '').replace(/^#/, ''); if (!/(^|&)reset(=|&|$)/.test(h)) return;
    const p = new URLSearchParams(h), code = (p.get('code') || p.get('reset') || '').trim(), email = (p.get('email') || '').trim();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    forgot({ email: isEmail(email) ? email : '', code, step: code || email ? 'code' : '' });
  }

  /* ============================================================ 2. Verify email and phone, add a phone */
  let me = null;
  async function loadMe() { const r = await api('/api/auth/me'); me = r.status === 200 && r.j && r.j.id ? r.j : null; return r; }
  function verifyRows(a) {
    const row = (ch, label, value, verified) => {
      const state = !value ? 'Not added' : verified ? 'Verified' : 'Not verified';
      const btn = !value ? (ch === 'phone' ? '<button type="button" data-amphone>Add</button>' : '')
        : verified ? (ch === 'phone' ? '<button type="button" data-amphone>Change</button>' : '')
        : `<button type="button" data-amverify="${ch}">Verify</button>`;
      return `<div class="amrow"><span>${label}<small${value && verified ? ' class="yes"' : ''}>${value ? esc(value) + ' · ' : ''}${state}</small></span>${btn}</div>`;
    };
    return row('email', 'Email', a.email, a.email_verified) + row('phone', 'Phone', a.phone, a.phone_verified);
  }
  function drawVerify(L) {
    let box = L.querySelector('[data-amv]');
    if (!me) { if (box) box.remove(); return; }
    if (!box) {
      const anchor = L.querySelector('.nvs-scroll'); if (!anchor) return;
      box = document.createElement('div'); box.dataset.amv = '1'; anchor.appendChild(box);
      box.addEventListener('click', e => {
        const v = e.target.closest('[data-amverify]'); if (v) { verify(v.dataset.amverify, v, () => drawVerify(L)); return; }
        if (e.target.closest('[data-amphone]')) phone(() => drawVerify(L));
      });
    }
    box.innerHTML = `<p class="amsec">VERIFY</p><div class="amblock">${verifyRows(me)}</div>
      ${me.phone && !me.phone_verified ? '<p class="amnote"><button type="button" class="amalt" data-amphone>Change phone number</button></p>' : ''}
      <p class="amnote">A verified email lets you reset your password. Codes are sent by email or text message.</p>`;
    // the page above said none of this could be changed here
    L.querySelectorAll('.stf .hint').forEach(p => { if (/can.t be changed here yet/.test(p.textContent)) p.textContent = 'Your email or phone is how you sign in. Add or change your phone below.'; });
    const ins = L.querySelectorAll('.stf input[disabled]');
    if (ins[0]) ins[0].value = me.email || 'Not added';
    if (ins[1]) ins[1].value = me.phone || 'Not added';
  }
  async function verify(ch, btn, after) {
    const what = ch === 'email' ? 'email' : 'phone';
    if (btn) busy(btn, true);
    const r = await api('/api/auth/verify/' + ch, 'POST', {});
    if (btn) busy(btn, false);
    if (r.status === 401) { needSignIn(); return; }
    if (!(r.status === 202 || ok(r.status))) {
      say(r.status === 503 ? (ch === 'email' ? 'Email codes aren’t available right now. Try again later.' : 'Text message codes aren’t available right now. Try again later.')
        : detail(r, 'The code couldn’t be sent. Try again.'));
      return;
    }
    const dest = ch === 'email' ? me && me.email : me && me.phone;
    const L = layer(ch === 'email' ? 'Verify email' : 'Verify phone');
    L.body.innerHTML = `<form class="stf" novalidate><p class="ok">Code sent.</p><p class="hint">Enter the code we sent to <b>${esc(dest || 'your ' + what)}</b>. It can take a minute.</p>
      <label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>
      <div class="err" role="alert"></div><button class="plgo" type="submit">Verify</button><button type="button" class="amalt" data-again>Send a new code</button></form>`;
    const f = L.body.querySelector('form'), err = f.querySelector('.err');
    f.querySelector('[data-again]').addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true; err.textContent = '';
      const a = await api('/api/auth/verify/' + ch, 'POST', {}); b.disabled = false;
      if (a.status === 202 || ok(a.status)) say('A new code is on its way.'); else err.textContent = detail(a, 'The code couldn’t be sent. Try again.');
    });
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const code = f.code.value.replace(/\s+/g, '');
      if (code.length < 4) { err.textContent = 'Enter the code we sent you.'; return; }
      const b = f.querySelector('[type=submit]'); busy(b, true, 'Checking');
      const c = await api('/api/auth/verify/' + ch + '/confirm', 'POST', { code });
      busy(b, false, 'Verify');
      if (c.status === 200 && c.j && c.j.id) { me = c.j; say(ch === 'email' ? 'Your email is verified.' : 'Your phone is verified.'); L.close(); if (after) after(); try { NAVI_SETTINGS.reload(); } catch (x) {} return; }
      err.textContent = detail(c, 'That code is not right, or it has expired. Send a new one.');
    });
    setTimeout(() => { try { f.code.focus(); } catch (x) {} }, 50);
  }
  function phone(after) {
    const had = !!(me && me.phone);
    const L = layer(had ? 'Change phone number' : 'Add a phone number');
    L.body.innerHTML = `<form class="stf" novalidate><p class="hint">${had ? 'The new number replaces the old one, and needs to be verified again.' : 'You can sign in with it, and get codes by text message.'}</p>
      <label>Phone number<input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="713 555 0123" value="${had ? esc(me.phone) : ''}" required></label>
      <label>Your password<input name="pw" type="password" autocomplete="current-password" required></label>
      <div class="err" role="alert"></div><button class="plgo" type="submit">Save phone number</button></form>`;
    const f = L.body.querySelector('form'), err = f.querySelector('.err');
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const num = f.phone.value.trim(), pw = f.pw.value;
      if (num.replace(/\D/g, '').length < 7) { err.textContent = 'Enter a full phone number.'; return; }
      if (!pw) { err.textContent = 'Enter your password.'; return; }
      const b = f.querySelector('[type=submit]'); busy(b, true, 'Saving');
      const r = await api('/api/auth/phone', 'PUT', { phone: num, password: pw });
      busy(b, false, 'Save phone number'); f.pw.value = '';
      if (r.status === 200 && r.j && r.j.id) { me = r.j; say('Phone number saved. Verify it with a code.'); L.close(); if (after) after(); try { NAVI_SETTINGS.reload(); } catch (x) {} return; }
      if (r.status === 401) { L.close(); needSignIn(); return; }
      err.textContent = r.status === 403 ? 'That password isn’t right.' : r.status === 409 ? 'That phone number is already on another account.'
        : r.status === 422 ? 'That doesn’t look like a phone number.' : detail(r, 'That didn’t save. Try again.');
    });
  }
  async function onInfo(L) {
    if (L._am) return; L._am = 1;
    await loadMe(); if (L.isConnected) drawVerify(L);
  }

  /* ============================================================ 3. Saved places on the account */
  const SKEY = 'atlas.saved', PKEY = 'atlas.plans', SIGNED = 'atlas.signedin', SYNC = 'atlas.saved.account', MAX = 5000;
  const S = () => window.NAVI_SAVED;
  const rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
  const local = () => { try { return S() ? S().read(localStorage) : []; } catch (e) { return []; } };
  const readList = raw => { try { return S() ? S().read({ getItem: () => raw }) : []; } catch (e) { return []; } };
  /* What this browser knows of the account {uid, places: [ids], sent: [ids], gone: [ids], events: {id: "name|city"}}:
     places  were on the account when last asked, so one missing there now was removed on another device and goes from this list too;
     sent    were saved here and the account has not said yes yet, so they are sent again;
     gone    were removed here BY THE PERSON, kept until the account has deleted them.
     The account loses a save only through `gone`. A place that is merely missing from this list (the list was cut at 100 until
     26 December 2026, a full or cleared store, a place that came without details) is brought back, never deleted. */
  function syncState(u) {
    let s = null; try { s = JSON.parse(rawGet.call(localStorage, SYNC) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object' || (u && s.uid !== u)) s = { uid: u };
    for (const k of ['places', 'sent', 'gone']) if (!Array.isArray(s[k])) s[k] = [];
    if (!s.events || typeof s.events !== 'object') s.events = {};
    return s;
  }
  // every change reads the state anew, so an answer that comes late never undoes what the person did meanwhile
  const change = fn => { const s = syncState(uid); fn(s); putState(s); return s; };
  const plus = (l, id) => l.includes(id) ? l : [...l, id], minus = (l, id) => l.filter(x => x !== id);
  const putState = s => { try { rawSet.call(localStorage, SYNC, JSON.stringify(s)); } catch (e) {} };
  const evKey = e => `${e.name}|${e.m || ''}`;
  function nearestMarket(lat, lng) {
    let best = '', bd = Infinity;
    try { for (const m of MARKETS) { const d = (m[2] - lat) ** 2 + ((m[3] - lng) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; best = m[0]; } } } catch (e) { return ''; }
    return bd < 0.7 ** 2 ? best : ''; // within about 75 km of the market's middle
  }
  function entryOf(item) {
    const r = item.record; if (!r || !r.title) return null;
    const e = { name: r.title, c: r.primary_category || (item.kind === 'event' ? 'Event' : 'Place') };
    if (isFinite(r.latitude) && isFinite(r.longitude)) { e.xy = [+r.longitude, +r.latitude]; const m = nearestMarket(+r.latitude, +r.longitude); if (m) e.m = m; }
    if (item.kind === 'event') { if (r.starts_local) e.at = String(r.starts_local); } else e.db = String(item.navi_id);
    return e;
  }
  let quiet = 0, uid = null, syncing = null;
  const writeLocal = list => { quiet++; try { rawSet.call(localStorage, SKEY, JSON.stringify(list.slice(0, MAX))); } catch (e) {} finally { quiet--; } };
  /* A pin of the app's own files, and an event, was saved by its name alone, so it stayed on this phone and was gone after signing out
     (LETSNAVI REVIEW s06-06, 26 Dec 2026). Its record id is looked up here: a place keeps it in the list, an event's is returned with its key.
     A pin with no id, or of a city that is not loaded yet, stays as it is and is looked up again at the next look. */
  const pinOf = (list, key, e) => (list && list.features || []).find(f => { const p = f.properties; return p[key] === e.name && p.m === e.m && (key === 'n' || p.s === e.at) && S().same({ name: e.name, xy: f.geometry.coordinates }, { name: e.name, xy: e.xy }); });
  const lacksId = e => !(e.db && UUID.test(e.db)) && !!(e.m && e.xy);
  async function giveIds() {
    const found = [];
    await Promise.all(local().filter(e => !e.at && lacksId(e)).map(async e => {
      const f = pinOf(window.NAVI_PLACES, 'n', e), id = f && await NAVI_LISTING.idOf(f.properties);
      if (id && UUID.test(id)) found.push([e, String(id)]);
    }));
    if (!found.length) return;
    const list = local(); // read anew: the person may have saved or removed something meanwhile
    for (const e of list) { const hit = lacksId(e) && !e.at && found.find(([x]) => S().same(x, e)); if (hit) e.db = hit[1]; }
    writeLocal(list);
  }
  const eventIds = list => { const ids = new Map(); for (const e of list) { const f = e.at && lacksId(e) ? pinOf(window.NAVI_EVENTS, 't', e) : null, id = f && f.properties.ev; if (id && UUID.test(id)) ids.set(String(id).toLowerCase(), evKey(e)); } return ids; };
  let again = false;
  async function syncSaves() {
    if (!signedIn() || !S()) return null;
    if (syncing) { again = true; return syncing; }
    syncing = (async () => {
      if (!uid) { const r = await loadMe(); if (r.status === 401) return null; uid = me && me.id; }
      if (!uid) return null;
      await giveIds().catch(() => {}); // no id today is looked up again; it never stops the rest
      const r = await api('/api/saves'); if (r.status !== 200 || !r.j || !Array.isArray(r.j.items)) return null;
      let prev = null; try { prev = JSON.parse(rawGet.call(localStorage, SYNC) || 'null'); } catch (e) {}
      const st = syncState(uid), was = new Set(st.places), items = r.j.items, same = S().same;
      const key = i => String(i.navi_id).toLowerCase(), idOf = e => { const id = e.db && e.db.toLowerCase(); return id && UUID.test(id) ? id : ''; };
      const remote = new Map(items.filter(i => i.kind === 'place').map(i => [key(i), i]));
      const remoteEv = new Map(items.filter(i => i.kind === 'event').map(i => [key(i), i]));
      let list = local();
      // AT-05 (5 Dec 2026, V3): saves this browser still holds from another account (its session ran out, nobody signed out) are
      // that account's: they are dropped here, never sent to the account signing in now
      if (prev && prev.uid && prev.uid !== uid) {
        const old = new Set([...(prev.places || []), ...(prev.sent || [])].map(x => String(x).toLowerCase()));
        list = list.filter(e => !old.has(idOf(e)));
      }
      // removed on another device since this browser last looked: removed here too
      list = list.filter(e => { const id = idOf(e); return !(id && was.has(id) && !remote.has(id)); });
      for (const [id, k] of Object.entries(st.events)) if (!remoteEv.has(id)) { list = list.filter(e => !(e.at && evKey(e) === k)); delete st.events[id]; }
      const here = new Set(list.map(idOf).filter(Boolean)), evHere = eventIds(list), gone = new Set(st.gone.filter(id => !here.has(id) && !evHere.has(id)));
      // on this browser only: sent to the account (the first sign in sends them all, once)
      const sent = [...here].filter(id => !remote.has(id)), dropped = [...gone].filter(id => remote.has(id) || remoteEv.has(id));
      // on the account only: brought in, unless the person removed it here
      const fresh = [];
      const bring = e => {
        const twin = list.find(o => same(o, e));
        if (!twin) { if (!fresh.some(o => same(o, e))) fresh.push(e); } else if (e.db && !twin.db) twin.db = e.db; // the same place without its id: now it can leave the account too
      };
      for (const [id, item] of remote) { if (here.has(id) || gone.has(id)) continue; const e = entryOf(item); if (e) bring(e); }
      for (const [id, item] of remoteEv) { if (gone.has(id)) continue; if (evHere.has(id)) st.events[id] = evHere.get(id); if (list.some(e => e.at && evKey(e) === st.events[id])) continue; const e = entryOf(item); if (!e) continue; st.events[id] = evKey(e); bring(e); }
      // events saved on this phone only. One the account already has under another date of the same show is not sent twice
      const kept = new Set(Object.values(st.events)), sentEv = [...evHere].filter(([id, k]) => !remoteEv.has(id) && !kept.has(k));
      list = [...list, ...fresh];
      writeLocal(list);
      st.places = [...remote.keys()].filter(id => !gone.has(id)); st.sent = sent; st.gone = dropped; delete st.cap; putState(st);
      await Promise.all([...sent.map(sendSave), ...sentEv.map(sendEvent), ...dropped.map(sendGone)]);
      redrawProfile();
      return { sent: sent.length + sentEv.length, added: fresh.length, removed: dropped.length };
    })();
    try { return await syncing; } finally { syncing = null; if (again) { again = false; syncSaves(); } }
  }
  // An answer that does not come, or says no, leaves the id in `sent` or `gone`, and the next start tries again.
  async function sendSave(id) {
    const r = await api('/api/saves', 'POST', { navi_id: id, kind: 'place', intent: 'saved' });
    if (ok(r.status)) change(s => { s.sent = minus(s.sent, id); if (!s.gone.includes(id)) s.places = plus(s.places, id); });
  }
  async function sendEvent([id, k]) {
    const r = await api('/api/saves', 'POST', { navi_id: id, kind: 'event', intent: 'saved' });
    if (!ok(r.status)) return;
    if (local().some(e => e.at && evKey(e) === k)) change(s => { s.events[id] = k; s.gone = minus(s.gone, id); });
    else { change(s => { s.gone = plus(s.gone, id); }); await sendGone(id); } // unsaved while it was on its way
  }
  async function sendGone(id) {
    const r = await api('/api/saves/' + encodeURIComponent(id), 'DELETE');
    if (ok(r.status) || r.status === 404) change(s => { s.gone = minus(s.gone, id); });
  }
  /* One save or unsave goes to the account as it happens. A removal made while nobody is signed in, or before this start's first
     look at the account, is written down and made at the next look. */
  function onSavedWrite(before, after) {
    if (quiet) return;
    const A = readList(before), B = readList(after), live = signedIn() && !!uid;
    const ids = l => new Set(l.map(e => e.db && e.db.toLowerCase()).filter(id => id && UUID.test(id)));
    const a = ids(A), b = ids(B), saved = [...b].filter(id => !a.has(id)), out = B.length < MAX ? [...a].filter(id => !b.has(id)) : [];
    change(s => {
      for (const id of saved) { s.gone = minus(s.gone, id); if (live) s.sent = plus(s.sent, id); }
      // an event that came from the account, unsaved here
      for (const [id, k] of Object.entries(s.events)) if (A.some(e => e.at && evKey(e) === k) && !B.some(e => e.at && evKey(e) === k)) { out.push(id); delete s.events[id]; }
      for (const id of out) { s.gone = plus(s.gone, id); s.sent = minus(s.sent, id); s.places = minus(s.places, id); }
    });
    if (live) { saved.forEach(sendSave); out.forEach(sendGone); if (B.length > A.length && B.some(e => lacksId(e) && !A.some(o => S().same(o, e)))) syncSaves(); }
  }
  /* The page writes these keys in many places; watching the writes is the one hook that sees them all. Only these keys. */
  Storage.prototype.setItem = function (k, v) {
    if (this !== window.localStorage || (k !== SKEY && k !== SIGNED && k !== PKEY)) return rawSet.apply(this, arguments);
    const before = k === SKEY ? rawGet.call(this, k) : null, was = k === SIGNED ? rawGet.call(this, k) : null;
    const out = rawSet.apply(this, arguments);
    try {
      if (k === SKEY) onSavedWrite(before, String(v));
      else if (k === SIGNED && String(v) === '1' && was !== '1') { uid = null; me = null; plansCache = null; setTimeout(() => { syncSaves(); }, 400); }
    } catch (e) {}
    return out;
  };
  Storage.prototype.removeItem = function (k) {
    const out = rawRemove.apply(this, arguments);
    try { if (this === window.localStorage && k === SIGNED) { uid = null; me = null; plansCache = null; redrawProfile(); } } catch (e) {}
    return out;
  };
  function redrawProfile() {
    try { const pg = document.getElementById('pgProfile'); if (pg && !pg.hidden && window.PAGES && PAGES.profile) PAGES.profile(); } catch (e) {}
  }

  /* ============================================================ 4. Plans on the account */
  let plansCache = null, plansAt = 0, plansLoad = null;
  async function accountPlans(force) {
    if (!signedIn()) return [];
    if (!force && plansCache && Date.now() - plansAt < 60000) return plansCache;
    if (plansLoad) return plansLoad;
    plansLoad = api('/api/itineraries').then(r => {
      if (r.status !== 200 || !r.j || !Array.isArray(r.j.items)) return null; // did not load: not kept, so it is asked again
      plansCache = r.j.items; plansAt = Date.now(); return plansCache;
    }).finally(() => { plansLoad = null; });
    return plansLoad;
  }
  const local8601 = s => new Date(String(s || '').replace(/(Z|[+-]\d\d:?\d\d)$/, '')); // the plan's own local clock, as written
  const when = s => { const d = local8601(s); if (!s || isNaN(d)) return '';
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  const clock = s => { const d = local8601(s); return !s || isNaN(d) ? '' : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  function plansBlock(items) {
    return `<p class="pfsec">ON YOUR ACCOUNT</p>` + items.map(x => {
      const n = +x.stop_count || 0;
      const sub = [n + (n === 1 ? ' stop' : ' stops'), x.starts_local ? 'starts ' + when(x.starts_local) : ''].filter(Boolean).join(' · ');
      return `<button class="pfplan" data-amplan="${esc(x.id)}"><span><b>${esc(x.title || 'Your plan')}</b><small>${esc(sub)}</small></span><span>›</span></button>`;
    }).join('');
  }
  let plansDrawing = false;
  async function drawPlans() {
    const host = document.getElementById('pfPlans'); if (!host || plansDrawing) return;
    if (!signedIn()) { host.querySelectorAll('[data-amplans]').forEach(x => x.remove()); return; }
    if (host.querySelector('[data-amplans]')) return;
    plansDrawing = true;
    let items = null; try { items = await accountPlans(); } finally { plansDrawing = false; }
    if ((items && !items.length) || host.querySelector('[data-amplans]')) return;
    const box = document.createElement('div'); box.className = 'amplans'; box.dataset.amplans = '1'; if (items) box.innerHTML = plansBlock(items);
    // the page's empty state says there are no plans; with plans on the account, or when they did not load, it would be wrong
    host.querySelectorAll(items ? ':scope>.empty,:scope>#pfMake' : ':scope>.empty').forEach(x => x.remove());
    host.appendChild(box);
    if (!items) { NAVI_SOCIAL.notLoaded(box, () => { box.remove(); drawPlans(); }); return; }
    const localCount = host.querySelectorAll('.pfplan:not([data-amplan])').length;
    const plab = document.getElementById('pfPlansLabel');
    if (plab) plab.textContent = 'Your plans (' + (localCount + items.length) + ')';
    if (!host.querySelector('.pfplan:not([data-amplan])')) box.querySelector('.pfsec').style.borderTop = '0';
    box.addEventListener('click', e => { const b = e.target.closest('[data-amplan]'); if (b) openPlan(b.dataset.amplan); });
  }
  async function openPlan(id) {
    const L = layer('Plan'); L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const r = await api('/api/itineraries/' + encodeURIComponent(id));
    if (!L.el.isConnected) return;
    if (r.status !== 200 || !r.j) { L.body.innerHTML = `<div class="stf"><p class="hint">${esc(r.status === 404 ? 'This plan is no longer on your account.' : detail(r, 'This plan couldn’t be opened. Try again.'))}</p></div>`; return; }
    const p = r.j, stops = Array.isArray(p.stops) ? p.stops : [];
    L.el.querySelector('.nvs-top h2').textContent = p.title || 'Your plan';
    L.body.innerHTML = `<p class="amsec">${esc(stops.length ? when(stops[0].start_local).toUpperCase() : 'NO STOPS')}</p>
      ${stops.length ? `<div class="amblock">${stops.map((s, i) => `<div class="amrow"><span>${esc(s.title)}<small>${esc([clock(s.start_local), s.subtitle].filter(Boolean).join(' · '))}</small></span><button type="button" data-stop="${i}">Map</button></div>`).join('')}</div>` : ''}
      ${p.summary ? `<p class="amnote">${esc(p.summary)}</p>` : ''}
      <div class="stf" style="display:grid;gap:8px">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="plgo" style="flex:1;min-width:110px" data-share>Share link</button>
          <button type="button" class="plgo ghost" style="flex:1;min-width:110px" data-ics>Add to calendar</button>
          <button type="button" class="plgo ghost" style="flex:1;min-width:100px" data-rename>Rename</button>
        </div>
        ${stops.length && window.NAVI_POSTCARD ? '<button type="button" class="plgo ghost" data-card>Send as a postcard</button>' : ''}
        <p class="hint">Saved to your LETSNAVI account, so it is in the app too.</p>
        <button type="button" class="plgo stdanger" data-del>Remove this plan</button>
      </div>`;
    const makePayload = () => {
      const m = (stops[0] && nearestMarket(+stops[0].latitude, +stops[0].longitude)) || 'houston-tx';
      const payload = { v: 1, k: 'navi', m, t: p.title || 'A plan on LETSNAVI', s: stops.slice(0, 12).map(s => ({ n: String(s.title || '').slice(0, 120), c: '', tm: clock(s.start_local), x: isFinite(+s.longitude) ? Math.round(+s.longitude * 1e5) / 1e5 : null, y: isFinite(+s.latitude) ? Math.round(+s.latitude * 1e5) / 1e5 : null, k: s.kind === 'event' ? 'event' : 'place', i: null, u: s.place_id && UUID.test(s.place_id) ? s.place_id : null })) };
      return payload;
    };
    const makeShareUrl = () => {
      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(makePayload())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `${location.origin}/plan.html#plan=${b64}`;
    };
    const makeIcs = () => {
      const fmt = d => { const p2 = n => String(n).padStart(2, '0'); return `${d.getUTCFullYear()}${p2(d.getUTCMonth()+1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}00Z`; };
      const evs = stops.map((s, idx) => { const st = local8601(s.start_local); const s0 = isNaN(st) ? new Date() : st; const s1 = new Date(s0.getTime() + 90 * 60000); return `BEGIN:VEVENT\r\nUID:${id}-${idx}@letsnavi.com\r\nDTSTAMP:${fmt(new Date())}\r\nDTSTART:${fmt(s0)}\r\nDTEND:${fmt(s1)}\r\nSUMMARY:${String(s.title || 'Stop').replace(/[\r\n]/g, ' ')}\r\nDESCRIPTION:${String(s.subtitle || 'LETSNAVI plan').replace(/[\r\n]/g, ' ')}\r\nEND:VEVENT`; }).join('\r\n');
      return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//LETSNAVI//Plan//EN\r\n${evs}\r\nEND:VCALENDAR\r\n`;
    };
    L.body.addEventListener('click', async e => {
      const sb = e.target.closest('[data-stop]');
      if (sb) {
        const s = stops[+sb.dataset.stop]; if (!s) return;
        document.querySelectorAll('body>.nvs-layer').forEach(x => x.remove());
        const x = { name: s.title, xy: [+s.longitude, +s.latitude] }, m = nearestMarket(+s.latitude, +s.longitude);
        if (m) x.m = m; if (s.place_id && UUID.test(s.place_id)) x.db = s.place_id; if (s.kind === 'event' && s.start_local) x.at = s.start_local;
        try { if (typeof openSavedPlace === 'function') openSavedPlace(x); } catch (er) {}
        return;
      }
      const sh = e.target.closest('[data-share]');
      if (sh) {
        const url = makeShareUrl();
        try { if (navigator.share) { await navigator.share({ url, title: p.title || 'LETSNAVI plan' }); say('Share sheet opened.'); return; } } catch (er) { if (er && er.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(url); say('Share link copied.'); } catch (er) { await NAVI_ASK.text('Copy your read-only plan link', url, 'Done'); }
        return;
      }
      if (e.target.closest('[data-card]')) { NAVI_POSTCARD.plan(makePayload(), makeShareUrl()); return; }
      const ic = e.target.closest('[data-ics]');
      if (ic) {
        try { const blob = new Blob([makeIcs()], { type: 'text/calendar;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(p.title || 'letsnavi-plan').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`; document.body.appendChild(a); a.click(); a.remove(); say('Calendar file downloaded.'); } catch (er) { say('Could not export calendar file.'); }
        return;
      }
      const rn = e.target.closest('[data-rename]');
      if (rn) {
        const next = await NAVI_ASK.text('Rename this plan', p.title || 'Your plan', 'Rename');
        if (!next || !next.trim() || next.trim() === p.title) return;
        const x = await api('/api/itineraries/' + encodeURIComponent(id), 'PATCH', { title: next.trim().slice(0, 80) });
        if (ok(x.status)) { p.title = next.trim().slice(0, 80); plansCache = null; L.el.querySelector('.nvs-top h2').textContent = p.title; say('Plan renamed.'); redrawProfile(); }
        else { say(detail(x, 'Rename is not available for this plan right now.')); }
        return;
      }
      const d = e.target.closest('[data-del]'); if (!d) return;
      if (!await NAVI_ASK.yes('Remove this plan from your account? It will be gone from the app too.', 'Remove')) return;
      busy(d, true, 'Removing');
      const x = await api('/api/itineraries/' + encodeURIComponent(id), 'DELETE');
      if (ok(x.status) || x.status === 404) { plansCache = null; say('Plan removed.'); L.close(); redrawProfile(); }
      else { busy(d, false, 'Remove this plan'); say(detail(x, 'That didn’t work. Try again.')); }
    });
  }

  /* ============================================================ 5. Guest passes on the Premium page */
  async function drawPasses(nvp) {
    if (window.NAVI_REWARDS_ON !== true) return;
    if (nvp._am || nvp.matches('form') || nvp.querySelector('[data-amgp]')) return;
    const h = nvp.querySelector('h3'), main = nvp.querySelector('.nvp-badge') || (h && h.textContent.trim() === 'LETSNAVI Premium');
    if (!main) return; nvp._am = 1;
    const on = !!nvp.querySelector('.nvp-badge');
    const box = document.createElement('div'); box.className = 'amgp'; box.dataset.amgp = '1'; nvp.appendChild(box);
    const r = await api('/api/billing/guest-passes');
    if (!box.isConnected) return;
    const list = r.status === 200 && r.j ? r.j : null, passes = list && Array.isArray(list.passes) ? list.passes : [], left = list ? +list.left || 0 : 0;
    const state = p => p.sent_to ? 'Sent to @' + p.sent_to : p.redeemed ? 'Used' : 'Not used yet';
    const row = p => `<div class="amrow"><span><span class="code">${esc(p.code)}</span><small${p.redeemed || p.sent_to ? '' : ' class="yes"'}>${esc(state(p))}</small></span>${p.redeemed || p.sent_to ? '' : `<button type="button" data-copy="${esc(p.code)}">Copy</button>`}</div>`;
    let html = '';
    if (on && list) {
      html += `<h4>Guest passes</h4><p class="fine">Give a friend one day of Premium. You can make ${left === 1 ? 'one more' : left ? left + ' more' : 'no more'} this month.</p>`;
      if (passes.length) html += `<div class="amblock">${passes.map(row).join('')}</div>`;
      if (left) html += `<button type="button" class="nvp-go alt" data-make>Make a guest pass</button>`;
    } else if (passes.length) html += `<h4>Your guest passes</h4><div class="amblock">${passes.map(row).join('')}</div>`;
    if (!on) html += `<h4>Have a guest pass?</h4><p class="fine">Enter a friend’s code for one day of Premium.</p>
      <form novalidate><input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" placeholder="Guest pass code" aria-label="Guest pass code"><button type="submit" class="nvp-go">Redeem</button></form>`;
    if (!html) { box.remove(); return; }
    box.innerHTML = html + '<p class="err" data-amerr></p>';
    const err = box.querySelector('[data-amerr]');
    box.addEventListener('click', async e => {
      const c = e.target.closest('[data-copy]');
      if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); say('Code copied.'); } catch (x) { say('Code: ' + c.dataset.copy); } return; }
      const m = e.target.closest('[data-make]'); if (!m) return;
      m.disabled = true; err.textContent = '';
      const x = await api('/api/billing/guest-passes', 'POST', {});
      if (x.status === 201 || x.status === 200) { say('Guest pass made. Share the code with a friend.'); box.remove(); nvp._am = 0; drawPasses(nvp); return; }
      m.disabled = false; err.textContent = detail(x, 'That didn’t work. Try again.');
    });
    const f = box.querySelector('form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const code = f.code.value.trim().toUpperCase();
      if (code.length < 6) { err.textContent = 'Enter the whole code.'; return; }
      const b = f.querySelector('button'); b.disabled = true;
      const x = await api('/api/billing/guest-passes/redeem', 'POST', { code });
      b.disabled = false;
      if (ok(x.status)) { say('Premium is on for one day. Enjoy.'); try { window.NAVI_PREMIUM && NAVI_PREMIUM.open ? NAVI_PREMIUM.open() : NAVI_SETTINGS.reload(); } catch (y) {} return; }
      if (x.status === 401) { needSignIn(); return; }
      err.textContent = x.status === 404 ? 'That code isn’t valid, or it was already used.' : detail(x, 'That didn’t work. Try again.');
    });
  }
  function watchPremium(L) {
    if (L._amw) return; L._amw = 1;
    const look = () => L.querySelectorAll('.nvp').forEach(drawPasses);
    look(); new MutationObserver(look).observe(L, { childList: true, subtree: true });
  }

  /* ============================================================ watching the page */
  function onLayer(n) {
    if (!(n instanceof HTMLElement) || !n.classList.contains('nvs-layer') || n.dataset.am) return;
    const t = n.getAttribute('aria-label');
    if (t === 'Personal information') onInfo(n);
    else if (t === 'LETSNAVI Premium') watchPremium(n);
  }
  new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(onLayer); }).observe(document.body, { childList: true });
  document.querySelectorAll('body>.nvs-layer').forEach(onLayer);
  const pf = document.getElementById('pfPlans');
  if (pf) new MutationObserver(() => { if (!pf.querySelector('[data-amplans]')) drawPlans(); }).observe(pf, { childList: true });
  watchSignin();
  fromLink(); window.addEventListener('hashchange', fromLink);
  if (signedIn()) setTimeout(() => { syncSaves(); }, 1500);
  window.addEventListener('navi:places', () => { if (signedIn() && local().some(e => !e.at && lacksId(e))) syncSaves(); }); // the other cities' pins are in now

  window.NAVI_ACCOUNT_MORE = { forgot, syncSaves, accountPlans, openPlan, verify, phone, nearestMarket };
})();
