/* Voice messages (Ammar, 24 Dec 2026: "add voice messaging to messages. We already built it, but test it thoroughly").
   Tap the mic, speak, then send at once or stop and listen first. social.js puts the mic in a conversation and sends the recording
   (POST /api/conversations/{id}/voice); this file records, previews and plays.
   The recorder of 22 Dec was taken out because an iPhone app without microphone permission is closed by iOS the moment a page asks
   for the mic. So inside the app the mic is offered only from version 1.0.1, the first build that has the permission. */
(function () {
  const MAX_SEC = 120, MIN_MS = 700, BARS = 28;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = sec => { const s = Math.max(0, Math.round(sec || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const svg = (d, fill) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="${fill ? 'currentColor' : 'none'}" ${fill ? '' : 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '}aria-hidden="true">${d}</svg>`;
  const MIC = svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>');
  const PLAY = svg('<path d="M8 5v14l11-7z"/>', true), PAUSE = svg('<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>', true), STOP = svg('<rect x="6" y="6" width="12" height="12" rx="2.5"/>', true);
  const TRASH = svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>');

  const st = document.createElement('style');
  st.textContent = `
  .nvs-write .nvv-mic{width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;display:grid;place-items:center}
  .nvv-bar{flex:none;display:flex;gap:8px;align-items:center;transition:padding-bottom .28s cubic-bezier(.38,.7,.125,1);padding:10px 12px calc(10px + var(--tabh,58px));border-top:1px solid var(--line-2,#2a2c33)}
  .nvv-bar[hidden]{display:none}
  html[data-kbon="1"] .nvv-bar{padding-bottom:10px}
  .nvv-bar button{flex:none;height:44px;border:0;cursor:pointer;font:700 14px Inter,system-ui,sans-serif}
  .nvv-bar .nvv-ic{width:44px;padding:0;border-radius:50%;border:1px solid var(--line-2,#2a2c33);background:transparent;color:inherit;display:grid;place-items:center}
  .nvv-bar .nvv-send{padding:0 18px;border-radius:999px;background:var(--nv-msg-mine);color:#fff;box-shadow:var(--nv-shadow-glass),var(--nv-msg-mine-light)}
  .nvv-bar button:disabled{opacity:.45;cursor:default}
  .nvv-mid{flex:1;min-width:0;height:44px;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:0 14px;border-radius:999px;background:var(--fill-2,#15161b)}
  html[data-theme=light] .nvv-mid{background:#ececf0}
  .nvv-dot{flex:none;width:9px;height:9px;border-radius:50%;background:currentColor;animation:nvv-pulse 1.1s ease-in-out infinite}
  .nvv-dot[hidden]{display:none}
  @keyframes nvv-pulse{50%{opacity:.25}}
  .nvv-wave{flex:1;min-width:0;height:26px;display:flex;align-items:center;gap:2px;overflow:hidden}
  .nvv-wave i{flex:1 1 0;min-width:1px;max-width:4px;border-radius:2px;background:currentColor;opacity:.4}
  .nvv-wave i.on{opacity:1}
  .nvv-t{flex:none;font:600 13px/1 var(--mono,"Roboto Mono",monospace);font-variant-numeric:tabular-nums}
  .nvv-play{display:flex;align-items:center;gap:10px;width:204px;max-width:100%}
  .nvv-play button{flex:none;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 0 0 .5px rgba(255,255,255,.14);color:inherit;display:grid;place-items:center;cursor:pointer;position:relative}
  .nvv-play button::after{content:"";position:absolute;inset:-5px}
  html[data-theme=light] .nvs-b:not(.me) .nvv-play button{background:rgba(17,18,24,.07);box-shadow:inset 0 0 0 .5px rgba(17,18,24,.12)}
  @media (prefers-reduced-motion:reduce){.nvv-dot{animation:none}.nvv-bar{transition:none}}`;
  document.head.appendChild(st);

  /* ---- Can this phone or browser record? */
  function newEnough(v) {
    const a = String(v || '').split('.').map(n => parseInt(n, 10) || 0), need = [1, 0, 1];
    for (let i = 0; i < 3; i++) if ((a[i] || 0) !== need[i]) return (a[i] || 0) > need[i];
    return true;
  }
  function canRecord() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return false;
    const app = window.LetsNaviApp, inApp = !!app || /LetsNaviApp\//.test(navigator.userAgent || '');
    if (!inApp) return true;
    return !!app && ((Array.isArray(app.can) && app.can.indexOf('mic') >= 0) || newEnough(app.version));
  }

  /* ---- Bars. A sent message carries no levels, so its bars are drawn from its own address: always the same for one message. */
  const barsHtml = levels => levels.map(l => `<i style="height:${Math.round(4 + Math.max(0, Math.min(1, l)) * 20)}px"></i>`).join('');
  function seeded(text) {
    let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return Array.from({ length: BARS }, (_, i) => { h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0; return 0.2 + 0.75 * ((h % 1000) / 1000) * Math.sin(Math.PI * (i + 1) / (BARS + 1)); });
  }
  function squeeze(levels) {
    if (!levels.length) return Array(BARS).fill(0.15);
    return Array.from({ length: BARS }, (_, i) => { const a = Math.floor(i * levels.length / BARS), b = Math.max(a + 1, Math.floor((i + 1) * levels.length / BARS)); return Math.max(...levels.slice(a, b)); });
  }

  /* ---- Playing: one voice message at a time */
  let cur = null;
  function stopAll() { if (!cur) return; const c = cur; cur = null; try { c.audio.pause(); } catch (e) {} c.done(); }
  function playIn(box, btn, url, secs, onFail) {
    if (cur && cur.box === box) {
      if (cur.audio.paused) { cur.audio.play().catch(() => {}); btn.innerHTML = PAUSE; btn.setAttribute('aria-label', 'Pause voice message'); }
      else { cur.audio.pause(); btn.innerHTML = PLAY; btn.setAttribute('aria-label', 'Play voice message'); }
      return;
    }
    stopAll();
    const audio = new Audio(url), bars = [...box.querySelectorAll('.nvv-wave i')], time = box.querySelector('.nvv-t');
    const paint = at => { const n = Math.round(Math.min(1, at / Math.max(1, secs)) * bars.length); bars.forEach((b, i) => b.classList.toggle('on', i < n)); };
    const mine = { box, audio, done() { btn.innerHTML = PLAY; btn.setAttribute('aria-label', 'Play voice message'); paint(0); time.textContent = fmt(secs); } };
    const failed = () => { if (cur !== mine) return; cur = null; mine.done(); onFail && onFail(); };
    cur = mine;
    btn.innerHTML = PAUSE; btn.setAttribute('aria-label', 'Pause voice message');
    audio.addEventListener('timeupdate', () => { if (cur !== mine) return; paint(audio.currentTime); time.textContent = fmt(audio.currentTime); });
    audio.addEventListener('ended', () => { if (cur === mine) { cur = null; mine.done(); } });
    audio.addEventListener('error', failed);
    const p = audio.play(); if (p && p.catch) p.catch(failed);
  }

  /* ---- A voice message in a conversation: "[[voice:SECONDS:ADDRESS]]", written by the server. Anyone can type the same words, so only a
     recording in our own storage counts: playing one from somewhere else would show that place the listener's internet address. */
  const OURS = /^(?:https:\/\/cdn\.letsnavi\.com\/messages\/voice-|\/api\/conversations\/)[\w\-./?=&%]+$/;
  function parse(text) {
    const m = typeof text === 'string' && text.match(/^\[\[voice:(\d{1,4}):([^\]\s]+)\]\]$/);
    return m && OURS.test(m[2]) && !m[2].includes('..') ? { secs: +m[1], url: m[2] } : null;
  }
  const bubble = v => `<div class="nvv-play" data-voice="${esc(v.url)}" data-secs="${v.secs}"><button type="button" data-vplay aria-label="Play voice message">${PLAY}</button><div class="nvv-wave" aria-hidden="true">${barsHtml(seeded(v.url))}</div><span class="nvv-t">${fmt(v.secs)}</span></div>`;
  function tapped(target, onFail) {
    const btn = target.closest('[data-vplay]'); if (!btn) return false;
    const box = btn.closest('[data-voice]'); if (!box) return false;
    playIn(box, btn, box.dataset.voice, +box.dataset.secs || 1, onFail); return true;
  }

  /* ---- Recording. `send(blob, seconds, filename)` answers '' when it went, or the words to show when it did not. */
  function recorder({ form, note, send }) {
    const bar = document.createElement('div');
    bar.className = 'nvv-bar'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Voice message');
    bar.innerHTML = `<button type="button" class="nvv-ic" data-drop aria-label="Delete voice message">${TRASH}</button>
      <div class="nvv-mid"><span class="nvv-dot" aria-hidden="true"></span><div class="nvv-wave" aria-hidden="true"></div><span class="nvv-t" role="timer">0:00</span></div>
      <button type="button" class="nvv-ic" data-half aria-label="Stop and listen">${STOP}</button>
      <button type="button" class="nvv-send" data-go>Send</button>`;
    form.after(bar);
    const $ = s => bar.querySelector(s), dot = $('.nvv-dot'), wave = $('.nvv-wave'), time = $('.nvv-t'), half = $('[data-half]'), go = $('[data-go]'), drop = $('[data-drop]');
    let state = 'idle', run = 0, stream = null, rec = null, chunks = [], levels = [], began = 0, tick = 0, ctx = null, clip = null, stopped = null, gone = false;
    const tell = words => { note.textContent = words || ''; note.hidden = !words; };
    const freeMic = () => {
      clearInterval(tick); tick = 0;
      if (stream) { stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; }
      if (ctx) { try { ctx.close(); } catch (e) {} ctx = null; }
    };
    const reset = () => {
      run++; stopAll(); freeMic();
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
      rec = null; chunks = []; levels = []; stopped = null;
      if (clip) { try { URL.revokeObjectURL(clip.url); } catch (e) {} clip = null; }
      state = 'idle'; bar.hidden = true; form.hidden = false; form.style.display = '';
    };
    const paintLive = () => { const l = levels.slice(-BARS); wave.innerHTML = barsHtml(Array(BARS - l.length).fill(0).concat(l)); };
    function meter() { // how loud it is, for the bars; recording works the same without it
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        return () => { an.getByteTimeDomainData(buf); let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v - 128)); return Math.min(1, Math.sqrt(p / 90)); };
      } catch (e) { return () => 0.25; }
    }
    async function start() {
      if (state !== 'idle' || gone) return;
      state = 'asking'; tell(''); stopAll();
      const mine = ++run;
      let got;
      try { got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) {
        if (mine !== run) return;
        state = 'idle';
        const n = e && e.name;
        tell(n === 'NotAllowedError' || n === 'SecurityError' ? 'The microphone is off for LETSNAVI. Turn it on in Settings, then try again.'
          : n === 'NotFoundError' ? 'No microphone was found.' : 'The microphone did not start. Close other apps using it and try again.');
        return;
      }
      if (mine !== run || gone) { got.getTracks().forEach(t => t.stop()); return; } // left the conversation while the phone was asking
      stream = got; chunks = []; levels = [];
      try {
        const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
        rec = type ? new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 64000 }) : new MediaRecorder(stream);
        const r = rec, kept = chunks;
        r.ondataavailable = e => { if (e.data && e.data.size) kept.push(e.data); };
        stopped = new Promise(res => { r.onstop = res; r.onerror = res; });
        r.start();
      } catch (e) { reset(); tell('This phone could not record. Try again.'); return; }
      const level = meter();
      began = Date.now(); state = 'rec';
      stream.getTracks().forEach(t => { t.onended = () => { if (state === 'rec') finish(); }; }); // a phone call takes the mic: keep what was said
      form.hidden = true; form.style.display = 'none'; bar.hidden = false; dot.hidden = false; half.hidden = false; half.innerHTML = STOP; half.setAttribute('aria-label', 'Stop and listen');
      go.disabled = drop.disabled = half.disabled = false; go.textContent = 'Send'; time.textContent = '0:00'; paintLive();
      try { window.NAVI_HAPTIC && NAVI_HAPTIC.impact('light'); } catch (e) {}
      tick = setInterval(() => {
        levels.push(level()); paintLive();
        const s = (Date.now() - began) / 1000; time.textContent = fmt(Math.floor(s));
        if (s >= MAX_SEC) { finish(); tell('Voice messages can be up to 2 minutes. Send this one or record another.'); }
      }, 100);
    }
    /* Stops the mic and keeps the clip, ready to hear or send. */
    async function finish() {
      if (state !== 'rec') return !!clip;
      state = 'ending';
      const mine = run, ms = Date.now() - began, r = rec, parts = chunks;
      clearInterval(tick); go.disabled = half.disabled = true;
      try { if (r.state !== 'inactive') r.stop(); } catch (e) {}
      await stopped;
      if (mine !== run) return false;
      freeMic();
      const type = r.mimeType || (parts[0] && parts[0].type) || 'audio/mp4', blob = new Blob(parts, { type });
      if (ms < MIN_MS) { reset(); tell('That was too short. Tap the mic and speak.'); return false; }
      if (blob.size < 200) { reset(); tell('Nothing was recorded. Try again.'); return false; }
      const secs = Math.max(1, Math.min(MAX_SEC, Math.round(ms / 1000)));
      clip = { blob, secs, url: URL.createObjectURL(blob), name: /mp4|m4a/.test(type) ? 'voice.m4a' : /ogg/.test(type) ? 'voice.ogg' : 'voice.webm' };
      state = 'ready';
      dot.hidden = true; wave.innerHTML = barsHtml(squeeze(levels)); time.textContent = fmt(secs);
      half.innerHTML = PLAY; half.setAttribute('aria-label', 'Play voice message'); go.disabled = half.disabled = false;
      return true;
    }
    async function submit() {
      if (state === 'rec' && !(await finish())) return;
      if (state !== 'ready' || !clip) return;
      const mine = run, c = clip;
      state = 'sending'; stopAll(); tell(''); go.disabled = drop.disabled = half.disabled = true; go.textContent = 'Sending…';
      let words;
      try { words = await send(c.blob, c.secs, c.name); } catch (e) { words = 'Your voice message did not send. Try again.'; }
      if (mine !== run) return;
      if (!words) { try { window.NAVI_HAPTIC && NAVI_HAPTIC.notify('success'); } catch (e) {} reset(); return; }
      try { window.NAVI_HAPTIC && NAVI_HAPTIC.notify('error'); } catch (e) {}
      state = 'ready'; go.disabled = drop.disabled = half.disabled = false; go.textContent = 'Send'; tell(words); // the recording is kept to send again
    }
    half.addEventListener('click', () => {
      if (state === 'rec') finish();
      else if (state === 'ready') playIn(bar, half, clip.url, clip.secs, () => tell('This recording could not play here. You can still send it.'));
    });
    drop.addEventListener('click', () => { if (state !== 'sending') { reset(); tell(''); } });
    go.addEventListener('click', submit);
    const away = () => { if (document.hidden && state === 'rec') finish(); }; // leaving the app turns the mic off
    document.addEventListener('visibilitychange', away);
    return { start, get state() { return state; }, close() { gone = true; document.removeEventListener('visibilitychange', away); reset(); } };
  }
  window.NAVI_VOICE = { canRecord, newEnough, parse, bubble, tapped, stopAll, recorder, MIC, MAX_SEC };
})();
