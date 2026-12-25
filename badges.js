/* Badges are quests (Ammar, 24 Dec 2026: "for all of our badges, we need to have requirements... The list of tasks becomes the quest").
   - Badges and quests: all 100, by category, with the quests that are on and the badges you wear (GET /api/badges).
   - A badge: what each of its three levels asks for, Rookie, Devoted, Elite; Start quest; Wear it once a level is earned
     (POST and DELETE /api/badges/{slug}/start, PUT /api/badges/equipped).
   - Walks and runs: this page sends positions while it is open and the server measures them (/api/outings). The route is drawn as you go;
     it stays on this phone (localStorage atlas.walk and atlas.walks; atlas.walks.of is whose) and the server never keeps it.
   - Club quests: a school club, run club or book club has its own badge, earned by having its event tickets scanned (GET /api/clubs/quests).
   - Boards: one for all badges, one for places, one per category, kept to a city and to people who hold the badges you pick
     (GET /api/boards). A row is an anonymous handle until that person chose to be named or accepted your request
     (PUT and DELETE /api/boards/{token}/follow); this page never learns who an anonymous row is.
   The titles, icons and motion are titles.js's. Loaded after wallet.js and before follows.js draws a profile. */
(() => {
  'use strict';
  const S = () => window.NAVI_SOCIAL || {}, T = () => window.NAVI_TITLES;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { S().needSignIn ? S().needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const said = t => { try { S().said ? S().said(t) : (typeof toast === 'function' && toast(t)); } catch (e) {} };
  const buzz = k => { try { window.NAVI_HAPTIC && (k === 'success' ? NAVI_HAPTIC.notify('success') : NAVI_HAPTIC.impact('light')); } catch (e) {} };
  const num = n => (+n || 0).toLocaleString('en-US');
  const okS = s => s >= 200 && s < 300;
  const market = () => { try { return typeof cityOf === 'function' ? cityOf() : 'houston-tx'; } catch (e) { return 'houston-tx'; } };
  const cityName = m => String(m || '').split('-').slice(0, -1).join(' ').replace(/\b\w/g, c => c.toUpperCase()) || 'your city';
  async function api(path, method = 'GET', body) {
    try {
      const r = await fetch(path, { method, credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const detail = (r, fb) => { const d = r && r.j && r.j.detail; return typeof d === 'string' && d ? d : r && r.status === 0 ? 'LETSNAVI can’t be reached right now. Try again in a moment.' : fb; };
  const looks = slug => { const t = T(); return (t && t.bySlug(slug)) || { svg: '', accent: '#ff1238', anim: 'zen' }; };
  /* Words people look for that no badge says. */
  const ALSO = { 'ramen-head': 'asian japanese chinese food', 'boba-bandit': 'asian tea', 'matcha-snob': 'asian japanese', 'spice-cadet': 'asian indian thai food', 'dog-parent': 'pet pets dogs animals', 'morning-walker': 'morning walks run', 'pavement-pounder': 'running jogging', 'mat-rat': 'mma bjj boxing' };
  const matches = (b, q) => !q || q.toLowerCase().split(/\s+/).filter(Boolean).every(w => `${b.title} ${b.about} ${ALSO[b.slug] || ''}`.toLowerCase().includes(w));
  /* Miles read better than the metres the server measures in. */
  const miles = m => ((+m || 0) / 1609.344).toFixed(2);
  const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const amount = n => (Math.round((+n || 0) * 10) / 10).toLocaleString('en-US');

  const CHECK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const SHOE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17h18v-2.2c0-1.4-1-2.5-2.4-2.8L14 11l-3.5-4.5-2 1.6L6 6.5 3 9z"/><path d="M11 10l1.6-1.2M13 12l1.6-1.3"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
  .nvb-med{--p:0;position:relative;display:grid;place-items:center;width:64px;height:64px;flex:none;margin:0 auto;border-radius:50%;color:var(--nvt-c,#ff1238)}
  .nvb-med>svg.r{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
  .nvb-med .r circle{fill:none;stroke-width:3;stroke:#26272d}
  .nvb-med .r .on{stroke:var(--nvt-c,#ff1238);stroke-linecap:round;transition:stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)}
  .nvb-med .ic{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#141519}
  .nvb-med .ic svg{width:22px;height:22px;display:block}
  .nvb-med.off{color:#6c6c72}
  .nvb-med.off .ic svg,.nvb-med.off .ic svg *{animation:none!important}
  .nvb-med.lv .ic{background:color-mix(in srgb,var(--nvt-c,#ff1238) 20%,#0d0d10)}
  .nvb-med.lv3{filter:drop-shadow(0 0 10px color-mix(in srgb,var(--nvt-c,#ff1238) 55%,transparent))}
  .nvb-med.big{width:132px;height:132px}.nvb-med.big .ic{width:96px;height:96px}.nvb-med.big .ic svg{width:46px;height:46px}
  .nvb-med.big .r circle{stroke-width:2.4}
  .nvb-med.sm{width:42px;height:42px}.nvb-med.sm .ic{width:30px;height:30px}.nvb-med.sm .ic svg{width:16px;height:16px}
  .nvb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
  .nvb-tile{display:block;width:100%;min-width:0;padding:14px 6px 12px;border:1px solid #141417;border-radius:16px;background:#09090b;color:inherit;text-align:center;font:inherit;cursor:pointer}
  .nvb-tile:active{transform:scale(.98)}
  .nvb-tile b{display:block;margin-top:10px;font-size:13px;line-height:1.25;color:#ececee;overflow-wrap:anywhere}
  .nvb-tile small{display:block;margin-top:4px;font-size:11px;color:var(--muted,#9b9ba1)}
  .nvb-tile small.go{color:var(--red,#ff1238)}
  .nvb-tile.spot{border-style:dashed;border-color:#2a2c33}
  .nvb-q{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-bottom:1px solid #222;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
  .nvb-q:last-child{border-bottom:0}
  .nvb-q>div{flex:1;min-width:0}
  .nvb-q b{display:block;font-size:15px;overflow-wrap:anywhere}
  .nvb-q small{display:block;margin-top:2px;font-size:13px;line-height:1.35;color:var(--muted,#9b9ba1)}
  .nvb-bar{height:5px;margin-top:8px;border-radius:3px;background:#222;overflow:hidden}
  .nvb-bar i{display:block;height:100%;border-radius:3px;background:var(--red,#ff1238);transition:width .6s cubic-bezier(.2,.8,.2,1)}
  .nvb-tabs{display:flex;gap:6px;margin:12px -16px 0;padding:0 16px;overflow-x:auto;scrollbar-width:none}
  .nvb-tabs::-webkit-scrollbar{display:none}
  .nvb-chip{flex:none;display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--muted,#9b9ba1);font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
  .nvb-chip[aria-pressed=true],.nvb-chip[aria-selected=true]{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff}
  .nvb-search{display:block;width:100%;box-sizing:border-box;height:44px;margin-top:12px;padding:0 16px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:var(--text,#fff);font:15px Inter,system-ui,sans-serif;outline:none}
  .nvb-search:focus{border-color:var(--red,#ff1238)}
  .nvb-top{padding:18px 0 4px;text-align:center}
  .nvb-top h3{margin:14px 0 0;font:700 24px/1.2 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
  .nvb-top p{margin:6px 0 0;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.45}
  .nvb-lv{margin-top:10px;padding:14px;border:1px solid #1b1c21;border-radius:16px;background:#09090b}
  .nvb-lv.now{border-color:var(--red,#ff1238)}
  .nvb-lv.later{opacity:.72}
  .nvb-lv header{display:flex;align-items:center;gap:8px}
  .nvb-lv header b{flex:1;font-size:16px}
  .nvb-lv header span{font-family:var(--pixel);font-size:12px;color:var(--muted,#9b9ba1)}
  .nvb-lv header .ok{display:inline-flex;align-items:center;gap:4px;color:var(--red,#ff1238)}
  .nvb-task{margin-top:12px;font-size:14px;line-height:1.4}
  .nvb-task>div:first-child{display:flex;gap:12px;justify-content:space-between}
  .nvb-task .n{flex:none;font-family:var(--pixel);font-size:12px;line-height:1.7;color:var(--muted,#9b9ba1)}
  .nvb-task.ok .n{color:var(--red,#ff1238)}
  .nvb-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}
  .nvb-two .plgo{margin:0}
  .nvb-row{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-bottom:1px solid #222;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
  .nvb-row:last-child{border-bottom:0}
  .nvb-row .rk{flex:none;width:32px;font-family:var(--pixel);font-size:12px;color:var(--muted,#9b9ba1)}
  .nvb-row.t1 .rk{color:var(--red,#ff1238)}
  .nvb-row .who{flex:1;min-width:0}
  .nvb-row .who b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .nvb-row .who small{display:block;margin-top:2px;font-size:12px;color:var(--muted,#9b9ba1)}
  .nvb-row .x{flex:none;font-family:var(--pixel);font-size:12px;color:var(--red,#ff1238)}
  .nvb-row.me .who b{color:var(--red,#ff1238)}
  .nvb-pills{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}
  .nvt-pill em{font-style:normal;opacity:.62}
  .nvb-mask{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:50%;background:#17181d;border:1px solid #2a2c33;color:#9b9ba1;overflow:hidden;font-weight:700}
  .nvb-mask img{width:100%;height:100%;object-fit:cover}
  .nvb-mask.big{width:84px;height:84px;margin:0 auto}.nvb-mask.big svg{width:42px;height:42px}
  .nvb-run{padding:26px 0 0;text-align:center}
  .nvb-run .d{font:800 76px/1 Inter,system-ui,sans-serif;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
  .nvb-run .u{margin-top:4px;color:var(--muted,#9b9ba1);font-size:15px}
  .nvb-map{position:relative;height:250px;margin-top:18px;border-radius:18px;overflow:hidden;border:1px solid #1b1c21;background:#09090b}
  .nvb-map>div{position:absolute;inset:0}
  .nvb-map svg{width:100%;height:100%;display:block}
  .nvb-map .wait{display:grid;place-items:center;height:100%;color:var(--muted,#9b9ba1);font-size:13px}
  html[data-theme=light] .nvb-map{background:#f3f4f7;border-color:#e4e5ea}
  .nvb-live{display:inline-flex;align-items:center;gap:8px;margin-bottom:20px;color:var(--muted,#9b9ba1);font-size:14px}
  .nvb-live i{width:9px;height:9px;border-radius:50%;background:var(--red,#ff1238);animation:nvb-pulse 1.6s ease-in-out infinite}
  @keyframes nvb-pulse{50%{box-shadow:0 0 0 7px rgba(255,18,56,.16)}}
  .nvb-win{position:fixed;inset:0;z-index:95;display:grid;place-items:center;padding:24px;background:rgba(5,5,6,.94);color:#fff;text-align:center;animation:nvb-in .25s ease-out}
  .nvb-win .in{width:min(360px,100%)}
  .nvb-win .nvb-med{animation:nvb-pop .7s cubic-bezier(.2,1.5,.4,1)}
  .nvb-win h2{margin:22px 0 0;font:800 28px/1.15 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
  .nvb-win p{margin:8px 0 0;color:#b9bac1;font-size:15px;line-height:1.45}
  .nvb-win .xp{justify-content:center;text-align:center;margin-top:14px;font-family:var(--pixel);font-size:20px;color:#ff1238}
  .nvb-win .plgo{margin-top:20px}
  .nvb-win .plgo.on{margin-top:10px;background:transparent;border:1px solid #2a2c33;color:#fff}
  @keyframes nvb-in{from{opacity:0}}
  @keyframes nvb-pop{0%{transform:scale(.3) rotate(-24deg);opacity:0}100%{transform:none;opacity:1}}
  .nvb-worn{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
  .nvb-worn button{padding:0;border:0;background:none;cursor:pointer;max-width:100%}
  .nvb-worn .add{height:28px;padding:0 12px;border:1px dashed var(--line-2,#2a2c33);border-radius:999px;color:var(--muted,#9b9ba1);font:600 12px Inter,system-ui,sans-serif}
  html[data-theme=light] .nvb-tile,html[data-theme=light] .nvb-lv{background:#fff;border-color:#e4e5ea}
  html[data-theme=light] .nvb-lv.now{border-color:var(--red,#ff1238)}
  html[data-theme=light] .nvb-tile b{color:#2b2d36}
  html[data-theme=light] .nvb-med .r circle{stroke:#e4e5ea}
  html[data-theme=light] .nvb-med .r .on{stroke:var(--nvt-c,#ff1238)}
  html[data-theme=light] .nvb-med .ic{background:#f3f4f7}
  html[data-theme=light] .nvb-med.lv .ic{background:color-mix(in srgb,var(--nvt-c,#ff1238) 14%,#fff)}
  html[data-theme=light] .nvb-win .nvb-med .ic{background:#17181d}
  html[data-theme=light] .nvb-bar{background:#e4e5ea}
  html[data-theme=light] .nvb-q,html[data-theme=light] .nvb-row{border-bottom-color:#e4e5ea}
  html[data-theme=light] .nvb-search{background:#fff;color:#111216}
  html[data-theme=light] .nvb-mask{background:#f3f4f7;border-color:#e1e2e8;color:#6a6c78}
  html[data-theme=light] .nvb-tile small.go,html[data-theme=light] .nvb-lv header .ok,html[data-theme=light] .nvb-task.ok .n,html[data-theme=light] .nvb-row .x,html[data-theme=light] .nvb-row.t1 .rk,html[data-theme=light] .nvb-row.me .who b{color:var(--red-text,var(--red,#ff1238))}
  @media (prefers-reduced-motion:reduce){.nvb-win,.nvb-win .nvb-med,.nvb-live i{animation:none}.nvb-bar i,.nvb-med .r .on{transition:none}}`;
  document.head.appendChild(css);

  /* ---- the badges, read once and again after anything that changes them */
  let page = null, asked = null, askedAt = 0;
  function load(fresh) {
    if (!fresh && asked && Date.now() - askedAt < 20000) return asked;
    askedAt = Date.now();
    asked = api('/api/badges').then(r => { if (okS(r.status) && r.j && Array.isArray(r.j.badges)) { page = r.j; return page; } asked = null; return null; });
    return asked;
  }
  /* Club quests in this city, started or not. A started one is in the badges too, and that copy knows the progress. */
  let clubs = [];
  const loadClubs = async () => { const r = await api(`/api/clubs/quests?market=${encodeURIComponent(market())}`); if (okS(r.status) && r.j && Array.isArray(r.j.badges)) clubs = r.j.badges; return clubs; };
  const isClub = b => b.category === 'club';
  const by = slug => (page && page.badges.find(b => b.slug === slug)) || clubs.find(b => b.slug === slug);
  /* The level being worked on: the first not earned, or the last. */
  const next = b => b.levels.find(l => !l.unlocked) || b.levels[b.levels.length - 1];
  const share = l => l.tasks.length ? l.tasks.reduce((s, t) => s + Math.min(1, t.need ? t.have / t.need : 1), 0) / l.tasks.length : 0;
  /* How far round the ring: a third for each level, and the part of the next. */
  const round = b => b.level >= b.levels.length ? 1 : (b.level + (b.started ? share(next(b)) : 0)) / b.levels.length;
  function medal(slug, level, part, cls = '') {
    const k = looks(slug), c = 2 * Math.PI * 29;
    return `<span class="nvb-med nvt-a-${k.anim} ${level ? `lv lv${level}` : part ? '' : 'off'} ${cls}" style="--nvt-c:${k.accent}" aria-hidden="true"><svg class="r" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29"/>${part > 0 ? `<circle class="on" cx="32" cy="32" r="29" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - part)).toFixed(1)}"/>` : ''}</svg><span class="ic nvt-ic">${k.svg}</span></span>`;
  }
  const pill = b => T() ? T().badge(b) : '';
  const pills = list => (list || []).length ? `<div class="nvb-pills">${list.map(pill).join('')}</div>` : '';
  const bar = part => `<div class="nvb-bar"><i style="width:${Math.round(Math.min(1, part) * 100)}%"></i></div>`;
  const pageOf = name => window.NAVI_WALLET && NAVI_WALLET.page(name);
  const failed = (L, retry) => { L.body.innerHTML = '<div class="nvs-empty"><b>Badges did not load</b>Check your connection and try again.<button type="button" class="plgo" data-again style="margin-top:14px">Try again</button></div>'; L.body.querySelector('[data-again]').addEventListener('click', retry); };

  /* ================= All badges ================= */
  let cat = 'all';
  async function open() {
    const L = pageOf('Badges and quests'); if (!L) return;
    const draw = async fresh => {
      const [p] = await Promise.all([load(fresh), loadClubs()]); if (!L.live()) return;
      if (!p) { failed(L, () => draw(true)); return; }
      paint(p);
    };
    const tile = b => `<button type="button" class="nvb-tile" data-b="${esc(b.slug)}">${medal(b.slug, b.level, round(b))}<b>${esc(b.title)}</b><small class="${b.level || b.started ? 'go' : ''}">${b.level ? esc(b.level_name) : b.started ? 'Quest on' : 'Not started'}</small></button>`;
    const paint = p => {
      const main = p.badges.filter(b => !isClub(b)), mine = p.badges.filter(isClub), club = [...mine, ...clubs.filter(b => !mine.some(x => x.slug === b.slug))];
      const earned = main.filter(b => b.level), on = p.badges.filter(b => b.started && b.level < b.levels.length).sort((a, b) => share(next(b)) - share(next(a)));
      const worn = p.equipped.map(by).filter(Boolean);
      L.body.innerHTML = `<div class="nvw-stats"><div><b>${num(earned.length)}</b><span>Badges earned of ${main.length}</span></div><div><b>${num(on.length)}</b><span>${on.length === 1 ? 'Quest' : 'Quests'} on</span></div><div><b>${num(p.badge_xp)}</b><span>XP from badges</span></div></div>
        ${signedIn() ? `<h3 class="pfsec">On your profile</h3><div class="nvb-grid">${worn.map(tile).join('')}${Array.from({ length: Math.max(0, p.max_equipped - worn.length) }, () => `<button type="button" class="nvb-tile spot" data-slot><span class="nvb-med off"><span class="ic">+</span></span><b>Open spot</b><small>Wear a badge</small></button>`).join('')}</div>`
          : '<p class="pfnote">Sign in to start a quest. Every badge starts with one.</p>'}
        ${on.length ? `<h3 class="pfsec">Your quests</h3><div class="pfblock">${on.map(b => { const l = next(b), t = l.tasks.find(x => !x.done) || l.tasks[0]; return `<button type="button" class="nvb-q" data-b="${esc(b.slug)}">${medal(b.slug, b.level, round(b), 'sm')}<div><b>${esc(b.title)}, ${esc(l.name)}</b><small>${esc(t.text)}. ${amount(t.have)} of ${amount(t.need)}</small>${bar(share(l))}</div></button>`; }).join('')}</div>` : ''}
        <div class="nvb-two"><button type="button" class="plgo" data-walk>${tracking() ? 'Back to your walk' : 'Track a walk or run'}</button><button type="button" class="plgo on" data-boards>Leaderboards</button></div>
        ${club.length ? `<h3 class="pfsec">Clubs near you</h3><div class="nvb-grid">${club.map(tile).join('')}</div>` : ''}
        ${window.NAVI_WALLET && NAVI_WALLET.placeQuests ? '<div class="pfblock rows" style="margin-top:16px"><button type="button" class="pfgo" data-places><span>Quests at places</span></button></div>' : ''}
        <h3 class="pfsec">All ${main.length} badges</h3>
        <input class="nvb-search" type="search" placeholder="Search badges" aria-label="Search badges" autocomplete="off">
        <div class="nvb-tabs" role="group" aria-label="Category"><button type="button" class="nvb-chip" data-c="all">All</button>${p.categories.map(c => `<button type="button" class="nvb-chip" data-c="${esc(c.key)}">${esc(c.name.split(/,| &/)[0])}</button>`).join('')}</div>
        <div class="nvb-grid" data-all></div>`;
      const q = L.body.querySelector('.nvb-search'), all = L.body.querySelector('[data-all]');
      const list = () => {
        L.body.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === cat));
        const hit = main.filter(b => (cat === 'all' || b.category === cat) && matches(b, q.value.trim()));
        all.innerHTML = hit.map(tile).join('') || '<div class="nvs-empty" style="grid-column:1/-1">No badge matches that.</div>';
      };
      q.addEventListener('input', list); list();
      L.body.onclick = e => {
        const c = e.target.closest('[data-c]'); if (c) { cat = c.dataset.c; list(); return; }
        const b = e.target.closest('[data-b]'); if (b) { badge(b.dataset.b, () => draw()); return; }
        if (e.target.closest('[data-slot]')) { said(p.badges.some(b => b.level) ? 'Open a badge you earned and tap Wear it.' : 'Finish a quest first, then wear its badge here.'); return; }
        if (e.target.closest('[data-walk]')) { walk('walk', () => draw(true)); return; }
        if (e.target.closest('[data-places]')) { NAVI_WALLET.placeQuests(); return; }
        if (e.target.closest('[data-boards]')) boards();
      };
    };
    await draw(); celebrate();
  }

  /* ================= One badge: its quest ================= */
  async function badge(slug, after) {
    const L = pageOf('Badge'); if (!L) return;
    const redraw = async () => { await Promise.all([load(true), /^club-/.test(slug) ? loadClubs() : 0]); if (after) after(); if (L.live()) draw(); };
    const draw = () => {
      const b = by(slug); if (!b) { failed(L, async () => { await load(true); draw(); }); return; }
      const at = next(b), done = b.level >= b.levels.length, canWalk = b.outing || [];
      L.el.querySelector('.nvs-top h2').textContent = b.title;
      L.body.innerHTML = `<div class="nvb-top">${medal(b.slug, b.level, round(b), 'big')}<h3>${esc(b.title)}</h3><p>${esc(b.about)}</p>${b.level ? `<p><b style="color:var(--red-text,var(--red,#ff1238))">${esc(b.level_name)}</b>${b.equipped ? ', on your profile' : ''}</p>` : ''}</div>
        ${b.levels.map(l => `<section class="nvb-lv${l === at && !done ? ' now' : l.unlocked ? '' : ' later'}"><header><b>${esc(l.name)}</b>${l.unlocked ? `<span class="ok">${CHECK} Earned</span>` : `<span>+${num(l.xp)} XP</span>`}</header>
          ${l.tasks.map(t => `<div class="nvb-task${t.done ? ' ok' : ''}"><div><span>${esc(t.text)}</span>${b.started || l.unlocked ? `<span class="n">${amount(Math.min(t.have, t.need))} / ${amount(t.need)}</span>` : ''}</div>${b.started && l === at && !l.unlocked ? bar(t.need ? t.have / t.need : 1) : ''}</div>`).join('')}</section>`).join('')}
        ${b.level ? `<button type="button" class="plgo${b.equipped ? ' on' : ''}" data-wear>${b.equipped ? 'Take it off my profile' : 'Wear it on my profile'}</button>` : ''}
        ${!b.started ? '<button type="button" class="plgo" data-start>Start quest</button>' : ''}
        ${b.started && !done && canWalk.length ? `<button type="button" class="plgo${b.level ? ' on' : ''}" data-walk>${canWalk.includes('walk') ? 'Start a walk or run' : 'Start a run'}</button>` : ''}
        <p class="pfnote">${b.started ? (done ? 'Every level is yours.' : isClub(b) ? 'Get a ticket to one of their events in LETSNAVI. When it is scanned at the door, it counts.' : canWalk.length ? 'Walks and runs count while LETSNAVI is open. For a place, tap Check in on its card.' : 'Go to a place that fits, open it on the map and tap Check in.') : isClub(b) ? 'Their events count from the moment you start the quest.' : 'Visits count from the moment you start the quest.'}</p>
        ${b.started && !b.level ? '<button type="button" class="nvw-link" data-stop>Stop this quest</button>' : ''}`;
    };
    L.body.addEventListener('click', async e => {
      const b = by(slug), t = e.target.closest('button'); if (!b || !t) return;
      if ('walk' in t.dataset) { walk(b.outing.includes('walk') ? 'walk' : 'run', redraw); return; }
      if ('start' in t.dataset) {
        if (!signedIn()) { needSignIn(); return; }
        t.disabled = true; const r = await api(`/api/badges/${slug}/start`, 'POST');
        if (!okS(r.status)) { t.disabled = false; said(detail(r, 'The quest did not start. Try again.')); return; }
        buzz('success'); said(`Quest on: ${b.title}.`); await redraw(); return;
      }
      if ('stop' in t.dataset) {
        const go = async () => { const r = await api(`/api/badges/${slug}/start`, 'DELETE'); if (!okS(r.status)) { said(detail(r, 'That did not go through. Try again.')); return; } said('Quest stopped.'); await redraw(); };
        if (S().menu) S().menu('Your progress on it starts over', [{ label: 'Stop this quest', danger: true, run: go }]); else go();
        return;
      }
      if ('wear' in t.dataset) { t.disabled = true; await wear(b); await redraw(); }
    });
    if (!page) await load(); if (L.live()) draw();
  }
  async function wear(b) {
    let list = b.equipped ? page.equipped.filter(s => s !== b.slug) : [...page.equipped, b.slug];
    // a full row gives up its oldest
    const out = list.length > page.max_equipped ? by(list[0]) : null; if (out) list = list.slice(1);
    const r = await api('/api/badges/equipped', 'PUT', { badges: list });
    if (!okS(r.status)) { said(detail(r, 'That did not save. Try again.')); return false; }
    buzz('success');
    said(b.equipped ? `${b.title} is off your profile.` : out ? `${b.title} is on your profile in place of ${out.title}.` : `${b.title} is on your profile.`);
    try { window.NAVI_PROFILE && NAVI_PROFILE.reload(); } catch (e) {}
    return true;
  }

  /* ================= A level earned ================= */
  let showing = false;
  function celebrate() {
    const list = page && page.unlocked || []; if (!list.length || showing || !signedIn()) return;
    showing = true; let i = 0;
    const el = document.createElement('div'); el.className = 'nvb-win'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Badge unlocked');
    const end = () => { el.remove(); showing = false; document.removeEventListener('keydown', key); page.unlocked = []; api('/api/badges/seen', 'POST'); };
    const step = () => { i += 1; if (i < list.length) draw(); else end(); };
    const key = e => { if (e.key === 'Escape') step(); };
    const draw = () => {
      const u = list[i], b = by(u.slug);
      el.innerHTML = `<div class="in">${medal(u.slug, u.level, u.level / page.level_names.length, 'big')}<h2>${esc(u.title)}</h2><p>${u.level === 1 ? 'Badge unlocked' : 'Level up'}: ${esc(u.level_name)}</p><div class="xp">+${num(u.xp)} XP</div>
        ${b && !b.equipped ? '<button type="button" class="plgo" data-wear>Wear it on my profile</button>' : ''}<button type="button" class="plgo ${b && !b.equipped ? 'on' : ''}" data-next>${i + 1 < list.length ? 'Next' : 'Done'}</button></div>`;
      el.querySelector('[data-next]').addEventListener('click', step);
      const w = el.querySelector('[data-wear]'); if (w) w.addEventListener('click', async () => { w.disabled = true; if (await wear(b)) { b.equipped = true; page.equipped = [...page.equipped, b.slug].slice(-page.max_equipped); step(); } else w.disabled = false; });
      buzz('success'); el.querySelector('button').focus();
    };
    document.addEventListener('keydown', key); document.body.appendChild(el); draw();
  }
  /* After a check-in or an outing: anything it finished is shown. */
  const earned = async () => { if (!signedIn()) return; const p = await load(true); if (p) celebrate(); };

  /* ================= Walks and runs ================= */
  let live = null; // { o: the outing, skew, queue, watch, view }
  const tracking = () => !!live;
  const SEND_EVERY = 8000, MOST = 300;
  const place = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 20000, maximumAge: 2000 }) : no(new Error('none')));
  /* The server times every step by its own clock, so a phone clock that is off is put right by the difference seen at the start. */
  const fixOf = (p, skew = 0) => ({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy_m: Math.min(100000, Math.max(0, p.coords.accuracy || 0)), at: new Date((p.timestamp > 1e12 ? p.timestamp : Date.now()) + skew).toISOString() });
  const noPlace = e => e && e.code === 1 ? 'Location is off for LETSNAVI. Turn it on in your settings to track a walk.' : 'Your location could not be found. Step outside and try again.';
  /* ---- the route: kept on this phone only */
  const NOW = 'atlas.walk', PAST = 'atlas.walks', OWNER = 'atlas.walks.of', KEEP = 20, POINTS = 1500;
  const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) || fb; } catch (e) { return fb; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const apart = (a, b) => { const k = Math.PI / 180, x = (b[0] - a[0]) * k * Math.cos((a[1] + b[1]) / 2 * k), y = (b[1] - a[1]) * k; return Math.hypot(x, y) * 6371000; };
  /* Every other point goes when there are too many; the ends stay. */
  const thin = (pts, most) => { while (pts.length > most) pts = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1); return pts; };
  function step(me, p) {
    if (!((p.coords.accuracy || 0) <= 50)) return;
    const at = [+p.coords.longitude.toFixed(5), +p.coords.latitude.toFixed(5)], last = me.route[me.route.length - 1];
    if (last && apart(last, at) < 6) return;
    me.route = thin([...me.route, at], POINTS); write(NOW, { id: me.o.id, pts: me.route }); if (me.draw) me.draw(me.route);
  }
  const past = () => { const l = read(PAST, []); return Array.isArray(l) ? l.filter(w => w && Array.isArray(w.pts)) : []; };
  const keep = (o, pts) => { if (pts.length > 1) write(PAST, [{ id: o.id, kind: o.kind, at: o.started_at, morning: o.morning, m: o.distance_m, s: o.duration_s, pts: thin(pts, 300) }, ...past().filter(w => w.id !== o.id)].slice(0, KEEP)); };
  /* The routes are one account's. When its session only runs out they wait here for the person's return; if someone else signs in on this
     phone instead, they are removed before the page that lists them is drawn. */
  async function owned() {
    const r = await api('/api/auth/me'), id = okS(r.status) && r.j && r.j.id; if (!id) return;
    if (read(OWNER, id) !== id) { write(NOW, null); write(PAST, null); }
    write(OWNER, id);
  }
  const ends = pts => pts.reduce((b, p) => [[Math.min(b[0][0], p[0]), Math.min(b[0][1], p[1])], [Math.max(b[1][0], p[0]), Math.max(b[1][1], p[1])]], [pts[0], pts[0]]);
  /* The line alone, where the map cannot draw. */
  function line(pts) {
    const [[w, s], [e, n]] = ends(pts), f = Math.cos((s + n) / 2 * Math.PI / 180), W = Math.max((e - w) * f, 1e-5), H = Math.max(n - s, 1e-5), k = Math.min(300 / W, 190 / H);
    const xy = pts.map(p => [(170 + ((p[0] - (w + e) / 2) * f) * k).toFixed(1), (115 - (p[1] - (s + n) / 2) * k).toFixed(1)]), z = xy[xy.length - 1];
    return `<svg viewBox="0 0 340 230" role="img" aria-label="Your route"><polyline points="${xy.map(p => p.join()).join(' ')}" fill="none" stroke="#ff1238" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${xy[0][0]}" cy="${xy[0][1]}" r="5" fill="#fff" stroke="#ff1238" stroke-width="2.5"/><circle cx="${z[0]}" cy="${z[1]}" r="7" fill="#ff1238"/></svg>`;
  }
  /* The route on the app's own map. `moving` keeps the last point in view; otherwise the whole route fits. Gives a function that draws it again. */
  function routeMap(box, pts, moving) {
    if (!box) return () => {};
    let m = null, up = false, dead = false;
    const shape = r => ({ type: 'FeatureCollection', features: [...(r.length > 1 ? [{ type: 'Feature', properties: { k: 'l' }, geometry: { type: 'LineString', coordinates: r } }, { type: 'Feature', properties: { k: 'a' }, geometry: { type: 'Point', coordinates: r[0] } }] : []), { type: 'Feature', properties: { k: 'z' }, geometry: { type: 'Point', coordinates: r[r.length - 1] } }] });
    const plain = r => { box.innerHTML = r.length > 1 ? line(r) : '<div class="wait">Your route shows here as you move</div>'; };
    const make = r => {
      try {
        box.innerHTML = '<div></div>';
        const view = moving ? { center: r[r.length - 1], zoom: 16 } : { bounds: ends(r), fitBoundsOptions: { padding: 36, maxZoom: 16.5 } };
        m = new maplibregl.Map({ container: box.firstChild, style: miniStyle(), attributionControl: { compact: true }, interactive: !moving, pitch: 0, ...view });
        m.on('load', () => {
          m.addSource('rt', { type: 'geojson', data: shape(pts) });
          const only = k => ['==', ['get', 'k'], k];
          m.addLayer({ id: 'rt-glow', type: 'line', source: 'rt', filter: only('l'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF1238', 'line-width': 12, 'line-opacity': .2, 'line-blur': 6 } });
          m.addLayer({ id: 'rt-line', type: 'line', source: 'rt', filter: only('l'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF1238', 'line-width': 4.5 } });
          m.addLayer({ id: 'rt-a', type: 'circle', source: 'rt', filter: only('a'), paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#FF1238', 'circle-stroke-width': 2.5 } });
          m.addLayer({ id: 'rt-z', type: 'circle', source: 'rt', filter: only('z'), paint: { 'circle-radius': 7, 'circle-color': '#FF1238', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
          up = true;
        });
      } catch (e) { m = null; dead = true; plain(r); }
    };
    const canMap = typeof maplibregl !== 'undefined' && typeof miniStyle === 'function';
    const draw = r => {
      if (!box.isConnected) { gone(); return; }
      pts = r; if (!r.length || dead || !canMap) { plain(r); return; }
      if (!m) { make(r); return; }
      if (!up) return; m.getSource('rt').setData(shape(r)); if (moving) m.easeTo({ center: r[r.length - 1], duration: 600 });
    };
    const gone = () => { if (m) { try { m.remove(); } catch (e) {} m = null; } dead = true; };
    draw(pts); draw.gone = gone; return draw;
  }
  function follow(o) {
    const skew = 0; live = { o, skew, queue: [], sending: false, lock: null };
    const me = live, kept = read(NOW, null); me.route = kept && kept.id === o.id && Array.isArray(kept.pts) ? kept.pts : [];
    me.watch = navigator.geolocation.watchPosition(p => { me.queue.push(fixOf(p, me.skew)); step(me, p); if (me.queue.length > MOST * 4) me.queue.splice(0, me.queue.length - MOST * 4); me.err = ''; }, e => { me.err = e && e.code === 1 ? noPlace(e) : ''; }, { enableHighAccuracy: true, timeout: 30000, maximumAge: 1000 });
    me.timer = setInterval(send, SEND_EVERY); awake();
  }
  async function awake() { try { if (live && navigator.wakeLock && document.visibilityState === 'visible') live.lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (live && document.visibilityState === 'visible') awake(); });
  async function send() {
    const me = live; if (!me || me.sending || !me.queue.length) return;
    me.sending = true; const part = me.queue.slice(0, MOST);
    const r = await api(`/api/outings/${me.o.id}/fixes`, 'POST', { fixes: part });
    me.sending = false;
    if (okS(r.status) && r.j) { me.queue.splice(0, part.length); me.o = r.j; me.offline = false; if (r.j.status !== 'active') stop(); }
    else if (r.status === 404 || r.status === 409) stop();
    else me.offline = true; // kept, and sent when there is a connection
  }
  function stop() {
    if (!live) return; if (live.draw && live.draw.gone) live.draw.gone(); clearInterval(live.timer); try { navigator.geolocation.clearWatch(live.watch); } catch (e) {} try { live.lock && live.lock.release(); } catch (e) {} live = null;
  }
  async function walk(kind = 'walk', after) {
    if (!signedIn()) { needSignIn(); return; }
    const L = pageOf('Walk or run'); if (!L) return; let tick = 0;
    const bye = L.el; const watchClose = () => { if (!bye.isConnected) { clearInterval(tick); if (after) after(); after = null; } };
    const ready = err => {
      const am = new Date().getHours() < 12 && new Date().getHours() >= 4;
      L.body.innerHTML = `<div class="nvb-top"><span class="nvb-med big off" style="color:var(--red,#ff1238)"><span class="ic">${SHOE.replace('width="18" height="18"', '')}</span></span><h3>${am ? 'Good morning' : 'Ready when you are'}</h3><p>${am ? 'Start now and this counts as a morning.' : 'A walk or run started before noon counts for morning badges.'}</p></div>
        <div class="plseg" role="group" aria-label="Walk or run" style="margin-top:16px"><button type="button" data-k="walk" aria-pressed="${kind === 'walk'}">Walk</button><button type="button" data-k="run" aria-pressed="${kind === 'run'}">Run</button></div>
        <button type="button" class="plgo" data-go>Start</button><p class="nvw-err" role="alert">${esc(err || '')}</p>
        <p class="pfnote">Keep LETSNAVI open with the screen on while you move. Your route stays on this phone; LETSNAVI keeps only the time and distance.</p>
        ${past().length ? `<h3 class="pfsec">Your routes</h3><div class="pfblock rows">${past().slice(0, 5).map(w => `<button type="button" class="pfgo" data-w="${esc(w.id)}"><span><b>${w.morning ? 'Morning ' : ''}${w.kind === 'run' ? 'run' : 'walk'}</b><small>${esc(new Date(w.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))}, ${clock(w.s)}</small></span><span class="v">${miles(w.m)} mi</span></button>`).join('')}</div>` : ''}`;
    };
    const run = () => {
      const o = live.o, began = new Date(o.started_at).getTime();
      L.body.innerHTML = `<div class="nvb-run"><div class="nvb-live"><i></i><span data-s></span></div><div class="d" data-d></div><div class="u">miles</div></div>
        <div class="nvb-map" data-map></div>
        <div class="nvw-stats" style="margin-top:14px;grid-template-columns:repeat(2,minmax(0,1fr))"><div><b data-t></b><span>Time</span></div><div><b data-p></b><span>Minutes a mile</span></div></div>
        <button type="button" class="plgo" data-end>Finish</button><button type="button" class="nvw-link" data-drop>Throw this away</button><p class="pfnote">Keep this open with the screen on. Your route stays on this phone.</p>`;
      live.draw = routeMap(L.body.querySelector('[data-map]'), live.route, true);
      const paint = () => {
        watchClose(); if (!L.live()) return;
        if (!live) { clearInterval(tick); ready('That outing ended.'); return; }
        const s = (Date.now() + live.skew - began) / 1000, d = live.o.distance_m;
        L.body.querySelector('[data-s]').textContent = live.err || (live.offline ? 'No connection. Your steps are kept and sent later' : `${live.o.kind === 'run' ? 'Running' : 'Walking'}${live.o.morning ? ', counts as a morning' : ''}`);
        L.body.querySelector('[data-d]').textContent = miles(d); L.body.querySelector('[data-t]').textContent = clock(s);
        L.body.querySelector('[data-p]').textContent = d > 160 ? clock(s / (d / 1609.344)) : '-';
      };
      clearInterval(tick); paint(); tick = setInterval(paint, 1000);
    };
    const finished = (o, pts) => {
      const good = o.status === 'counted' || o.status === 'held', what = o.kind === 'run' ? 'run' : 'walk';
      L.body.innerHTML = `<div class="nvb-run"><div class="nvb-live"><span>${good ? `${o.morning ? 'Morning ' : ''}${what} saved`.replace(/^./, c => c.toUpperCase()) : 'This one does not count'}</span></div><div class="d">${miles(o.distance_m)}</div><div class="u">miles in ${clock(o.duration_s)}</div></div>
        ${pts.length > 1 ? '<div class="nvb-map" data-map></div>' : ''}<div data-near></div>${o.note ? `<p class="pfnote" style="text-align:center">${esc(o.note)}</p>` : ''}<button type="button" class="plgo" data-done>Done</button>`;
      if (pts.length > 1) routeMap(L.body.querySelector('[data-map]'), pts);
      if (!good) return;
      earned().then(() => {
        const box = L.live() && L.body.querySelector('[data-near]'); if (!box || !page) return;
        const near = page.badges.filter(b => b.started && b.level < b.levels.length && (b.outing || []).includes(o.kind)).slice(0, 3);
        box.innerHTML = near.length ? `<h3 class="pfsec">Closer to</h3><div class="pfblock">${near.map(b => { const l = next(b), t = l.tasks.find(x => !x.done) || l.tasks[0]; return `<div class="nvb-q" style="cursor:default">${medal(b.slug, b.level, round(b), 'sm')}<div><b>${esc(b.title)}, ${esc(l.name)}</b><small>${amount(t.have)} of ${amount(t.need)} ${esc(t.unit)}</small>${bar(share(l))}</div></div>`; }).join('')}</div>` : '<p class="pfnote" style="text-align:center">Start a walking or running quest and your next one counts for it.</p>';
      });
    };
    L.body.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.k) { kind = t.dataset.k; L.body.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-pressed', x === t)); return; }
      if ('done' in t.dataset) { L.close(); watchClose(); return; }
      if (t.dataset.w) { route(past().find(w => w.id === t.dataset.w), () => { if (L.live() && !live) ready(); }); return; }
      if ('go' in t.dataset) {
        t.disabled = true; t.textContent = 'Finding where you are…';
        let p; try { p = await place(); } catch (x) { if (L.live()) ready(noPlace(x)); return; }
        const r = await api('/api/outings', 'POST', { kind, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago', fix: fixOf(p) });
        if (!okS(r.status) || !r.j) { if (r.status === 401) { L.close(); needSignIn(); return; } if (L.live()) ready(detail(r, 'That did not start. Try again.')); return; }
        follow(r.j); step(live, p); live.skew = new Date(r.j.started_at).getTime() - Date.now(); if (Math.abs(live.skew) < 5000) live.skew = 0;
        buzz('success'); if (L.live()) run(); return;
      }
      if ('end' in t.dataset) {
        if (!live) return; t.disabled = true; t.textContent = 'Saving…';
        while (live && live.queue.length > MOST) { const was = live.queue.length; await send(); if (live && live.queue.length === was) break; }
        if (!live) return;
        const r = await api(`/api/outings/${live.o.id}/finish`, 'POST', { fixes: live.queue.slice(0, MOST) });
        if (!okS(r.status) || !r.j) { t.disabled = false; t.textContent = 'Finish'; said(detail(r, 'That did not save. Your walk is still here; try again.')); return; }
        const pts = live.route; clearInterval(tick); stop(); write(NOW, null); if (r.j.status === 'counted' || r.j.status === 'held') keep(r.j, pts); buzz('success'); finished(r.j, pts); return;
      }
      if ('drop' in t.dataset) {
        const go = async () => { if (!live) return; const id = live.o.id; stop(); write(NOW, null); clearInterval(tick); await api(`/api/outings/${id}`, 'DELETE'); if (L.live()) ready(); };
        if (S().menu) S().menu('This walk will not count', [{ label: 'Throw it away', danger: true, run: go }]); else go();
      }
    });
    L.el.querySelector('[data-back]').addEventListener('click', () => setTimeout(watchClose, 0));
    if (live) { run(); return; }
    const [r] = await Promise.all([api('/api/outings'), owned()]); if (!L.live()) return;
    if (okS(r.status) && r.j && r.j.active) { follow(r.j.active); run(); } else ready(); // the page was closed midway: carry on
  }

  /* A past route, from this phone. */
  function route(w, after) {
    const L = w && pageOf('Your route'); if (!L) return;
    L.body.innerHTML = `<div class="nvb-run" style="padding-top:14px"><div class="d">${miles(w.m)}</div><div class="u">miles in ${clock(w.s)}</div></div><div class="nvb-map" data-map style="height:360px"></div>
      <p class="pfnote">Only you can see this. It is kept on this phone and goes when you sign out.</p><button type="button" class="nvw-link" data-del>Delete this route</button>`;
    routeMap(L.body.querySelector('[data-map]'), w.pts);
    L.body.querySelector('[data-del]').addEventListener('click', () => { write(PAST, past().filter(x => x.id !== w.id)); said('Route deleted. The distance still counts.'); L.close(); after(); });
  }

  /* ================= Boards ================= */
  const MASK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a7 7 0 0 0-7 7v10l2.4-1.8L9.7 20l2.3-1.8 2.3 1.8 2.3-1.8L19 20V10a7 7 0 0 0-7-7z"/><path d="M9.5 10.5h.01M14.5 10.5h.01"/></svg>';
  const face = (x, cls = '') => { const p = x.person, n = p && (p.display_name || p.username) || '?'; return `<span class="nvb-mask ${cls}">${p ? (p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(n.charAt(0).toUpperCase())) : MASK}</span>`; };
  const nameOf = x => x.person ? (x.person.display_name || x.person.username) : x.name;
  let board = 'all', here = true, want = [];
  async function boards() {
    if (!signedIn()) { needSignIn(); return; }
    const L = pageOf('Leaderboards'); if (!L) return; let seq = 0, rows = [];
    await load(); if (!L.live()) return;
    if (!page) { failed(L, () => { L.close(); boards(); }); return; }
    const m = market(), cats = [['all', 'All badges'], ['places', 'Places'], ...page.categories.map(c => [c.key, c.name.split(/,| &/)[0]])];
    L.body.innerHTML = `<div class="nvb-tabs" role="tablist" aria-label="Board">${cats.map(([k, n]) => `<button type="button" role="tab" class="nvb-chip" data-c="${k}">${esc(n)}</button>`).join('')}</div>
      <div class="plseg" role="group" aria-label="Where"><button type="button" data-h="1">${esc(cityName(m))}</button><button type="button" data-h="0">Everywhere</button></div>
      <div class="nvb-tabs" data-want></div><div data-list></div>`;
    const list = L.body.querySelector('[data-list]');
    const top = () => {
      L.body.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-selected', b.dataset.c === board));
      L.body.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.h === '1') === here));
      L.body.querySelector('[data-want]').innerHTML = `<button type="button" class="nvb-chip" data-pick>${want.length ? 'Change badges' : 'Find people by badge'}</button>${want.map(s => `<button type="button" class="nvb-chip" aria-pressed="true" data-off="${esc(s)}" aria-label="Remove ${esc((by(s) || {}).title)}">${esc((by(s) || {}).title)} ×</button>`).join('')}`;
    };
    const row = x => `<button type="button" class="nvb-row${x.is_me ? ' me' : ''}${x.rank === 1 ? ' t1' : ''}" data-r="${esc(x.token)}"><span class="rk">#${num(x.rank)}</span>${face(x)}<span class="who"><b>${esc(nameOf(x))}${x.is_me ? ' (you)' : ''}</b><small>${num(x.badge_count)} ${x.badge_count === 1 ? 'badge' : 'badges'}${x.relation === 'requested' ? ', request sent' : ''}</small>${pills(x.badges.slice(0, 3))}</span><span class="x">${board === 'places' ? `${num(x.places)} ${x.places === 1 ? 'place' : 'places'}` : `${num(x.xp)} XP`}</span></button>`;
    const draw = async () => {
      top(); const mine = ++seq; if (!rows.length) list.innerHTML = '<div class="nvs-empty">Loading…</div>';
      const r = await api(`/api/boards?category=${board}${here ? `&market=${encodeURIComponent(m)}` : ''}${want.map(s => `&badge=${encodeURIComponent(s)}`).join('')}`);
      if (mine !== seq || !L.live()) return;
      if (!okS(r.status) || !r.j) { list.innerHTML = `<div class="nvs-empty">${esc(detail(r, 'The board did not load. Try again.'))}</div>`; return; }
      rows = r.j.entries; const me = r.j.me;
      list.innerHTML = `${rows.length ? `<div class="pfblock" style="margin-top:12px">${rows.map(row).join('')}</div>` : `<div class="nvs-empty"><b>No one here yet</b>${want.length ? 'No one holds all of those badges here. Take one off or look everywhere.' : 'Finish a quest to be the first.'}</div>`}
        ${me && !rows.some(x => x.is_me) ? `<h3 class="pfsec">You</h3><div class="pfblock">${row(me)}</div>` : ''}
        ${board === 'places' && NAVI_WALLET.cityBoard ? '<button type="button" class="nvw-link" data-month>See this month’s explorers</button>' : ''}
        <p class="pfnote">People stay anonymous until they accept your request or choose to be named. Yours is the same: change it in Settings, Leaderboard.</p>`;
      if (me && !rows.some(x => x.is_me)) rows = [...rows, me];
    };
    L.body.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.c) { board = t.dataset.c; rows = []; draw(); t.scrollIntoView({ block: 'nearest', inline: 'center' }); return; }
      if (t.dataset.h) { here = t.dataset.h === '1'; rows = []; draw(); return; }
      if (t.dataset.off) { want = want.filter(s => s !== t.dataset.off); rows = []; draw(); return; }
      if ('month' in t.dataset) { NAVI_WALLET.cityBoard(); return; }
      if ('pick' in t.dataset) { pick(() => { rows = []; draw(); }); return; }
      if (t.dataset.r) { const x = rows.find(y => y.token === t.dataset.r); if (x) someone(x, draw); }
    });
    draw();
  }
  /* The badges to look for: "morning walks, a pet and ramen". */
  const MOST_WANTED = 5;
  function pick(after) {
    const L = pageOf('Find people by badge'); if (!L) return; let mine = [...want];
    L.body.innerHTML = '<p class="pfnote">Pick up to 5. You see people who earned all of them.</p><input class="nvb-search" type="search" placeholder="Try dogs, morning, asian" aria-label="Search badges" autocomplete="off"><div class="nvb-tabs" style="flex-wrap:wrap" data-l></div><button type="button" class="plgo" data-show style="position:sticky;bottom:14px"></button>';
    const q = L.body.querySelector('input'), box = L.body.querySelector('[data-l]'), go = L.body.querySelector('[data-show]');
    const draw = () => {
      const hit = page.badges.filter(b => !isClub(b) && matches(b, q.value.trim())), on = page.badges.filter(b => mine.includes(b.slug));
      box.innerHTML = [...on, ...hit.filter(b => !mine.includes(b.slug))].map(b => `<button type="button" class="nvb-chip" data-b="${esc(b.slug)}" aria-pressed="${mine.includes(b.slug)}">${esc(b.title)}</button>`).join('') || '<div class="nvs-empty">No badge matches that.</div>';
      go.textContent = mine.length ? `Show people with ${mine.length === 1 ? 'this badge' : `these ${mine.length} badges`}` : 'Show everyone';
    };
    q.addEventListener('input', draw); draw();
    box.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; const s = b.dataset.b;
      if (mine.includes(s)) mine = mine.filter(x => x !== s); else if (mine.length >= MOST_WANTED) { said('Five badges at most.'); return; } else mine.push(s);
      draw(); });
    go.addEventListener('click', () => { want = mine; L.close(); after(); });
  }
  /* A row: a named person opens their profile; an anonymous one opens their badges and a request. */
  function someone(x, after) {
    if (x.person && !x.is_me) { window.NAVI_PEOPLE && NAVI_PEOPLE.open(x.person); return; }
    const L = pageOf(x.is_me ? 'You on the board' : x.name); if (!L) return;
    const draw = () => {
      L.body.innerHTML = `<div class="nvb-top">${face(x, 'big')}<h3>${esc(nameOf(x))}</h3><p>${x.is_me ? (x.person ? 'Everyone sees your name here.' : 'This is what others see. Your name is hidden.') : 'This person has not shared their name.'}</p></div>
        <div class="nvw-stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><b>${num(x.xp)}</b><span>XP on this board</span></div><div><b>${num(x.badge_count)}</b><span>${x.badge_count === 1 ? 'Badge' : 'Badges'} earned</span></div></div>
        ${x.badges.length ? `<h3 class="pfsec">Top badges</h3><div class="nvb-grid">${x.badges.map(b => `<div class="nvb-tile" style="cursor:default">${medal(b.slug, b.level, b.level / 3)}<b>${esc(b.title)}</b><small class="go">${esc(b.level_name)}</small></div>`).join('')}</div>` : ''}
        ${x.is_me ? '<button type="button" class="plgo on" data-set>Change who sees my name</button>'
          : `<button type="button" class="plgo${x.relation === 'requested' ? ' on' : ''}" data-ask>${x.relation === 'requested' ? 'Requested' : 'Request to follow'}</button><p class="pfnote">${x.relation === 'requested' ? 'If they accept, you see who they are and can message them. You are not told if they say no. Tap Requested to take it back.' : 'They see your name and choose. You see theirs only if they accept.'}</p>`}`;
    };
    draw();
    L.body.addEventListener('click', async e => {
      if (e.target.closest('[data-set]')) { window.NAVI_SETTINGS && NAVI_SETTINGS.board && NAVI_SETTINGS.board(); return; }
      const b = e.target.closest('[data-ask]'); if (!b) return; b.disabled = true;
      const off = x.relation === 'requested', r = await api(`/api/boards/${encodeURIComponent(x.token)}/follow`, off ? 'DELETE' : 'PUT');
      if (r.status === 409) { said('Choose a username first.'); try { NAVI_SETTINGS.username(); } catch (err) {} }
      else if (!okS(r.status)) said(r.status === 404 ? 'This person is no longer on the board.' : detail(r, 'That did not go through. Try again.'));
      else { x.relation = off ? 'none' : r.j.relation; if (!off && r.j.person) x.person = r.j.person; buzz('success'); said(off ? 'Request taken back.' : x.person ? `You follow @${x.person.username}.` : 'Request sent.'); if (after) after(); if (x.person) { L.close(); NAVI_PEOPLE.open(x.person); return; } }
      if (L.live()) draw();
    });
  }

  /* ================= On a profile ================= */
  /* `mine`: tapping one opens its quest, and an empty row says how to fill it. */
  function worn(list, mine) {
    const items = (list || []).map(b => mine ? `<button type="button" data-badge="${esc(b.slug)}">${pill(b)}</button>` : pill(b)).join('');
    return items || mine ? `<div class="nvb-worn">${items}${mine && (list || []).length < 3 ? `<button type="button" class="add" data-badges>${(list || []).length ? 'Add a badge' : 'Earn your first badge'}</button>` : ''}</div>` : '';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.nvb-worn [data-badge],.nvb-worn [data-badges]'); if (!b) return;
    if (b.dataset.badge) load().then(() => badge(b.dataset.badge)); else open();
  });
  window.addEventListener('navi:auth', e => {
    page = null; asked = null; clubs = []; stop();
    const ranOut = !!(e && e.detail && e.detail.why === 'expired' && read(OWNER, null)); // auth_state.js keeps the person's other things then too
    if (!signedIn() && !ranOut) for (const k of [NOW, PAST, OWNER]) write(k, null);
  });

  window.NAVI_BADGES = { open, badge, walk, boards, worn, earned, refresh: () => load(true), tracking };
})();
