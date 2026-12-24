/* Profile is a profile (Ammar, 27 Nov 2026: "Profile needs to be a profile, and the current profile turns into Settings like
   before"). The Profile page opens on your social page: your photo, name, @username and bio, your posts, followers and
   following, and your Posts and Tagged moments, from the same backend the app's own profile reads (/api/people). The gear
   opens Settings: everything the Profile page held before, unchanged, with a way back.
   Since build 38 the iPhone app shows this same page (Ammar, 27 Nov 2026: "I want the site version on build 38"). */
(function () {
  'use strict';
  const pg = document.getElementById('pgProfile'); if (!pg) return;
  const pgin = pg.querySelector('.pgin'); if (!pgin) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => { n = +n || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); };
  const GEAR = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  const TAG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const ORBIT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="10.2" ry="4.2" transform="rotate(-32 12 12)"/></svg>';
  const HEART = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3.1 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.9 0 6.1 3.9 4.6 7.3C19.5 16.4 12 21 12 21Z"/></svg>';
  const css = `
  .pfsocial{padding-bottom:24px}
  .pfstop{display:flex;align-items:center;justify-content:space-between;margin:0 0 18px;padding:0 0 0 4px;min-height:44px;position:sticky;top:0;z-index:15;background:var(--ink,#050506)}
  html[data-theme=light] .pfstop{background:#fff}
  /* Ammar, 28 Nov 2026: "The edit profile button should be small and next to the settings button." */
  /* Ammar, 28 Nov 2026: "Put messages, edit profile button and settings button next to each other. Push messages to the right". */
  .pfstl{display:flex;align-items:center;gap:12px;min-width:0} .pfnew{padding:0}
  @media (max-width:340px){.pfstl .cmeye{display:none}}
  .pfstr{display:flex;align-items:center;gap:8px} .pfmsg{padding:0} .pfedit{font:600 13px/1 Inter,system-ui,sans-serif;padding:0 14px} .pfedit[hidden]{display:none}
  .pfsact:empty{display:none}
  .pfstop .pfsttl{font:600 12px/1 var(--mono,"Roboto Mono",monospace);letter-spacing:.16em;color:var(--muted,#9b9ba1)}
  .pfgear,.pfback{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;min-width:40px;padding:0 10px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--text,#fff);cursor:pointer;font:600 14px Inter,system-ui,sans-serif}
  .pfsme{display:flex;align-items:center;gap:18px}
  .pfsav{flex:none;width:64px;height:64px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;font:700 24px/1 var(--mono,"Roboto Mono",monospace);overflow:hidden}
  .pfsav[data-has="1"]{background:transparent}
  .pfsav img{width:100%;height:100%;object-fit:cover}
  .pfsnums{flex:1;display:grid;grid-template-columns:repeat(3,1fr);text-align:center;min-width:0}
  .pfsnums b{display:block;color:var(--text,#fff);font:700 16px/1.15 Inter,system-ui,sans-serif}
  .pfsnums span{color:var(--muted,#9b9ba1);font-size:12px}
  .pfsname{margin:16px 0 0;min-width:0}
  .pfsname h1{margin:0;font-size:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pfsname .u{display:block;color:var(--muted,#9b9ba1);font-size:14px;margin-top:2px;overflow-wrap:anywhere}
  .pfsxp[hidden],.pfsname p[hidden]{display:none}
  .pfsname p{margin:10px 0 0;color:var(--text-body,#e8e8e8);font-size:15px;line-height:1.45;overflow-wrap:anywhere}
  .pfsxp{display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:6px 12px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);font:600 13px/1 var(--mono,"Roboto Mono",monospace);color:var(--text,#fff)}
  .pfsxp i{color:var(--red,#ff1238);font-style:normal}
  .pfsact{display:flex;gap:10px;margin:18px 0 0}
  .pfsact .plgo{flex:1;display:flex;align-items:center;justify-content:center;min-height:44px;text-decoration:none;border-radius:999px}
  .pfstabs{display:grid;grid-template-columns:repeat(3,1fr);margin:22px 0 2px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .pfstabs button{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:46px;border:0;background:transparent;color:var(--muted,#9b9ba1);font:600 14px Inter,system-ui,sans-serif;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
  .pfstabs button[aria-selected=true]{color:var(--text,#fff);border-bottom-color:var(--red,#ff1238)}
  .pfsgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin-top:3px;align-items:start}
  .pfsgrid button{position:relative;display:block;width:100%;aspect-ratio:3/4!important;min-height:0;padding:0;border:0;background:var(--fill-2,#15161b);overflow:hidden;cursor:pointer}
  .pfsgrid button img{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:cover!important;display:block;transition:transform .35s ease}
  .pfsgrid button:hover img{transform:scale(1.04)}
  .pfs-vbadge{position:absolute;top:7px;right:7px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.62);color:#fff;display:grid;place-items:center;pointer-events:none;z-index:2}
  .pfs-vbadge svg{width:11px;height:11px;fill:currentColor;margin-left:1px}
  .pfs-tagpend{display:flex;flex-direction:column;gap:8px;padding:10px 14px 4px}
  .pfs-tagpend[hidden]{display:none}
  .pfs-tagcard{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:16px;border:1px solid var(--line-2,#22242b);background:var(--fill-2,#0d0d10)}
  html[data-theme=light] .pfs-tagcard{background:#f7f7fa;border-color:#e4e5ea}
  .pfs-tagcard-txt{flex:1;min-width:0;font:14px/1.35 Inter,system-ui,sans-serif;cursor:pointer}
  .pfs-tagcard-txt b{font-weight:700}
  .pfs-tagcard-acts{display:flex;gap:6px;flex:none}
  .pfs-tagcard-acts button{height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}
  .pfs-tagcard-acts button.go{border-color:var(--red,#ff1238);background:var(--red,#ff1238);color:#fff}
  .pfs-tagcard-acts button:disabled{opacity:.5;cursor:default}
  .pfs-vtile{position:absolute;inset:0;display:grid;place-items:center;background:#111216;color:rgba(255,255,255,.85)}
  .pfs-vtile video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
  .pfsempty{grid-column:1/-1;padding:44px 16px;text-align:center;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5}
  .pfsempty b{display:block;color:var(--text,#fff);font-size:16px;margin-bottom:6px}
  .pfsview{position:fixed;inset:0;z-index:80;background:rgba(5,5,6,.92);display:flex;align-items:center;justify-content:center;padding:20px}
  .pfsview figure{margin:0;max-width:min(520px,100%);width:100%;background:#0d0d10;border:1px solid #2a2a2a;border-radius:22px;overflow:hidden}
  .pfsview img{width:100%;max-height:70vh;object-fit:cover;display:block}
  .pfsview figcaption{padding:14px 16px;color:#fff;font-size:15px;line-height:1.45}
  .pfsview figcaption .m{display:flex;gap:14px;margin-top:8px;color:#9b9ba1;font-size:13px;align-items:center}
  .pfsview figcaption .m span{display:inline-flex;align-items:center;gap:5px}
  .pfsview .x{position:absolute;top:16px;right:16px}
  .pfsethead{display:flex;align-items:center;gap:12px;margin:0 0 16px}
  .pfsethead h1{margin:0;font-size:24px}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  // Settings: everything the page held, moved as it is into its own box.
  const settings = document.createElement('div'); settings.id = 'pfSettings'; settings.hidden = true;
  settings.innerHTML = '<div class="pfsethead"><button type="button" class="pfback" aria-label="Back to your profile"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><h1>Settings</h1></div>';
  while (pgin.firstChild) settings.appendChild(pgin.firstChild);
  const social = document.createElement('div'); social.id = 'pfSocial'; social.className = 'pfsocial';
  social.innerHTML = `<div class="pfstop"><span class="pfstl"><button type="button" class="pfgear pfnew" data-topnew aria-label="Create">${PLUS}</button><span class="cmeye">PROFILE</span></span><span class="pfstr"><button type="button" class="pfgear pfmsg" data-topmsg aria-label="Messages">${(window.NAVI_SOCIAL && NAVI_SOCIAL.icons && NAVI_SOCIAL.icons.send) || "Messages"}</button><button type="button" class="pfgear pfedit" data-topedit hidden>Edit profile</button><button type="button" class="pfgear" data-topset aria-label="Settings">${GEAR}</button></span></div>
    <div class="pfsme"><div class="pfsav" id="pfsAv">N</div>
      <div class="pfsnums"><div><b id="pfsPosts">0</b><span>Posts</span></div><div role="button" tabindex="0" data-conn="followers" style="cursor:pointer"><b id="pfsFollowers">0</b><span>Followers</span></div><div role="button" tabindex="0" data-conn="following" style="cursor:pointer"><b id="pfsFollowing">0</b><span>Following</span></div></div></div>
    <div class="pfsname"><h1 id="pfsName">Your profile</h1><span class="u" id="pfsUser"></span><p id="pfsBio" hidden></p><span class="pfsxp" id="pfsXp" hidden><i>✦</i><b></b> XP</span></div>
    <div class="pfsact" id="pfsAct"></div>
    <div class="pfstabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-t="moments">${GRID}Posts</button><button type="button" role="tab" aria-selected="false" data-t="orbits">${ORBIT}Orbits</button><button type="button" role="tab" aria-selected="false" data-t="tagged">${TAG}Tagged</button></div>
    <div class="pfsgrid" id="pfsGrid"></div>`;
  pgin.appendChild(social); pgin.appendChild(settings);
  const $ = id => document.getElementById(id);
  const show = which => { const s = which === 'settings'; social.hidden = s; settings.hidden = !s; pg.scrollTop = 0; };
  social.querySelector('[data-topnew]').addEventListener('click', () => window.NAVI_SHARE && NAVI_SHARE.create());
  social.querySelector('[data-topset]').addEventListener('click', () => show('settings'));
  social.querySelector('[data-topedit]').addEventListener('click', () => window.NAVI_SETTINGS && NAVI_SETTINGS.profile());
  social.querySelector('[data-topmsg]').addEventListener('click', () => window.NAVI_SOCIAL && NAVI_SOCIAL.messages());
  social.querySelectorAll('[data-conn]').forEach(el => {
    const go = () => { if (me && window.NAVI_PEOPLE && NAVI_PEOPLE.connections) NAVI_PEOPLE.connections(me, el.dataset.conn); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  settings.querySelector('.pfback').addEventListener('click', () => show('profile'));
  let me = null, tab = 'moments', items = [], pendingTags = [];
  const pfsPending = document.createElement('div');
  pfsPending.id = 'pfsPendingTags';
  pfsPending.className = 'pfs-tagpend';
  pfsPending.hidden = true;
  $('pfsGrid').before(pfsPending);
  async function get(url) {
    try { const r = await fetch(url, { credentials: 'same-origin', cache: 'no-store' }); if (!r.ok) return { status: r.status }; return { status: 200, j: await r.json() }; }
    catch (e) { return { status: 0 }; }
  }
  const PROF_CACHE = 'atlas.profCache.v1';
  const readProfCache = () => {
    try {
      if (localStorage.getItem('atlas.signedin') !== '1') return null;
      return JSON.parse(localStorage.getItem(PROF_CACHE) || 'null');
    } catch (e) { return null; }
  };
  const writeProfCache = patch => {
    try {
      if (!patch) { localStorage.removeItem(PROF_CACHE); return; }
      const cur = readProfCache() || {};
      localStorage.setItem(PROF_CACHE, JSON.stringify({ ...cur, ...patch, ts: Date.now() }));
    } catch (e) {}
  };
  function paintMe(m) {
    me = m;
    const name = me.display_name || me.username || 'You';
    const av = $('pfsAv');
    if (me.avatar_url) av.innerHTML = `<img src="${esc(me.avatar_url)}" alt="" data-fb="${esc(name.charAt(0).toUpperCase())}" onerror="this.parentNode.textContent=this.dataset.fb||'N'">`; else av.textContent = name.charAt(0).toUpperCase();
    $('pfsName').textContent = name;
    $('pfsUser').textContent = me.username ? '@' + me.username : '';
    if (!me.username) { const u = document.createElement('button'); u.type = 'button'; u.className = 'pfsetu'; u.textContent = 'Choose your username'; u.style.cssText = 'margin-top:6px;padding:0;border:0;background:none;color:var(--red,#ff1238);font:600 14px Inter,system-ui,sans-serif;cursor:pointer'; u.addEventListener('click', () => window.NAVI_SETTINGS && NAVI_SETTINGS.username()); $('pfsUser').appendChild(u); }
    $('pfsBio').hidden = !me.bio; $('pfsBio').textContent = me.bio || '';
    $('pfsAct').innerHTML = '';
    social.querySelector('[data-topedit]').hidden = false;
    av.classList.add('mine'); av.setAttribute('role', 'button'); av.setAttribute('tabindex', '0'); av.setAttribute('aria-label', 'Share a story or an experience');
    av.dataset.has = me.avatar_url ? '1' : '';
  }
  function paintPage(p) {
    $('pfsPosts').textContent = num(p.moment_count); $('pfsFollowers').textContent = num(p.follower_count); $('pfsFollowing').textContent = num(p.following_count);
    if (p.show_xp && p.xp != null) { $('pfsXp').hidden = false; $('pfsXp').querySelector('b').textContent = num(p.xp); }
    else { $('pfsXp').hidden = true; }
  }
  function signedOut() {
    me = null; lastLoadAt = 0; writeProfCache(null);
    $('pfsAv').classList.remove('mine'); $('pfsAv').removeAttribute('role'); $('pfsAv').removeAttribute('tabindex'); $('pfsAv').textContent = 'N'; $('pfsAv').dataset.has = ''; $('pfsName').textContent = 'Your profile';
    $('pfsUser').textContent = 'Sign in to post moments, follow people and earn XP.';
    $('pfsBio').hidden = true; $('pfsXp').hidden = true;
    ['pfsPosts', 'pfsFollowers', 'pfsFollowing'].forEach(id => { $(id).textContent = '0'; });
    social.querySelector('[data-topedit]').hidden = true;
    $('pfsAct').innerHTML = '<button type="button" class="plgo" data-signin>Sign in</button>';
    $('pfsGrid').innerHTML = '<div class="pfsempty">' + NAVI_FOLK.html('photos') + '<b>Your moments live here</b>Share what you find around the city: a photo, a place, a line. Your friends see it on their map.</div>';
  }
  const isVidUrl = u => !!(u && /\.(mp4|mov|m4v|webm)(\?|$)/i.test(u));
  const PLAY_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  function renderPendingTags() {
    if (tab !== 'tagged' || !pendingTags.length) {
      pfsPending.hidden = true;
      pfsPending.innerHTML = '';
      return;
    }
    pfsPending.hidden = false;
    pfsPending.innerHTML = pendingTags.map(n => {
      const who = n.actor && n.actor.username ? `@${esc(n.actor.username)}` : 'Someone';
      return `<div class="pfs-tagcard" data-tag-mid="${esc(n.moment_id)}">
        <div class="pfs-tagcard-txt" data-tag-open><b>${who}</b> tagged you in a post</div>
        <div class="pfs-tagcard-acts">
          <button type="button" class="go" data-tag-accept>Accept</button>
          <button type="button" data-tag-remove>Remove</button>
        </div>
      </div>`;
    }).join('');
  }
  pfsPending.addEventListener('click', async e => {
    const card = e.target.closest('[data-tag-mid]'); if (!card) return;
    const mid = card.dataset.tagMid;
    if (e.target.closest('[data-tag-open]')) {
      const r = await get(`/api/moments/${encodeURIComponent(mid)}`);
      if (r.status === 200 && r.j && window.NAVI_SOCIAL && NAVI_SOCIAL.openFeed) NAVI_SOCIAL.openFeed([r.j], 0, 'Tagged post');
      return;
    }
    const acc = e.target.closest('[data-tag-accept]'), rem = e.target.closest('[data-tag-remove]');
    if (!acc && !rem) return;
    card.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const res = acc
      ? await fetch(`/api/moments/${encodeURIComponent(mid)}/tags/me/accept`, { method: 'POST', credentials: 'same-origin' })
      : await fetch(`/api/moments/${encodeURIComponent(mid)}/tags/me`, { method: 'DELETE', credentials: 'same-origin' });
    if (res.ok || res.status === 404) {
      pendingTags = pendingTags.filter(n => String(n.moment_id) !== String(mid));
      if (acc) await loadGrid();
      else grid();
    } else {
      card.querySelectorAll('button').forEach(b => { b.disabled = false; });
    }
  });
  function grid() {
    renderPendingTags();
    const g = $('pfsGrid');
    if (!items.length) {
      if (tab === 'tagged' && pendingTags.length) { g.innerHTML = ''; return; }
      g.innerHTML = tab === 'moments'
        ? '<div class="pfsempty">' + NAVI_FOLK.html('photos') + '<b>No experiences yet</b>Tap the plus at the top to share one.</div>'
        : tab === 'orbits' ? '<div class="pfsempty">' + NAVI_FOLK.html('photos') + '<b>No Orbits yet</b>An Orbit is a short video, up to 60 seconds. Tap the plus at the top to make one.</div>'
        : '<div class="pfsempty">' + NAVI_FOLK.html('friends') + '<b>Nothing tagged yet</b>When friends tag you in a moment, it shows here.</div>';
      return;
    }
    g.innerHTML = items.map((m, i) => {
      const vid = isVidUrl(m.photo_url);
      const media = vid
        ? (m.poster_url || m.thumbnail_url
            ? `<img src="${esc(m.poster_url || m.thumbnail_url)}" alt="" loading="lazy" decoding="async"><span class="pfs-vbadge" aria-hidden="true">${PLAY_IC}</span>`
            : `<span class="pfs-vtile" data-cover="${esc(m.photo_url)}" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span><span class="pfs-vbadge" aria-hidden="true">${PLAY_IC}</span>`)
        : `<img src="${esc(m.photo_url)}" alt="" loading="lazy" decoding="async">`;
      return `<button type="button" data-i="${i}" aria-label="${esc(m.caption || (vid ? 'Orbit' : 'Moment'))}">${media}</button>`;
    }).join('');
    if (window.NAVI_SOCIAL && NAVI_SOCIAL.covers) NAVI_SOCIAL.covers(g);
  }
  let gridSeq = 0;
  async function loadGrid() {
    if (!me) return;
    const seq = ++gridSeq;
    const [r, nr] = await Promise.all([
      get(`/api/people/${encodeURIComponent(me.id)}/${tab === 'orbits' ? 'moments' : tab}?limit=30`),
      tab === 'tagged' ? get('/api/notifications?limit=50') : Promise.resolve(null),
    ]);
    if (seq !== gridSeq) return;
    if (r.status !== 200) { // keep the posts on screen and the saved copy; try again the next time Profile opens
      lastLoadAt = 0; renderPendingTags();
      if (!$('pfsGrid').querySelector('[data-i]')) $('pfsGrid').innerHTML = '<div class="pfsempty"><b>Posts did not load</b>Check your connection and try again.</div>';
      return;
    }
    items = r.j && Array.isArray(r.j.moments) ? r.j.moments : [];
    if (tab === 'orbits') items = items.filter(m => isVidUrl(m.photo_url));
    if (tab === 'tagged') {
      const seen = new Set(items.map(m => String(m.id)));
      const notifs = (nr && nr.status === 200 && nr.j && Array.isArray(nr.j.notifications)) ? nr.j.notifications : [];
      const uniq = new Map();
      for (const n of notifs) {
        if (n && n.kind === 'tag' && n.moment_id && !seen.has(String(n.moment_id)) && !uniq.has(String(n.moment_id))) {
          uniq.set(String(n.moment_id), n);
        }
      }
      pendingTags = Array.from(uniq.values());
    } else {
      pendingTags = [];
    }
    if (tab === 'moments') writeProfCache({ moments: items });
    grid();
  }
  let lastLoadAt = 0, loadInFlight = null;
  async function load(force) {
    if (!force && loadInFlight) return loadInFlight;
    if (!force && me && lastLoadAt && Date.now() - lastLoadAt < 30000) return;
    loadInFlight = (async () => {
      try {
        if (window.NAVI_AUTH && !NAVI_AUTH.signedIn() && !(await NAVI_AUTH.check())) { signedOut(); return; } // AT-18
        const r = await get('/api/people/me');
        if (r.status === 401) { signedOut(); return; }
        if (r.status !== 200 || !r.j || !r.j.id) return;
        paintMe(r.j);
        writeProfCache({ me: r.j });
        const page = await get(`/api/people/${encodeURIComponent(r.j.id)}`);
        if (page.status === 200 && page.j) { paintPage(page.j); writeProfCache({ page: page.j }); }
        lastLoadAt = Date.now();
        await loadGrid();
      } finally { loadInFlight = null; }
    })();
    return loadInFlight;
  }
  social.querySelector('.pfstabs').addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b || b.dataset.t === tab) return;
    tab = b.dataset.t; social.querySelectorAll('.pfstabs button').forEach(x => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
    $('pfsGrid').innerHTML = ''; loadGrid();
  });
  $('pfsGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return; const m = items[+b.dataset.i]; if (!m) return;
    // Like Instagram: the posts as one feed, opened at the one tapped, each with its like and comments (social.js).
    if (window.NAVI_SOCIAL) { NAVI_SOCIAL.openFeed(items, +b.dataset.i, tab === 'tagged' ? 'Tagged' : tab === 'orbits' ? 'Orbits' : 'Posts'); return; }
    const v = document.createElement('div'); v.className = 'pfsview'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Moment');
    v.innerHTML = `<button type="button" class="pfback x" aria-label="Close">✕</button><figure><img src="${esc(m.photo_url)}" alt=""><figcaption>${esc(m.caption)}<div class="m"><span>${HEART}${num(m.like_count)}</span><span>${num(m.comment_count)} comments</span>${m.place && m.place.name ? `<span>${esc(m.place.name)}</span>` : ''}</div></figcaption></figure>`;
    const close = () => { v.remove(); document.removeEventListener('keydown', key); };
    const key = ev => { if (ev.key === 'Escape') close(); };
    v.addEventListener('click', ev => { if (ev.target === v || ev.target.closest('.x')) close(); });
    document.addEventListener('keydown', key); document.body.appendChild(v);
  });
  // Refresh silently when Profile opens if stale; never wipe already-loaded profile on tab close.
  new MutationObserver(() => {
    if (!pg.hidden) load(false);
    else show('profile');
  }).observe(pg, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('storage', ev => { if (ev.key === 'atlas.signedin') { lastLoadAt = 0; load(true); } });
  // AT-01: signing in from Profile (the NAVI page opens over it) shows the account at once, not the guest view
  window.addEventListener('navi:auth', () => { lastLoadAt = 0; load(true); });
  window.NAVI_PROFILE = { reload: () => load(true), preload: () => load(false), settings: () => show('settings') };
  // Never flash the signed-out view for a signed-in user: hydrate cached profile immediately and preload in background.
  const isSignedIn = (() => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } })();
  if (isSignedIn) {
    const cached = readProfCache();
    if (cached && cached.me) {
      paintMe(cached.me);
      if (cached.page) paintPage(cached.page);
      if (Array.isArray(cached.moments)) { items = cached.moments; grid(); }
    } else {
      $('pfsAct').innerHTML = '';
      $('pfsUser').textContent = '';
      $('pfsName').textContent = '';
    }
    setTimeout(() => load(true), 0);
  } else {
    signedOut();
  }
})();
