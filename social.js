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
  const isVideoUrl = u => !!(u && (/\.(mp4|mov|m4v|webm)(\?|$)/i.test(u) || /[?&]media=video\b/i.test(u)));
  const isVideoFile = f => !!(f && ((f.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '')));
  const fmtDur = sec => { const s = Math.max(0, Math.round(sec || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const errDetail = (j, fb) => {
    const d = j && j.detail;
    if (typeof d === 'string' && d.trim()) return d;
    if (d && typeof d === 'object' && !Array.isArray(d) && typeof d.message === 'string') return d.message;
    if (Array.isArray(d) && d[0]) return (d[0].msg || d[0].message || fb);
    return fb;
  };
  const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
  const RX_EMOJIS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];
  const I = {
    orbit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="10.2" ry="4.2" transform="rotate(-32 12 12)"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    mute: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>',
    sound: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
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
  /* The keyboard (keyboard.js): a page or a sheet reaches the bottom of the screen behind it, and only what is on it rises. */
  .nvs-layer{position:fixed;left:0;right:0;top:var(--vvt,0px);bottom:0;padding-bottom:var(--kb,0px);transition:padding-bottom .28s cubic-bezier(.38,.7,.125,1);z-index:70;display:flex;flex-direction:column;background:var(--ink,#050506);color:var(--text,#fff);animation:nvs-in .22s ease-out}
  html[data-kbon="1"] .nvs-write{padding-bottom:10px!important}
  @keyframes nvs-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
  .nvs-top{flex:none;display:flex;align-items:center;gap:10px;padding:calc(10px + var(--ln-top,0px)) 14px 10px;border-bottom:1px solid var(--line-2,#2a2c33)}
  .nvs-top h2{margin:0;font:700 17px/1 Inter,system-ui,sans-serif;flex:1}
  .nvs-dm-peer{flex:1;min-width:0;display:flex;align-items:center;gap:10px;text-align:left}
  .nvs-dm-avbtn{flex:none;position:relative;padding:2px;border:0;border-radius:50%;background:transparent;cursor:pointer;display:grid;place-items:center}
  .nvs-dm-avbtn.has-story{background:var(--line-2,#3a3d47)}
  .nvs-dm-avbtn.has-story.unseen{background:var(--red,#ff1238)}
  .nvs-dm-avbtn .nvs-av{width:36px;height:36px;font-size:14px;box-shadow:0 0 0 2px var(--ink,#050506)}
  html[data-theme=light] .nvs-dm-avbtn .nvs-av{box-shadow:0 0 0 2px #f6f6f8}
  .nvs-dm-meta{flex:1;min-width:0;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px}
  .nvs-dm-meta b{font:700 15px/1.15 Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvs-dm-meta small{font:500 12px/1.15 Inter,system-ui,sans-serif;color:var(--muted,#9b9ba1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nvs-mrow{display:flex;align-items:flex-end;gap:8px;align-self:flex-start;max-width:86%;flex:none}
  .nvs-mrow.me{align-self:flex-end;justify-content:flex-end}
  .nvs-mrow .nvs-b{max-width:100%}
  .nvs-m-av{flex:none;width:26px;height:26px;padding:0;border:0;border-radius:50%;background:transparent;cursor:pointer;overflow:hidden;display:grid;place-items:center;margin-bottom:2px}
  .nvs-m-av .nvs-av{width:26px;height:26px;font-size:11px}
  .nvs-row .nvs-ib-av{flex:none;padding:2px;border:0;border-radius:50%;background:transparent;cursor:pointer;display:grid;place-items:center}
  .nvs-row .nvs-ib-av.has-story{background:var(--line-2,#3a3d47)}
  .nvs-row .nvs-ib-av.has-story.unseen{background:var(--red,#ff1238)}
  .nvs-row .nvs-ib-av .nvs-av{width:40px;height:40px;font-size:15px;box-shadow:0 0 0 2px var(--ink,#050506)}
  html[data-theme=light] .nvs-row .nvs-ib-av .nvs-av{box-shadow:0 0 0 2px #f6f6f8}
  .nvs-ib{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;cursor:pointer;position:relative;padding:0}
  .nvs-ib .nvs-dot{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--red,#ff1238);color:#fff;font:700 11px/18px Inter,sans-serif;text-align:center}
  .nvs-ib .nvs-dot[hidden]{display:none}
  .nvs-scroll{position:relative;flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(24px + var(--tabh,58px))}
  .nvs-post{max-width:560px;margin:0 auto 18px}
  .nvs-ph{display:flex;align-items:center;gap:10px;padding:12px 14px}
  .nvs-av{flex:none;width:34px;height:34px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;font:700 14px/1 var(--mono,"Roboto Mono",monospace);overflow:hidden}
  .nvs-av img{width:100%;height:100%;object-fit:cover}
  .nvs-ph b{font-size:14px}.nvs-ph small{display:block;color:var(--muted,#9b9ba1);font-size:12px;margin-top:2px}
  .nvs-media{position:relative;width:100%;aspect-ratio:3/4;background:#09090b;overflow:hidden}
  .nvs-orbit{max-height:calc(100vh - 250px)}
  .nvs-orbit-tag{position:absolute;left:12px;top:12px;z-index:2;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 11px 0 8px;border-radius:999px;background:rgba(0,0,0,.62);color:#fff;font:600 12px/1 Inter,system-ui,sans-serif;pointer-events:none}
  .nvs-orbit-tag svg{width:17px;height:17px}
  /* the city's name needs the room on a phone; the tab below already says Community */
  @media (max-width:440px){.cmbar .cmeye{display:none}}
  .nvs-new::after{content:"";position:absolute;inset:-3px}
  .nvs-img,.nvs-vid{display:block;width:100%;height:100%;object-fit:cover;background:var(--fill-2,#15161b)}
  .nvs-vid-mute{position:absolute;right:12px;bottom:12px;width:34px;height:34px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(0,0,0,.62);color:#fff;display:grid;place-items:center;cursor:pointer;z-index:2;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
  .nvs-acts{display:flex;align-items:center;gap:16px;padding:10px 12px 4px}
  .nvs-acts button{border:0;background:transparent;color:inherit;padding:2px;cursor:pointer;display:inline-flex}
  .nvs-acts .on{color:var(--red,#ff1238)}.nvs-acts .on svg{fill:currentColor}
  .nvs-acts .pop svg{animation:nvs-pop .35s ease}
  @keyframes nvs-pop{40%{transform:scale(1.3)}}
  .nvs-likes{padding:4px 14px 0;font-weight:700;font-size:14px}
  .nvs-cap{padding:6px 14px 0;font-size:15px;line-height:1.45;overflow-wrap:anywhere}.nvs-cap b{margin-right:6px}
  .nvs-more{display:block;border:0;background:transparent;color:var(--muted,#9b9ba1);font-size:14px;padding:6px 14px 0;cursor:pointer}
  .nvs-place{display:block;padding:4px 14px 0;color:var(--muted,#9b9ba1);font-size:13px}
  .nvs-sheet{position:fixed;left:0;right:0;bottom:0;z-index:91;max-height:78vh;transition:padding-bottom .28s cubic-bezier(.38,.7,.125,1);display:flex;flex-direction:column;background:var(--panel-solid,#0d0d10);color:var(--text,#fff);
    border-radius:22px 22px 0 0;border-top:1px solid var(--line-2,#2a2c33);box-shadow:0 -18px 50px rgba(0,0,0,.45);animation:nvs-up .24s ease-out;padding-bottom:max(var(--ln-bottom,0px),var(--kb,0px))}
  @keyframes nvs-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
  .nvs-scrim{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.45)}
  .nvs-sheet header{display:flex;align-items:center;justify-content:center;position:relative;padding:12px 14px;border-bottom:1px solid var(--line-2,#2a2c33);font-weight:700}
  .nvs-sheet header .nvs-ib{position:absolute;right:10px;top:6px;width:34px;height:34px}
  .nvs-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:6px 0}
  .nvs-row{display:flex;gap:10px;padding:10px 14px;align-items:flex-start;width:100%;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
  .nvs-row .t{flex:1;min-width:0;font-size:14px;line-height:1.4;overflow-wrap:anywhere}.nvs-row .t small{display:block;color:var(--muted,#9b9ba1);font-size:12px;margin-top:3px}
  .nvs-cmeta{display:flex;align-items:center;gap:12px;margin-top:4px;font-size:12px;color:var(--muted,#9b9ba1)}
  .nvs-reply-btn{border:0;background:transparent;color:inherit;font:600 12px Inter,system-ui,sans-serif;padding:0;cursor:pointer}
  .nvs-reply-btn:hover{color:var(--text,#fff)}
  .nvs-row.nvs-reply{padding-left:48px}
  .nvs-row.nvs-reply .nvs-av{width:28px;height:28px;font-size:12px}
  .nvs-replying{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;border-top:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);font-size:13px;color:var(--muted,#9b9ba1)}
  .nvs-replying b{color:var(--text,#fff)}
  .nvs-replying button{border:0;background:transparent;color:inherit;width:24px;height:24px;border-radius:999px;display:grid;place-items:center;cursor:pointer;padding:0}
  html[data-theme=light] .nvs-replying{background:#f4f4f7}
  .nvs-row.unread .t{font-weight:600}.nvs-row .u{flex:none;width:9px;height:9px;border-radius:50%;background:var(--red,#ff1238);margin-top:12px}
  .nvs-empty{padding:34px 18px;text-align:center;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.5}.nvs-empty b{display:block;color:var(--text,#fff);font-size:16px;margin-bottom:6px}
  .nvs-write .nvs-att{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}
  .nvs-att-prev{flex:none;position:relative;align-self:flex-start;margin:8px 12px 0;width:84px;height:84px;border-radius:16px;overflow:hidden;border:0}
  .nvs-att-prev[hidden]{display:none}.nvs-att-prev img,.nvs-att-prev video{width:100%;height:100%;object-fit:cover;display:block}
  .nvs-att-dur{position:absolute;left:4px;bottom:4px;padding:2px 6px;border-radius:999px;background:rgba(0,0,0,.7);color:#fff;font:600 11px/1.2 var(--mono,Inter,sans-serif);pointer-events:none}
  .nvs-att-prev button{position:absolute;top:4px;right:4px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}.nvs-att-prev svg{width:14px;height:14px}
  .nvs-write{flex:none;display:flex;gap:8px;align-items:center;padding:10px 12px;transition:padding-bottom .28s cubic-bezier(.38,.7,.125,1);border-top:1px solid var(--line-2,#2a2c33)}
  .nvs-write [hidden]{display:none!important}
  .nvs-write input{flex:1;min-width:0;height:44px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;padding:0 16px;font:15px Inter,system-ui,sans-serif;outline:none}
  .nvs-write input:focus{border-color:var(--red,#ff1238)}
  .nvs-write button{flex:none;height:44px;padding:0 18px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:700 14px Inter,sans-serif;cursor:pointer}
  .nvs-write button:disabled{opacity:.45;cursor:default}
  .nvs-note{padding:8px 14px;color:var(--red,#ff1238);font-size:13px}
  .nvs-req{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:var(--red,#ff1238);color:#fff;font:700 11px/1.4 Inter,sans-serif;vertical-align:1px}
  .nvs-msgs{flex:1;min-height:0;overflow:auto;overflow-anchor:none;overscroll-behavior:contain;padding:12px 12px 10px;display:flex;flex-direction:column;gap:10px}
  /* Glass messages (Ammar, 24 Dec 2026): 44px pills with 16px sides like the Explore buttons, deep red for mine, dark glass for theirs. */
  .nvs-b{position:relative;isolation:isolate;box-sizing:border-box;flex:none;max-width:78%;min-height:44px;padding:11.5px 16px;border-radius:22px;font-size:15px;line-height:1.4;overflow-wrap:anywhere;background:var(--nv-msg-theirs);color:var(--nv-msg-theirs-text);box-shadow:var(--nv-shadow-glass),var(--nv-msg-theirs-light);align-self:flex-start;overflow:visible}
  .nvs-b::before{content:"";position:absolute;z-index:-1;inset:0;padding:1px;border-radius:inherit;pointer-events:none;background:var(--nv-msg-theirs-edge);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
  .nvs-b.has-rx{margin-bottom:14px}
  .nvs-b.me{align-self:flex-end}
  .nvs-b.me,.nvs-chat button[type=submit]{background:var(--nv-msg-mine);color:#fff;box-shadow:var(--nv-shadow-glass),var(--nv-msg-mine-light)}
  .nvs-b.me::before{background:var(--nv-msg-mine-edge)}
  .nvs-b.nvs-voice{padding:4px 16px 4px 4px;border-radius:999px}
  .nvs-b.nvs-imgonly,html[data-theme=light] .nvs-b.nvs-imgonly{padding:0!important;min-height:0;background:transparent!important;box-shadow:none;border:0!important;border-radius:16px}
  .nvs-b.nvs-imgonly::before{display:none}
  .nvs-b-media{display:block;border-radius:16px;overflow:hidden;background:#09090b;max-width:248px}
  .nvs-b-media img,.nvs-b-media video{display:block;width:100%;max-width:248px;max-height:320px;object-fit:cover;border-radius:16px;background:#09090b}
  .nvs-b-txt{margin-top:6px;white-space:pre-wrap}
  .nvs-b.nvs-imgonly .nvs-b-txt{display:none}
  .nvs-rx-chips{position:absolute;bottom:-13px;left:8px;right:8px;display:flex;gap:4px;z-index:2;pointer-events:none}
  .nvs-rx-chips .nvs-rx-chip{flex:none;pointer-events:auto}.nvs-rx-chip:first-child{margin-left:auto}
  .nvs-b.me .nvs-rx-chips{justify-content:flex-end}.nvs-b.me .nvs-rx-chip:first-child{margin-left:0}.nvs-b.me .nvs-rx-chip:last-child{margin-right:auto}
  .nvs-rx-chip{display:inline-flex;align-items:center;gap:2px;height:22px;padding:0 7px;border-radius:999px;border:1px solid var(--line-2,#2a2c33);background:#121318;color:#fff;font:600 12px/1 Inter,sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35)}
  html[data-theme=light] .nvs-rx-chip{background:#fff;color:#111216;border-color:#d6d7dd}
  .nvs-rx-chip.mine{border-color:var(--red,#ff1238)}
  .nvs-rx-scrim{position:fixed;inset:0;z-index:87;background:rgba(0,0,0,.42);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px}
  .nvs-rx-bar{display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:999px;background:#121318;border:1px solid #262830;box-shadow:0 16px 40px rgba(0,0,0,.55);z-index:88}
  html[data-theme=light] .nvs-rx-bar{background:#fff;border-color:#e4e5ea}
  .nvs-rx-bar button{width:40px;height:40px;border-radius:50%;border:0;background:transparent;font-size:22px;line-height:1;cursor:pointer;display:grid;place-items:center;transition:transform .12s ease,background .12s ease}
  .nvs-rx-bar button:active{transform:scale(1.22);background:rgba(255,255,255,.08)}
  .nvs-rx-acts{display:flex;flex-direction:column;min-width:210px;border-radius:16px;overflow:hidden;background:#121318;border:1px solid #262830;box-shadow:0 16px 40px rgba(0,0,0,.55);z-index:88}
  html[data-theme=light] .nvs-rx-acts{background:#fff;border-color:#e4e5ea;color:#111216}
  .nvs-rx-acts button{height:46px;padding:0 18px;border:0;border-bottom:1px solid rgba(255,255,255,.08);background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
  html[data-theme=light] .nvs-rx-acts button{border-bottom-color:#ececf0}
  .nvs-rx-acts button:last-child{border-bottom:0}
  .nvs-rx-acts button.danger{color:var(--red,#ff1238)}
  .nvs-rx-burst{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.4);font-size:34px;opacity:0;pointer-events:none;z-index:5;transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .28s ease}
  .nvs-rx-burst.on{opacity:1;transform:translate(-50%,-50%) scale(1.18)}
  .cmbar .nvs-hd{margin-left:auto;display:flex;gap:8px}
  .nvs-pick{display:grid;place-items:center;aspect-ratio:4/5;max-height:46vh;width:100%;border-radius:16px;border:1.5px dashed var(--line-3,#3a3d47);cursor:pointer;overflow:hidden;background:var(--fill-2,#15161b)}
  .nvs-pickin{color:var(--muted,#9b9ba1);font-weight:600}
  .nvs-pick img{width:100%;height:100%;object-fit:cover}
  .nvs-cap-in{width:100%;min-height:76px;margin-top:12px;border-radius:16px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;padding:12px 14px;font:15px/1.4 Inter,system-ui,sans-serif;resize:vertical;outline:none}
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
  .nvs-why{margin:6px 18px 10px;color:var(--muted,#9b9ba1);font-size:14px;line-height:1.45;text-align:center}
  .nvs-feed{padding-top:6px}.nvs-feed .nvs-post{margin-bottom:22px}
  .nvs-b{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  html[data-theme=light] .nvs-layer{background:#f6f6f8;color:#111216}
  html[data-theme=light] .nvs-sheet{background:#fff;color:#111216}
  @media (prefers-reduced-motion:reduce){.nvs-layer,.nvs-sheet,.nvs-acts .pop svg{animation:none}.nvs-layer,.nvs-sheet,.nvs-write{transition:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  async function api(path, opts = {}) {
    try {
      const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j };
    } catch (e) { return { status: 0, j: null }; }
  }
  const failed = r => r.status !== 200 || !r.j;
  const LOADING = '<div class="nvs-empty">Loading…</div>';
  /* What did not load says so, with a button that asks again. "None yet" is said only when the server answered. */
  function notLoaded(box, again) {
    box.innerHTML = '<div class="nvs-empty" style="grid-column:1/-1"><b>Did not load.</b><button type="button" class="plgo" data-again style="margin-top:14px">Try again</button></div>';
    box.querySelector('[data-again]').addEventListener('click', () => { box.innerHTML = LOADING; again(); });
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
    const key = e => {
      if (e.key !== 'Escape' || document.querySelector('.nvs-sheet,.nvs-rx-scrim')) return;
      const layers = document.querySelectorAll('.nvs-layer');
      if (layers[layers.length - 1] === el) close();
    };
    el.querySelector('[data-back]').addEventListener('click', close); document.addEventListener('keydown', key);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.nvs-row[role=button]')) e.target.click(); }); // a row works from the keyboard
    document.body.appendChild(el); return { el, body: el.querySelector('.nvs-scroll'), close };
  }
  function sheet(title, onClose) {
    const scrim = document.createElement('div'); scrim.className = 'nvs-scrim';
    const el = document.createElement('div'); el.className = 'nvs-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
    el.innerHTML = `<header>${esc(title)}<button type="button" class="nvs-ib" data-x aria-label="Close">${I.close}</button></header>`;
    const close = () => { scrim.remove(); el.remove(); document.removeEventListener('keydown', key); if (onClose) { const f = onClose; onClose = null; f(); } };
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
  /* opts.onClose: called when the menu closes with nothing chosen */
  function menu(title, items, opts = {}) {
    let chose = false;
    const s = sheet(title, () => { if (!chose && opts.onClose) opts.onClose(); });
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-menu">${items.map((it, i) => `<button type="button" data-i="${i}"${it.danger ? ' class="danger"' : ''}>${esc(it.label)}</button>`).join('')}</div>`);
    s.el.querySelector('.nvs-menu').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; chose = true; s.close(); items[+b.dataset.i].run(); });
  }
  function report(path, what, onClose) {
    if (!signedIn()) { needSignIn(); return; }
    const s = sheet(`Report ${what}`, onClose);
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-menu"><p class="nvs-why">Why are you reporting ${esc(what)}? Our team reviews every report within 24 hours.</p>${REASONS.map(([k, l]) => `<button type="button" data-r="${k}">${l}</button>`).join('')}</div>`);
    s.el.querySelector('.nvs-menu').addEventListener('click', async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      s.el.querySelectorAll('[data-r]').forEach(x => { x.disabled = true; });
      const r = await api(path, { method: 'POST', body: JSON.stringify({ reason: b.dataset.r }) }); s.close();
      said(ok(r.status) ? 'Thanks for telling us. Our team will review it within 24 hours.' : r.status === 401 ? 'Sign in to report.' : 'Your report did not send. Try again.');
    });
  }
  function block(person, onBlocked, onClose) {
    if (!signedIn()) { needSignIn(); return; }
    const u = person.username || person.display_name || 'this person', s = sheet(`Block @${u}?`, onClose);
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
  function orderCommentsWithReplies(items) {
    const roots = [], byId = new Map(), repliesOf = new Map(), lastByUser = new Map();
    items.forEach(c => byId.set(String(c.id), c));
    items.forEach(c => {
      let pid = c.parent_id ? String(c.parent_id) : '';
      if (!pid || !byId.has(pid)) {
        const m = String(c.text || '').match(/^@([a-zA-Z0-9._]{2,30})\b/i);
        if (m) {
          const targetId = lastByUser.get(m[1].toLowerCase());
          if (targetId && targetId !== String(c.id)) pid = targetId;
        }
      }
      if (pid && byId.has(pid)) {
        if (!repliesOf.has(pid)) repliesOf.set(pid, []);
        repliesOf.get(pid).push(c);
      } else {
        roots.push(c);
      }
      const u = c.author && c.author.username ? String(c.author.username).toLowerCase() : '';
      if (u && !pid) lastByUser.set(u, String(c.id));
    });
    const out = [];
    const pushWithReplies = (c, isReply) => {
      out.push({ c, isReply });
      const kids = repliesOf.get(String(c.id)) || [];
      kids.forEach(k => pushWithReplies(k, true));
    };
    roots.forEach(r => pushWithReplies(r, false));
    return out;
  }
  async function comments(m, onCount) {
    const s = sheet('Comments');
    s.el.insertAdjacentHTML('beforeend', `<div class="nvs-list"><div class="nvs-empty">Loading…</div></div><div class="nvs-note" hidden></div>
      <div class="nvs-replying" hidden><span>Replying to <b data-reply-who></b></span><button type="button" data-cancel-reply aria-label="Cancel reply">${I.close}</button></div>
      <form class="nvs-write"><input type="text" maxlength="500" placeholder="${signedIn() ? 'Add a comment…' : 'Sign in to comment'}" aria-label="Add a comment"><button type="submit" disabled>Post</button></form>`);
    const list = s.el.querySelector('.nvs-list'), form = s.el.querySelector('form'), input = form.querySelector('input'), btn = form.querySelector('button'), note = s.el.querySelector('.nvs-note');
    const repBar = s.el.querySelector('.nvs-replying'), repWho = s.el.querySelector('[data-reply-who]'), repCancel = s.el.querySelector('[data-cancel-reply]');
    if (window.NAVI_PEOPLE && NAVI_PEOPLE.attachMentions) NAVI_PEOPLE.attachMentions(input, { above: true });
    let replyTo = null;
    const clearReply = (stripPrefix = false) => {
      if (stripPrefix && replyTo && replyTo.author && replyTo.author.username) {
        const pre = `@${replyTo.author.username} `;
        if (input.value === pre || input.value === pre.trim()) { input.value = ''; btn.disabled = true; }
      }
      replyTo = null; repBar.hidden = true; repWho.textContent = '';
    };
    repCancel.addEventListener('click', () => clearReply(true));
    const row = (c, isReply) => `<div class="nvs-row${isReply ? ' nvs-reply' : ''}" data-cid="${esc(c.id)}">${avatar(c.author)}<div class="t"><b>${esc(c.author.username)}</b> ${linkMentions(c.text)}<div class="nvs-cmeta"><span>${ago(c.created_at)}</span><button type="button" class="nvs-reply-btn" data-reply="${esc(c.id)}">Reply</button></div></div><button type="button" class="nvs-dots" data-cmenu aria-label="More options for this comment">${I.dots}</button></div>`;
    const renderList = items => {
      if (!items.length) { list.innerHTML = '<div class="nvs-empty"><b>No comments yet</b>Start the conversation.</div>'; return; }
      list.innerHTML = orderCommentsWithReplies(items).map(({ c, isReply }) => row(c, isReply)).join('');
    };
    let all = [];
    const loadAll = async () => {
      const r = await api(`/api/moments/${encodeURIComponent(m.id)}/comments`);
      all = r.status === 200 && r.j && Array.isArray(r.j.comments) ? r.j.comments : [];
      if (r.status === 401) { list.innerHTML = '<div class="nvs-empty"><b>Sign in to see comments</b>Comments are for people with a LETSNAVI account.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; list.querySelector('[data-nvsin]').addEventListener('click', () => { s.close(); needSignIn(); }); }
      else if (failed(r)) notLoaded(list, loadAll);
      else renderList(all);
    };
    await loadAll();
    list.addEventListener('click', async e => {
      const rb = e.target.closest('[data-reply]');
      if (rb) {
        if (!signedIn()) { s.close(); needSignIn(); return; }
        const c = all.find(x => String(x.id) === rb.dataset.reply); if (!c || !c.author || !c.author.username) return;
        replyTo = c;
        repWho.textContent = `@${c.author.username}`;
        repBar.hidden = false;
        const pre = `@${c.author.username} `;
        if (!input.value.toLowerCase().startsWith(pre.toLowerCase())) {
          input.value = pre + input.value.replace(/^@[a-zA-Z0-9._]{2,30}\s*/, '');
        }
        btn.disabled = !input.value.trim();
        input.focus({ preventScroll: true }); // keyboard.js brings the box up; the phone would slide the whole screen
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (err) {}
        return;
      }
      const b = e.target.closest('[data-cmenu]'); if (!b) return;
      const el = b.closest('[data-cid]'), c = all.find(x => String(x.id) === el.dataset.cid); if (!c) return;
      const me = await myId();
      const canDel = !!(me && ((c.author && String(c.author.id) === me) || (m.author && String(m.author.id) === me)));
      const extra = canDel ? [{ label: 'Delete comment', danger: true, run: async () => {
        const d = await api(`/api/moments/${encodeURIComponent(m.id)}/comments/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        if (d.status === 204 || d.status === 200) {
          const idx = all.findIndex(x => String(x.id) === String(c.id));
          if (idx >= 0) all.splice(idx, 1);
          renderList(all);
          m.comment_count = Math.max(0, (m.comment_count || 1) - 1);
          onCount && onCount(m.comment_count);
          said('Comment deleted.');
        } else said(errDetail(d.j, 'Could not delete comment.'));
      } }] : [];
      othersMenu('Comment', c.author, `/api/moments/${encodeURIComponent(m.id)}/comments/${encodeURIComponent(c.id)}/reports`, 'this comment',
        () => { list.querySelectorAll('[data-cid]').forEach(x => { const o = all.find(y => String(y.id) === x.dataset.cid); if (o && o.author && String(o.author.id) === String(c.author.id)) x.remove(); }); }, extra);
    });
    input.addEventListener('input', () => { btn.disabled = !input.value.trim(); });
    input.addEventListener('focus', () => { if (!signedIn()) { s.close(); needSignIn(); } });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      let text = input.value.trim();
      if (!text) return;
      if (replyTo && replyTo.author && replyTo.author.username) {
        const pre = `@${replyTo.author.username}`;
        if (!text.toLowerCase().startsWith(pre.toLowerCase())) text = `${pre} ${text}`;
        text = text.slice(0, 500);
      }
      btn.disabled = true; note.hidden = true;
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (err) {}
      const p = await api(`/api/moments/${encodeURIComponent(m.id)}/comments`, { method: 'POST', body: JSON.stringify({ text }) });
      if (p.status === 201 && p.j) {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (err) {}
        if (list.querySelector('[data-again]')) await loadAll(); // the others never loaded: bring them all, not this one alone
        else { all.push(p.j); renderList(all); }
        const inserted = list.querySelector(`[data-cid="${CSS && CSS.escape ? CSS.escape(String(p.j.id)) : p.j.id}"]`);
        if (inserted && inserted.scrollIntoView) inserted.scrollIntoView({ block: 'nearest' });
        else list.scrollTop = list.scrollHeight;
        input.value = ''; clearReply(false); m.comment_count = (m.comment_count || 0) + 1; onCount && onCount(m.comment_count);
      } else {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (err) {}
        note.hidden = false;
        note.textContent = p.status === 401 ? 'Sign in to comment.' : p.status === 422 ? errDetail(p.j, 'That comment cannot be posted.') : p.status === 429 ? 'You have written a lot of comments today. Try again tomorrow.' : 'Your comment did not send. Try again.';
        btn.disabled = false;
      }
    });
  }

  /* ---- the feed */
  let feedVidIO = null;
  function observeFeedVideos(container) {
    if (typeof IntersectionObserver === 'undefined') return;
    if (!feedVidIO) {
      feedVidIO = new IntersectionObserver(entries => {
        entries.forEach(ent => {
          const v = ent.target;
          if (ent.isIntersecting && ent.intersectionRatio >= 0.6) {
            document.querySelectorAll('.nvs-vid').forEach(o => { if (o !== v) try { o.pause(); } catch (e) {} });
            v.play().catch(() => {});
          } else {
            try { v.pause(); } catch (e) {}
          }
        });
      }, { threshold: [0, 0.6] });
    }
    container.querySelectorAll('.nvs-vid').forEach(v => feedVidIO.observe(v));
  }
  /* The server keeps no cover picture for a video, so its square in a grid was plain black: a still frame from the video itself, loaded
     only when the square comes on screen. */
  function covers(box) {
    const tiles = [...box.querySelectorAll('[data-cover]')]; if (!tiles.length) return;
    const put = t => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = t.dataset.cover + '#t=0.5'; v.addEventListener('error', () => v.remove()); t.appendChild(v); };
    if (!window.IntersectionObserver) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); put(e.target); } }));
    tiles.forEach(t => io.observe(t));
  }
  /* An Orbit (a short video) shows whole, upright or sideways, at the shape it was filmed. */
  const orbitShape = m => (+m.photo_width > 0 && +m.photo_height > 0 ? ` style="aspect-ratio:${Math.max(9 / 16, Math.min(16 / 9, m.photo_width / m.photo_height)).toFixed(4)}"` : '');
  function card(m) {
    const a = m.author || {}, liked = !!m.liked_by_me;
    const locLabel = (m.place && m.place.name) || (m.location && (m.location.name || m.location.text)) || '';
    const isVid = isVideoUrl(m.photo_url);
    const mediaHtml = isVid
      ? `<div class="nvs-media nvs-orbit"${orbitShape(m)}><span class="nvs-orbit-tag">${I.orbit}Orbit</span><video class="nvs-vid" src="${esc(m.photo_url)}" playsinline webkit-playsinline muted loop preload="metadata"${m.poster_url ? ` poster="${esc(m.poster_url)}"` : ''}></video><button type="button" class="nvs-vid-mute" data-vmute aria-label="Unmute video">${I.mute}</button></div>`
      : `<div class="nvs-media"><img class="nvs-img" src="${esc(m.photo_url)}" alt="${esc(m.caption || 'Moment')}" loading="lazy" decoding="async"></div>`;
    return `<article class="nvs-post" data-id="${esc(m.id)}">
      <div class="nvs-ph">${avatar(a)}<div><b>${esc(a.username || '')}</b>${locLabel ? `<small>${esc(locLabel)}</small>` : ''}</div><button type="button" class="nvs-dots" data-menu aria-label="More options for this moment">${I.dots}</button></div>
      ${mediaHtml}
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
    observeFeedVideos(L.body);
  }
  /* A feed's buttons: like, comments, share, and the more menu (report the moment, report or block its author). */
  function wire(box, moments) {
    const byId = id => moments.find(x => String(x.id) === id);
    observeFeedVideos(box);
    box.addEventListener('click', async e => {
      const post = e.target.closest('.nvs-post'); if (!post) return; const m = byId(post.dataset.id); if (!m) return;
      const vmute = e.target.closest('[data-vmute]');
      if (vmute || e.target.closest('.nvs-vid')) {
        const v = post.querySelector('.nvs-vid'); if (!v) return;
        v.muted = !v.muted;
        const mb = post.querySelector('[data-vmute]');
        if (mb) { mb.innerHTML = v.muted ? I.mute : I.sound; mb.setAttribute('aria-label', v.muted ? 'Unmute video' : 'Mute video'); }
        if (v.paused) v.play().catch(() => {});
        return;
      }
      if (e.target.closest('[data-menu]')) {
        const url = `https://app.letsnavi.com/?moment=${encodeURIComponent(m.id)}`;
        const isMine = !!((await myId()) && m.author && String(m.author.id) === meId);
        const authorActs = isMine ? [
          ...(window.NAVI_SHARE ? [
            { label: 'Edit caption', run: () => NAVI_SHARE.editCaption && NAVI_SHARE.editCaption(m, nm => {
              m.caption = nm.caption != null ? nm.caption : m.caption;
              let capEl = post.querySelector('.nvs-cap');
              if (m.caption) {
                if (!capEl) { capEl = document.createElement('div'); capEl.className = 'nvs-cap'; post.querySelector('.nvs-likes').insertAdjacentElement('afterend', capEl); }
                capEl.innerHTML = `<b>${esc((m.author && m.author.username) || '')}</b>${linkMentions(m.caption)}`;
              } else if (capEl) capEl.remove();
            }) },
            { label: (m.place && m.place.name) || (m.location && (m.location.name || m.location.text)) ? 'Edit location' : 'Add location', run: () => NAVI_SHARE.editPlace(m, nm => {
              m.place = nm.place || null; m.location = nm.location || null;
              const loc = (m.place && m.place.name) || (m.location && (m.location.name || m.location.text)) || '';
              const sm = post.querySelector('.nvs-ph div');
              if (sm) {
                let el = sm.querySelector('small');
                if (loc) { if (!el) { el = document.createElement('small'); sm.appendChild(el); } el.textContent = loc; }
                else if (el) el.remove();
              }
            }) },
          ] : []),
          { label: 'Delete post', danger: true, run: async () => {
            const d = await api(`/api/moments/${encodeURIComponent(m.id)}`, { method: 'DELETE' });
            if (d.status === 204 || d.status === 200) {
              post.remove();
              said('Post deleted.');
              try { window.NAVI_PROFILE && NAVI_PROFILE.reload && NAVI_PROFILE.reload(); } catch (err) {}
            } else said(errDetail(d.j, 'Could not delete post.'));
          } },
        ] : [];
        othersMenu('Moment', m.author, `/api/moments/${encodeURIComponent(m.id)}/reports`, 'this moment',
          () => { const who = m.author && String(m.author.id); box.querySelectorAll('.nvs-post').forEach(x => { const o = byId(x.dataset.id); if (o && o.author && String(o.author.id) === who) x.remove(); }); },
          [{ label: 'Copy link', run: async () => { try { await navigator.clipboard.writeText(url); said('Link copied.'); } catch (err) { said(url); } } }, ...authorActs]);
        return;
      }
      if (e.target.closest('[data-like]')) {
        if (!signedIn()) { needSignIn(); return; }
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (err) {}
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
    message: 'sent you a message', dm: 'sent you a message', message_request: 'sent you a message request', badge: 'earned a new badge', guest_pass: 'sent you a day of Premium' };
  /* The app's own notices, which nobody sent: they count on the red number, so they are listed too, in words. */
  const OWN = {
    welcome: () => 'Welcome to LETSNAVI. Ask NAVI what to do today.',
    xp_earned: n => `You earned ${+n.points || 0} XP${n.title ? ` from ${esc(n.title)}` : ''}`,
    new_quests: n => `${+n.quests || 1} new ${+n.quests > 1 ? 'quests' : 'quest'}${n.title ? ` in ${esc(n.title)}` : ''}`,
    purchase: n => (n.title ? `You now have ${esc(n.title)}` : 'Your purchase went through'),
    reward_redeemed: n => (window.NAVI_WALLET && NAVI_WALLET.rewardsOn && n.title ? `You redeemed ${esc(n.title)}` : 'Your XP changed'),
  };
  /* What a tap opens. A notice about a post opens the post (moments_more.js). */
  function openNotice(n, L) {
    const W = window.NAVI_WALLET || {}, tab = t => { L.close(); if (typeof openTab === 'function') openTab(t); };
    if (n.moment_id) return;
    if (/^(message|dm|message_request)$/.test(n.kind)) messages();
    else if (n.actor) { if (window.NAVI_PEOPLE) NAVI_PEOPLE.open(String(n.actor.id)); }
    else if (n.kind === 'welcome') tab('navi');
    else if (n.kind === 'purchase') tab('wallet');
    else if (n.kind === 'new_quests') { if (W.placeQuests) W.placeQuests(n.market_slug); }
    else if (n.kind === 'reward_redeemed' && W.rewardsOn) W.rewards();
    else if (n.kind === 'xp_earned' || n.kind === 'reward_redeemed') { if (W.xp) W.xp(); }
  }
  async function activity() {
    const L = layer('Activity', paintCounts);
    if (!signedIn()) { L.body.innerHTML = '<div class="nvs-empty">' + NAVI_FOLK.html('activity') + '<b>Your activity lives here</b>Likes, comments, follows and the XP you earn. Sign in to see them.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; L.body.querySelector('[data-nvsin]').addEventListener('click', () => { L.close(); needSignIn(); }); return; }
    L.body.innerHTML = LOADING;
    const load = async () => {
      const r = await api('/api/notifications?limit=50&all_kinds=true');
      if (r.status === 401 && !signedIn()) { L.close(); activity(); return; } // the session ended: the way back in
      if (failed(r)) { notLoaded(L.body, load); return; }
      const all = Array.isArray(r.j.notifications) ? r.j.notifications : [];
      if (!all.length) { L.body.innerHTML = '<div class="nvs-empty">' + NAVI_FOLK.html('activity') + '<b>Nothing yet</b>When people like, comment or follow, it shows here.</div>'; return; }
      L.body.innerHTML = all.map((n, i) => {
        const who = n.actor ? `<b>${esc(n.actor.username)}</b> ` : '';
        const rawPrev = n.text || n.preview || n.body || n.comment_text || n.snippet || (n.actor && n.title ? n.title : '');
        const prev = rawPrev && /^\[\[voice:/.test(rawPrev) ? 'Voice message' : rawPrev;
        const what = OWN[n.kind] ? OWN[n.kind](n) : n.actor ? WHAT[n.kind] || 'sent you an update' : n.title ? esc(n.title) : 'You have an update';
        return `<div class="nvs-row${n.read ? '' : ' unread'}" data-n="${i}"${n.kind === 'tag' ? '' : ' role="button" tabindex="0"'}>${n.actor ? avatar(n.actor) : '<span class="nvs-av">✦</span>'}<div class="t">${who}${what}${prev ? `<span style="display:block;color:var(--muted,#9b9ba1);font-size:13px;margin-top:2px">“${esc(String(prev).slice(0, 120))}”</span>` : ''}<small>${ago(n.created_at)}</small></div>${n.read ? '' : '<span class="u"></span>'}</div>`;
      }).join('');
      L.body.addEventListener('click', e => { const row = e.target.closest('[data-n]'); if (row) openNotice(all[+row.dataset.n], L); });
      api('/api/notifications/read', { method: 'POST', body: JSON.stringify({ up_to: all[0].id }) });
    };
    await load();
  }

  /* ---- Messages */
  async function messages() {
    const L = layer('Messages', paintCounts);
    if (!signedIn()) { L.body.innerHTML = '<div class="nvs-empty">' + NAVI_FOLK.html('messages') + '<b>Your messages live here</b>Talk with friends about where to go. Sign in to see them.<button type="button" class="plgo" data-nvsin style="margin-top:14px">Sign in</button></div>'; L.body.querySelector('[data-nvsin]').addEventListener('click', () => { L.close(); needSignIn(); }); return; }
    L.body.innerHTML = LOADING;
    let r = await api('/api/conversations');
    if (r.status === 401 && !signedIn()) { L.close(); messages(); return; } // the session ended: the way back in
    while (failed(r)) { await new Promise(again => notLoaded(L.body, again)); r = await api('/api/conversations'); }
    const all = Array.isArray(r.j.conversations) ? r.j.conversations : [];
    if (!all.length) { L.body.innerHTML = '<div class="nvs-empty">' + NAVI_FOLK.html('messages') + '<b>No messages yet</b>Open someone’s profile and tap Message to start a conversation.</div>'; return; }
    const kinds = { photo: 'Photo', post: 'Shared a post', place: 'Shared a place', profile: 'Shared a profile' };
    /* Message requests (28 Nov 2026): someone who is not a friend wrote first. Requests come first, marked; answering one makes it
       an ordinary thread. */
    all.sort((x, y) => (y.request ? 1 : 0) - (x.request ? 1 : 0));
    const paintInbox = () => {
      L.body.innerHTML = all.map(c => {
        const rawTxt = c.last_text || (c.last_message && c.last_message.text) || c.preview || '';
        const msgPrev = rawTxt && /^\[\[voice:/.test(rawTxt) ? 'Voice message' : (rawTxt || kinds[c.last_kind] || 'Tap to view messages');
        const stInfo = window.NAVI_STORIES && NAVI_STORIES.forUserSync ? NAVI_STORIES.forUserSync(c.person.id) : null;
        const stCls = stInfo && stInfo.has ? (stInfo.unseen ? ' has-story unseen' : ' has-story') : '';
        return `<div class="nvs-row${c.unread ? ' unread' : ''}" data-c="${esc(c.id)}" role="button" tabindex="0"><button type="button" class="nvs-ib-av${stCls}" data-pav="${esc(c.person.id)}" aria-label="${stInfo && stInfo.has ? 'View story' : 'View profile'}">${avatar(c.person)}</button><div class="t"><b>${esc(c.person.display_name || c.person.username)}</b>${c.request ? '<span class="nvs-req">Request</span>' : ''}
        <small style="color:var(--text,#fff);opacity:.78">${esc(msgPrev)} · ${ago(c.updated_at)}</small></div>${c.unread ? '<span class="u"></span>' : ''}</div>`;
      }).join('');
    };
    paintInbox();
    if (window.NAVI_STORIES && NAVI_STORIES.load) NAVI_STORIES.load().then(() => { if (L.body.isConnected) paintInbox(); }).catch(() => {});
    const openPeerProfile = person => {
      if (!person) return;
      const target = person.username || person.id;
      if (window.NAVI_PEOPLE && NAVI_PEOPLE.open) NAVI_PEOPLE.open(target);
    };
    L.body.addEventListener('click', async e => {
      const avBtn = e.target.closest('[data-pav]');
      if (avBtn) {
        e.stopPropagation();
        const uid = avBtn.dataset.pav;
        const rowEl = avBtn.closest('[data-c]');
        const c = rowEl && all.find(x => String(x.id) === rowEl.dataset.c);
        if (window.NAVI_STORIES && NAVI_STORIES.openForUser && (await NAVI_STORIES.openForUser(uid))) {
          setTimeout(() => { if (L.body.isConnected) paintInbox(); }, 250);
          return;
        }
        if (c) openPeerProfile(c.person);
        return;
      }
      const b = e.target.closest('[data-c]'); if (!b) return;
      const c = all.find(x => String(x.id) === b.dataset.c);
      if (c) { b.classList.remove('unread'); b.querySelector('.u')?.remove(); thread(c); }
    });
  }
  async function thread(c) {
    let voice = null;
    const L = layer(c.person.display_name || c.person.username, () => { if (window.NAVI_VOICE) NAVI_VOICE.stopAll(); if (voice) voice.close(); paintCounts(); });
    L.el.querySelector('.nvs-scroll').remove();
    L.el.insertAdjacentHTML('beforeend', `<div class="nvs-msgs"><div class="nvs-empty">Loading…</div></div><div class="nvs-note" hidden></div>
      <div class="nvs-att-prev" hidden><img alt="Photo to send" hidden><video muted playsinline webkit-playsinline hidden></video><span class="nvs-att-dur" hidden></span><button type="button" aria-label="Remove attachment">${I.close}</button></div>
      <form class="nvs-write nvs-chat" style="padding-bottom:calc(10px + var(--tabh,58px))"><button type="button" class="nvs-att" aria-label="Send a photo or video">${I.camera}</button><input type="text" maxlength="1000" placeholder="Message…" aria-label="Message">${window.NAVI_VOICE && NAVI_VOICE.canRecord() ? `<button type="button" class="nvv-mic" data-mic aria-label="Record a voice message">${NAVI_VOICE.MIC}</button>` : ''}<button type="submit" disabled>Send</button></form>`);
    const box = L.el.querySelector('.nvs-msgs'), form = L.el.querySelector('form'), input = form.querySelector('input'), btn = form.querySelector('[type=submit]'), note = L.el.querySelector('.nvs-note');
    const prev = L.el.querySelector('.nvs-att-prev'), prevImg = prev.querySelector('img'), prevVid = prev.querySelector('video'), prevDur = prev.querySelector('.nvs-att-dur');
    let mediaFile = null, mediaIsVid = false, mediaUrl = '', sending = false;
    const mic = form.querySelector('[data-mic]');
    // the mic sits where Send goes until there is something to send
    const ready = () => { const has = !!(mediaFile || input.value.trim()); btn.disabled = sending || !has; if (mic) { btn.hidden = !has; mic.hidden = has; } };
    ready();
    const setMedia = (b, isVid, durSec) => {
      if (mediaUrl) { try { URL.revokeObjectURL(mediaUrl); } catch (e) {} mediaUrl = ''; }
      mediaFile = b || null; mediaIsVid = !!isVid;
      prev.hidden = !mediaFile;
      if (!mediaFile) {
        prevImg.hidden = true; prevImg.removeAttribute('src');
        prevVid.hidden = true; prevVid.removeAttribute('src');
        prevDur.hidden = true;
      } else {
        mediaUrl = URL.createObjectURL(mediaFile);
        if (mediaIsVid) {
          prevImg.hidden = true; prevImg.removeAttribute('src');
          prevVid.src = mediaUrl; prevVid.hidden = false;
          prevDur.textContent = fmtDur(durSec || 0); prevDur.hidden = false;
        } else {
          prevVid.hidden = true; prevVid.removeAttribute('src'); prevDur.hidden = true;
          prevImg.src = mediaUrl; prevImg.hidden = false;
        }
      }
      ready();
    };
    const pickDmMedia = (accept, captureMode) => {
      const fi = document.createElement('input');
      fi.type = 'file';
      fi.accept = accept;
      if (captureMode) fi.setAttribute('capture', captureMode);
      fi.style.display = 'none';
      document.body.appendChild(fi);
      fi.addEventListener('change', async () => {
        const raw = fi.files && fi.files[0];
        fi.remove();
        if (!raw) return;
        note.hidden = true;
        if (isVideoFile(raw)) {
          if (raw.size > MAX_VIDEO_BYTES) { note.textContent = 'Videos must be 50 MB or smaller.'; note.hidden = false; return; }
          const probe = URL.createObjectURL(raw);
          const meta = await new Promise(res => {
            const v = document.createElement('video');
            v.preload = 'metadata'; v.muted = true; v.playsInline = true;
            v.onloadedmetadata = () => res({ ok: true, dur: v.duration || 0 });
            v.onerror = () => res({ ok: false, dur: 0 });
            v.src = probe;
          });
          URL.revokeObjectURL(probe);
          if (!meta.ok) { note.textContent = 'Could not read that video. Try MP4, MOV, or WebM.'; note.hidden = false; return; }
          if (meta.dur > 60.5) { note.textContent = 'Videos in messages can be up to 60 seconds.'; note.hidden = false; return; }
          setMedia(raw, true, meta.dur);
          return;
        }
        const shrunk = await shrink(raw);
        setMedia(shrunk || raw, false, 0);
      }, { once: true });
      fi.click();
    };
    form.querySelector('.nvs-att').addEventListener('click', () => {
      // Removed "Record video" for now until the new iOS build declares NSMicrophoneUsageDescription.
      menu('Photo or video', [
        { label: 'Take photo', run: () => pickDmMedia('image/*', 'environment') },
        { label: 'Choose photo or video', run: () => pickDmMedia('image/*,video/mp4,video/quicktime,video/webm', '') },
      ]);
    });
    prev.querySelector('button').addEventListener('click', () => setMedia(null, false, 0));
    const me = await myId();
    const top = L.el.querySelector('.nvs-top');
    const titleEl = top.querySelector('h2');
    const openPeerProfile = () => {
      const target = (c.person && (c.person.username || c.person.id)) || '';
      if (target && window.NAVI_PEOPLE && NAVI_PEOPLE.open) NAVI_PEOPLE.open(target);
    };
    const peerWrap = document.createElement('div');
    peerWrap.className = 'nvs-dm-peer';
    peerWrap.innerHTML = `<button type="button" class="nvs-dm-avbtn" data-peer-av aria-label="View profile or story">${avatar(c.person)}</button>
      <button type="button" class="nvs-dm-meta" data-peer-prof aria-label="Open profile"><b>${esc(c.person.display_name || c.person.username)}</b>${c.person.username ? `<small>@${esc(c.person.username)}</small>` : ''}</button>`;
    if (titleEl) titleEl.replaceWith(peerWrap);
    else top.appendChild(peerWrap);
    const peerAvBtn = peerWrap.querySelector('[data-peer-av]');
    const peerProfBtn = peerWrap.querySelector('[data-peer-prof]');
    let peerHasStory = false;
    const paintPeerRing = info => {
      peerHasStory = !!(info && info.has);
      peerAvBtn.classList.toggle('has-story', peerHasStory);
      peerAvBtn.classList.toggle('unseen', !!(info && info.unseen));
      peerAvBtn.setAttribute('aria-label', peerHasStory ? 'View story' : 'View profile');
    };
    if (window.NAVI_STORIES) {
      if (NAVI_STORIES.forUserSync) paintPeerRing(NAVI_STORIES.forUserSync(c.person.id));
      if (NAVI_STORIES.forUser) NAVI_STORIES.forUser(c.person.id).then(paintPeerRing).catch(() => {});
    }
    peerAvBtn.addEventListener('click', async () => {
      if (peerHasStory && window.NAVI_STORIES && NAVI_STORIES.openForUser) {
        const opened = await NAVI_STORIES.openForUser(c.person.id);
        if (opened) {
          setTimeout(() => { if (window.NAVI_STORIES && NAVI_STORIES.forUser) NAVI_STORIES.forUser(c.person.id).then(paintPeerRing).catch(() => {}); }, 250);
          return;
        }
      }
      openPeerProfile();
    });
    peerProfBtn.addEventListener('click', openPeerProfile);
    top.insertAdjacentHTML('beforeend', `<button type="button" class="nvs-dots" data-tmenu aria-label="More options for this conversation">${I.dots}</button>`);
    top.querySelector('[data-tmenu]').addEventListener('click', () => othersMenu('Conversation', c.person, null, '', () => L.close()));
    const scrollEnd = () => { requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; }); };
    const rxHtml = m => {
      const list = Array.isArray(m.reactions) ? m.reactions : [];
      if (!list.length) return '';
      const grouped = new Map();
      list.forEach(r => {
        if (!r || !r.emoji) return;
        const cur = grouped.get(r.emoji) || { emoji: r.emoji, count: 0, mine: false };
        cur.count++;
        if (me && String(r.user_id) === String(me)) cur.mine = true;
        grouped.set(r.emoji, cur);
      });
      return `<div class="nvs-rx-chips">${[...grouped.values()].map(g => `<button type="button" class="nvs-rx-chip${g.mine ? ' mine' : ''}" data-rx="${esc(g.emoji)}" aria-label="React ${esc(g.emoji)}">${esc(g.emoji)}${g.count > 1 ? ` <b>${g.count}</b>` : ''}</button>`).join('')}</div>`;
    };
    const bubble = m => {
      const mine = me && m.author && String(m.author.id) === String(me);
      const hasRx = Array.isArray(m.reactions) && m.reactions.length > 0;
      const isVoice = !m.photo_url && !m.moment && /^\[\[voice:/.test(m.text || ''), vm = isVoice && window.NAVI_VOICE && NAVI_VOICE.parse(m.text);
      const imgUrl = m.photo_url || (m.moment && m.moment.photo_url) || '';
      const isVid = !!imgUrl && isVideoUrl(imgUrl);
      const imgOnly = !!((m.photo_url || m.moment) && !m.text);
      let inner = '';
      if (imgUrl) {
        inner = `<div class="nvs-b-media">${isVid
          ? `<video src="${esc(imgUrl)}" playsinline webkit-playsinline controls preload="metadata"></video>`
          : `<img src="${esc(imgUrl)}" alt="">`}</div>${m.text ? `<div class="nvs-b-txt">${esc(m.text)}</div>` : ''}`;
      } else if (isVoice) {
        inner = vm ? NAVI_VOICE.bubble(vm) : 'Voice message';
      } else if (m.place) {
        inner = `Shared a place: ${esc(m.place.name || 'a place')}`;
      } else {
        inner = esc(m.text || '');
      }
      const bHtml = `<div class="nvs-b${mine ? ' me' : ''}${imgOnly ? ' nvs-imgonly' : ''}${isVoice && vm && !imgUrl ? ' nvs-voice' : ''}${hasRx ? ' has-rx' : ''}" data-mid="${esc(m.id)}">${inner}<span class="nvs-rx-burst" aria-hidden="true">❤️</span>${rxHtml(m)}</div>`;
      if (mine) return `<div class="nvs-mrow me">${bHtml}</div>`;
      return `<div class="nvs-mrow"><button type="button" class="nvs-m-av" data-msg-prof aria-label="View @${esc(c.person.username || c.person.display_name)}'s profile">${avatar(c.person)}</button>${bHtml}</div>`;
    };
    const updateBubbleRx = (m, reactions) => {
      m.reactions = Array.isArray(reactions) ? reactions : [];
      const el = box.querySelector(`[data-mid="${CSS && CSS.escape ? CSS.escape(String(m.id)) : m.id}"]`);
      if (!el) return;
      el.classList.toggle('has-rx', m.reactions.length > 0);
      const old = el.querySelector('.nvs-rx-chips');
      if (old) old.remove();
      if (m.reactions.length) el.insertAdjacentHTML('beforeend', rxHtml(m));
    };
    const setReaction = async (m, emoji, toggleOff) => {
      const myCur = (m.reactions || []).find(r => me && String(r.user_id) === String(me));
      const removing = toggleOff && myCur && myCur.emoji === emoji;
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (e) {}
      const prevRx = (m.reactions || []).slice();
      const opt = prevRx.filter(r => !(me && String(r.user_id) === String(me)));
      if (!removing) opt.push({ user_id: me || 'me', emoji });
      updateBubbleRx(m, opt);
      if (!removing) {
        const el = box.querySelector(`[data-mid="${CSS && CSS.escape ? CSS.escape(String(m.id)) : m.id}"] .nvs-rx-burst`);
        if (el) { el.textContent = emoji; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 480); }
      }
      const r = await api(`/api/conversations/${encodeURIComponent(c.id)}/messages/${encodeURIComponent(m.id)}/reaction`,
        removing ? { method: 'DELETE' } : { method: 'PUT', body: JSON.stringify({ emoji }) });
      if (r.status === 200 && r.j && Array.isArray(r.j.reactions)) updateBubbleRx(m, r.j.reactions);
      else updateBubbleRx(m, prevRx);
    };
    const openMsgActions = el => {
      const m = msgs.find(x => String(x.id) === el.dataset.mid); if (!m) return;
      const mine = me && m.author && String(m.author.id) === String(me);
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('medium'); } catch (e) {}
      const scrim = document.createElement('div');
      scrim.className = 'nvs-rx-scrim';
      scrim.innerHTML = `<div class="nvs-rx-bar" role="group" aria-label="React to message">${RX_EMOJIS.map(em => `<button type="button" data-pick-rx="${esc(em)}" aria-label="React with ${esc(em)}">${em}</button>`).join('')}</div>
        <div class="nvs-rx-acts">
          ${m.text && !/^\[\[voice:/.test(m.text) ? '<button type="button" data-mact="copy">Copy text</button>' : ''}
          ${mine ? '<button type="button" class="danger" data-mact="unsend">Unsend</button>' : '<button type="button" data-mact="report">Report message</button><button type="button" class="danger" data-mact="block">Block @' + esc(c.person.username || c.person.display_name) + '</button>'}
        </div>`;
      const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = e => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', onKey);
      scrim.addEventListener('click', async e => {
        if (e.target === scrim) { close(); return; }
        const rxBtn = e.target.closest('[data-pick-rx]');
        if (rxBtn) { const em = rxBtn.dataset.pickRx; close(); await setReaction(m, em, true); return; }
        const act = e.target.closest('[data-mact]');
        if (!act) return;
        const kind = act.dataset.mact; close();
        if (kind === 'copy') {
          try { await navigator.clipboard.writeText(m.text); said('Copied.'); } catch (err) { said('Could not copy.'); }
        } else if (kind === 'unsend') {
          const d = await api(`/api/conversations/${encodeURIComponent(c.id)}/messages/${encodeURIComponent(m.id)}`, { method: 'DELETE' });
          if (d.status === 204 || d.status === 200) {
            const idx = msgs.findIndex(x => String(x.id) === String(m.id));
            if (idx >= 0) msgs.splice(idx, 1);
            const row = el.closest('.nvs-mrow');
            if (el.querySelector('[data-voice]') && window.NAVI_VOICE) NAVI_VOICE.stopAll();
            if (row) row.remove(); else el.remove();
            said('Message unsent.');
          } else said(errDetail(d.j, 'Could not unsend message.'));
        } else if (kind === 'report') {
          report(`/api/conversations/${encodeURIComponent(c.id)}/messages/${encodeURIComponent(m.id)}/reports`, 'this message');
        } else if (kind === 'block') {
          block(c.person, () => L.close());
        }
      });
      document.body.appendChild(scrim);
    };
    let hold = 0, lastTapId = '', lastTapAt = 0;
    box.addEventListener('pointerdown', e => {
      const el = e.target.closest('[data-mid]');
      if (!el || e.target.closest('[data-rx],[data-vplay],video,audio')) return;
      clearTimeout(hold);
      hold = setTimeout(() => { hold = 0; openMsgActions(el); }, 450);
    });
    ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach(t => box.addEventListener(t, () => clearTimeout(hold), { passive: true }));
    box.addEventListener('contextmenu', e => { const el = e.target.closest('[data-mid]'); if (!el) return; e.preventDefault(); clearTimeout(hold); openMsgActions(el); });
    box.addEventListener('click', e => {
      if (window.NAVI_VOICE && NAVI_VOICE.tapped(e.target, () => said('This voice message could not play. Try again.'))) return;
      if (e.target.closest('[data-msg-prof]')) { openPeerProfile(); return; }
      const chip = e.target.closest('[data-rx]');
      if (chip) {
        const el = chip.closest('[data-mid]');
        const m = el && msgs.find(x => String(x.id) === el.dataset.mid);
        if (m) setReaction(m, chip.dataset.rx, true);
        return;
      }
      const el = e.target.closest('[data-mid]');
      if (!el || e.target.closest('video,audio')) return;
      const now = Date.now(), mid = el.dataset.mid;
      if (lastTapId === mid && now - lastTapAt < 290) {
        lastTapId = ''; lastTapAt = 0;
        const m = msgs.find(x => String(x.id) === mid);
        if (m) setReaction(m, '❤️', false);
      } else { lastTapId = mid; lastTapAt = now; }
    });
    const msgs = [], url = `/api/conversations/${encodeURIComponent(c.id)}/messages?limit=50`;
    let older = null, asking = false; // older: where the page before the oldest message here starts; null when there is none
    const pageOf = r => { // one page of messages, oldest first
      const got = Array.isArray(r.j.messages) ? r.j.messages.slice() : [];
      if (got.length > 1 && new Date(got[0].created_at) > new Date(got[got.length - 1].created_at)) got.reverse();
      older = r.j.next_cursor || null; return got;
    };
    /* What is being read stays where it is while the messages above it change height: older ones arriving, and photos and videos, which take
       their height when they come. At the end of the chat the end stays in view. (The browser's own way of holding the place is off in the
       style above: iPhones do not have it, and two would add up.) */
    let atEnd = true, held = null, heldAt = 0;
    const markPlace = () => {
      atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60; if (atEnd) return;
      const t = box.getBoundingClientRect().top, rows = [...box.children], y = x => x.getBoundingClientRect().top;
      held = rows.find(x => y(x) >= t) || rows[rows.length - 1]; heldAt = y(held);
    };
    const keepPlace = () => { if (atEnd) box.scrollTop = box.scrollHeight; else if (held && held.isConnected) box.scrollTop += held.getBoundingClientRect().top - heldAt; };
    const sized = window.ResizeObserver ? new ResizeObserver(keepPlace) : null; // runs before the new height is painted
    const watchMedia = () => box.querySelectorAll('img,video').forEach(el => {
      if (el.nvSeen) return; el.nvSeen = true;
      if (sized) sized.observe(el); else ['load', 'loadedmetadata'].forEach(t => el.addEventListener(t, keepPlace, { once: true }));
    });
    const load = async () => {
      const r = await api(url);
      if (failed(r)) { notLoaded(box, load); return; }
      msgs.splice(0, msgs.length, ...pageOf(r));
      box.innerHTML = msgs.length ? msgs.map(bubble).join('') : '<div class="nvs-empty">Say hello.</div>';
      atEnd = true; watchMedia(); scrollEnd();
      api(`/api/conversations/${encodeURIComponent(c.id)}/read`, { method: 'POST' });
    };
    /* The chat stopped at its last 50 messages (24 Dec 2026): the ones before come as the person scrolls up. */
    const loadOlder = async () => {
      if (!older || asking) return; asking = true; const from = older, r = await api(`${url}&cursor=${encodeURIComponent(from)}`);
      if (older !== from) { asking = false; return; } // the chat was read again meanwhile
      if (failed(r)) { setTimeout(() => { asking = false; }, 3000); if (L.el.isConnected) said('Older messages did not load. Scroll up to try again.'); return; }
      const got = pageOf(r); asking = false; markPlace();
      msgs.unshift(...got); box.insertAdjacentHTML('afterbegin', got.map(bubble).join('')); watchMedia(); keepPlace();
    };
    box.addEventListener('scroll', () => { markPlace(); if (box.scrollTop < 600) loadOlder(); }, { passive: true });
    const addMsg = m => {
      if (box.querySelector('[data-again]')) { load(); return; } // the chat never loaded: bring all of it, not this message alone
      if (!msgs.length) box.innerHTML = '';
      msgs.push(m); box.insertAdjacentHTML('beforeend', bubble(m));
    };
    await load();
    input.addEventListener('input', ready);
    if (mic) {
      voice = NAVI_VOICE.recorder({ form, note, send: async (blob, secs, name) => {
        const fd = new FormData(); fd.append('audio', blob, name); fd.append('duration', String(secs));
        let p;
        try { const r2 = await fetch(`/api/conversations/${encodeURIComponent(c.id)}/voice`, { method: 'POST', body: fd, credentials: 'same-origin' }); p = { status: r2.status, j: await r2.json().catch(() => null) }; }
        catch (x) { p = { status: 0, j: null }; }
        if (p.status === 201 && p.j) {
          addMsg(p.j); scrollEnd(); return '';
        }
        return p.status === 401 ? 'Sign in again to send this.' : p.status === 413 ? 'That voice message is too long.' : p.status === 429 ? 'Too many messages this hour. Wait and try again.'
          : p.status === 503 ? 'Voice messages are not available right now. Try again soon.' : p.status === 409 ? errDetail(p.j, 'Choose a username first.') : 'Your voice message did not send. Try again.';
      } });
      if (!L.el.isConnected) voice.close(); // closed while it was loading
      mic.addEventListener('click', () => voice.start());
    }
    input.addEventListener('focus', () => { setTimeout(() => { box.scrollTop = box.scrollHeight; }, 120); setTimeout(() => { box.scrollTop = box.scrollHeight; }, 350); });
    form.addEventListener('submit', async e => {
      e.preventDefault(); const text = input.value.trim(); if (sending || (!text && !mediaFile)) return; sending = true; btn.disabled = true; note.hidden = true;
      const sent = mediaFile, sentVid = mediaIsVid; // a photo picked while this one uploads is kept
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (err) {}
      let p;
      if (sent) {
        const fd = new FormData();
        fd.append('photo', sent, sentVid ? (sent.name || 'video.mp4') : 'photo.jpg');
        if (text) fd.append('text', text);
        try { const r2 = await fetch(`/api/conversations/${encodeURIComponent(c.id)}/photos`, { method: 'POST', body: fd, credentials: 'same-origin' }); p = { status: r2.status, j: await r2.json().catch(() => null) }; }
        catch (x) { p = { status: 0, j: null }; }
        sending = false;
        if (p.status === 413 || p.status === 415 || p.status === 422) {
          try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (err) {}
          note.hidden = false;
          note.textContent = p.status === 413 ? (sentVid ? 'That video is too big (50 MB max).' : 'That photo is too big.')
            : p.status === 415 ? (sentVid ? 'Choose an MP4, MOV, or WebM video.' : 'That file is not a photo.')
            : errDetail(p.j, 'Could not send that attachment.');
          ready(); return;
        }
      } else p = await api(`/api/conversations/${encodeURIComponent(c.id)}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
      sending = false;
      if (p.status === 201 && p.j) {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (err) {}
        addMsg(p.j);
        const lastMedia = box.lastElementChild && box.lastElementChild.querySelector('img,video');
        if (lastMedia) { lastMedia.addEventListener('load', scrollEnd, { once: true }); lastMedia.addEventListener('loadedmetadata', scrollEnd, { once: true }); }
        scrollEnd(); if (input.value.trim() === text) input.value = '';
        if (mediaFile === sent) setMedia(null, false, 0); else ready();
      } else {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (err) {}
        note.hidden = false;
        note.textContent = p.status === 422 ? errDetail(p.j, 'That message cannot be sent.') : p.status === 429 ? 'Too many messages this hour. Wait and try again.' : 'Your message did not send. Try again.';
        ready();
      }
    });
  }

  /* ---- Community's header: Activity and Messages with their counts */
  function header() {
    const bar = document.querySelector('#pgCommunity .cmbar'); if (!bar || bar.querySelector('.nvs-hd')) return;
    bar.style.display = 'flex'; bar.style.alignItems = 'center';
    const hd = document.createElement('div'); hd.className = 'nvs-hd';
    /* Ammar, 24 Dec 2026: with a story up your photo opens the story, so there was no way to post again: "lets add a plus sign in the
       top left for posts or videos". This replaces his 28 Nov rule that the photo's plus is the only way to post. */
    bar.insertAdjacentHTML('afterbegin', `<button type="button" class="nvs-ib nvs-new" data-new aria-label="Create">${I.plus}</button>`);
    bar.querySelector('[data-new]').addEventListener('click', () => window.NAVI_SHARE && NAVI_SHARE.create());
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
        : r.status === 422 ? errDetail(r.j, 'That post cannot be shared.') : r.status === 429 ? 'You have shared a lot today. Try again later.' : 'Your post did not go up. Try again.';
    });
  }

  /* ---- Community's own feeds (the page showed "No posts yet" whatever was posted): Trending is the city's public moments (for you when
     signed in, the public preview when not), Friends is the people you follow, Nearby is five miles around a center you pick. Each draws
     the same posts as a feed, with the same buttons. Returns how many it drew, so the page keeps its empty state when there are none, and
     null when they did not load, so the page never calls that none. */
  async function feedInto(box, kind, market, center) {
    let r;
    if (kind === 'following' || kind === 'friends') { if (!signedIn()) return 0; r = await api('/api/community/following?limit=20'); }
    else if (kind === 'nearby') { if (!center || !signedIn()) return 0; r = await api('/api/community/nearby', { method: 'POST', body: JSON.stringify({ longitude: center[0], latitude: center[1], limit: 20 }) }); }
    else r = await api(signedIn() ? `/api/community/for-you?limit=20&market_slug=${encodeURIComponent(market)}` : `/api/community/preview?market_slug=${encodeURIComponent(market)}`);
    if (failed(r) || !Array.isArray(r.j.moments)) return null;
    const moments = r.j.moments.filter(m => m && m.photo_url);
    if (!moments.length || !box.isConnected) return 0;
    const feed = document.createElement('div'); feed.className = 'nvs-feed'; feed.innerHTML = moments.map(card).join('');
    box.appendChild(feed); wire(feed, moments); return moments.length;
  }

  window.NAVI_SOCIAL = { covers, notLoaded, openFeed, comments, activity, messages, thread, compose, feedInto, report, block, menu, sheet, said, shrink, signedIn, needSignIn, icons: I };
})();
