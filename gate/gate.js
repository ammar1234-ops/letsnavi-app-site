/* The way in to app.letsnavi.com (Ammar, 6 Dec 2026, APR-000526): "a gateway to first sign up, then the demo, then full access".
   Create account (the default), Sign in, and Forgot password, with the same rules and words as the map's own forms (account_core.js):
   18 and over, how you heard about us, the Terms and Privacy versions once in force. The server decides every answer.
   A new account goes on to the demo (atlas.demo, played by demo.js inside the app), then the full app. Someone signing in goes straight
   back to the page they asked for. Pure helpers are on window.NAVI_GATE for tools/gate.test.mjs. */
(function (root) {
  'use strict';
  const SIGNED = 'atlas.signedin', DEMO = 'atlas.demo', VERIFY = 'atlas.demo.verify', WAIT = 30000;

  /* Only a path on this site, and never the gateway itself: an outside address in ?next= is refused, so the gateway cannot be used to
     send someone elsewhere. */
  function safeNext(search) {
    let n = null;
    try { n = new URLSearchParams(search || '').get('next'); } catch (e) { n = null; }
    if (!n || typeof n !== 'string' || n[0] !== '/' || n[1] === '/' || n[1] === '\\' || /[\u0000-\u001f]/.test(n)) return '/';
    if (/^\/gate(\/|$|\?)/.test(n)) return '/';
    return n;
  }
  root.NAVI_GATE = { safeNext };
  if (typeof document === 'undefined') return;

  const AC = root.NAVI_ACCOUNT_CORE, $ = id => document.getElementById(id);
  const next = safeNext(location.search);
  const store = { set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  let versions = null, mode = 'up';

  async function call(url, method, body, wait = WAIT) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), wait);
    try {
      const r = await fetch(url, { method, credentials: 'same-origin', cache: 'no-store', signal: ctl.signal,
        headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; } finally { clearTimeout(t); }
  }
  function go(path) { location.replace(path); }

  // Already signed in (a session that still works): straight on.
  call('/api/auth/me', 'GET').then(r => { if (r.status === 200 && r.j && r.j.id) { store.set(SIGNED, '1'); go(next); } });

  /* ---- the form ---- */
  const f = $('form'), err = $('err'), btn = $('go');
  const opt = (v, t) => { const o = document.createElement('option'); o.value = String(v); o.textContent = String(t); return o; };
  AC.HEARD.forEach(([v, t]) => $('heard').appendChild(opt(v, t)));
  for (let d = 1; d <= 31; d++) f.elements.bday.appendChild(opt(d, d));
  AC.MONTHS.forEach((m, i) => f.elements.bmonth.appendChild(opt(i + 1, m.slice(0, 3))));
  AC.years().forEach(y => f.elements.byear.appendChild(opt(y, y)));

  function drawConsent(v) {
    const box = $('consent'); box.textContent = '';
    AC.consentParts(true, v).forEach(p => {
      if (typeof p === 'string') { box.appendChild(document.createTextNode(p)); return; }
      const a = document.createElement('a'); a.href = p[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = p[0]; box.appendChild(a);
    });
    $('agree').checked = false; gate();
  }
  async function loadVersions() { const r = await call('/api/legal/versions', 'GET'); if (r.status === 200 && r.j) { versions = r.j; return r.j; } return null; }
  const dobChosen = () => !!(f.elements.bday.value && f.elements.bmonth.value && f.elements.byear.value);
  function gate() { btn.disabled = mode === 'up' && !($('agree').checked && dobChosen()); }

  function setMode(m) {
    mode = m;
    $('tabUp').setAttribute('aria-selected', String(m === 'up')); $('tabIn').setAttribute('aria-selected', String(m === 'in'));
    $('upOnly').hidden = m !== 'up'; $('forgot').hidden = m !== 'in';
    $('password').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    $('pwLabel').textContent = m === 'up' ? `Password, at least ${AC.PASSWORD_MIN} characters` : 'Password';
    btn.textContent = m === 'up' ? 'Create account' : 'Sign in';
    $('title').textContent = m === 'up' ? 'Get into LETSNAVI' : 'Welcome back';
    $('lede').textContent = m === 'up' ? 'The LETSNAVI map and NAVI are for members. Create your free account to get in.' : 'Sign in to open the map.';
    err.textContent = ''; btn.disabled = false; if (m === 'up') gate();
  }
  $('tabUp').addEventListener('click', () => setMode('up'));
  $('tabIn').addEventListener('click', () => setMode('in'));
  ['bday', 'bmonth', 'byear'].forEach(n => f.elements[n].addEventListener('change', gate));
  $('agree').addEventListener('change', gate);

  async function register() {
    const identifier = f.elements.identifier.value.trim(), password = f.elements.password.value;
    if (!identifier || !password) { err.textContent = 'Enter your email or phone and a password.'; return; }
    if (!$('heard').value) { err.textContent = 'Choose how you heard about LETSNAVI.'; return; }
    const dob = AC.birthDate(f.elements.bday.value, f.elements.bmonth.value, f.elements.byear.value);
    if (!dob.ok) { err.textContent = dob.message; return; }
    if (!$('agree').checked) return;
    // The box ticked was drawn from these versions; if they had not arrived, it is drawn again and asked again.
    let v = versions;
    if (!v) { v = await loadVersions(); if (!v) { err.textContent = 'LETSNAVI could not be reached. Check your connection.'; return; }
      if (AC.inForce(v)) { drawConsent(v); err.textContent = 'Read the Terms of Service and the Privacy Policy, then tick the box again.'; return; } }
    btn.disabled = true; err.textContent = '';
    const r = await call('/api/auth/register', 'POST', AC.registerBody({ identifier, password, dateOfBirth: dob.value, heardFrom: $('heard').value, referral: f.elements.referral.value }, v));
    if (r.status === 201 && r.j && r.j.user) {
      f.elements.password.value = '';
      store.set(DEMO, '1'); if (r.j.verification_pending) store.set(VERIFY, '1');
      store.set(SIGNED, '1'); go(next); return;
    }
    gate();
    if (r.status === 422 && r.j && r.j.detail && /current Terms|Accept the Terms/.test(String(r.j.detail))) { const nv = await loadVersions(); if (nv) drawConsent(nv); }
    err.textContent = !r.status || r.status >= 500 || r.status === 404 || r.status === 405 ? 'Sign up can’t be reached right now. Try again in a moment.'
      : AC.authMessage(r.status, r.j, { registering: true, password });
  }
  async function signIn() {
    const identifier = f.elements.identifier.value.trim(), password = f.elements.password.value;
    if (!identifier || !password) { err.textContent = 'Enter your email or phone and your password.'; return; }
    btn.disabled = true; err.textContent = '';
    const r = await call('/api/auth/login', 'POST', { identifier, password });
    if (r.status === 200 && r.j && r.j.user) {
      f.elements.password.value = '';
      // A login response alone does not prove that this browser retained the session cookie.
      const session = await call('/api/auth/me', 'GET', undefined, 9000);
      btn.disabled = false;
      if (session.status === 200 && session.j && session.j.id &&
          String(session.j.id) === String(r.j.user.id)) {
        store.set(SIGNED, '1'); go(next); return;
      }
      store.del(SIGNED);
      err.textContent = session.status === 401 || session.status === 200
        ? 'Your sign-in was accepted, but this browser could not keep your session. Please try signing in again.'
        : 'Your sign-in was accepted, but we could not confirm your session. Check your connection and try again.';
      return;
    }
    btn.disabled = false;
    err.textContent = AC.authMessage(r.status, r.j, { password });
  }
  f.addEventListener('submit', e => { e.preventDefault(); (mode === 'up' ? register : signIn)(); });

  /* ---- forgot password: a code by email, then a new password (account_more.js, the same two calls) ---- */
  const rf = $('reset'), rErr = $('rErr'), rGo = $('rGo');
  let rEmail = '';
  const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  $('forgot').addEventListener('click', () => {
    f.hidden = true; rf.hidden = false; $('rCodeBox').hidden = true; rGo.textContent = 'Send the code'; rErr.textContent = '';
    const v = f.elements.identifier.value.trim(); if (isEmail(v)) $('rEmail').value = v;
    $('resetNote').textContent = 'Enter your account’s email. We’ll send you a six-digit code.';
    setTimeout(() => $('rEmail').focus(), 30);
  });
  $('rBack').addEventListener('click', () => { rf.hidden = true; f.hidden = false; setMode('in'); });
  rf.addEventListener('submit', async e => {
    e.preventDefault(); rErr.textContent = '';
    if ($('rCodeBox').hidden) {
      const v = $('rEmail').value.trim();
      if (!isEmail(v)) { rErr.textContent = /^[+\d][\d\s().-]{5,}$/.test(v) ? 'A password can only be reset by email. Enter the email on your account.' : 'Enter the email on your account.'; return; }
      rGo.disabled = true; const r = await call('/api/auth/password/forgot', 'POST', { identifier: v }); rGo.disabled = false;
      if (r.status === 202 || (r.status >= 200 && r.status < 300)) {
        rEmail = v; $('rCodeBox').hidden = false; rGo.textContent = 'Set new password';
        $('resetNote').textContent = `If ${v} has a LETSNAVI account, a six-digit code is on its way.`; setTimeout(() => $('rCode').focus(), 30); return;
      }
      rErr.textContent = (r.j && typeof r.j.detail === 'string' && r.j.detail) || 'That didn’t work. Try again.'; return;
    }
    const code = $('rCode').value.replace(/\s+/g, ''), pw = $('rPw').value;
    if (code.length < 4) { rErr.textContent = 'Enter the code from the email.'; return; }
    if (pw.length < AC.PASSWORD_MIN) { rErr.textContent = `The new password needs at least ${AC.PASSWORD_MIN} characters.`; return; }
    rGo.disabled = true; const r = await call('/api/auth/password/reset', 'POST', { identifier: rEmail, code, new_password: pw }); rGo.disabled = false;
    $('rPw').value = '';
    if (r.status >= 200 && r.status < 300) {
      store.del(SIGNED); rf.hidden = true; f.hidden = false; setMode('in'); f.elements.identifier.value = rEmail;
      err.textContent = 'Your password is changed. Sign in with the new one.'; return;
    }
    rErr.textContent = r.status === 400 ? 'That code is not right, or it has expired. Check it, or send a new one.'
      : (r.j && typeof r.j.detail === 'string' && r.j.detail) || 'That didn’t work. Try again.';
  });

  setMode('up');
  drawConsent(null); loadVersions().then(v => { if (v) drawConsent(v); });
})(typeof window !== 'undefined' ? window : globalThis);
