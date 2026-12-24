/* City passport (Ammar, 24 Dec 2026: "Build one tap tonight and city passport next"). Each neighborhood a person checks in at earns a
   stamp; nine make a page. No shop, nothing to buy.
   - The neighborhoods are the city's own (GET /api/plans/areas), the ones with the most places first, and the suburbs over 30 km out after them.
   - A stamp comes from a check-in the server counted: the account's latest XP (GET /api/points gives the last 20 rows), each place read
     once (GET /api/places/{id}). Stamps already earned are kept on this phone (atlas.passport), and cleared on sign-out with the rest of
     the account's things (auth_state.js). A new phone therefore starts from the latest check-ins; the page says so. */
(function (root) {
  'use strict';
  const PAGE = 9, INKS = ['#ffd36e', '#8fd8c4', '#a9c4ff', '#ffbf86', '#c9b6f2', '#9fe0a8'], TILT = [-8, 6, -4, 9, -6, 5, -9, 4, 7];
  const plain = s => String(s || '').toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  /* The neighborhood a place is in: by its own name for it, else the nearest center close enough to be true. null when neither. */
  function areaOf(place, areas) {
    const n = plain(place.neighborhood), named = n && areas.find(a => plain(a.label) === n); if (named) return named;
    if (place.latitude == null || place.longitude == null) return null;
    let best = null, bd = Infinity; for (const a of areas) { const d = km(place.latitude, place.longitude, a.latitude, a.longitude); if (d < bd) { bd = d; best = a; } }
    return best && bd <= (best.kind === 'city' ? 6 : 2.5) ? best : null;
  }
  /* The map data names some neighborhoods twice, or a block inside another ("Audobon Place", "Audubon Place"): of centers under 0.7 km
     apart only the busiest stays, or a page could never be finished. The server's order is busiest first. */
  const apart = areas => areas.reduce((kept, a) => (kept.some(k => km(k.latitude, k.longitude, a.latitude, a.longitude) < 0.7) ? kept : [...kept, a]), []);
  const inOrder = (areas, lat, lon) => { const near = a => km(lat, lon, a.latitude, a.longitude) <= 30, all = apart(areas); return [...all.filter(near), ...all.filter(a => !near(a))]; };
  /* The pages to show: every page with a stamp, and when none of those is open, the next one. */
  function pagesOf(areas, stamps) {
    const all = []; for (let i = 0; i < areas.length; i += PAGE) { const list = areas.slice(i, i + PAGE), got = list.filter(a => stamps[a.id]).length; all.push({ n: i / PAGE + 1, list, got, full: got === list.length }); }
    const next = all.some(p => p.got && !p.full) ? null : all.find(p => !p.full); return all.filter(p => p.got || p === next);
  }
  root.NAVI_PASSPORT = { areaOf, inOrder, pagesOf, PAGE };
  if (!root.document) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = () => window.NAVI_WALLET || {}, KEY = 'atlas.passport', signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const read = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.stamps && j.seen) return j; } catch (e) {} return { stamps: {}, seen: {}, party: {} }; };
  const keep = b => { try { if (signedIn()) localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} };
  const css = document.createElement('style');
  css.textContent = `.nvpp{text-align:center;padding-top:8px}.nvpp h3{margin:18px 0 2px;font-size:20px;font-weight:700;color:#fff}.nvpp p{margin:0;font-size:14px;line-height:1.45;color:var(--muted,#9b9ba1)}
  .nvpp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;max-width:360px;margin:16px auto 22px;padding:0;list-style:none}
  .nvpp-grid li{display:grid;place-items:center;align-content:center;aspect-ratio:1;padding:8px;box-sizing:border-box;border-radius:50%;border:1.5px dashed #3a3d47;font-size:12px;font-weight:600;line-height:1.2;color:var(--muted,#9b9ba1);overflow-wrap:anywhere}
  .nvpp-grid li.on{border:0;color:#1e1b2e;font-weight:700;box-shadow:inset 0 0 0 4px rgba(30,27,46,.25)}.nvpp-grid li.on small{font-size:11px;font-weight:500}
  .nvpp-cities{display:flex;gap:8px;overflow-x:auto;padding:4px 0}.nvpp-cities button{flex:none;height:44px;padding:0 16px;border-radius:999px;border:1px solid #26262b;background:none;color:var(--muted,#9b9ba1);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
  .nvpp-cities button[aria-pressed=true]{background:#fff;color:#111216}.nvpp-party{position:relative}.nvpp-party i{position:absolute;top:-10px;width:7px;height:11px;border-radius:2px;opacity:0;animation:nvppfall 2.4s ease-in 2 both}
  @keyframes nvppfall{10%{opacity:1}to{transform:translateY(190px) rotate(540deg);opacity:0}}
  html[data-theme=light] .nvpp h3{color:#111216}html[data-theme=light] .nvpp-grid li:not(.on){border-color:#b9bbc6}html[data-theme=light] .nvpp-cities button{border-color:#d6d7dd}html[data-theme=light] .nvpp-cities button[aria-pressed=true]{background:#111216;color:#fff}
  @media (prefers-reduced-motion:reduce){.nvpp-party i{display:none}}`;
  document.head.appendChild(css);

  const asked = new Map();
  const ask = path => { if (!asked.has(path)) asked.set(path, fetch(path, { credentials: 'same-origin' }).then(async r => ({ status: r.status, j: r.ok ? await r.json() : null }), () => ({ status: 0 })).then(r => { if (!r.j && r.status !== 404) asked.delete(path); return r; })); return asked.get(path); };
  async function areasIn(m) { const mk = MARKETS.find(r => r[0] === m), r = await ask(`/api/plans/areas?market=${encodeURIComponent(m)}`); return r.j && Array.isArray(r.j.areas) && mk ? inOrder(r.j.areas, mk[2], mk[3]) : null; }
  function marketOf(p) { let b = null, bd = 120; for (const r of MARKETS) { const d = km(p.latitude, p.longitude, r[2], r[3]); if (d < bd) { bd = d; b = r[0]; } } return b; }
  /* Reads the places not read before and adds their stamps. Gives the stamps that are new, or null when the account did not load. */
  let busy = null;
  const collect = () => busy || (busy = (async () => {
    const r = W().points && await W().points(); if (!r || !(r.status >= 200 && r.status < 300) || !r.j) return null;
    const b = read(), fresh = [], rows = new Map(); (r.j.recent || []).forEach(e => { if (e.place_id && e.checkin_id && e.delta > 0 && !b.seen[e.place_id]) rows.set(e.place_id, e.created_at); });
    await Promise.all([...rows].map(async ([id, at]) => {
      const p = await ask('/api/places/' + encodeURIComponent(id)); if (p.status === 404) { b.seen[id] = 1; return; } if (!p.j || p.j.latitude == null) return;
      const m = marketOf(p.j), areas = m && await areasIn(m); if (m && !areas) return; // not read yet: tried again next time
      b.seen[id] = 1; const a = m && areaOf(p.j, areas); if (!a) return;
      const mine = b.stamps[m] || (b.stamps[m] = {}); if (!mine[a.id]) { mine[a.id] = { l: a.label, at }; fresh.push({ m, label: a.label, place: id }); }
    }));
    keep(b); return fresh;
  })().finally(() => { busy = null; }));

  const name = m => { try { return title(nice(m)); } catch (e) { return m; } };
  const day = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  async function open(city) {
    if (!signedIn()) { const s = window.NAVI_SOCIAL; if (s && s.needSignIn) s.needSignIn(); return; }
    if (!W().page) return;
    const L = W().page('City passport'), got = await collect(); if (!L.live()) return;
    const again = () => { L.body.innerHTML = '<div class="nvs-empty"><b>Your passport did not load</b>Check your connection and try again.</div><button type="button" class="plgo" data-again>Try again</button>'; L.body.querySelector('[data-again]').addEventListener('click', () => { L.close(); open(city); }); };
    if (!got) { again(); return; }
    async function show(m) {
      const areas = await areasIn(m); if (!L.live()) return; if (!areas) { again(); return; }
      const b = read(), mine = b.stamps[m] || {}, pages = pagesOf(areas, mine), n = areas.filter(a => mine[a.id]).length, cities = [...new Set([cityOf(), ...Object.keys(b.stamps)])];
      const done = pages.filter(p => p.full), party = done.find(p => !((b.party || {})[m] || []).includes(p.n));
      if (party) { b.party = b.party || {}; b.party[m] = done.map(p => p.n); keep(b); }
      L.body.innerHTML = `<div class="nvpp">${cities.length > 1 ? `<div class="nvpp-cities">${cities.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === m}">${esc(name(c))}</button>`).join('')}</div>` : ''}
        <div class="nvpp-party">${NAVI_FOLK.html(done.length ? 'party' : n ? 'photos' : 'look')}${party ? [...Array(18)].map((_, i) => `<i style="left:${4 + (i * 37) % 92}%;background:${INKS[i % 6]};animation-delay:${(i % 7) * 0.18}s"></i>`).join('') : ''}</div>
        ${pages.map(p => `<h3>${esc(name(m))}, page ${p.n}</h3><p>${p.full ? 'Page complete. You know this part of town.' : `${p.got} of ${p.list.length} neighborhoods.${p.got ? '' : ' Check in at a place in any of them for your first stamp.'}`}</p>
          <ul class="nvpp-grid">${p.list.map((a, i) => mine[a.id] ? `<li class="on" style="background:${INKS[i % 6]};transform:rotate(${TILT[i]}deg)">${esc(a.label)}<small>${esc(day(mine[a.id].at))}</small></li>` : `<li>${esc(a.label)}</li>`).join('')}</ul>`).join('') || '<p>This city has no neighborhoods to stamp yet.</p>'}
        <button type="button" class="plgo" data-find>Find a new place</button><p style="margin-top:14px">Stamps are kept on this phone. A new phone starts from your latest check-ins.</p></div>`;
      L.body.querySelectorAll('[data-c]').forEach(c => c.addEventListener('click', () => show(c.dataset.c)));
      L.body.querySelector('[data-find]').addEventListener('click', () => { document.querySelectorAll('body>.nvs-layer').forEach(x => { const k = x.querySelector('[data-back]'); if (k) k.click(); }); try { openTab('explore'); } catch (e) {} });
    }
    await show(city || cityOf());
  }
  Object.assign(root.NAVI_PASSPORT, { open, collect,
    /* After a check-in: says so in `box` when that place earned a new stamp. */
    async stamped(box, id) { const f = await collect(), s = f && f.find(x => String(x.place) === String(id)); if (!s || !box.isConnected) return; const p = document.createElement('p'); p.textContent = `New passport stamp: ${s.label}.`; box.appendChild(p); }
  });
  /* A sign-in reads the account's latest check-ins again. */
  window.addEventListener('navi:auth', () => { asked.clear(); });
})(typeof window === 'undefined' ? globalThis : window);
