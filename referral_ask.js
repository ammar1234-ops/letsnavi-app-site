/* "Were you referred?" (Ammar, 13 Dec 2026: "random pop-ups in the app that ask if they were referred, so they can quickly fill
   in a referral code in case they missed it. That way everyone gets their people. If this referral code was X'd out, don't
   bring it again for 2 times the wait").
   - Only for a signed-in account with no referral code yet (/api/auth/me: referral_given).
   - First asked a day after this phone first saw the account, at a random moment 20 to 90 seconds into a visit, once a visit.
   - The X waits twice as long as the last wait before asking again (1 day, then 2, 4, 8 ...). "No one referred me" stops it.
   - A code is added once with PUT /api/auth/referral-code; the first code stands, so a 409 ends the asking too. */
(() => {
  const KEY = 'atlas.refask', DAY = 864e5, FIRST_WAIT = DAY;
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };

  // The schedule, kept apart from the page so it can be tested.
  const plan = {
    // the first time this phone sees a signed-in account with no code: ask after the first wait
    start: now => ({ wait: FIRST_WAIT, next: now + FIRST_WAIT }),
    due: (s, now) => !!s && !s.done && now >= s.next,
    // X: wait twice as long as last time
    closed: (s, now) => { const wait = (s && s.wait || FIRST_WAIT) * 2; return { wait, next: now + wait }; },
    finished: () => ({ done: true }),
  };
  window.NAVI_REFASK = plan;

  let shown = false;
  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json' } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }

  async function check() {
    if (shown || !signedIn()) return;
    const now = Date.now();
    let s = read();
    if (s && s.done) return;
    if (!s) { write(plan.start(now)); return; }
    if (!plan.due(s, now)) return;
    const me = await api('/api/auth/me');
    if (me.status !== 200 || !me.j) return;
    if (me.j.referral_given) { write(plan.finished()); return; }
    show();
  }

  const css = document.createElement('style');
  css.textContent = `
  .nvr-back{position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;
    animation:nvrFade .2s ease-out}
  .nvr{width:min(420px,100%);margin:0 10px calc(10px + env(safe-area-inset-bottom));background:var(--panel,#16161a);color:var(--ink,#f4f4f5);
    border-radius:22px;padding:20px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.45);font:15px/1.45 Inter,system-ui,sans-serif;position:relative;
    animation:nvrUp .28s cubic-bezier(.2,.9,.3,1.1)}
  .nvr h3{margin:0 34px 6px 0;font:700 20px/1.25 Inter,system-ui,sans-serif}
  .nvr p{margin:0 0 14px;color:var(--muted,#9b9ba1);font-size:14px}
  .nvr .x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(127,127,127,.18);color:inherit;
    font-size:20px;line-height:34px;cursor:pointer}
  .nvr input{width:100%;box-sizing:border-box;padding:13px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:transparent;
    color:inherit;font:600 17px/1.2 Inter,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
  .nvr input:focus{outline:2px solid #FF1238;outline-offset:1px}
  .nvr .go{margin-top:12px;width:100%;padding:13px;border:0;border-radius:999px;background:#FF1238;color:#fff;font:700 16px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .nvr .go:disabled{opacity:.5}
  .nvr .none{margin-top:6px;width:100%;padding:10px;border:0;background:none;color:var(--muted,#9b9ba1);font:500 14px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .nvr .err{min-height:18px;margin:8px 0 0;color:#FF5470;font-size:13.5px}
  .nvr .ok{text-align:center;padding:12px 0 4px}
  @keyframes nvrFade{from{opacity:0}}@keyframes nvrUp{from{transform:translateY(40px);opacity:0}}
  @media (prefers-reduced-motion:reduce){.nvr-back,.nvr{animation:none}}`;
  document.head.appendChild(css);

  function show() {
    shown = true;
    const back = document.createElement('div');
    back.className = 'nvr-back';
    back.innerHTML = `<div class="nvr" role="dialog" aria-modal="true" aria-labelledby="nvrT">
      <button type="button" class="x" aria-label="Close" data-x>&times;</button>
      <h3 id="nvrT">Did someone refer you?</h3>
      <p>Add their code so they get the credit. It takes a second.</p>
      <input data-code inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"
        placeholder="Referral code" aria-label="Referral code">
      <p class="err" data-err role="alert"></p>
      <button type="button" class="go" data-go disabled>Add code</button>
      <button type="button" class="none" data-none>No one referred me</button></div>`;
    document.body.appendChild(back);
    const $ = s => back.querySelector(s), input = $('[data-code]'), go = $('[data-go]'), err = $('[data-err]');
    const close = () => back.remove();
    const valid = v => /^[A-Za-z0-9]{3,20}$/.test(v.trim());
    input.addEventListener('input', () => { go.disabled = !valid(input.value); err.textContent = ''; });
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    $('[data-x]').addEventListener('click', () => { write(plan.closed(read(), Date.now())); close(); });
    back.addEventListener('click', e => { if (e.target === back) { write(plan.closed(read(), Date.now())); close(); } });
    $('[data-none]').addEventListener('click', () => { write(plan.finished()); close(); });
    go.addEventListener('click', async () => {
      go.disabled = true; err.textContent = '';
      const r = await api('/api/auth/referral-code', { method: 'PUT', body: JSON.stringify({ referral_code: input.value.trim() }) });
      if (r.status === 200 || r.status === 409) {
        write(plan.finished());
        back.querySelector('.nvr').innerHTML = `<div class="ok"><h3>Thanks!</h3><p>${r.status === 200 ? 'They’ll get the credit.' : 'Your account already has a referral code.'}</p></div>`;
        setTimeout(close, 1600);
        return;
      }
      go.disabled = false;
      err.textContent = r.status === 422 ? 'Use 3 to 20 letters and numbers.' : 'That didn’t go through. Try again.';
    });
  }

  plan.show = () => { if (!shown) show(); }; // for previews and tests

  // a random moment 20 to 90 seconds into the visit, never right as the app opens
  setTimeout(check, 20000 + Math.floor(Math.random() * 70000));
})();
