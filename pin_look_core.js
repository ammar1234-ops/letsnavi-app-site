/* How a map pin and its name label look in each map mode. Pure (no map, no page), so tools/pin_look.test.mjs checks it.
   Ammar, 5 Dec 2026: "make the pins colored, and the actual label white or black depending on the mode. Satellite mode stays black icons",
   then the same afternoon: "Revert it to the old icon color the black and white, but make the maps darker and lighter to stand out
   against the icons" (the amber food pins, 64% of a city, turned the map yellow).
   - Pin body: near-black on the dark map and over Satellite with the glyph in its kind's fill; off-white on the light map with the glyph
     in its kind's ink, since the fills are too pale on white (the 24 Nov rule, pins.js SKINS).
   - The name label: white text on the dark box on the dark map, black text on the white box on the light map (as before 5 Dec), and
     white on the dark box over Satellite in both themes, since the photos are mostly dark and busy. */
(() => {
  'use strict';
  const INK = '#111216', WHITE = '#FFFFFF', GLYPH = '#0B0C10', BLACK_FACE = '#121318', WHITE_FACE = '#E1E3E8';
  const mode = (light, sat) => sat ? 'satellite' : light ? 'light' : 'dark';
  /* The body and glyph colours of one pin: `fill` and `ink` are its kind's two colours (index.html CAT_HEX). */
  const body = (m, fill, ink) => m === 'light' ? { colored: false, face: WHITE_FACE, glyph: ink } : { colored: false, face: BLACK_FACE, glyph: fill };
  /* The name label: its box, the name's colour, the kind line's colour, and whether the box casts the light map's soft shadow.
     boxWorst is the box over the worst map under it (white under the dark box, black under the white one), for the contrast check. */
  const label = m => m === 'light'
    ? { box: 'rgba(255,255,255,.94)', boxWorst: '#F0F0F0', text: INK, sub: '#6A6C78', shadow: true }
    : { box: 'rgba(10,10,10,.85)', boxWorst: '#2E2E2E', text: WHITE, sub: 'rgba(255,255,255,.78)', shadow: false };
  /* WCAG contrast ratio of two #RRGGBB colours. */
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  window.NAVI_PINLOOK = { mode, body, label, contrast, GLYPH, BLACK_FACE, WHITE_FACE };
})();
