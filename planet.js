/* Your little planet (Ammar, 24 Dec 2026: "Build your little planet and postcards next"). Every new place a person checks in at puts
   one building on their planet. The number is the server's own places_explored (GET /api/points, read through wallet.js, so it is one
   request for the whole page), counted across every city. Nothing is kept on the device.
   - Profile: a card under the name. A tap opens the planet's page.
   - After a first check-in at a place (wallet.js), its building pops up.
   NAVI_PLANET.svg(n, opts) draws it; line(n) says it in words; art(n) is the drawing alone, for a postcard. */
(function (root) {
  'use strict';
  const SPOTS = 24, FLOORS = 3, FULL = SPOTS * (FLOORS + 1), STEP = 360 / (SPOTS + 1), C = 170, R = 84;
  const count = n => Math.max(0, Math.floor(+n || 0));
  // spot 1 is right of the person, 2 left, 3 right again: the city grows outward from where they stand
  const angle = spot => Math.ceil(spot / 2) * STEP * (spot % 2 ? 1 : -1);
  // the first 24 places each put up a building; after that each new place adds a floor, going round again
  const floorsOf = (spot, n) => { const t = Math.min(count(n), FULL); return t < spot ? -1 : Math.floor((t - spot) / SPOTS); };
  const newest = n => { const t = count(n); return !t || t > FULL ? 0 : (t - 1) % SPOTS + 1; };
  function drawing(n, o) {
    const K = root.NAVI_FOLK.kit, at = (deg, s, inner, cls) => `<g transform="rotate(${Math.round(deg * 10) / 10} ${C} ${C}) translate(${C} ${C - R}) scale(${s})"><g class="${cls || ''}">${inner}</g></g>`;
    let city = ''; const pop = o.pop ? newest(n) : 0;
    for (let s = 1; s <= SPOTS; s++) {
      const f = floorsOf(s, n);
      city += f < 0 ? at(angle(s), 1, '<rect class="nvpl-spot" x="-6" y="-3" width="12" height="4" rx="2"/>') : at(angle(s), 0.6, K.house(s, f), s === pop ? 'nvpl-new' : '');
    }
    return `<g class="${o.walk ? 'nvpl-spin' : ''}"><g>${city}</g><circle class="nvp-land" cx="${C}" cy="${C}" r="${R}"/><g class="nvpl-hill"><circle cx="140" cy="150" r="17"/><circle cx="202" cy="190" r="24"/><circle cx="158" cy="214" r="11"/></g></g>` +
      at(0, 0.4, `<g class="nvp-halo">${K.person(K.cast[2], o.walk ? 'walk' : count(n) ? 'wave' : 'look')}</g>`);
  }
  const svg = (n, o = {}) => { const w = o.width || 320; return `<span class="nvfolk nvpl" aria-hidden="true" style="width:${w}px"><svg viewBox="0 0 340 340" width="${w}" height="${w}" focusable="false">${drawing(n, o)}</svg></span>`; };
  const places = n => `${count(n).toLocaleString('en-US')} ${count(n) === 1 ? 'place' : 'places'} explored.`;
  function line(n) {
    const t = count(n), left = SPOTS - t;
    if (!t) return 'Check in at a place to put up your first building.';
    if (left > 0) return `${places(t)} ${left} ${left === 1 ? 'spot' : 'spots'} left to fill.`;
    return `${places(t)} ${t < FULL ? 'Each new place adds a floor.' : 'Your planet is full.'}`;
  }
  root.NAVI_PLANET = { svg, line, art: n => drawing(n, {}), floorsOf, newest, SPOTS, FULL };
  if (!root.document) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = () => window.NAVI_WALLET || {}, signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const good = r => !!(r && r.status >= 200 && r.status < 300 && r.j && r.j.places_explored != null);
  const css = document.createElement('style');
  css.textContent = `.nvpl{margin:0 auto}.nvpl-spot{fill:#8b8ea6;opacity:.45}.nvpl-hill{fill:#fff;opacity:.1}
  .nvpl-spin{transform-origin:${C}px ${C}px;animation:nvplspin 70s linear infinite}@keyframes nvplspin{to{transform:rotate(-360deg)}}
  .nvpl-new{transform-origin:0 0;animation:nvplpop .7s .35s cubic-bezier(.3,1.5,.5,1) both}@keyframes nvplpop{from{transform:scaleY(0)}to{transform:none}}
  .pfsplanet{display:flex;align-items:center;gap:14px;width:100%;margin:14px 0 0;padding:10px 16px 10px 10px;border:1px solid #141417;border-radius:16px;background:#09090b;color:inherit;font:inherit;text-align:left;cursor:pointer}
  .pfsplanet[hidden]{display:none}.pfsplanet .nvpl{flex:none;margin:0}.pfsplanet>span:last-child{flex:1;min-width:0}
  .pfsplanet b{display:block;font-size:15px;font-weight:700;color:#fff}.pfsplanet small{display:block;margin-top:4px;font-size:13px;line-height:1.4;color:var(--muted,#9b9ba1)}
  .nvpl-page{text-align:center;padding-top:8px}.nvpl-page .nvpl{max-width:100%}.nvpl-page h3:not(.pfsec){margin:14px 0 4px;font-size:20px;font-weight:700;color:#fff}.nvpl-page>p{margin:0;font-size:14px;line-height:1.45;color:var(--muted,#9b9ba1)}
  .nvpl-page .pfsec,.nvpl-page .pfblock{text-align:left}
  html[data-theme=light] .pfsplanet{background:#fff;border-color:#e4e5ea}html[data-theme=light] .pfsplanet b,html[data-theme=light] .nvpl-page h3:not(.pfsec){color:#111216}
  @media (prefers-reduced-motion:reduce){.nvpl-spin,.nvpl-new{animation:none}}`;
  document.head.appendChild(css);

  /* The latest different places, from the account's own recent XP. */
  function latest(p) { const seen = new Set(); return (p.recent || []).filter(e => e.place_name && e.delta > 0 && !seen.has(e.place_id || e.place_name) && seen.add(e.place_id || e.place_name)).slice(0, 5); }
  async function open() {
    if (!signedIn()) { const s = window.NAVI_SOCIAL; if (s && s.needSignIn) s.needSignIn(); return; }
    if (!W().page) return;
    const L = W().page('Your little planet'), r = await W().points(); if (!L.live()) return;
    if (!good(r)) {
      L.body.innerHTML = '<div class="nvs-empty"><b>Your planet did not load</b>Check your connection and try again.</div><button type="button" class="plgo" data-again>Try again</button>';
      L.body.querySelector('[data-again]').addEventListener('click', () => { L.close(); open(); }); return;
    }
    const p = r.j, n = p.places_explored, next = (p.badges || []).find(b => !b.earned), left = next ? next.places_required - n : 0, list = latest(p);
    L.body.innerHTML = `<div class="nvpl-page">${svg(n, { walk: true, width: 320 })}<h3>${n ? esc(places(n).slice(0, -1)) : 'Your planet is ready'}</h3>
      <p>${esc(n ? line(n).slice(places(n).length + 1) : line(0))}${next && left > 0 ? ` ${left} more to earn ${esc(next.title)}.` : ''}</p>
      <button type="button" class="plgo" data-find>Find a new place</button>${n ? '<button type="button" class="plgo ghost" style="margin-top:10px" data-send>Send as a postcard</button>' : ''}<button type="button" class="plgo ghost" style="margin-top:10px" data-pass>City passport</button>
      ${list.length ? `<h3 class="pfsec">Latest places</h3><div class="pfblock">${list.map(e => `<div class="pfrow"><span>${esc(e.place_name)}</span></div>`).join('')}</div>` : ''}</div>`;
    L.body.querySelector('[data-find]').addEventListener('click', () => { document.querySelectorAll('body>.nvs-layer').forEach(x => { const b = x.querySelector('[data-back]'); if (b) b.click(); }); try { openTab('explore'); } catch (e) {} });
    L.body.querySelector('[data-pass]').addEventListener('click', () => window.NAVI_PASSPORT && NAVI_PASSPORT.open());
    const send = L.body.querySelector('[data-send]'); if (send) send.addEventListener('click', () => window.NAVI_POSTCARD && NAVI_POSTCARD.planet(n));
  }
  let turn = 0;
  async function card() {
    const at = document.getElementById('pfsAct'); if (!at) return;
    let b = document.getElementById('pfsPlanet');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'pfsPlanet'; b.className = 'pfsplanet'; b.hidden = true; b.addEventListener('click', open); at.after(b); }
    const mine = ++turn; if (!signedIn() || !W().points) { b.hidden = true; return; }
    const r = await W().points(); if (mine !== turn) return;
    if (!good(r)) { if (r && r.status === 401) b.hidden = true; return; } // a failed read keeps what is shown
    b.innerHTML = `${svg(r.j.places_explored, { width: 104 })}<span><b>Your little planet</b><small>${esc(line(r.j.places_explored))}</small></span>`; b.hidden = false;
  }
  if (window.PAGES) { const pr = PAGES.profile; PAGES.profile = function () { const r = pr ? pr.apply(this, arguments) : undefined; card(); return r; }; }
  window.addEventListener('navi:auth', () => { const b = document.getElementById('pfsPlanet'); if (b) { b.hidden = true; b.innerHTML = ''; } card(); });
  Object.assign(root.NAVI_PLANET, { open, refresh: card,
    /* After a first visit: the planet with its new building, put into `box`. */
    async grew(box, name) {
      const r = W().points && await W().points(); if (!good(r) || !box.isConnected) return;
      const n = r.j.places_explored; box.innerHTML = `${svg(n, { pop: true, width: 220 })}<p>${esc(n > FULL ? places(n) : `${name} ${n > SPOTS ? 'added a floor to' : 'joined'} your planet. ${line(n)}`)}</p>`;
    } });
})(typeof window === 'undefined' ? globalThis : window);
