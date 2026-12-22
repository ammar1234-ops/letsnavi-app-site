/* Stories and the profile photo (Ammar, 27 Nov 2026: "Where is profile picture and profile edit? Story post?").
   Community: a row of stories under its header. "Your story" adds one (POST /api/stories, a photo, gone after a day); each person
   with stories opens them full screen, one after another, red ring until seen (PUT /api/stories/{id}/seen). Someone else's story
   can be reported. Profile: tapping the photo adds, changes or removes it (PUT and DELETE /api/people/me/avatar). */
(() => {
  const S = () => window.NAVI_SOCIAL;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const signin = () => { try { window.NAVI_API && NAVI_API.signin && NAVI_API.signin(); } catch (e) {} };
  const said = t => { if (S() && S().said) S().said(t); };
  async function req(path, opts = {}) {
    try { const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  }
  // a photo from LETSNAVI's own camera or the library (camera.js); the library alone if the camera script isn't there
  function pick(then, title) {
    if (window.NAVI_CAMERA) { NAVI_CAMERA.choose(title).then(b => { if (b) then(b); }); return; }
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none';
    i.addEventListener('change', async () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; then(S() && S().shrink ? await S().shrink(f) : f); });
    document.body.appendChild(i); i.click();
  }
  const initial = p => esc(((p && (p.display_name || p.username)) || '?').charAt(0).toUpperCase());
  const face = p => p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : initial(p);

  const css = document.createElement('style');
  css.textContent = `
  .nst-row{display:flex;gap:14px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:14px 2px 4px;margin:0 -2px;overscroll-behavior-x:contain;touch-action:pan-x}
  .nst-row::-webkit-scrollbar{display:none}
  .nst-b{flex:none;width:60px;display:flex;flex-direction:column;align-items:center;gap:6px;border:0;background:none;color:inherit;padding:0;cursor:pointer;font:500 11.5px/1.2 Inter,system-ui,sans-serif}
  .nst-b>span:last-child{max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted,#9b9ba1)}
  .nst-ring{position:relative;width:54px;height:54px;border-radius:50%;padding:3px;background:var(--line-2,#2a2c33);box-sizing:border-box}
  .nst-ring.new{background:var(--red,#ff1238)}
  .nst-av{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1a1b20;color:#fff;font:700 19px/1 Inter,sans-serif;box-shadow:0 0 0 2px var(--ink,#050506)}
  .nst-av img{width:100%;height:100%;object-fit:cover}
  .nst-plus{position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 2px var(--ink,#050506)}
  html[data-theme=light] .nst-av{background:#e4e5ea;color:#111216;box-shadow:0 0 0 2px #f6f6f8}
  html[data-theme=light] .nst-plus{box-shadow:0 0 0 2px #f6f6f8}
  .nst-view{position:fixed;inset:0;z-index:80;background:#000;color:#fff;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none}
  .nst-bars{display:flex;gap:4px;padding:calc(8px + var(--ln-top,env(safe-area-inset-top,0px))) 10px 0}
  .nst-bars i{flex:1;height:2.5px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}
  .nst-bars i b{display:block;height:100%;width:0;background:#fff}
  .nst-hd{display:flex;align-items:center;gap:10px;padding:10px 10px 8px 14px}
  .nst-hd .nst-av{width:34px;height:34px;font-size:14px;box-shadow:none}
  .nst-hd div{flex:1;min-width:0;font:600 14px/1.2 Inter,sans-serif}.nst-hd small{display:block;color:rgba(255,255,255,.65);font-weight:500;font-size:12px;margin-top:2px}
  .nst-hd button{width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer}
  .nst-ph{flex:1;position:relative;min-height:0;display:grid;place-items:center}
  .nst-ph img{max-width:100%;max-height:100%;object-fit:contain;display:block}
  .nst-ph .l,.nst-ph .r{position:absolute;top:0;bottom:0;width:35%;left:0;border:0;background:transparent;cursor:pointer}.nst-ph .r{left:auto;right:0;width:65%}
  .nst-place{margin-top:12px}.nst-tag{width:100%;height:44px;border-radius:12px;border:1px dashed var(--line-3,#3a3d47);background:transparent;color:var(--text,#fff);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}.nst-tag[hidden]{display:none}.nst-place label{display:flex;flex-direction:column;gap:6px;font:600 13px Inter,system-ui,sans-serif;color:var(--muted,#9b9ba1)}.nst-place label[hidden]{display:none}
  .nst-place input{width:100%;box-sizing:border-box;height:44px;border-radius:12px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--text,#fff);padding:0 14px;font:16px Inter,system-ui,sans-serif;outline:none}
  .nst-place input:focus{border-color:var(--red,#ff1238)}
  .nst-hits{display:flex;flex-direction:column;margin-top:6px}
  .nst-hits button,.nst-chosen{display:flex;align-items:center;gap:10px;width:100%;padding:8px 4px;border:0;border-bottom:1px solid var(--line-2,#2a2c33);background:none;color:inherit;text-align:left;cursor:pointer;font:14px Inter,system-ui,sans-serif;box-sizing:border-box}
  .nst-hits img{width:40px;height:40px;border-radius:10px;object-fit:cover;flex:none}
  .nst-hits span,.nst-chosen span{flex:1;min-width:0}.nst-hits b,.nst-chosen b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nst-hits small,.nst-chosen small{display:block;color:var(--muted,#9b9ba1);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nst-chosen{border:1px solid var(--red,#ff1238);border-radius:12px;padding:10px 12px;cursor:default}.nst-chosen[hidden]{display:none}
  .nst-chosen button{width:32px;height:32px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;flex:none}.nst-chosen svg{width:18px;height:18px}
  .nst-none{color:var(--muted,#9b9ba1);font-size:13px;margin:8px 4px}
  .pfsav.mine{position:relative;cursor:pointer;overflow:visible}
  .pfsav.mine img{border-radius:50%}
  .pfsav .pfscam{position:absolute;right:-3px;bottom:-3px;width:24px;height:24px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 3px var(--ink,#050506)}
  html[data-theme=light] .pfsav .pfscam{box-shadow:0 0 0 3px #f6f6f8}`;
  document.head.appendChild(css);
  const PLUS = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  const CAM = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const X = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const DOTS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

  /* ---- Community's stories row */
  let me = null, people = [];
  async function whoAmI() { if (!signedIn()) return null; const r = await req('/api/people/me'); return r.status === 200 && r.j && r.j.id ? r.j : null; }
  function row() {
    const pg = document.getElementById('pgCommunity'); if (!pg) return null;
    let el = pg.querySelector('.nst-row');
    if (!el) { const bar = pg.querySelector('.cmbar'); if (!bar) return null; el = document.createElement('div'); el.className = 'nst-row'; el.setAttribute('aria-label', 'Stories'); bar.after(el); el.addEventListener('click', tap); }
    return el;
  }
  function draw() {
    const el = row(); if (!el) return;
    const mine = me && people.find(g => String(g.author.id) === String(me.id));
    const others = people.filter(g => !me || String(g.author.id) !== String(me.id));
    const unseen = g => g.stories.some(s => !s.seen_by_me);
    el.innerHTML = `<button type="button" class="nst-b" data-mine><span class="nst-ring${mine && unseen(mine) ? ' new' : ''}"><span class="nst-av">${me ? face(me) : initial({ username: 'You' })}</span><span class="nst-plus">${PLUS}</span></span><span>Your story</span></button>`
      + others.map((g, i) => `<button type="button" class="nst-b" data-p="${i}" aria-label="${esc(g.author.username || '')}'s story"><span class="nst-ring${unseen(g) ? ' new' : ''}"><span class="nst-av">${face(g.author)}</span></span><span>${esc(g.author.username || g.author.display_name || '')}</span></button>`).join('');
    el._others = others; el._mine = mine;
  }
  let revision = 0;
  async function load() {
    const request = ++revision;
    if (!signedIn() || !pg || pg.hidden || !pg.querySelector('.cmin:not([hidden])')) { me = null; people = []; draw(); return; }
    const [m, f] = await Promise.all([whoAmI(), req('/api/stories/feed')]);
    if (revision !== request) return;
    me = m; people = f.status === 200 && f.j && Array.isArray(f.j.people) ? f.j.people.filter(g => g && g.author && Array.isArray(g.stories) && g.stories.length) : [];
    draw();
  }
  function tap(e) {
    const el = e.currentTarget, b = e.target.closest('.nst-b'); if (!b) return;
    if (b.hasAttribute('data-mine')) {
      if (!signedIn()) { signin(); return; }
      shareMenu(el._mine ? [{ label: 'See your story', run: () => view([el._mine], 0, true) }] : []); return;
    }
    view(el._others, +b.dataset.p, false);
  }
  function add() { share('story'); }

  /* ---- Posting (Ammar, 28 Nov 2026): "There is only one kind of profile post: experience. Users can go back any time and edit the
     post to add a location." The plus on your photo, in Community and on Profile, is the only way to post: a story (gone after a day,
     POST /api/stories) or an experience (a public moment on your profile, POST /api/moments, experience=true). Either can be tagged
     with a place from LETSNAVI's own places, found by typing its name (GET /api/places/search in the map's city); an experience's
     place can be added or changed later from its menu (PATCH /api/moments/{id}). */
  function shareMenu(extra = []) {
    if (!signedIn()) { signin(); return; }
    S().menu('Share', [{ label: 'Share a story', run: () => share('story') }, { label: 'Share an experience', run: () => share('experience') }, ...extra]);
  }
  function cityNow() {
    try { if (typeof current !== 'undefined' && current && (typeof mode === 'undefined' || mode === 'city')) return current; } catch (e) {}
    try { const h = localStorage.getItem('atlas.home'); if (h) return h; } catch (e) {}
    try { const c = window.map && map.getCenter(), M = typeof MARKETS !== 'undefined' ? MARKETS : null;
      if (c && M) return M.slice().sort((a, b) => Math.hypot(a[2] - c.lat, a[3] - c.lng) - Math.hypot(b[2] - c.lat, b[3] - c.lng))[0][0]; } catch (e) {}
    return 'houston-tx';
  }
  const placeLine = x => esc([x.primary_navi_category, x.neighborhood || x.address].filter(Boolean).join(' · '));
  /* A sheet to find a place by name; onPick gets the chosen place (id, name, ...). */
  function pickPlace(onPick) {
    const sh = S().sheet('Tag a place');
    sh.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px"><div class="nst-place"><input type="search" placeholder="Type a business name" autocomplete="off" aria-label="Place name"></div>
      <div class="nst-hits" role="listbox" aria-label="Places"><p class="nst-none">Type at least two letters.</p></div></div>`);
    const q = sh.el.querySelector('input'), hits = sh.el.querySelector('.nst-hits');
    let timer = 0, ask = 0;
    q.addEventListener('input', () => {
      clearTimeout(timer); const text = q.value.trim();
      if (text.length < 2) { hits.innerHTML = '<p class="nst-none">Type at least two letters.</p>'; return; }
      timer = setTimeout(async () => {
        const n = ++ask;
        let items = [];
        if (typeof window.NAVI_PLACE_SEARCH === 'function') {
          try { items = await window.NAVI_PLACE_SEARCH(text.slice(0, 100)); } catch (e) { items = []; }
        } else {
          const r = await req(`/api/places/search?market_slug=${encodeURIComponent(cityNow())}&query=${encodeURIComponent(text.slice(0, 100))}&limit=12`);
          items = r.status === 200 && r.j && Array.isArray(r.j.items) ? r.j.items : [];
        }
        if (n !== ask) return;
        items = (items || []).filter(x => x && x.id && x.name);
        hits._items = items;
        hits.innerHTML = items.length
          ? items.map((x, i) => `<button type="button" role="option" data-i="${i}">${x.image_url ? `<img src="${esc(x.image_url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span><b>${esc(x.name)}</b><small>${placeLine(x)}</small></span></button>`).join('')
          : '<p class="nst-none">No place by that name here yet.</p>';
      }, 250);
    });
    hits.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const p = hits._items[+b.dataset.i]; sh.close(); onPick(p); });
    setTimeout(() => q.focus(), 50);
  }
  function share(kind) {
    if (!signedIn()) { signin(); return; }
    const story = kind === 'story', sh = S().sheet(story ? 'Share a story' : 'Share an experience');
    sh.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px">
      <label class="nvs-pick"><input type="file" accept="image/*" hidden><span class="nvs-pickin">Choose a photo</span><img alt="" hidden></label>
      ${story ? '' : '<textarea maxlength="280" placeholder="How was it?" aria-label="Caption" class="nvs-cap-in"></textarea>'}
      <div class="nst-place"><button type="button" class="nst-tag">Tag a place</button><div class="nst-chosen" hidden></div></div>
      <div class="nvs-note" hidden></div></div>
      <div class="nvs-write"><button type="button" data-share disabled style="flex:1">${story ? 'Share story' : 'Share experience'}</button></div>`);
    const $q = sel => sh.el.querySelector(sel);
    const input = $q('input[type=file]'), img = $q('.nvs-pick img'), lab = $q('.nvs-pickin'), cap = $q('textarea'), go = $q('[data-share]'), note = $q('.nvs-note'),
      tag = $q('.nst-tag'), chosen = $q('.nst-chosen');
    let file = null, place = null;
    input.addEventListener('change', async () => { const f = input.files && input.files[0]; if (!f) return; file = S().shrink ? await S().shrink(f) : f;
      img.src = URL.createObjectURL(file); img.hidden = false; lab.hidden = true; go.disabled = false; });
    if (window.NAVI_CAMERA) $q('.nvs-pick').addEventListener('click', e => { e.preventDefault();
      NAVI_CAMERA.choose(story ? 'Your story' : 'Your experience').then(b => { if (!b) return; file = b; img.src = URL.createObjectURL(b); img.hidden = false; lab.hidden = true; go.disabled = false; }); });
    const showChosen = () => {
      chosen.hidden = !place; tag.hidden = !!place;
      if (place) {
        chosen.innerHTML = `<span><b>${esc(place.name)}</b><small>${placeLine(place)}</small></span><button type="button" aria-label="Remove the place">${X}</button>`;
        chosen.querySelector('button').onclick = () => { place = null; showChosen(); };
      }
    };
    tag.addEventListener('click', () => pickPlace(p => { place = p; showChosen(); }));
    go.addEventListener('click', async () => {
      if (go.disabled || !file) return; go.disabled = true; const label = go.textContent; go.textContent = 'Sharing…'; note.hidden = true;
      const fd = new FormData(); fd.append('photo', file, story ? 'story.jpg' : 'moment.jpg');
      if (place) fd.append('place_id', place.id);
      if (!story) { fd.append('caption', cap.value.trim()); fd.append('visibility', 'public'); fd.append('experience', 'true'); fd.append('on_profile', 'true'); }
      const r = await req(story ? '/api/stories' : '/api/moments', { method: 'POST', body: fd });
      if (r.status === 201) {
        sh.close(); said(story ? 'Your story is up for 24 hours.' : place ? `Your experience at ${place.name} is up.` : 'Your experience is up. You can add its place any time from its menu.');
        if (story) load();
        try { window.NAVI_PROFILE && NAVI_PROFILE.reload && NAVI_PROFILE.reload(); } catch (e) {}
        try { const t = document.querySelector('#pgCommunity:not([hidden]) .cmtabs [aria-selected="true"]'); if (t && !story) t.click(); } catch (e) {}
        return;
      }
      if (r.status === 409) { sh.close(); said('Choose a username first.'); window.NAVI_SETTINGS && NAVI_SETTINGS.username(); return; }
      go.textContent = label; go.disabled = false; note.hidden = false;
      note.textContent = r.status === 413 ? 'That photo is too big.' : r.status === 415 ? 'Choose a JPEG, PNG, WebP or HEIC photo.' : r.status === 429 ? 'You have shared a lot today. Try again later.'
        : r.status === 422 ? ((r.j && r.j.detail && (r.j.detail.message || r.j.detail)) || 'That place is not on LETSNAVI.') : r.status === 403 ? 'Sharing photos is for accounts 18 and over.' : r.status === 401 ? 'Sign in to share.' : 'It did not go up. Try again.';
    });
  }
  /* An experience's place, added or changed after posting. onDone gets the updated moment. */
  function editPlace(m, onDone) {
    pickPlace(async p => {
      const r = await req(`/api/moments/${encodeURIComponent(m.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ place_id: p.id }) });
      if (r.status === 200) { said(`Tagged at ${p.name}.`); if (onDone) onDone(r.j || { ...m, place: { id: p.id, name: p.name } }); }
      else said(r.status === 422 ? 'That place is not on LETSNAVI.' : r.status === 404 ? 'You can only change your own posts.' : 'The place was not saved. Try again.');
    });
  }
  window.NAVI_SHARE = { menu: shareMenu, share, pickPlace, editPlace };

  const ago = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 60000)); return m < 60 ? m + 'm' : Math.round(m / 60) + 'h'; };

  /* ---- The viewer: one person's stories in order, then the next person's. Tap right for next, left for back; 5 seconds each. */
  function view(groups, gi, mine) {
    if (!groups || !groups[gi]) return;
    const v = document.createElement('div'); v.className = 'nst-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Story');
    document.body.appendChild(v);
    let g = gi, s = 0, timer = 0, start = 0, raf = 0;
    const DUR = 5000;
    const close = () => { clearTimeout(timer); cancelAnimationFrame(raf); v.remove(); document.removeEventListener('keydown', key); draw(); };
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
    document.addEventListener('keydown', key);
    function next() { const st = groups[g].stories; if (s < st.length - 1) { s++; show(); } else if (g < groups.length - 1 && !mine) { g++; s = 0; show(); } else close(); }
    function prev() { if (s > 0) { s--; show(); } else if (g > 0 && !mine) { g--; s = groups[g].stories.length - 1; show(); } else show(); }
    function show() {
      clearTimeout(timer); cancelAnimationFrame(raf);
      const grp = groups[g], st = grp.stories[s], a = grp.author;
      v.innerHTML = `<div class="nst-bars">${grp.stories.map((_, i) => `<i><b style="width:${i < s ? 100 : 0}%"></b></i>`).join('')}</div>
        <div class="nst-hd"><span class="nst-av">${face(a)}</span><div>${esc(a.username || a.display_name || '')}<small>${ago(st.created_at)}${st.place && st.place.name ? ' · ' + esc(st.place.name) : ''}</small></div>
        ${mine ? '' : `<button type="button" data-more aria-label="More options for this story">${DOTS}</button>`}<button type="button" data-x aria-label="Close">${X}</button></div>
        <div class="nst-ph"><img src="${esc(st.photo_url)}" alt=""><button type="button" class="l" aria-label="Previous"></button><button type="button" class="r" aria-label="Next"></button></div>`;
      v.querySelector('[data-x]').onclick = close;
      v.querySelector('.l').onclick = prev; v.querySelector('.r').onclick = next;
      const more = v.querySelector('[data-more]');
      if (more) more.onclick = () => { clearTimeout(timer); cancelAnimationFrame(raf);
        S().menu('Story', [{ label: 'Report this story', danger: true, run: () => S().report(`/api/stories/${encodeURIComponent(st.id)}/reports`, 'this story') },
          { label: `Block @${a.username || ''}`, danger: true, run: () => S().block(a, () => { close(); load(); }) }]); };
      if (!st.seen_by_me) { st.seen_by_me = true; req(`/api/stories/${encodeURIComponent(st.id)}/seen`, { method: 'PUT' }); }
      const bar = v.querySelectorAll('.nst-bars b')[s];
      start = performance.now();
      const tick = t => { bar.style.width = Math.min(100, (t - start) / DUR * 100) + '%'; if (t - start < DUR) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick); timer = setTimeout(next, DUR);
    }
    show();
  }

  const pg = document.getElementById('pgCommunity');
  if (pg) { draw(); pg.addEventListener('membershipchange', load); }


  /* ---- Profile photo: tap the photo on your profile */
  function setFace(av, url, name) {
    const cam = `<span class="pfscam">${PLUS}</span>`;
    av.innerHTML = (url ? `<img src="${esc(url)}" alt="">` : esc((name || 'Y').charAt(0).toUpperCase())) + cam;
    av.dataset.has = url ? '1' : ''; av.setAttribute('aria-label', 'Share a story or an experience');
  }
  function upload() {
    pick(async file => {
      const av = document.getElementById('pfsAv'); said('Saving your photo…');
      const fd = new FormData(); fd.append('photo', file, 'avatar.jpg');
      const r = await req('/api/people/me/avatar', { method: 'PUT', body: fd });
      if (r.status === 200 && r.j) { setFace(av, r.j.avatar_url, r.j.display_name || r.j.username); said('Your profile photo is saved.'); return; }
      said(r.status === 413 ? 'That photo is too big.' : r.status === 415 ? 'That file is not a photo LETSNAVI accepts.' : r.status === 429 ? 'Too many photo tries. Wait an hour and try again.' : r.status === 401 ? 'Sign in to add a photo.' : 'Your photo did not save. Try again.');
    });
  }
  async function removePhoto() {
    const av = document.getElementById('pfsAv');
    const r = await req('/api/people/me/avatar', { method: 'DELETE' });
    if (r.status === 200 && r.j) { setFace(av, null, r.j.display_name || r.j.username); said('Your profile photo is removed.'); } else said('Your photo was not removed. Try again.');
  }
  function avatarTap(e) {
    const av = e.target.closest('#pfsAv'); if (!av || !av.classList.contains('mine')) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const extra = [{ label: av.dataset.has ? 'Change profile photo' : 'Add a profile photo', run: upload }];
    if (av.dataset.has) extra.push({ label: 'Remove profile photo', danger: true, run: removePhoto });
    shareMenu(extra);
  }
  document.addEventListener('click', avatarTap); document.addEventListener('keydown', avatarTap);
  /* The camera badge goes on whenever profile_social.js draws your photo. */
  const watchAv = () => { const av = document.getElementById('pfsAv'); if (!av) return false;
    new MutationObserver(() => { if (av.classList.contains('mine') && !av.querySelector('.pfscam')) av.insertAdjacentHTML('beforeend', `<span class="pfscam">${PLUS}</span>`); })
      .observe(av, { childList: true, attributes: true, attributeFilter: ['class'] }); return true; };
  if (!watchAv()) { const t = setInterval(() => { if (watchAv()) clearInterval(t); }, 500); setTimeout(() => clearInterval(t), 20000); }
})();
