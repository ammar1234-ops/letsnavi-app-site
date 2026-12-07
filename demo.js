/* The demo between sign up and the full app (Ammar, 6 Dec 2026, APR-000526: "first sign up, then the demo, then full access").
   gate/gate.js sets atlas.demo after a new account is made; the map then opens behind this short walk-through, once. Skip, Escape or
   the last button opens the full app and the demo is not shown again on this device. Steps and the rule are on window.NAVI_DEMO for
   tools/demo.test.mjs. */
(function (root) {
  'use strict';
  const KEY = 'atlas.demo', VERIFY = 'atlas.demo.verify', DONE = 'atlas.demo.done';
  const STEPS = [
    { h: 'Welcome to LetsNavi', p: 'Your account is ready. Here is a 20-second look at how LetsNavi works, then the map is all yours.' },
    { h: 'The map is the app', p: 'Spin the globe and tap a city. Every pin is a place to go or an event happening there, and a bundle opens to show them all.' },
    { h: 'Tap any pin', p: 'You get photos, hours, prices and when it is quieter, where we know it. Save it, share it, book a table or get directions.' },
    { h: 'Ask NAVI, or plan your day', p: 'Ask NAVI for what you want, like “tacos open now”. Plan my day builds a whole day within your budget and plays it on the map.' },
    { h: 'You’re in', p: 'Full access is on. Your saves and plans stay with your account.' }
  ];
  // Shown when sign up has just happened here and the demo has not been seen yet.
  function shouldShow(get) {
    try { return get(KEY) === '1' && get(DONE) !== '1'; } catch (e) { return false; }
  }
  root.NAVI_DEMO = { STEPS, shouldShow, KEY, DONE };
  if (typeof document === 'undefined') return;

  const ls = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const get = k => (ls ? ls.getItem(k) : null);
  if (!shouldShow(get)) return;

  function start() {
    const verify = get(VERIFY) === '1';
    const css = document.createElement('style');
    css.textContent = `
      .nvdemo{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;padding:16px 16px max(24px,env(safe-area-inset-bottom));
        background:rgba(5,5,6,.55);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
      @media (min-width:700px){.nvdemo{align-items:center}}
      .nvdemo .nvd-box{width:100%;max-width:420px;background:#111216;color:#ececee;border:1px solid #2b2d36;border-radius:18px;padding:20px 20px 16px;box-shadow:0 20px 60px rgba(0,0,0,.5);animation:nvdin .28s ease-out}
      @keyframes nvdin{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}
      @media (prefers-reduced-motion:reduce){.nvdemo .nvd-box{animation:none}}
      .nvdemo .nvd-tag{font-size:12px;letter-spacing:.08em;color:#FF1238;font-weight:700;text-transform:uppercase}
      .nvdemo h2{margin:6px 0 6px;font-size:21px;line-height:1.25}
      .nvdemo p{margin:0;color:#c9cad0}
      .nvdemo .nvd-note{margin-top:10px;color:#9b9ba1;font-size:14px}
      .nvdemo .nvd-dots{display:flex;gap:6px;margin:16px 0 14px}
      .nvdemo .nvd-dots i{flex:1;height:3px;border-radius:2px;background:#2b2d36}.nvdemo .nvd-dots i.on{background:#FF1238}
      .nvdemo .nvd-row{display:flex;gap:10px;align-items:center}
      .nvdemo button{font:600 15px inherit;font-family:inherit;border-radius:12px;padding:12px 16px;cursor:pointer;border:1px solid #2b2d36;background:#1a1a1e;color:#ececee}
      .nvdemo button.nvd-main{flex:1;background:#FF1238;border-color:#FF1238;color:#fff}
      .nvdemo button.nvd-skip{background:none;border:0;color:#9b9ba1;padding:12px 4px}
      .nvdemo button:focus-visible{outline:2px solid #FF1238;outline-offset:2px}`;
    document.head.appendChild(css);
    const wrap = document.createElement('div');
    wrap.className = 'nvdemo'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'nvdemoH');
    wrap.innerHTML = `<div class="nvd-box"><div class="nvd-tag" id="nvdemoT"></div><h2 id="nvdemoH"></h2><p id="nvdemoP"></p><p class="nvd-note" id="nvdemoN" hidden></p>
      <div class="nvd-dots" aria-hidden="true">${STEPS.map(() => '<i></i>').join('')}</div>
      <div class="nvd-row"><button type="button" class="nvd-skip" data-skip>Skip demo</button><button type="button" data-back>Back</button><button type="button" class="nvd-main" data-next></button></div></div>`;
    document.body.appendChild(wrap);
    const q = s => wrap.querySelector(s);
    let i = 0;
    function draw() {
      const s = STEPS[i], last = i === STEPS.length - 1;
      q('#nvdemoT').textContent = last ? 'Full access' : `Demo · ${i + 1} of ${STEPS.length - 1}`;
      q('#nvdemoH').textContent = s.h; q('#nvdemoP').textContent = s.p;
      const n = q('#nvdemoN'); n.hidden = !(last && verify);
      if (last && verify) n.textContent = 'We sent a six-digit code to confirm your email. You can enter it any time in Settings, Personal information.';
      wrap.querySelectorAll('.nvd-dots i').forEach((d, k) => d.classList.toggle('on', k <= i));
      q('[data-back]').hidden = i === 0; q('[data-skip]').hidden = last;
      q('[data-next]').textContent = last ? 'Start exploring' : 'Next';
      q('[data-next]').focus();
    }
    function finish() {
      try { ls.setItem(DONE, '1'); ls.removeItem(KEY); ls.removeItem(VERIFY); } catch (e) {}
      document.removeEventListener('keydown', key, true); wrap.remove(); css.remove();
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
      else if (e.key === 'Tab') { // keep the focus inside the demo while it is open
        const b = [...wrap.querySelectorAll('button')].filter(x => !x.hidden); const k = b.indexOf(document.activeElement);
        e.preventDefault(); b[(k + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
      }
    }
    q('[data-next]').addEventListener('click', () => { if (i === STEPS.length - 1) finish(); else { i++; draw(); } });
    q('[data-back]').addEventListener('click', () => { if (i > 0) { i--; draw(); } });
    q('[data-skip]').addEventListener('click', finish);
    document.addEventListener('keydown', key, true);
    draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
