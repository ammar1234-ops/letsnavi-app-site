/* LETSNAVI's little people (Ammar, 13 Dec 2026: "let's make this our identity. And let's incorporate it into our app"; 24 Dec:
   "making it nicer and fit better"). They stand on a tiny round city, the one from the films: night in the dark theme, day in the
   light one, fading into the page with no frame. Only on empty and waiting screens, never on the map, the pins or a place card.
   Everything is drawn here in code; it is decoration, so a screen reader skips it.
   NAVI_FOLK.html(scene) gives the picture; NAVI_FOLK.empty(scene, title, line) gives a whole empty state. */
(function (root) {
  'use strict';
  const INK = '#1e1b2e', CREAM = '#fff4de', PASTEL = ['#ffd36e', '#8fd8c4', '#a9c4ff', '#ffbf86', '#c9b6f2', '#9fe0a8'];
  const A = { shirt: '#a9c4ff', skin: '#c68b62', hair: '#3a2a24' }, B = { shirt: '#ffd36e', skin: '#f1c7a1', hair: '#7a4a2a', bun: true },
    C = { shirt: '#8fd8c4', skin: '#8a5a3c', hair: '#111111' }, D = { shirt: '#c9b6f2', skin: '#e0ac84', hair: '#c48a3a' };
  // who stands where (degrees along the little planet) and what they do
  const SCENES = {
    plans: [[A, -8, 'map'], [B, 6, 'wave']],
    walk: [[C, 0, 'walk']],
    activity: [[D, -12, 'down'], [C, 0, 'wave'], [B, 12, 'down']],
    messages: [[A, -9, 'talk'], [B, 9, 'talk2']],
    photos: [[B, -8, 'camera'], [C, 8, 'cheer']],
    tickets: [[C, -7, 'ticket'], [D, 7, 'cheer']],
    table: [[A, -10, 'down'], [B, 10, 'wave']],
    look: [[D, 0, 'look']],
    friends: [[A, -7, 'wave2'], [D, 7, 'wave']],
    party: [[C, -15, 'cheer'], [A, -5, 'wave2'], [D, 5, 'cheer'], [B, 15, 'wave']],
    postcard: [[A, -13, 'map'], [D, -1, 'wave'], [B, 12, 'camera']]
  };
  const f1 = n => Math.round(n * 10) / 10;
  const limb = (d, w = 9) => `<path d="${d}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const ARMS = {
    down: [limb('M-22 -96q-9 20-5 42'), limb('M22 -96q9 20 5 42')],
    wave: [limb('M-22 -96q-9 20-5 42'), `<g class="nvp-wave">${limb('M22 -98q22-12 22-42')}</g>`],
    wave2: [`<g class="nvp-wave2">${limb('M-22 -98q-22-12-22-42')}</g>`, limb('M22 -96q9 20 5 42')],
    cheer: [`<g class="nvp-wave2">${limb('M-22 -98q-22-12-20-42')}</g>`, `<g class="nvp-wave">${limb('M22 -98q22-12 20-42')}</g>`],
    walk: [`<g class="nvp-lb" style="transform-origin:-20px -96px">${limb('M-20 -96q-5 22-2 40')}</g>`, `<g class="nvp-la" style="transform-origin:20px -96px">${limb('M20 -96q5 22 2 40')}</g>`]
  };
  const hold = thing => limb('M-22 -96q-10 22 8 30') + limb('M22 -96q10 22-8 30') + thing;
  const PROPS = {
    map: hold(`<g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M-26 -86l17 6 18-6 17 6v32l-17-6-18 6-17-6z" fill="#fff"/><path d="M-9 -80v32M9 -86v32" fill="none" stroke-width="2.5"/></g><path d="M-19 -62q10-12 18-4t18-6" stroke="#7a9cf0" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="1 7"/>`),
    camera: hold(`<rect x="-21" y="-88" width="42" height="30" rx="8" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cy="-73" r="8" fill="#a9c4ff" stroke="${INK}" stroke-width="4"/><circle class="nvp-pop" cx="25" cy="-93" r="5" fill="${CREAM}"/>`),
    ticket: hold(`<g transform="rotate(-8 0 -72)"><path d="M-28 -88h56v10a6 6 0 0 0 0 12v10h-56v-10a6 6 0 0 0 0-12z" fill="#ffbf86" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M10 -84v24" stroke="${INK}" stroke-width="3" stroke-dasharray="4 5"/></g>`),
    look: limb('M-22 -96q-9 20-5 42') + limb('M22 -96q16 4 20-14') + `<circle cx="44" cy="-128" r="15" fill="#dff0ff" fill-opacity=".85" stroke="${INK}" stroke-width="5"/><path d="M43 -112l-2 8" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
  };
  const bubble = (x, c, cls) => `<g class="${cls}" transform="translate(${x} -196)"><path d="M-24 -18h48a9 9 0 0 1 9 9v14a9 9 0 0 1-9 9h-${x > 0 ? 34 : 14}l-8 10-${x > 0 ? 2 : 6}-10h-${x > 0 ? 4 : 20}a9 9 0 0 1-9-9v-14a9 9 0 0 1 9-9z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-11 -2h.1M0 -2h.1M11 -2h.1" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>`;
  function person(p, act) {
    const go = act === 'walk', leg = (x, c) => `<g transform="translate(${x} -46)"><path class="${go ? c : ''}" d="M0 0v42" stroke="${INK}" stroke-width="10" stroke-linecap="round"/></g>`;
    const arms = ARMS[act] ? ARMS[act].join('') : PROPS[act] || ARMS.down.join('');
    return `<g class="${go ? 'nvp-bob' : 'nvp-br'}">${leg(-8, 'nvp-la')}${leg(8, 'nvp-lb')}${ARMS[act] || act.startsWith('talk') ? arms : ''}` +
      `<rect x="-24" y="-116" width="48" height="78" rx="21" fill="${p.shirt}" stroke="${INK}" stroke-width="5.5"/>${ARMS[act] || act.startsWith('talk') ? '' : arms}` +
      (p.bun ? `<circle cy="-178" r="10" fill="${p.hair}" stroke="${INK}" stroke-width="5"/>` : '') +
      `<circle cy="-142" r="29" fill="${p.skin}" stroke="${INK}" stroke-width="5.5"/><path d="M-29 -145q2-33 29-33t29 30q-24-13-58 3z" fill="${p.hair}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
      `<g class="nvp-eye"><circle cx="-9" cy="-139" r="3.7" fill="${INK}"/><circle cx="9" cy="-139" r="3.7" fill="${INK}"/></g><circle cx="-17" cy="-129" r="5" fill="#ff9fb0" opacity=".75"/><circle cx="17" cy="-129" r="5" fill="#ff9fb0" opacity=".75"/>` +
      `<path d="M-7 -127q7 7 14 0" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" fill="none"/>${act === 'talk' ? bubble(26, '#fff', 'nvp-b1') : act === 'talk2' ? bubble(-20, '#ffd36e', 'nvp-b2') : ''}</g>`;
  }
  const CX = 120, CY = 322, R = 200; // the planet: only its top shows
  const at = (deg, s, inner) => `<g transform="rotate(${deg} ${CX} ${CY}) translate(${CX} ${CY - R}) scale(${s})">${inner}</g>`;
  function house(i, floors) { // floors: extra ones, for the little planet
    const w = 24 + (i * 7) % 12, h = 34 + (i * 23) % 40 + (floors || 0) * 13, c = PASTEL[i % 6]; let win = '';
    for (let y = 9; y < h - 10; y += 13) for (const x of [-w / 4, w / 4]) win += `<rect class="nvp-win" x="${f1(x - 2.6)}" y="${f1(y - h)}" width="5.2" height="6.5" rx="1.6"/>`;
    const top = i % 3 === 1 ? `<path d="M${-w / 2} ${-h}l${w / 2} -13l${w / 2} 13z" fill="${c}"/>` : '';
    return `<g>${top}<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h + 5}" rx="4" fill="${c}"/>${win}</g>`;
  }
  const tree = '<path d="M0 4v-13" stroke="#8a5a3c" stroke-width="3.5"/><circle cy="-17" r="10" fill="#6fbf8f"/>';
  function city(all) {
    let g = ''; const from = all ? -180 : -34, to = all ? 180 : 35;
    for (let d = from, i = 0; d < to; d += 7.5, i++) g += at(d, 1, i % 4 === 3 ? tree : house(i + 1));
    return g;
  }
  const SKY = '<g class="nvp-night"><circle cx="196" cy="24" r="9" fill="#fff4de"/><g fill="#fff"><circle cx="28" cy="30" r="1.5"/><circle cx="62" cy="13" r="1.1"/><circle cx="104" cy="8" r="1.4"/><circle cx="152" cy="15" r="1.1"/><circle cx="222" cy="50" r="1.4"/><circle cx="12" cy="62" r="1.1"/></g></g>' +
    '<g class="nvp-day"><circle cx="196" cy="24" r="10" fill="#ffd36e"/><path d="M32 34a8 8 0 0 1 15-4 7 7 0 0 1 11 6 5 5 0 0 1-2 9H34a5.6 5.6 0 0 1-2-11z" fill="#dce6f7"/></g>';
  const TABLE = `<path d="M0 0v-34" stroke="${INK}" stroke-width="6"/><rect x="-26" y="-40" width="52" height="8" rx="4" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="M-9 -41v-9h10v9z" fill="#a9c4ff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  let n = 0;
  const folkOf = who => who.map(([p, d, act]) => at(d, 0.42, `<g class="nvp-halo">${person(p, act)}</g>`)).join('');
  /* The drawing alone, edge to edge with no fade, for a picture (postcard.js brings the colours). */
  const scene = name => SKY + `<g class="nvp-city">${city()}</g><circle class="nvp-land" cx="${CX}" cy="${CY}" r="${R}"/>` + folkOf(SCENES[name] || []);
  function html(scene, width) {
    const who = SCENES[scene]; if (!who) return '';
    const w = width || 240, id = 'nvpm' + (++n), walking = scene === 'walk';
    const folk = folkOf(who);
    return `<span class="nvfolk" aria-hidden="true" style="width:${w}px"><svg viewBox="0 0 240 150" width="${w}" height="${f1(w * 0.625)}" focusable="false">` +
      `<defs><linearGradient id="${id}g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".2" stop-color="#fff"/><stop offset=".8" stop-color="#fff"/><stop offset=".97" stop-color="#000"/></linearGradient>` +
      `<linearGradient id="${id}v" x1="0" x2="0" y1="0" y2="1"><stop offset=".84" stop-color="#000" stop-opacity="0"/><stop offset=".97" stop-color="#000"/></linearGradient>` +
      `<mask id="${id}"><rect width="240" height="150" fill="url(#${id}g)"/><rect width="240" height="150" fill="url(#${id}v)"/></mask></defs>` +
      `${SKY}<g mask="url(#${id})"><g class="nvp-city"><g class="${walking ? 'nvp-spin' : ''}">${city(walking)}</g></g><circle class="nvp-land" cx="${CX}" cy="${CY}" r="${R}"/>${scene === 'table' ? at(0, 0.8, TABLE) : ''}</g>${folk}</svg></span>`;
  }
  const empty = (scene, title, line) => html(scene) + (title ? `<b>${title}</b>` : '') + (line || '');
  root.NAVI_FOLK = { html, empty, scene, scenes: Object.keys(SCENES), kit: { person, house, cast: [A, B, C, D] } };
  if (!root.document) return;
  const st = document.createElement('style');
  st.textContent = `.nvfolk{display:block;max-width:100%;margin:0 auto 10px;line-height:0}.nvfolk svg{display:block;max-width:100%;overflow:visible}
  .nvp-land{fill:#4f8f7a}.nvp-city{opacity:.72}.nvp-win{fill:#fff3c4}.nvp-day{display:none}.nvp-halo{filter:drop-shadow(0 0 1.6px #fff4de) drop-shadow(0 0 1px #fff4de)}
  html[data-theme=light] .nvp-land{fill:#9fe0b4}html[data-theme=light] .nvp-city{opacity:.85}html[data-theme=light] .nvp-win{fill:#fff}html[data-theme=light] .nvp-day{display:inline}
  html[data-theme=light] .nvp-night{display:none}html[data-theme=light] .nvp-halo{filter:none}
  .nvp-la,.nvp-lb{transform-origin:0 0;animation:nvpstep .5s ease-in-out infinite alternate}.nvp-lb{animation-direction:alternate-reverse}
  .nvp-bob{animation:nvpbob .25s ease-in-out infinite alternate}.nvp-br{transform-origin:0 0;animation:nvpbr 2.4s ease-in-out infinite alternate}
  .nvp-wave{transform-origin:22px -98px;animation:nvpwave .45s ease-in-out 6 alternate}.nvp-wave2{transform-origin:-22px -98px;animation:nvpwave .45s ease-in-out 6 alternate-reverse}
  .nvp-spin{transform-origin:${CX}px ${CY}px;animation:nvpspin 48s linear infinite}.nvp-eye{transform-origin:0 -139px;animation:nvpblink 4.5s infinite}
  .nvp-b1,.nvp-b2{animation:nvptalk 3s ease-in-out infinite}.nvp-b2{animation-delay:1.5s}.nvp-pop{animation:nvptalk 2.6s infinite}
  @keyframes nvpstep{from{transform:rotate(26deg)}to{transform:rotate(-26deg)}}@keyframes nvpbob{to{transform:translateY(-5px)}}@keyframes nvpbr{to{transform:scaleY(1.018)}}
  @keyframes nvpwave{to{transform:rotate(16deg)}}@keyframes nvpspin{to{transform:rotate(-360deg)}}@keyframes nvpblink{0%,95%,100%{transform:none}97%{transform:scaleY(.1)}}@keyframes nvptalk{0%,55%,100%{opacity:1}75%{opacity:.35}}
  @media (prefers-reduced-motion:reduce){.nvfolk *{animation:none!important}}`;
  document.head.appendChild(st);
})(typeof window === 'undefined' ? globalThis : window);
