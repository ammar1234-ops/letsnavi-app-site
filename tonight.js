/* One tap tonight (Ammar, 24 Dec 2026: "Build one tap tonight and city passport next"). NAVI opens with one finished evening instead of
   a blank box: dinner, something to do near it, and the way back when the person's location is on. Keep it, or shuffle it.
   Dinner and places come from the city's own data and hours; tonight's shows come from GET /api/explore (type=event, one day, one
   request, kept for 15 minutes). From 8:20 PM it is tomorrow's evening. Nothing is booked: a stop opens its own page.
   NAVI_TONIGHT.night(input) is the pure part, tests/tonight-passport.test.cjs runs it. */
(function (root) {
  'use strict';
  const FOOD = 'Food and Drink', EARLIEST = 18 * 60 + 30, LAST_TABLE = 21 * 60, EAT = 75, SWITCH = 20 * 60 + 20, HOP = 15;
  const STAY = { Music: 120, Comedy: 100, Sports: 150, Nightlife: 90, Entertainment: 100 };
  const up15 = n => Math.ceil(n / 15) * 15, down15 = n => Math.floor(n / 15) * 15;
  const TABLE = /restaurant|steak|bistro|brasserie|gastropub|trattoria|bar & grill/i, NOT_TABLE = /fast.?food|breakfast|brunch|cafe|coffee|bakery|food.court|wings|sandwich|buffet|donut|ice.cream/i;
  const OUT = /music|comedy|cinema|movie|theat|bowling|arcade|mini.*golf|escape|cocktail|nightclub|lounge|pub\b|\bbar\b|biergarten|beer garden|brewery|amusement center/i, NOT_OUT = /adult|wedding|restaurant|customers/i;
  const NOT_NAME = /pancake|ihop|denny.?s\b|waffle|breakfast|brunch|hooters|twin peaks/i; // not where a night out starts
  const JUNK = /\b(upgrade|parking|package|add.?on|gift card|early entry|deposit|suite rental)\b/i;
  const LATE = new Set(['Nightlife', 'Music', 'Comedy', 'Entertainment']);
  // the same city and day give the same small nudge, so the evening does not change each time the page is drawn
  const nudge = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 1000) / 1000; };
  /* Which evening: 0 today, 1 tomorrow, and the earliest table. */
  function when(min) { return min >= SWITCH ? { day: 1, table: EARLIEST } : { day: 0, table: Math.max(EARLIEST, up15(min + 40)) }; }
  /* x: {o:{m,date,wd,origin,mode,maxLeg}, table, places, events, D, banned, h:{km,leg,open}} -> the two stops, or null */
  function night(x) {
    const { o, D, h } = x, banned = x.banned || new Set(), at = f => f.geometry.coordinates, far = o.maxLeg || 25;
    const near = f => h.leg(o.origin, at(f), o.mode).min <= far, score = f => { const p = f.properties; return Math.log10((p.r || 0) + 10) + (p.ra || 4) * 0.9 + nudge(o.date + p.n) * 1.2; }, dear = c => (+c.d.pl >= 4 ? 1.5 : 0); // the priciest tables are for a shuffle, not the first pick
    const place = f => ({ f, d: D[f.properties.i] || {}, id: 'p:' + f.properties.i });
    const mine = x.places.filter(f => f.properties.m === o.m && (f.properties.ra || 0) >= 4 && !banned.has('p:' + f.properties.i));
    const tables = mine.filter(f => f.properties.c === FOOD && (f.properties.r || 0) >= 50 && !NOT_NAME.test(f.properties.n)).map(place).filter(c => TABLE.test(c.d.pt || '') && !NOT_TABLE.test(c.d.pt || '') && near(c.f))
      .map(c => ({ ...c, s: score(c.f) - dear(c) })).sort((a, b) => b.s - a.s);
    const opens = (d, min) => h.open(d, min < 1440 ? o.wd : (o.wd + 1) % 7, min % 1440);
    const stop = (c, arr, from, stay) => { const xy = at(c.f || c.e), g = h.leg(from, xy, o.mode); return { ...c, xy, from, km: h.km(from, xy), lm: g.mode, tr: g.min, arr, stay }; };
    const done = (a, b) => ({ stops: [a, b], travel: b.tr, ends: b.arr + b.stay, spend: 0 });
    // known hours first; a place with no hours on file only when there is nothing else
    for (const sure of [true, false]) {
      const fits = op => op === true || (!sure && op !== false);
      const shows = x.events.map(e => ({ e, id: 'e:' + e.properties.t + e.properties.s, min: e.min })).filter(v => !banned.has(v.id) && !JUNK.test(v.e.properties.t) && v.min >= x.table + EAT && v.min <= 22 * 60 + 30 && near(v.e))
        .sort((a, b) => nudge(o.date + b.id) - nudge(o.date + a.id));
      for (const v of shows) for (const t of tables) {
        const leg = h.leg(at(t.f), at(v.e), o.mode).min; if (leg > HOP) continue;
        const arr = Math.min(LAST_TABLE, down15(v.min - EAT - leg)); if (arr < x.table) continue;
        const op = opens(t.d, arr); if (!fits(op)) continue;
        const a = stop({ kind: 'place', f: t.f, d: t.d, id: t.id, op }, arr, o.origin, EAT);
        return done(a, stop({ kind: 'event', e: v.e, id: v.id }, v.min, a.xy, STAY[v.e.properties.c] || 110));
      }
      const later = mine.filter(f => LATE.has(f.properties.c)).map(place).filter(c => OUT.test(`${c.d.pt || ''} ${c.f.properties.c === 'Nightlife' ? '' : c.f.properties.c}`) && !NOT_OUT.test(c.d.pt || ''))
        .map(c => ({ ...c, s: score(c.f) + (c.f.properties.c === 'Music' || c.f.properties.c === 'Comedy' ? 1 : 0) }));
      if (x.table <= LAST_TABLE) for (const t of tables) {
        const arr = Math.max(x.table, 19 * 60), op = opens(t.d, arr); if (!fits(op)) continue;
        let best = null;
        for (const c of later) {
          const leg = h.leg(at(t.f), at(c.f), o.mode).min; if (leg > HOP) continue;
          const go = up15(arr + EAT + leg), op2 = opens(c.d, go); if (!fits(op2) || (op2 === true && opens(c.d, go + 30) !== true)) continue;
          const s = c.s - leg / HOP; if (!best || s > best.s) best = { c, go, op2, s };
        }
        if (!best) continue;
        const a = stop({ kind: 'place', f: t.f, d: t.d, id: t.id, op }, arr, o.origin, EAT), c = best.c;
        return done(a, stop({ kind: 'place', f: c.f, d: c.d, id: c.id, op: best.op2 }, best.go, a.xy, STAY[c.f.properties.c] || 90));
      }
    }
    return null;
  }
  /* The server's events as the planner's own, for one day. Times are the city's local time. */
  function shows(items, m, date) {
    return (items || []).filter(x => x && x.title && (x.status || 'scheduled') === 'scheduled' && String(x.starts_local || '').slice(0, 10) === date && isFinite(x.latitude) && isFinite(x.longitude) && x.latitude != null)
      .map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.longitude, x.latitude] }, min: +x.starts_local.slice(11, 13) * 60 + +x.starts_local.slice(14, 16),
        properties: { t: x.title, n: x.title, c: x.primary_category || 'Event', m, s: x.starts_local, v: x.venue_name || '', im: x.image_url || '' } }));
  }
  root.NAVI_TONIGHT = { night, when, shows };
  if (!root.document) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `#askPanel .nvto{margin-top:16px;padding:16px;border:1px solid var(--cc-ln);border-radius:16px;background:var(--cc-sf);color:var(--cc-tx)}#askPanel .nvto[hidden]{display:none}
  #askPanel .nvto h2{margin:4px 0 0;font-size:20px;font-weight:700;letter-spacing:-.02em}#askPanel .nvto>p{margin:4px 0 12px;font-size:14px;line-height:1.4;color:var(--cc-mu)}
  #askPanel .nvto-row{display:flex;gap:12px;align-items:center;width:100%;min-height:56px;padding:8px 0;border:0;border-top:1px solid var(--cc-ln);background:none;color:inherit;font:inherit;text-align:left}
  #askPanel button.nvto-row{cursor:pointer}#askPanel .nvto-row i{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font:700 13px Inter,system-ui,sans-serif;color:#1e1b2e;background:#ffd36e}
  #askPanel .nvto-row:nth-of-type(2) i{background:#8fd8c4}#askPanel .nvto-row.home i{background:#a9c4ff}#askPanel .nvto-row span{flex:1;min-width:0}#askPanel .nvto-row b{display:block;font-size:15px;font-weight:600;overflow-wrap:anywhere}
  #askPanel .nvto-row small{display:block;margin-top:2px;font-size:13px;line-height:1.35;color:var(--cc-mu)}#askPanel .nvto-two{display:grid;grid-template-columns:2fr 1fr;gap:10px;margin-top:12px}#askPanel .nvto-two .plgo{margin:0;height:46px;font-size:14px}
  #askPanel .nvto.load{text-align:center}`;
  document.head.appendChild(css);

  const box = document.createElement('section'); box.className = 'nvto'; box.hidden = true; box.setAttribute('aria-label', 'Your evening');
  { const at = document.getElementById('ccIntents'); if (at) at.before(box); else return; }
  const H = { km: KM, leg: (a, b, mode) => legOf(KM(a, b), mode), open: openAt };
  const feed = new Map(); let shown = null, banned = new Set(), key = '', run = 0;
  function eventsOn(m, date) {
    const k = m + '|' + date, had = feed.get(k); if (had && Date.now() - had.at < 9e5) return had.p;
    const stop = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined;
    // the feed not answering is an evening without a show, and it is asked again next time
    const p = fetch('/api/explore?' + new URLSearchParams({ type: 'event', market_slug: m, local_date: date, limit: '50' }), { credentials: 'same-origin', signal: stop })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('events ' + r.status)))).then(j => shows(j.items, m, date)).catch(() => { feed.delete(k); return []; });
    feed.set(k, { at: Date.now(), p }); return p;
  }
  // the person, when they are in or near this city: looking at another city from home, the evening is that city's own
  const here = m => { const mk = MARKETS.find(r => r[0] === m); if (!me || !mk) return null; const p = [me.getLngLat().lng, me.getLngLat().lat]; return KM(p, [mk[3], mk[2]]) <= 80 ? p : null; };
  function options() {
    const m = cityOf(), my = here(m), w = when(localNow(m).min), day = new Date(Date.now() + w.day * 864e5), f = o => day.toLocaleDateString('en-US', { timeZone: TZQ(m), ...o });
    const mk = MARKETS.find(r => r[0] === m), land = LAND[m];
    return { w, my, name: f({ weekday: 'long' }), o: { m, ints: [FOOD, 'Nightlife', 'Music'], date: day.toLocaleDateString('en-CA', { timeZone: TZQ(m) }), dateLabel: f({ weekday: 'short', month: 'short', day: 'numeric' }), wd: DAYN.indexOf(f({ weekday: 'long' }).toLowerCase()),
      mode: TRANSIT_CITIES.has(m) ? 'transit' : 'drive', maxLeg: 25, limit: 0, party: 2, diet: '', origin: my || (land ? [land[0], land[1]] : [mk[3], mk[2]]) } };
  }
  const kind = (p, d) => { const t = String(d.pt || p.c), s = t.includes('.') ? t.split('.').pop() : t; return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/[_-]/g, ' '); };
  const HOLIDAY = /-(12-2[45]|12-31|01-01|07-04)$/;
  function paint(day, name, w, my) {
    const [a, b] = day.stops, p = a.f.properties, q = b.kind === 'event' ? b.e.properties : b.f.properties, cost = NAVI_TOUR.stopCost({ pl: a.d.pl }), wx = window.NAVI_WX && NAVI_WX.at(day.o.date, a.arr, day.o.origin);
    const sure = day.stops.every(s => s.kind === 'event' || s.op === true), way = { walk: 'walk', drive: 'drive', transit: 'transit ride' };
    const back = my ? legOf(KM(b.xy, day.o.origin), day.o.mode) : null, line = (...t) => esc(t.filter(Boolean).join(' · '));
    box.className = 'nvto';
    box.innerHTML = `<span class="cclab">${w.day ? 'Tomorrow' : 'Tonight'}</span><h2>Your ${esc(name)} night</h2>
      <p>${wx ? esc(`${wx.sky}, ${wx.t}°. `) : ''}${HOLIDAY.test(day.o.date) ? 'Holiday hours can differ, so call ahead.' : sure ? 'Open when you arrive, by their listed hours.' : 'Check hours before you go.'}</p>
      <button type="button" class="nvto-row" data-s="0"><i>1</i><span><b>${esc(p.n)}</b><small>${line('Dinner, ' + clock(a.arr % 1440), kind(p, a.d), cost ? `about $${Math.round(cost)} each` : '')}</small></span></button>
      <button type="button" class="nvto-row" data-s="1"><i>2</i><span><b>${esc(q.t || q.n)}</b><small>${line(clock(b.arr % 1440), b.kind === 'event' ? q.v || q.c : kind(q, b.d), `${b.tr} min ${way[b.lm] || 'away'}`)}</small></span></button>
      ${back ? `<div class="nvto-row home"><i>3</i><span><b>Head back, ${esc(clock(day.ends % 1440))}</b><small>about ${back.min} min ${way[back.mode] || ''}</small></span></div>` : ''}
      <div class="nvto-two"><button type="button" class="plgo" data-keep>Keep this night</button><button type="button" class="plgo ghost" data-shuffle>Shuffle</button></div>`;
    box.hidden = false;
  }
  async function draw(again) {
    const log = document.getElementById('apLog'); if (!log || log.children.length || document.getElementById('askPanel').hidden) return;
    const mine = ++run, x = options(), k = x.o.m + '|' + x.o.date + '|' + (x.my ? 1 : 0); if (k !== key) { banned = new Set(); shown = null; }
    if (shown && !again && k === key && (x.w.day || shown.stops[0].arr >= x.w.table - 25)) { box.hidden = false; return; }
    key = k; if (!again) { box.className = 'nvto load'; box.innerHTML = `${NAVI_FOLK.html('table')}<p>Putting your evening together…</p>`; box.hidden = false; }
    try {
      // most of a city's places come in its second file (moreFor)
      const [D, evs, ok] = await Promise.all([details(x.o.m), eventsOn(x.o.m, x.o.date), placesFor(x.o.m),
        Promise.race([moreFor(x.o.m), new Promise(w => setTimeout(w, 4000))])]);
      if (mine !== run) return; // asked again meanwhile, or another city
      const go = b => ask(x.o, b) || ask({ ...x.o, maxLeg: 1e9 }, b); // nothing close by: anywhere in the city
      const ask = (o, b) => night({ o, table: x.w.table, places: ok ? window.NAVI_PLACES.features : [], events: evs, D, banned: b, h: H });
      let r = go(banned); if (!r && banned.size) { banned = new Set(); r = go(banned); }
      if (!r) { shown = null; box.hidden = true; return; } // no whole evening here: the shortcuts under it are the page
      const cost = NAVI_TOUR.stopCost({ pl: r.stops[0].d.pl }) || 0, c2 = r.stops[1].kind === 'event' ? r.stops[1].e.properties.c : r.stops[1].f.properties.c;
      shown = { ...r, spend: cost, o: { ...x.o, ints: [FOOD, c2], start: r.stops[0].arr, end: Math.max(r.ends, r.stops[0].arr + 120) } }; paint(shown, x.name, x.w, x.my);
    } catch (e) { console.error(e); if (mine === run) { shown = null; box.hidden = true; } }
  }
  box.addEventListener('click', e => {
    if (!shown) return; const s = e.target.closest('[data-s]');
    if (s) { const t = shown.stops[+s.dataset.s], p = t.kind === 'event' ? t.e.properties : t.f.properties; openSavedPlace({ name: p.t || p.n, m: shown.o.m, xy: t.xy, c: p.c, at: t.kind === 'event' ? p.s : undefined }); return; }
    if (e.target.closest('[data-shuffle]')) { shown.stops.forEach(t => banned.add(t.id)); draw(true); return; }
    if (e.target.closest('[data-keep]')) { const day = shown; plan.ints = day.o.ints; plan.banned = new Set(); if (current !== day.o.m) enterCity(day.o.m, { quiet: true }); plan.day = day; savePlan(day); naviMode('plan'); showDay(day); toast('Saved to My plans.'); }
  });
  /* NAVI's page is drawn by openAsk and newConversation (index.html, concierge.js); the evening is drawn after them. */
  for (const n of ['openAsk', 'newConversation']) { const was = window[n]; if (typeof was === 'function') window[n] = function () { const r = was.apply(this, arguments); setTimeout(() => draw(), 0); return r; }; }
  Object.assign(root.NAVI_TONIGHT, { draw });
})(typeof window === 'undefined' ? globalThis : window);
