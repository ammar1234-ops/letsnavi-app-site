/* The social layer of app.letsnavi.com (Ammar, 27 Nov 2026: "Comments don't work", "you should be able to swipe down on people's
   posts to scroll through like Instagram", "community is missing messages and notifications"). Built on the same backend as the
   app's own Community (/api/moments, /api/conversations, /api/notifications), drawn in the map's own look, light and dark.
   - NAVI_SOCIAL.openFeed(moments, start): a person's posts as one feed you scroll down through, opened at the one tapped; each post
     whole, with its like, its comments and a way to share it.
   - Comments: read and write, in a sheet over the feed.
   - Community's header: Activity (the bell) and Messages (the paper plane), each with its unread count. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => { n = +n || 0; return n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); };
  const ago = d => { const s = (Date.now() - new Date(d).getTime()) / 1000; if (!(s >= 0)) return ''; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h'; if (s < 604800) return Math.floor(s / 86400) + 'd'; return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  const I = {
    camera: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.6-4.6-9.6-9.2C.9 7.9 3.1 4 7 4c2 0 3.6 1.1 5 2.8C13.4 5.1 15 4 17 4c3.9 0 6.1 3.9 4.6 7.3-2 4.6-9.6 9.2-9.6 9.2Z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.2-4.1A8.5 8.5 0 1 1 20.5 11.5Z"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4-7.5L3 9.5Z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4-7.5L3 9.5Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    dots: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  };
  const css = `
  .nvs-layer{position:fixed;inset:0;bottom:var(--kb,0px);z-index:70;display:flex;flex-direction:column;background:var(--ink,#050506);color:var(--text,#fff);animation:nvs-in .22s ease-out}
  @keyframes nvs-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
  .nvs-top{flex:none;display:flex;align-items:center;gap:10px;padding:calc(10px + var(--ln-top,0px)) 14px 10px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .nvs-top h2{margin:0;font:700 17px/1 Inter,system-ui,sans-serif;flex:1}
  .nvs-ib{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;cursor:pointer;position:relative;padding:0}
  .nvs-ib .nvs-dot{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--red,#ff1238);color:#fff;font:700 11px/18px Inter,sans-serif;text-align:center}
  .nvs-ib .nvs-dot[hidden]{display:none}
  .nvs-scroll{position:relative;flex:1;overflow-x:hidden;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(24px + var(--tabh,58px))}
  .nvs-post{max-width:560px;margin:0 auto 18px}
  .nvs-ph{display:flex;align-items:center;gap:10px;padding:12px 14px}
  .nvs-av{flex:none;width:34px;height:34px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;font:700 14px/1 var(--mono,"Roboto Mono",monospace);overflow:hidden}
  .nvs-av img{width:100%;height:100%;object-fit:cover}
  .nvs-ph b{font-size:14px}.nvs-ph small{display:block;color:var(--muted,#9b9ba1);font-size:12px;margin-top:2px}
  .nvs-img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--fill-2,#15161b)}
  .nvs-acts{display:flex;align-items:center;gap:16px;padding:10px 12px 4px}
  .nvs-acts button{border:0;background:transparent;color:inherit;padding:2px;cursor:pointer;display:inline-flex}
  .nvs-acts .on{color:var(--red,#ff1238)}.nvs-acts .on svg{fill:currentColor}
  .nvs-acts .pop svg{animation:nvs-pop .35s ease}
  @keyframes nvs-pop{40%{transform:scale(1.3)}}
  .nvs-likes{padding:4px 14px 0;font-weight:700;font-size:14px}
  .nvs-cap{padding:6px 14px 0;font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}.nvs-cap b{margin-right:6px}
  .nvs-more{display:block;border:0;background:transparent;color:var(--muted,#9b9ba1);font-size:14px;padding:6px 14px 0;cursor:pointer}
  .nvs-place{display:block;padding:4px 14px 0;color:var(--muted,#9b9ba1);font-size:12.5px}
  .nvs-sheet{position:fixed;left:0;right:0;bottom:var(--kb,0px);z-index:72;max-height:calc(78vh - var(--kb,0px));display:flex;flex-direction:column;background:var(--panel-solid,#0d0d10);color:var(--text,#fff);
    border-radius:22px 22px 0 0;border-top:1px solid var(--line-2,#2a2c33);box-shadow:0 -18px 50px rgba(0,0,0,.45);animation:nvs-up .24s ease-out;padding-bottom:var(--ln-bottom,0px)}
  @keyframes nvs-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
  .nvs-scrim{position:fixed;inset:0;z-index:71;background:rgba(0,0,0,.45)}
  .nvs-sheet header{display:flex;align-items:center;justify-content:center;position:relative;padding:12px 14px;border-bottom:1px solid var(--line-2,#2a2c33);font-weight:700}
  .nvs-sheet header .nvs-ib{position:absolute;right:10px;top:6px;width:34px;height:34px}
  .nvs-list{flex:1;overflow:auto;overscroll-behavior:contain;padding:6px 0}
  .nvs-row{display:flex;gap:10px;padding:10px 14px;align-items:flex-start;width:100%;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
  .nvs-row .t{flex:1;min-width:0;font-size:14px;line-height:1.4;overflow-wrap:anywhere}.nvs-row .t small{display:block;color:var(--muted,#9b9ba1);font-size:12px;margin-top:3px}
  .nvs-row.unread .t{font-weight:600}.nvs-row .u{flex:none;width:9px;height:9px;border-radius:50%;background:var(--red,#ff1238);margin-top:12px}
  .nvs-empty{padding:34px 18px;text-align:center;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5}.nvs-empty b{display:block;color:var(--text,#fff);font-size:16px;margin-bottom:6px}
  .nvs-write .nvs-att{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}
  .nvs-att-prev{flex:none;position:relative;align-self:flex-start;margin:8px 12px 0;width:84px;height:84px;border-radius:14px;overflow:hidden;border:0}
  .nvs-att-prev[hidden]{display:none}.nvs-att-prev img{width:100%;height:100%;object-fit:cover;display:block}
  .nvs-att-prev button{position:absolute;top:4px;right:4px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}.nvs-att-prev svg{width:14px;height:14px}
  .nvs-write{flex:none;display:flex;gap:8px;align-items:center;padding:10px 12px;border-top:1px solid var(--line-2,#2a2c33)}
  .nvs-write [hidden]{display:none!important}
  .nvs-write input{flex:1;min-width:0;height:44px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;padding:0 16px;font:15px Inter,system-ui,sans-serif;outline:none}
  .nvs-write input:focus{border-color:var(--red,#ff1238)}
  .nvs-write button{flex:none;height:44px;padding:0 18px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:700 14px Inter,sans-serif;cursor:pointer}
  .nvs-write button:disabled{opacity:.45;cursor:default}
  .nvs-note{padding:8px 14px;color:var(--red,#ff1238);font-size:13px}
  .nvs-req{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:var(--red,#ff1238);color:#fff;font:700 11px/1.4 Inter,sans-serif;vertical-align:1px}
  .nvs-msgs{flex:1;overflow:auto;overscroll-behavior:contain;padding:12px 12px 4px;display:flex;flex-direction:column;gap:6px}
  .nvs-b{max-width:78%;padding:9px 13px;border-radius:18px;font-size:14.5px;line-height:1.4;overflow-wrap:anywhere;background:var(--fill-2,#15161b);align-self:flex-start}
  .nvs-b.me{align-self:flex-end;background:var(--red,#ff1238);color:#fff}
  .nvs-b.nvs-imgonly,html[data-theme=light] .nvs-b.nvs-imgonly{padding:0!important;background:transparent!important;border:0!important;border-radius:16px;overflow:hidden}
  .nvs-b img{display:block;max-width:240px;border-radius:16px}
  .nvs-mic{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}
  .nvs-mic.rec{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff;animation:nvs-pulse 1s ease-in-out infinite}
  @keyframes nvs-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
  .nvs-voice{display:flex;align-items:center;gap:10px;min-width:170px}
  .nvs-voice button{flex:none;width:32px;height:32px;border-radius:50%;border:0;background:rgba(255,255,255,.18);color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
  html[data-theme=light] .nvs-b:not(.me) .nvs-voice button{background:rgba(0,0,0,.08)}
  .nvs-vwave{flex:1;display:flex;align-items:center;gap:2.5px;height:22px}
  .nvs-vwave i{flex:1;max-width:3px;border-radius:2px;background:currentColor;opacity:.45;transition:opacity .15s}
  .nvs-voice.playing .nvs-vwave i{opacity:.95}
  .nvs-voice span{flex:none;font:600 12px/1 var(--mono,"Roboto Mono",monospace);font-variant-numeric:tabular-nums;opacity:.85}
  .cmbar .nvs-hd{margin-left:auto;display:flex;gap:8px}
  .nvs-pick{display:grid;place-items:center;aspect-ratio:4/5;max-height:46vh;width:100%;border-radius:16px;border:1.5px dashed var(--line-3,#3a3d47);cursor:pointer;overflow:hidden;background:var(--fill-2,#15161b)}
  .nvs-pickin{color:var(--muted,#9b9ba1);font-weight:600}
  .nvs-pick img{width:100%;height:100%;object-fit:cover}
  .nvs-cap-in{width:100%;min-height:76px;margin-top:12px;border-radius:14px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;padding:12px 14px;font:15px/1.4 Inter,system-ui,sans-serif;resize:vertical;outline:none}
  .nvs-cap-in:focus{border-color:var(--red,#ff1238)}
  .nvs-vis{display:flex;gap:8px;margin-top:12px}
  .nvs-vis button{flex:1;height:38px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;font:600 13px Inter,sans-serif;cursor:pointer}
  .nvs-vis button[aria-checked=true]{border-color:var(--red,#ff1238);background:rgba(255,18,56,.12);color:var(--red,#ff1238)}
  .nvs-dots{flex:none;margin-left:auto;width:36px;height:36px;border:0;border-radius:999px;background:transparent;color:inherit;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
  .nvs-row .nvs-dots{margin:-6px -6px 0 0;width:32px;height:32px;color:var(--muted,#9b9ba1)}
  .nvs-top .nvs-dots{border:1px solid var(--line-2,#2a2c33);width:40px;height:40px}
  .nvs-menu{display:flex;flex-direction:column;padding:6px 0 10px}
  .nvs-menu button{height:52px;border:0;border-bottom:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;text-align:center}
  .nvs-menu button:last-child{border-bottom:0}.nvs-menu button.danger{color:var(--red,#ff1238)}.nvs-menu button:disabled{opacity:.5}
  .nvs-why{margin:6px 18px 10px;color:var(--muted,#9b9ba1);font-size:13.5px;line-height:1.45;text-align:center}
  .nvs-feed{padding-top:6px}.nvs-feed .nvs-post{margin-bottom:22px}
  .nvs-b{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  html[data-theme=light] .nvs-layer{background:#f6f6f8;color:#111216}
  html[data-theme=light] .nvs-sheet{background:#fff;color:#111216}
  html[data-theme=light] .nvs-b{background:#ececf0}
  html[data-theme=light] .nvs-b.me,.nvs-b.me{background:var(--red,#ff1238);color:#fff}
  @media (prefers-reduced-motion:reduce){.nvs-layer,.nvs-sheet,.nvs-acts .pop svg{animation:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const avatar = p => { const n = (p && (p.display_name || p.username)) || '?';
    const ch = esc(n.charAt(0).toUpperCase());
    return `<span class="nvs-av">${p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" data-fb="${ch}" onerror="this.parentNode.textContent=this.dataset.fb||'?'">` : ch}</span>`; };
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { window.NAVI_API && NAVI_API.signin && NAVI_API.signin(); } catch (e) {} };

  function layer(title, onBack) {
    const el = document.createElement('div'); el.className = 'nvs-layer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="nvs-top"><button type="button" class="nvs-ib" data-back aria-label="Back">${I.back}</button><h2>${esc(title)}</h2></div><div class="nvs-scroll"></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key); if (onBack) onBack(); };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.nvs-sheet')) close(); };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }
  function sheet(title) {
    const scrim = document.createElement('div'); scrim.className = 'nvs-scrim';
    const el = document.createElement('div'); el.className = 'nvs-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<header>${esc(title)}<button type="button" class="nvs-ib" data-x aria-label="Close">${I.close}</button></header>`;
    const close = () => { scrim.remove(); el.remove(); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    scrim.addEventListener('click', close); el.querySelector('[data-x]').addEventListener('click', close); document.addEventListener('keydown', key);
    document.body.appendChild(scrim); document.body.appendChild(el); return { el, close };
  }

  /* ---- Report and block (App Review 1.2; the same endpoints and reasons as the app's own Community). Every post, comment, message and
     person someone else made can be reported, and its author blocked: blocked people stop seeing each other's content. */
  let meId;
  // AT-17 (5 Dec 2026, C2): after switching accounts, your own post offers your own items, not Report and Block on yourself
  window.addEventListener('navi:auth', () => { meId = undefined; });
  window.addEventListener('storage', e => { if (e.key === 'atlas.signedin') meId = undefined; });
  async function myId() {
    if (meId !== undefined) return meId;
    if (!signedIn()) return null;
    const r = await api('/api/people/me'); meId = r.status === 200 && r.j && r.j.id != null ? String(r.j.id) : null; return meId;
  }
  const REASONS = [['spam', 'Spam'], ['nudity', 'Nudity or sexual content'], ['harassment', 'Harassment or bullying'], ['violence', 'Violence or danger'], ['other', 'Something else']];
  const ok = s => (s >= 200 && s < 300) || s === 409;
  function said(text) {
    try { if (typeof toast === 'function') { toast(text); return; } } catch (e) {}
    const s = sheet('LETSNAVI'); s.el.insertAdjacentHTML('beforeend', `<div class="nvs-empty">${esc(text)}</div>`); setTimeout(s.close, 2400);
  }
  function menu(title, items) {
    const s = sheet(title);
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-menu">${items.map((it, i) => `<button type="button" data-i="${i}"${it.danger ? ' class="danger"' : ''}>${esc(it.label)}</button>`).join('')}</div>`);
    s.el.querySelector('.nvs-menu').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; s.close(); items[+b.dataset.i].run(); });
  }
  function report(path, what) {
    if (!signedIn()) { needSignIn(); return; }
    const s = sheet(`Report ${what}`);
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-menu"><p class="nvs-why">Why are you reporting ${esc(what)}? Our team reviews every report within 24 hours.</p>${REASONS.map(([k, l]) => `<button type="button" data-r="${k}">${l}</button>`).join('')}</div>`);
    s.el.querySelector('.nvs-menu').addEventListener('click', async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      s.el.querySelectorAll('[data-r]').forEach(x => { x.disabled = true; });
      const r = await api(path, { method: 'POST', body: JSON.stringify({ reason: b.dataset.r }) }); s.close();
      said(ok(r.status) ? 'Thanks for telling us. Our team will review it within 24 hours.' : r.status === 401 ? 'Sign in to report.' : 'Your report did not send. Try again.');
    });
  }
  function block(person, onBlocked) {
    if (!signedIn()) { needSignIn(); return; }
    const u = person.username || person.display_name || 'this person', s = sheet(`Block @${u}?`);
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-menu"><p class="nvs-why">You stop seeing each other's posts, comments and messages.</p>
      <button type="button" data-yes class="danger">Block @${esc(u)}</button><button type="button" data-no>Cancel</button></div>`);
    s.el.querySelector('[data-no]').addEventListener('click', s.close);
    s.el.querySelector('[data-yes]').addEventListener('click', async () => {
      const r = await api('/api/blocks', { method: 'POST', body: JSON.stringify({ user_id: person.id }) }); s.close();
      if (ok(r.status)) { said(`You blocked @${u}.`); if (onBlocked) onBlocked(); } else said(r.status === 401 ? 'Sign in to block.' : 'That did not work. Try again.');
    });
  }
  /* What can be done with someone else's thing: report it, report them, block them. Your own shows only what is yours to do. */
  async function othersMenu(title, author, reportPath, what, onBlocked, extra = []) {
    const me = await myId(), mine = me && author && String(author.id) === me, u = author && (author.username || author.display_name);
    const items = [...extra];
    if (!mine) {
      if (reportPath) items.push({ label: `Report ${what}`, run: () => report(reportPath, what) });
      if (author && author.id != null) {
        items.push({ label: `Report @${u}`, run: () => report(`/api/people/${encodeURIComponent(author.id)}/reports`, `@${u}`) });
        items.push({ label: `Block @${u}`, danger: true, run: () => block(author, onBlocked) });
      }
    }
    if (!items.length) return;
    menu(title, items);
  }

  /* ---- comments */
  const linkMentions = s => esc(s).replace(/(^|[^a-zA-Z0-9._])@([a-zA-Z0-9._]{2,30})/g, '$1<button type="button" class="nvs-mention" data-mention="$2">@$2</button>');
  async function comments(m, onCount) {
    const s = sheet('Comments');
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-list"><div class="nvs-empty">Loading…</div></div><div class="nvs-note" hidden></div>
      <form class="nvs-write"><input type="text" maxlength="500" placeholder="${signedIn() ? 'Add a comment…' : 'Sign in to comment'}" aria-label="Add a comment"><button type="submit" disabled>Post</button></form>`);
    const list = s.el.querySelector('.nvs-list'), form = s.el.querySelector('form'), input = form.querySelector('input'), btn = form.querySelector('button'), note = s.el.querySelector('.nvs-note');
    if (window.NAVI_PEOPLE && NAVI_PEOPLE.attachMentions) NAVI_PEOPLE.attachMentions(input, { above: true });
    const row = c => `<div class="nvs-row" data-cid="${esc(c.id)}">${avatar(c.author)}<div class="t"><b>${esc(c.author.username)}</b> ${linkMentions(c.text)}<small>${ago(c.created_at)}</small></div><button type="button" class="nvs-dots" data-cmenu aria-label="More options for this comment">${I.dots}</button></div>`;
    const r = await api(`/api/moments/${encodeURIComponent(m.id)}/comments`);
    const all = r.status === 200 && r.j && Array.isArray(r.j.comments) ? r.j.comments : [];
    if (r.status === 401) { list.innerHTML = '<div class="nvs-empty"><b>Sign in to see comments</b>Comments are for people with a LETSNAVI account.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; list.querySelector('[data-nvsin]').addEventListener('click', () => { s.close(); needSignIn(); }); }
    else list.innerHTML = all.length ? all.map(row).join('') : '<div class="nvs-empty"><b>No comments yet</b>Start the conversation.</div>';
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-cmenu]'); if (!b) return;
      const el = b.closest('[data-cid]'), c = all.find(x => String(x.id) === el.dataset.cid); if (!c) return;
      othersMenu('Comment', c.author, `/api/moments/${encodeURIComponent(m.id)}/comments/${encodeURIComponent(c.id)}/reports`, 'this comment',
        () => { list.querySelectorAll('[data-cid]').forEach(x => { const o = all.find(y => String(y.id) === x.dataset.cid); if (o && o.author && String(o.author.id) === String(c.author.id)) x.remove(); }); });
    });
    input.addEventListener('input', () => { btn.disabled = !input.value.trim(); });
    input.addEventListener('focus', () => { if (!signedIn()) { s.close(); needSignIn(); } });
    form.addEventListener('submit', async e => {
      e.preventDefault(); const text = input.value.trim(); if (!text) return; btn.disabled = true; note.hidden = true;
      const p = await api(`/api/moments/${encodeURIComponent(m.id)}/comments`, { method: 'POST', body: JSON.stringify({ text }) });
      if (p.status === 201 && p.j) {
        if (!all.length) list.innerHTML = ''; all.push(p.j); list.insertAdjacentHTML('beforeend', row(p.j)); list.scrollTop = list.scrollHeight;
        input.value = ''; m.comment_count = (m.comment_count || 0) + 1; onCount && onCount(m.comment_count);
      } else {
        note.hidden = false;
        note.textContent = p.status === 401 ? 'Sign in to comment.' : p.status === 422 ? ((p.j && p.j.detail && (p.j.detail.message || p.j.detail)) || 'That comment cannot be posted.') : p.status === 429 ? 'You have written a lot of comments today. Try again tomorrow.' : 'Your comment did not send. Try again.';
        btn.disabled = false;
      }
    });
  }

  /* ---- the feed */
  function card(m) {
    const a = m.author || {}, liked = !!m.liked_by_me;
    const locLabel = (m.place && m.place.name) || (m.location && m.location.text) || '';
    return `<article class="nvs-post" data-id="${esc(m.id)}">
      <div class="nvs-ph">${avatar(a)}<div><b>${esc(a.username || '')}</b>${locLabel ? `<small>${esc(locLabel)}</small>` : ''}</div><button type="button" class="nvs-dots" data-menu aria-label="More options for this moment">${I.dots}</button></div>
      <img class="nvs-img" src="${esc(m.photo_url)}" alt="${esc(m.caption || 'Moment')}" loading="lazy" decoding="async">
      <div class="nvs-acts"><button type="button" data-like class="${liked ? 'on' : ''}" aria-label="${liked ? 'Unlike' : 'Like'}" aria-pressed="${liked}">${I.heart}</button>
        <button type="button" data-com aria-label="Comments">${I.comment}</button><button type="button" data-share aria-label="Share">${I.share}</button></div>
      <div class="nvs-likes" data-count>${num(m.like_count)} ${+m.like_count === 1 ? 'like' : 'likes'}</div>
      ${m.caption ? `<div class="nvs-cap"><b>${esc(a.username || '')}</b>${linkMentions(m.caption)}</div>` : ''}
      <button type="button" class="nvs-more" data-com>${m.comment_count ? `View ${m.comment_count === 1 ? 'the comment' : `all ${num(m.comment_count)} comments`}` : 'Add a comment'}</button>
      <span class="nvs-place">${ago(m.created_at)}</span></article>`;
  }
  function openFeed(moments, start = 0, title = 'Posts') {
    if (!moments || !moments.length) return;
    const L = layer(title);
    L.body.innerHTML = moments.map(card).join('');
    const target = L.body.children[Math.max(0, Math.min(start, moments.length - 1))];
    requestAnimationFrame(() => { if (target) L.body.scrollTop = target.offsetTop - 4; });
    wire(L.body, moments);
  }
  /* A feed's buttons: like, comments, share, and the more menu (report the moment, report or block its author). */
  function wire(box, moments) {
    const byId = id => moments.find(x => String(x.id) === id);
    box.addEventListener('click', async e => {
      const post = e.target.closest('.nvs-post'); if (!post) return; const m = byId(post.dataset.id); if (!m) return;
      if (e.target.closest('[data-menu]')) {
        const url = `https://app.letsnavi.com/?moment=${encodeURIComponent(m.id)}`;
        const isMine = !!((await myId()) && m.author && String(m.author.id) === meId && window.NAVI_SHARE);
        const authorActs = isMine ? [
          { label: 'Edit caption', run: () => NAVI_SHARE.editCaption && NAVI_SHARE.editCaption(m, nm => {
            m.caption = nm.caption != null ? nm.caption : m.caption;
            let capEl = post.querySelector('.nvs-cap');
            if (m.caption) {
              if (!capEl) { capEl = document.createElement('div'); capEl.className = 'nvs-cap'; post.querySelector('.nvs-likes').insertAdjacentElement('afterend', capEl); }
              capEl.innerHTML = `<b>${esc((m.author && m.author.username) || '')}</b>${linkMentions(m.caption)}`;
            } else if (capEl) capEl.remove();
          }) },
          { label: (m.place && m.place.name) || (m.location && m.location.text) ? 'Edit location' : 'Add location', run: () => NAVI_SHARE.editPlace(m, nm => {
            m.place = nm.place || null; m.location = nm.location || null;
            const loc = (m.place && m.place.name) || (m.location && m.location.text) || '';
            const sm = post.querySelector('.nvs-ph div');
            if (sm) {
              let el = sm.querySelector('small');
              if (loc) { if (!el) { el = document.createElement('small'); sm.appendChild(el); } el.textContent = loc; }
              else if (el) el.remove();
            }
          }) },
        ] : [];
        othersMenu('Moment', m.author, `/api/moments/${encodeURIComponent(m.id)}/reports`, 'this moment',
          () => { const who = m.author && String(m.author.id); box.querySelectorAll('.nvs-post').forEach(x => { const o = byId(x.dataset.id); if (o && o.author && String(o.author.id) === who) x.remove(); }); },
          [{ label: 'Copy link', run: async () => { try { await navigator.clipboard.writeText(url); said('Link copied.'); } catch (err) { said(url); } } }, ...authorActs]);
        return;
      }
      if (e.target.closest('[data-like]')) {
        if (!signedIn()) { needSignIn(); return; }
        const b = post.querySelector('[data-like]'), was = !!m.liked_by_me;
        m.liked_by_me = !was; m.like_count = Math.max(0, (+m.like_count || 0) + (was ? -1 : 1));
        const paint = () => { b.classList.toggle('on', !!m.liked_by_me); b.setAttribute('aria-pressed', String(!!m.liked_by_me));
          post.querySelector('[data-count]').textContent = `${num(m.like_count)} ${+m.like_count === 1 ? 'like' : 'likes'}`; };
        paint(); b.classList.remove('pop'); void b.offsetWidth; if (m.liked_by_me) b.classList.add('pop');
        const r = await api(`/api/moments/${encodeURIComponent(m.id)}/like`, { method: was ? 'DELETE' : 'PUT' });
        if (r.status === 200 && r.j) { m.like_count = r.j.like_count; m.liked_by_me = r.j.liked_by_me; } else { m.liked_by_me = was; m.like_count = Math.max(0, m.like_count + (was ? 1 : -1)); }
        paint(); return;
      }
      if (e.target.closest('[data-com]')) {
        comments(m, n => { post.querySelectorAll('.nvs-more').forEach(x => { x.textContent = n === 1 ? 'View the comment' : `View all ${num(n)} comments`; }); }); return;
      }
      if (e.target.closest('[data-share]')) {
        const url = `https://app.letsnavi.com/?moment=${encodeURIComponent(m.id)}`;
        try { if (navigator.share) await navigator.share({ url, title: 'A moment on LETSNAVI' }); else { await navigator.clipboard.writeText(url); } } catch (err) {}
      }
    });
  }

  /* ---- Activity (notifications) */
  const WHAT = { like: 'liked your moment', comment: 'commented on your moment', friend_request: 'wants to be friends', friend_accept: 'accepted your friend request',
    follow_request: 'asked to follow you', follow_accept: 'accepted your follow request', follow: 'started following you', tag: 'tagged you in a moment', mention: 'mentioned you',
    message: 'sent you a message', dm: 'sent you a message', message_request: 'sent you a message request', badge: 'earned a new badge' };
  async function activity() {
    const L = layer('Activity', paintCounts);
    if (!signedIn()) { L.body.innerHTML = '<div class="nvs-empty"><b>Your activity lives here</b>Likes, comments, follows and the XP you earn. Sign in to see them.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; L.body.querySelector('[data-nvsin]').addEventListener('click', () => { L.close(); needSignIn(); }); return; }
    L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const r = await api('/api/notifications?limit=50');
    const all = r.status === 200 && r.j && Array.isArray(r.j.notifications) ? r.j.notifications : [];
    if (!all.length) { L.body.innerHTML = '<div class="nvs-empty"><b>Nothing yet</b>When people like, comment or follow, it shows here.</div>'; return; }
    L.body.innerHTML = all.map(n => {
      const who = n.actor ? `<b>${esc(n.actor.username)}</b> ` : '';
      const rawPrev = n.text || n.preview || n.body || n.comment_text || n.snippet || (n.actor && n.title ? n.title : '');
      const prev = rawPrev && /^\[\[voice:/.test(rawPrev) ? 'Voice note' : rawPrev;
      const what = n.points ? `You earned ${n.points} XP${n.title ? ` at ${esc(n.title)}` : ''}` : n.title && !n.actor ? esc(n.title) : (WHAT[n.kind] || 'sent you an update');
      return `<div class="nvs-row${n.read ? '' : ' unread'}">${n.actor ? avatar(n.actor) : '<span class="nvs-av">✦</span>'}<div class="t">${who}${what}${prev ? `<span style="display:block;color:var(--muted,#9b9ba1);font-size:13px;margin-top:2px">“${esc(String(prev).slice(0, 120))}”</span>` : ''}<small>${ago(n.created_at)}</small></div>${n.read ? '' : '<span class="u"></span>'}</div>`;
    }).join('');
    api('/api/notifications/read', { method: 'POST', body: JSON.stringify({ up_to: all[0].id }) });
  }

  /* ---- Messages */
  async function messages() {
    const L = layer('Messages', paintCounts);
    if (!signedIn()) { L.body.innerHTML = '<div class="nvs-empty"><b>Your messages live here</b>Talk with friends about where to go. Sign in to see them.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; L.body.querySelector('[data-nvsin]').addEventListener('click', () => { L.close(); needSignIn(); }); return; }
    L.body.innerHTML = '<div class="nvs-empty">Loading…</div>';
    const r = await api('/api/conversations');
    const all = r.status === 200 && r.j && Array.isArray(r.j.conversations) ? r.j.conversations : [];
    if (!all.length) { L.body.innerHTML = '<div class="nvs-empty"><b>No messages yet</b>Open someone’s profile and tap Message to start a conversation.</div>'; return; }
    const kinds = { photo: 'Photo', post: 'Shared a post', place: 'Shared a place', profile: 'Shared a profile' };
    /* Message requests (28 Nov 2026): someone who is not a friend wrote first. Requests come first, marked; answering one makes it
       an ordinary thread. */
    all.sort((x, y) => (y.request ? 1 : 0) - (x.request ? 1 : 0));
    L.body.innerHTML = all.map(c => {
      const rawTxt = c.last_text || (c.last_message && c.last_message.text) || c.preview || '';
      const msgPrev = rawTxt && /^\[\[voice:/.test(rawTxt) ? 'Voice note' : (rawTxt || kinds[c.last_kind] || 'Tap to view messages');
      return `<button type="button" class="nvs-row${c.unread ? ' unread' : ''}" data-c="${esc(c.id)}">${avatar(c.person)}<div class="t"><b>${esc(c.person.display_name || c.person.username)}</b>${c.request ? '<span class="nvs-req">Request</span>' : ''}
      <small style="color:var(--text,#fff);opacity:.78">${esc(msgPrev)} · ${ago(c.updated_at)}</small></div>${c.unread ? '<span class="u"></span>' : ''}</button>`;
    }).join('');
    L.body.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = all.find(x => String(x.id) === b.dataset.c); if (c) { b.classList.remove('unread'); b.querySelector('.u')?.remove(); thread(c); } });
  }
  async function thread(c) {
    const L = layer(c.person.display_name || c.person.username);
    L.el.querySelector('.nvs-scroll').remove();
    L.el.insertAdjacentHTML('beforeend', `<div class="nvs-msgs"><div class="nvs-empty">Loading…</div></div><div class="nvs-note" hidden></div>
      <div class="nvs-att-prev" hidden><img alt="Photo to send"><button type="button" aria-label="Remove the photo">${I.close}</button></div>
      <form class="nvs-write" style="padding-bottom:calc(10px + var(--tabh,58px))"><button type="button" class="nvs-att" aria-label="Send a photo">${I.camera}</button><input type="text" maxlength="1000" placeholder="Message…" aria-label="Message"><button type="button" class="nvs-mic" aria-label="Record voice note"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg></button><button type="submit" hidden>Send</button></form>`);
    const box = L.el.querySelector('.nvs-msgs'), form = L.el.querySelector('form'), input = form.querySelector('input'), btn = form.querySelector('[type=submit]'), micBtn = form.querySelector('.nvs-mic'), note = L.el.querySelector('.nvs-note');
    /* a photo in the conversation (Ammar, 29 Nov 2026: "You're not able to send photos in conversations. Enable this"): taken with
       LETSNAVI's own camera or picked from the library, shown above the box, sent with any words (POST .../photos) */
    const prev = L.el.querySelector('.nvs-att-prev'); let photo = null;
    const ready = () => { const has = !!(photo || input.value.trim()); btn.disabled = !has; btn.hidden = !has; micBtn.hidden = has; };
    const setPhoto = b => { if (prev.querySelector('img').src) URL.revokeObjectURL(prev.querySelector('img').src); photo = b;
      prev.hidden = !b; if (b) prev.querySelector('img').src = URL.createObjectURL(b); else prev.querySelector('img').removeAttribute('src'); ready(); };
    form.querySelector('.nvs-att').addEventListener('click', async () => { const b = window.NAVI_CAMERA ? await NAVI_CAMERA.choose('Send a photo') : null; if (b) setPhoto(b); });
    prev.querySelector('button').addEventListener('click', () => setPhoto(null));
    const me = await myId();
    // the person: report or block them from the conversation's header
    const top = L.el.querySelector('.nvs-top');
    top.insertAdjacentHTML('beforeend', `<button type="button" class="nvs-dots" data-tmenu aria-label="More options for this conversation">${I.dots}</button>`);
    top.querySelector('[data-tmenu]').addEventListener('click', () => othersMenu('Conversation', c.person, null, '', () => L.close()));
    const fmtSec = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const bars = [8, 14, 19, 11, 17, 21, 13, 18, 10, 15, 19, 12, 9, 16, 11].map(h => `<i style="height:${h}px"></i>`).join('');
    const PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    const PAUSE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
    const bubble = m => { const mine = me && m.author && String(m.author.id) === String(me);
      const vm = !m.photo_url && !m.moment && typeof m.text === 'string' && m.text.match(/^\[\[voice:(\d+):([^\]]+)\]\]$/);
      const imgOnly = !!((m.photo_url || m.moment) && !m.text);
      const body = vm ? `<div class="nvs-voice" data-vurl="${esc(vm[2])}" data-vdur="${esc(vm[1])}"><button type="button" data-vplay aria-label="Play voice note">${PLAY}</button><div class="nvs-vwave">${bars}</div><span>${fmtSec(vm[1])}</span></div>`
        : m.photo_url ? `<img src="${esc(m.photo_url)}" alt="">${m.text ? esc(m.text) : ''}` : m.moment ? `<img src="${esc(m.moment.photo_url)}" alt="">${m.text ? esc(m.text) : ''}` : m.place ? `Shared a place: ${esc(m.place.name || 'a place')}` : esc(m.text || '');
      return `<div class="nvs-b${mine ? ' me' : ''}${imgOnly ? ' nvs-imgonly' : ''}" data-mid="${esc(m.id)}"${mine ? '' : ' title="Press and hold to report"'}>${body}</div>`; };
    let activeAudio = null, activeWrap = null;
    box.addEventListener('click', e => {
      const pb = e.target.closest('[data-vplay]'); if (!pb) return;
      const wrap = pb.closest('.nvs-voice'), url = wrap && wrap.dataset.vurl; if (!url) return;
      if (activeWrap === wrap && activeAudio) {
        if (activeAudio.paused) { activeAudio.play().catch(() => {}); pb.innerHTML = PAUSE; wrap.classList.add('playing'); }
        else { activeAudio.pause(); pb.innerHTML = PLAY; wrap.classList.remove('playing'); }
        return;
      }
      if (activeAudio) { activeAudio.pause(); if (activeWrap) { activeWrap.classList.remove('playing'); const ob = activeWrap.querySelector('[data-vplay]'); if (ob) ob.innerHTML = PLAY; } }
      const aud = new Audio(url); activeAudio = aud; activeWrap = wrap;
      pb.innerHTML = PAUSE; wrap.classList.add('playing');
      aud.onended = () => { pb.innerHTML = PLAY; wrap.classList.remove('playing'); };
      aud.onerror = () => { pb.innerHTML = PLAY; wrap.classList.remove('playing'); said('Voice note could not play.'); };
      aud.play().catch(() => { pb.innerHTML = PLAY; wrap.classList.remove('playing'); });
    });
    const uploadVoice = async (blob, dur, filename) => {
      if (!blob || blob.size < 200) return;
      const fd = new FormData();
      fd.append('audio', blob, filename || 'voice.webm');
      fd.append('duration', String(Math.max(1, Math.round(dur || 1))));
      note.hidden = true;
      try {
        const r2 = await fetch(`/api/conversations/${encodeURIComponent(c.id)}/voice`, { method: 'POST', body: fd, credentials: 'same-origin' });
        const j2 = await r2.json().catch(() => null);
        if (r2.status === 201 && j2) { if (!msgs.length) box.innerHTML = ''; msgs.push(j2); box.insertAdjacentHTML('beforeend', bubble(j2)); box.scrollTop = box.scrollHeight; }
        else { note.hidden = false; note.textContent = (j2 && j2.detail) || 'Voice note did not send.'; }
      } catch (err) { note.hidden = false; note.textContent = 'Voice note did not send.'; }
    };
    const pickAudioFile = () => {
      const a = document.createElement('input'); a.type = 'file'; a.accept = 'audio/*';
      a.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
      a.addEventListener('change', () => {
        const f = a.files && a.files[0]; a.remove();
        if (!f) return;
        const probe = document.createElement('audio');
        const u = URL.createObjectURL(f);
        probe.src = u;
        probe.onloadedmetadata = () => { const d = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 1; URL.revokeObjectURL(u); uploadVoice(f, d, f.name || 'voice.m4a'); };
        probe.onerror = () => { URL.revokeObjectURL(u); uploadVoice(f, 1, f.name || 'voice.m4a'); };
      });
      document.body.appendChild(a); a.click();
    };
    const canNativeMic = !window.LetsNaviApp || (Array.isArray(window.LetsNaviApp.can) && window.LetsNaviApp.can.indexOf('mic') >= 0);
    let rec = null, recStream = null, recChunks = [], recStart = 0, recTimer = 0;
    const stopRec = () => { clearInterval(recTimer); micBtn.classList.remove('rec'); input.placeholder = 'Message…';
      if (recStream) { recStream.getTracks().forEach(t => t.stop()); recStream = null; } rec = null; };
    micBtn.addEventListener('click', async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      // Never call getUserMedia({audio:true}) inside the iOS WKWebView shell unless it explicitly declares mic support,
      // because iOS aborts the app process if NSMicrophoneUsageDescription is absent from Info.plist.
      if (!canNativeMic || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { pickAudioFile(); return; }
      try {
        recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '';
        recChunks = []; rec = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
        rec.ondataavailable = ev => { if (ev.data && ev.data.size) recChunks.push(ev.data); };
        rec.onstop = async () => {
          const dur = Math.max(1, Math.round((Date.now() - recStart) / 1000));
          const type = rec.mimeType || mime || 'audio/webm';
          const blob = new Blob(recChunks, { type });
          stopRec();
          await uploadVoice(blob, dur, type.includes('mp4') ? 'voice.m4a' : 'voice.webm');
        };
        recStart = Date.now();
        micBtn.classList.add('rec');
        input.placeholder = 'Recording 0:00 — tap mic to send';
        recTimer = setInterval(() => { input.placeholder = `Recording ${fmtSec((Date.now() - recStart) / 1000)} — tap mic to send`; }, 500);
        rec.start();
      } catch (err) { stopRec(); pickAudioFile(); }
    });
    // a message someone else sent: press and hold it (or right-click) to report it
    const reportMsg = el => { const m = msgs.find(x => String(x.id) === el.dataset.mid); if (!m || el.classList.contains('me')) return;
      menu('Message', [{ label: 'Report this message', run: () => report(`/api/conversations/${encodeURIComponent(c.id)}/messages/${encodeURIComponent(m.id)}/reports`, 'this message') },
        { label: `Block @${c.person.username || c.person.display_name}`, danger: true, run: () => block(c.person, () => L.close()) }]); };
    let hold = 0;
    box.addEventListener('pointerdown', e => { const el = e.target.closest('[data-mid]'); if (!el) return; clearTimeout(hold); hold = setTimeout(() => reportMsg(el), 550); });
    ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach(t => box.addEventListener(t, () => clearTimeout(hold), { passive: true }));
    box.addEventListener('contextmenu', e => { const el = e.target.closest('[data-mid]'); if (!el) return; e.preventDefault(); clearTimeout(hold); reportMsg(el); });
    const r = await api(`/api/conversations/${encodeURIComponent(c.id)}/messages?limit=50`);
    const msgs = r.status === 200 && r.j && Array.isArray(r.j.messages) ? r.j.messages.slice() : [];
    if (msgs.length > 1 && new Date(msgs[0].created_at) > new Date(msgs[msgs.length - 1].created_at)) msgs.reverse();
    box.innerHTML = msgs.length ? msgs.map(bubble).join('') : '<div class="nvs-empty">Say hello.</div>'; box.scrollTop = box.scrollHeight;
    api(`/api/conversations/${encodeURIComponent(c.id)}/read`, { method: 'POST' });
    input.addEventListener('input', ready);
    form.addEventListener('submit', async e => {
      e.preventDefault(); const text = input.value.trim(); if (!text && !photo) return; btn.disabled = true; note.hidden = true;
      let p;
      if (photo) {
        const fd = new FormData(); fd.append('photo', photo, 'photo.jpg'); if (text) fd.append('text', text);
        try { const r2 = await fetch(`/api/conversations/${encodeURIComponent(c.id)}/photos`, { method: 'POST', body: fd, credentials: 'same-origin' }); p = { status: r2.status, j: await r2.json().catch(() => null) }; }
        catch (x) { p = { status: 0, j: null }; }
        if (p.status === 413 || p.status === 415) { note.hidden = false; note.textContent = p.status === 413 ? 'That photo is too big.' : 'That file is not a photo.'; ready(); return; }
      } else p = await api(`/api/conversations/${encodeURIComponent(c.id)}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
      if (p.status === 201 && p.j) { if (!msgs.length) box.innerHTML = ''; msgs.push(p.j); box.insertAdjacentHTML('beforeend', bubble(p.j)); box.scrollTop = box.scrollHeight; input.value = ''; setPhoto(null); }
      else { note.hidden = false; note.textContent = p.status === 422 ? ((p.j && p.j.detail && (p.j.detail.message || p.j.detail)) || 'That message cannot be sent.') : p.status === 429 ? 'Too many messages this hour. Wait and try again.' : 'Your message did not send. Try again.'; btn.disabled = false; }
    });
  }

  /* ---- Community's header: Activity and Messages with their counts */
  function header() {
    const bar = document.querySelector('#pgCommunity .cmbar'); if (!bar || bar.querySelector('.nvs-hd')) return;
    bar.style.display = 'flex'; bar.style.alignItems = 'center';
    const hd = document.createElement('div'); hd.className = 'nvs-hd';
    /* Ammar, 28 Nov 2026: "On community, remove the plus button in the top right. The user pfp plus is the only way for a user to post". */
    hd.innerHTML = `<button type="button" class="nvs-ib" data-act aria-label="Activity">${I.bell}<span class="nvs-dot" hidden></span></button>
      <button type="button" class="nvs-ib" data-msg aria-label="Messages">${I.send}<span class="nvs-dot" hidden></span></button>`;
    bar.appendChild(hd);
    hd.querySelector('[data-act]').addEventListener('click', activity);
    hd.querySelector('[data-msg]').addEventListener('click', messages);
  }
  async function paintCounts() {
    const hd = document.querySelector('#pgCommunity .nvs-hd'); if (!hd) return;
    const [a, m] = hd.querySelectorAll('.nvs-dot');
    if (!signedIn()) { a.hidden = m.hidden = true; return; }
    const r = await api('/api/notifications/count');
    const n = r.status === 200 && r.j ? r.j : { activity: 0, messages: 0 };
    a.hidden = !n.activity; a.textContent = n.activity > 9 ? '9+' : n.activity;
    m.hidden = !n.messages; m.textContent = n.messages > 9 ? '9+' : n.messages;
  }
  header();
  const pg = document.getElementById('pgCommunity');
  if (pg) new MutationObserver(() => { if (!pg.hidden) { header(); paintCounts(); } }).observe(pg, { attributes: true, attributeFilter: ['hidden'] });

  /* ---- New post: a photo, a caption, who sees it (POST /api/moments). The photo is made at most 2048 px and JPEG first, so a
     phone's 12 MP picture goes up fast and under the 15 MB limit. */
  function shrink(file) {
    return new Promise(res => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const k = Math.min(1, 2048 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); c.toBlob(b => res(b || file), 'image/jpeg', 0.88); };
      img.onerror = () => { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }
  function compose(onDone) {
    if (!signedIn()) { needSignIn(); return; }
    const s = sheet('New post');
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px">
      <label class="nvs-pick"><input type="file" accept="image/*" hidden><span class="nvs-pickin">Choose a photo</span><img alt="" hidden></label>
      <textarea maxlength="280" placeholder="Write a caption…" aria-label="Caption" class="nvs-cap-in"></textarea>
      <div class="nvs-vis" role="radiogroup" aria-label="Who sees it">${['friends', 'followers', 'public'].map((v, i) => `<button type="button" role="radio" data-v="${v}" aria-checked="${i === 0}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
      <div class="nvs-note" hidden></div></div>
      <div class="nvs-write"><button type="button" data-share disabled style="flex:1">Share</button></div>`);
    const input = s.el.querySelector('input[type=file]'), img = s.el.querySelector('.nvs-pick img'), lab = s.el.querySelector('.nvs-pickin'),
      cap = s.el.querySelector('textarea'), go = s.el.querySelector('[data-share]'), note = s.el.querySelector('.nvs-note');
    let file = null, vis = 'friends';
    input.addEventListener('change', async () => { const f = input.files && input.files[0]; if (!f) return; file = await shrink(f);
      img.src = URL.createObjectURL(file); img.hidden = false; lab.hidden = true; go.disabled = false; });
    s.el.querySelector('.nvs-vis').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; vis = b.dataset.v;
      s.el.querySelectorAll('.nvs-vis button').forEach(x => x.setAttribute('aria-checked', String(x === b))); });
    go.addEventListener('click', async () => {
      if (!file) return; go.disabled = true; go.textContent = 'Sharing…'; note.hidden = true;
      const fd = new FormData(); fd.append('photo', file, 'moment.jpg'); fd.append('caption', cap.value.trim()); fd.append('visibility', vis);
      let r = { status: 0, j: null };
      try { const resp = await fetch('/api/moments', { method: 'POST', body: fd, credentials: 'same-origin' }); r = { status: resp.status, j: await resp.json().catch(() => null) }; } catch (e) {}
      if (r.status === 201) { s.close(); onDone && onDone(r.j); return; }
      note.hidden = false; go.disabled = false; go.textContent = 'Share';
      note.textContent = r.status === 401 ? 'Sign in to post.' : r.status === 413 ? 'That photo is too big.' : r.status === 415 ? 'That file is not a photo.'
        : r.status === 422 ? ((r.j && r.j.detail && (r.j.detail.message || r.j.detail)) || 'That post cannot be shared.') : r.status === 429 ? 'You have shared a lot today. Try again later.' : 'Your post did not go up. Try again.';
    });
  }

  /* ---- Community's own feeds (the page showed "No posts yet" whatever was posted): Trending is the city's public moments (for you when
     signed in, the public preview when not), Friends is the people you follow, Nearby is five miles around a center you pick. Each draws
     the same posts as a feed, with the same buttons. Returns how many it drew, so the page keeps its empty state when there are none. */
  async function feedInto(box, kind, market, center) {
    let r;
    if (kind === 'following' || kind === 'friends') { if (!signedIn()) return 0; r = await api('/api/community/following?limit=20'); }
    else if (kind === 'nearby') { if (!center || !signedIn()) return 0; r = await api('/api/community/nearby', { method: 'POST', body: JSON.stringify({ longitude: center[0], latitude: center[1], limit: 20 }) }); }
    else r = await api(signedIn() ? `/api/community/for-you?limit=20&market_slug=${encodeURIComponent(market)}` : `/api/community/preview?market_slug=${encodeURIComponent(market)}`);
    const moments = r && r.status === 200 && r.j && Array.isArray(r.j.moments) ? r.j.moments.filter(m => m && m.photo_url) : [];
    if (!moments.length || !box.isConnected) return 0;
    const feed = document.createElement('div'); feed.className = 'nvs-feed'; feed.innerHTML = moments.map(card).join('');
    box.appendChild(feed); wire(feed, moments); return moments.length;
  }

  /* The keyboard (build 38 shell review): the iPhone shell does not shrink the page for the keyboard, so sheets and full-screen
     pages lift by the keyboard's height and their comment and message boxes stay in sight. */
  (() => { const vv = window.visualViewport; if (!vv) return;
    const fit = () => { if (vv.scale > 1.05) return; const kb = Math.max(0, Math.round(innerHeight - (vv.height + vv.offsetTop)));
      document.documentElement.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); })();
  window.NAVI_SOCIAL = { openFeed, comments, activity, messages, thread, compose, feedInto, report, block, menu, sheet, said, shrink, signedIn, needSignIn, icons: I };
})();
