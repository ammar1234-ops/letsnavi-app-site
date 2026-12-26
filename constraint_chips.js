/* LETSNAVI LN1/LN2 — Editable Constraint Chips (pure state + optional DOM renderer).
   Tracks: budget, time, area, dietary, party, language.
   Topic-change hygiene matches backend handler.py:_needs_carried():
     - Casual constraints (including casual gluten-free) clear on an unrelated new topic.
     - Explicit personal allergies (celiac, allergy, allergic, intoleran, my son/daughter/kid has)
       persist until explicitly removed by the user or "start over".
   Works both in the browser (window.NAVI_CHIPS) and in Node (module.exports) for tests. */
(function (root) {
  'use strict';

  const AREAS = [
    ['Museum District', ['museum district']],
    ['Montrose', ['montrose']],
    ['Midtown', ['midtown']],
    ['Heights', ['the heights', 'houston heights', 'heights']],
    ['Downtown', ['downtown', 'centro']],
    ['Galleria', ['galleria', 'uptown']],
    ['Rice Village', ['rice village']],
    ['EaDo', ['eado', 'east downtown']],
    ['East End', ['east end', 'second ward']],
    ['Washington Corridor', ['washington corridor', 'washington ave', 'washington avenue']],
    ['River Oaks', ['river oaks']],
    ['Sugar Land', ['sugar land', 'sugarland']],
    ['Katy', ['katy']],
    ['The Woodlands', ['the woodlands', 'woodlands']],
    ['Memorial', ['memorial city', 'memorial']],
    ['Bellaire', ['bellaire']],
    ['Chinatown', ['chinatown', 'asia town', 'asiatown']],
    ['Third Ward', ['third ward', '3rd ward']],
    ['Upper Kirby', ['upper kirby']],
    ['Medical Center', ['medical center', 'tmc']],
    ['Greenway Plaza', ['greenway plaza', 'greenway']],
  ];

  const REFERS_BACK = /\b(?:cheaper|pricier|instead|another|others|else|same|those|these|them|that one|this one|make it|is it|what about|how about|from earlier|you suggested|again|swap|later|sooner|closer|nearer|quieter|louder|nicer|fancier|more options|more results|who has|any with|any under \$?\d+|within \d+\s*(?:mi|miles?|km|blocks?))\b/i;
  const START_OVER = /\b(?:start over|reset|clear all|empecemos de nuevo|nueva b[uú]squeda)\b/i;
  const PERSONAL_ALLERGY = /\b(?:celiac|cel[ií]ac[oa]?|allerg\w*|al[eé]rg\w*|intoleran\w*|my\s+(?:son|daughter|kid|wife|husband|partner)\s+has)\b/i;
  // A message that names its own time replaces the kept one ("this weekend", "Friday", "Jan 3", "right now").
  const OWN_TIME = /\b(?:(?:next |this )?week(?:end)?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|now|fin de semana|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}|(?:0?[1-9]|1[0-2])\/\d{1,2}|\d{1,2}(?:st|nd|rd|th))\b/i;
  const ADDS_DETAIL = /^(?:and|also|but|with|without|near|in|for|only|just)\b/i;
  const SPANISH_HINT = /\b(?:baratos?|abiertos?|abiertas?|tarde|comida|vegan[oa]s?|d[oó]nde|qu[eé]|cerca de|esta noche|sin cover|menos de|bajo \$|gratis|en\s+(?:el|la)?\s*(?:montrose|midtown|heights|downtown|eado|galleria|katy|bellaire))\b/i;

  function emptyState() {
    return {
      budget: null,         // e.g. "$30" or "Free"
      time: null,           // e.g. "Tonight", "Tomorrow lunch", "Open late"
      area: null,           // e.g. "Montrose"
      dietary: null,        // e.g. "Halal", "Vegan", "Gluten-free"
      dietaryLocked: false, // true ONLY for explicit personal allergies
      party: null,          // e.g. "2"
      language: null,       // "es" | "en" | null
    };
  }

  function parseConstraints(message) {
    const msg = String(message || '').trim();
    const low = msg.toLowerCase();
    const out = {};

    const cap = msg.match(/(?:under|udner|undr|below|less than|max(?:imum)?|menos de|bajo)\s*\$?\s*(\d{1,4})/i)
      || msg.match(/\$\s*(\d{1,4})\s*(?:budget|cap|max|limit|or less|total|each)/i);
    if (cap) out.budget = '$' + (cap[1] || cap[2]);
    else if (/\b(?:free|no cover|\$0|gratis|sin cover)\b/i.test(low)) out.budget = 'Free';

    if (/\b(?:open late|past \d+\s*(?:pm|am)|late night|after midnight|abiert[oa]s?\s+tarde)\b/i.test(low)) out.time = 'Open late';
    else if (/\btomorrow\s+lunch\b/i.test(low)) out.time = 'Tomorrow lunch';
    else if (/\b(?:tomorrow|ma[nñ]ana)\b/i.test(low)) out.time = 'Tomorrow';
    else if (/\b(?:tonight|esta noche|hoy)\b/i.test(low)) out.time = 'Tonight';
    else if (/\bopen now\b/i.test(low)) out.time = 'Open now';

    for (const [label, aliases] of AREAS) {
      if (aliases.some(a => new RegExp('(?<![a-z])' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])', 'i').test(low))) {
        out.area = label;
        break;
      }
    }

    if (/\b(?:gluten[\s-]*free|sin gluten|celiac|cel[ií]ac[oa]?)\b/i.test(low)) {
      out.dietary = 'Gluten-free';
      out.dietaryLocked = PERSONAL_ALLERGY.test(msg);
    } else if (/\bhalal\b/i.test(low)) {
      out.dietary = 'Halal';
      out.dietaryLocked = false;
    } else if (/\bvegan[oa]?s?\b/i.test(low)) {
      out.dietary = 'Vegan';
      out.dietaryLocked = false;
    } else if (/\bvegetarian[oa]?s?\b/i.test(low)) {
      out.dietary = 'Vegetarian';
      out.dietaryLocked = false;
    }

    const party = msg.match(/\bfor\s+(\d{1,2})\b|\bparty of\s+(\d{1,2})\b|\b(\d{1,2})\s*(?:people|persons|guests|personas)\b/i);
    if (party) out.party = party[1] || party[2] || party[3];
    else if (/\bfor two\b|\bpara dos\b/i.test(low)) out.party = '2';

    if (SPANISH_HINT.test(low)) out.language = 'es';
    return out;
  }

  function createChipStore(initial) {
    const state = Object.assign(emptyState(), initial || {});
    const listeners = [];
    const emit = () => listeners.forEach(fn => { try { fn(Object.assign({}, state)); } catch (e) {} });

    function getState() { return Object.assign({}, state); }

    function onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }

    function setChip(key, value) {
      if (!(key in state) || key === 'dietaryLocked') return;
      const v = value == null ? null : String(value).trim() || null;
      state[key] = v;
      if (key === 'dietary' && !v) state.dietaryLocked = false;
      emit();
    }

    function removeChip(key) {
      if (!(key in state) || key === 'dietaryLocked') return;
      state[key] = null;
      if (key === 'dietary') state.dietaryLocked = false;
      emit();
    }

    function clearAll() {
      Object.assign(state, emptyState());
      emit();
    }

    function applyMessage(message) {
      const msg = String(message || '').trim();
      if (!msg) return getState();
      if (START_OVER.test(msg)) { clearAll(); return getState(); }

      const parsed = parseConstraints(msg);
      const isFollowUp = REFERS_BACK.test(msg);
      const hasNewTopic = !isFollowUp && /\b(?:bars?|clubs?|coffee|caf[eé]|music|live|museums?|parks?|brunch|lunch|dinner|breakfast|tacos?|sushi|pizza|ramen|steak|bakery|boba|matcha|ice cream|late night|comedy|movies?|date|hiking|trails?)\b/i.test(msg);

      if (hasNewTopic) {
        // Clear casual constraints on unrelated topic change; keep explicit personal allergies!
        state.budget = null;
        state.time = null;
        state.area = null;
        state.party = null;
        state.language = null;
        if (!state.dietaryLocked) {
          state.dietary = null;
        }
      }

      // The bar never draws a 'Tonight' chip, so it is kept only for a follow-up or an added detail.
      const unseen = String(state.time || '').toLowerCase() === 'tonight' && !isFollowUp && !ADDS_DETAIL.test(msg);
      if (unseen || OWN_TIME.test(msg)) state.time = null;

      // Apply explicit values from the new message (replacement semantics).
      Object.keys(parsed).forEach(k => {
        if (k === 'dietaryLocked') return;
        state[k] = parsed[k];
      });
      if ('dietary' in parsed) {
        state.dietaryLocked = !!parsed.dietaryLocked || (state.dietaryLocked && parsed.dietary === 'Gluten-free');
      }
      emit();
      return getState();
    }

    function formatQueryPrefix(baseQuery) {
      const q = String(baseQuery || '').trim();
      const parts = [];
      const low = q.toLowerCase();
      if (state.budget && !/\$|\bfree\b|\bno cover\b|\bgratis\b/i.test(low)) parts.push(state.budget === 'Free' ? 'free no cover' : 'under ' + state.budget);
      if (state.time && !low.includes(state.time.toLowerCase())) parts.push(state.time.toLowerCase());
      if (state.area && !low.includes(state.area.toLowerCase())) parts.push('in ' + state.area);
      if (state.dietary && !low.includes(state.dietary.toLowerCase())) parts.push(state.dietary.toLowerCase());
      if (state.party && !/\bfor\s+\d+|\bparty of\b/i.test(low)) parts.push('for ' + state.party);
      if (!parts.length) return q;
      return `${q} (${parts.join(', ')})`;
    }

    return { getState, onChange, setChip, removeChip, clearAll, applyMessage, formatQueryPrefix };
  }

  const LABELS = { budget: 'Budget', time: 'Time', area: 'Area', dietary: 'Dietary', party: 'Party', language: 'Lang' };

  function mountUI(formEl) {
    if (!formEl || typeof document === 'undefined' || document.getElementById('naviChipsBar')) return null;
    const store = createChipStore();
    const css = document.createElement('style');
    css.textContent = `.nv-chips{display:flex;gap:6px;flex-wrap:wrap;padding:6px 12px 2px;align-items:center}.nv-chips[hidden]{display:none}.nv-chip{display:inline-flex;align-items:center;gap:5px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;font:500 12px/1.2 Inter,system-ui,sans-serif;padding:4px 8px 4px 10px}.nv-chip.locked{border-color:rgba(255,18,56,.55)}.nv-chip button{background:none;border:0;color:inherit;padding:0;cursor:pointer;font:inherit;line-height:1}.nv-chip .x{opacity:.7;font-size:14px;padding-left:2px}html[data-theme=light] .nv-chip{background:#f3f4f6;border-color:#d8dbe3;color:#111216}`;
    document.head.appendChild(css);

    const bar = document.createElement('div');
    bar.id = 'naviChipsBar';
    bar.className = 'nv-chips';
    bar.hidden = true;
    bar.setAttribute('aria-label', 'Active search constraints');
    formEl.parentNode.insertBefore(bar, formEl);

    const render = st => {
      const activeMode = (typeof window !== 'undefined' && window.NAVI_CC && window.NAVI_CC.getActiveMode) ? window.NAVI_CC.getActiveMode() : null;
      const entries = Object.keys(LABELS).filter(k => {
        if (!st[k]) return false;
        if (k === 'time' && (activeMode || String(st[k]).toLowerCase() === 'tonight')) return false;
        return true;
      });
      bar.hidden = !entries.length;
      bar.innerHTML = entries.map(k => {
        const val = k === 'language' ? (st[k] === 'es' ? 'Español' : 'English') : st[k];
        const locked = k === 'dietary' && st.dietaryLocked;
        return `<span class="nv-chip${locked ? ' locked' : ''}" data-chip="${k}"><button type="button" data-edit="${k}" title="Edit ${LABELS[k]}">${LABELS[k]}: <b>${String(val).replace(/[<>&"]/g, '')}</b>${locked ? ' (allergy)' : ''}</button><button type="button" class="x" data-rm="${k}" aria-label="Remove ${LABELS[k]}">×</button></span>`;
      }).join('');
    };

    bar.addEventListener('click', async e => {
      const rm = e.target.closest('[data-rm]');
      if (rm) { store.removeChip(rm.dataset.rm); return; }
      const ed = e.target.closest('[data-edit]');
      if (ed) {
        const k = ed.dataset.edit, cur = store.getState()[k] || '';
        const next = await root.NAVI_ASK.text(`${LABELS[k]} (leave it empty to clear)`, cur, 'Save');
        if (next !== null) store.setChip(k, next);
      }
    });

    store.onChange(render);
    render(store.getState());
    return store;
  }

  const API = { createChipStore, parseConstraints, mountUI, emptyState };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.NAVI_CHIPS = API;
})(typeof window !== 'undefined' ? window : null);
