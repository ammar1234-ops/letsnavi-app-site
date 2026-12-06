/* The built-in photo taker (Ammar, 29 Nov 2026: "build a built in photo taker"). NAVI_CAMERA.choose() asks "Take photo" or "Choose
   from library" and gives back a photo (a JPEG Blob, at most 2048 px on its long side) or null. Take photo opens LetsNavi's own camera:
   the live view full screen, a shutter, flip between the back and front cameras, and the library one tap away; after the shot,
   Retake or Use photo. Where the browser or the app can't open the camera (no permission, an old phone, no camera), it falls back to
   the phone's own camera through a file input, and then to the library. Used by Messages, stories, experiences and the profile
   photo. Nothing is kept: the stream stops the moment the camera closes. */
(() => {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `
  .ncam{position:fixed;inset:0;z-index:95;background:#000;color:#fff;display:flex;flex-direction:column;font-family:Inter,system-ui,sans-serif;
    touch-action:none;user-select:none;-webkit-user-select:none}
  .ncam video,.ncam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
  .ncam video.mirror{transform:scaleX(-1)}
  .ncam-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;padding:calc(12px + var(--ln-top,env(safe-area-inset-top,0px))) 14px 12px}
  .ncam-bot{position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;justify-content:space-around;align-items:center;
    padding:22px 18px calc(28px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(0,0,0,.65),rgba(0,0,0,0))}
  .ncam button{border:0;background:rgba(0,0,0,.45);color:#fff;cursor:pointer;display:grid;place-items:center;font:600 14px Inter,sans-serif}
  .ncam .ncam-ic{width:48px;height:48px;border-radius:50%}
  .ncam .ncam-ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .ncam .ncam-shot{width:76px;height:76px;border-radius:50%;background:#fff;box-shadow:0 0 0 5px rgba(255,255,255,.35)}
  .ncam .ncam-shot:active{transform:scale(.94)}
  .ncam .ncam-txt{height:46px;padding:0 22px;border-radius:999px;font-size:15px}
  .ncam .ncam-use{background:#ff1238}
  .ncam .ncam-msg{position:absolute;inset:0;z-index:1;display:grid;place-items:center;padding:30px;text-align:center;color:#c9cad0;font-size:15px}
  .ncam [hidden]{display:none!important}`;
  document.head.appendChild(css);
  const ICON = {
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    flip: '<svg viewBox="0 0 24 24"><path d="M4 7h3l2-3h6l2 3h3v12H4z"/><path d="M9.5 12.5a2.5 2.5 0 0 1 4.6-1.3M14.5 13.5a2.5 2.5 0 0 1-4.6 1.3M14 9.5v2h-2M10 16.5v-2h2"/></svg>',
    lib: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-5-5-7 8"/></svg>',
  };

  /* a photo at most 2048 px on its long side, as JPEG, so it goes up fast and under the 15 MB limit */
  function shrink(src) {
    return new Promise(res => {
      const url = URL.createObjectURL(src), img = new Image();
      img.onload = () => { const k = Math.min(1, 2048 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); c.toBlob(b => res(b || src), 'image/jpeg', 0.88); };
      img.onerror = () => { URL.revokeObjectURL(url); res(src); };
      img.src = url;
    });
  }
  function fileInput(capture) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (capture) i.setAttribute('capture', 'environment');
      i.style.display = 'none';
      i.addEventListener('change', async () => { const f = i.files && i.files[0]; i.remove(); res(f ? await shrink(f) : null); });
      document.body.appendChild(i); i.click();
    });
  }
  const library = () => fileInput(false);

  /* LetsNavi's own camera */
  function camera() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return fileInput(true);
    return new Promise(resolve => {
      const el = document.createElement('div'); el.className = 'ncam'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Camera');
      el.innerHTML = `<video playsinline autoplay muted></video><img alt="Your photo" hidden><div class="ncam-msg">Opening the camera…</div>
        <div class="ncam-top"><button type="button" class="ncam-ic" data-x aria-label="Close the camera">${ICON.x}</button><span></span></div>
        <div class="ncam-bot" data-live><button type="button" class="ncam-ic" data-lib aria-label="Choose from library">${ICON.lib}</button>
          <button type="button" class="ncam-shot" data-shot aria-label="Take the photo"></button>
          <button type="button" class="ncam-ic" data-flip aria-label="Switch camera">${ICON.flip}</button></div>
        <div class="ncam-bot" data-done hidden><button type="button" class="ncam-txt" data-again>Retake</button><button type="button" class="ncam-txt ncam-use" data-use>Use photo</button></div>`;
      document.body.appendChild(el);
      const video = el.querySelector('video'), shot = el.querySelector('img'), msg = el.querySelector('.ncam-msg'), live = el.querySelector('[data-live]'), done = el.querySelector('[data-done]');
      let stream = null, facing = 'environment', taken = null, finished = false;
      const stop = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
      const finish = v => { if (finished) return; finished = true; stop(); if (shot.src) URL.revokeObjectURL(shot.src); el.remove(); document.removeEventListener('keydown', key); resolve(v); };
      const key = e => { if (e.key === 'Escape') finish(null); };
      document.addEventListener('keydown', key);
      async function start() {
        stop(); msg.hidden = false; msg.textContent = 'Opening the camera…';
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
          if (finished) { stop(); return; }
          video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
          await video.play().catch(() => {}); msg.hidden = true;
        } catch (e) {
          // no camera here, or permission refused: the phone's own camera instead
          if (finished) return; finished = true; stop(); el.remove(); document.removeEventListener('keydown', key);
          fileInput(true).then(resolve);
        }
      }
      el.querySelector('[data-x]').onclick = () => finish(null);
      el.querySelector('[data-lib]').onclick = () => { stop(); library().then(f => { if (f) finish(f); else start(); }); };
      el.querySelector('[data-flip]').onclick = () => { facing = facing === 'environment' ? 'user' : 'environment'; start(); };
      el.querySelector('[data-shot]').onclick = () => {
        const w = video.videoWidth, h = video.videoHeight; if (!w || !h) return;
        const k = Math.min(1, 2048 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        const g = c.getContext('2d'); if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); }
        g.drawImage(video, 0, 0, c.width, c.height);
        c.toBlob(b => { if (!b) return; taken = b; shot.src = URL.createObjectURL(b); shot.hidden = false; video.hidden = true; live.hidden = true; done.hidden = false; video.pause(); }, 'image/jpeg', 0.9);
      };
      el.querySelector('[data-again]').onclick = () => { taken = null; if (shot.src) URL.revokeObjectURL(shot.src); shot.removeAttribute('src'); shot.hidden = true; video.hidden = false; live.hidden = false; done.hidden = true; video.play().catch(() => {}); };
      el.querySelector('[data-use]').onclick = () => finish(taken);
      start();
    });
  }

  /* "Take photo" or "Choose from library"; null when nothing was picked */
  function choose(title) {
    return new Promise(res => {
      const S = window.NAVI_SOCIAL;
      if (!S || !S.menu) { library().then(res); return; }
      S.menu(title || 'Add a photo', [{ label: 'Take photo', run: () => camera().then(res) }, { label: 'Choose from library', run: () => library().then(res) }]);
    });
  }

  window.NAVI_CAMERA = { choose, take: camera, library, shrink };
})();
