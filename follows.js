/* People and follows (Ammar, 27 Nov 2026: "Build all the missing features now, follows and Premium first").
   - Someone's profile: tap a name or photo on a post or comment. Their photo, posts, followers, following; Follow, Following,
     Requested or Accept; Message; report or block. Their posts open in the feed; the Tagged tab shows posts they are tagged in.
   - Find people: a search button in Community's header. Search by username, follow requests waiting on you, your friends.
   - A new message: Message on a profile, or the plus in Messages, opens the conversation (POST /api/conversations).
   Follows are one way: accepted at once on a public profile, a request on a private one (PUT and DELETE /api/follows/{id},
   GET /api/follows/requests, POST /api/follows/requests/{id}/accept). Built in its own file; social.js is not touched. */
(() => {
  const S = () => window.NAVI_SOCIAL || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { S().needSignIn ? S().needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const said = t => { try { S().said ? S().said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  const num = n => { n = +n || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); };
  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const notLoaded = (box, again) => S().notLoaded(box, again); // "Did not load." with Try again (social.js)
  const detail = (r, fallback) => { const d = r && r.j && r.j.detail; return typeof d === 'string' ? d : (d && d.message) || fallback; };
  const askUsername = () => { said('Choose a username first.'); try { window.NAVI_SETTINGS && NAVI_SETTINGS.username && NAVI_SETTINGS.username(); } catch (e) {} };
  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const DOTS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const avatar = (p, cls = 'nvs-av') => { const n = (p && (p.display_name || p.username)) || '?';
    const ch = esc(n.charAt(0).toUpperCase());
    return `<span class="${cls}">${p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" data-fb="${ch}" onerror="this.parentNode.textContent=this.dataset.fb||'?'">` : ch}</span>`; };

  const css = document.createElement('style');
  css.textContent = `
  .nvf-head{padding:18px 16px 6px}
  .pfsgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin-top:3px;align-items:start}
  .pfsgrid button{position:relative;display:block;width:100%;aspect-ratio:3/4!important;min-height:0;padding:0;border:0;background:var(--fill-2,#15161b);overflow:hidden;cursor:pointer}
  .pfsgrid button img{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:cover!important;display:block}
  .nvf-head .pfsname h1{margin:12px 0 2px;font:700 20px/1.2 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
  .nvf-head .u{color:var(--muted,#9b9ba1);font-size:14px}
  .nvf-priv{margin:10px 0 0;color:var(--muted,#9b9ba1);font-size:13px}
  .nvf-tabs{display:flex;border-bottom:1px solid var(--line-2,#2a2c33);margin-top:16px}
  .nvf-tabs button{flex:1;min-width:0;border:0;background:transparent;color:var(--muted,#9b9ba1);font:600 14px/1 Inter,system-ui,sans-serif;padding:13px 0;cursor:pointer;border-bottom:2px solid transparent}
  .nvf-tabs button[aria-selected=true]{color:var(--text,#fff);border-bottom-color:var(--red,#ff1238)}
  .nvf-act .plgo.on{background:transparent;color:var(--text,#fff);border:1px solid var(--line-2,#2a2c33)}
  .nvf-search{flex:none;display:flex;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .nvf-search input{flex:1;min-width:0;height:44px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:var(--text,#fff);padding:0 16px;font:15px Inter,system-ui,sans-serif;outline:none}
  .nvf-search input:focus{border-color:var(--red,#ff1238)}
  .nvf-sec{padding:16px 16px 4px;color:var(--muted,#9b9ba1);font:600 12px/1 var(--mono,"Roboto Mono",monospace);letter-spacing:.12em;text-transform:uppercase}
  .nvf-row{display:flex;align-items:center;gap:10px;padding:10px 14px}
  .nvf-row .t{flex:1;min-width:0;cursor:pointer;font-size:14px;line-height:1.35;overflow-wrap:anywhere}
  .nvf-row .t small{display:block;color:var(--muted,#9b9ba1);font-size:13px}
  .nvf-btn{flex:none;min-height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:600 14px/1 Inter,system-ui,sans-serif;cursor:pointer}
  .nvf-btn.on{background:transparent;color:var(--text,#fff);border:1px solid var(--line-2,#2a2c33)}
  .nvf-btn:disabled{opacity:.5}
  .nvf-dots{flex:none;width:34px;height:34px;border-radius:999px;border:0;background:transparent;color:var(--muted,#9b9ba1);display:grid;place-items:center;cursor:pointer}
  .pfsnums [data-conn]{cursor:pointer}
  .nvf-mentions{position:fixed;z-index:92;background:#0f1014;color:#fff;border:1px solid #22242b;border-radius:16px;box-shadow:0 14px 36px rgba(0,0,0,.48);max-height:220px;overflow-y:auto;padding:6px}
  .nvf-mitem{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:12px;background:transparent;color:inherit;text-align:left;cursor:pointer;font:14px/1.25 Inter,system-ui,sans-serif}
  .nvf-mitem:active{background:rgba(255,255,255,.08)}
  .nvf-mitem .nvs-av{width:32px;height:32px;font-size:13px}
  .nvf-mitem span{flex:1;min-width:0}.nvf-mitem b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvf-mitem small{display:block;color:var(--muted,#9b9ba1);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvs-mention{border:0;background:none;padding:0;margin:0;color:var(--red,#ff1238);font:inherit;font-weight:600;cursor:pointer;display:inline}
  .nvs-post .nvs-ph .nvs-av,.nvs-post .nvs-ph b,.nvs-cap b,[data-cid] .nvs-av,[data-cid] .t>b{cursor:pointer}
  html[data-theme=light] .nvf-search input{background:#fff;color:#111216}
  html[data-theme=light] .nvf-mentions{background:#fff;color:#111216;border-color:#e4e5ea;box-shadow:0 12px 32px rgba(0,0,0,.14)}
  html[data-theme=light] .nvf-mitem:active{background:#f2f3f6}
  html[data-theme=light] .nvf-tabs button[aria-selected=true],html[data-theme=light] .nvf-act .plgo.on,html[data-theme=light] .nvf-btn.on{color:#111216}`;
  document.head.appendChild(css);

  function layer(title) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet') && [...document.querySelectorAll('.nvs-layer')].pop() === el) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }

  /* ---- who is who: a username on a post or comment becomes their id (GET /api/people?query=, the exact name) */
  const ids = new Map();
  async function idFor(username) {
    const u = String(username || '').replace(/^@/, '').trim().toLowerCase(); if (!u) return null;
    if (ids.has(u)) return ids.get(u);
    const r = await api(`/api/people?query=${encodeURIComponent(u.slice(0, 40))}`);
    const hit = r.status === 200 && r.j && Array.isArray(r.j.people) ? r.j.people.find(p => String(p.username).toLowerCase() === u) : null;
    const id = hit ? String(hit.id) : null; if (id) ids.set(u, id); return id;
  }

  /* ---- the follow button's words, and what a tap does */
  const FOLLOW = { none: ['Follow', ''], following: ['Following', 'on'], requested: ['Requested', 'on'], incoming: ['Accept', ''] };
  async function toggleFollow(p, after) {
    if (!signedIn()) { needSignIn(); return; }
    try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (e) {}
    const id = encodeURIComponent(p.id); let r;
    if (p.follow_relationship === 'incoming') {
      r = await api(`/api/follows/requests/${id}/accept`, { method: 'POST' });
      if (r.status === 200) { p.follow_relationship = 'none'; try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (e) {} said(`@${p.username} follows you now.`); }
      else said(detail(r, 'That did not go through. Try again.'));
    } else if (p.follow_relationship === 'following' || p.follow_relationship === 'requested') {
      const was = p.follow_relationship;
      r = await api(`/api/follows/${id}`, { method: 'DELETE' });
      if (r.status === 204 || r.status === 404) { p.follow_relationship = 'none'; if (was === 'following') p.follower_count = Math.max(0, (+p.follower_count || 0) - 1); said(was === 'requested' ? 'Request cancelled.' : `You unfollowed @${p.username}.`); }
      else said(detail(r, 'That did not go through. Try again.'));
    } else {
      r = await api(`/api/follows/${id}`, { method: 'PUT' });
      if (r.status === 200 && r.j) {
        p.follow_relationship = r.j.follow_relationship || 'following';
        if (p.follow_relationship === 'following') p.follower_count = (+p.follower_count || 0) + 1;
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (e) {}
        said(p.follow_relationship === 'requested' ? `Request sent to @${p.username}.` : `You follow @${p.username}.`);
      } else if (r.status === 409) askUsername();
      else if (r.status === 429) said('Too many follows today. Try again tomorrow.');
      else said(detail(r, 'That did not go through. Try again.'));
    }
    if (after) after();
  }

  /* ---- a new conversation with someone */
  async function message(p) {
    if (!signedIn()) { needSignIn(); return; }
    const r = await api('/api/conversations', { method: 'POST', body: JSON.stringify({ user_id: p.id }) });
    if ((r.status === 201 || r.status === 200) && r.j) {
      if (typeof S().thread === 'function') S().thread(r.j); else if (S().messages) S().messages();
    } else if (r.status === 409) askUsername();
    else if (r.status === 404) said('You cannot message this person.');
    else said(detail(r, 'That did not open. Try again.'));
  }

  /* ---- someone's profile */
  async function open(who) {
    if (!signedIn()) { needSignIn(); return; }
    let id = who && typeof who === 'object' ? String(who.id) : String(who || '');
    if (id && !/^[0-9a-f-]{32,36}$/i.test(id)) id = await idFor(id);
    if (!id) { said('That profile is not available.'); return; }
    document.querySelector('.nvs-sheet [data-x]')?.click(); // a sheet (Comments) sits above this page and would hide it
    const L = layer('Profile'); L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const r = await api(`/api/people/${encodeURIComponent(id)}`);
    if (r.status === 404) { L.body.innerHTML = '<div class="nvs-empty"><b>Profile not available</b>This person is not on LETSNAVI or you cannot see them.</div>'; return; }
    if (r.status !== 200 || !r.j) { notLoaded(L.body, () => { L.close(); open(id); }); return; }
    const p = r.j; ids.set(String(p.username).toLowerCase(), String(p.id));
    if (p.is_me) { L.close(); document.querySelectorAll('.nvs-layer').forEach(x => x.remove()); document.querySelector('nav.tabs [data-tab="profile"]')?.click(); return; }
    L.el.querySelector('.nvs-top h2').textContent = p.username ? `@${p.username}` : 'Profile';
    const top = L.el.querySelector('.nvs-top');
    top.insertAdjacentHTML('beforeend', `<button type="button" class="nvs-ib" data-more aria-label="More options for this person">${DOTS}</button>`);
    top.querySelector('[data-more]').addEventListener('click', () => {
      const u = p.username || p.display_name || 'this person';
      const items = [];
      if (S().report) items.push({ label: `Report @${u}`, run: () => S().report(`/api/people/${encodeURIComponent(p.id)}/reports`, `@${u}`) });
      if (S().block) items.push({ label: `Block @${u}`, danger: true, run: () => S().block(p, () => L.close()) });
      if (S().menu) S().menu(`@${u}`, items);
    });
    let tab = 'posts';
    const draw = () => {
      const canSee = !p.private || p.relationship === 'friend' || p.follow_relationship === 'following';
      const [label, on] = FOLLOW[p.follow_relationship] || FOLLOW.none;
      L.body.innerHTML = `<div class="nvf-head">
        <div class="pfsme">${avatar(p, 'pfsav')}
          <div class="pfsnums"><div><b>${p.moment_count == null ? '–' : num(p.moment_count)}</b><span>Posts</span></div><div role="button" tabindex="0" data-conn="followers"><b>${num(p.follower_count)}</b><span>Followers</span></div><div role="button" tabindex="0" data-conn="following"><b>${num(p.following_count)}</b><span>Following</span></div></div></div>
        <div class="pfsname"><h1>${esc(p.display_name || p.username)}</h1><span class="u">@${esc(p.username)}</span></div>
        ${window.NAVI_BADGES ? NAVI_BADGES.worn(p.badges) : ''}
        ${p.relationship === 'friend' ? '<p class="nvf-priv">You are friends.</p>' : ''}
        <div class="pfsact nvf-act"><button type="button" class="plgo ${on}" data-follow>${label}</button>${p.messages === 'off' ? '' : `<button type="button" class="plgo on" data-msg>${p.messages === 'request' ? 'Message request' : 'Message'}</button>`}</div>${p.messages === 'off' ? '<p class="nvf-priv">They only take messages from people they know.</p>' : ''}</div>
        ${canSee ? `<div class="nvf-tabs" role="tablist"><button type="button" role="tab" data-t="posts" aria-selected="${tab === 'posts'}">Posts</button><button type="button" role="tab" data-t="orbits" aria-selected="${tab === 'orbits'}">Orbits</button><button type="button" role="tab" data-t="tagged" aria-selected="${tab === 'tagged'}">Tagged</button></div><div class="pfsgrid" data-grid><div class="nvs-empty" style="grid-column:1/-1">Loading…</div></div>`
          : '<div class="nvs-empty"><b>This account is private</b>Follow them to see their posts.</div>'}`;
      L.body.querySelector('[data-follow]').addEventListener('click', e => { e.currentTarget.disabled = true; toggleFollow(p, draw); });
      L.body.querySelector('[data-msg]')?.addEventListener('click', () => message(p));
      storyRing(L.body.querySelector('.pfsav'), p);
      L.body.querySelectorAll('[data-conn]').forEach(el => el.addEventListener('click', () => connections(p, el.dataset.conn)));
      L.body.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; draw(); }));
      if (canSee) grid(L.body.querySelector('[data-grid]'), p, tab);
    };
    draw();
  }
  /* Their photo wears a ring while they have a story up, red until you have seen it; tapping it plays the story. */
  function storyRing(av, p) {
    const T = window.NAVI_STORIES; if (!av || !T || !T.forUser) return;
    const paint = info => {
      if (!info || !info.has) { av.classList.remove('has-story'); return; }
      av.classList.add('has-story'); av.classList.toggle('seen', !info.unseen);
      av.setAttribute('role', 'button'); av.setAttribute('tabindex', '0'); av.setAttribute('aria-label', `See @${p.username}'s story`);
    };
    const open = async () => {
      if (!av.classList.contains('has-story')) return;
      await T.openForUser(p.id); paint(T.forUserSync(p.id));
    };
    paint(T.forUserSync(p.id)); T.forUser(p.id).then(paint).catch(() => {});
    av.addEventListener('click', open);
    av.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  }
  async function grid(box, p, tab) {
    const r = await api(`/api/people/${encodeURIComponent(p.id)}/${tab === 'tagged' ? 'tagged' : 'moments'}?limit=30`);
    let list = r.status === 200 && r.j && Array.isArray(r.j.moments) ? r.j.moments : [];
    if (tab === 'orbits') list = list.filter(m => /\.(mp4|mov|m4v|webm)(\?|$)|[?&]media=video\b/i.test(m.photo_url || ''));
    if (!box.isConnected) return;
    if (r.status !== 200) { notLoaded(box, () => grid(box, p, tab)); return; }
    if (!list.length) { box.innerHTML = `<div class="nvs-empty" style="grid-column:1/-1">${tab === 'tagged' ? 'No tagged posts yet.' : tab === 'orbits' ? 'No Orbits yet.' : 'No posts yet.'}</div>`; return; }
    box.innerHTML = list.map((m, i) => {
      const vid = !!(m.photo_url && /\.(mp4|mov|m4v|webm)(\?|$)/i.test(m.photo_url));
      const media = vid
        ? (m.poster_url || m.thumbnail_url
            ? `<img src="${esc(m.poster_url || m.thumbnail_url)}" alt="" loading="lazy" decoding="async"><span class="pfs-vbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>`
            : `<span class="pfs-vtile" data-cover="${esc(m.photo_url)}" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span><span class="pfs-vbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>`)
        : `<img src="${esc(m.photo_url)}" alt="" loading="lazy" decoding="async">`;
      return `<button type="button" data-i="${i}" aria-label="${esc(m.caption || (vid ? 'Orbit' : 'Post'))}">${media}</button>`;
    }).join('');
    if (S().covers) S().covers(box);
    box.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && S().openFeed) S().openFeed(list, +b.dataset.i, tab === 'tagged' ? 'Tagged' : tab === 'orbits' ? 'Orbits' : 'Posts'); });
  }

  /* ---- a person in a list */
  function personRow(p, right) {
    return `<div class="nvf-row" data-p="${esc(p.id)}">${avatar(p)}<div class="t" data-open><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></div>${right || ''}</div>`;
  }

  /* ---- followers & following: searchable, profile links, follow/unfollow, message & 3-dots menu */
  async function connections(person, initialTab = 'followers') {
    if (!signedIn()) { needSignIn(); return; }
    if (!person || !person.id) return;
    let tab = initialTab === 'following' ? 'following' : 'followers';
    const title = person.username ? `@${person.username}` : (person.display_name || 'Connections');
    const L = layer(title);
    L.body.insertAdjacentHTML('beforebegin', `<div class="nvf-tabs" style="margin-top:0;flex:none" role="tablist"><button type="button" role="tab" data-ctab="followers" aria-selected="${tab === 'followers'}">Followers</button><button type="button" role="tab" data-ctab="following" aria-selected="${tab === 'following'}">Following</button></div>
      <form class="nvf-search" role="search"><input type="search" placeholder="Search followers & following" aria-label="Search followers and following" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40"></form>`);
    const tabs = L.el.querySelectorAll('[data-ctab]');
    const input = L.el.querySelector('.nvf-search input');
    L.el.querySelector('.nvf-search').addEventListener('submit', e => { e.preventDefault(); input.blur(); });
    let lists = { followers: [], following: [] }, myId = null, isMine = false;
    const byId = new Map();
    const rowAction = p => {
      if (myId && String(p.id) === String(myId)) return '';
      const rel = p.follow_relationship || 'none';
      const btn = rel === 'following'
        ? `<button type="button" class="nvf-btn on" data-msg>Message</button>`
        : rel === 'requested'
          ? `<button type="button" class="nvf-btn on" data-fol>Requested</button>`
          : `<button type="button" class="nvf-btn" data-fol>${tab === 'followers' && isMine ? 'Follow back' : 'Follow'}</button>`;
      return `${btn}<button type="button" class="nvf-dots" data-dots aria-label="More options for @${esc(p.username || '')}">${DOTS}</button>`;
    };
    const render = () => {
      tabs.forEach(b => {
        const k = b.dataset.ctab;
        b.setAttribute('aria-selected', k === tab ? 'true' : 'false');
        b.textContent = lists[k] ? `${num(lists[k].length)} ${k}` : k === 'followers' ? 'Followers' : 'Following';
      });
      if (!lists[tab]) { notLoaded(L.body, load); return; }
      const q = input.value.trim().toLowerCase().replace(/^@/, '');
      const src = lists[tab];
      const shown = q ? src.filter(p => (p.username || '').toLowerCase().includes(q) || (p.display_name || '').toLowerCase().includes(q)) : src;
      if (!shown.length) {
        L.body.innerHTML = `<div class="nvs-empty">${q ? `No one matching “${esc(q)}”.` : (tab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.')}</div>`;
        return;
      }
      L.body.innerHTML = shown.map(p => personRow(p, rowAction(p))).join('');
    };
    tabs.forEach(b => b.addEventListener('click', () => { tab = b.dataset.ctab; render(); }));
    input.addEventListener('input', render);
    L.body.addEventListener('click', async e => {
      const row = e.target.closest('[data-p]'); if (!row) return;
      const p = byId.get(row.dataset.p); if (!p) return;
      if (e.target.closest('[data-open]')) { open(p); return; }
      if (e.target.closest('[data-msg]')) { message(p); return; }
      const folBtn = e.target.closest('[data-fol]');
      if (folBtn) { folBtn.disabled = true; toggleFollow(p, render); return; }
      if (e.target.closest('[data-dots]')) {
        const rel = p.follow_relationship || 'none';
        const items = [
          { label: rel === 'following' ? 'Message' : 'Send message request', run: () => message(p) },
          { label: 'View profile', run: () => open(p) },
        ];
        if (rel === 'following' || rel === 'requested') {
          items.push({ label: rel === 'requested' ? 'Cancel follow request' : 'Unfollow', danger: true, run: () => toggleFollow(p, render) });
        } else {
          items.push({ label: tab === 'followers' && isMine ? 'Follow back' : 'Follow', run: () => toggleFollow(p, render) });
        }
        if (S().menu) S().menu(`@${p.username || p.display_name || 'user'}`, items);
      }
    });
    L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const id = encodeURIComponent(person.id), got = r => r.status === 200 && r.j && Array.isArray(r.j.people) ? r.j.people : null; // null: did not load
    async function load() {
      const [meRes, flRes, fgRes] = await Promise.all([api('/api/people/me'), api(`/api/people/${id}/followers`), api(`/api/people/${id}/following`)]);
      if (!L.el.isConnected) return;
      myId = meRes.status === 200 && meRes.j && meRes.j.id ? String(meRes.j.id) : null;
      isMine = !!(myId && String(person.id) === myId);
      lists.followers = got(flRes); lists.following = got(fgRes);
      [...(lists.followers || []), ...(lists.following || [])].forEach(p => { if (p && p.id) byId.set(String(p.id), p); });
      render();
    }
    await load();
  }

  /* ---- @mention autocomplete for captions & comments from following/followers */
  let myConnCache = null, myConnAt = 0, myConnPromise = null;
  async function loadMyConnections() {
    if (!signedIn()) return [];
    if (myConnCache && Date.now() - myConnAt < 60000) return myConnCache;
    if (myConnPromise) return myConnPromise;
    myConnPromise = (async () => {
      try {
        const meRes = await api('/api/people/me');
        const id = meRes.status === 200 && meRes.j && meRes.j.id ? encodeURIComponent(meRes.j.id) : null;
        if (!id) return [];
        const [fg, fl] = await Promise.all([api(`/api/people/${id}/following`), api(`/api/people/${id}/followers`)]);
        const seen = new Map();
        const add = res => {
          const arr = res.status === 200 && res.j && Array.isArray(res.j.people) ? res.j.people : [];
          arr.forEach(p => { if (p && p.id && p.username && !seen.has(String(p.id))) seen.set(String(p.id), p); });
        };
        add(fg); add(fl);
        myConnCache = Array.from(seen.values());
        myConnAt = Date.now();
        return myConnCache;
      } finally { myConnPromise = null; }
    })();
    return myConnPromise;
  }
  function attachMentions(inputEl, opts = {}) {
    if (!inputEl) return;
    let box = null, matches = [];
    const hide = () => { if (box) { box.remove(); box = null; } };
    const place = () => {
      if (!box || !inputEl.isConnected) { hide(); return; }
      const r = inputEl.getBoundingClientRect();
      const w = Math.min(340, Math.max(220, window.innerWidth - 24));
      const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      box.style.width = w + 'px';
      box.style.left = left + 'px';
      if (opts.above) { box.style.top = 'auto'; box.style.bottom = Math.max(12, window.innerHeight - r.top + 8) + 'px'; }
      else { box.style.bottom = 'auto'; box.style.top = Math.min(window.innerHeight - 230, r.bottom + 6) + 'px'; }
    };
    const update = async () => {
      const val = inputEl.value || '', pos = inputEl.selectionStart != null ? inputEl.selectionStart : val.length;
      const before = val.slice(0, pos);
      const m = before.match(/(?:^|\s)@([a-zA-Z0-9._]{0,30})$/);
      if (!m) { hide(); return; }
      const q = m[1].toLowerCase();
      const all = await loadMyConnections();
      if (!inputEl.isConnected) return;
      matches = (q ? all.filter(p => (p.username || '').toLowerCase().includes(q) || (p.display_name || '').toLowerCase().includes(q)) : all).slice(0, 8);
      if (!matches.length) { hide(); return; }
      if (!box) {
        box = document.createElement('div');
        box.className = 'nvf-mentions';
        box.setAttribute('role', 'listbox');
        box.addEventListener('mousedown', e => e.preventDefault());
        box.addEventListener('click', e => {
          const btn = e.target.closest('[data-mi]'); if (!btn) return;
          const p = matches[+btn.dataset.mi]; if (!p) return;
          const v = inputEl.value || '', cur = inputEl.selectionStart != null ? inputEl.selectionStart : v.length;
          const head = v.slice(0, cur).replace(/@([a-zA-Z0-9._]{0,30})$/, '@' + p.username + ' ');
          inputEl.value = head + v.slice(cur);
          const nextPos = head.length;
          inputEl.focus();
          try { inputEl.setSelectionRange(nextPos, nextPos); } catch (err) {}
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
          if (opts.onPick) opts.onPick(p);
          hide();
        });
        document.body.appendChild(box);
      }
      box.innerHTML = matches.map((p, i) => `<button type="button" class="nvf-mitem" role="option" data-mi="${i}">${avatar(p)}<span><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></span></button>`).join('');
      place();
    };
    inputEl.addEventListener('input', update);
    inputEl.addEventListener('blur', () => setTimeout(hide, 160));
    window.addEventListener('resize', place);
  }

  /* ---- Find people: search, requests waiting on you, friends. With forMessage, a tap starts a conversation. */
  async function find(opts = {}) {
    if (!signedIn()) { needSignIn(); return; }
    const L = layer(opts.forMessage ? 'New message' : 'Find people');
    L.body.insertAdjacentHTML('beforebegin', `<form class="nvf-search" role="search"><input type="search" placeholder="Search by username" aria-label="Search by username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40"></form>`);
    const input = L.el.querySelector('.nvf-search input'), body = L.body;
    L.el.querySelector('.nvf-search').addEventListener('submit', e => { e.preventDefault(); input.blur(); });
    const people = new Map();
    const remember = list => list.forEach(p => people.set(String(p.id), p));
    const go = p => opts.forMessage ? message(p) : open(p);
    body.addEventListener('click', async e => {
      const row = e.target.closest('[data-p]'); if (!row) return; const p = people.get(row.dataset.p); if (!p) return;
      const acc = e.target.closest('[data-accept]');
      if (acc) { acc.disabled = true; const r = await api(`/api/follows/requests/${encodeURIComponent(p.id)}/accept`, { method: 'POST' });
        if (r.status === 200) { row.remove(); said(`@${p.username} follows you now.`); } else { acc.disabled = false; said(detail(r, 'That did not go through. Try again.')); } return; }
      const no = e.target.closest('[data-decline]');
      if (no) { no.disabled = true; const r = await api(`/api/follows/requests/${encodeURIComponent(p.id)}/decline`, { method: 'POST' });
        if (r.status >= 200 && r.status < 300) { row.remove(); said('Request removed. They are not told.'); } else { no.disabled = false; said(detail(r, 'That did not go through. Try again.')); } return; }
      if (e.target.closest('[data-open]') || e.target.closest('[data-go]')) go(p);
    });
    const right = label => `<button type="button" class="nvf-btn on" data-go>${label}</button>`;
    const home = async () => {
      body.innerHTML = '<div class="nvs-empty">Loading…</div>';
      const [rq, fr] = await Promise.all([opts.forMessage ? Promise.resolve({}) : api('/api/follows/requests'), api('/api/friends')]);
      const incoming = rq.status === 200 && rq.j && Array.isArray(rq.j.incoming) ? rq.j.incoming : [];
      const friends = fr.status === 200 && fr.j && Array.isArray(fr.j.friends) ? fr.j.friends : [];
      remember(incoming); remember(friends);
      if (input.value.trim().replace(/^@/, '').length >= 2) return;
      let html = '';
      if (incoming.length) html += `<div class="nvf-sec">Follow requests</div>` + incoming.map(p => personRow(p, '<button type="button" class="nvf-btn" data-accept>Accept</button><button type="button" class="nvf-btn on" data-decline>Decline</button>')).join('');
      if (friends.length) html += `<div class="nvf-sec">Friends</div>` + friends.map(p => personRow(p, right(opts.forMessage ? 'Message' : 'View'))).join('');
      const lost = fr.status !== 200 || (!opts.forMessage && rq.status !== 200);
      if (!html && lost) { notLoaded(body, home); return; }
      body.innerHTML = html || `<div class="nvs-empty">${NAVI_FOLK.html('friends')}<b>${opts.forMessage ? 'Who do you want to message?' : 'Find people you know'}</b>Search for a username above.</div>`;
      if (lost) { const box = document.createElement('div'); body.appendChild(box); notLoaded(box, home); }
    };
    let t = 0, seq = 0;
    input.addEventListener('input', () => {
      clearTimeout(t); const q = input.value.trim().replace(/^@/, '');
      if (q.length < 2) { seq++; home(); return; }
      const search = async () => {
        const mine = ++seq; body.innerHTML = '<div class="nvs-empty">Searching…</div>';
        const r = await api(`/api/people?query=${encodeURIComponent(q)}`); if (mine !== seq) return;
        if (r.status === 429) { body.innerHTML = '<div class="nvs-empty">Too many searches. Wait a minute and try again.</div>'; return; }
        const list = r.status === 200 && r.j && Array.isArray(r.j.people) ? r.j.people : null;
        if (!list) { notLoaded(body, search); return; }
        remember(list);
        body.innerHTML = list.length ? list.map(p => personRow(p, right(opts.forMessage ? 'Message' : 'View'))).join('') : `<div class="nvs-empty">No one called “${esc(q)}”.</div>`;
      };
      t = setTimeout(search, 280);
    });
    home(); setTimeout(() => input.focus(), 250);
  }

  /* ---- hooks: names and photos on posts and comments open the person; Community's header gets Find people;
     Messages gets a plus for a new conversation. Read from the page as it is drawn, so social.js stays as it is. */
  document.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const mention = t.closest('[data-mention]');
    if (mention) { e.preventDefault(); e.stopPropagation(); open(mention.dataset.mention); return; }
    const post = t.closest('.nvs-post'), com = t.closest('[data-cid]');
    let name = null;
    if (post && (t.closest('.nvs-ph .nvs-av') || t.closest('.nvs-ph b') || t.closest('.nvs-cap b'))) {
      const b = post.querySelector('.nvs-ph b'); name = b && b.textContent;
    } else if (com && (t.closest('.nvs-av') || t.closest('.t > b'))) {
      const b = com.querySelector('.t > b'); name = b && b.textContent;
    }
    if (!name) return;
    e.preventDefault(); e.stopPropagation();
    open(name);
  }, true);
  const decorate = () => {
    const hd = document.querySelector('#pgCommunity .nvs-hd');
    if (hd && !hd.querySelector('[data-find]')) {
      hd.insertAdjacentHTML('afterbegin', `<button type="button" class="nvs-ib" data-find aria-label="Find people">${SEARCH}</button>`);
      hd.querySelector('[data-find]').addEventListener('click', () => find());
    }
    document.querySelectorAll('.nvs-layer[aria-label="Messages"]').forEach(l => {
      const top = l.querySelector('.nvs-top'); if (!top) return;
      if (!top.querySelector('[data-newmsg]')) {
        top.insertAdjacentHTML('beforeend', `<button type="button" class="nvs-ib" data-newmsg aria-label="New message">${PLUS}</button>`);
        top.querySelector('[data-newmsg]').addEventListener('click', () => find({ forMessage: true }));
      }
      const empty = l.querySelector('.nvs-empty');
      if (empty && /LETSNAVI app/.test(empty.textContent)) empty.innerHTML = NAVI_FOLK.html('messages') + '<b>No messages yet</b>Tap the plus to message a friend.';
    });
  };
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decorate(); }); })
    .observe(document.body, { childList: true, subtree: true });
  decorate();

  window.NAVI_PEOPLE = { open, find, follow: toggleFollow, message, connections, attachMentions };
})();
