/* Stories and the profile photo (Ammar, 27 Nov 2026: "Where is profile picture and profile edit? Story post?").
   Community: a row of stories under its header. "Your story" adds one (POST /api/stories, a photo, gone after a day); each person
   with stories opens them full screen, one after another, red ring until seen (PUT /api/stories/{id}/seen). Someone else's story
   can be reported. Profile: tapping your photo plays your story; with none up it offers Add to story or Make a post, and so does its
   plus at any time (Ammar, 24 Dec 2026). The photo itself changes there or in Profile & privacy (PUT and DELETE /api/people/me/avatar). */
(() => {
  const S = () => window.NAVI_SOCIAL;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const signin = () => { try { window.NAVI_API && NAVI_API.signin && NAVI_API.signin(); } catch (e) {} };
  const said = t => { if (S() && S().said) S().said(t); };
  const errDetail = (j, fb) => {
    const d = j && j.detail;
    if (typeof d === 'string' && d.trim()) return d;
    if (d && typeof d === 'object' && !Array.isArray(d) && typeof d.message === 'string') return d.message;
    if (Array.isArray(d) && d[0]) return (d[0].msg || d[0].message || fb);
    return fb;
  };
  const isVideoFile = f => !!(f && ((f.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '')));
  const isVideoUrl = u => !!(u && (/\.(mp4|mov|m4v|webm)(\?|$)/i.test(u) || /[?&]media=video\b/i.test(u)));
  const fmtDur = sec => { const s = Math.max(0, Math.round(sec || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
  async function req(path, opts = {}) {
    try { const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...opts }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  }
  // a photo from LETSNAVI's own camera or the library (camera.js); the library alone if the camera script isn't there
  function pick(then, title) {
    const choose = useCamera => {
      const i = document.createElement('input');
      i.type = 'file';
      i.accept = 'image/*';
      if (useCamera) i.setAttribute('capture', 'environment');
      i.style.display = 'none';
      document.body.appendChild(i);
      i.addEventListener('change', async () => {
        const f = i.files && i.files[0];
        i.remove();
        if (!f) return;
        then(S() && S().shrink ? await S().shrink(f) : f);
      }, { once: true });
      i.click();
    };
    if (S() && S().menu) {
      S().menu(title || 'Choose a photo', [
        { label: 'Take photo', run: () => choose(true) },
        { label: 'Choose from library', run: () => choose(false) },
      ]);
      return;
    }
    choose(false);
  }
  const initial = p => esc(((p && (p.display_name || p.username)) || '?').charAt(0).toUpperCase());
  const face = p => { const ch = initial(p); return p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="" data-fb="${ch}" onerror="this.parentNode.textContent=this.dataset.fb||'?'">` : ch; };

  const css = document.createElement('style');
  css.textContent = `
  .nst-row{display:flex;gap:14px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:14px 2px 4px;margin:0 -2px;overscroll-behavior-x:contain;touch-action:pan-x}
  .nst-row::-webkit-scrollbar{display:none}
  .nst-b{flex:none;width:60px;display:flex;flex-direction:column;align-items:center;gap:6px;border:0;background:none;color:inherit;padding:0;cursor:pointer;font:500 12px/1.2 Inter,system-ui,sans-serif}
  .nst-b>span:last-child{max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted,#9b9ba1)}
  .nst-ring{position:relative;width:54px;height:54px;border-radius:50%;padding:3px;background:var(--line-2,#2a2c33);box-sizing:border-box}
  .nst-ring.new{background:var(--red,#ff1238)}
  .nst-av{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1a1b20;color:#fff;font:700 20px/1 Inter,sans-serif;box-shadow:0 0 0 2px var(--ink,#050506)}
  .nst-av img{width:100%;height:100%;object-fit:cover}
  .nst-plus{position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 2px var(--ink,#050506)}
  html[data-theme=light] .nst-av{background:#e4e5ea;color:#111216;box-shadow:0 0 0 2px #ffffff}
  html[data-theme=light] .nst-plus{box-shadow:0 0 0 2px #ffffff}
  .nst-view{position:fixed;inset:0;z-index:80;background:#000;color:#fff;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none}
  .nst-view::before{content:"";position:absolute;left:0;right:0;top:0;height:120px;background:linear-gradient(180deg,rgba(0,0,0,.62),transparent);pointer-events:none;z-index:2}
  .nst-bars{position:relative;z-index:6;flex:none;display:flex;gap:4px;padding:calc(12px + var(--ln-top,env(safe-area-inset-top,0px))) 12px 0}
  .nst-bars i{flex:1;height:3px;border-radius:999px;background:rgba(255,255,255,.32);overflow:hidden}
  .nst-bars i b{display:block;height:100%;width:0;background:#fff;border-radius:999px}
  .nst-hd{position:relative;z-index:6;flex:none;display:flex;align-items:center;gap:10px;padding:10px 10px 8px 14px}
  .nst-hd .nst-av{width:34px;height:34px;font-size:14px;box-shadow:none}
  .nst-hd div{flex:1;min-width:0;font:600 14px/1.2 Inter,sans-serif}.nst-hd small{display:block;color:rgba(255,255,255,.65);font-weight:500;font-size:12px;margin-top:2px}
  .nst-hd button{width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer}
  .nst-ph{flex:1;position:relative;min-height:0;overflow:hidden;display:grid;place-items:center}
  .nst-ph img,.nst-ph video{max-width:100%;max-height:100%;object-fit:contain;display:block}
  .nst-spin{position:absolute;left:50%;top:50%;width:32px;height:32px;margin:-16px 0 0 -16px;border:2.5px solid rgba(255,255,255,.22);border-top-color:#fff;border-radius:50%;animation:nst-spin .75s linear infinite;z-index:4;pointer-events:none}
  .nst-err{position:relative;z-index:4;padding:16px 24px;text-align:center;color:rgba(255,255,255,.78);font:500 14px/1.4 Inter,system-ui,sans-serif}
  @keyframes nst-spin{to{transform:rotate(360deg)}}
  .nst-vid-mute{position:absolute;right:14px;bottom:14px;z-index:7;width:36px;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,.24);background:rgba(0,0,0,.62);color:#fff;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
  .nst-ph .l,.nst-ph .r{position:absolute;top:0;bottom:0;width:35%;left:0;border:0;background:transparent;cursor:pointer}.nst-ph .r{left:auto;right:0;width:65%}
  .nst-foot{position:relative;z-index:6;flex:none;display:flex;align-items:center;gap:8px;padding:10px 14px calc(16px + env(safe-area-inset-bottom,0px))}
  /* a reply is typed over the keyboard, and the story behind it stays where it is (keyboard.js) */
  .nst-foot{transition:translate .28s cubic-bezier(.38,.7,.125,1)} html[data-kbon="1"] .nst-foot:focus-within{translate:0 calc(var(--lift,0px)*-1)}
  .nst-msg{flex:1;min-width:0;height:44px;border-radius:999px;border:1px solid rgba(255,255,255,.32);background:rgba(12,12,15,.55);color:#fff;padding:0 16px;font:500 15px Inter,system-ui,sans-serif;outline:none;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
  .nst-msg::placeholder{color:rgba(255,255,255,.78)}
  .nst-msg:focus{border-color:#fff}
  .nst-act,.nst-like{width:42px;height:42px;flex:none;border-radius:50%;border:0;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer;transition:transform .14s ease,color .14s ease}
  .nst-act svg,.nst-like svg{width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .nst-like[aria-pressed=true]{color:#ff1238;transform:scale(1.1)}
  .nst-like[aria-pressed=true] svg{fill:#ff1238;stroke:#ff1238}
  .nst-burst{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;color:#ff1238;pointer-events:none;z-index:9;opacity:0;transform:scale(.4);transition:transform .22s ease,opacity .28s ease}
  .nst-burst.on{opacity:.96;transform:scale(1.12)}
  .nst-burst svg{width:100%;height:100%;fill:#ff1238;filter:drop-shadow(0 6px 20px rgba(0,0,0,.55))}
  .nst-place{margin-top:12px}.nst-tag{width:100%;height:44px;border-radius:12px;border:1px dashed var(--line-3,#3a3d47);background:transparent;color:var(--text,#fff);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}.nst-tag[hidden]{display:none}.nst-place label{display:flex;flex-direction:column;gap:6px;font:600 13px Inter,system-ui,sans-serif;color:var(--muted,#9b9ba1)}.nst-place label[hidden]{display:none}
  .nst-place input{width:100%;box-sizing:border-box;height:44px;border-radius:12px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:var(--text,#fff);padding:0 14px;font:16px Inter,system-ui,sans-serif;outline:none}
  .nst-place input:focus{border-color:var(--red,#ff1238)}
  .nst-hits{display:flex;flex-direction:column;margin-top:6px}
  .nst-hits button,.nst-chosen{display:flex;align-items:center;gap:10px;width:100%;padding:8px 4px;border:0;border-bottom:1px solid var(--line-2,#2a2c33);background:none;color:inherit;text-align:left;cursor:pointer;font:14px Inter,system-ui,sans-serif;box-sizing:border-box}
  .nst-hits img{width:40px;height:40px;border-radius:12px;object-fit:cover;flex:none}
  .nst-hits span,.nst-chosen span{flex:1;min-width:0}.nst-hits b,.nst-chosen b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nst-hits small,.nst-chosen small{display:block;color:var(--muted,#9b9ba1);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nst-chosen{border:1px solid var(--red,#ff1238);border-radius:12px;padding:10px 12px;cursor:default}.nst-chosen[hidden]{display:none}
  .nst-chosen button{width:32px;height:32px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;flex:none}.nst-chosen svg{width:18px;height:18px}
  .nst-none{color:var(--muted,#9b9ba1);font-size:13px;margin:8px 4px}
  .pfsav.mine{position:relative;cursor:pointer;overflow:visible}
  .pfsav.mine img{border-radius:50%}
  .pfsav .pfscam{position:absolute;right:-3px;bottom:-3px;width:24px;height:24px;border-radius:50%;background:var(--red,#ff1238);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 3px var(--ink,#050506)}
  html[data-theme=light] .pfsav .pfscam{box-shadow:0 0 0 3px #ffffff}
  .pfsav.has-story{cursor:pointer;box-shadow:0 0 0 3px var(--ink,#050506),0 0 0 6px var(--red,#ff1238)}
  .pfsav.has-story.seen{box-shadow:0 0 0 3px var(--ink,#050506),0 0 0 6px var(--line-2,#2a2c33)}
  html[data-theme=light] .pfsav.has-story{box-shadow:0 0 0 3px #ffffff,0 0 0 6px var(--red,#ff1238)}
  html[data-theme=light] .pfsav.has-story.seen{box-shadow:0 0 0 3px #ffffff,0 0 0 6px var(--line-2,#d9dbe1)}
  /* Instagram-style Create sheet & 2-step composer in LETSNAVI glass/card design */
  .ig-sheet-bg{position:fixed;inset:0;z-index:74;background:rgba(0,0,0,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;padding:0 8px calc(8px + env(safe-area-inset-bottom,0px))}
  .ig-sheet{width:min(480px,100%);background:#09090b;color:#fff;border-radius:22px;padding:10px 8px 8px;border:1px solid #141417;box-shadow:0 20px 50px rgba(0,0,0,.55)}
  html[data-theme=light] .ig-sheet{background:#fff;color:#111216;border-color:#e4e5ea}
  .ig-handle{width:36px;height:4px;border-radius:999px;background:#2a2c33;margin:2px auto 10px}
  html[data-theme=light] .ig-handle{background:#d6d7dd}
  .ig-sheet-title{text-align:center;font:700 15px/1.2 var(--mono,Inter,system-ui,sans-serif);padding:2px 0 12px;border-bottom:1px solid #141417}
  html[data-theme=light] .ig-sheet-title{border-bottom-color:#ececf0}
  .ig-create-row{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;padding:14px 14px;border:0;border-radius:16px;background:transparent;color:inherit;font:600 15px/1.2 Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
  @media (hover:hover){.ig-create-row:hover{background:#121318}html[data-theme=light] .ig-create-row:hover{background:#f4f4f7}}
  .ig-create-row:active{background:#121318}
  html[data-theme=light] .ig-create-row:active{background:#f4f4f7}
  .ig-create-row small{display:block;margin-top:4px;color:var(--muted,#9b9ba1);font:500 13px/1.2 Inter,system-ui,sans-serif}
  .nst-plus::after,.pfscam::after{content:"";position:absolute;inset:-4px}
  .ig-create-row svg{width:22px;height:22px;flex:none;opacity:.92}
  .ig-comp{position:fixed;inset:0;z-index:76;background:var(--ink,#050506);color:#fff;display:flex;flex-direction:column;padding-top:var(--ln-top,env(safe-area-inset-top,0px));padding-bottom:env(safe-area-inset-bottom,0px)}
  .ig-comp [hidden]{display:none!important}
  .ig-file{position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none}
  html[data-theme=light] .ig-comp{background:#f6f6f8;color:#111216}
  .ig-top{display:flex;align-items:center;justify-content:space-between;padding:12px 16px}
  .ig-top-btn{width:40px;height:40px;border-radius:999px;border:1px solid #1a1a1e;background:#09090b;color:inherit;display:grid;place-items:center;cursor:pointer}
  html[data-theme=light] .ig-top-btn{border-color:#e4e5ea;background:#fff}
  .ig-top-title{font:700 16px/1.2 var(--mono,Inter,system-ui,sans-serif)}
  .ig-next{height:38px;padding:0 18px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:700 14px/1 var(--mono,Inter,system-ui,sans-serif);cursor:pointer}
  .ig-next[hidden]{display:block!important;visibility:hidden} /* keeps the title in the middle */
  .ig-next:disabled{opacity:.35;cursor:default}
  .ig-stage-wrap{padding:6px 16px 14px;flex:1;min-height:0;display:flex;flex-direction:column;overflow-y:auto}
  .ig-stage{position:relative;flex:none;align-self:center;width:min(100%,calc(54vh * 0.75));max-width:100%;aspect-ratio:3/4;max-height:54vh;border-radius:22px;border:1.5px solid rgba(255,255,255,.24);background:#09090b;display:grid;place-items:center;overflow:hidden;touch-action:none;transition:width .18s cubic-bezier(.22,1,.36,1),border-color .15s ease,box-shadow .15s ease}
  html[data-theme=light] .ig-stage{border-color:rgba(17,18,22,.18);background:#fff}
  .ig-stage.snap-edge{border-color:#00e5ff;box-shadow:0 0 0 1px rgba(0,229,255,.45)}
  .ig-stage img,.ig-stage video{width:100%;height:100%;object-fit:cover;display:block;touch-action:none;cursor:grab;transform-origin:center center;will-change:transform;box-shadow:0 0 0 1px rgba(255,255,255,.38)}
  .ig-stage video{cursor:pointer}
  .ig-stage.fit img,.ig-stage.fit video{object-fit:contain}
  .ig-stage img:active{cursor:grabbing}
  .ig-vid-dur{position:absolute;left:12px;top:12px;z-index:6;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.68);color:#fff;font:600 12px/1.2 var(--mono,Inter,system-ui,sans-serif);pointer-events:none}
  .ig-vid-mute{position:absolute;right:12px;bottom:12px;z-index:6;width:36px;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(9,9,11,.82);backdrop-filter:blur(10px);color:#fff;display:grid;place-items:center;cursor:pointer}
  .ig-guides{position:absolute;inset:0;pointer-events:none;z-index:2}
  .ig-grid{position:absolute;inset:0;opacity:0;transition:opacity .15s ease;background:linear-gradient(to right,transparent 33.2%,rgba(255,255,255,.18) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.18) 66.6%,transparent 66.8%),linear-gradient(to bottom,transparent 33.2%,rgba(255,255,255,.18) 33.3%,transparent 33.5%,transparent 66.5%,rgba(255,255,255,.18) 66.6%,transparent 66.8%)}
  .ig-stage.guiding .ig-grid{opacity:1}
  .ig-tick-t,.ig-tick-b{position:absolute;left:50%;width:2px;height:14px;margin-left:-1px;background:#00e5ff;border-radius:999px;opacity:0;transition:opacity .12s ease}
  .ig-tick-t{top:6px}.ig-tick-b{bottom:6px}
  .ig-tick-l,.ig-tick-r{position:absolute;top:50%;height:2px;width:14px;margin-top:-1px;background:#00e5ff;border-radius:999px;opacity:0;transition:opacity .12s ease}
  .ig-tick-l{left:6px}.ig-tick-r{right:6px}
  .ig-stage.snap-x .ig-tick-t,.ig-stage.snap-x .ig-tick-b{opacity:1}
  .ig-stage.snap-y .ig-tick-l,.ig-stage.snap-y .ig-tick-r{opacity:1}
  .ig-crop-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin-top:8px;padding:8px 12px;border-radius:12px;border:1px solid #141417;background:#09090b}
  .ig-tagged-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
  .ig-tagged-pills[hidden]{display:none!important}
  .ig-tag-pill{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;border:1px solid rgba(255,18,56,.45);background:rgba(255,18,56,.12);color:#fff;font:600 13px Inter,system-ui,sans-serif}
  .ig-tag-pill button{border:0;background:none;color:inherit;font:700 14px/1 Inter,system-ui,sans-serif;padding:0 2px;cursor:pointer}
  html[data-theme=light] .ig-tag-pill{color:#111216;background:rgba(255,18,56,.10)}
  .ig-friend-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 6px;border:0;border-bottom:1px solid var(--line-2,#2a2c33);background:none;color:inherit;text-align:left;cursor:pointer;font:14px Inter,system-ui,sans-serif}
  .ig-friend-row>span:first-child{flex:1;min-width:0}
  .ig-friend-row b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ig-friend-row small{display:block;color:var(--muted,#9b9ba1);font-size:12px}
  .ig-friend-row .ig-friend-chk{width:22px;height:22px;min-width:22px;max-width:22px;border-radius:50%;border:1.5px solid #444752;display:grid;place-items:center;flex:0 0 22px;box-sizing:border-box;font:700 12px/1 Inter,system-ui,sans-serif;transition:background .15s ease,border-color .15s ease}
  .ig-friend-row[aria-pressed=true] .ig-friend-chk{background:var(--red,#ff1238);border-color:var(--red,#ff1238);color:#fff}
  .ig-crop-bar[hidden]{display:none!important}
  .ig-pinch-hint{font:600 12px Inter,system-ui,sans-serif;color:var(--muted,#9b9ba1);white-space:nowrap}
  .ig-crop-bar button{border:0;background:transparent;color:inherit;font:600 12px Inter,system-ui,sans-serif;cursor:pointer;padding:4px 8px}
  html[data-theme=light] .ig-crop-bar{background:#fff;border-color:#e4e5ea}
  .ig-stage.fit img{object-fit:contain}
  .ig-stage-empty{display:flex;flex-direction:column;align-items:center;gap:10px;color:var(--muted,#9b9ba1);font:600 14px Inter,system-ui,sans-serif;cursor:pointer;padding:24px;text-align:center}
  .ig-stage-busy{position:absolute;inset:0;z-index:8;background:rgba(5,5,6,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#fff;font:600 14px Inter,system-ui,sans-serif}
  .ig-stage-busy .nst-spin{position:static;margin:0}
  .ig-fit-btn{position:absolute;left:12px;bottom:12px;z-index:6;width:36px;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(9,9,11,.82);backdrop-filter:blur(10px);color:#fff;display:grid;place-items:center;cursor:pointer;transition:border-color .15s ease,background .15s ease}
  .ig-fit-btn[aria-pressed=true]{border-color:var(--red,#ff1238);background:rgba(255,18,56,.88)}
  .ig-bar{display:flex;align-items:center;justify-content:space-between;margin-top:10px;padding:10px 14px;border-radius:16px;border:1px solid #141417;background:#09090b}
  html[data-theme=light] .ig-bar{border-color:#e4e5ea;background:#fff}
  .ig-recents-btn{font:700 14px var(--mono,Inter,system-ui,sans-serif);color:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:4px 2px}
  .ig-bar-acts{display:flex;gap:8px}
  .ig-pill{height:36px;padding:0 14px;border-radius:999px;border:1px solid #1a1a1e;background:#0d0d10;color:inherit;font:600 13px Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
  html[data-theme=light] .ig-pill{border-color:#e4e5ea;background:#f4f4f7}
  .ig-step2{flex:1;overflow-y:auto;padding:8px 16px 16px;display:flex;flex-direction:column;gap:12px}
  .ig-card{border:1px solid #141417;background:#09090b;border-radius:16px;padding:14px 16px}
  html[data-theme=light] .ig-card{border-color:#e4e5ea;background:#fff}
  .ig-cap-row{display:flex;gap:12px;align-items:flex-start}
  .ig-thumb{width:64px;height:64px;border-radius:12px;object-fit:cover;flex:none;background:#141417}
  .ig-cap-row textarea{flex:1;min-height:76px;border:0;background:transparent;color:inherit;font:15px/1.45 Inter,system-ui,sans-serif;resize:none;outline:none}
  .ig-cap-inline{margin-top:12px}
  .ig-cap-inline textarea{width:100%;box-sizing:border-box;min-height:44px;border:0;background:transparent;color:inherit;font:15px/1.45 Inter,system-ui,sans-serif;resize:none;outline:none}
  .ig-aud-card{margin-top:10px;display:flex;flex-direction:column;gap:8px}
  .ig-aud-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font:600 15px Inter,system-ui,sans-serif}
  .ig-aud-pills{display:flex;gap:6px}
  .ig-aud-pills button{height:30px;padding:0 14px;border-radius:999px;border:1px solid #2a2c33;background:transparent;color:var(--muted,#9b9ba1);font:600 13px var(--mono,Inter,system-ui,sans-serif);cursor:pointer}
  .ig-aud-pills button[aria-pressed=true]{border-color:var(--red,#ff1238);color:#fff;background:rgba(255,18,56,.14)}
  html[data-theme=light] .ig-aud-pills button{border-color:#d6d7dd;color:#5a5d66}
  html[data-theme=light] .ig-aud-pills button[aria-pressed=true]{color:#111216}
  .ig-aud-note{font:500 12px/1.35 Inter,system-ui,sans-serif;color:var(--muted,#9b9ba1)}
  .ig-step1-acts{display:flex;gap:10px;margin-top:12px;position:sticky;bottom:-14px;z-index:7;margin-left:-16px;margin-right:-16px;padding:12px 16px 14px;background:var(--ink,#050506)}
  html[data-theme=light] .ig-step1-acts{background:#f6f6f8}
  .ig-prev-btn:disabled{opacity:.4;cursor:default}
  .ig-opt-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:2px 0;border:0;background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;text-align:left}
  .ig-opt-row small{color:var(--muted,#9b9ba1);font-weight:500;font-size:13px}
  .ig-share-foot{padding:12px 16px;display:flex;gap:10px}
  .ig-share-btn{flex:1;height:48px;border-radius:999px;border:0;background:var(--red,#ff1238);color:#fff;font:700 15px var(--mono,Inter,system-ui,sans-serif);cursor:pointer;transition:transform .12s cubic-bezier(.22,1,.36,1)}
  .ig-share-btn:active,.ig-prev-btn:active{transform:scale(.97)}
  .ig-share-btn:disabled{opacity:.45;cursor:default}
  .ig-prev-btn{height:48px;padding:0 20px;border-radius:999px;border:1px solid #2a2c33;background:#09090b;color:#fff;font:700 14px var(--mono,Inter,system-ui,sans-serif);cursor:pointer;transition:transform .12s cubic-bezier(.22,1,.36,1)}
  html[data-theme=light] .ig-prev-btn{border-color:#d6d7dd;background:#fff;color:#111216}
  .ig-preview-card{border:1px solid #141417;background:#09090b;border-radius:16px;overflow:hidden}
  html[data-theme=light] .ig-preview-card{border-color:#e4e5ea;background:#fff}
  .ig-preview-hd{display:flex;align-items:center;gap:10px;padding:12px 14px}
  .ig-preview-hd .nst-av{width:34px;height:34px;font-size:14px;box-shadow:none}
  .ig-preview-hd div{min-width:0;font:600 14px/1.25 Inter,system-ui,sans-serif}
  .ig-preview-hd small{display:block;color:var(--muted,#9b9ba1);font-size:12px;font-weight:500}
  .ig-preview-media{width:100%;background:#050506;overflow:hidden}
  html[data-theme=light] .ig-preview-media{background:#f0f0f3}
  .ig-preview-media img,.ig-preview-media video{width:100%;height:100%;object-fit:cover;display:block}
  .ig-preview-cap{padding:12px 14px 14px;font:15px/1.45 Inter,system-ui,sans-serif;word-break:break-word}
  .ig-preview-cap b{margin-right:6px;font-weight:700}
  .ig-preview-cap .muted{color:var(--muted,#9b9ba1);font-style:italic}
  .ig-draft-list{display:flex;flex-direction:column;gap:8px;padding:12px 14px;max-height:60vh;overflow-y:auto}
  .ig-draft-row{display:flex;align-items:center;gap:12px;padding:8px;border-radius:16px;border:1px solid #141417;background:#0d0d10;cursor:pointer;text-align:left;color:inherit;width:100%;box-sizing:border-box}
  html[data-theme=light] .ig-draft-row{border-color:#e4e5ea;background:#f7f7fa}
  .ig-draft-row img{width:54px;height:54px;border-radius:12px;object-fit:cover;flex:none;background:#141417}
  .ig-draft-meta{flex:1;min-width:0}
  .ig-draft-meta b{display:block;font:600 14px/1.25 Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ig-draft-meta small{display:block;color:var(--muted,#9b9ba1);font:500 12px/1.3 Inter,system-ui,sans-serif;margin-top:2px}
  .ig-draft-del{width:34px;height:34px;border-radius:999px;border:0;background:transparent;color:var(--muted,#9b9ba1);display:grid;place-items:center;cursor:pointer;flex:none}
  .ig-draft-del:hover{color:var(--red,#ff1238)}
  .ig-pin-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:42px;margin-top:8px;border-radius:12px;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
  .ig-pin-wrap{position:fixed;inset:0;z-index:84;background:var(--ink,#050506);color:#fff;display:flex;flex-direction:column;padding-top:var(--ln-top,env(safe-area-inset-top,0px));padding-bottom:env(safe-area-inset-bottom,0px)}
  html[data-theme=light] .ig-pin-wrap{background:#f6f6f8;color:#111216}
  .ig-pin-map{flex:1;position:relative;min-height:0}
  .ig-pin-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-100%);pointer-events:none;z-index:2;filter:drop-shadow(0 4px 10px rgba(0,0,0,.45))}
  .ig-pin-foot{padding:12px 16px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line-2,#2a2c33);background:var(--ink,#050506)}
  html[data-theme=light] .ig-pin-foot{background:#fff;border-top-color:#e4e5ea}
  .ig-pin-foot input{width:100%;box-sizing:border-box;height:44px;border-radius:12px;border:1px solid var(--line-2,#2a2c33);background:var(--fill-2,#15161b);color:var(--text,#fff);padding:0 14px;font:15px Inter,system-ui,sans-serif;outline:none}
  html[data-theme=light] .ig-pin-foot input{background:#f4f4f7;color:#111216;border-color:#d6d7dd}`;
  document.head.appendChild(css);
  const PLUS = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  const CAM = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const X = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const DOTS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

  /* ---- Community's stories row */
  let me = null, people = [];
  async function whoAmI() { if (!signedIn()) return null; const r = await req('/api/people/me'); return r.status === 200 && r.j && r.j.id ? r.j : null; }
  function row() {
    const pg = document.getElementById('pgCommunity'); if (!pg) return null;
    let el = pg.querySelector('.nst-row');
    if (!el) { const bar = pg.querySelector('.cmbar'); if (!bar) return null; el = document.createElement('div'); el.className = 'nst-row'; el.setAttribute('aria-label', 'Stories'); bar.after(el); el.addEventListener('click', tap); }
    return el;
  }
  const myGroup = () => (me && people.find(g => String(g.author.id) === String(me.id) && g.stories.length)) || null;
  /* The ring round your photo on Profile, there while your story is up. */
  function paintMyPhoto() {
    const av = document.getElementById('pfsAv'); if (!av) return;
    const isMine = av.classList.contains('mine'), has = isMine && !!myGroup();
    av.classList.toggle('has-story', has);
    if (isMine) av.setAttribute('aria-label', has ? 'See your story' : 'Add to your story or make a post');
  }
  function draw() {
    paintMyPhoto();
    const el = row(); if (!el) return;
    const mine = myGroup();
    const others = people.filter(g => !me || String(g.author.id) !== String(me.id));
    const unseen = g => g.stories.some(s => !s.seen_by_me);
    el.innerHTML = `<button type="button" class="nst-b" data-mine><span class="nst-ring${mine ? ' new' : ''}"><span class="nst-av">${me ? face(me) : initial({ username: 'You' })}</span><span class="nst-plus">${PLUS}</span></span><span>Your story</span></button>`
      + others.map((g, i) => `<button type="button" class="nst-b" data-p="${i}" aria-label="${esc(g.author.username || '')}'s story"><span class="nst-ring${unseen(g) ? ' new' : ''}"><span class="nst-av">${face(g.author)}</span></span><span>${esc(g.author.username || g.author.display_name || '')}</span></button>`).join('');
    el._others = others; el._mine = mine;
  }
  let revision = 0, loadedAt = 0;
  let pendingDeepStoryId = (() => { try { return new URLSearchParams(location.search).get('story') || ''; } catch (e) { return ''; } })();
  function mergeStory(st) {
    if (!st || !st.id || !st.author || !st.author.id) return;
    if (!me) me = st.author;
    const aid = String(st.author.id);
    let grp = people.find(g => g && g.author && String(g.author.id) === aid);
    if (!grp) {
      grp = { author: st.author, stories: [st] };
      people.unshift(grp);
    } else if (!grp.stories.some(x => String(x.id) === String(st.id))) {
      grp.stories.push(st);
    }
    draw();
  }
  async function openStoryById(storyId) {
    if (!storyId) return false;
    if (!signedIn()) { said('Sign in to view this story.'); signin(); return false; }
    const sid = String(storyId);
    const findLoc = () => {
      for (let gi = 0; gi < people.length; gi++) {
        const g = people[gi];
        const si = (g && g.stories) ? g.stories.findIndex(x => String(x.id) === sid) : -1;
        if (si >= 0) return { gi, si };
      }
      return null;
    };
    let loc = findLoc();
    if (!loc) {
      const f = await req('/api/stories/feed');
      if (f.status === 200 && f.j && Array.isArray(f.j.people)) {
        people = f.j.people.filter(g => g && g.author && Array.isArray(g.stories) && g.stories.length);
        draw();
        loc = findLoc();
      }
    }
    if (!loc) { said('This story is no longer available.'); return false; }
    const grp = people[loc.gi];
    const isMine = !!(me && String(grp.author.id) === String(me.id));
    view([grp], 0, isMine, loc.si);
    return true;
  }
  async function load() {
    const request = ++revision;
    if (!signedIn()) {
      me = null; people = []; loadedAt = 0; draw();
      if (pendingDeepStoryId) { const sid = pendingDeepStoryId; pendingDeepStoryId = ''; said('Sign in to view this story.'); }
      return;
    }
    const [m, f] = await Promise.all([whoAmI(), req('/api/stories/feed')]);
    if (revision !== request) return;
    if (m) me = m;
    if (f.status === 200 && f.j && Array.isArray(f.j.people)) {
      loadedAt = Date.now();
      people = f.j.people.filter(g => g && g.author && Array.isArray(g.stories) && g.stories.length);
    }
    draw();
    if (pendingDeepStoryId) {
      const sid = pendingDeepStoryId; pendingDeepStoryId = '';
      try {
        const u = new URL(location.href); u.searchParams.delete('story');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) {}
      openStoryById(sid);
    }
  }
  function tap(e) {
    const el = e.currentTarget, b = e.target.closest('.nst-b'); if (!b) return;
    if (b.hasAttribute('data-mine')) {
      if (!signedIn()) { signin(); return; }
      if (el._mine && !e.target.closest('.nst-plus')) view([el._mine], 0, true); else shareMenu();
      return;
    }
    view(el._others, +b.dataset.p, false);
  }
  function add() { share('story'); }

  /* ---- Posting (Ammar, 28 Nov 2026): "There is only one kind of profile post: experience. Users can go back any time and edit the
     post to add a location." The plus on your photo, in Community and on Profile, is the only way to post: a story (gone after a day,
     POST /api/stories) or an experience (a public moment on your profile, POST /api/moments, experience=true). Either can be tagged
     with a place from LETSNAVI's own places, found by typing its name (GET /api/places/search in the map's city); an experience's
     place can be added or changed later from its menu (PATCH /api/moments/{id}). */
  const IG_POST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>';
  const IG_ORBIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="10.2" ry="4.2" transform="rotate(-32 12 12)"/></svg>';
  const IG_STORY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-dasharray="3.5 3.5"/><path d="M12 8v8M8 12h8"/></svg>';
  const IG_BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const IG_FIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/></svg>';
  const DRAFT_STORE = 'atlas.postDrafts.v1';
  const readDrafts = () => { try { const x = JSON.parse(localStorage.getItem(DRAFT_STORE) || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
  const writeDrafts = list => {
    if (list.length > 10) return false; // never drop an older draft to make room
    try { localStorage.setItem(DRAFT_STORE, JSON.stringify(list)); return true; } catch (e) { return false; }
  };
  const deleteDraft = id => { if (!id) return; writeDrafts(readDrafts().filter(d => d.id !== id)); };
  const dataUrlToBlob = async url => {
    try { const r = await fetch(url); return await r.blob(); } catch (e) { return null; }
  };
  const blobToDraftDataUrl = blob => new Promise(resolve => {
    const u = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => {
      try {
        const max = 1080, sc = Math.min(1, max / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round((im.naturalWidth || 1) * sc));
        cv.height = Math.max(1, Math.round((im.naturalHeight || 1) * sc));
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', 0.82));
      } catch (e) { resolve(''); } finally { URL.revokeObjectURL(u); }
    };
    im.onerror = () => { URL.revokeObjectURL(u); resolve(''); };
    im.src = u;
  });
  function openDraftsSheet() {
    if (!signedIn()) { signin(); return; }
    const bg = document.createElement('div');
    bg.className = 'ig-sheet-bg';
    const render = () => {
      const list = readDrafts();
      bg.innerHTML = `<div class="ig-sheet" role="dialog" aria-label="Drafts">
        <div class="ig-handle"></div>
        <div class="ig-sheet-title">Drafts (${list.length})</div>
        <div class="ig-draft-list">${list.length
          ? list.map((d, i) => `<div class="ig-draft-row" data-di="${i}" role="button" tabindex="0">
              <img src="${esc(d.dataUrl)}" alt="">
              <div class="ig-draft-meta">
                <b>${esc(d.caption || (d.kind === 'story' ? 'Story draft' : 'Untitled post draft'))}</b>
                <small>${d.kind === 'story' ? 'Story' : 'Post'}${d.place && d.place.name ? ' · ' + esc(d.place.name) : ''}</small>
              </div>
              <button type="button" class="ig-draft-del" data-del="${esc(d.id)}" aria-label="Delete draft">${X}</button>
            </div>`).join('')
          : '<p class="nst-none" style="text-align:center;padding:18px 8px">No saved drafts yet.</p>'}</div>
      </div>`;
    };
    render();
    bg.addEventListener('click', async e => {
      if (e.target === bg) { bg.remove(); return; }
      const del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); deleteDraft(del.dataset.del); render(); return; }
      const row = e.target.closest('[data-di]');
      if (!row) return;
      const list = readDrafts();
      const d = list[+row.dataset.di];
      if (!d) return;
      bg.remove();
      const blob = await dataUrlToBlob(d.dataUrl);
      if (!blob) { said('Could not load draft image.'); return; }
      share(d.kind || 'experience', blob, d);
    });
    document.body.appendChild(bg);
  }
  /* The plus at the top left of Profile and Community: always there, story up or not (Ammar, 24 Dec 2026). "Orbit" is LETSNAVI's own
     name for a short video: any video post is one. */
  const create = () => shareMenu([], ['experience', 'orbit', 'story']);
  function shareMenu(extra = [], order = ['story', 'experience', 'orbit']) {
    if (!signedIn()) { signin(); return; }
    const bg = document.createElement('div');
    bg.className = 'ig-sheet-bg';
    const drafts = readDrafts();
    const draftRow = drafts.length ? `<button type="button" class="ig-create-row" data-drafts>${IG_POST}<span>Drafts (${drafts.length})</span></button>` : '';
    const extraHtml = extra.map((x, i) => `<button type="button" class="ig-create-row" data-extra="${i}">${IG_STORY}<span>${esc(x.label)}</span></button>`).join('');
    const kinds = {
      story: `<button type="button" class="ig-create-row" data-kind="story">${IG_STORY}<span>Add to story<small>Up for 24 hours</small></span></button>`,
      experience: `<button type="button" class="ig-create-row" data-kind="experience">${IG_POST}<span>Make a post<small>A photo on your profile</small></span></button>`,
      orbit: `<button type="button" class="ig-create-row" data-kind="orbit">${IG_ORBIT}<span>Make an Orbit<small>A short video, up to 60 seconds</small></span></button>`,
    };
    bg.innerHTML = `<div class="ig-sheet" role="dialog" aria-label="Create">
      <div class="ig-handle"></div>
      <div class="ig-sheet-title">Create</div>
      ${order.map(k => kinds[k]).join('')}
      ${draftRow}
      ${extraHtml}
    </div>`;
    bg.addEventListener('click', e => {
      if (e.target === bg) { bg.remove(); return; }
      if (e.target.closest('[data-drafts]')) { bg.remove(); openDraftsSheet(); return; }
      const k = e.target.closest('[data-kind]');
      if (k) { const kind = k.dataset.kind; bg.remove(); share(kind); return; }
      const b = e.target.closest('[data-extra]');
      if (!b) return;
      bg.remove();
      extra[+b.dataset.extra].run();
    });
    document.body.appendChild(bg);
  }
  function cityNow() {
    try { if (typeof current !== 'undefined' && current && (typeof mode === 'undefined' || mode === 'city')) return current; } catch (e) {}
    try { const h = localStorage.getItem('atlas.home'); if (h) return h; } catch (e) {}
    try { const c = window.map && map.getCenter(), M = typeof MARKETS !== 'undefined' ? MARKETS : null;
      if (c && M) return M.slice().sort((a, b) => Math.hypot(a[2] - c.lat, a[3] - c.lng) - Math.hypot(b[2] - c.lat, b[3] - c.lng))[0][0]; } catch (e) {}
    return 'houston-tx';
  }
  const placeLine = x => esc([x.primary_navi_category, x.neighborhood || x.address].filter(Boolean).join(' · '));
  function pickMapPin(onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'ig-pin-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Pin a location');
    wrap.innerHTML = `<div class="ig-top"><button type="button" class="ig-top-btn" data-close aria-label="Close">${X}</button><span class="ig-top-title">Drop a pin</span><span style="width:40px"></span></div>
      <div class="ig-pin-map"><div data-map style="position:absolute;inset:0"></div>
        <div class="ig-pin-center"><svg viewBox="0 0 24 32" width="32" height="42"><path d="M12 0C5.4 0 0 5.4 0 12c0 8.5 12 20 12 20s12-11.5 12-20C24 5.4 18.6 0 12 0z" fill="#ff1238"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg></div>
      </div>
      <div class="ig-pin-foot"><input type="text" maxlength="120" placeholder="Name this spot (optional)" aria-label="Location name">
        <button type="button" class="ig-share-btn" data-use>Use this pin location</button></div>`;
    document.body.appendChild(wrap);
    const c = window.map && typeof map.getCenter === 'function' ? map.getCenter() : { lng: -95.3698, lat: 29.7604 };
    const z = window.map && typeof map.getZoom === 'function' ? Math.max(12, Math.min(16, map.getZoom())) : 13;
    let pinMap = null;
    try {
      if (window.maplibregl) {
        pinMap = new maplibregl.Map({
          container: wrap.querySelector('[data-map]'),
          style: 'https://tiles.openfreemap.org/styles/' + (document.documentElement.dataset.theme === 'light' ? 'positron' : 'dark'),
          center: [c.lng, c.lat], zoom: z, attributionControl: false
        });
      }
    } catch (e) {}
    const close = () => { try { pinMap && pinMap.remove(); } catch (e) {} wrap.remove(); };
    wrap.querySelector('[data-close]').addEventListener('click', close);
    wrap.querySelector('[data-use]').addEventListener('click', () => {
      const pos = pinMap ? pinMap.getCenter() : c;
      const typed = wrap.querySelector('input').value.trim();
      const label = typed || `Pinned (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`;
      close();
      onPick({ customText: label, name: label, lat: pos.lat, lng: pos.lng });
    });
  }
  /* A sheet to find a place by name, enter a custom location, or drop a pin on the map. */
  function pickPlace(onPick, opts) {
    const sh = S().sheet('Tag a place');
    sh.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px">
      <div class="nst-place"><input type="search" placeholder="Search or enter any location" autocomplete="off" aria-label="Place name"></div>
      <button type="button" class="ig-pin-btn" data-pin>Drop a pin on map</button>
      ${opts && opts.allowRemove ? '<button type="button" class="ig-pin-btn" data-rem style="color:var(--red,#ff1238)">Remove location</button>' : ''}
      <div class="nst-hits" role="listbox" aria-label="Places"><p class="nst-none">Type a place name, enter a custom spot, or drop a pin.</p></div></div>`);
    const q = sh.el.querySelector('input'), hits = sh.el.querySelector('.nst-hits');
    sh.el.querySelector('[data-pin]').addEventListener('click', () => { sh.close(); pickMapPin(onPick); });
    const rem = sh.el.querySelector('[data-rem]');
    if (rem) rem.addEventListener('click', () => { sh.close(); onPick(null); });
    let timer = 0, ask = 0;
    q.addEventListener('input', () => {
      clearTimeout(timer); const text = q.value.trim();
      if (text.length < 2) { hits.innerHTML = '<p class="nst-none">Type at least two letters.</p>'; return; }
      timer = setTimeout(async () => {
        const n = ++ask;
        let items = [];
        if (typeof window.NAVI_PLACE_SEARCH === 'function') {
          try { items = await window.NAVI_PLACE_SEARCH(text.slice(0, 100)); } catch (e) { items = []; }
        } else {
          const r = await req(`/api/places/search?market_slug=${encodeURIComponent(cityNow())}&query=${encodeURIComponent(text.slice(0, 100))}&limit=12`);
          items = r.status === 200 && r.j && Array.isArray(r.j.items) ? r.j.items : [];
        }
        if (n !== ask) return;
        items = (items || []).filter(x => x && x.id && x.name);
        hits._items = items;
        const customRow = `<button type="button" role="option" data-custom><span><b>Use “${esc(text)}”</b><small>Custom location (not in database)</small></span></button>`;
        hits.innerHTML = (items.length
          ? items.map((x, i) => `<button type="button" role="option" data-i="${i}">${x.image_url ? `<img src="${esc(x.image_url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span><b>${esc(x.name)}</b><small>${placeLine(x)}</small></span></button>`).join('')
          : '') + customRow;
      }, 250);
    });
    hits.addEventListener('click', e => {
      if (e.target.closest('[data-custom]')) { const text = q.value.trim(); if (!text) return; sh.close(); onPick({ customText: text, name: text }); return; }
      const b = e.target.closest('[data-i]'); if (!b) return;
      const p = hits._items[+b.dataset.i]; sh.close(); onPick(p);
    });
    setTimeout(() => q.focus(), 50);
  }
  function share(kind, initialFile, draft) {
    if (!signedIn()) { signin(); return; }
    const story = kind === 'story', orbit = kind === 'orbit';
    // an iPhone app without microphone permission is closed by iOS when it films, so there the video is filmed first and chosen here (voice.js)
    const films = !!(window.NAVI_VOICE && NAVI_VOICE.canRecord());
    const fileId = 'igFile_' + Math.random().toString(36).slice(2, 8);
    const comp = document.createElement('div');
    comp.className = 'ig-comp';
    comp.setAttribute('role', 'dialog');
    comp.setAttribute('aria-label', story ? 'New story' : orbit ? 'New Orbit' : 'New post');
    comp.innerHTML = `
      <div class="ig-top">
        <button type="button" class="ig-top-btn" data-close aria-label="Close">${X}</button>
        <span class="ig-top-title">${story ? 'New story' : orbit ? 'New Orbit' : 'New post'}</span>
        <button type="button" class="ig-next" data-next disabled>${story ? 'Share' : 'Next'}</button>
      </div>
      <div class="ig-stage-wrap" data-pane="1">
        <div class="ig-stage" data-stage>
          <input id="${fileId}" type="file" accept="${orbit && films ? '' : 'image/*,'}video/mp4,video/quicktime,video/webm" class="ig-file">
          <img alt="" hidden>
          <video class="ig-stage-vid" playsinline webkit-playsinline muted loop hidden></video>
          <span class="ig-vid-dur" data-vid-dur hidden></span>
          <button type="button" class="ig-vid-mute" data-vid-mute hidden aria-label="Unmute video"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg></button>
          <div class="ig-guides" aria-hidden="true">
            <div class="ig-grid"></div>
            <span class="ig-tick-t"></span><span class="ig-tick-b"></span>
            <span class="ig-tick-l"></span><span class="ig-tick-r"></span>
          </div>
          <label for="${fileId}" class="ig-stage-empty">${CAM}<span>${orbit ? `${films ? 'Tap to choose or film a video' : 'Tap to choose a video'}<br><small style="font-weight:500">${films ? 'Up to 60 seconds. Upright looks best.' : 'Film it with your Camera first, up to 60 seconds.'}</small>` : 'Tap to choose a photo or video'}</span></label>
          <div class="ig-stage-busy" data-stage-busy hidden><span class="nst-spin"></span><span data-busy-txt>Loading…</span></div>
          <button type="button" class="ig-fit-btn" data-fit hidden aria-pressed="false" aria-label="Toggle fit or full screen">${IG_FIT}</button>
        </div>
        <div class="ig-crop-bar" data-cropbar hidden>
          <span class="ig-pinch-hint">Pinch to zoom · Drag to align</span>
        </div>
        ${story ? '' : `<div class="ig-card ig-cap-inline"><textarea data-cap-inline maxlength="280" placeholder="Write a caption…" aria-label="Caption"></textarea></div>
        <div class="ig-card" style="margin-top:10px">
          <button type="button" class="ig-opt-row" data-tag-friends1><span>Tag friends</span><small data-tag-friends-lbl1>Tag people ›</small></button>
          <div class="ig-tagged-pills" data-tagged-pills1 hidden></div>
        </div>
        <div class="ig-card ig-aud-card">
          <div class="ig-aud-row">
            <span>Audience</span>
            <div class="ig-aud-pills" role="group" aria-label="Audience">
              <button type="button" data-vis="public" aria-pressed="true">Public</button>
              <button type="button" data-vis="friends" aria-pressed="false">Friends</button>
            </div>
          </div>
          <small class="ig-aud-note" data-vis-note>Posting to Public may put this post on For You / Nearby.</small>
        </div>
        <div class="ig-step1-acts">
          <button type="button" class="ig-prev-btn" data-save-draft1 disabled>Save draft</button>
          <button type="button" class="ig-share-btn" data-post1 disabled>Post</button>
        </div>`}
        <div class="nvs-note" data-note1 hidden style="margin-top:12px"></div>
      </div>
      <div class="ig-step2" data-pane="2" hidden>
        <div class="ig-card ig-cap-row">
          <img class="ig-thumb" alt="">
          <textarea maxlength="280" placeholder="Write a caption…" aria-label="Caption"></textarea>
        </div>
        <div class="ig-card nst-place" style="margin-top:0">
          <button type="button" class="ig-opt-row" data-tag><span>Add location</span><small>Tag a place ›</small></button>
          <div class="nst-chosen" hidden></div>
        </div>
        <div class="ig-card" style="margin-top:0">
          <button type="button" class="ig-opt-row" data-tag-friends2><span>Tag friends</span><small data-tag-friends-lbl2>Tag people ›</small></button>
          <div class="ig-tagged-pills" data-tagged-pills2 hidden></div>
        </div>
        <div class="ig-card"><div class="ig-opt-row" style="cursor:default"><span>Audience</span><small data-vis-step2>Public</small></div></div>
        <div class="nvs-note" data-note2 hidden></div>
      </div>
      <div class="ig-step2" data-pane="3" hidden>
        <div class="ig-preview-card" data-preview-card></div>
        <div class="nvs-note" data-note3 hidden></div>
      </div>
      <div class="ig-share-foot" data-foot hidden>
        <button type="button" class="ig-prev-btn" data-save-draft>Save draft</button>
        <button type="button" class="ig-prev-btn" data-preview>Preview</button>
        <button type="button" class="ig-share-btn" data-share>Share</button>
      </div>`;
    document.body.appendChild(comp);
    const $q = sel => comp.querySelector(sel);
    const pane1 = $q('[data-pane="1"]'), pane2 = $q('[data-pane="2"]'), pane3 = $q('[data-pane="3"]'), foot = $q('[data-foot]');
    const titleEl = $q('.ig-top-title'), previewCard = $q('[data-preview-card]'), previewBtn = $q('[data-preview]'), saveDraftBtn = $q('[data-save-draft]');
    const closeBtn = $q('[data-close]'), nextBtn = $q('[data-next]'), shareBtn = $q('[data-share]');
    const stage = $q('[data-stage]'), input = $q('input[type=file]'), img = $q('.ig-stage img'), vid = $q('.ig-stage-vid'), vidDur = $q('[data-vid-dur]'), vidMute = $q('[data-vid-mute]'), empty = $q('.ig-stage-empty'), fitBtn = $q('[data-fit]');
    const thumb = $q('.ig-thumb'), cap = $q('.ig-step2 textarea'), capInline = $q('[data-cap-inline]'), tagBtn = $q('[data-tag]'), chosen = $q('.nst-chosen');
    const saveDraft1Btn = $q('[data-save-draft1]'), post1Btn = $q('[data-post1]'), visNote = $q('[data-vis-note]'), visStep2 = $q('[data-vis-step2]');
    const note1 = $q('[data-note1]'), note2 = $q('[data-note2]'), note3 = $q('[data-note3]');
    const cropBar = $q('[data-cropbar]');
    const stageBusy = $q('[data-stage-busy]'), busyTxt = $q('[data-busy-txt]');
    const setBusy = (on, txt) => { if (!stageBusy) return; if (txt && busyTxt) busyTxt.textContent = txt; stageBusy.hidden = !on; };
    const ratio = '3/4';
    const RATIO_NUM = 0.75;
    const STAGE_RATIO_NUM = story ? (9 / 16) : RATIO_NUM;
    if (story) {
      stage.style.aspectRatio = '9/16';
      stage.style.width = `min(100%, calc(54vh * ${STAGE_RATIO_NUM}))`;
    } else {
      stage.style.aspectRatio = ratio;
      stage.style.width = `min(100%, calc(54vh * ${RATIO_NUM}))`;
    }
    // a video's stage takes the video's own shape (between 9:16 and 16:9), so nothing you filmed is cut off; a photo post stays 3:4
    let vidRatio = 0;
    const setShape = r => { vidRatio = r; if (story) return; const a = r || RATIO_NUM;
      stage.style.aspectRatio = r ? String(a.toFixed(4)) : ratio; stage.style.width = `min(100%, calc(54vh * ${a.toFixed(4)}))`; };
    const heading = () => (story ? 'New story' : isVid || orbit ? 'New Orbit' : 'New post');
    if (orbit) { setShape(9 / 16); [saveDraft1Btn, saveDraftBtn].forEach(b => { if (b) b.hidden = true; }); } // drafts keep photos only
    const MUTE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>';
    const SOUND_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>';
    let file = null, isVid = false, cachedStageW = 0, cachedStageH = 0, place = (draft && draft.place) || null, step = 1, previewUrl = '', previewBlobUrl = '', draftId = (draft && draft.id) || '', visibility = (draft && draft.visibility) || 'public';
    if (vidMute) {
      vidMute.addEventListener('pointerdown', e => e.stopPropagation());
      vidMute.addEventListener('click', e => {
        e.stopPropagation();
        vid.muted = !vid.muted;
        vidMute.innerHTML = vid.muted ? MUTE_SVG : SOUND_SVG;
        vidMute.setAttribute('aria-label', vid.muted ? 'Unmute video' : 'Mute video');
      });
    }
    if (vid) {
      vid.addEventListener('click', () => { if (vid.paused) vid.play().catch(() => {}); else vid.pause(); });
    }
    const setVisibility = v => {
      visibility = v === 'friends' ? 'friends' : 'public';
      comp.querySelectorAll('[data-vis]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vis === visibility ? 'true' : 'false'));
      if (visNote) visNote.textContent = visibility === 'public' ? 'Posting to Public may put this post on For You / Nearby.' : 'Only your friends can see this post.';
      if (visStep2) visStep2.textContent = visibility === 'public' ? 'Public' : 'Friends';
    };
    comp.querySelectorAll('[data-vis]').forEach(b => b.addEventListener('click', () => { try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.selection(); } catch (e) {} setVisibility(b.dataset.vis); }));
    setVisibility(visibility);
    if (draft && draft.caption) { cap.value = draft.caption; if (capInline) capInline.value = draft.caption; }
    if (capInline) {
      capInline.addEventListener('input', () => { cap.value = capInline.value; });
      cap.addEventListener('input', () => { capInline.value = cap.value; });
    }
    if (draft && draft.fit) { stage.classList.add('fit'); fitBtn.setAttribute('aria-pressed', 'true'); }
    let panX = 0, panY = 0, zoom = 1, drag = null, pinch = null;
    const pointers = new Map();
    const SNAP_PX = 8;
    const clampZoom = z => Math.max(0.5, Math.min(3, z));
    const clampPan = (x, y, z) => {
      const sw = stage.clientWidth || 360, sh = stage.clientHeight || 450;
      const maxX = Math.max(80, (sw * z - sw) * 0.5 + 80);
      const maxY = Math.max(80, (sh * z - sh) * 0.5 + 80);
      return [Math.max(-maxX, Math.min(maxX, x)), Math.max(-maxY, Math.min(maxY, y))];
    };
    let snapXWas = false, snapYWas = false, snapEdgeWas = false;
    const updateGuides = active => {
      stage.classList.toggle('guiding', !!active);
      const sx = !!active && Math.abs(panX) <= 1;
      const sy = !!active && Math.abs(panY) <= 1;
      stage.classList.toggle('snap-x', sx);
      stage.classList.toggle('snap-y', sy);
      const edgeAligned = !!file && Math.abs(zoom - 1) <= 0.03 && Math.abs(panX) <= 2 && Math.abs(panY) <= 2;
      stage.classList.toggle('snap-edge', edgeAligned);
      if (active && ((sx && !snapXWas) || (sy && !snapYWas) || (edgeAligned && !snapEdgeWas))) {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.selection(); } catch (e) {}
      }
      snapXWas = sx; snapYWas = sy; snapEdgeWas = !!active && edgeAligned;
    };
    const applyTransform = (active = false) => {
      img.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
      updateGuides(active);
    };
    const resetCrop = () => { panX = 0; panY = 0; zoom = 1; applyTransform(false); };
    const startPinch = () => {
      const pts = Array.from(pointers.values());
      if (pts.length < 2) return;
      pinch = {
        dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        zoom, panX, panY
      };
      drag = null;
    };
    stage.addEventListener('pointerdown', e => {
      if (!file || isVid || e.target.closest('button, label, input')) return;
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        drag = { x: e.clientX - panX, y: e.clientY - panY };
        pinch = null;
      } else if (pointers.size === 2) {
        startPinch();
      }
      updateGuides(true);
    });
    stage.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size >= 2 && pinch) {
        const pts = Array.from(pointers.values());
        const d = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        zoom = clampZoom(pinch.zoom * (d / pinch.dist));
        if (Math.abs(zoom - 1) <= 0.025) zoom = 1;
        [panX, panY] = clampPan(panX, panY, zoom);
        applyTransform(true);
      } else if (pointers.size === 1 && drag) {
        let nx = e.clientX - drag.x;
        let ny = e.clientY - drag.y;
        if (Math.abs(nx) <= SNAP_PX) nx = 0;
        if (Math.abs(ny) <= SNAP_PX) ny = 0;
        [panX, panY] = clampPan(nx, ny, zoom);
        applyTransform(true);
      }
    });
    const endPointer = e => {
      pointers.delete(e.pointerId);
      if (pointers.size === 1) {
        const rem = Array.from(pointers.values())[0];
        drag = { x: rem.x - panX, y: rem.y - panY };
        pinch = null;
        updateGuides(true);
      } else if (pointers.size === 0) {
        drag = null; pinch = null;
        updateGuides(false);
      }
    };
    ['pointerup', 'pointercancel'].forEach(ev => stage.addEventListener(ev, endPointer));
    stage.addEventListener('wheel', e => {
      if (!file) return;
      e.preventDefault();
      const factor = e.ctrlKey ? (1 - e.deltaY * 0.01) : (e.deltaY < 0 ? 1.06 : 0.94);
      zoom = clampZoom(zoom * factor);
      if (Math.abs(zoom - 1) <= 0.02) zoom = 1;
      [panX, panY] = clampPan(panX, panY, zoom);
      applyTransform(true);
      clearTimeout(stage._wheelT);
      stage._wheelT = setTimeout(() => updateGuides(false), 260);
    }, { passive: false });
    fitBtn.addEventListener('pointerdown', e => e.stopPropagation());
    fitBtn.addEventListener('click', e => {
      e.stopPropagation();
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.selection(); } catch (err) {}
      const isFit = stage.classList.toggle('fit');
      fitBtn.setAttribute('aria-pressed', isFit ? 'true' : 'false');
      resetCrop();
    });
    const exportCropped = () => new Promise(resolve => {
      if (!file || isVid) { resolve(file); return; }
      if (zoom === 1 && panX === 0 && panY === 0 && !stage.classList.contains('fit')) { resolve(file); return; }
      const sw = stage.clientWidth || cachedStageW || 360;
      const sh = stage.clientHeight || cachedStageH || Math.round(sw / STAGE_RATIO_NUM);
      const outW = 1080, outH = Math.round(outW / STAGE_RATIO_NUM);
      const cv = document.createElement('canvas'); cv.width = outW; cv.height = outH;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, outW, outH);
      const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
      const fit = stage.classList.contains('fit');
      const baseScale = fit ? Math.min(outW / nw, outH / nh) : Math.max(outW / nw, outH / nh);
      const s = baseScale * zoom;
      const dw = nw * s, dh = nh * s;
      const dx = (outW - dw) / 2 + panX * (outW / sw);
      const dy = (outH - dh) / 2 + panY * (outH / sh);
      try { ctx.drawImage(img, dx, dy, dw, dh); cv.toBlob(b => resolve(b || file), 'image/jpeg', 0.9); }
      catch (err) { resolve(file); }
    });
    const taggedPeople = new Map();
    if (draft && Array.isArray(draft.tagged)) {
      draft.tagged.forEach(p => { if (p && p.id) taggedPeople.set(String(p.id), p); });
    }
    const syncTaggedUI = () => {
      const list = Array.from(taggedPeople.values());
      const lblText = list.length ? `${list.length} tagged ›` : 'Tag people ›';
      ['1', '2'].forEach(n => {
        const lbl = $q(`[data-tag-friends-lbl${n}]`);
        const box = $q(`[data-tagged-pills${n}]`);
        if (lbl) lbl.textContent = lblText;
        if (box) {
          box.hidden = !list.length;
          box.innerHTML = list.map(p => `<span class="ig-tag-pill">@${esc(p.username || p.display_name || 'friend')}<button type="button" data-untag-id="${esc(p.id)}" aria-label="Remove @${esc(p.username || 'friend')}">×</button></span>`).join('');
        }
      });
    };
    ['1', '2'].forEach(n => {
      const box = $q(`[data-tagged-pills${n}]`);
      if (box) box.addEventListener('click', e => {
        const b = e.target.closest('[data-untag-id]'); if (!b) return;
        taggedPeople.delete(b.dataset.untagId);
        syncTaggedUI();
      });
    });
    let friendsCache = null;
    const loadFriends = async () => {
      if (friendsCache) return friendsCache;
      const r = await req('/api/friends');
      if (r.status !== 200 || !r.j || !Array.isArray(r.j.friends)) return null; // did not load: not kept, so it is asked again
      return (friendsCache = r.j.friends);
    };
    const pickFriends = async () => {
      const sh = S().sheet('Tag friends');
      sh.el.insertAdjacentHTML('beforeend', `<div class="nvs-list" style="padding:14px">
        <div class="nst-place"><input type="search" placeholder="Search friends by username" autocomplete="off" aria-label="Search friends"></div>
        <div class="ig-tag-list" style="margin-top:8px;max-height:46vh;overflow-y:auto"><p class="nst-none">Loading friends…</p></div>
        <button type="button" class="ig-share-btn" style="width:100%;margin-top:12px" data-done-tags>Done</button>
      </div>`);
      const q = sh.el.querySelector('input'), listEl = sh.el.querySelector('.ig-tag-list');
      sh.el.querySelector('[data-done-tags]').addEventListener('click', () => sh.close());
      let friends = null;
      const drawList = () => {
        if (!friends) return;
        if (!friends.length) { listEl.innerHTML = '<p class="nst-none">No friends yet. Follow each other to tag friends in posts.</p>'; return; }
        const term = q.value.trim().replace(/^@/, '').toLowerCase();
        const shown = term ? friends.filter(p => (p.username || '').toLowerCase().includes(term) || (p.display_name || '').toLowerCase().includes(term)) : friends;
        if (!shown.length) { listEl.innerHTML = '<p class="nst-none">No matching friends.</p>'; return; }
        listEl.innerHTML = shown.map(p => {
          const on = taggedPeople.has(String(p.id));
          return `<button type="button" class="ig-friend-row" data-fid="${esc(p.id)}" aria-pressed="${on ? 'true' : 'false'}"><span><b>${esc(p.display_name || p.username)}</b><small>@${esc(p.username)}</small></span><span class="ig-friend-chk">${on ? '✓' : ''}</span></button>`;
        }).join('');
      };
      const load = async () => { friends = await loadFriends(); if (friends) drawList(); else S().notLoaded(listEl, load); };
      load();
      q.addEventListener('input', drawList);
      listEl.addEventListener('click', e => {
        const row = e.target.closest('[data-fid]'); if (!row) return;
        const fid = row.dataset.fid;
        const friend = friends.find(p => String(p.id) === fid);
        if (!friend) return;
        if (taggedPeople.has(fid)) taggedPeople.delete(fid);
        else taggedPeople.set(fid, friend);
        drawList();
        syncTaggedUI();
      });
      setTimeout(() => q.focus(), 50);
    };
    ['1', '2'].forEach(n => {
      const btn = $q(`[data-tag-friends${n}]`);
      if (btn) btn.addEventListener('click', pickFriends);
    });
    syncTaggedUI();
    if (window.NAVI_PEOPLE && NAVI_PEOPLE.attachMentions) {
      const addMention = p => { if (p && p.id) { taggedPeople.set(String(p.id), p); syncTaggedUI(); } };
      NAVI_PEOPLE.attachMentions(cap, { onPick: addMention });
      if (capInline) NAVI_PEOPLE.attachMentions(capInline, { onPick: addMention });
    }
    const ctl = new AbortController(); let gone = false;
    const cleanup = () => {
      gone = true; ctl.abort(); // closing while it uploads stops the upload
      if (vid) { try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (e) {} }
      if (previewBlobUrl && previewBlobUrl !== previewUrl) try { URL.revokeObjectURL(previewBlobUrl); } catch (e) {}
      if (previewUrl) try { URL.revokeObjectURL(previewUrl); } catch (e) {}
      comp.remove();
    };
    const setFile = async raw => {
      if (!raw) return;
      note1.hidden = true;
      if (orbit && !isVideoFile(raw)) { note1.textContent = 'An Orbit is a video. To share a photo, make a post.'; note1.hidden = false; return; }
      if (isVideoFile(raw)) {
        const maxSec = story ? 30 : 60;
        if (raw.size > MAX_VIDEO_BYTES) {
          note1.textContent = 'Videos must be 50 MB or smaller.'; note1.hidden = false; return;
        }
        setBusy(true, 'Loading video…');
        const probeUrl = URL.createObjectURL(raw);
        const meta = await new Promise(res => {
          const v = document.createElement('video');
          v.preload = 'metadata'; v.muted = true; v.playsInline = true;
          v.onloadedmetadata = () => res({ ok: true, dur: v.duration || 0, w: v.videoWidth || 0, h: v.videoHeight || 0 });
          v.onerror = () => res({ ok: false, dur: 0, w: 0, h: 0 });
          v.src = probeUrl;
        });
        setBusy(false);
        if (!meta.ok) {
          URL.revokeObjectURL(probeUrl);
          note1.textContent = 'Could not read that video. Try an MP4, MOV, or WebM clip.'; note1.hidden = false; return;
        }
        if (meta.dur > maxSec + 0.5) {
          URL.revokeObjectURL(probeUrl);
          note1.textContent = story ? 'Story videos can be up to 30 seconds.' : 'Orbits can be up to 60 seconds.'; note1.hidden = false; return;
        }
        isVid = true; file = raw;
        setShape(meta.w && meta.h ? Math.max(9 / 16, Math.min(16 / 9, meta.w / meta.h)) : 9 / 16); titleEl.textContent = heading();
        if (previewUrl) try { URL.revokeObjectURL(previewUrl); } catch (e) {}
        previewUrl = probeUrl;
        resetCrop();
        img.hidden = true; img.removeAttribute('src');
        vid.src = previewUrl; vid.muted = true; vid.hidden = false;
        vid.play().catch(() => {});
        if (vidDur) { vidDur.textContent = fmtDur(meta.dur); vidDur.hidden = false; }
        if (vidMute) { vidMute.innerHTML = MUTE_SVG; vidMute.setAttribute('aria-label', 'Unmute video'); vidMute.hidden = false; }
        empty.hidden = true; fitBtn.hidden = false; if (cropBar) cropBar.hidden = true;
        // Capture poster frame for Step 2 thumbnail
        try {
          const pv = document.createElement('video');
          pv.muted = true; pv.playsInline = true; pv.src = previewUrl;
          pv.onloadeddata = () => { pv.currentTime = Math.min(0.5, (meta.dur || 1) / 2); }; // the very first frame is often black
          pv.onseeked = () => {
            try {
              const c = document.createElement('canvas'); c.width = 160; c.height = 160;
              const cx = c.getContext('2d');
              const vw = pv.videoWidth || 160, vh = pv.videoHeight || 160;
              const sc = Math.max(160 / vw, 160 / vh);
              cx.drawImage(pv, (160 - vw * sc) / 2, (160 - vh * sc) / 2, vw * sc, vh * sc);
              thumb.src = c.toDataURL('image/jpeg', 0.75);
            } catch (e) {}
          };
        } catch (e) {}
        nextBtn.disabled = false;
        if (saveDraft1Btn) saveDraft1Btn.disabled = true;
        if (post1Btn) post1Btn.disabled = false;
        return;
      }
      isVid = false; setShape(0); titleEl.textContent = heading();
      if (vid) { try { vid.pause(); } catch (e) {} vid.hidden = true; vid.removeAttribute('src'); }
      if (vidDur) vidDur.hidden = true;
      if (vidMute) vidMute.hidden = true;
      setBusy(true, 'Preparing photo…');
      file = S().shrink ? await S().shrink(raw) : raw;
      if (previewUrl) try { URL.revokeObjectURL(previewUrl); } catch (e) {}
      previewUrl = URL.createObjectURL(file);
      resetCrop();
      img.onload = () => { setBusy(false); };
      img.onerror = () => {
        setBusy(false);
        img.hidden = true;
        empty.innerHTML = `${CAM}<span>Photo selected (${esc(raw.name || 'image')})<br><small style="font-weight:500;opacity:.75">Preview unavailable — tap ${story ? 'Share' : 'Next'} to upload</small></span>`;
        empty.hidden = false;
      };
      img.src = previewUrl; img.hidden = false; empty.hidden = true; fitBtn.hidden = false; if (cropBar) cropBar.hidden = false;
      if (img.complete && img.naturalWidth > 0) setBusy(false);
      thumb.src = previewUrl; nextBtn.disabled = false;
      if (saveDraft1Btn) saveDraft1Btn.disabled = false;
      if (post1Btn) post1Btn.disabled = false;
    };
    input.addEventListener('change', () => {
      const picked = input.files && input.files[0];
      input.value = '';
      setFile(picked);
    });
    const draftsBarBtn = $q('[data-open-drafts]');
    if (draftsBarBtn) draftsBarBtn.addEventListener('click', () => { cleanup(); openDraftsSheet(); });
    if (initialFile) setFile(initialFile);
    const showChosen = () => {
      chosen.hidden = !place; tagBtn.hidden = !!place;
      if (place) {
        chosen.innerHTML = `<span><b>${esc(place.name)}</b><small>${placeLine(place)}</small></span><button type="button" aria-label="Remove the place">${X}</button>`;
        chosen.querySelector('button').onclick = () => { place = null; showChosen(); };
      }
    };
    if (place) showChosen();
    tagBtn.addEventListener('click', () => pickPlace(p => { place = p; showChosen(); }));
    const saveDraft = async () => {
      if (!file) return;
      if (isVid) { said('Drafts are for photos only — post your video directly.'); return; }
      saveDraftBtn.disabled = true;
      const cropped = await exportCropped();
      const dataUrl = await blobToDraftDataUrl(cropped || file);
      saveDraftBtn.disabled = false;
      if (gone) return; // posted or discarded meanwhile
      if (!dataUrl) { said('Could not save draft.'); return; }
      const entry = {
        id: draftId || ('dr_' + Date.now()),
        kind: story ? 'story' : 'experience',
        dataUrl,
        caption: cap.value.trim(),
        place: place ? { ...place } : null,
        ratio: '3/4',
        tagged: Array.from(taggedPeople.values()).map(p => ({ id: p.id, username: p.username, display_name: p.display_name })),
        visibility,
        fit: stage.classList.contains('fit'),
        updatedAt: new Date().toISOString(),
      };
      const list = readDrafts().filter(d => d.id !== entry.id);
      list.unshift(entry);
      if (!writeDrafts(list)) { try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (e) {} said('Storage full — delete an old draft first.'); return; }
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (e) {}
      draftId = entry.id;
      cleanup();
      said('Draft saved.');
    };
    saveDraftBtn.addEventListener('click', saveDraft);
    if (saveDraft1Btn) saveDraft1Btn.addEventListener('click', saveDraft);
    const submit = async () => {
      if (!file) return;
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('medium'); } catch (e) {}
      nextBtn.disabled = true; shareBtn.disabled = true; saveDraftBtn.disabled = true;
      if (post1Btn) post1Btn.disabled = true;
      if (saveDraft1Btn) saveDraft1Btn.disabled = true;
      const prevShare = shareBtn.textContent;
      if (story) nextBtn.textContent = 'Sharing…';
      else { shareBtn.textContent = 'Sharing…'; if (post1Btn) post1Btn.textContent = 'Posting…'; }
      setBusy(true, story ? 'Sharing story…' : 'Posting…');
      note1.hidden = true; note2.hidden = true;
      const uploadFile = isVid ? file : await exportCropped();
      const fd = new FormData();
      const uploadName = isVid ? (file.name || (story ? 'story.mp4' : 'moment.mp4')) : (story ? 'story.jpg' : 'moment.jpg');
      fd.append('photo', uploadFile, uploadName);
      if (place && place.id) fd.append('place_id', place.id);
      else if (place && place.customText) fd.append('location_text', place.customText.slice(0, 80));
      if (!story) {
        const capText = cap.value.trim();
        const mentionMatches = capText.match(/@([a-zA-Z0-9._]{2,30})/g);
        if (mentionMatches && mentionMatches.length) {
          const friends = await loadFriends() || [];
          mentionMatches.forEach(tok => {
            const uname = tok.slice(1).toLowerCase();
            const match = friends.find(f => String(f.username || '').toLowerCase() === uname);
            if (match && match.id) taggedPeople.set(String(match.id), match);
          });
        }
        fd.append('caption', capText);
        fd.append('visibility', visibility);
        fd.append('experience', (visibility === 'public' && place && place.id) ? 'true' : 'false');
        fd.append('on_profile', 'true');
        if (taggedPeople.size) fd.append('tagged', Array.from(taggedPeople.keys()).join(','));
      }
      if (gone) return;
      const r = await req(story ? '/api/stories' : '/api/moments', { method: 'POST', body: fd, signal: ctl.signal });
      if (gone && r.status !== 201) return;
      setBusy(false);
      if (r.status === 201) {
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (e) {}
        if (draftId) deleteDraft(draftId);
        if (story && r.j) mergeStory(r.j);
        cleanup(); said(story ? 'Your story is up for 24 hours.' : isVid ? (place ? `Your Orbit at ${place.name} is up.` : 'Your Orbit is up.') : place ? `Your post at ${place.name} is up.` : 'Your post is up.');
        if (story) load();
        try { window.NAVI_PROFILE && NAVI_PROFILE.reload && NAVI_PROFILE.reload(); } catch (e) {}
        try { const t = document.querySelector('#pgCommunity:not([hidden]) .cmtabs [aria-selected="true"]'); if (t && !story) t.click(); } catch (e) {}
        return;
      }
      if (r.status === 409) {
        if (!isVid) await saveDraft();
        if (isVid || !comp.isConnected) { cleanup(); said(isVid ? 'Choose a username first.' : 'Choose a username first. Your photo is saved in Drafts.'); window.NAVI_SETTINGS && NAVI_SETTINGS.username(); return; }
      }
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (e) {}
      nextBtn.disabled = false; shareBtn.disabled = false; saveDraftBtn.disabled = false;
      if (post1Btn) { post1Btn.disabled = false; post1Btn.textContent = 'Post'; }
      if (saveDraft1Btn) saveDraft1Btn.disabled = isVid;
      if (story) nextBtn.textContent = 'Share'; else shareBtn.textContent = prevShare;
      const errMsg = r.status === 413 ? (isVid ? 'That video is too big (50 MB max).' : 'That photo is too big.')
        : r.status === 415 ? (isVid ? 'Choose an MP4, MOV, or WebM video.' : 'Choose a JPEG, PNG, WebP or HEIC photo.')
        : r.status === 409 ? 'Choose a username first. This did not save to Drafts, so it is still here.'
        : r.status === 429 ? 'You have shared a lot today. Try again later.'
        : r.status === 422 ? errDetail(r.j, isVid ? 'Video is too long or could not be processed.' : 'That place is not on LETSNAVI.')
        : r.status === 503 ? errDetail(r.j, 'Upload service is temporarily unavailable. Try again.')
        : r.status === 403 ? 'Sharing posts is for accounts 18 and over.' : r.status === 401 ? 'Sign in to share.' : 'It did not go up. Try again.';
      const targetNote = (story || step === 1) ? note1 : (step === 3 ? note3 : note2);
      targetNote.textContent = errMsg; targetNote.hidden = false;
      said(errMsg);
    };
    if (post1Btn) post1Btn.addEventListener('click', submit);
    const openPreview = async () => {
      if (!file) return;
      const cropped = isVid ? file : await exportCropped();
      if (previewBlobUrl && previewBlobUrl !== previewUrl) try { URL.revokeObjectURL(previewBlobUrl); } catch (e) {}
      previewBlobUrl = (!isVid && cropped && cropped !== file) ? URL.createObjectURL(cropped) : previewUrl;
      const author = me || { username: 'you' };
      const captionText = cap.value.trim();
      const locHtml = place ? `<small>${esc(place.name)}</small>` : '';
      previewCard.innerHTML = `
        <div class="ig-preview-hd">
          <span class="nst-av">${face(author)}</span>
          <div><span>${esc(author.username || author.display_name || 'You')}</span>${locHtml}</div>
        </div>
        <div class="ig-preview-media" style="aspect-ratio:${isVid && vidRatio ? vidRatio.toFixed(4) : '3/4'}">
          ${isVid
            ? `<video src="${esc(previewBlobUrl)}" playsinline webkit-playsinline muted loop autoplay controls></video>`
            : `<img src="${esc(previewBlobUrl)}" alt="Post preview">`}
        </div>
        <div class="ig-preview-cap">
          ${captionText ? `<b>${esc(author.username || 'you')}</b><span>${esc(captionText)}</span>` : '<span class="muted">No caption added</span>'}
          ${taggedPeople.size ? `<div style="margin-top:6px;font-size:13px;color:var(--muted,#9b9ba1)">With ${Array.from(taggedPeople.values()).map(p => '@' + esc(p.username || p.display_name || 'friend')).join(', ')}</div>` : ''}
        </div>`;
      step = 3;
      pane2.hidden = true; pane3.hidden = false; previewBtn.hidden = true;
      titleEl.textContent = 'Preview';
    };
    closeBtn.addEventListener('click', () => {
      if (step === 3) {
        step = 2; pane3.hidden = true; pane2.hidden = false; previewBtn.hidden = false;
        titleEl.textContent = heading(); note3.hidden = true;
      } else if (step === 2) {
        step = 1; pane1.hidden = false; pane2.hidden = true; foot.hidden = true;
        closeBtn.innerHTML = X; nextBtn.hidden = false;
      } else if (file) {
        S().menu(isVid ? 'Discard this Orbit?' : 'Save draft?', isVid
          ? [{ label: 'Discard', danger: true, run: cleanup }]
          : [{ label: 'Save draft', run: saveDraft }, { label: 'Discard', danger: true, run: cleanup }]);
      } else cleanup();
    });
    nextBtn.addEventListener('click', () => {
      if (story) { submit(); return; }
      if (stage.clientWidth) cachedStageW = stage.clientWidth;
      if (stage.clientHeight) cachedStageH = stage.clientHeight;
      step = 2; pane1.hidden = true; pane2.hidden = false; pane3.hidden = true; foot.hidden = false; previewBtn.hidden = false;
      if (saveDraftBtn) saveDraftBtn.hidden = isVid;
      titleEl.textContent = heading();
      closeBtn.innerHTML = IG_BACK; nextBtn.hidden = true;
      setTimeout(() => cap.focus(), 50);
    });
    previewBtn.addEventListener('click', openPreview);
    shareBtn.addEventListener('click', submit);
  }
  /* A post's location (place or custom text) or caption, edited after posting. */
  function editPlace(m, onDone) {
    const hasLoc = !!(m.place || (m.location && (m.location.name || m.location.text)));
    pickPlace(async p => {
      const body = !p ? { place_id: null, location_text: null }
        : p.id ? { place_id: p.id, location_text: null }
        : { place_id: null, location_text: (p.customText || p.name || '').slice(0, 80) };
      const r = await req(`/api/moments/${encodeURIComponent(m.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 200) {
        said(!p ? 'Location removed.' : `Tagged at ${p.name}.`);
        if (onDone) onDone(r.j || { ...m, place: p && p.id ? { id: p.id, name: p.name } : null, location: p && !p.id ? { name: p.customText || p.name, text: p.customText || p.name } : null });
      } else said(r.status === 422 ? errDetail(r.j, 'That location could not be saved.') : r.status === 404 ? 'You can only change your own posts.' : 'The location was not saved. Try again.');
    }, { allowRemove: hasLoc });
  }
  function editCaption(m, onDone) {
    const sh = S().sheet('Edit caption');
    sh.el.insertAdjacentHTML('beforeend', `<form class="stf" style="padding:16px">
      <textarea maxlength="280" rows="4" placeholder="Write a caption…" aria-label="Caption">${esc(m.caption || '')}</textarea>
      <div class="err" role="alert"></div>
      <button type="submit" class="ig-share-btn">Save caption</button></form>`);
    const form = sh.el.querySelector('form'), ta = form.querySelector('textarea'), err = form.querySelector('.err'), btn = form.querySelector('button');
    if (window.NAVI_PEOPLE && NAVI_PEOPLE.attachMentions) NAVI_PEOPLE.attachMentions(ta, { above: false });
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true; btn.textContent = 'Saving…';
      const caption = ta.value.trim();
      const r = await req(`/api/moments/${encodeURIComponent(m.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caption }) });
      if (r.status === 200) {
        sh.close(); said('Caption updated.');
        if (onDone) onDone(r.j || { ...m, caption });
      } else {
        btn.disabled = false; btn.textContent = 'Save caption';
        err.textContent = r.status === 404 ? 'You can only edit your own posts.' : errDetail(r.j, 'Could not save caption.');
      }
    });
    setTimeout(() => { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {} }, 50);
  }
  window.NAVI_SHARE = { menu: shareMenu, create, share, pickPlace, editPlace, editCaption };

  const ago = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 60000)); return m < 60 ? m + 'm' : Math.round(m / 60) + 'h'; };

  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.7-9.6-9.1C.8 8 2.6 4.5 6.3 4.5c2 0 3.7 1.1 5.7 3.2 2-2.1 3.7-3.2 5.7-3.2 3.7 0 5.5 3.5 3.9 6.9-2.1 4.4-9.6 9.1-9.6 9.1z"/></svg>';
  const COMMENT_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8c-1.5 0-2.9-.4-4.1-1.1L3.5 20.5l1.6-4.7A8 8 0 1 1 21 12z"/></svg>';
  const SEND_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>';
  const LIKE_STORE = 'atlas.storyLikes.v1';
  const readLikes = () => { try { return JSON.parse(localStorage.getItem(LIKE_STORE) || '{}') || {}; } catch (e) { return {}; } };
  const saveLike = (id, on) => { try { const m = readLikes(); if (on) m[id] = 1; else delete m[id]; localStorage.setItem(LIKE_STORE, JSON.stringify(m)); } catch (e) {} };
  window.addEventListener('navi:auth', () => { load(); });

  /* ---- The viewer: Instagram-exact bar (Send message..., Heart, Comment, Share, + Highlight on mine),
     completion timer (5s each), hold to pause, tap right/left. Swipe down closes it, sideways goes to the next or last person, up
     starts a reply (Ammar, 24 Dec 2026). A tap moves on at once: it used to wait for a second tap, and two quick taps liked the story. */
  function view(groups, gi, mine, si) {
    if (!groups || !groups[gi] || !groups[gi].stories || !groups[gi].stories.length) return;
    const v = document.createElement('div'); v.className = 'nst-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Story');
    document.body.appendChild(v);
    const firstNew = grp => Math.max(0, grp.stories.findIndex(x => !x.seen_by_me)); // where you left off, or the start
    let g = gi, s = Math.max(0, Math.min(si == null ? firstNew(groups[gi]) : si, groups[gi].stories.length - 1)), timer = 0, raf = 0, paused = false, elapsed = 0, startedAt = 0, downAt = 0, drag = null, barNow = null, suppressTap = false, activeVid = null, showSeq = 0, ready = false;
    const DUR = 5000;
    const MUTE_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>';
    const SOUND_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>';
    const stopClock = () => { clearTimeout(timer); timer = 0; cancelAnimationFrame(raf); raf = 0; };
    const close = () => {
      showSeq++; stopClock();
      if (activeVid) { try { activeVid.pause(); activeVid.removeAttribute('src'); } catch (e) {} activeVid = null; }
      v.remove(); document.removeEventListener('keydown', key); draw();
    };
    const key = e => { if (document.activeElement && document.activeElement.tagName === 'INPUT') { if (e.key === 'Escape') document.activeElement.blur(); return; } if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); };
    document.addEventListener('keydown', key);
    function next() { const st = groups[g].stories; if (s < st.length - 1) { s++; show(); } else if (g < groups.length - 1 && !mine) { g++; s = firstNew(groups[g]); show(); } else close(); }
    function prev() { if (s > 0) { s--; show(); } else if (g > 0 && !mine) { g--; s = groups[g].stories.length - 1; show(); } else show(); }
    function runClock(bar) {
      if (!v.isConnected) return;
      stopClock();
      if (activeVid) {
        activeVid.play().catch(() => {});
        const tickV = () => {
          if (paused || !activeVid) return;
          const d = activeVid.duration;
          if (d && isFinite(d) && d > 0) {
            const pct = Math.min(100, (activeVid.currentTime / d) * 100);
            if (bar) bar.style.width = pct + '%';
          }
          raf = requestAnimationFrame(tickV);
        };
        raf = requestAnimationFrame(tickV);
        return;
      }
      const rem = Math.max(0, DUR - elapsed);
      startedAt = Date.now();
      const tick = () => {
        if (paused) return;
        const pct = Math.min(100, ((elapsed + (Date.now() - startedAt)) / DUR) * 100);
        if (bar) bar.style.width = pct + '%';
        if (pct < 100) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      timer = setTimeout(() => { if (!paused) next(); }, rem);
    }
    function pause(bar) {
      if (paused) return;
      paused = true;
      if (activeVid) { try { activeVid.pause(); } catch (e) {} }
      else { elapsed = Math.min(DUR, elapsed + (startedAt ? Date.now() - startedAt : 0)); }
      stopClock();
      if (!activeVid && bar) bar.style.width = Math.min(100, (elapsed / DUR) * 100) + '%';
    }
    function resume(bar) {
      if (!paused) return;
      paused = false;
      if (ready) runClock(bar); else if (activeVid) activeVid.play().catch(() => {});
    }
    /* Swipes. The way the finger first moves decides: down pulls the whole story with it, sideways its picture, up opens the reply box. */
    const calm = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
    const glide = (el, to) => {
      el.style.transition = calm ? 'none' : 'transform .2s ease-out,border-radius .2s ease-out';
      el.style.transform = to; if (!to) el.style.borderRadius = '';
    };
    v.addEventListener('pointerdown', e => {
      if (drag || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('input,[data-x],[data-more],[data-st-mute],.nst-foot button')) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: Date.now(), axis: '', dx: 0, dy: 0, typing: document.activeElement && document.activeElement === v.querySelector('[data-msg]') };
    });
    v.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = drag.dx = e.clientX - drag.x, dy = drag.dy = e.clientY - drag.y;
      if (!drag.axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : dy > 0 ? 'down' : 'up';
        pause(barNow);
        try { v.setPointerCapture(e.pointerId); } catch (x) {}
      }
      const ph = v.querySelector('.nst-ph');
      if (drag.axis === 'down' && !drag.typing) {
        const d = Math.max(0, dy);
        v.style.transition = 'none'; v.style.borderRadius = '22px'; v.style.transform = `translateY(${d}px) scale(${Math.max(.86, 1 - d / 2600)})`;
      } else if (drag.axis === 'x' && ph && !mine && groups.length > 1) { ph.style.transition = 'none'; ph.style.transform = `translateX(${dx}px)`; }
    });
    const letGo = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag, off = e.type === 'pointercancel'; drag = null;
      if (!d.axis) return;
      suppressTap = true; setTimeout(() => { suppressTap = false; }, 350); downAt = 0;
      const far = (n, px) => !off && (n > px || (n > 30 && n / Math.max(1, Date.now() - d.at) > .5)); // a long pull, or a short quick flick
      const box = v.querySelector('[data-msg]'), ph = v.querySelector('.nst-ph');
      if (d.axis === 'down' && far(d.dy, 110)) {
        if (d.typing) { box.blur(); return; } // the first swipe puts the keyboard away and keeps the words
        try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (x) {}
        v.style.pointerEvents = 'none'; glide(v, 'translateY(100%) scale(.86)'); setTimeout(close, calm ? 0 : 190); return;
      }
      if (d.axis === 'up' && box && far(-d.dy, 60)) { box.focus({ preventScroll: true }); return; }
      if (d.axis === 'x' && !mine && groups.length > 1) {
        if (far(-d.dx, 70)) { if (g < groups.length - 1) { g++; s = firstNew(groups[g]); show(); } else close(); return; }
        if (far(d.dx, 70) && g > 0) { g--; s = firstNew(groups[g]); show(); return; }
        if (ph) glide(ph, '');
      }
      if (d.axis === 'down') glide(v, '');
      if (!d.typing) resume(barNow);
    };
    v.addEventListener('pointerup', letGo); v.addEventListener('pointercancel', letGo);
    function toggleLike(st, btn, burst, forceOn) {
      try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact(forceOn ? 'medium' : 'light'); } catch (e) {}
      const likes = readLikes();
      const cur = !!(st.liked_by_me || likes[st.id]);
      const nxt = forceOn ? true : !cur;
      st.liked_by_me = nxt;
      saveLike(st.id, nxt);
      if (btn) { btn.setAttribute('aria-pressed', nxt ? 'true' : 'false'); btn.setAttribute('aria-label', nxt ? 'Unlike story' : 'Like story'); }
      if (nxt && burst) { burst.classList.add('on'); setTimeout(() => burst.classList.remove('on'), 520); }
      try { req(`/api/stories/${encodeURIComponent(st.id)}/like`, { method: nxt ? 'PUT' : 'DELETE' }); } catch (e) {}
    }
    function shareStory(st, a, bar) {
      const url = `${location.origin}/?story=${encodeURIComponent(st.id)}`;
      const title = `@${a.username || 'letsnavi'}'s story on LETSNAVI`;
      if (navigator.share) { navigator.share({ title, url }).catch(() => {}).finally(() => resume(bar)); }
      else if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(() => said('Story link copied.')).catch(() => said('Could not copy link.')).finally(() => resume(bar)); }
      else { said('Share link ready: ' + url); resume(bar); }
    }
    function show() {
      const seq = ++showSeq; // what an earlier story left loading must not touch this one
      stopClock(); paused = false; elapsed = 0; startedAt = 0; ready = false; activeVid = null;
      const grp = groups[g], st = grp.stories[s], a = grp.author;
      const liked = !!(st.liked_by_me || readLikes()[st.id]);
      const stVid = isVideoUrl(st.photo_url);
      v.innerHTML = `<div class="nst-bars" aria-label="Story progress">${grp.stories.map((_, i) => `<i><b style="width:${i < s ? 100 : 0}%"></b></i>`).join('')}</div>
        <div class="nst-hd"><span class="nst-av">${face(a)}</span><div>${esc(a.username || a.display_name || '')}<small>${ago(st.created_at)}${st.place && st.place.name ? ' · ' + esc(st.place.name) : ''}</small></div>
        <button type="button" data-more aria-label="More options for this story">${DOTS}</button><button type="button" data-x aria-label="Close">${X}</button></div>
        <div class="nst-ph"><span class="nst-spin" data-st-spin></span>${stVid
          ? `<video src="${esc(st.photo_url)}" playsinline webkit-playsinline autoplay muted preload="auto"></video><button type="button" class="nst-vid-mute" data-st-mute aria-label="Unmute story video">${MUTE_IC}</button>`
          : `<img src="${esc(st.photo_url)}" alt="">`}<div class="nst-burst" aria-hidden="true">${HEART}</div><button type="button" class="l" aria-label="Previous"></button><button type="button" class="r" aria-label="Next"></button></div>
        <div class="nst-foot">
          ${mine ? '<span style="flex:1"></span>' : '<input type="text" class="nst-msg" data-msg placeholder="Send message…" maxlength="280" aria-label="Send message">'}
          <button type="button" class="nst-like" data-like aria-pressed="${liked ? 'true' : 'false'}" aria-label="${liked ? 'Unlike story' : 'Like story'}">${HEART}</button>
          ${mine ? '' : `<button type="button" class="nst-act" data-comment aria-label="Comment on story">${COMMENT_IC}</button>`}
          <button type="button" class="nst-act" data-share-story aria-label="Share story">${SEND_IC}</button>
        </div>`;
      const bar = barNow = v.querySelectorAll('.nst-bars b')[s];
      const msgIn = v.querySelector('[data-msg]');
      const likeBtn = v.querySelector('[data-like]');
      const burst = v.querySelector('.nst-burst');
      activeVid = v.querySelector('.nst-ph video');
      if (activeVid) {
        activeVid.addEventListener('ended', () => { if (!paused) next(); }, { once: true });
        const muteBtn = v.querySelector('[data-st-mute]');
        if (muteBtn) {
          muteBtn.addEventListener('pointerdown', e => e.stopPropagation());
          muteBtn.addEventListener('click', e => {
            e.stopPropagation();
            activeVid.muted = !activeVid.muted;
            muteBtn.innerHTML = activeVid.muted ? MUTE_IC : SOUND_IC;
            muteBtn.setAttribute('aria-label', activeVid.muted ? 'Unmute story video' : 'Mute story video');
          });
        }
      }
      v.querySelector('[data-x]').onclick = close;
      v.querySelector('.l').onclick = () => { if (suppressTap) { suppressTap = false; return; } prev(); };
      v.querySelector('.r').onclick = () => {
        if (suppressTap) { suppressTap = false; return; }
        next();
      };
      if (likeBtn) likeBtn.onclick = e => { e.stopPropagation(); toggleLike(st, likeBtn, burst, false); };
      const cmtBtn = v.querySelector('[data-comment]');
      if (cmtBtn && msgIn) cmtBtn.onclick = e => { e.stopPropagation(); pause(bar); msgIn.focus({ preventScroll: true }); };
      const shrBtn = v.querySelector('[data-share-story]');
      if (shrBtn) shrBtn.onclick = e => { e.stopPropagation(); pause(bar); shareStory(st, a, bar); };
      if (msgIn) {
        msgIn.addEventListener('focus', () => pause(bar));
        msgIn.addEventListener('blur', () => resume(bar));
        msgIn.addEventListener('keydown', async e => {
          if (e.key !== 'Enter') return;
          const text = msgIn.value.trim(); if (!text) return;
          try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.impact('light'); } catch (err) {}
          if (msgIn.readOnly) return; msgIn.readOnly = true; // the text stays until it is sent
          try {
            const r = await req(`/api/stories/${encodeURIComponent(st.id)}/reply`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text })
            });
            msgIn.readOnly = false;
            if (r.status === 200 || r.status === 201) {
              try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('success'); } catch (err) {}
              msgIn.value = ''; msgIn.blur();
              said('Message sent.');
            } else {
              try { window.NAVI_HAPTIC && window.NAVI_HAPTIC.notify('error'); } catch (err) {}
              said(errDetail(r.j, 'Could not send message.'));
            }
          } catch (err) {
            msgIn.readOnly = false;
            said('Could not send message.');
          }
        });
      }
      const ph = v.querySelector('.nst-ph');
      if (ph) {
        ph.addEventListener('pointerdown', e => {
          if (e.target.closest('[data-st-mute]')) return;
          downAt = Date.now(); suppressTap = false; pause(bar);
        });
        const release = () => {
          if (drag && drag.axis) return; // a swipe: letGo decides
          if (downAt && Date.now() - downAt > 220) suppressTap = true;
          downAt = 0; resume(bar);
        };
        ph.addEventListener('pointerup', release);
        ph.addEventListener('pointercancel', release);
        ph.addEventListener('pointerleave', release);
      }
      const more = v.querySelector('[data-more]');
      if (more) more.onclick = () => {
        pause(bar);
        if (mine) {
          S().menu('Your story', [
            { label: 'Delete story', danger: true, run: async () => {
              const r = await req(`/api/stories/${encodeURIComponent(st.id)}`, { method: 'DELETE' });
              if (r.status === 204 || r.status === 200) {
                grp.stories.splice(s, 1);
                said('Story deleted.');
                if (!grp.stories.length) { close(); load(); }
                else { if (s >= grp.stories.length) s = grp.stories.length - 1; show(); }
              } else { said('Could not delete story.'); resume(bar); }
            } }
          ], { onClose: () => resume(bar) });
          return;
        }
        S().menu('Story', [
          { label: 'Report this story', danger: true, run: () => S().report(`/api/stories/${encodeURIComponent(st.id)}/reports`, 'this story', () => resume(bar)) },
          { label: `Block @${a.username || ''}`, danger: true, run: () => S().block(a, () => { close(); load(); }, () => resume(bar)) }
        ], { onClose: () => resume(bar) });
      };
      if (!st.seen_by_me) { st.seen_by_me = true; req(`/api/stories/${encodeURIComponent(st.id)}/seen`, { method: 'PUT' }); }
      const spin = v.querySelector('[data-st-spin]');
      const phImg = v.querySelector('.nst-ph img');
      let mediaDone = false;
      const startMedia = () => { if (seq !== showSeq) { clearTimeout(loadGuard); return; } if (mediaDone) return; mediaDone = true; ready = true; clearTimeout(loadGuard); if (spin) spin.remove(); if (!paused) runClock(bar); };
      const showLoadErr = () => {
        if (seq !== showSeq) { clearTimeout(loadGuard); return; }
        if (mediaDone) return; mediaDone = true; ready = true; clearTimeout(loadGuard);
        if (spin) spin.remove();
        if (phImg) phImg.style.display = 'none';
        if (activeVid) activeVid.style.display = 'none';
        if (ph && !ph.querySelector('.nst-err')) ph.insertAdjacentHTML('beforeend', '<div class="nst-err">Could not load this story. Tap to continue.</div>');
        if (!paused) runClock(bar);
      };
      const loadGuard = setTimeout(showLoadErr, 8000);
      if (activeVid) {
        if (activeVid.readyState >= 2) startMedia();
        else {
          activeVid.addEventListener('canplay', startMedia, { once: true });
          activeVid.addEventListener('error', showLoadErr, { once: true });
        }
      } else if (phImg) {
        if (phImg.complete && phImg.naturalWidth > 0) startMedia();
        else {
          phImg.addEventListener('load', startMedia, { once: true });
          phImg.addEventListener('error', showLoadErr, { once: true });
        }
      } else {
        startMedia();
      }
    }
    show();
  }

  const pg = document.getElementById('pgCommunity');
  if (pg) {
    draw();
    pg.addEventListener('membershipchange', load);
    new MutationObserver(() => { if (!pg.hidden) load(); }).observe(pg, { attributes: true, attributeFilter: ['hidden'] });
    if (!pg.hidden) load();
  }
  const storiesFor = async userId => {
    if (!userId || !signedIn()) return null;
    const uid = String(userId);
    let grp = people.find(g => g && g.author && String(g.author.id) === uid && g.stories && g.stories.length);
    if (!grp) {
      const f = await req('/api/stories/feed');
      if (f.status === 200 && f.j && Array.isArray(f.j.people)) {
        people = f.j.people.filter(g => g && g.author && Array.isArray(g.stories) && g.stories.length);
        draw();
        grp = people.find(g => String(g.author.id) === uid);
      }
    }
    return grp || null;
  };
  window.NAVI_STORIES = {
    load,
    editPhoto: () => { const av = document.getElementById('pfsAv'); if (av) editProfilePhotoMenu(!!av.dataset.has || !!av.querySelector('img')); },
    openById: openStoryById,
    forUserSync: userId => {
      if (!userId) return null;
      const grp = people.find(g => g && g.author && String(g.author.id) === String(userId) && g.stories && g.stories.length);
      if (!grp) return null;
      return { has: true, unseen: grp.stories.some(s => !s.seen_by_me), group: grp };
    },
    forUser: async userId => {
      const grp = await storiesFor(userId);
      if (!grp) return { has: false, unseen: false, group: null };
      return { has: true, unseen: grp.stories.some(s => !s.seen_by_me), group: grp };
    },
    openForUser: async userId => {
      const grp = await storiesFor(userId);
      if (!grp) return false;
      const isMine = !!(me && String(grp.author.id) === String(me.id));
      view([grp], 0, isMine);
      return true;
    },
  };


  /* ---- Profile photo: tap the photo on your profile */
  function setFace(av, url, name) {
    const cam = `<span class="pfscam">${PLUS}</span>`;
    av.innerHTML = (url ? `<img src="${esc(url)}" alt="">` : esc((name || 'Y').charAt(0).toUpperCase())) + cam;
    av.dataset.has = url ? '1' : ''; paintMyPhoto();
  }
  function upload() {
    pick(async file => {
      const av = document.getElementById('pfsAv'); said('Saving your photo…');
      const fd = new FormData(); fd.append('photo', file, 'avatar.jpg');
      const r = await req('/api/people/me/avatar', { method: 'PUT', body: fd });
      if (r.status === 200 && r.j) { setFace(av, r.j.avatar_url, r.j.display_name || r.j.username); said('Your profile photo is saved.'); return; }
      said(r.status === 413 ? 'That photo is too big.' : r.status === 415 ? 'That file is not a photo LETSNAVI accepts.' : r.status === 429 ? 'Too many photo tries. Wait an hour and try again.' : r.status === 401 ? 'Sign in to add a photo.' : 'Your photo did not save. Try again.');
    });
  }
  async function removePhoto() {
    const av = document.getElementById('pfsAv');
    const r = await req('/api/people/me/avatar', { method: 'DELETE' });
    if (r.status === 200 && r.j) { setFace(av, null, r.j.display_name || r.j.username); said('Your profile photo is removed.'); } else said('Your photo was not removed. Try again.');
  }
  function editProfilePhotoMenu(hasPhoto) {
    if (!hasPhoto) { upload(); return; }
    S().menu('Edit profile photo', [
      { label: 'Choose new photo', run: upload },
      { label: 'Remove current photo', danger: true, run: removePhoto },
    ]);
  }
  let opening = false;
  async function avatarTap(e) {
    const av = e.target.closest('#pfsAv'); if (!av || !av.classList.contains('mine')) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (opening) return;
    const plus = e.type === 'click' && e.target.closest('.pfscam');
    if (signedIn() && !plus && !myGroup() && !loadedAt) { opening = true; try { await load(); } finally { opening = false; } } // not known yet: ask before offering a new one
    const mine = plus ? null : myGroup();
    if (mine) { view([mine], 0, true); return; }
    shareMenu([{ label: 'Edit profile photo', run: window.NAVI_STORIES.editPhoto }]);
  }
  document.addEventListener('click', avatarTap); document.addEventListener('keydown', avatarTap);
  /* The camera badge goes on whenever profile_social.js draws your photo. */
  const watchAv = () => { const av = document.getElementById('pfsAv'); if (!av) return false;
    const dress = () => {
      if (!av.classList.contains('mine')) return paintMyPhoto();
      if (!av.querySelector('.pfscam')) av.insertAdjacentHTML('beforeend', `<span class="pfscam">${PLUS}</span>`);
      paintMyPhoto();
      if (!loadedAt && !revision) load(); // so the ring is there without opening Community first
    };
    new MutationObserver(dress).observe(av, { childList: true, attributes: true, attributeFilter: ['class'] });
    dress(); // the photo may have been drawn before this was watching
    return true; };
  if (!watchAv()) { const t = setInterval(() => { if (watchAv()) clearInterval(t); }, 500); setTimeout(() => clearInterval(t), 20000); }
})();
