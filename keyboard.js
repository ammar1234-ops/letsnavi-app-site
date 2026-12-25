/* The phone's keyboard, for every box at the foot of a page: the chat bar on the map, NAVI, a story, messages, comments and their sheets.

   An iPhone lays its keyboard over the page and does not make the page shorter. It also slides the whole screen up, to put the tapped
   box in the middle of what is left. Ammar, 25 Dec 2026: "it moves the entire top screen up, on explore and NAVI. Actual screen should
   never move, message box should just pop up." So:
   - a tapped box is given the focus here, without the phone's slide, and a slide that comes all the same is put back;
   - on the map, on NAVI's page and in a story the box rises alone, over a page that stays exactly where it is;
   - messages, comments and sheets keep their full height, and what is on them rises, so the newest message stays in sight;
   - it rises at once by the height the keyboard had last time, and is corrected when the phone reports the real height;
   - a tap beside the box closes the keyboard, because the iPhone app from Build 44 has no check mark above it to do that;
   - so does a swipe down on the box, which takes the box back to its place (Ammar, 25 Dec 2026: "you should be able to swipe down the
     chatbar"). At rest the same swipe closes what the chat bar shows (index.html, swipeY).

   Pages read four things set on <html>: --lift (how far a box that rises alone has to go), --kb (the keyboard's height, for the pages
   that rise with it), --vvt (how far the phone slid the page all the same) and data-kbon: "1" while the keyboard is up, "0" while it
   goes down, not there at rest. When it is at rest again the page hears "navikeysdown". The styles are in index.html (the chat bar),
   concierge.js, stories.js, social.js, voice.js and concierge_controls.js. */
