/* moments_more: the missing Moments and Place features (Ammar, 27 Nov 2026: "Build all the missing features now"). Every one is the
   app's own backend; nothing here is invented, and the map's pins and look are not touched.
   - Photo tags: a post shows who is tagged on it (`tagged` on a moment: accepted tags only); someone tagged can take their tag off
     (DELETE /api/moments/{id}/tags/me). A tag notice in Activity gets Accept (POST /api/moments/{id}/tags/me/accept) and Remove,
     and a tap on a notice about a post opens the post (GET /api/moments/{id}).
   - A place's Photos: a Photos button on the place card and its full page opens every photo of the place; a tap opens one full
     screen, swipe between them. Live now and people's posts there (GET /api/places/{id}/gallery), then the place's own photos
     (GET /api/places/{id}/photos). Add a photo posts an Experience at the place (POST /api/moments, experience=true, public).
   - Share a plan: Plan my day and NAVI's plans get Share (navigator.share, or the link copied). The link carries the plan in its
     hash (#plan=), so the page's own address check never sends it to the classic app. Opening it shows the plan with Use this plan:
     a Plan my day plan goes into My plans and opens; a NAVI plan is saved to the account's plans (POST /api/itineraries, from the
     places' own ids). The backend keeps no shared plans of its own, so the link is the plan.
   - Toll roads: GET /api/tollways for the city on screen. A Tolls button shows only where the city's toll roads are stored, and
     draws them under the pins. Until a city is extracted (every city on 28 Nov 2026) nothing on the map changes.
   - Place thumbnails that do not load (a third of cdn.letsnavi.com thumbnails are 404): the broken image goes, and a row's or a
     card's photo box left with nothing in it goes too, so no grey empty boxes show.
   Go Live is not here: POST /api/go-live is only for an approved business with no address (business_access.may_go_live), and
   nothing a regular account can read says whether it may, so an entry in Community would be a button that answers 403.
   Loaded after social.js, follows.js and premium.js; uses NAVI_SOCIAL and NAVI_PEOPLE when they are there. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SITE = 'https://app.letsnavi.com/';
  const S = () => window.NAVI_SOCIAL || null;
  const signedIn = () => { const s = S(); if (s && s.signedIn) return s.signedIn(); try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { const s = S(); if (s && s.needSignIn) s.needSignIn(); else try { window.NAVI_API && NAVI_API.signin && NAVI_API.signin(); } catch (e) {} };
  const said = t => { const s = S(); if (s && s.said) s.said(t); else try { if (typeof toast === 'function') toast(t); } catch (e) {} };
  const detail = (j, fb) => { const d = j && j.detail; return (d && (typeof d === 'string' ? d : d.message)) || fb; };
  const realFetch = window.fetch.bind(window);
  async function api(path, opts = {}) {
    try {
      const json = opts.body && !(opts.body instanceof FormData);
      const r = await realFetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const I = {
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    photo: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>',
    left: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    toll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20 9.5 4M19 20 14.5 4M12 6v2.5M12 11v2.5M12 16v2.5"/></svg>',
  };

  const css = `
  .nvm-tags{padding:6px 14px 0;font-size:14px;line-height:1.5;color:var(--muted,#9b9ba1);overflow-wrap:anywhere}
  .nvm-tags button{border:0;background:transparent;color:var(--text,#fff);font:600 14px Inter,system-ui,sans-serif;padding:0;cursor:pointer}
  .nvm-tags button.nvm-untag{display:block;color:var(--red,#ff1238);margin-top:4px;font-weight:600}
  .nvm-tagacts{display:flex;gap:8px;margin-top:8px}
  .nvm-tagacts button,.nvm-pill{height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}
  .nvm-tagacts button.go,.nvm-pill.go{border-color:var(--red,#ff1238);background:var(--red,#ff1238);color:#fff}
  .nvm-tagacts button:disabled,.nvm-pill:disabled{opacity:.5;cursor:default}
  .nvm-tagdone{display:block;margin-top:6px;color:var(--muted,#9b9ba1);font-size:13px;font-weight:500}
  .nvs-row.nvm-open{cursor:pointer}
  .nvm-sec{padding:16px 14px 8px;font:700 11px/1 var(--mono,"Roboto Mono",monospace);letter-spacing:.12em;color:var(--muted,#9b9ba1);text-transform:uppercase}
  .nvm-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:0 3px}
  .nvm-grid button{position:relative;aspect-ratio:1;border:0;padding:0;margin:0;background:var(--fill-2,#15161b);overflow:hidden;cursor:pointer;display:block;width:100%;border-radius:0}
  .nvm-grid img{width:100%;height:100%;object-fit:cover;display:block}
  .nvm-grid .nvm-live{position:absolute;left:6px;top:6px;padding:2px 6px;border-radius:6px;background:var(--red,#ff1238);color:#fff;font:700 11px/1.4 Inter,sans-serif;letter-spacing:.04em}
  .nvm-credit{margin:0;padding:8px 14px 0;color:var(--muted,#9b9ba1);font-size:12px}
  .nvm-moreb{display:block;margin:14px auto 0}
  .nvm-view{position:fixed;inset:0;z-index:80;background:#000;color:#fff;display:flex;flex-direction:column;animation:nvs-in .18s ease-out}
  .nvm-vtop{flex:none;display:flex;align-items:center;gap:10px;padding:calc(10px + var(--ln-top,0px)) 14px 10px}
  .nvm-vtop b{flex:1;text-align:center;font:600 14px Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}
  .nvm-vb{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(0,0,0,.35);color:#fff;cursor:pointer;padding:0;flex:none}
  .nvm-vb[hidden]{display:none}
  .nvm-stage{position:relative;flex:1;min-height:0;display:flex}
  .nvm-track{flex:1;min-width:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-x;-webkit-overflow-scrolling:touch}
  .nvm-track::-webkit-scrollbar{display:none}
  .nvm-slide{flex:0 0 100%;width:100%;min-width:0;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center}
  .nvm-slide img{display:block;max-width:100%;max-height:100%;object-fit:contain}
  .nvm-slide .nvm-gone{color:#9b9ba1;font-size:14px}
  .nvm-vfoot{flex:none;min-height:64px;padding:10px 16px calc(14px + var(--ln-bottom,0px));font-size:14px;line-height:1.45;overflow-wrap:anywhere}
  .nvm-vfoot small{display:block;color:#9b9ba1;font-size:12px;margin-top:3px}
  .nvm-vfoot button{border:0;background:transparent;color:#fff;font:700 14px Inter,system-ui,sans-serif;padding:0;cursor:pointer}
  .nvm-vfoot .nvm-openpost{display:inline-block;margin-top:8px;color:#ff5a74;font-weight:600}
  .nvm-vnav{position:absolute;top:50%;transform:translateY(-50%);z-index:1}
  .nvm-vnav.l{left:10px}.nvm-vnav.r{right:10px}
  @media (hover:none){.nvm-vnav{display:none !important}}
  .nvm-toggle{display:flex;align-items:center;gap:10px;margin-top:12px;font-size:14px;cursor:pointer}
  .nvm-toggle input{width:20px;height:20px;accent-color:var(--red,#ff1238);margin:0;flex:none}
  .nvm-why{margin:10px 0 0;color:var(--muted,#9b9ba1);font-size:13px;line-height:1.45}
  .nvm-plan{padding:16px 14px}
  .nvm-plan h3{margin:0;font:700 20px/1.25 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
  .nvm-plan .sub{margin:6px 0 0;color:var(--muted,#9b9ba1);font-size:14px}
  .nvm-plan ol{list-style:none;margin:16px 0 0;padding:0}
  .nvm-plan li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line-2,#2a2c33)}
  .nvm-plan li .n{flex:none;width:28px;height:28px;border-radius:50%;border:2px solid var(--red,#ff1238);display:grid;place-items:center;font:700 12px/1 var(--mono,"Roboto Mono",monospace)}
  .nvm-plan li .t{flex:1;min-width:0}.nvm-plan li b{display:block;font-size:15px;overflow-wrap:anywhere}.nvm-plan li small{display:block;margin-top:3px;color:var(--muted,#9b9ba1);font-size:13px}
  .nvm-plan .btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
  .nvm-plan .btns button{flex:1 1 140px;margin:0}
  .nvm-plan .nvs-note{padding:10px 0 0}
  .nvm-share{display:inline-flex;align-items:center;justify-content:center;gap:6px}
  .nvm-share svg{flex:none}
  #plResult .plbtns .nvm-share{margin-top:0}
  .nvm-primary,html body .nvm-primary{background:var(--red,#ff1238) !important;border-color:var(--red,#ff1238) !important;color:#fff !important}
  .nvm-primary:disabled{opacity:.6}
  .nvm-gtitle h2{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #askPanel .cc-plan .hd.nvm-hd{display:flex;align-items:flex-start;gap:10px}
  #askPanel .cc-plan .hd.nvm-hd>div:first-child{flex:1;min-width:0}
  #askPanel .cc-plan .hd .nvm-share{margin-left:auto;flex:none}
  #tollBtn{position:fixed;z-index:6;top:122px;right:12px;height:44px;padding:0 16px}
  #tollBtn[hidden]{display:none}
  body.pageopen #tollBtn,body.askopen #tollBtn{visibility:hidden}
  body.asking #tollBtn,body.touring #tollBtn{opacity:0;pointer-events:none;transition:opacity .4s}
  .nvm-tollkey{position:fixed;z-index:6;top:174px;right:12px;max-width:calc(100vw - 24px);padding:6px 10px;border-radius:12px;background:rgba(5,5,6,.82);color:#ececee;font:500 12px/1.35 Inter,system-ui,sans-serif;display:flex;align-items:center;gap:7px;pointer-events:none}
  .nvm-tollkey i{flex:none;width:18px;height:4px;border-radius:2px;background:#F2A541}
  .nvm-tollkey[hidden]{display:none}
  body.pageopen .nvm-tollkey,body.askopen .nvm-tollkey,body.asking .nvm-tollkey,body.touring .nvm-tollkey{visibility:hidden}
  html[data-theme=light] .nvm-tollkey{background:rgba(255,255,255,.92);color:#2b2d36}
  html[data-theme=light] .nvm-tollkey i{background:#C77700}
  html[data-theme=light] .nvm-tags button{color:#111216}
  html[data-theme=light] .nvm-tags button.nvm-untag{color:var(--red,#ff1238)}
  html[data-theme=light] .nvm-grid button{background:#e6e6ea}
  html[data-theme=light] .nvm-tagacts button,html[data-theme=light] .nvm-pill{border-color:#d4d4da;color:#111216}
  html[data-theme=light] .nvm-tagacts button.go,html[data-theme=light] .nvm-pill.go{border-color:var(--red,#ff1238);color:#fff}
  html[data-theme=light] .nvm-plan li{border-bottom-color:#e2e2e7}
  html body .nvm-noph{display:none !important}
  html body .listsheet li .th.nvm-empty,html body #askPanel .th.nvm-empty{background:transparent !important}
  @media (prefers-reduced-motion:reduce){.nvm-view{animation:none}}`;
  const st = document.createElement('style'); st.id = 'nvm-style'; st.textContent = css; document.head.appendChild(st);

  /* A full-screen page in the social layer's own look (.nvs-layer): Back, or Escape when it is the top one, closes it. */
  function layer(title, onClose) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${I.back}</button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); if (onClose) onClose(); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet,.nvm-view') && [...document.querySelectorAll('.nvs-layer')].pop() === el) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), top: el.querySelector('.nvs-top'), close };
  }
  function sheet(title) { const s = S(); if (s && s.sheet) return s.sheet(title); const l = layer(title); return { el: l.el, close: l.close }; }
  function menu(title, items) { const s = S(); if (s && s.menu) s.menu(title, items); else if (items[0]) items[0].run(); }

  /* ---- what the page has read: moments by id and the last Activity page, from the page's own reads (no second request) */
  const moments = new Map(); let notices = null;
  const isMoment = x => x && typeof x === 'object' && x.id != null && typeof x.photo_url === 'string' && !!x.author && typeof x.author === 'object';
  function remember(j) {
    if (!j || typeof j !== 'object') return;
    if (isMoment(j)) moments.set(String(j.id), j);
    for (const k of Object.keys(j)) { const v = j[k]; if (Array.isArray(v)) for (const x of v) if (isMoment(x)) moments.set(String(x.id), x); }
  }
  const WATCH = /\/api\/(community\/|moments(\/|\?|$)|people\/|notifications(\?|$)|places\/[^/?]+\/gallery)/;
  window.fetch = function (input, init) {
    const p = realFetch(input, init);
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '', method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method === 'GET' && WATCH.test(url)) {
        p.then(r => { if (!r || !r.ok || !r.clone) return; r.clone().json().then(j => {
          remember(j);
          if (/\/api\/notifications(\?|$)/.test(url) && j && Array.isArray(j.notifications)) notices = j.notifications;
          soon();
        }).catch(() => {}); }).catch(() => {});
      }
    } catch (e) {}
    return p;
  };

  let meP = null;
  window.addEventListener('navi:auth', () => { meP = null; }); // AT-17: read again for the account signed in now
  function myId() {
    if (!signedIn()) return Promise.resolve(null);
    if (!meP) meP = api('/api/people/me').then(r => { if (r.status === 200 && r.j && r.j.id != null) return String(r.j.id); meP = null; return null; });
    return meP;
  }

  /* ---- 1. Photo tags */
  const handle = p => p ? '@' + (p.username || p.display_name || 'someone') : '';
  function openPerson(p) { if (p && p.id != null && window.NAVI_PEOPLE && NAVI_PEOPLE.open) NAVI_PEOPLE.open(String(p.id)); }
  async function removeTag(id) {
    const r = await api(`/api/moments/${encodeURIComponent(id)}/tags/me`, { method: 'DELETE' });
    if (r.status === 204 || r.status === 200) return 'ok';
    if (r.status === 404) return 'gone';
    if (r.status === 401) { needSignIn(); return 'signin'; }
    return 'fail';
  }
  async function acceptTag(id) {
    const r = await api(`/api/moments/${encodeURIComponent(id)}/tags/me/accept`, { method: 'POST' });
    if (r.status >= 200 && r.status < 300) return 'ok';
    if (r.status === 404) return 'gone';
    if (r.status === 401) { needSignIn(); return 'signin'; }
    if (r.status === 403) return 'adult';
    return 'fail';
  }
  async function tagLine(post) {
    post.dataset.nvm = '1';
    const m = moments.get(post.dataset.id); if (!m || !Array.isArray(m.tagged) || !m.tagged.length) return;
    const people = m.tagged.filter(p => p && p.id != null); if (!people.length) return;
    const me = await myId();
    if (!post.isConnected || post.querySelector('.nvm-tags')) return;
    const mine = me && people.some(p => String(p.id) === me);
    const el = document.createElement('div'); el.className = 'nvm-tags';
    const names = people.slice(0, 3).map((p, i) => `<button type="button" data-tp="${i}">${esc(handle(p))}</button>`);
    const rest = people.length - 3;
    el.innerHTML = `With ${names.join(', ')}${rest > 0 ? ` and <button type="button" data-tall>${rest} more</button>` : ''}${mine ? '<button type="button" class="nvm-untag" data-untag>Remove my tag</button>' : ''}`;
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      if (b.dataset.tp != null) { openPerson(people[+b.dataset.tp]); return; }
      if (b.hasAttribute('data-tall')) { menu('Tagged', people.map(p => ({ label: handle(p), run: () => openPerson(p) }))); return; }
      if (b.hasAttribute('data-untag')) {
        menu('Remove your tag?', [{ label: 'Remove my tag', danger: true, run: async () => {
          const r = await removeTag(m.id);
          if (r === 'ok' || r === 'gone') {
            m.tagged = m.tagged.filter(p => String(p.id) !== me); el.remove(); delete post.dataset.nvm; soon();
            said(r === 'ok' ? 'Your tag is off this post.' : 'That tag was already off.');
          } else if (r !== 'signin') said('That did not work. Try again.');
        } }, { label: 'Cancel', run: () => {} }]);
      }
    });
    const after = post.querySelector('.nvs-cap') || post.querySelector('[data-count]');
    if (after) after.after(el); else post.appendChild(el);
  }
  async function openMoment(id) {
    let m = moments.get(String(id));
    if (!m) { const r = await api(`/api/moments/${encodeURIComponent(id)}`); if (r.status === 200 && isMoment(r.j)) { m = r.j; moments.set(String(m.id), m); } }
    if (!m) { said('This post is not there any more.'); return; }
    const s = S(); if (s && s.openFeed) s.openFeed([m], 0, 'Post');
  }
  function tagNotices(box) {
    const rows = [...box.children].filter(x => x.classList && x.classList.contains('nvs-row'));
    if (!notices || !rows.length || rows.length !== notices.length || box.dataset.nvm === String(rows.length)) return;
    box.dataset.nvm = String(rows.length);
    rows.forEach((row, i) => {
      const n = notices[i]; if (!n || !n.moment_id) return;
      row.classList.add('nvm-open'); row.dataset.nvmMoment = String(n.moment_id);
      if (n.kind !== 'tag') return;
      const t = row.querySelector('.t'); if (!t || t.querySelector('.nvm-tagacts')) return;
      t.insertAdjacentHTML('beforeend', '<div class="nvm-tagacts"><button type="button" class="go" data-accept>Accept</button><button type="button" data-remove>Remove</button></div>');
    });
    if (box._nvm) return; box._nvm = 1;
    box.addEventListener('click', async e => {
      const row = e.target.closest('.nvm-open'); if (!row) return;
      const id = row.dataset.nvmMoment, acts = row.querySelector('.nvm-tagacts'), b = e.target.closest('[data-accept],[data-remove]');
      if (!b) { openMoment(id); return; }
      e.stopPropagation(); const btns = [...acts.querySelectorAll('button')]; btns.forEach(x => { x.disabled = true; });
      const yes = b.hasAttribute('data-accept'), r = yes ? await acceptTag(id) : await removeTag(id);
      const done = w => { acts.outerHTML = `<span class="nvm-tagdone">${esc(w)}</span>`; };
      if (r === 'ok') { done(yes ? 'Tag accepted. The post shows on your profile.' : 'Tag removed.'); const m = moments.get(String(id)); if (m && !yes) myId().then(me => { if (me && Array.isArray(m.tagged)) m.tagged = m.tagged.filter(p => String(p.id) !== me); }); }
      else if (r === 'gone') done('This tag is no longer there.');
      else { btns.forEach(x => { x.disabled = false; }); if (r === 'adult') said('Tags are for accounts 18 and over.'); else if (r !== 'signin') said('That did not work. Try again.'); }
    });
  }

  /* ---- 2. A place's Photos */
  const idMaps = new Map();
  function placeUuid(p) {
    if (!p || p.t) return Promise.resolve(null);
    if (p.id && UUID.test(p.id)) return Promise.resolve(p.id);
    if (p.i == null || !p.m) return Promise.resolve(null);
    if (!idMaps.has(p.m)) idMaps.set(p.m, realFetch(typeof detailsIdUrl === 'function' ? detailsIdUrl(p.m) : `details/id/${p.m}.json`).then(r => r.ok ? r.json() : {}).catch(() => { idMaps.delete(p.m); return {}; }));
    return idMaps.get(p.m).then(j => { const u = j && j[p.i]; return u && UUID.test(u) ? u : null; });
  }
  function photoButton(row) {
    const x = row._place, p = x && x.p; if (!p || p.t) return;
    let b = row.querySelector(':scope > [data-nvgal]');
    if (b && b._for !== p) { b.remove(); b = null; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.dataset.nvgal = '1'; b.textContent = 'Photos';
      b.setAttribute('aria-label', 'Photos of this place'); b.hidden = true; b._for = p;
      b.addEventListener('click', async e => { e.stopPropagation(); const u = await placeUuid(p); if (u) gallery(u, p.n || 'this place'); else said('Photos are not available for this place.'); });
      placeUuid(p).then(u => { if (u) b.hidden = false; else b.remove(); });
    }
    const at = row.querySelector(':scope > [data-wck]') || row.querySelector(':scope > .lsave') || row.querySelector(':scope > [data-more]');
    if (at) { if (b.nextElementSibling !== at) row.insertBefore(b, at); } else if (b.parentElement !== row) row.appendChild(b);
  }

  /* The place's Gallery, never the bare place (dbpins.test.mjs guards /api/places/<id>; it knows /profile and /photos, and /gallery is no bare read either). */
  const galleryUrl = (uuid, q) => `/api/places/${uuid}/gallery?${q}`; // a sub-resource like /photos
  async function gallery(uuid, name) {
    const L = layer(`Photos · ${name}`); L.top.classList.add('nvm-gtitle');
    L.top.insertAdjacentHTML('beforeend', `<button type="button" class="nvs-ib" data-add aria-label="Add a photo">${I.plus}</button>`);
    L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const st = { live: [], exp: [], ph: [], expNext: null, phNext: null, total: 0 };
    const [g, ph] = await Promise.all([api(galleryUrl(uuid, 'limit=30')), api(`/api/places/${uuid}/photos?limit=30`)]);
    if (g.status === 200 && g.j) { st.live = (g.j.live || []).filter(x => x && x.photo_url); st.exp = (g.j.experiences || []).filter(isMoment); st.expNext = g.j.next_cursor || null; remember(g.j); }
    if (ph.status === 200 && ph.j) { st.ph = (ph.j.photos || []).filter(x => x && x.url); st.phNext = ph.j.next_cursor || null; st.total = +ph.j.total || st.ph.length; }
    const failed = g.status !== 200 && ph.status !== 200, bad = new Set();
    L.body.addEventListener('error', e => { const img = e.target; if (img && img.tagName === 'IMG') bad.add(img.getAttribute('src')); }, true);
    const all = () => [...st.live.map(x => ({ kind: 'live', x, url: x.photo_url })), ...st.exp.map(x => ({ kind: 'exp', x, url: x.photo_url })), ...st.ph.map(x => ({ kind: 'ph', x, url: x.url }))];
    const tile = (it, i) => `<button type="button" data-v="${i}" aria-label="Open photo ${i + 1}"><img src="${esc(it.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">${it.kind === 'live' ? '<span class="nvm-live">LIVE</span>' : ''}</button>`;
    const paint = () => {
      const list = all(); let i = 0, h = '';
      if (failed && !list.length) { L.body.innerHTML = '<div class="nvs-empty"><b>Photos did not load</b>Check your connection and try again.</div>'; return; }
      if (!list.length) {
        const hasHero = !!document.querySelector('.card img[src], .sheet img[src], #card img[src]');
        L.body.innerHTML = `<div class="nvs-empty"><b>${hasHero ? 'No additional photos yet' : 'No photos yet'}</b>Be the first to share a photo of ${esc(name)}.<button type="button" class="plgo" data-add style="margin-top:14px">Add a photo</button></div>`;
        return;
      }
      if (st.live.length) h += `<div class="nvm-sec">Live now</div><div class="nvm-grid">${st.live.map(() => tile(list[i], i++)).join('')}</div>`;
      if (st.exp.length) h += `<div class="nvm-sec">From people</div><div class="nvm-grid">${st.exp.map(() => tile(list[i], i++)).join('')}</div>`;
      if (st.expNext) h += '<button type="button" class="nvm-pill nvm-moreb" data-more="exp">More from people</button>';
      if (st.ph.length) h += `<div class="nvm-sec">The place${st.total ? ` · ${st.total}` : ''}</div><div class="nvm-grid">${st.ph.map(() => tile(list[i], i++)).join('')}</div><p class="nvm-credit">Place photos from Google Maps.</p>`;
      if (st.phNext) h += '<button type="button" class="nvm-pill nvm-moreb" data-more="ph">More photos</button>';
      L.body.innerHTML = h;
    };
    paint();
    const more = async (kind, b) => {
      if (b) { b.disabled = true; b.textContent = 'Loading…'; }
      if (kind === 'exp' && st.expNext) { const r = await api(galleryUrl(uuid, `limit=30&cursor=${encodeURIComponent(st.expNext)}`)); if (r.status === 200 && r.j) { st.exp.push(...(r.j.experiences || []).filter(isMoment)); st.expNext = r.j.next_cursor || null; remember(r.j); } }
      if (kind === 'ph' && st.phNext) { const r = await api(`/api/places/${uuid}/photos?limit=30&cursor=${encodeURIComponent(st.phNext)}`); if (r.status === 200 && r.j) { st.ph.push(...(r.j.photos || []).filter(x => x && x.url)); st.phNext = r.j.next_cursor || null; } }
      const y = L.body.scrollTop; paint(); L.body.scrollTop = y;
    };
    const add = () => addPhoto(uuid, name, m => { st.exp.unshift(m); moments.set(String(m.id), m); paint(); said('Your photo is up.'); });
    L.top.querySelector('[data-add]').addEventListener('click', add);
    L.body.addEventListener('click', e => {
      if (e.target.closest('[data-add]')) { add(); return; }
      const mb = e.target.closest('[data-more]'); if (mb) { more(mb.dataset.more, mb); return; }
      const t = e.target.closest('[data-v]'); if (!t) return;
      const list = all(), want = list[+t.dataset.v], ok = list.filter(it => !bad.has(it.url));
      viewer(ok, Math.max(0, ok.indexOf(want)), name, st.exp);
    });
  }

  /* Full screen, one photo at a time: swipe (or the arrows, or the keyboard's) between them. */
  function viewer(list, start, name, exps) {
    const v = document.createElement('div'); v.className = 'nvm-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', `Photos of ${name}`);
    v.innerHTML = `<div class="nvm-vtop"><button type="button" class="nvm-vb" data-x aria-label="Close">${I.close}</button><b aria-live="polite"></b><span style="width:40px;flex:none"></span></div>
      <div class="nvm-stage"><div class="nvm-track">${list.map(it => `<div class="nvm-slide"><img src="${esc(it.url)}" alt="" decoding="async" referrerpolicy="no-referrer"></div>`).join('')}</div>
      <button type="button" class="nvm-vb nvm-vnav l" data-l aria-label="Previous photo">${I.left}</button><button type="button" class="nvm-vb nvm-vnav r" data-r aria-label="Next photo">${I.right}</button></div>
      <div class="nvm-vfoot"></div>`;
    document.body.appendChild(v);
    const track = v.querySelector('.nvm-track'), count = v.querySelector('.nvm-vtop b'), foot = v.querySelector('.nvm-vfoot');
    let at = -1;
    const show = i => {
      i = Math.max(0, Math.min(list.length - 1, i)); if (i === at) return; at = i;
      count.textContent = `${i + 1} of ${list.length}`;
      v.querySelector('[data-l]').hidden = i === 0; v.querySelector('[data-r]').hidden = i === list.length - 1;
      const it = list[i], a = it.x && it.x.author;
      if (it.kind === 'ph') foot.innerHTML = `${esc(name)}<small>Photo from ${esc(it.x.credit || 'Google Maps')}</small>`;
      else foot.innerHTML = `<button type="button" data-who>${esc(handle(a))}</button>${it.kind === 'live' ? '<small>Live now</small>' : ''}${it.x.caption ? `<div>${esc(it.x.caption)}</div>` : ''}${it.kind === 'exp' ? '<button type="button" class="nvm-openpost" data-post>Open post</button>' : ''}`;
    };
    const go = i => { const w = track.clientWidth || 1; track.scrollTo({ left: Math.max(0, Math.min(list.length - 1, i)) * w, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
    let raf = 0;
    track.addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; show(Math.round(track.scrollLeft / (track.clientWidth || 1))); }); }, { passive: true });
    v.querySelectorAll('.nvm-slide img').forEach(img => img.addEventListener('error', () => { img.replaceWith(Object.assign(document.createElement('span'), { className: 'nvm-gone', textContent: 'This photo is not available.' })); }));
    const close = () => { v.remove(); document.removeEventListener('keydown', key, true); };
    const key = e => {
      if (document.querySelector('.nvs-sheet')) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1);
    };
    document.addEventListener('keydown', key, true);
    v.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) { close(); return; }
      if (e.target.closest('[data-l]')) { go(at - 1); return; }
      if (e.target.closest('[data-r]')) { go(at + 1); return; }
      const it = list[at]; if (!it) return;
      if (e.target.closest('[data-who]')) { close(); openPerson(it.x.author); return; }
      if (e.target.closest('[data-post]')) { const s = S(), k = exps.indexOf(it.x); close(); if (s && s.openFeed) s.openFeed(exps, Math.max(0, k), name); }
    });
    requestAnimationFrame(() => { track.scrollLeft = start * (track.clientWidth || 1); show(start); });
    try { v.querySelector('[data-x]').focus({ preventScroll: true }); } catch (e) {}
    return { el: v, close, go: i => go(i), at: () => at };
  }

  /* Add a photo: an Experience at the place. Public in the place's Photos; on the person's profile too unless they say no. */
  function addPhoto(uuid, name, onDone) {
    if (!signedIn()) { needSignIn(); return; }
    const s = sheet('Add a photo');
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px">
      <label class="nvs-pick"><input type="file" accept="image/*" hidden><span class="nvs-pickin">Choose a photo</span><img alt="" hidden></label>
      <textarea maxlength="280" placeholder="Write a caption…" aria-label="Caption" class="nvs-cap-in"></textarea>
      <label class="nvm-toggle"><input type="checkbox" checked> Also show it on my profile</label>
      <p class="nvm-why">Everyone can see it in the Photos of ${esc(name)}.</p>
      <div class="nvs-note" hidden></div></div>
      <div class="nvs-write"><button type="button" data-go disabled style="flex:1">Share</button></div>`);
    const input = s.el.querySelector('input[type=file]'), img = s.el.querySelector('.nvs-pick img'), lab = s.el.querySelector('.nvs-pickin'),
      cap = s.el.querySelector('textarea'), prof = s.el.querySelector('.nvm-toggle input'), go = s.el.querySelector('[data-go]'), note = s.el.querySelector('.nvs-note');
    let file = null;
    input.addEventListener('change', async () => { const f = input.files && input.files[0]; if (!f) return; const so = S(); file = so && so.shrink ? await so.shrink(f) : f;
      img.src = URL.createObjectURL(file); img.hidden = false; lab.hidden = true; go.disabled = false; });
    go.addEventListener('click', async () => {
      if (!file) return; go.disabled = true; go.textContent = 'Sharing…'; note.hidden = true;
      const fd = new FormData(); fd.append('photo', file, 'photo.jpg'); fd.append('caption', cap.value.trim()); fd.append('place_id', uuid);
      fd.append('visibility', 'public'); fd.append('experience', 'true'); fd.append('on_profile', prof.checked ? 'true' : 'false');
      const r = await api('/api/moments', { method: 'POST', body: fd });
      if (r.status === 201 && isMoment(r.j)) { s.close(); if (onDone) onDone(r.j); return; }
      note.hidden = false; go.disabled = false; go.textContent = 'Share';
      note.textContent = r.status === 401 ? 'Sign in to add a photo.' : r.status === 403 ? 'Adding photos is for accounts 18 and over.' : r.status === 413 ? 'That photo is too big.'
        : r.status === 415 ? 'That file is not a photo.' : r.status === 422 ? detail(r.j, 'That photo cannot be shared.') : r.status === 429 ? 'You have shared a lot today. Try again later.' : 'Your photo did not go up. Try again.';
    });
  }

  /* ---- 3. Share a plan, and open one that was shared */
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  const r5 = n => Math.round(n * 1e5) / 1e5;
  const cityName = m => { try { return title(nice(m)); } catch (e) { return String(m || '').replace(/-[a-z]{2}$/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); } };
  const clk = min => { try { return clock(((min % 1440) + 1440) % 1440); } catch (e) { const h = Math.floor(min / 60) % 24, m = min % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; } };
  const dayLabel = date => { const d = new Date(date + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
  const planUrl = payload => `${SITE.replace(/\/$/, '')}/plan.html#plan=${b64(JSON.stringify(payload))}`;
  async function shareLink(payload, what) {
    const url = planUrl(payload);
    try { if (navigator.share) { await navigator.share({ url, title: what }); said('Share sheet opened.'); return url; } } catch (e) { if (e && e.name === 'AbortError') return url; }
    try { await navigator.clipboard.writeText(url); said('Link copied.'); } catch (e) { await NAVI_ASK.text('Copy your read-only plan link', url, 'Done'); }
    return url;
  }
  function dayPayload(day) {
    const o = day.o, keep = {};
    // the plan starts from its first stop: never send where the person is standing
    const from = day.stops[0] && day.stops[0].xy;
    ['m', 'date', 'wd', 'start', 'end', 'mode', 'maxLeg', 'limit'].forEach(k => { if (o[k] != null) keep[k] = o[k]; });
    keep.ints = (o.ints || []).slice(0, 12); keep.origin = from ? from.map(r5) : null;
    return { v: 1, k: 'day', m: o.m, t: `${dayLabel(o.date) || 'A day'} in ${cityName(o.m)}`, o: keep, h: [day.travel, day.ends, day.spend || 0],
      s: day.stops.map(s => { const ev = s.kind === 'event', p = ev ? s.e.properties : s.f.properties;
        return { n: String(ev ? p.t : p.n).slice(0, 120), c: String(p.c || '').slice(0, 40), tm: clk(s.arr), x: r5(s.xy[0]), y: r5(s.xy[1]), k: ev ? 'event' : 'place', i: ev ? null : p.i, u: !ev && p.id && UUID.test(p.id) ? p.id : null,
          a: s.arr, d: s.stay, r: Math.round(s.tr || 0), l: s.lm, e: ev ? String(p.s).slice(0, 40) : undefined, v: ev && p.v ? String(p.v).slice(0, 80) : undefined }; }) };
  }
  async function naviPayload(box) {
    const stops = [...box.querySelectorAll('.cc-stop')], here = (typeof current !== 'undefined' && current) || '';
    let pm = '';
    const s = await Promise.all(stops.map(async el => {
      let p = null;
      if (el.dataset.pid != null && el.dataset.pid !== '') { const f = window.NAVI_PID && NAVI_PID[+el.dataset.pid]; p = f && f.properties; }
      if (!p && el.dataset.db) p = (window.NAVI_DBPINS && NAVI_DBPINS.get && NAVI_DBPINS.get(el.dataset.db)) || { id: el.dataset.db };
      if (!p && el.dataset.p) { try { p = JSON.parse(el.dataset.p); } catch (e) {} }
      if (p && p.m && !pm) pm = p.m;
      const xy = (el.dataset.xy || '').split(',').map(Number), tm = el.querySelector('.tm:not(.n)'), u = p ? await placeUuid(p) : null;
      return { n: String(el.dataset.name || (p && (p.t || p.n)) || '').slice(0, 120), c: String((p && (p.c || p.k)) || '').slice(0, 40), tm: tm ? tm.textContent.trim().slice(0, 20) : '',
        x: isFinite(xy[0]) ? r5(xy[0]) : null, y: isFinite(xy[1]) ? r5(xy[1]) : null, k: p && p.t ? 'event' : 'place', i: null, u: u || null };
    }));
    pm = pm || here;
    return { v: 1, k: 'navi', m: pm, t: `A plan in ${cityName(pm)}`, s };
  }
  function planButtons() {
    const pb = document.querySelector('#plResult .plbtns');
    if (pb && !pb.querySelector('[data-nvshare]') && typeof plan !== 'undefined' && plan && plan.day && plan.day.stops && plan.day.stops.length) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'plgo ghost nvm-share'; b.dataset.nvshare = '1'; b.innerHTML = `${I.share}Share`;
      b.setAttribute('aria-label', 'Share this plan');
      b.addEventListener('click', () => { const d = typeof plan !== 'undefined' && plan.day; if (d && d.stops.length) shareLink(dayPayload(d), 'My day on LETSNAVI'); });
      if (window.NAVI_POSTCARD && NAVI_POSTCARD.plan) {
        const c = document.createElement('button'); c.type = 'button'; c.className = 'plgo ghost nvm-share'; c.textContent = 'Postcard'; c.setAttribute('aria-label', 'Send this plan as a postcard');
        c.addEventListener('click', () => { const d = plan && plan.day; if (d && d.stops.length) { const p = dayPayload(d); NAVI_POSTCARD.plan(p, planUrl(p)); } });
        pb.appendChild(c);
      } else b.style.gridColumn = '1/-1';
      pb.appendChild(b);
    }
    document.querySelectorAll('.cc-plan .hd:not([data-nvshare])').forEach(hd => {
      hd.dataset.nvshare = '1'; const box = hd.closest('.cc-plan'); if (!box || !box.querySelector('.cc-stop')) return;
      const wrap = document.createElement('div'); while (hd.firstChild) wrap.appendChild(hd.firstChild); hd.appendChild(wrap); hd.classList.add('nvm-hd');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cc-btn nvm-share'; b.innerHTML = `${I.share}Share`; b.setAttribute('aria-label', 'Share this plan');
      b.addEventListener('click', async e => { e.stopPropagation(); shareLink(await naviPayload(box), 'A plan from NAVI on LETSNAVI'); });
      hd.appendChild(b);
    });
  }
  function readShared(raw) {
    let j; try { j = JSON.parse(unb64(String(raw || ''))); } catch (e) { return null; }
    if (!j || j.v !== 1 || !Array.isArray(j.s) || !j.s.length || j.s.length > 12 || typeof j.m !== 'string' || !/^[a-z0-9-]{2,64}$/.test(j.m)) return null;
    const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => typeof v === 'number' && isFinite(v);
    const s = j.s.map(x => x && typeof x === 'object' ? { n: str(x.n, 120), c: str(x.c, 40), tm: str(x.tm, 20), k: x.k === 'event' ? 'event' : 'place',
      x: num(x.x) && Math.abs(x.x) <= 180 ? x.x : null, y: num(x.y) && Math.abs(x.y) <= 90 ? x.y : null, i: Number.isInteger(x.i) ? x.i : null, u: typeof x.u === 'string' && UUID.test(x.u) ? x.u : null,
      a: num(x.a) ? x.a : null, d: num(x.d) ? x.d : null, r: num(x.r) ? x.r : 0, l: ['walk', 'drive', 'transit'].includes(x.l) ? x.l : null, e: str(x.e, 40), v: str(x.v, 80) } : null).filter(x => x && x.n);
    if (!s.length) return null;
    let o = null;
    if (j.k === 'day' && j.o && typeof j.o === 'object') {
      const q = j.o;
      if (q.m === j.m && /^\d{4}-\d{2}-\d{2}$/.test(q.date || '') && num(q.start) && num(q.end) && num(q.wd) && Array.isArray(q.ints) && q.ints.every(x => typeof x === 'string')
        && Array.isArray(q.origin) && q.origin.length === 2 && q.origin.every(num) && ['walk', 'drive', 'transit'].includes(q.mode))
        o = { m: q.m, ints: q.ints.slice(0, 12).map(x => x.slice(0, 40)), date: q.date, dateLabel: dayLabel(q.date), wd: q.wd | 0, start: q.start, end: q.end, mode: q.mode,
          maxLeg: num(q.maxLeg) ? q.maxLeg : 25, limit: num(q.limit) ? q.limit : 0, origin: q.origin };
    }
    return { h: Array.isArray(j.h) && j.h.length === 3 && j.h.every(num) ? j.h : null, k: o ? 'day' : 'navi', m: j.m, t: str(j.t, 120) || `A plan in ${cityName(j.m)}`, s, o };
  }
  function openShared(sp) {
    const L = layer('Shared plan');
    const st = sp.s.filter(x => x.tm).map(x => x.tm);
    L.body.innerHTML = `<div class="nvm-plan"><div class="nvm-sec" style="padding:0 0 10px">A plan shared with you</div><h3>${esc(sp.t)}</h3>
      <p class="sub">${sp.s.length} stop${sp.s.length === 1 ? '' : 's'}${st.length ? ` · starts ${esc(st[0])}` : ''}</p>
      <ol>${sp.s.map((x, i) => `<li><span class="n">${i + 1}</span><div class="t"><b>${esc(x.n)}</b><small>${esc([x.tm, x.k === 'event' ? 'Event' : x.c].filter(Boolean).join(' · '))}</small></div></li>`).join('')}</ol>
      <div class="btns"><button type="button" class="plgo nvm-primary" data-use>Use this plan</button>${sp.s.some(x => x.x != null && x.y != null) ? '<button type="button" class="plgo ghost" data-map>Show on map</button>' : ''}</div>
      <div class="nvs-note" hidden></div></div>`;
    const note = L.body.querySelector('.nvs-note');
    const say = t => { note.hidden = false; note.textContent = t; };
    const mapBtn = L.body.querySelector('[data-map]');
    if (mapBtn) mapBtn.addEventListener('click', () => {
      const pts = sp.s.filter(x => x.x != null && x.y != null); if (!pts.length || typeof map === 'undefined') return;
      L.close(); try { openTab('explore'); } catch (e) {}
      try { const b = new maplibregl.LngLatBounds(); pts.forEach(x => b.extend([x.x, x.y])); map.fitBounds(b, { padding: 80, maxZoom: 15, duration: 1200 }); } catch (e) {}
    });
    L.body.querySelector('[data-use]').addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true; note.hidden = true;
      if (sp.k === 'day' && typeof openSaved === 'function') {
        const key = sp.o.m + '|' + sp.o.date + '|' + sp.s.map(x => x.i != null ? 'p:' + x.i : x.e ? 'e:' + x.n + x.e : x.n).join(',');
        const entry = { key, title: sp.t, o: sp.o, banned: [], stops: sp.s.length, at: sp.s[0].tm || '', shared: sp.h ? { s: sp.s, h: sp.h } : undefined };
        try { const list = JSON.parse(localStorage.getItem('atlas.plans') || '[]').filter(x => x && x.key !== key); list.unshift(entry); localStorage.setItem('atlas.plans', JSON.stringify(list.slice(0, 20))); } catch (err) {}
        L.close();
        try { await openSaved(entry); } catch (err) {}
        try { if (window.NAVI_PLANS && NAVI_PLANS.bump) NAVI_PLANS.bump(); } catch (err) {}
        said('Saved to My plans.'); return;
      }
      const ids = sp.s.filter(x => x.u).map(x => ({ kind: x.k, record_id: x.u }));
      if (!ids.length) { b.disabled = false; say('This plan has no stops LETSNAVI can save.'); return; }
      if (!signedIn()) { b.disabled = false; say('Sign in to save this plan to your plans.'); needSignIn(); return; }
      const r = await api('/api/itineraries', { method: 'POST', body: JSON.stringify({ title: sp.t.slice(0, 80), stops: ids }) });
      if (r.status === 201) { b.textContent = 'Saved to your plans'; said(ids.length < sp.s.length ? 'Saved. Stops LETSNAVI does not list were left out.' : 'Saved to your plans.'); return; }
      b.disabled = false;
      say(r.status === 401 ? 'Sign in to save this plan.' : r.status === 422 ? detail(r.j, 'This plan cannot be saved. Its places may have closed.') : 'The plan did not save. Try again.');
    });
    return L;
  }
  function sharedFromLink() {
    const h = location.hash || ''; if (!/^#plan=/.test(h)) return;
    const sp = readShared(h.slice(6));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (!sp) { setTimeout(() => said('That plan link is not complete.'), 600); return; }
    let n = 0; const wait = () => { if ((typeof ready !== 'undefined' && ready) || ++n > 80) openShared(sp); else setTimeout(wait, 250); };
    wait();
  }

  /* ---- 5. Toll roads (GET /api/tollways): a Tolls button only where the city's lines are stored */
  const tolls = new Map(); let tollOn = false, tollCity, tollBtn = null, tollKey = null;
  const AMBER = () => document.documentElement.getAttribute('data-theme') === 'light' ? '#C77700' : '#F2A541';
  function tollsFor(m) {
    if (!tolls.has(m)) tolls.set(m, api(`/api/tollways?market_slug=${encodeURIComponent(m)}`).then(r => {
      if (r.status !== 200 || !r.j) { tolls.delete(m); return null; }
      if (r.j.status !== 'available' || !Array.isArray(r.j.tollways) || !r.j.tollways.length) return null;
      const features = r.j.tollways.filter(t => t && Array.isArray(t.points) && t.points.length > 1).map(t => ({ type: 'Feature', properties: { name: t.name || t.ref || '' },
        geometry: { type: 'LineString', coordinates: t.points.filter(p => Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1])).map(p => [p[1], p[0]]) } })).filter(f => f.geometry.coordinates.length > 1);
      return features.length ? { type: 'FeatureCollection', features } : null;
    }));
    return tolls.get(m);
  }
  function under() { // under the pins, the Metro lines and the plan: the first of the map's own overlay layers that is there
    try { const ids = map.getStyle().layers.map(l => l.id); return ['metro-casing', 'metro-lines', 'heat', 'plan-glow'].find(x => ids.includes(x)); } catch (e) { return undefined; }
  }
  function drawTolls(fc) {
    try {
      if (!map.getSource('nvm-tolls')) map.addSource('nvm-tolls', { type: 'geojson', data: fc }); else map.getSource('nvm-tolls').setData(fc);
      if (!map.getLayer('nvm-tolls')) map.addLayer({ id: 'nvm-tolls', type: 'line', source: 'nvm-tolls', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': AMBER(), 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.6, 15, 5], 'line-opacity': 0.9 } }, under());
      map.setLayoutProperty('nvm-tolls', 'visibility', 'visible');
    } catch (e) {}
  }
  function hideTolls() { try { if (map.getLayer('nvm-tolls')) map.setLayoutProperty('nvm-tolls', 'visibility', 'none'); } catch (e) {} }
  async function tollCheck() {
    if (typeof map === 'undefined' || !tollBtn) return;
    const m = typeof current !== 'undefined' ? current : null;
    if (m === tollCity) return; tollCity = m;
    if (!m) { tollBtn.hidden = true; tollKey.hidden = true; hideTolls(); return; }
    const fc = await tollsFor(m); if (tollCity !== m) return;
    tollBtn.hidden = !fc;
    if (fc && tollOn) { drawTolls(fc); tollKey.hidden = false; } else { hideTolls(); tollKey.hidden = true; }
  }
  function tollSetup() {
    if (typeof map === 'undefined' || document.getElementById('tollBtn')) return;
    const metro = document.getElementById('metroBtn');
    tollBtn = document.createElement('button'); tollBtn.id = 'tollBtn'; tollBtn.className = metro ? metro.className : 'pill'; tollBtn.hidden = true;
    tollBtn.setAttribute('aria-pressed', 'false'); tollBtn.innerHTML = `${I.toll}Tolls`; tollBtn.setAttribute('aria-label', 'Toll roads');
    tollKey = document.createElement('div'); tollKey.className = 'nvm-tollkey'; tollKey.hidden = true; tollKey.innerHTML = '<i></i><span>Toll roads · © OpenStreetMap contributors</span>';
    if (metro) metro.after(tollBtn); else document.body.appendChild(tollBtn);
    tollBtn.after(tollKey);
    tollBtn.addEventListener('click', async () => {
      tollOn = !tollOn; tollBtn.setAttribute('aria-pressed', String(tollOn));
      const fc = tollCity ? await tollsFor(tollCity) : null;
      if (tollOn && fc) { drawTolls(fc); tollKey.hidden = false; } else { hideTolls(); tollKey.hidden = true; }
    });
    window.addEventListener('navitheme', () => { try { if (map.getLayer('nvm-tolls')) map.setPaintProperty('nvm-tolls', 'line-color', AMBER()); } catch (e) {} });
    const run = () => { tollCheck(); map.on('moveend', tollCheck); };
    try { if (map.loaded()) run(); else map.once('load', run); } catch (e) {}
  }

  /* ---- 6. A thumbnail that does not load leaves no grey box: the image goes, and an empty photo strip or thumb goes with it */
  const THUMBS = '.listsheet,.lcard,#cbCard,#askPanel,.pfgal,.nvm-grid,.placecard';
  function emptyBox(box) {
    if (!box || box.querySelector('img:not(.nvm-noph)')) return;
    if (box.matches('.lph,.cc-ph')) box.classList.add('nvm-noph');
    else if (box.matches('.pfgal')) { box.classList.add('nvm-noph'); const sec = box.closest('.pfsec'); if (sec) sec.classList.add('nvm-noph'); }
    else if (box.matches('.th')) { if (!box.textContent.trim() && !box.querySelector('svg')) box.classList.add('nvm-empty'); }
    else if (box.matches('.nvm-grid button')) box.classList.add('nvm-noph');
  }
  document.addEventListener('error', e => {
    const img = e.target; if (!img || img.tagName !== 'IMG' || !img.closest || !img.closest(THUMBS)) return;
    const box = img.parentElement; img.classList.add('nvm-noph');
    setTimeout(() => emptyBox(box), 0);
  }, true);

  /* ---- the watcher: one pass per frame over what changed */
  let queued = 0;
  function pass() {
    queued = 0;
    document.querySelectorAll('.nvs-post[data-id]:not([data-nvm])').forEach(p => { if (moments.has(p.dataset.id)) tagLine(p); });
    document.querySelectorAll('.nvs-layer[aria-label="Activity"] .nvs-scroll').forEach(tagNotices);
    document.querySelectorAll('#cbCard .lcard:not(.mcard) .lbtns, #pfSheet .pfbtns').forEach(photoButton);
    planButtons();
    document.querySelectorAll('.listsheet li .th:not(.nvm-empty), #askPanel .th:not(.nvm-empty)').forEach(th => { if (!th.firstElementChild && !th.textContent.trim()) th.classList.add('nvm-empty'); });
    document.querySelectorAll('.lph:not(.nvm-noph), #askPanel .cc-ph:not(.nvm-noph)').forEach(b => { if (!b.querySelector('img:not(.nvm-noph)')) b.classList.add('nvm-noph'); });
  }
  function soon() { if (!queued) queued = requestAnimationFrame(pass); }
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  soon();
  tollSetup();
  sharedFromLink();
  window.addEventListener('hashchange', sharedFromLink);
  /* A shared Moment link (?moment=<id>, AT-07, 5 Dec 2026; the older app wrote ?post=<id>) opens that moment over the map once it is
     ready; the id leaves the address bar so a reload does not open it again. A moment that is gone or private says so (openMoment). */
  (function momentFromLink() {
    let id = null; try { const u = new URLSearchParams(location.search); id = u.get('moment') || u.get('post'); if (id) { u.delete('moment'); u.delete('post'); history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : '') + location.hash); } } catch (e) {}
    if (!id || !UUID.test(id)) return;
    let n = 0; const wait = () => { if ((typeof ready !== 'undefined' && ready) || ++n > 80) openMoment(id); else setTimeout(wait, 250); };
    wait();
  })();

  window.NAVI_MOMENTS_MORE = { gallery, viewer, openMoment, openShared, readShared, shareLink, planUrl, dayPayload, tollsFor };
})();
