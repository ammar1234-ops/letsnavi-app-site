/* The letsnavi.com hero, live (Ammar, 28 Nov 2026: "the animation needs to be longer ... a full animation with words, call to actions,
   fully explaining how the app works. Start from a zoomed out globe, zoom in on New York City. Go to a cafe for breakfast. Then find
   an anime store nearby you can walk to. Then find a live show, then find a restaurant, ask what's good on the menu, and book your
   reservation. Save plan ... Show the plan animated. Text your friends. Post on the map ... Show NAVI in use.")
   With ?film=1 this page is the film: the real map, real pins and buildings, and real New York places and events, drawn from one
   number t (0 to 1). letsnavi.com sends t as time passes and as the visitor scrolls (forward speeds it up, back rewinds it), so
   every frame comes from t and the film scrubs both ways. The app's own buttons and panels are hidden; the film draws its own:
   NAVI's chat, a callout on each stop, the walking line, the plan's route, a booking, a message thread and a post.
   Scenes: 0 globe, .09 New York, .16 breakfast, .27 a walk to an anime store, .37 a live show, .47 dinner (what's good, book),
   .60 the plan, .72 friends, .82 a post on the map, .91 the city, and the call to action on the page. */
(function () {
  'use strict';
  if (!/[?&]film=1\b/.test(location.search)) return;
  const root = document.documentElement;
  root.classList.add('film');
  const st = document.createElement('style');
  st.textContent = `
  html.film body>*:not(#map):not(#filmui):not(script){display:none!important}
  html.film #map{position:fixed;inset:0}
  html.film .maplibregl-ctrl-bottom-right,html.film .maplibregl-ctrl-bottom-left{opacity:.5}
  #filmui{position:fixed;inset:0;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#fff;z-index:50}
  #filmui .fl-fc{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;transition:opacity .25s}
  #filmui .fl-fc .fl-lab{margin-bottom:14px;padding:8px 12px;border-radius:12px;background:rgba(13,13,16,.92);border:1px solid #2a2c33;
    box-shadow:0 10px 30px rgba(0,0,0,.5);white-space:nowrap;font-size:13px;line-height:1.25}
  #filmui .fl-fc .fl-lab b{display:block;font-size:14px;font-weight:700}
  #filmui .fl-fc .fl-lab small{color:#b9bac2}
  #filmui .fl-ring{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:3px solid #ff1238;
    box-shadow:0 0 0 0 rgba(255,18,56,.55);animation:fring 1.6s ease-out infinite}
  @keyframes fring{0%{box-shadow:0 0 0 0 rgba(255,18,56,.55)}100%{box-shadow:0 0 0 22px rgba(255,18,56,0)}}
  #filmui .fl-num{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:#ff1238;color:#fff;
    font:800 13px/26px Inter,sans-serif;text-align:center;box-shadow:0 0 0 3px #050506}
  #filmui .fl-panel{position:absolute;right:3.2vw;bottom:7vh;width:min(390px,34vw);display:flex;flex-direction:column;gap:10px}
  #filmui .fl-b{max-width:92%;padding:11px 14px;border-radius:16px;font-size:14.5px;line-height:1.4;box-shadow:0 10px 30px rgba(0,0,0,.45);
    animation:fin .3s ease-out both}
  #filmui .fl-b.fl-you{align-self:flex-end;background:#1d1e24;border:1px solid #2f3139;border-bottom-right-radius:6px}
  #filmui .fl-b.fl-navi{align-self:flex-start;background:rgba(13,13,16,.95);border:1px solid #2a2c33;border-bottom-left-radius:6px}
  #filmui .fl-b.fl-navi i{display:block;font:600 10.5px/1 "Roboto Mono",ui-monospace,monospace;letter-spacing:.18em;color:#ff1238;font-style:normal;margin-bottom:6px}
  #filmui .fl-b .fl-caret{display:inline-block;width:2px;height:1em;background:#fff;vertical-align:-2px;margin-left:1px;animation:fblink 1s steps(1) infinite}
  @keyframes fblink{50%{opacity:0}}
  @keyframes fin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  #filmui .fl-card{align-self:stretch;padding:14px 16px;border-radius:18px;background:rgba(13,13,16,.96);border:1px solid #2a2c33;
    box-shadow:0 16px 40px rgba(0,0,0,.5);animation:fin .35s ease-out both}
  #filmui .fl-card h4{margin:0 0 10px;font:600 11px/1 "Roboto Mono",ui-monospace,monospace;letter-spacing:.18em;color:#ff1238;text-transform:uppercase}
  #filmui .fl-card .fl-row{display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid #1f2027;font-size:14px;opacity:0;transform:translateX(-8px);transition:all .3s}
  #filmui .fl-card .fl-row.fl-on{opacity:1;transform:none}
  #filmui .fl-card .fl-row:first-of-type{border-top:0}
  #filmui .fl-card .fl-row .fl-n{flex:none;width:22px;height:22px;border-radius:50%;background:#ff1238;font:800 12px/22px Inter;text-align:center}
  #filmui .fl-card .fl-row .fl-tm{flex:none;width:72px;color:#b9bac2;font:600 12px "Roboto Mono",monospace}
  #filmui .fl-card .fl-ok{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:700}
  #filmui .fl-card .fl-ok s{flex:none;width:26px;height:26px;border-radius:50%;background:#1f9d55;text-decoration:none;display:grid;place-items:center}
  #filmui .fl-card .fl-ok s:after{content:"";width:9px;height:5px;border:2.5px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}
  #filmui .fl-card small{display:block;color:#b9bac2;font-size:13px;margin-top:6px}
  #filmui .fl-btn{display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 16px;border-radius:999px;background:#ff1238;font:800 13px Inter;margin-top:10px}
  #filmui .fl-btn.fl-done{background:#1f9d55}
  #filmui .fl-msg{display:flex;gap:10px;align-items:flex-start;padding:6px 0;opacity:0;transition:opacity .3s}
  #filmui .fl-msg.fl-on{opacity:1}
  #filmui .fl-msg .fl-av{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:800 12px Inter;background:#2b2d36}
  #filmui .fl-msg .fl-tx{padding:8px 12px;border-radius:14px;background:#1d1e24;font-size:14px}
  #filmui .fl-msg.fl-me{flex-direction:row-reverse}#filmui .fl-msg.fl-me .fl-tx{background:#ff1238}
  #filmui .fl-post{padding:0;overflow:hidden}
  #filmui .fl-post .fl-ph{height:150px;background:#15161b center/cover}
  #filmui .fl-post .fl-pb{padding:12px 16px}
  #filmui .fl-post .fl-lk{display:flex;gap:14px;color:#b9bac2;font-size:13px;margin-top:8px}
  @media (max-width:760px){
    #filmui .fl-panel{left:12px;right:12px;width:auto;top:92px;bottom:auto}
    #filmui .fl-b{font-size:13.5px}
  }`;
  document.head.appendChild(st);
  try { touched = true; } catch (e) {}

  const NYC = 'new-york-ny', HERE = [-73.9832, 40.7536];
  const S = [
    { id: 'globe', a: 0, b: 0.09 }, { id: 'dive', a: 0.09, b: 0.16 }, { id: 'cafe', a: 0.16, b: 0.27 }, { id: 'walk', a: 0.27, b: 0.37 },
    { id: 'show', a: 0.37, b: 0.47 }, { id: 'dinner', a: 0.47, b: 0.60 }, { id: 'plan', a: 0.60, b: 0.72 }, { id: 'text', a: 0.72, b: 0.82 },
    { id: 'post', a: 0.82, b: 0.91 }, { id: 'end', a: 0.91, b: 1.0001 },
  ];
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const lerp = (a, b, e) => a + (b - a) * e;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const km = (a, b) => { const R = 6371, dl = (b[1] - a[1]) * Math.PI / 180, dn = (b[0] - a[0]) * Math.PI / 180,
    x = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const walkMin = (a, b) => Math.max(2, Math.round(km(a, b) * 1.3 / 4.8 * 60));
  const scene = t => S.find(s => t >= s.a && t < s.b) || S[S.length - 1];
  const local = (t, s) => clamp((t - s.a) / (s.b - s.a), 0, 1);

  /* ---- the day's stops: real New York places and a real event, picked from the map's own data when the film starts */
  let STOPS = null;
  function pickStops() {
    const places = (window.NAVI_PLACES && NAVI_PLACES.features || []).filter(f => f.properties.m === NYC);
    if (!places.length) return null;
    const near = places.filter(f => km(HERE, f.geometry.coordinates) < 1.1);
    const named = (names, re, not) => {
      for (const n of names) { const f = near.find(x => x.properties.n === n); if (f) return f; }
      return near.filter(f => re.test(f.properties.n) && !(not && not.test(f.properties.n))).sort((a, b) => (b.properties.r || 0) - (a.properties.r || 0))[0];
    };
    const cafe = named(['Le Parisien Bakery', 'Best Bagel & Coffee', 'Magnolia Bakery'], /bakery|bagel|coffee|caf[eé]/i, /hard rock/i);
    const anime = named(['Kinokuniya', 'Midtown Comics'], /anime|manga|comic|kinokuniya/i);
    const dinner = named(['Keens Steakhouse'], /steak|restaurant|trattoria|bistro/i);
    const events = (window.NAVI_EVENTS && NAVI_EVENTS.features || []).filter(f => f.properties.m === NYC && f.geometry && km(HERE, f.geometry.coordinates) < 1.2);
    const show = events.filter(f => f.properties.c === 'Music').sort((a, b) => km(HERE, a.geometry.coordinates) - km(HERE, b.geometry.coordinates))[0]
      || events.sort((a, b) => km(HERE, a.geometry.coordinates) - km(HERE, b.geometry.coordinates))[0];
    if (!cafe || !anime || !dinner) return null;
    const P = f => ({ n: f.properties.n, ra: f.properties.ra, r: f.properties.r, c: f.geometry.coordinates });
    const s = { cafe: P(cafe), anime: P(anime), dinner: P(dinner) };
    s.show = show ? { n: show.properties.t, v: show.properties.v, when: show.properties.when || 'tonight', im: show.properties.im, c: show.geometry.coordinates }
      : { n: 'Live music', v: 'Times Square', when: 'tonight', im: '', c: [-73.9855, 40.7580] };
    return s;
  }

  /* ---- the camera */
  const GLOBE_FROM = [-30, 28], CITY_Z = 16.4;
  function cam(t) {
    const s = scene(t), u = local(t, s), K = STOPS;
    const at = (c, z, p, b) => ({ center: c, zoom: z, pitch: p, bearing: b });
    const toward = (from, to, e) => at([lerp(from.center[0], to.center[0], e), lerp(from.center[1], to.center[1], e)],
      lerp(from.zoom, to.zoom, e), lerp(from.pitch, to.pitch, e), lerp(from.bearing, to.bearing, e));
    const fly = (from, to, u0, span) => { const e = ease(clamp((u0) / span, 0, 1)); return toward(from, to, e); };
    const midtown = at(HERE, 15.1, 58, -18);
    const stopCam = (c, b) => at(c, CITY_Z, 62, b);
    const plan = at(K ? [(K.cafe.c[0] + K.dinner.c[0] + K.anime.c[0] + K.show.c[0]) / 4, (K.cafe.c[1] + K.dinner.c[1] + K.anime.c[1] + K.show.c[1]) / 4] : HERE, 15.2, 48, -24);
    if (s.id === 'globe') return at([lerp(GLOBE_FROM[0], -74, ease(u)), lerp(GLOBE_FROM[1], 40.7, ease(u))], 1.9 + u * 0.5, 0, 0);
    if (s.id === 'dive') { const e = ease(u); return at([-74 + (HERE[0] + 74) * e, 40.7 + (HERE[1] - 40.7) * e], lerp(2.4, 15.1, e * e * (3 - 2 * e)), lerp(0, 58, e), lerp(0, -18, e)); }
    if (!K) return midtown;
    if (s.id === 'cafe') return fly(midtown, stopCam(K.cafe.c, -10), u, 0.35);
    if (s.id === 'walk') { const mid = [(K.cafe.c[0] + K.anime.c[0]) / 2, (K.cafe.c[1] + K.anime.c[1]) / 2];
      return u < 0.5 ? fly(stopCam(K.cafe.c, -10), at(mid, 15.9, 55, 8), u, 0.5) : fly(at(mid, 15.9, 55, 8), stopCam(K.anime.c, 18), u - 0.5, 0.5); }
    if (s.id === 'show') return fly(stopCam(K.anime.c, 18), stopCam(K.show.c, 30), u, 0.35);
    if (s.id === 'dinner') return fly(stopCam(K.show.c, 30), stopCam(K.dinner.c, -28), u, 0.3);
    if (s.id === 'plan') return fly(stopCam(K.dinner.c, -28), plan, u, 0.35);
    if (s.id === 'text') { const p = { ...plan, bearing: plan.bearing + u * 14 }; return p; }
    if (s.id === 'post') return fly({ ...plan, bearing: plan.bearing + 14 }, stopCam(K.show.c, 40), u, 0.4);
    return fly(stopCam(K.show.c, 40), at(HERE, 13.6, 52, 40 + u * 30), u, 0.6);
  }
  // a slow orbit that runs through every scene after the dive, so the camera never stops dead (Ammar, 28 Nov 2026: "It needs to
  // be smoother")
  function orbit(c, t) { return t <= 0.09 ? c : { ...c, bearing: c.bearing + (t - 0.09) * 90 }; }
  function padding() {
    const W = innerWidth, H = innerHeight;
    return W > 760 ? { left: Math.round(W * 0.40), right: Math.round(Math.min(420, W * 0.34)), top: Math.round(H * 0.16), bottom: 40 }
      : { top: Math.round(H * 0.34), bottom: Math.round(H * 0.34), left: 0, right: 0 };
  }

  /* ---- the walking line and the plan's route */
  function partial(coords, f) {
    if (f <= 0 || coords.length < 2) return [];
    const seg = []; let total = 0; for (let i = 1; i < coords.length; i++) { const d = km(coords[i - 1], coords[i]); seg.push(d); total += d; }
    let left = total * clamp(f, 0, 1); const out = [coords[0]];
    for (let i = 1; i < coords.length; i++) { if (left >= seg[i - 1]) { out.push(coords[i]); left -= seg[i - 1]; continue; }
      const e = seg[i - 1] ? left / seg[i - 1] : 0; out.push([lerp(coords[i - 1][0], coords[i][0], e), lerp(coords[i - 1][1], coords[i][1], e)]); break; }
    return out;
  }
  let lineKey = '';
  function route(t) {
    const src = map.getSource && map.getSource('film-route'); if (!src || !STOPS) return;
    const s = scene(t), u = local(t, s), K = STOPS; let line = [];
    if (s.id === 'walk') line = partial([K.cafe.c, K.anime.c], clamp((u - 0.2) / 0.6, 0, 1));
    else if (s.id === 'plan') line = partial([K.cafe.c, K.anime.c, K.dinner.c, K.show.c], clamp((u - 0.3) / 0.6, 0, 1));
    else if (s.id === 'text' || s.id === 'post') line = [K.cafe.c, K.anime.c, K.dinner.c, K.show.c];
    const key = line.length + ':' + (line[line.length - 1] || []).join(',');
    if (key === lineKey) return; lineKey = key;
    src.setData({ type: 'FeatureCollection', features: line.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } }] : [] });
  }

  /* ---- the overlay: callouts on the map and NAVI's panel */
  const ui = document.createElement('div'); ui.id = 'filmui'; document.body.appendChild(ui);
  const marks = document.createElement('div'); ui.appendChild(marks);
  const panel = document.createElement('div'); panel.className = 'fl-panel'; ui.appendChild(panel);
  let markKey = '', markEls = [];
  function callouts(t) {
    const s = scene(t), K = STOPS; if (!K) { if (markKey) { marks.innerHTML = ''; markKey = ''; } return; }
    const one = (p, title, sub) => ({ p, title, sub });
    let list = [];
    if (s.id === 'cafe') list = [one(K.cafe.c, K.cafe.n, `${K.cafe.ra}★ · ${walkMin(HERE, K.cafe.c)} min walk`)];
    else if (s.id === 'walk') list = [one(K.anime.c, K.anime.n, `${walkMin(K.cafe.c, K.anime.c)} min on foot`)];
    else if (s.id === 'show') list = [one(K.show.c, K.show.n, `${K.show.v} · ${K.show.when}`)];
    else if (s.id === 'dinner') list = [one(K.dinner.c, K.dinner.n, `${K.dinner.ra}★ · ${fmt(K.dinner.r)} reviews`)];
    else if (s.id === 'post') list = [one(K.show.c, 'Your post', K.show.v)];
    const nums = (s.id === 'plan' || s.id === 'text') ? [K.cafe.c, K.anime.c, K.dinner.c, K.show.c] : [];
    const shownNums = nums.map((c, i) => !(s.id === 'plan' && local(t, s) < 0.3 + i * 0.15));
    const key = s.id + '|' + list.map(c => c.title + c.sub).join('|') + '|' + shownNums.join('');
    if (key !== markKey) {
      markKey = key; let html = '';
      for (const c of list) html += `<div class="fl-ring"></div><div class="fl-fc"><div class="fl-lab"><b>${esc(c.title)}</b><small>${esc(c.sub)}</small></div></div>`;
      nums.forEach((c, i) => { if (shownNums[i]) html += `<div class="fl-num">${i + 1}</div>`; });
      marks.innerHTML = html; markEls = [...marks.children];
    }
    // only the positions change from frame to frame
    const pts = []; for (const c of list) { pts.push([c.p, 0], [c.p, -10]); } nums.forEach((c, i) => { if (shownNums[i]) pts.push([c, 0]); });
    pts.forEach(([p, dy], i) => { const el = markEls[i]; if (!el) return; const q = map.project(p); el.style.left = q.x + 'px'; el.style.top = (q.y + dy) + 'px'; });
  }
  const typed = (text, u, a, b) => { const n = Math.round(clamp((u - a) / (b - a), 0, 1) * text.length); return n >= text.length ? esc(text) : esc(text.slice(0, n)) + '<span class="fl-caret"></span>'; };
  const you = (text, u, a, b) => u < a ? '' : `<div class="fl-b fl-you">${typed(text, u, a, b)}</div>`;
  const navi = (html, u, a) => u < a ? '' : `<div class="fl-b fl-navi"><i>NAVI · NEW YORK</i>${html}</div>`;
  let panelKey = '';
  function chat(t) {
    const s = scene(t), u = local(t, s), K = STOPS; let html = '';
    if (K) {
      if (s.id === 'cafe') html = you('Breakfast near Bryant Park?', u, 0.05, 0.28) + navi(`<b>${esc(K.cafe.n)}</b> is a ${K.cafe.ra}★ favorite from ${fmt(K.cafe.r)} reviews, ${walkMin(HERE, K.cafe.c)} min from you.`, u, 0.36);
      else if (s.id === 'walk') html = you('An anime store I can walk to?', u, 0.04, 0.24) + navi(`<b>${esc(K.anime.n)}</b> is ${walkMin(K.cafe.c, K.anime.c)} min on foot from ${esc(K.cafe.n)}.${/kinokuniya/i.test(K.anime.n) ? ' Manga, anime and Japanese books.' : ''}`, u, 0.32);
      else if (s.id === 'show') html = you('Any live shows near me tonight?', u, 0.04, 0.24) + navi(`<b>${esc(K.show.n)}</b> at ${esc(K.show.v)}, ${esc(K.show.when)}.`, u, 0.34);
      else if (s.id === 'dinner') {
        const dish = /keens/i.test(K.dinner.n) ? ' It\'s famous for its mutton chop.' : ` NAVI read ${fmt(K.dinner.r)} reviews for you.`;
        html = you('Dinner nearby. What\'s good there?', u, 0.03, 0.18) + navi(`<b>${esc(K.dinner.n)}</b>, ${K.dinner.ra}★.${dish}`, u, 0.24)
          + you('Book a table for 2 at 6.', u, 0.46, 0.6)
          + (u >= 0.68 ? `<div class="fl-card"><h4>Reservation</h4><div class="fl-ok"><s></s>Table for 2 · 6:00 PM</div><small>${esc(K.dinner.n)} · saved to your Wallet</small></div>` : '');
      } else if (s.id === 'plan') {
        const rows = [['9:00 AM', K.cafe.n], ['11:00 AM', K.anime.n], ['6:00 PM', K.dinner.n], [String(K.show.when).replace(/^\w{3} /, ''), K.show.n]];
        html = you('Save this as my day.', u, 0.02, 0.16) + (u >= 0.22 ? `<div class="fl-card"><h4>Your day in Midtown</h4>${rows.map((r, i) => `<div class="fl-row${u >= 0.3 + i * 0.15 ? ' fl-on' : ''}"><span class="fl-n">${i + 1}</span><span class="fl-tm">${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>` : '');
      } else if (s.id === 'text') {
        const m = (who, me, txt, a) => `<div class="fl-msg${me ? ' fl-me' : ''}${u >= a ? ' fl-on' : ''}"><span class="fl-av">${who}</span><span class="fl-tx">${esc(txt)}</span></div>`;
        html = `<div class="fl-card"><h4>Messages · Maya, Leo</h4>${m('Y', true, 'Here\'s our day in Midtown. Dinner at 6!', 0.08)}${m('M', false, 'I\'m in.', 0.4)}${m('L', false, 'See you at ' + K.dinner.n.split(' ')[0] + '.', 0.65)}</div>`;
      } else if (s.id === 'post') {
        html = u < 0.2 ? '' : `<div class="fl-card fl-post"><div class="fl-ph" style="${K.show.im ? `background-image:url('${esc(K.show.im)}')` : ''}"></div><div class="fl-pb"><b>Best night in Midtown</b><small>${esc(K.show.v)} · posted to the map</small><div class="fl-lk"><span>${Math.round(clamp((u - 0.3) / 0.6, 0, 1) * 128)} likes</span><span>${Math.round(clamp((u - 0.5) / 0.5, 0, 1) * 14)} comments</span></div></div></div>`;
      }
    }
    const key = s.id + ':' + html.length + ':' + html.slice(-60);
    if (key === panelKey) return; panelKey = key; panel.innerHTML = html;
  }

  /* ---- one frame from t */
  let shown;
  function draw(t) {
    if (typeof map === 'undefined' || !map) return;
    t = clamp(t, 0, 1);
    const s = scene(t), city = s.id === 'globe' ? null : NYC;
    if (city !== shown) { shown = city; try { if (city) { current = city; mode = 'city'; } else { mode = 'global'; } refreshPins(); } catch (e) {} }
    if (!STOPS) STOPS = pickStops();
    map.jumpTo({ ...orbit(cam(t), t), padding: padding() });
    route(t); callouts(t); chat(t);
  }

  let want = 0, drawn = -1, auto = true, started = 0, lastNow = 0;
  window.addEventListener('message', ev => {
    const d = ev.data; if (!d || d.type !== 'navi-film') return;
    auto = false; want = +d.t || 0;
  });
  function frame(now) {
    const dt = lastNow ? Math.min(100, now - lastNow) : 16; lastNow = now;
    if (auto) { if (!started) started = now; want = Math.min(1, (now - started) / 52000); }
    if (drawn < 0) drawn = want;
    const gap = want - drawn;
    drawn = Math.abs(gap) < 0.00002 ? want : drawn + gap * (1 - Math.exp(-dt / 220));
    draw(drawn);
    requestAnimationFrame(frame);
  }
  function go() {
    try { hideWelcome && hideWelcome(); } catch (e) {}
    try { window.NAVI_MAP && NAVI_MAP.set('satellite', { save: false, quiet: true }); } catch (e) {}
    try {
      if (!map.getSource('film-route')) {
        map.addSource('film-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'film-route-glow', type: 'line', source: 'film-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff1238', 'line-width': 12, 'line-opacity': 0.18, 'line-blur': 4 } });
        map.addLayer({ id: 'film-route', type: 'line', source: 'film-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff1238', 'line-width': 4, 'line-dasharray': [1.4, 1.2] } });
      }
    } catch (e) {}
    // New York's places and events load behind the globe, so the stops are real when the camera arrives
    try { current = NYC; refreshPins(); mode = 'global'; refreshPins(); } catch (e) {}
    requestAnimationFrame(frame);
    try { if (window.parent !== window) window.parent.postMessage({ type: 'navi-film-ready' }, '*'); } catch (e) {}
  }
  const wait = () => { if (typeof map !== 'undefined' && map && typeof ready !== 'undefined' && ready) go(); else setTimeout(wait, 120); };
  wait();
})();