(() => {
  'use strict';
  const view = window.visualViewport; if (!view) return;
  const PAGES = '.askbar,#askPanel,.nst-view,.nvs-layer,.nvs-sheet,.nvc-sheet';
  const ALONE = '.askbar,.apform,.nst-foot'; // the boxes that rise alone
  const BARS = '.askbar,.apform,.nv-chips,.nst-foot,.nvs-write,.nvv-bar'; // every bar with a box in it, for a swipe down
  const GAP = 10;          // px between a box that rises alone and the keyboard
  const SWIPE = 16;        // px down before it counts as a swipe
  const PRESS = 400;       // ms a finger rests before it moves the cursor or selects words instead
  const TYPED = /^(?:text|search|email|tel|url|number|password)$/;
  const SHOWN = 80;        // px: anything smaller is a toolbar, not a keyboard
  const SHARE = 0.435;     // of the screen's height: an iPhone's keyboard with its bars, held upright, until this phone has shown its own
  const WAIT = 900;        // ms the phone gets to report its keyboard, before it counts as "a real keyboard is attached"
  const LEAVING = 500;     // ms after leaving a box in which a late report of the keyboard is ignored
  const MOVE = 300;        // ms: the rise itself (.28s in the styles) and a frame
  const KEY = 'atlas.kb';  // [screen width, keyboard height] from last time

  /* A tap on one of these does its own work and leaves the keyboard as it is. */
  const BUSY = 'a,button,input,textarea,select,label,summary,video,audio,[role="button"],[role="tab"],[onclick],[contenteditable],[tabindex]';
  const MAP = '.maplibregl-map'; // moves under the finger by itself
  const STORY = '.nst-ph';       // a story's picture: a tap on it turns to the next one, but not while a reply is being written

  const root = document.documentElement, still = { passive: false };
  const agent = navigator.userAgent || '';
  const iphone = /iP(?:hone|ad|od)/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  let up = 0, slid = 0, openedAt = -1e9, leftAt = -1e9, touchedAt = -1e9, from = null, after = 0, down = 0;

  const now = () => performance.now(); // a finger is timed by its events' own clock, which a busy phone does not slow down
  const isBox = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TYPED.test(el.type || 'text'))) && !el.readOnly && !el.disabled;
  const pageOf = el => (el && el.closest ? el.closest(PAGES) : null);
  /* The box being typed in, when it is on one of these pages. */
  const typing = () => { const el = document.activeElement; return isBox(el) && pageOf(el) ? el : null; };
  /* The box a tap is meant for: the one under the finger, or the one its label or its row belongs to. */
  function boxAt(el) {
    if (isBox(el)) return el;
    const label = el.closest('label'), row = !label && !el.closest(BUSY) && el.closest('.cbrow,.apform');
    const box = label ? label.control : row ? row.querySelector('input,textarea') : null;
    return isBox(box) ? box : null;
  }
  const zoomed = () => view.scale > 1.05;
  const reported = () => Math.max(0, Math.round(innerHeight - view.height));

  function lastTime() {
    try { const [width, height] = JSON.parse(localStorage.getItem(KEY)) || []; if (width === innerWidth && height > SHOWN) return height; } catch (e) {}
    return iphone && innerHeight > innerWidth ? Math.round(innerHeight * SHARE) : 0;
  }
  function remember(height) { try { localStorage.setItem(KEY, JSON.stringify([innerWidth, height])); } catch (e) {} }

  /* How far the box being typed in has to go to sit just over the keyboard, counted from where it rests. */
  function lift() {
    const el = up ? typing() : null, box = el && el.closest(ALONE); if (!box) return 0;
    let foot = box.offsetHeight; for (let n = box; n; n = n.offsetParent) foot += n.offsetTop; // these leave out how far it has risen
    if (box.closest('.nst-foot')) foot -= parseFloat(getComputedStyle(box).paddingBottom) || 0; // room for the phone's home bar, not part of the box
    return Math.max(0, Math.round(up - slid - (innerHeight - foot) + GAP));
  }

  function write() {
    root.style.setProperty('--lift', lift() + 'px');
    root.style.setProperty('--kb', Math.max(0, up - slid) + 'px');
    root.style.setProperty('--vvt', slid + 'px');
    if (up) { clearTimeout(down); root.dataset.kbon = '1'; }
    else if (root.dataset.kbon === '1') {
      root.dataset.kbon = '0'; clearTimeout(down);
      down = setTimeout(() => { delete root.dataset.kbon; document.dispatchEvent(new Event('navikeysdown')); }, MOVE);
    }
  }

  /* Messages that were at the newest one stay there while their page gets shorter or taller. */
  function keepNewest() {
    const page = pageOf(typing()) || document.querySelector('.nvs-layer'), list = page && page.querySelector('.nvs-msgs');
    if (!list || list.scrollTop < 1 || list.scrollHeight - list.scrollTop - list.clientHeight > 24) return;
    const end = now() + MOVE, step = () => { list.scrollTop = list.scrollHeight; if (now() < end) requestAnimationFrame(step); };
    step();
  }

  /* A box inside a scrolling part of the page (a form in an answer, a day's plan) is brought above the keyboard by that part alone. */
  function showBox() {
    const el = typing(); if (!el || !up || el.closest(ALONE)) return;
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

  /* A swipe down on the bar that holds the box: true once it has closed the keyboard. A bar scrolled down goes back to its top first. */
  function swipedDown(e) {
    const box = typing(), t = e.touches[0], bar = from && box && e.target.closest(BARS); if (!bar || e.touches.length > 1 || pageOf(bar) !== pageOf(box)) return false;
    const across = Math.abs(t.clientX - from.x), dy = t.clientY - from.y;
    if (!from.moved && Math.max(across, Math.abs(dy)) > 5) { from.moved = true; from.pressed = e.timeStamp - from.at > PRESS; }
    if (from.pressed || dy < SWIPE || dy < across * 1.5) return false;
    for (let n = e.target; n && n !== bar.parentElement; n = n.parentElement) if (n.scrollTop > 0) return false;
    from = null; box.blur(); return true;
  }

  /* While the keyboard is up an iPhone lets a finger drag the whole screen about. Only the parts that scroll, and the map, may move. */
  function hold(e) {
    if (swipedDown(e)) { if (e.cancelable) e.preventDefault(); return; }
    if (e.touches.length > 1 || !e.cancelable || e.target.closest(MAP)) return;
    for (let n = e.target; n && n !== document.body; n = n.parentElement) {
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
     else, such as one in a form, needs that slide to be seen, so there it stays. */
  function unslide() {
    if (zoomed()) return;
    if (view.offsetTop >= 1 && (typing() ? up : !isBox(document.activeElement))) scrollTo(0, 0);
    requestAnimationFrame(() => { const by = up && view.offsetTop >= 1 ? Math.round(view.offsetTop) : 0; if (by !== slid) { slid = by; write(); } });
  }

  document.addEventListener('touchstart', e => { const t = e.touches[0]; touchedAt = now(); from = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null; }, { passive: true, capture: true });
  document.addEventListener('touchend', e => {
    touchedAt = now();
    const el = e.target, end = e.changedTouches[0], start = from; from = null;
    if (!start || !end || Math.abs(end.clientX - start.x) > 10 || Math.abs(end.clientY - start.y) > 10 || e.timeStamp - start.at > PRESS) return; // a drag, or a long press for Paste
    const box = boxAt(el), now_ = typing();
    const story = el.closest(STORY);
    if (up && now_ && !box && (!el.closest(BUSY) || el.closest(MAP) || story)) { now_.blur(); if (story && e.cancelable) e.preventDefault(); return; }
    if (!iphone || !box || !pageOf(box) || !e.cancelable) return;
    if (up && box === now_) { if (box !== el) e.preventDefault(); return; } // already typing: a tap in it places the cursor, one beside it changes nothing
    if (box === document.activeElement) box.blur(); // selected, but without a keyboard
    e.preventDefault();
    box.focus({ preventScroll: true });
  }, still);

  document.addEventListener('focusin', e => {
    if (!isBox(e.target) || !pageOf(e.target)) return;
    if (up || now() - touchedAt > 1000) { write(); clearTimeout(after); after = setTimeout(showBox, MOVE); return; } // no tap: a page that opened with its box selected shows no keyboard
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
