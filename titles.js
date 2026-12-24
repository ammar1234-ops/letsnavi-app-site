/* LETSNAVI 100 Lifestyle Titles & Signature Animations (Ammar, 22 Dec 2026).
   Exports window.NAVI_TITLES with all 100 titles across 10 categories, bespoke
   LETSNAVI-style SVG+CSS animations per category, deterministic leaderboard assignment,
   and an interactive Title Picker sheet/layer. */
(() => {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'atlas.mytitle';

  const CATS = [
    { id: 'fit', name: 'Fitness, Gym & Sweat', anim: 'pump', accent: '#ff1238',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/></svg>' },
    { id: 'out', name: 'Outdoors, Nature & Sun', anim: 'orbit', accent: '#ff7a1a',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1l2.1-2.1M17 7l2.1-2.1"/></svg>' },
    { id: 'food', name: 'Food, Drink & Dining', anim: 'sizzle', accent: '#ff3b30',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v7a3 3 0 0 0 6 0V3M10 3v18M17 3v8c0 1.7 1.3 3 3 3v7"/></svg>' },
    { id: 'cafe', name: 'Coffee, Cafes & Sweets', anim: 'steam', accent: '#e08e45',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5v-5z"/><path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2"/><path class="nvt-st" d="M8 6c0-1.5 1.5-2 1.5-3.5M12 6c0-1.5 1.5-2 1.5-3.5"/></svg>' },
    { id: 'game', name: 'Gaming, Arcades & Nerd Culture', anim: 'arcade', accent: '#9d4edd',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="4"/><path d="M7 12h4M9 10v4"/><circle cx="15.5" cy="11" r=".8" fill="currentColor"/><circle cx="17.5" cy="13" r=".8" fill="currentColor"/></svg>' },
    { id: 'arts', name: 'Arts, Books & Creative', anim: 'prism', accent: '#ec4899',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z"/></svg>' },
    { id: 'night', name: 'Nightlife, Music & Social', anim: 'eq', accent: '#ff1238',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path class="nvt-b1" d="M5 10v8"/><path class="nvt-b2" d="M10 6v12"/><path class="nvt-b3" d="M15 8v10"/><path class="nvt-b4" d="M20 11v7"/></svg>' },
    { id: 'shop', name: 'Shopping, Thrifting & Style', anim: 'glint', accent: '#f59e0b',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>' },
    { id: 'well', name: 'Wellness, Chill & Self-Care', anim: 'zen', accent: '#14b8a6',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><circle class="nvt-rng" cx="12" cy="12" r="8"/></svg>' },
    { id: 'urban', name: 'Urban Explorers, Wheels & Wildcards', anim: 'radar', accent: '#ff1238',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><polygon points="15.5,8.5 13.3,13.3 8.5,15.5 10.7,10.7" fill="currentColor" stroke="none"/></svg>' },
  ];

  const RAW = {
    fit: [
      ['Gym Rat', 'Heavy gym regular'],
      ['Iron Addict', 'Lifting and weight rooms'],
      ['Cardio Bunny', 'Treadmills, spin, stairmaster'],
      ['Calisthenics King/Queen', 'Outdoor pull-up bars & parks'],
      ['Pavement Pounder', 'City runners'],
      ['Court Jester', 'Pickup basketball'],
      ['Net Ripper', 'Tennis, pickleball, volleyball'],
      ['Mat Rat', 'Jiu-jitsu, wrestling, MMA gyms'],
      ['Lap Shark', 'Swimming pools'],
      ['Climbaholic', 'Bouldering & rock climbing gyms'],
    ],
    out: [
      ['Sun Worshipper', 'Tanning at pools, beaches, or parks'],
      ['Stroll Patrol', 'Casual outside walks'],
      ['Hot Girl / Guy Walker', 'Power walks & step-count grinders'],
      ['Trail Blazer', 'Hikers & nature reserves'],
      ['Concrete Nomad', 'Long-distance urban walkers'],
      ['Park Bench Philosopher', 'Frequent park loungers'],
      ['Petal Head', 'Botanical gardens & flower walks'],
      ['Bird Nerd', 'Birdwatching spots'],
      ['Sunset Chaser', 'Scenic overlooks & rooftops at dusk'],
      ['Fresh Air Fiend', 'General outdoor hangouts'],
    ],
    food: [
      ['Foodie', 'All-around restaurant explorer'],
      ['Taco Scout', 'Taquerias & street food trucks'],
      ['Ramen Head', 'Noodle shops'],
      ['Brunch Bandit', 'Weekend brunch spots'],
      ['Spice Cadet', 'Hot wings, Thai, Indian, spicy challenges'],
      ['Buffet Boss', 'All-you-can-eat regulars'],
      ['Midnight Muncher', 'Late-night diners & drive-thrus'],
      ['Dive Bar Connoisseur', 'Local hole-in-the-wall spots'],
      ['Patio Sitter', 'Outdoor dining regulars'],
      ['Menu Critic', 'Tries new/newly opened restaurants first'],
    ],
    cafe: [
      ['Caffeine Fiend', 'Coffee shops in general'],
      ['Matcha Snob', 'Tea & matcha bars'],
      ['Boba Bandit', 'Bubble tea spots'],
      ['Cafe Scholar', 'Working or studying at coffee shops'],
      ['Sweet Tooth', 'Dessert bars, bakeries, ice cream'],
      ['Pastry Pilgrim', 'Morning bakery runs'],
      ['Roast Master', 'Local indie coffee roasters'],
      ['Sugar Rush', 'Candy stores & soda shops'],
      ['Gelato Gremlin', 'Late-night ice cream/gelato runs'],
      ['Laptop Lounger', 'Frequent Wi-Fi cafe campers'],
    ],
    game: [
      ['Button Masher', 'Arcades & barcades'],
      ['High Score Hero', 'Retro arcades & pinball spots'],
      ['Claw Machine Menace', 'Arcade prize games'],
      ['LAN Warrior', 'PC cafes & esports lounges'],
      ['Dice Goblin', 'Tabletop, D&D, & board game cafes'],
      ['Card Shark', 'Trading card & hobby shops'],
      ['Bowling Alley Regular', 'Bowling alleys'],
      ['Mini Golf Maestro', 'Putt-putt courses'],
      ['Escape Artist', 'Escape rooms'],
      ['VR Voyager', 'Virtual reality lounges'],
    ],
    arts: [
      ['Bookworm', 'Bookstores & libraries'],
      ['Stack Rat', 'Public library regulars'],
      ['Museum Lurker', 'Art & history museums'],
      ['Gallery Hopper', 'Indie art galleries'],
      ['Cinephile', 'Movie theaters, especially indie cinemas'],
      ['Vinyl Vulture', 'Record stores'],
      ['Shutterbug', 'Photogenic spots & camera walks'],
      ['Stage Hand', 'Live theater & comedy clubs'],
      ['Claymaker', 'Pottery & craft studios'],
      ['Sketchbook Nomad', 'Drawing/journaling in public places'],
    ],
    night: [
      ['Night Owl', 'Open-late spots & after-hours'],
      ['Dance Floor Menace', 'Clubs & dance halls'],
      ['Basshead', 'EDM venues & live concerts'],
      ['Karaoke Star', 'Karaoke bars'],
      ['Trivia Titan', 'Pub trivia nights'],
      ['Rooftop Regular', 'Rooftop bars & lounges'],
      ['Jukebox Hero', 'Live music dives & open mics'],
      ['Pool Hustler', 'Billiards & pool halls'],
      ['Social Butterfly', 'Checks in with friends often'],
      ['VIP Ghost', 'Exclusive lounges & speakeasies'],
    ],
    shop: [
      ['Thrift Goblin', 'Goodwill, vintage shops, flea markets'],
      ['Mall Rat', 'Shopping malls'],
      ['Sneakerhead', 'Shoe boutiques & streetwear drops'],
      ['Flea Market Fox', 'Weekend pop-ups & swap meets'],
      ['Window Shopper', 'Luxury districts & high-end malls'],
      ['Plant Parent', 'Plant nurseries & garden centers'],
      ['Fresh Cut', 'Barbershops, salons, nail studios'],
      ['Antique Hunter', 'Estate sales & antique malls'],
      ['Hardware Hero', 'Home Depot/Lowe’s/DIY stores'],
      ['Costco Commander', 'Warehouse clubs & bulk stores'],
    ],
    well: [
      ['Zen Master', 'Yoga & meditation studios'],
      ['Sauna Rat', 'Saunas, cold plunges, bathhouses'],
      ['Spa Day Regular', 'Massages & facials'],
      ['Pilates Princess / Prince', 'Pilates studios'],
      ['Stretch Specialist', 'Assisted stretching & recovery lounges'],
      ['Bronze Boss', 'Tanning salons & poolside loungers'],
      ['Bathhouse Baron', 'Thermal spas & hot springs'],
      ['Nap Enthusiast', 'Quiet hammocks, parks, & chill zones'],
      ['Juice Junkie', 'Smoothie & juice bars'],
      ['Aroma Addict', 'Candle bars & apothecaries'],
    ],
    urban: [
      ['Skater', 'Skateparks & street spots'],
      ['Spoke Folk', 'Bike trails & cycling clubs'],
      ['Gearhead', 'Car meets, auto shops, tracks'],
      ['Dog Parent', 'Dog parks & pet-friendly spots'],
      ['Tourist in Your Own Town', 'Landmarks & monuments'],
      ['Early Bird', 'Check-ins before 7:00 AM'],
      ['Solo Dolo', 'Frequent solo adventurers'],
      ['Weekend Warrior', 'Mostly active Sat–Sun'],
      ['Commuter King/Queen', 'Transit hubs, train stations, airports'],
      ['City Legend', 'Master badge for hitting milestones across 5+ categories'],
    ],
  };

  const CAT_MAP = Object.fromEntries(CATS.map(c => [c.id, c]));
  const ALL = [];
  const BY_NAME = new Map();
  CATS.forEach(c => {
    (RAW[c.id] || []).forEach(([title, desc]) => {
      const item = { title, desc, cat: c.id, catName: c.name, anim: c.anim, accent: c.accent, svg: c.svg };
      ALL.push(item);
      BY_NAME.set(title.toLowerCase(), item);
    });
  });

  const css = document.createElement('style');
  css.textContent = `
  .nvt-pill{position:relative;display:inline-flex;align-items:center;gap:5px;padding:3px 8px 3px 6px;border-radius:999px;
    background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#ececee;
    font:600 10.5px/1.15 Inter,system-ui,sans-serif;letter-spacing:.01em;vertical-align:middle;overflow:hidden;max-width:100%;flex:none}
  .nvt-pill::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.12) 50%,transparent 75%);
    background-size:220% 100%;animation:nvt-shimmer 4.2s linear infinite;pointer-events:none}
  .nvt-pill.nvt-legend{border-color:rgba(255,18,56,.65);background:linear-gradient(90deg,rgba(255,18,56,.18),rgba(255,122,26,.12));
    box-shadow:0 0 14px rgba(255,18,56,.26)}
  .nvt-ic{display:grid;place-items:center;width:13px;height:13px;flex:none;color:var(--nvt-c,#ff1238)}
  .nvt-ic svg{width:13px;height:13px;display:block}
  .nvt-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  html[data-theme=light] .nvt-pill{background:#f3f4f7;border-color:#e1e2e8;color:#191a20}
  html[data-theme=light] .nvt-pill::after{background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,.65) 50%,transparent 75%);background-size:220% 100%}
  html[data-theme=light] .nvt-pill.nvt-legend{background:linear-gradient(90deg,rgba(255,18,56,.12),rgba(255,122,26,.08));border-color:rgba(255,18,56,.5)}

  @keyframes nvt-shimmer{0%{background-position:150% 0}100%{background-position:-100% 0}}
  @keyframes nvt-pump{0%,100%{transform:scale(1)}40%{transform:scale(1.18) translateY(-1px)}}
  @keyframes nvt-orbit{to{transform:rotate(360deg)}}
  @keyframes nvt-sizzle{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-1.5px) scale(1.08)}}
  @keyframes nvt-steam{0%,100%{opacity:.45;transform:translateY(0)}50%{opacity:1;transform:translateY(-1.5px)}}
  @keyframes nvt-arcade{0%,49%{opacity:1;transform:scale(1)}50%,75%{opacity:.65;transform:scale(.93)}76%,100%{opacity:1;transform:scale(1.06)}}
  @keyframes nvt-prism{0%,100%{transform:rotate(0deg) scale(1);filter:none}50%{transform:rotate(12deg) scale(1.15);filter:drop-shadow(0 0 4px currentColor)}}
  @keyframes nvt-eq1{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1.15)}}
  @keyframes nvt-eq2{0%,100%{transform:scaleY(1.1)}50%{transform:scaleY(.45)}}
  @keyframes nvt-glint{0%,70%,100%{transform:rotate(0deg)}85%{transform:rotate(-10deg) scale(1.1)}}
  @keyframes nvt-zen{0%,100%{transform:scale(.82);opacity:.55}50%{transform:scale(1.12);opacity:1}}
  @keyframes nvt-radar{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(18deg)}}

  .nvt-a-pump .nvt-ic svg{animation:nvt-pump 1.5s ease-in-out infinite}
  .nvt-a-orbit .nvt-ic svg{animation:nvt-orbit 9s linear infinite}
  .nvt-a-sizzle .nvt-ic svg{animation:nvt-sizzle 1.6s ease-in-out infinite}
  .nvt-a-steam .nvt-ic .nvt-st{animation:nvt-steam 1.9s ease-in-out infinite}
  .nvt-a-arcade .nvt-ic svg{animation:nvt-arcade 1.8s steps(2) infinite}
  .nvt-a-prism .nvt-ic svg{animation:nvt-prism 2.6s ease-in-out infinite}
  .nvt-a-eq .nvt-b1,.nvt-a-eq .nvt-b3{transform-origin:center bottom;animation:nvt-eq1 .9s ease-in-out infinite}
  .nvt-a-eq .nvt-b2,.nvt-a-eq .nvt-b4{transform-origin:center bottom;animation:nvt-eq2 .9s ease-in-out infinite}
  .nvt-a-glint .nvt-ic svg{animation:nvt-glint 2.8s ease-in-out infinite}
  .nvt-a-zen .nvt-rng{transform-origin:center;animation:nvt-zen 2.8s ease-in-out infinite}
  .nvt-a-radar .nvt-ic svg{animation:nvt-radar 2.4s ease-in-out infinite}
  @media (prefers-reduced-motion:reduce){.nvt-pill::after,.nvt-pill *{animation:none!important}}

  .nvt-pick-tabs{display:flex;gap:6px;overflow-x:auto;padding:10px 14px;border-bottom:1px solid var(--line-2,#2a2c33);scrollbar-width:none;flex:none}
  .nvt-pick-tabs::-webkit-scrollbar{display:none}
  .nvt-pick-tabs button{flex:none;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--muted,#9b9ba1);font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer}
  .nvt-pick-tabs button[aria-selected=true]{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff}
  .nvt-grid{padding:10px 14px 28px;display:flex;flex-direction:column;gap:8px}
  .nvt-card{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:inherit;text-align:left;cursor:pointer;font-family:Inter,system-ui,sans-serif}
  .nvt-card[aria-pressed=true]{border-color:var(--red,#ff1238);box-shadow:0 0 0 1px var(--red,#ff1238) inset}
  .nvt-card .meta{flex:1;min-width:0}
  .nvt-card .meta small{display:block;color:var(--muted,#9b9ba1);font-size:12px;margin-top:4px;line-height:1.35}
  html[data-theme=light] .nvt-card{background:#fff;border-color:#e4e5ea}
  `;
  document.head.appendChild(css);

  function hashStr(s) {
    let h = 2166136261;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function getMine() {
    try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; }
  }
  function setMine(title) {
    try { if (title) localStorage.setItem(KEY, title); else localStorage.removeItem(KEY); } catch (e) {}
  }

  function resolve(entry) {
    if (!entry) return ALL[0];
    if (typeof entry === 'string') return BY_NAME.get(entry.toLowerCase()) || ALL[hashStr(entry) % ALL.length];
    if (entry.title && BY_NAME.has(String(entry.title).toLowerCase())) return BY_NAME.get(String(entry.title).toLowerCase());
    if (entry.is_me) {
      const mine = getMine();
      if (mine && BY_NAME.has(mine.toLowerCase())) return BY_NAME.get(mine.toLowerCase());
    }
    const seed = `${entry.name || ''}:${entry.rank || 0}`;
    if ((+entry.places_explored || 0) >= 25 && entry.rank === 1) return BY_NAME.get('city legend');
    return ALL[hashStr(seed) % ALL.length];
  }

  function badge(entry, extraClass = '') {
    const t = resolve(entry);
    const legend = t.title === 'City Legend' ? ' nvt-legend' : '';
    return `<span class="nvt-pill nvt-a-${t.anim}${legend}${extraClass ? ' ' + extraClass : ''}" style="--nvt-c:${t.accent}" title="${esc(t.desc)}"><i class="nvt-ic">${t.svg}</i><span class="nvt-t">${esc(t.title)}</span></span>`;
  }

  function openPicker(onPick) {
    const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    const el = document.createElement('div');
    el.className = 'nvs-layer';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Lifestyle titles');
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${BACK}</button><h2>Lifestyle Titles (100)</h2></div>
      <form class="nvf-search" role="search"><input type="search" placeholder="Search 100 titles or hobbies…" aria-label="Search titles" autocomplete="off"></form>
      <div class="nvt-pick-tabs" role="tablist"><button type="button" data-cat="all" aria-selected="true">All (100)</button>${CATS.map(c => `<button type="button" data-cat="${c.id}" aria-selected="false">${esc(c.name.split(',')[0])}</button>`).join('')}</div>
      <div class="nvs-scroll"><div class="nvt-grid"></div></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    el.querySelector('[data-back]').addEventListener('click', close);
    document.addEventListener('keydown', key);
    document.body.appendChild(el);

    const input = el.querySelector('input'), grid = el.querySelector('.nvt-grid'), tabs = el.querySelectorAll('[data-cat]');
    el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); input.blur(); });
    let cat = 'all', current = getMine();

    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const list = ALL.filter(x => (cat === 'all' || x.cat === cat) && (!q || x.title.toLowerCase().includes(q) || x.desc.toLowerCase().includes(q) || x.catName.toLowerCase().includes(q)));
      grid.innerHTML = list.length ? list.map(x => `<button type="button" class="nvt-card" data-t="${esc(x.title)}" aria-pressed="${current === x.title}">
        <span class="meta">${badge(x)}<small>${esc(x.desc)} · ${esc(x.catName)}</small></span>
        <span style="font:600 12px Inter,sans-serif;color:${current === x.title ? 'var(--red,#ff1238)' : 'var(--muted,#9b9ba1)'}">${current === x.title ? 'Equipped' : 'Equip'}</span>
      </button>`).join('') : '<div class="nvs-empty">No matching title found.</div>';
    };

    tabs.forEach(b => b.addEventListener('click', () => {
      cat = b.dataset.cat;
      tabs.forEach(x => x.setAttribute('aria-selected', String(x === b)));
      draw();
    }));
    input.addEventListener('input', draw);
    grid.addEventListener('click', e => {
      const c = e.target.closest('[data-t]'); if (!c) return;
      current = c.dataset.t;
      setMine(current);
      draw();
      if (onPick) onPick(current);
      try { window.NAVI_WALLET && NAVI_WALLET.refresh && NAVI_WALLET.refresh(); } catch (err) {}
    });
    draw();
  }

  window.NAVI_TITLES = { all: ALL, categories: CATS, badge, resolve, getMine, setMine, openPicker };
})();
