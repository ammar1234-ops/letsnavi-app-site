/* Navi Door: the host's ticket scanner (ticketing spec 4 Dec 2026, section 6). NAVI_DOOR.open({id, title, starts_at}) covers the
   screen with the back camera, reads ticket QR codes (BarcodeDetector where the browser has it, else jsQR from jsdelivr, pinned
   and checked with SRI), sends each one to POST /api/tickets/scans and shows the answer full screen for 2.5 s: green VALID,
   amber ALREADY USED, red INVALID. The server decides every admission; door_core.js holds the rules this page shows.
   The camera stops when the door closes or the page is hidden. Codes cannot be typed in: the code alone does not say which
   ticket it is. Needs door_core.js loaded first. */
(() => {
  'use strict';
  const C = () => window.NAVI_DOORCORE;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signedIn = () => { try { return localStorage.getItem('atlas.signedin') === '1'; } catch (e) { return false; } };
  const needSignIn = () => { try { const S = window.NAVI_SOCIAL || {}; S.needSignIn ? S.needSignIn() : (window.NAVI_API && NAVI_API.signin && NAVI_API.signin()); } catch (e) {} };
  const when = d => { const t = new Date(d); return !d || isNaN(t) ? '' : t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };

  /* jsQR 1.4.0, the file published to npm (same bytes as registry tarball jsqr-1.4.0.tgz), checked by the browser before it runs. */
  const JSQR_SRC = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
  const JSQR_SRI = 'sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
  const SHOW_MS = 2500;      // how long a result stays up
  const FRAME_MS = 120;      // about 8 frames a second is enough for a QR held up to the phone
  const MAX_SIDE = 720;      // frames are scaled down to this before decoding
  const TIMEOUT_MS = 10000;  // a scan request that takes longer is shown as not checked
  const VIBRATE = { valid: [70], used: [60, 90, 60], invalid: [220, 90, 220] };

  const css = document.createElement('style');
  css.textContent = `
  .ndoor{position:fixed;inset:0;z-index:96;background:#000;color:#fff;font-family:var(--mono,Inter,system-ui,sans-serif);overflow:hidden;
    touch-action:manipulation;user-select:none;-webkit-user-select:none}
  .ndoor video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
  .ndoor button{font:inherit;cursor:pointer}
  .ndoor-shade{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
  .ndoor-frame{position:relative;width:min(72vw,52vh,320px);aspect-ratio:1;border-radius:22px;box-shadow:0 0 0 100vmax rgba(5,5,6,.5)}
  .ndoor-frame i{position:absolute;width:34px;height:34px;border:4px solid #ff1238}
  .ndoor-frame i:nth-child(1){left:-2px;top:-2px;border-right:0;border-bottom:0;border-top-left-radius:20px}
  .ndoor-frame i:nth-child(2){right:-2px;top:-2px;border-left:0;border-bottom:0;border-top-right-radius:20px}
  .ndoor-frame i:nth-child(3){left:-2px;bottom:-2px;border-right:0;border-top:0;border-bottom-left-radius:20px}
  .ndoor-frame i:nth-child(4){right:-2px;bottom:-2px;border-left:0;border-top:0;border-bottom-right-radius:20px}
  .ndoor.busy .ndoor-frame i{border-color:#fff;animation:ndoor-pulse .7s ease-in-out infinite alternate}
  @keyframes ndoor-pulse{to{opacity:.35}}
  .ndoor-top{position:absolute;left:0;right:0;top:0;z-index:3;display:flex;align-items:flex-start;gap:12px;
    padding:calc(12px + var(--ln-top,env(safe-area-inset-top,0px))) 14px 18px;background:linear-gradient(180deg,rgba(5,5,6,.85),rgba(5,5,6,0))}
  .ndoor-ib{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:rgba(5,5,6,.6);color:#fff;display:grid;place-items:center}
  .ndoor-ib svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .ndoor-ib[aria-pressed=true]{background:#fff;color:#050506}
  .ndoor-ib:focus-visible,.ndoor-btn:focus-visible{outline:2px solid #ff1238;outline-offset:2px}
  .ndoor-ev{flex:1;min-width:0;padding-top:2px}
  .ndoor-k{display:block;font-family:var(--pixel,"Roboto Mono",monospace);font-size:10.5px;letter-spacing:.18em;color:#ff1238}
  .ndoor-ev b{display:block;margin-top:3px;font-size:16px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ndoor-ev small{display:block;margin-top:2px;font-size:12.5px;color:#c9cad0}
  .ndoor-bot{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:18px 16px calc(22px + env(safe-area-inset-bottom,0px));
    background:linear-gradient(0deg,rgba(5,5,6,.9),rgba(5,5,6,0))}
  .ndoor-hint{margin:0 0 12px;text-align:center;font-size:14.5px;color:#ececee;min-height:1.4em}
  .ndoor-count{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:8px;max-width:460px;margin:0 auto}
  .ndoor-count>div{border:1px solid #1d1e23;background:rgba(9,9,11,.82);border-radius:14px;padding:10px 12px;min-width:0}
  .ndoor-count b{display:block;font-family:var(--pixel,"Roboto Mono",monospace);font-size:22px;line-height:1.1;color:#fff}
  .ndoor-count>div:first-child b{color:#3ecf8e;font-size:28px}
  .ndoor-count span{display:block;margin-top:4px;font-size:11.5px;color:#9b9ba1}
  .ndoor-btn{display:inline-flex;align-items:center;justify-content:center;height:46px;padding:0 22px;border-radius:999px;border:1.5px solid #ff1238;
    background:transparent;color:#fff;font-weight:600;font-size:15px}
  .ndoor-btn.fill{background:#ff1238;border-color:#ff1238}
  .ndoor-links{display:flex;justify-content:center;margin-top:12px}
  .ndoor-links .ndoor-btn{height:38px;font-size:13.5px;border-color:#2a2c33}
  .ndoor-help{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:96px 24px 40px;
    background:#050506;overflow:auto}
  .ndoor-help>div{max-width:440px;margin:0 auto;width:100%}
  .ndoor-help h2{margin:0;font:700 22px/1.3 var(--mono,Inter,sans-serif)}
  .ndoor-help p{margin:10px 0 0;color:#c9cad0;font-size:15px;line-height:1.5}
  .ndoor-help ul{margin:14px 0 0;padding:0;list-style:none;display:grid;gap:8px}
  .ndoor-help li{padding:11px 13px;border:1px solid #1d1e23;border-radius:12px;background:#09090b;color:#ececee;font-size:14px;line-height:1.45}
  .ndoor-help li b{color:#fff}
  .ndoor-help .note{font-size:13px;color:#9b9ba1}
  .ndoor-help .acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}
  .ndoor-res{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
    padding:calc(30px + env(safe-area-inset-top,0px)) 24px calc(30px + env(safe-area-inset-bottom,0px));animation:ndoor-in .16s ease-out}
  @keyframes ndoor-in{from{opacity:0;transform:scale(1.03)}}
  .ndoor-res.valid{background:#3ecf8e;color:#050506}
  .ndoor-res.used{background:#e8b33c;color:#050506}
  .ndoor-res.invalid{background:#ff1238;color:#fff}
  .ndoor-res svg{width:min(30vw,128px);height:min(30vw,128px);fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .ndoor-res h2{margin:14px 0 0;font:800 clamp(40px,12vw,76px)/1 var(--pixel,"Roboto Mono",monospace);letter-spacing:.02em;overflow-wrap:anywhere}
  .ndoor-res .l{margin:18px 0 0;font-size:clamp(22px,6vw,30px);font-weight:700;line-height:1.25;max-width:560px;overflow-wrap:anywhere}
  .ndoor-res .d{margin:10px 0 0;font-size:19px;font-weight:600;line-height:1.35;max-width:560px;overflow-wrap:anywhere;opacity:.92}
  .ndoor-res .d:empty{display:none}
  .ndoor-res .acts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:26px}
  .ndoor-res .acts:empty{display:none}
  .ndoor-res .ndoor-btn{border-color:currentColor;color:inherit}
  .ndoor-res .ndoor-btn.fill{background:#fff;color:#050506;border-color:#fff}
  .ndoor-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
  .ndoor [hidden]{display:none!important}
  @media (prefers-reduced-motion:reduce){.ndoor-res{animation:none}.ndoor.busy .ndoor-frame i{animation:none}}`;
  document.head.appendChild(css);

  const ICON = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    torch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8l-1 6H9zM9 8h6v3l-1.5 2v9h-3v-9L9 11z"/></svg>',
    valid: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3.2L17 9"/></svg>',
    used: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6.5V12l3.5 2.2"/></svg>',
    invalid: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/></svg>',
  };

  /* ---- decoding: the browser's own QR reader, else jsQR (iPhone Safari and the app's web view have no BarcodeDetector) */
  let jsqrLoad = null;
  const jsqrFn = () => { const j = window.jsQR; return typeof j === 'function' ? j : (j && typeof j.default === 'function' ? j.default : null); };
  const loadJsQR = () => jsqrLoad || (jsqrLoad = new Promise((ok, no) => {
    if (jsqrFn()) { ok(jsqrFn()); return; }
    const s = document.createElement('script');
    s.src = JSQR_SRC; s.integrity = JSQR_SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer'; s.async = true;
    s.onload = () => { if (jsqrFn()) ok(jsqrFn()); else { jsqrLoad = null; no(new Error('jsqr')); } };
    s.onerror = () => { jsqrLoad = null; s.remove(); no(new Error('jsqr')); }; // a network failure or an SRI mismatch
    document.head.appendChild(s);
  }));
  async function makeDecoder() {
    if (typeof window.BarcodeDetector === 'function') {
      try {
        const BD = window.BarcodeDetector;
        const formats = BD.getSupportedFormats ? await BD.getSupportedFormats() : ['qr_code'];
        if (formats.indexOf('qr_code') >= 0) {
          const bd = new BD({ formats: ['qr_code'] });
          return { kind: 'native', detect: async canvas => { const r = await bd.detect(canvas); return r && r[0] && r[0].rawValue ? r[0].rawValue : null; } };
        }
      } catch (e) { /* fall through to jsQR */ }
    }
    const jsQR = await loadJsQR();
    return { kind: 'jsqr', detect: async (canvas, g) => {
      const img = g.getImageData(0, 0, canvas.width, canvas.height);
      const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' }); // tickets are dark on white
      return r && r.data ? r.data : null;
    } };
  }

  /* ---- camera help, by what went wrong */
  const NOTE = '<p class="note">Ticket codes can’t be typed in: the code on its own doesn’t say which ticket it is, so the QR has to be scanned.</p>';
  const HELP = {
    denied: { h: 'Camera access is off', p: 'Navi Door needs the camera to read tickets. Allow the camera for LetsNavi, then tap Try again.',
      li: ['<b>LetsNavi app on iPhone:</b> Settings › LetsNavi › turn on Camera.', '<b>Safari:</b> tap <b>aA</b> in the address bar › Website Settings › Camera › Allow.',
        '<b>Chrome:</b> tap the icon left of the address › Permissions › Camera › Allow.'] },
    missing: { h: 'No camera found', p: 'This device has no camera Navi Door can use. Open Navi Door on a phone.', li: [] },
    busy: { h: 'The camera is busy', p: 'Another app or tab may be using it. Close it, then tap Try again.', li: [] },
    unsupported: { h: 'This browser can’t open the camera', p: 'Open LetsNavi in Safari or Chrome on your phone, then try again.', li: [] },
    decoder: { h: 'The scanner didn’t load', p: 'Check the connection, then tap Try again.', li: [] },
    event: { h: 'This event can’t be scanned', p: 'Close Navi Door and open it again from the event.', li: [], noRetry: true },
    signin: { h: 'Sign in to scan tickets', p: 'Navi Door scans for the business you run. Sign in, then open it again from the event.', li: [], signin: true },
  };
  const IN_APP = /LetsNaviApp\//.test(navigator.userAgent || '') || /[?&]utm_source=ios_app/.test(location.search || '');
  const CAMERA_HELP = new Set(['denied', 'busy', 'unsupported', 'missing']);
  const SAFARI = '<b>Or scan in Safari:</b> open <b>app.letsnavi.com</b>, sign in, then Settings › Host events › Scan tickets.';
  const helpKind = e => {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'denied';
    if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return 'missing';
    if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'busy';
    if (n === 'TypeError' || n === 'NotSupportedError') return 'unsupported';
    return 'busy';
  };

  let current = null;

  /* Open the door for one event. options: onClose(counts) when it closes, onCheckins() to show a "Check-ins" button that
     closes the door and opens the host's live check-in view. Returns { close }. One door at a time. */
  function open(event, options) {
    if (current) current.close();
    const core = C();
    if (!core) { console.error('Navi Door needs door_core.js'); return null; }
    const ev = event || {}, opts = options || {};
    const prevFocus = document.activeElement;
    const storeKey = 'navi.door.' + String(ev.id || '');
    let kept = null; try { kept = JSON.parse(sessionStorage.getItem(storeKey) || 'null'); } catch (e) {}
    const counters = core.makeCounters(kept), dd = core.makeDeduper(3000);

    const el = document.createElement('div');
    el.className = 'ndoor'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Navi Door, scan tickets');
    el.innerHTML = `<video playsinline muted autoplay aria-hidden="true"></video>
      <div class="ndoor-shade" aria-hidden="true"><div class="ndoor-frame"><i></i><i></i><i></i><i></i></div></div>
      <div class="ndoor-top">
        <button type="button" class="ndoor-ib" data-x aria-label="Close Navi Door">${ICON.x}</button>
        <div class="ndoor-ev"><span class="ndoor-k">NAVI DOOR</span><b>${esc(ev.title || 'Scan tickets')}</b>${when(ev.starts_at) ? `<small>${esc(when(ev.starts_at))}</small>` : ''}</div>
        <button type="button" class="ndoor-ib" data-torch aria-label="Light" aria-pressed="false" hidden>${ICON.torch}</button>
      </div>
      <div class="ndoor-bot">
        <p class="ndoor-hint" data-hint>Opening the camera…</p>
        <div class="ndoor-count" aria-label="This session">
          <div><b data-n="admitted">0</b><span>Admitted</span></div><div><b data-n="used">0</b><span>Already used</span></div><div><b data-n="invalid">0</b><span>Invalid</span></div>
        </div>
        ${typeof opts.onCheckins === 'function' ? '<div class="ndoor-links"><button type="button" class="ndoor-btn" data-checkins>Live check-ins</button></div>' : ''}
      </div>
      <div class="ndoor-help" data-help hidden></div>
      <div class="ndoor-res" data-res hidden><div data-ic></div><h2 data-t></h2><p class="l" data-l></p><p class="d" data-d></p><div class="acts" data-acts></div></div>
      <div class="ndoor-sr" aria-live="assertive" aria-atomic="true" data-live></div>`;
    document.body.appendChild(el);
    const q = s => el.querySelector(s);
    const video = q('video'), hint = q('[data-hint]'), help = q('[data-help]'), res = q('[data-res]'), live = q('[data-live]'), torchBtn = q('[data-torch]');
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });

    let stream = null, track = null, raf = 0, last = 0, gen = 0, closed = false, busy = false, showing = false, halted = false, decoding = false;
    let decoder = null, decoderP = null, ctl = null, resTimer = 0, liveTimer = 0, torchOn = false, shownKey = null, shownRetry = false, helpOn = false;

    const setHint = t => { hint.textContent = t; };
    const say = t => { clearTimeout(liveTimer); live.textContent = ''; liveTimer = setTimeout(() => { live.textContent = t; }, 60); };
    const paintCounts = () => {
      const s = counters.snapshot();
      for (const k of ['admitted', 'used', 'invalid']) { const b = q(`[data-n="${k}"]`); if (b) b.textContent = s[k].toLocaleString('en-US'); }
      try { sessionStorage.setItem(storeKey, JSON.stringify(s)); } catch (e) {}
    };
    paintCounts();

    function stopCamera() {
      gen++; cancelAnimationFrame(raf); raf = 0;
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      track = null; torchOn = false; torchBtn.hidden = true; torchBtn.setAttribute('aria-pressed', 'false');
      try { video.pause(); } catch (e) {} video.srcObject = null;
    }
    function showHelp(kind) {
      const h = HELP[kind] || HELP.busy; helpOn = true; stopCamera();
      // Inside the iPhone app (build 40's shell) the camera is asked for twice, by iOS and then by the page; if it still will not open,
      // Safari on the same phone always can (4 Dec 2026).
      const li = IN_APP && CAMERA_HELP.has(kind) ? h.li.concat(SAFARI) : h.li;
      help.innerHTML = `<div><h2 tabindex="-1">${esc(h.h)}</h2><p>${esc(h.p)}</p>${li.length ? `<ul>${li.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${kind === 'event' || kind === 'signin' ? '' : NOTE}
        <div class="acts">${h.signin ? '<button type="button" class="ndoor-btn fill" data-in>Sign in</button>' : h.noRetry ? '' : '<button type="button" class="ndoor-btn fill" data-retry>Try again</button>'}
        <button type="button" class="ndoor-btn" data-close>Close</button></div></div>`;
      help.hidden = false; setHint(''); say(`${h.h}. ${h.p}`);
      const r = help.querySelector('[data-retry]'), i = help.querySelector('[data-in]');
      if (r) r.addEventListener('click', () => { help.hidden = true; helpOn = false; startCamera(); });
      if (i) i.addEventListener('click', () => { close(); needSignIn(); });
      help.querySelector('[data-close]').addEventListener('click', close);
      (r || i || help.querySelector('[data-close]')).focus();
    }

    async function startCamera() {
      if (closed || halted || helpOn || document.hidden) return;
      stopCamera(); const my = ++gen;
      setHint('Opening the camera…');
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { showHelp('unsupported'); return; }
      if (!decoderP) { decoderP = makeDecoder().then(d => (decoder = d), e => { decoderP = null; throw e; }); decoderP.catch(() => {}); }
      const dp = decoderP;
      let s;
      try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
      catch (e) { if (!closed && my === gen) showHelp(helpKind(e)); return; }
      if (closed || my !== gen || document.hidden) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; track = s.getVideoTracks()[0] || null; video.srcObject = s;
      await video.play().catch(() => {});
      try { const caps = track && track.getCapabilities ? track.getCapabilities() : {}; torchBtn.hidden = !(caps && caps.torch); } catch (e) { torchBtn.hidden = true; }
      try { await dp; } catch (e) { if (!closed && my === gen) showHelp('decoder'); return; }
      if (closed || my !== gen) return;
      setHint(busy ? 'Checking…' : 'Point the camera at the ticket’s QR code.');
      last = 0; raf = requestAnimationFrame(tick);
    }

    function tick(t) {
      raf = requestAnimationFrame(tick);
      if (busy || showing || halted || decoding || !decoder || !stream) return;
      if (t - last < FRAME_MS) return; last = t;
      const w = video.videoWidth, h = video.videoHeight; if (!w || !h || video.readyState < 2) return;
      const k = Math.min(1, MAX_SIDE / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      g.drawImage(video, 0, 0, cw, ch);
      decoding = true;
      decoder.detect(canvas, g).then(text => { decoding = false; if (text) onText(text); }, () => { decoding = false; });
    }

    function onText(raw) {
      if (closed || busy || showing || halted) return;
      const text = String(raw).trim();
      if (!text || dd.seen(text)) return;
      const p = core.parseQr(text);
      if (!p) { show(core.localInvalid(), text); return; } // not ours: nothing is sent
      send(p.payload, text);
    }

    async function send(payload, key) {
      busy = true; el.classList.add('busy'); setHint('Checking…');
      ctl = new AbortController(); const c = ctl, to = setTimeout(() => c.abort(), TIMEOUT_MS);
      let v;
      try {
        const r = await fetch('/api/tickets/scans', { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: c.signal,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ event_id: ev.id, qr_payload: payload }) });
        let j = null; try { j = await r.json(); } catch (e) {}
        v = r.ok && j && typeof j === 'object' ? core.view(j) : core.httpView(r.status, j, r.headers.get('Retry-After'));
      } catch (e) { v = core.httpView(0); }
      finally { clearTimeout(to); if (ctl === c) ctl = null; }
      if (closed) return;
      busy = false; el.classList.remove('busy');
      show(v, key);
    }

    function show(v, key) {
      if (v.retry && key) dd.forget(key);
      if (v.http == null) { counters.add(v); paintCounts(); }
      shownKey = key || null; shownRetry = !!v.retry;
      res.className = 'ndoor-res ' + (v.tone === 'valid' || v.tone === 'used' ? v.tone : 'invalid');
      q('[data-ic]').innerHTML = ICON[v.tone] || ICON.invalid;
      q('[data-t]').textContent = v.title; q('[data-l]').textContent = v.line; q('[data-d]').textContent = v.detail || '';
      const acts = q('[data-acts]'); acts.innerHTML = '';
      res.hidden = false; showing = true; setHint('');
      say([v.title, v.line, v.detail].filter(Boolean).map(x => String(x).replace(/[.\s]+$/, '')).join('. ') + '.');
      try { if (navigator.vibrate) navigator.vibrate(VIBRATE[v.tone] || VIBRATE.invalid); } catch (e) {}
      clearTimeout(resTimer);
      if (v.halt) {
        halted = true; stopCamera();
        acts.innerHTML = (v.halt === 'signin' ? '<button type="button" class="ndoor-btn fill" data-in>Sign in</button>' : '') + '<button type="button" class="ndoor-btn" data-close>Close</button>';
        const i = acts.querySelector('[data-in]'); if (i) i.addEventListener('click', () => { close(); needSignIn(); });
        acts.querySelector('[data-close]').addEventListener('click', close);
        (i || acts.querySelector('[data-close]')).focus();
        return;
      }
      res.onclick = v.wait ? null : resume; // a tap moves on early, except while told to slow down
      resTimer = setTimeout(resume, v.wait || SHOW_MS);
    }
    function resume() {
      if (closed || halted || !showing) return;
      clearTimeout(resTimer); res.hidden = true; res.onclick = null; showing = false;
      // the phone just scanned is probably still in front of the camera: hold its code back for another 3 s from now
      if (shownKey && !shownRetry) dd.mark(shownKey);
      setHint(stream ? 'Point the camera at the ticket’s QR code.' : '');
      if (!stream && !helpOn) startCamera();
    }

    function toggleTorch() {
      if (!track) return;
      const want = !torchOn;
      track.applyConstraints({ advanced: [{ torch: want }] })
        .then(() => { torchOn = want; torchBtn.setAttribute('aria-pressed', String(want)); torchBtn.setAttribute('aria-label', 'Light'); })
        .catch(() => { torchBtn.hidden = true; });
    }

    const onVis = () => { if (closed) return; if (document.hidden) stopCamera(); else if (!halted && !helpOn) startCamera(); };
    const onHide = () => { if (!closed) stopCamera(); };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return; // keep the keyboard inside the door
      const f = [...el.querySelectorAll('button')].filter(b => !b.hidden && b.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    document.addEventListener('keydown', onKey, true);

    function close() {
      if (closed) return; closed = true;
      stopCamera(); clearTimeout(resTimer); clearTimeout(liveTimer); if (ctl) ctl.abort();
      document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onHide); document.removeEventListener('keydown', onKey, true);
      el.remove();
      if (current && current.el === el) current = null;
      try { if (prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus(); } catch (e) {}
      try { if (typeof opts.onClose === 'function') opts.onClose(counters.snapshot()); } catch (e) {}
    }

    q('[data-x]').addEventListener('click', close);
    torchBtn.addEventListener('click', toggleTorch);
    const ck = q('[data-checkins]'); if (ck) ck.addEventListener('click', () => { close(); try { opts.onCheckins(); } catch (e) {} });
    current = { el, close };
    q('[data-x]').focus();

    if (!core.isEventId(ev.id)) showHelp('event');
    else if (!signedIn()) showHelp('signin');
    else startCamera();
    return { close };
  }

  window.NAVI_DOOR = { open, close: () => { if (current) current.close(); }, isOpen: () => !!current };
})();
