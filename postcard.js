/* Postcards (Ammar, 24 Dec 2026: "Build your little planet and postcards next"). A plan, or a person's little planet, as a picture to
   send: the title, the little people, the stops and their times. The picture is drawn on this device and goes only where the person
   sends it. A plan's postcard goes with the plan's link, so a friend opens the same day (moments_more.js makes the link).
   NAVI_POSTCARD.plan(payload, url), NAVI_POSTCARD.planet(places). */
(function (root) {
  'use strict';
  const W = 1080, H = 1350, INK = '#1e1b2e', SOFT = '#6b6478', PAPER = '#fff4de', NIGHT = '#0b1026', PASTEL = ['#ffd36e', '#8fd8c4', '#a9c4ff', '#ffbf86', '#c9b6f2'];
  const FONT = 'Inter, system-ui, sans-serif', ROWS = 5;
  /* What a plan's postcard says: at most five lines of stops, the last one counting the rest. */
  function words(p) {
    const s = (p.s || []).filter(x => x && x.n), first = s.find(x => x.tm), over = s.length > ROWS, shown = over ? s.slice(0, ROWS - 1) : s;
    return { title: p.t || 'A day out', sub: `${s.length} ${s.length === 1 ? 'stop' : 'stops'}${first ? ` · starts ${first.tm}` : ''}`,
      rows: shown.map((x, i) => ({ k: String(i + 1), n: x.n, tm: x.tm || '' })).concat(over ? [{ k: '+', n: `and ${s.length - shown.length} more stops`, tm: '' }] : []) };
  }
  root.NAVI_POSTCARD = { words };
  if (!root.document) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const said = t => { try { toast(t); } catch (e) {} };
  const css = document.createElement('style');
  css.textContent = `.nvpc{flex:0 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 16px calc(16px + env(safe-area-inset-bottom))}.nvpc-pic{display:block;width:min(100%,30vh);aspect-ratio:4/5;margin:0 auto;border-radius:16px;background:${PAPER}}
  .nvpc input{display:block;width:100%;box-sizing:border-box;height:46px;margin-top:14px;padding:0 14px;border-radius:12px;border:1px solid #26262b;background:#0d0d10;color:#fff;font:500 16px ${FONT}}
  .nvpc .plgo{margin-top:12px}.nvpc-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.nvpc-two.one{grid-template-columns:1fr}.nvpc .plgo:disabled{opacity:.6}
  .nvpc p{margin:12px 0 0;text-align:center;font-size:13px;line-height:1.4;color:var(--muted,#9b9ba1)}
  html[data-theme=light] .nvpc input{background:#fff;border-color:#d6d7dd;color:#111216}`;
  document.head.appendChild(css);

  const STYLE = '<style>.nvp-land{fill:#4f8f7a}.nvp-city{opacity:.8}.nvp-win{fill:#fff3c4}.nvp-day{display:none}.nvpl-spot{fill:#8b8ea6;opacity:.45}.nvpl-hill{fill:#fff;opacity:.1}</style>';
  const picture = (box, w, h, inner) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('drawing'));
    i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">${STYLE}${inner}</svg>`); });
  function round(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function text(c, t, x, y, max, weight, size, min, color, align) {
    c.fillStyle = color; c.textAlign = align || 'left'; let s = size; const set = () => { c.font = `${weight} ${s}px ${FONT}`; };
    set(); while (s > min && c.measureText(t).width > max) { s -= 2; set(); }
    let out = t; if (c.measureText(out).width > max) { const l = [...t]; while (l.length > 1 && c.measureText(l.join('').trimEnd() + '…').width > max) l.pop(); out = l.join('').trimEnd() + '…'; }
    c.fillText(out, x, y);
  }
  async function draw(card, note) {
    try { await Promise.all(['500', '700'].map(w => document.fonts.load(`${w} 40px Inter`))); } catch (e) {}
    const art = await card.art(), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic';
    text(c, card.title, 64, 134, W - 128, 700, 76, 48, INK); text(c, note || card.sub, 64, 194, W - 128, 500, 36, 28, SOFT);
    const top = 236, h = card.rows.length ? 500 : 900;
    c.save(); round(c, 64, top, W - 128, h, 48); c.clip(); c.fillStyle = NIGHT; c.fillRect(64, top, W - 128, h);
    const k = Math.min((W - 128) / art.width, h / art.height), aw = art.width * k, ah = art.height * k; c.drawImage(art, (W - aw) / 2, top + h - ah - (card.lift ? (h - ah) / 2 : 0), aw, ah); c.restore();
    card.rows.forEach((r, i) => { const y = top + h + 66 + i * 88;
      c.fillStyle = PASTEL[i % 5]; c.beginPath(); c.arc(92, y, 28, 0, 7); c.fill(); text(c, r.k, 92, y + 11, 50, 700, 30, 24, INK, 'center');
      text(c, r.n, 144, y + 13, W - 144 - 64 - (r.tm ? 200 : 0), 700, 38, 32, INK); if (r.tm) text(c, r.tm, W - 64, y + 12, 190, 500, 32, 26, SOFT, 'right'); });
    text(c, 'LETSNAVI', 64, H - 44, 400, 700, 34, 34, INK); const at = 64 + c.measureText('LETSNAVI').width + 18; c.fillStyle = '#FF1238'; c.beginPath(); c.arc(at, H - 56, 9, 0, 7); c.fill();
    text(c, card.foot, W - 64, H - 44, 560, 500, 30, 24, SOFT, 'right');
    return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('picture'))), 'image/png'));
  }
  function show(card) {
    const S = window.NAVI_SOCIAL; if (!S || !S.sheet) { said('Postcards did not open. Try again in a moment.'); return; }
    let file = null, pic = '', turn = 0, timer = 0;
    const s = S.sheet('Send a postcard', () => { turn++; clearTimeout(timer); if (pic) URL.revokeObjectURL(pic); }), box = document.createElement('div'); box.className = 'nvpc';
    box.innerHTML = `<img class="nvpc-pic" alt="${esc(`Postcard: ${card.title}. ${card.sub}`)}"><input type="text" maxlength="60" placeholder="Write a line (optional)" aria-label="A line for the postcard">
      <button type="button" class="plgo" data-send disabled>Drawing…</button><div class="nvpc-two${card.url ? '' : ' one'}"><button type="button" class="plgo ghost" data-save disabled>Save picture</button>${card.url ? '<button type="button" class="plgo ghost" data-link>Copy link</button>' : ''}</div><p>${esc(card.help)}</p>`;
    s.el.appendChild(box);
    const img = box.querySelector('img'), input = box.querySelector('input'), send = box.querySelector('[data-send]'), save = box.querySelector('[data-save]'), help = box.querySelector('p');
    async function paint() {
      const mine = ++turn; send.disabled = save.disabled = true;
      try {
        const b = await draw(card, input.value.trim()); if (mine !== turn) return;
        file = new File([b], 'letsnavi-postcard.png', { type: 'image/png' }); if (pic) URL.revokeObjectURL(pic); pic = URL.createObjectURL(b); img.src = pic;
        send.disabled = save.disabled = false; send.textContent = 'Send postcard';
      } catch (e) { if (mine !== turn) return; send.disabled = false; send.textContent = 'Try again'; file = null; help.textContent = 'The picture did not draw. Try again.'; }
    }
    input.addEventListener('input', () => { turn++; send.disabled = save.disabled = true; clearTimeout(timer); timer = setTimeout(paint, 350); });
    const keep = () => { const a = document.createElement('a'); a.href = pic; a.download = 'letsnavi-postcard.png'; document.body.appendChild(a); a.click(); a.remove(); help.textContent = 'If the picture did not save, press and hold it.'; };
    const copy = async () => { try { await navigator.clipboard.writeText(card.url); said('Link copied.'); return true; } catch (e) { try { window.prompt('Copy the link:', card.url); } catch (x) {} return false; } };
    send.addEventListener('click', async () => {
      if (!file) { help.textContent = card.help; paint(); return; }
      const full = { files: [file], title: card.title, ...(card.url ? { url: card.url } : {}) }, only = { files: [file] };
      let can = null; try { can = navigator.canShare && navigator.share ? (navigator.canShare(full) ? full : navigator.canShare(only) ? only : null) : null; } catch (e) {}
      if (!can) { keep(); if (card.url) await copy(); return; } // no share sheet with pictures here: the picture is saved and the link copied
      try { await navigator.share(can); } catch (e) { if (!e || e.name !== 'AbortError') { keep(); if (card.url) await copy(); } }
    });
    save.addEventListener('click', keep); const l = box.querySelector('[data-link]'); if (l) l.addEventListener('click', copy);
    paint(); return s;
  }
  Object.assign(root.NAVI_POSTCARD, {
    plan(p, url) { const w = words(p); return show({ ...w, url, foot: 'Open the same day in the app', help: 'Your friend can open the link and use this plan.', art: () => picture('0 0 240 126', 1904, 1000, NAVI_FOLK.scene('postcard')) }); },
    planet(n) { return show({ title: 'My little planet', sub: NAVI_PLANET.line(n), rows: [], lift: true, foot: 'letsnavi.com', help: 'One building for each place you explored.', art: () => picture('0 0 340 340', 1200, 1200, NAVI_PLANET.art(n)) }); }
  });
})(typeof window === 'undefined' ? globalThis : window);
