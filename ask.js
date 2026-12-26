/* One question before something that can't be undone, or one line to type, in the page's own box.
   The browser's confirm() and prompt() are silent in the iPhone app: its web view answers "no" without showing anything, so Delete my
   account, Clear history, Forget everything and Rename or Remove a plan did nothing there (found 26 December 2026). Never use them.
     await NAVI_ASK.yes('Remove this plan?', 'Remove')          true or false
     await NAVI_ASK.text('Rename this plan', p.title, 'Save')   the words, or null when it was closed
   Closing the box, Escape and a tap beside it all mean no. The box stands in the upper half, clear of the keyboard. */
(function () {
  'use strict';
  const css = `
  .nvask{position:fixed;inset:0;z-index:2147483000;display:flex;justify-content:center;align-items:flex-start;padding:max(18vh,calc(env(safe-area-inset-top) + 24px)) 20px 20px;background:rgba(0,0,0,.6)}
  .nvask form{width:100%;max-width:380px;max-height:70vh;overflow:auto;padding:20px;border-radius:20px;border:1px solid var(--line-2,#2a2c33);background:#111216;color:#fff;box-shadow:0 18px 50px rgba(0,0,0,.45);font:500 16px/1.45 Inter,system-ui,sans-serif}
  .nvask p{margin:0;font-weight:600}
  .nvask input{width:100%;box-sizing:border-box;margin-top:14px;padding:12px 14px;border-radius:12px;border:1px solid #2a2c33;background:#1b1c22;color:#fff;font:500 16px Inter,system-ui,sans-serif;outline:none}
  .nvask input:focus{border-color:#ff1238}
  .nvask div{display:flex;gap:10px;margin-top:18px}
  .nvask button{flex:1;min-height:46px;border-radius:999px;border:1px solid #2a2c33;background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}
  .nvask button[type=submit]{background:#ff1238;border-color:#ff1238;color:#fff}
  .nvask button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
  html[data-theme=light] .nvask form{background:#fff;color:#111216;border-color:#e4e5ea}
  html[data-theme=light] .nvask input{background:#f4f4f7;color:#111216;border-color:#d6d7dd}
  html[data-theme=light] .nvask button:not([type=submit]){border-color:#d6d7dd}`;
  let styled = false, open = null;
  function box(words, value, yes) {
    if (open) open(null); // one question at a time: the older one is answered no
    if (!styled) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); styled = true; }
    const typed = value != null, before = document.activeElement;
    const el = document.createElement('div'); el.className = 'nvask';
    el.setAttribute('role', typed ? 'dialog' : 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', words);
    const form = document.createElement('form'), p = document.createElement('p'), row = document.createElement('div');
    p.textContent = words; form.appendChild(p);
    const input = typed ? document.createElement('input') : null;
    if (input) { input.type = 'text'; input.value = value; input.setAttribute('aria-label', words); form.appendChild(input); }
    const no = document.createElement('button'), ok = document.createElement('button');
    no.type = 'button'; no.textContent = 'Cancel'; ok.type = 'submit'; ok.textContent = yes;
    row.appendChild(no); row.appendChild(ok); form.appendChild(row); el.appendChild(form);
    return new Promise(done => {
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); return; }
        if (e.key !== 'Tab') return; // the keyboard stays inside the box
        const stops = [input, no, ok].filter(Boolean), at = stops.indexOf(document.activeElement);
        e.preventDefault(); stops[(at + (e.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
      };
      const end = answer => {
        if (open !== end) return; open = null;
        document.removeEventListener('keydown', key, true); el.remove();
        try { if (before && before.focus) before.focus({ preventScroll: true }); } catch (e) {}
        done(answer);
      };
      open = end;
      form.addEventListener('submit', e => { e.preventDefault(); end(input ? input.value : true); });
      no.addEventListener('click', () => end(null));
      el.addEventListener('click', e => { e.stopPropagation(); if (e.target === el) end(null); });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(el);
      // a question that deletes something starts on Cancel, so Return can't say yes by accident
      const first = input || no; first.focus({ preventScroll: true }); if (input && input.select) input.select();
    });
  }
  window.NAVI_ASK = {
    yes: (words, yes) => box(words, null, yes || 'Yes').then(a => a === true),
    text: (words, value, yes) => box(words, String(value == null ? '' : value), yes || 'Save'),
  };
})();
