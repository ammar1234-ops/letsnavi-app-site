/* The phone's keyboard, for the pages that cover the map: NAVI, messages, comments and their sheets.

   An iPhone lays its keyboard over the page and does not make the page shorter. It also slides the whole page up, to put the tapped
   box in the middle of what is left. Until 24 Dec 2026 these pages were cut off at the keyboard once it had finished opening, so the
   page jumped twice and the map showed under the box and through the keyboard (Ammar's report, APR-000963). Now:
   - a tapped box is given the focus here, without the phone's slide;
   - the page keeps its full height, and only what is on it rises, together with the keyboard, so nothing behind it can show;
   - it rises at once by the height the keyboard had last time, and is corrected when the phone reports the real height;
   - a tap on the page itself closes the keyboard, because the iPhone app from Build 44 has no check mark above it to do that.

   Pages read three things set on <html>: --kb (how far to rise), --vvt (how far the phone slid the page all the same) and
   data-kbon="1" (the keyboard is up). Their styles are in concierge.js, social.js, voice.js and concierge_controls.js. */
(() => {
  'use strict';
  const view = window.visualViewport; if (!view) return;
  const PAGES = '#askPanel,.nvs-layer,.nvs-sheet,.nvc-sheet';
  const TYPED = /^(?:text|search|email|tel|url|number|password)$/;
  const SHOWN = 80;        // px: anything smaller is a toolbar, not a keyboard
  const SHARE = 0.435;     // of the screen's height: an iPhone's keyboard with its bars, held upright, until this phone has shown its own
  const WAIT = 900;        // ms the phone gets to report its keyboard, before it counts as "a real keyboard is attached"
  const LEAVING = 500;     // ms after leaving a box in which a late report of the keyboard is ignored
  const MOVE = 300;        // ms: the rise itself (.28s in the styles) and a frame
  const KEY = 'atlas.kb';  // [screen width, keyboard height] from last time

  /* A tap on one of these does its own work and leaves the keyboard as it is. */
  const BUSY = 'a,button,input,textarea,select,label,summary,video,audio,[role="button"],[role="tab"],[onclick],[contenteditable],[tabindex]';

  const root = document.documentElement, still = { passive: false };
  const agent = navigator.userAgent || '';
  const iphone = /iP(?:hone|ad|od)/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  let up = 0, slid = 0, openedAt = -1e9, leftAt = -1e9, touchedAt = -1e9, from = null, after = 0;

  const now = () => performance.now();
  const isBox = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TYPED.test(el.type || 'text'))) && !el.readOnly && !el.disabled;
  const pageOf = el => (el && el.closest ? el.closest(PAGES) : null);
  /* The box being typed in, when it is on one of these pages. */
  const typing = () => { const el = document.activeElement; return isBox(el) && pageOf(el) ? el : null; };
  const zoomed = () => view.scale > 1.05;
  const reported = () => Math.max(0, Math.round(innerHeight - view.height));

  function lastTime() {
    try { const [width, height] = JSON.parse(localStorage.getItem(KEY)) || []; if (width === innerWidth && height > SHOWN) return height; } catch (e) {}
    return iphone && innerHeight > innerWidth ? Math.round(innerHeight * SHARE) : 0;
  }
  function remember(height) { try { localStorage.setItem(KEY, JSON.stringify([innerWidth, height])); } catch (e) {} }

  function write() {
    root.style.setProperty('--kb', Math.max(0, up - slid) + 'px');
    root.style.setProperty('--vvt', slid + 'px');
    if (up) root.dataset.kbon = '1'; else delete root.dataset.kbon;
  }

  /* A conversation that was at its newest message stays there while the page gets shorter or taller. */
  function keepNewest() {
    const el = typing(), page = pageOf(el) || document.querySelector('.nvs-layer') || document.getElementById('askPanel');
    const list = page && page.querySelector('.nvs-msgs,.apbody:not([hidden])');
    if (!list || list.scrollTop < 1 || list.scrollHeight - list.scrollTop - list.clientHeight > 24) return;
    const end = now() + MOVE, step = () => { list.scrollTop = list.scrollHeight; if (now() < end) requestAnimationFrame(step); };
    step();
  }

  /* A box inside a scrolling part of the page (a form in an answer, a day's plan) is brought above the keyboard by that part alone. */
  function showBox() {
    const el = typing(); if (!el || !up) return;
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
      const box = el.getBoundingClientRect(), part = n.getBoundingClientRect(), low = part.bottom - parseFloat(getComputedStyle(n).paddingBottom || 0) - 12;
      if (box.bottom > low) n.scrollTop += box.bottom - low; else if (box.top < part.top + 12) n.scrollTop += box.top - part.top - 12;
      return;
    }
  }

  function rise(height) {
    if (height === up) return;
    keepNewest();
    const was = up; up = height; write();
    if (!was) document.addEventListener('touchmove', hold, still); else if (!up) document.removeEventListener('touchmove', hold, still);
    clearTimeout(after); after = setTimeout(showBox, MOVE);
  }

  /* While the keyboard is up an iPhone lets a finger drag the whole page about. Only the parts that scroll may move. */
  function hold(e) {
    if (e.touches.length > 1 || !e.cancelable) return;
    const page = pageOf(e.target); if (!page) return;
    for (let n = e.target; n && n !== page.parentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      if ((n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(s.overflowY)) || (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(s.overflowX))) return;
    }
    e.preventDefault();
  }

  /* What the phone reports, set against what is being typed in. */
  function settle() {
    if (zoomed()) return;
    const height = reported(), shown = height > SHOWN;
    if (typing()) {
      if (shown) { remember(height); rise(height); }
      else if (now() - openedAt > WAIT) rise(0);
    } else rise(shown && now() - leftAt > LEAVING ? height : 0);
  }

  /* The phone slid the page all the same (its arrow buttons do): put it back, or move with it where that is not possible. A box anywhere
     else, such as the bar on Explore, needs that slide to be seen, so there it stays. */
  function unslide() {
    if (zoomed()) return;
    if (view.offsetTop >= 1 && (typing() ? up : !isBox(document.activeElement))) scrollTo(0, 0);
    requestAnimationFrame(() => { const by = up && view.offsetTop >= 1 ? Math.round(view.offsetTop) : 0; if (by !== slid) { slid = by; write(); } });
  }

  document.addEventListener('touchstart', e => { const t = e.touches[0]; touchedAt = now(); from = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, at: touchedAt } : null; }, { passive: true, capture: true });
  document.addEventListener('touchend', e => {
    touchedAt = now();
    const el = e.target, end = e.changedTouches[0], start = from; from = null;
    if (!start || !end || !pageOf(el) || Math.abs(end.clientX - start.x) > 10 || Math.abs(end.clientY - start.y) > 10 || touchedAt - start.at > 400) return; // a drag, or a long press for Paste
    if (up && typing() && !el.closest(BUSY)) { typing().blur(); return; }
    if (!iphone || !isBox(el) || !e.cancelable) return;
    if (el === document.activeElement) { if (up) return; el.blur(); } // already typing: the tap places the cursor
    e.preventDefault();
    el.focus({ preventScroll: true });
  }, still);

  document.addEventListener('focusin', e => {
    if (!isBox(e.target) || !pageOf(e.target)) return;
    if (up || now() - touchedAt > 1000) { clearTimeout(after); after = setTimeout(showBox, MOVE); return; } // no tap: a page that opened with its box selected shows no keyboard
    openedAt = now(); rise(lastTime()); setTimeout(settle, WAIT + 50);
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (isBox(document.activeElement)) return;
    leftAt = now(); rise(0); setTimeout(() => { unslide(); settle(); }, LEAVING + 50);
  }, 30));

  view.addEventListener('resize', () => { settle(); unslide(); });
  view.addEventListener('scroll', unslide);
  write();
})();
