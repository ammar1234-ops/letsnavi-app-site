/* Settings, complete (Ammar, 27 Nov 2026: "Make sure settings is fully correct. Every single feature we had in settings before, add it
   now. Like interests, like allowing session tracking, session learning, usage, everything."). Everything the app's own Settings had,
   on the same backend endpoints: username and profile, personal information, home city, Premium status, leaderboard name, blocked
   people, password, delete account and sign out; NAVI's memory (on or off, what it remembers, forget), this browser's question
   history, this month's NAVI usage; and Discovery preferences (name, interests, budget, accessibility). The display preferences the
   page already had (appearance, map, distance, metro, home city) stay where they were, below. */
(function () {
  'use strict';
  const box = document.getElementById('pfSettings'); if (!box) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = t => { try { if (typeof toast === 'function') return toast(t); } catch (e) {} };
  const CATS = ['Music', 'Nightlife', 'Food and Drink', 'Comedy', 'Entertainment', 'Festivals', 'Arts and Culture', 'Religious and Cultural',
    'Community', 'Sports', 'Fitness', 'Outdoor', 'Shopping', 'Family', 'Pets', 'Hobbies', 'Gaming', 'Travel', 'College', 'Business', 'Car Culture'];
  const HIST = 'atlas.keephist';
  async function api(path, method, body) {
    try {
      const r = await fetch(path, { method: method || 'GET', credentials: 'same-origin', cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const okS = s => s >= 200 && s < 300;
  // auth_state.js (AT-05): a sign-out or delete also forgets this account's saves, plans and history in this browser
  const signOut = why => { try { if (window.NAVI_AUTH) NAVI_AUTH.out(why); else localStorage.removeItem('atlas.signedin'); } catch (x) {} };
  const detail = (r, fb) => {
    const d = r && r.j && r.j.detail;
    if (typeof d === 'string' && d) return d;
    if (Array.isArray(d) && d[0] && d[0].msg) return String(d[0].msg).replace(/^Value error, /, '');
    return r && r.status === 0 ? 'LETSNAVI can’t be reached right now. Try again in a moment.' : fb;
  };

  const css = `
  #pfSetAcct .pfrow.go{cursor:pointer}
  #pfSetAcct .pfrow .v,.pfsetv{color:var(--muted,#9b9ba1);font-size:14px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}
  .pfblock.rows>button.pfgo{gap:12px;min-height:46px}
  .pfblock.rows>button.pfgo .pfsetv{margin-left:auto;margin-right:6px}
  .pfblock.rows>button.pfgo.danger{color:var(--red,#ff1238)}
  .pfblock.rows>button.pfgo.nochev::after{content:none}
  #pfSettings>.pfhead{display:none}
  #pfSettings .pfsec{margin:16px 0 6px}
  #pfSettings .pfblock.rows>button,#pfSettings .pfrow{min-height:46px;padding:0 14px;font-size:15px}
  #pfSettings .pf-fold{margin-top:14px;border:1px solid #141417;background:#09090b;border-radius:16px;overflow:hidden}
  html[data-theme=light] #pfSettings .pf-fold{border-color:#e4e5ea;background:#fff}
  #pfSettings .pf-fold summary{list-style:none;display:flex;align-items:center;justify-content:space-between;min-height:48px;padding:0 14px;font:600 15px/1.2 var(--sans,Inter,system-ui,sans-serif);color:var(--text,#fff);cursor:pointer}
  #pfSettings .pf-fold summary::-webkit-details-marker{display:none}
  #pfSettings .pf-fold summary::after{content:"›";font-size:20px;color:#6c6c72;transition:transform .16s ease}
  #pfSettings .pf-fold[open] summary{border-bottom:1px solid #222}
  html[data-theme=light] #pfSettings .pf-fold[open] summary{border-bottom-color:#ececf0}
  #pfSettings .pf-fold[open] summary::after{transform:rotate(90deg)}
  #pfSettings .pf-fold .pfblock{border:0;border-radius:0}
  #pfSettings .pf-fold-sub{margin-left:auto;margin-right:8px;color:var(--muted,#9b9ba1);font-size:13px;font-weight:500}
  .pfnote{margin:6px 4px 0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.4}
  .pfusage{padding:11px 14px;font-size:15px}
  .pfusage .bar{height:5px;border-radius:999px;background:var(--line-2,#2a2c33);overflow:hidden;margin-top:8px}
  .pfusage .bar i{display:block;height:100%;background:var(--red,#ff1238)}
  .stf{padding:16px;display:flex;flex-direction:column;gap:14px}
  .stpick{display:flex;align-items:center;gap:14px;width:100%;padding:14px;border:1px solid var(--line-2,#2a2c33);border-radius:14px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .stpick span{flex:1}.stpick b{display:block;font-size:15px}.stpick small{display:block;margin-top:3px;font-size:13px;line-height:1.4;color:var(--muted,#9b9ba1)}
  .stpick i{flex:none;width:20px;height:20px;box-sizing:border-box;border-radius:50%;border:2px solid var(--muted,#9b9ba1)}
  .stpick[aria-checked=true]{border-color:var(--red,#ff1238)}.stpick[aria-checked=true] i{border:6px solid var(--red,#ff1238)}
  .stf label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted,#9b9ba1)}
  .stf input,.stf textarea{font:500 15px Inter,system-ui,sans-serif;color:var(--text,#fff);background:var(--fill-2,#15161b);border:1px solid var(--line-2,#2a2c33);border-radius:12px;padding:12px 14px;outline:none}
  html[data-theme=light] .stf input,html[data-theme=light] .stf textarea{background:#f4f4f7;color:#111216;border-color:#d6d7dd}
  .stf input:focus,.stf textarea:focus{border-color:var(--red,#ff1238)}
  html body .plgo.stdanger{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff}
  .stf .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
  .stf label{min-width:0} .stf input,.stf textarea{width:100%;min-width:0;box-sizing:border-box}
  .stf .sw{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:15px;color:var(--text,#fff)}
  .stf .sw small{display:block;color:var(--muted,#9b9ba1);font-size:13px;margin-top:3px}
  .stf .err{color:var(--red,#ff1238);font-size:14px;min-height:1em}
  .stf .hint{color:var(--muted,#9b9ba1);font-size:13px;line-height:1.45;margin:0}
  .stchips{display:flex;flex-wrap:wrap;gap:8px}
  .stchips button{height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--text,#fff);font:500 14px Inter,system-ui,sans-serif;cursor:pointer}
  .stchips button[aria-pressed=true]{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff}
  .stfact{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .stfact small{display:block;color:var(--muted,#9b9ba1)}
  .stfact button{flex:none;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;cursor:pointer;font:600 13px Inter,system-ui,sans-serif}
  .sth{margin:18px 16px 6px;font:600 12px/1 var(--mono,"Roboto Mono",monospace);letter-spacing:.12em;color:var(--muted,#9b9ba1)}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const CH = '<svg class="ch" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const seg = (id, on) => `<span class="plseg mini" id="${id}"><button data-v="on" aria-pressed="${on}">On</button><button data-v="off" aria-pressed="${!on}">Off</button></span>`;

  // A full-screen layer, like the app's pushed pages.
  function layer(title) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const key = e => {
      if (e.key !== 'Escape') return;
      const layers = document.querySelectorAll('.nvs-layer');
      if (layers[layers.length - 1] === el) close();
    };
    const close = () => { el.remove(); document.removeEventListener('keydown', key); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }
  const busy = (btn, on, text) => { btn.disabled = on; if (text) btn.textContent = text; };

  // ---- the sections, drawn into Settings above and below the display preferences
  const top = document.createElement('div'); top.id = 'pfSetAcct';
  const foot = document.createElement('div'); foot.id = 'pfSetFoot';
  const head = box.querySelector('.pfsethead');
  head.insertAdjacentElement('afterend', top);
  const aboutEl = box.querySelector('.pfabout');
  if (aboutEl) aboutEl.insertAdjacentElement('beforebegin', foot); else box.appendChild(foot);
  let acct = null, person = null, memory = null, usage = null, prefs = null, board = null;
  // what did not load is never edited: saving a blank form would overwrite the real values
  let personOk = false, prefsOk = false, boardOk = false, failed = false;
  const loaded = (ok, what) => { if (!ok) { say(`Your ${what} did not load. Try again in a moment.`); load(); } return ok; };

  const keepHist = () => { try { return localStorage.getItem(HIST) !== '0'; } catch (e) { return true; } };
  function histRows() {
    return `<div class="pfrow"><span>Keep my NAVI history</span>${seg('stHist', keepHist())}</div>
      <button type="button" class="pfgo" data-act="clearhist"><span>Clear my NAVI history</span></button>`;
  }
  const isSignedInFlag = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  function draw() {
    if (!acct) {
      if (isSignedInFlag()) {
        top.innerHTML = failed ? '<div class="pfblock"><div class="signin" style="margin:0"><div><b>Your account did not load.</b><span>Check your connection and try again.</span></div><button type="button" class="plgo sm" data-act="reload">Try again</button></div></div>' : '';
        foot.innerHTML = '';
        compactStaticSections();
        return;
      }
      top.innerHTML = `<div class="pfblock"><div class="signin" style="margin:0"><div><b>Sign in for your full account.</b><span>Username, saved plans, interests and NAVI memory.</span></div><button class="plgo sm" data-signin>Sign in</button></div></div>
        <h3 class="pfsec">NAVI</h3><div class="pfblock rows">${histRows()}</div>`;
      foot.innerHTML = '';
      compactStaticSections();
      return;
    }
    const u = usage;
    const usageVal = !u ? '—' : u.limit == null ? `${u.used} / mo` : `${u.used} of ${u.limit}`;
    top.innerHTML = `<h3 class="pfsec">Account</h3>
      <div class="pfblock rows">
        <button type="button" class="pfgo" data-act="profile"><span>Profile &amp; privacy</span><span class="pfsetv">${person && person.username ? '@' + esc(person.username) : 'Set username'}</span></button>
        <button type="button" class="pfgo" data-act="info"><span>Personal info</span><span class="pfsetv">${esc(acct.email || acct.phone || '')}</span></button>
        <button type="button" class="pfgo" data-act="premium"><span>LETSNAVI Premium</span><span class="pfsetv">${acct.premium ? 'On' : 'Off'}</span></button>
        <button type="button" class="pfgo" data-act="password"><span>Password</span></button>
        ${person && person.message_policy ? `<button type="button" class="pfgo" data-act="messages"><span>Messages</span><span class="pfsetv">${{ everyone: 'Everyone', friends: 'Friends', nobody: 'No one new' }[person.message_policy]}</span></button>` : ''}
        <button type="button" class="pfgo" data-act="blocked"><span>Blocked people</span></button>
      </div>
      <h3 class="pfsec">NAVI &amp; Discovery</h3>
      <div class="pfblock rows">
        <button type="button" class="pfgo" data-act="prefs"><span>Interests &amp; budget</span><span class="pfsetv">${prefs && prefs.interests.length ? prefs.interests.length + ' picked' : 'Not set'}</span></button>
        <div class="pfrow"><span>NAVI memory</span>${seg('stMem', !!(memory && memory.enabled))}</div>
        <button type="button" class="pfgo" data-act="memory"><span>Saved memories</span><span class="pfsetv">${memory ? ((memory.stated || []).length + (memory.profile || []).length) : 0}</span></button>
        <div class="pfrow"><span>Keep history</span>${seg('stHist', keepHist())}</div>
        <button type="button" class="pfgo" data-act="clearhist"><span>Clear history</span></button>
        <div class="pfrow"><span>Monthly usage</span><span class="pfsetv">${usageVal}</span></div>
      </div>
      <h3 class="pfsec">Community</h3>
      <div class="pfblock rows">
        <button type="button" class="pfgo" data-act="host"><span>Host events</span><span class="pfsetv">Tickets</span></button>
        <button type="button" class="pfgo" data-act="board"><span>Leaderboard</span><span class="pfsetv">${board ? (board.hidden ? 'Hidden' : esc(board.display_name || '')) : ''}</span></button>
      </div>`;
    foot.innerHTML = `<div class="pfblock rows" style="margin-top:16px">
        <button type="button" class="pfgo danger nochev" data-act="signout"><span>Sign out</span></button>
        <button type="button" class="pfgo danger" data-act="delete"><span>Delete account</span></button>
      </div>`;
    compactStaticSections();
  }
  function compactStaticSections() {
    if (box.dataset.compacted) return;
    const savedT = document.getElementById('pfSavedToggle'), savedB = document.getElementById('pfSaved');
    const plansT = document.getElementById('pfPlansToggle'), plansB = document.getElementById('pfPlans');
    const allSecs = [...box.querySelectorAll('h3.pfsec')];
    const prefSec = allSecs.find(h => /Preferences/i.test(h.textContent));
    if (prefSec && prefSec.nextElementSibling && prefSec.nextElementSibling.classList.contains('pfblock')) {
      const prefBlock = prefSec.nextElementSibling;
      const fold = document.createElement('details');
      fold.className = 'pf-fold';
      fold.innerHTML = '<summary>App preferences<span class="pf-fold-sub">Theme, map, city</span></summary>';
      prefSec.replaceWith(fold);
      fold.appendChild(prefBlock);
    }
    const exploreSec = allSecs.find(h => /Explore your city/i.test(h.textContent));
    if (exploreSec && exploreSec.nextElementSibling) {
      exploreSec.textContent = 'Library & XP';
      const lib = exploreSec.nextElementSibling;
      if (savedT && savedB) {
        savedT.className = 'pfgo';
        savedT.style.cssText = 'text-transform:none;letter-spacing:0;font-size:15px;font-weight:500';
        lib.prepend(savedB); lib.prepend(savedT);
      }
      if (plansT && plansB) {
        plansT.className = 'pfgo';
        plansT.style.cssText = 'text-transform:none;letter-spacing:0;font-size:15px;font-weight:500';
        if (savedB) { savedB.after(plansB); savedB.after(plansT); } else { lib.prepend(plansB); lib.prepend(plansT); }
      }
    }
    box.dataset.compacted = '1';
  }

  async function load() {
    // a guest is checked once per visit (auth_state.js check), not on every open (AT-18)
    if (window.NAVI_AUTH && !NAVI_AUTH.signedIn() && !(await NAVI_AUTH.check())) { acct = person = memory = usage = prefs = board = null; draw(); return; }
    const me = await api('/api/auth/me');
    failed = me.status !== 401 && (me.status !== 200 || !me.j || !me.j.id);
    if (failed && acct) return; // a failed refresh keeps the account already on screen
    if (me.status !== 200 || !me.j || !me.j.id) { acct = person = memory = usage = prefs = board = null; draw(); return; }
    acct = me.j;
    const [p, m, u, pr, b] = await Promise.all([api('/api/people/me'), api('/api/auth/me/memory'), api('/api/concierge/usage'), api('/api/auth/preferences'), api('/api/leaderboard/me')]);
    person = p.status === 200 ? p.j : null; memory = m.status === 200 ? m.j : null; usage = u.status === 200 ? u.j : null;
    prefs = pr.status === 200 ? pr.j : null; board = b.status === 200 ? b.j : null;
    personOk = !!person || p.status === 404; prefsOk = !!prefs; boardOk = !!board; // 404: no profile yet
    draw();
  }

  const onSettingsClick = async e => {
    const sb = e.target.closest('.plseg button');
    if (sb) {
      const on = sb.dataset.v === 'on', id = sb.parentElement.id;
      if (id === 'stHist') { try { on ? localStorage.removeItem(HIST) : localStorage.setItem(HIST, '0'); } catch (x) {} say(on ? 'NAVI history is kept in this browser.' : 'NAVI history is no longer kept. Clear it to remove what is there.'); draw(); }
      if (id === 'stMem') {
        const r = await api('/api/auth/me/memory/settings', 'PUT', { enabled: on });
        if (okS(r.status)) { memory = r.j; say(on ? 'NAVI will remember what you tell it.' : 'Memory is off. NAVI keeps nothing new and uses nothing kept.'); draw(); }
        else say(detail(r, 'That didn’t save. Try again.'));
      }
      return;
    }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'reload') { b.disabled = true; load(); return; }
    if (act === 'clearhist') {
      if (!await NAVI_ASK.yes('Clear your recent questions and saved NAVI conversations from this device?', 'Clear')) return;
      try { localStorage.removeItem('atlas.asks'); localStorage.removeItem('atlas.sessions'); } catch (x) {}
      // the open page holds them too, and would write them back
      try { window.dispatchEvent(new CustomEvent('navi:history-cleared')); } catch (x) {}
      say('Your NAVI history is cleared from this browser.'); return;
    }
    if (act === 'signout') {
      b.disabled = true; const r = await api('/api/auth/logout', 'POST', {});
      if (!okS(r.status) && r.status !== 401) { b.disabled = false; say('That didn’t work. You are still signed in. Try again.'); return; }
      signOut('signout');
      say('Signed out.'); load(); try { window.NAVI_PROFILE && NAVI_PROFILE.reload(); } catch (x) {} return;
    }
    const open = PAGESET[act]; if (open) open();
  };
  top.addEventListener('click', onSettingsClick);
  foot.addEventListener('click', onSettingsClick);

  // ---- the pages
  const PAGESET = {
    profile() {
      if (!loaded(personOk, 'profile')) return;
      const L = layer('Username and profile'), p = person || {};
      L.body.innerHTML = `<form class="stf">
        ${window.NAVI_STORIES && NAVI_STORIES.editPhoto ? '<button class="plgo on" type="button" data-photo>Change profile photo</button>' : ''}
        <label>Username<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" value="${esc(p.username || '')}" placeholder="yourname" required></label>
        <p class="hint">3 to 30 letters, numbers, periods or underscores. People find and mention you with it.</p>
        <label>Display name<input name="display_name" maxlength="50" value="${esc(p.display_name || '')}"></label>
        <label>Bio<textarea name="bio" rows="3" maxlength="150">${esc(p.bio || '')}</textarea></label>
        <div class="sw"><span>Private account<small>Only people you approve see your moments.</small></span>${seg('pPriv', !!p.private)}</div>
        <div class="sw"><span>Show my rank this month</span>${seg('pRank', !!p.show_rank)}</div>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Save</button></form>`;
      const photo = L.body.querySelector('[data-photo]'); if (photo) photo.addEventListener('click', () => NAVI_STORIES.editPhoto());
      const f = L.body.querySelector('form'), vals = { pPriv: !!p.private, pRank: !!p.show_rank };
      f.addEventListener('click', e => { const s = e.target.closest('.plseg button'); if (!s) return; e.preventDefault(); const id = s.parentElement.id; vals[id] = s.dataset.v === 'on'; s.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === s)); });
      f.addEventListener('submit', async e => {
        e.preventDefault(); const btn = f.querySelector('[type=submit]'), err = f.querySelector('.err'); err.textContent = '';
        const name = f.display_name.value.trim(), bio = f.bio.value.trim();
        busy(btn, true, 'Saving');
        const r = await api('/api/people/me', 'PUT', { username: f.username.value.trim().replace(/^@/, ''), display_name: name || null, bio: bio || null, private: vals.pPriv, show_xp: false, show_rank: vals.pRank });
        busy(btn, false, 'Save');
        if (okS(r.status)) { person = r.j; say('Profile saved.'); L.close(); draw(); try { window.NAVI_PROFILE && NAVI_PROFILE.reload(); } catch (x) {} }
        else err.textContent = r.status === 409 ? 'That username is taken.' : detail(r, 'That didn’t save. Try again.');
      });
    },
    info() {
      const L = layer('Personal information'), a = acct;
      L.body.innerHTML = `<div class="stf">
        <label>Email<input value="${esc(a.email || 'Not added')}" disabled></label>
        <label>Phone<input value="${esc(a.phone || 'Not added')}" disabled></label>
        <p class="hint">Your email or phone is how you sign in. They can’t be changed here yet.</p>
        <p class="hint">Name, interests and budget are in Discovery preferences.</p></div>`;
    },
    city() {
      const L = layer('My city');
      const cur = acct.home_market_slug || '';
      L.body.innerHTML = `<form class="stf"><label>Home city<select name="c" style="font:500 15px Inter,system-ui,sans-serif;color:var(--text,#fff);background:var(--fill-2,#15161b);border:1px solid var(--line-2,#2a2c33);border-radius:12px;padding:12px 14px"><option value="">Not set</option>${[...((document.getElementById('pfCity') || {}).options || [])].map(o => o.value).filter(Boolean).map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(k.replace(/-[a-z]{2}$/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))}</option>`).join('')}</select></label>
        <p class="hint">NAVI answers for this city first, and Explore opens there.</p><div class="err" role="alert"></div><button class="plgo" type="submit">Save</button></form>`;
      const f = L.body.querySelector('form');
      f.addEventListener('submit', async e => {
        e.preventDefault(); const v = f.c.value || null, btn = f.querySelector('[type=submit]'); busy(btn, true, 'Saving');
        const r = await api('/api/auth/me/home-city', 'PUT', { home_market_slug: v }); busy(btn, false, 'Save');
        if (okS(r.status)) { acct = r.j; if (v) { try { saveHome(v); } catch (x) {} } say('Home city saved.'); L.close(); draw(); }
        else f.querySelector('.err').textContent = detail(r, 'That didn’t save. Try again.');
      });
    },
    premium() {
      const L = layer('LETSNAVI Premium');
      L.body.innerHTML = `<div class="stf"><div class="sw"><span>Premium<small>${acct.premium ? 'On for this account.' : 'Off for this account.'}</small></span><b>${acct.premium ? 'On' : 'Off'}</b></div>
        <p class="hint">Premium gives NAVI without a monthly question limit. It is managed where you started it.</p></div>`;
    },
    async board() {
      if (!loaded(boardOk, 'leaderboard settings')) return;
      const L = layer('Leaderboard'), b = board || {}, named = await api('/api/boards/me'), canName = okS(named.status) && named.j; let open = !!(canName && named.j.public);
      L.body.innerHTML = `<form class="stf"><label>Name on the leaderboard<input name="n" maxlength="24" value="${esc(b.name || '')}" placeholder="${esc(b.display_name || 'Your handle')}"></label>
        <p class="hint">Leave it empty to use your generated handle. 3 to 24 characters.</p>
        ${canName ? `<div class="sw"><span>Show who I am<small>On: your name and profile show on every leaderboard. Off: you are anonymous until you accept someone’s request.</small></span>${seg('bOpen', open)}</div>` : ''}
        <div class="sw"><span>Hide me from leaderboards<small>You still see your own rank.</small></span>${seg('bHide', !!b.hidden)}</div>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Save</button></form>`;
      const f = L.body.querySelector('form'); let hidden = !!b.hidden;
      f.addEventListener('click', e => { const s = e.target.closest('.plseg button'); if (!s) return; e.preventDefault(); if (s.parentElement.id === 'bOpen') open = s.dataset.v === 'on'; else hidden = s.dataset.v === 'on'; s.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === s)); });
      f.addEventListener('submit', async e => {
        e.preventDefault(); const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Saving');
        if (canName && open !== !!named.j.public) { const o = await api('/api/boards/me', 'PUT', { public: open }); if (!okS(o.status)) { busy(btn, false, 'Save'); f.querySelector('.err').textContent = detail(o, 'That didn’t save. Try again.'); return; } named.j.public = open; }
        const r = await api('/api/leaderboard/me', 'PUT', { name: f.n.value.trim() || null, hidden }); busy(btn, false, 'Save');
        if (okS(r.status)) { board = r.j; say('Leaderboard saved.'); L.close(); draw(); }
        else f.querySelector('.err').textContent = detail(r, 'That didn’t save. Try again.');
      });
    },
    messages() {
      if (!loaded(personOk, 'message settings') || !person) return;
      const L = layer('Who can message you'); let now = person.message_policy;
      const WAYS = [['everyone', 'Everyone', 'Anyone can message you directly.'], ['friends', 'Friends only', 'Friends, followers and people you follow message you directly. Anyone else sends a request first.'], ['nobody', 'No one from outside', 'Only friends, people you follow and people you wrote to first. No requests.']];
      const paint = () => { L.body.innerHTML = `<div class="stf" role="radiogroup" aria-label="Who can message you">${WAYS.map(([k, t, d]) => `<button type="button" role="radio" class="stpick" data-k="${k}" aria-checked="${k === now}"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true"></i></button>`).join('')}<p class="hint">People you block can never message you.</p></div>`; };
      paint();
      L.body.addEventListener('click', async e => {
        const b = e.target.closest('[data-k]'); if (!b || b.dataset.k === now) return; const was = now; now = b.dataset.k; paint();
        const r = await api('/api/people/me', 'PUT', { message_policy: now });
        if (okS(r.status)) { person = r.j; say('Saved.'); draw(); } else { now = was; if (L.body.isConnected) paint(); say(detail(r, 'That didn’t save. Try again.')); }
      });
    },
    async blocked() {
      const L = layer('Blocked people'); let list = [];
      const drawList = () => {
        L.body.innerHTML = list.length ? list.map((p, i) => `<div class="stfact"><span><b>${esc(p.display_name || p.username || 'Someone')}</b>${p.username ? `<small>@${esc(p.username)}</small>` : ''}</span><button data-i="${i}">Unblock</button></div>`).join('')
          : '<div class="stf"><p class="hint">You haven’t blocked anyone. Block someone from the ⋯ on their moment, comment or conversation.</p></div>';
      };
      const loadList = async () => {
        L.body.innerHTML = '<p class="sth">LOADING</p>';
        const r = await api('/api/blocks');
        if (r.status === 200 && r.j && Array.isArray(r.j.people)) { list = r.j.people; drawList(); return; }
        L.body.innerHTML = '<div class="stf"><p class="hint">Did not load.</p><button type="button" class="plgo" data-again>Try again</button></div>';
        L.body.querySelector('[data-again]').addEventListener('click', loadList);
      };
      loadList();
      L.body.addEventListener('click', async e => {
        const b = e.target.closest('[data-i]'); if (!b) return; const p = list[+b.dataset.i]; b.disabled = true;
        const d = await api('/api/blocks/' + encodeURIComponent(p.id), 'DELETE');
        if (okS(d.status)) { list.splice(+b.dataset.i, 1); drawList(); say('Unblocked.'); } else { b.disabled = false; say(detail(d, 'That didn’t work. Try again.')); }
      });
    },
    password() {
      const L = layer('Change password');
      L.body.innerHTML = `<form class="stf"><label>Current password<input type="password" name="cur" autocomplete="current-password" required></label>
        <label>New password<input type="password" name="nw" autocomplete="new-password" minlength="8" required></label>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Change password</button></form>`;
      const f = L.body.querySelector('form');
      f.addEventListener('submit', async e => {
        e.preventDefault(); const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Saving');
        const r = await api('/api/auth/password', 'POST', { current_password: f.cur.value, new_password: f.nw.value });
        busy(btn, false, 'Change password'); f.cur.value = ''; f.nw.value = '';
        if (okS(r.status)) { say('Password changed.'); L.close(); }
        else f.querySelector('.err').textContent = r.status === 401 || r.status === 403 ? 'That current password isn’t right.' : detail(r, 'That didn’t save. Try again.');
      });
    },
    delete() {
      const L = layer('Delete account');
      L.body.innerHTML = `<form class="stf"><p class="hint" style="color:var(--text,#fff)">This deletes your account for good: your profile, moments, stories, photos, messages and what NAVI remembers. It can’t be undone.</p>
        <p class="hint">Premium paid by card is cancelled with it. Premium bought through the App Store is not: Apple keeps charging until you cancel it in your iPhone’s Settings, under your name, Subscriptions.</p>
        <label>Password<input type="password" name="pw" autocomplete="current-password" required></label>
        <div class="err" role="alert"></div><button class="plgo stdanger" type="submit">Delete my account</button></form>`;
      const f = L.body.querySelector('form');
      f.addEventListener('submit', async e => {
        e.preventDefault(); if (!await NAVI_ASK.yes('Delete your LETSNAVI account permanently?', 'Delete')) return;
        const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Deleting');
        const r = await api('/api/auth/account', 'DELETE', { password: f.pw.value }); f.pw.value = '';
        busy(btn, false, 'Delete my account');
        if (okS(r.status)) { signOut('delete'); L.close(); say('Your account is deleted.'); load(); try { window.NAVI_PROFILE && NAVI_PROFILE.reload(); } catch (x) {} }
        else f.querySelector('.err').textContent = r.status === 401 || r.status === 403 ? 'That password isn’t right.' : detail(r, 'That didn’t work. Try again.');
      });
    },
    async memory() {
      const L = layer('What NAVI remembers');
      const drawMem = () => {
        const m = memory || { enabled: false, stated: [], profile: [] };
        const fact = (x, can) => `<div class="stfact"><span>${esc(x.label)}${x.market_slug ? `<small>${esc(x.market_slug)}</small>` : ''}</span>${can && x.id ? `<button data-f="${esc(x.id)}">Forget</button>` : ''}</div>`;
        L.body.innerHTML = `<div class="stf"><div class="sw"><span>Remember things about me<small>${m.enabled ? 'On. NAVI uses what you tell it to answer better.' : 'Off. Nothing new is kept and nothing kept is used.'}</small></span>${seg('mOn', m.enabled)}</div></div>
          <p class="sth">WHAT YOU TOLD NAVI</p>${m.stated.length ? m.stated.map(x => fact(x, true)).join('') : '<div class="stf"><p class="hint">Nothing yet. Tell NAVI about a diet, an area you go out in or who you go out with, and it keeps it here.</p></div>'}
          <p class="sth">FROM YOUR PROFILE</p>${m.profile.length ? m.profile.map(x => fact(x, false)).join('') : '<div class="stf"><p class="hint">Nothing from Discovery preferences yet.</p></div>'}
          <div class="stf"><p class="hint">Change these in Discovery preferences.</p>${m.stated.length ? '<button class="plgo stdanger" data-all>Forget everything</button>' : ''}</div>`;
      };
      drawMem();
      L.body.addEventListener('click', async e => {
        const s = e.target.closest('.plseg button');
        if (s) { const r = await api('/api/auth/me/memory/settings', 'PUT', { enabled: s.dataset.v === 'on' }); if (okS(r.status)) { memory = r.j; drawMem(); draw(); } else say(detail(r, 'That didn’t save.')); return; }
        const f = e.target.closest('[data-f]');
        if (f) { f.disabled = true; const r = await api('/api/auth/me/memory/' + encodeURIComponent(f.dataset.f), 'DELETE'); if (okS(r.status)) { memory.stated = memory.stated.filter(x => x.id !== f.dataset.f); drawMem(); draw(); say('Forgotten.'); } else { f.disabled = false; say(detail(r, 'That didn’t work.')); } return; }
        if (e.target.closest('[data-all]')) {
          if (!await NAVI_ASK.yes('Forget everything you told NAVI? This can’t be undone.', 'Forget')) return;
          const r = await api('/api/auth/me/memory', 'DELETE'); if (okS(r.status)) { memory.stated = []; drawMem(); draw(); say('NAVI forgot everything you told it.'); } else say(detail(r, 'That didn’t work.'));
        }
      });
    },
    prefs() {
      if (!loaded(prefsOk, 'preferences')) return;
      const L = layer('Interests and budget'), p = prefs || { interests: [], accessibility: [] };
      const chosen = new Set((p.interests || []).map(x => CATS.find(c => c.toLowerCase() === String(x).toLowerCase()) || x));
      const dollars = c => c == null ? '' : String(Math.round(c / 100));
      L.body.innerHTML = `<form class="stf"><p class="hint">NAVI and your city feed use these to rank places and events for you.</p>
        <label>Name<input name="name" maxlength="80" value="${esc(p.name || '')}" placeholder="What NAVI calls you"></label>
        <span style="font-size:13px;color:var(--muted,#9b9ba1)">Interests</span>
        <div class="stchips">${CATS.concat([...chosen].filter(x => !CATS.includes(x))).map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${chosen.has(c)}">${esc(c)}</button>`).join('')}</div>
        <div class="two"><label>Budget min (dollars)<input name="bmin" inputmode="numeric" pattern="[0-9]*" value="${dollars(p.budget_min_cents)}"></label><label>Budget max (dollars)<input name="bmax" inputmode="numeric" pattern="[0-9]*" value="${dollars(p.budget_max_cents)}"></label></div>
        <label>Accessibility needs<input name="acc" value="${esc((p.accessibility || []).join(', '))}" placeholder="e.g. wheelchair access"></label>
        <div class="err" role="alert"></div><button class="plgo" type="submit">Save preferences</button></form>`;
      const f = L.body.querySelector('form');
      f.querySelector('.stchips').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c; chosen.has(c) ? chosen.delete(c) : chosen.add(c); b.setAttribute('aria-pressed', chosen.has(c)); });
      f.addEventListener('submit', async e => {
        e.preventDefault(); const err = f.querySelector('.err'); err.textContent = '';
        const cents = v => { v = v.trim(); if (!v) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
        const bmin = cents(f.bmin.value), bmax = cents(f.bmax.value);
        if (Number.isNaN(bmin) || Number.isNaN(bmax)) { err.textContent = 'Budgets are whole dollars.'; return; }
        if (bmin != null && bmax != null && bmin > bmax) { err.textContent = 'The minimum is more than the maximum.'; return; }
        const body = { name: f.name.value.trim() || null, interests: [...chosen], budget_min_cents: bmin, budget_max_cents: bmax,
          accessibility: f.acc.value.split(',').map(s => s.trim()).filter(Boolean) };
        if (p.date_of_birth) body.date_of_birth = p.date_of_birth;
        const btn = f.querySelector('[type=submit]'); busy(btn, true, 'Saving');
        const r = await api('/api/auth/preferences', 'PUT', body); busy(btn, false, 'Save preferences');
        if (okS(r.status)) { prefs = r.j; say('Preferences saved.'); L.close(); load(); }
        else err.textContent = detail(r, 'That didn’t save. Try again.');
      });
    },
  };

  // Load when Settings opens, and after a sign in or out.
  new MutationObserver(() => { if (!box.hidden) load(); }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('storage', ev => { if (ev.key === 'atlas.signedin' && !box.hidden) load(); });
  // and in this same tab (AT-01): signing in from the Settings card shows the account without a reload
  window.addEventListener('navi:auth', () => { load(); });
  window.NAVI_SETTINGS = { board: () => (acct ? PAGESET.board() : load().then(() => PAGESET.board())), reload: load, preload: () => (isSignedInFlag() ? load() : Promise.resolve()), profile: () => window.NAVI_SETTINGS.username(), username: () => { const go = () => (acct ? PAGESET.profile() : failed ? say('Your account did not load. Try again in a moment.') : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin())); if (acct) go(); else load().then(go); } };
  draw();
  if (isSignedInFlag()) setTimeout(load, 0);
})();
