/* The NAVI answer's controls (Ammar's order, 29 Nov 2026). Only the concierge's controls change; the map, its pins, listings,
   Metro, UV, search, satellite and the animations stay as they are (build 36's design is final).
   1. Share points up and opens LETSNAVI's share selector:
      - Friends: the answer (or plan) goes to friends in Messages. LETSNAVI's messages hold text, a photo, a moment, a place or a
        profile, with no answer or plan card, so it goes as one text message: the question, the start of the reply, the places and a
        link that opens the question on the map (POST /api/conversations, then POST /api/conversations/{id}/messages).
      - Poll: a story poll that copies the listing card, with "Your question" and "Answers". Story polls are on hold until the backend
        serves and checks them, and there is no poll endpoint, so nothing is posted: Post to story stays off and says so, and Save draft
        keeps the poll in this browser only.
      - Other: the phone's own share sheet (navigator.share); where there is none, or it is refused, the words and link are copied,
        or shown in a sheet with a Copy button. Not yet checked inside iPhone Build 40, whose shell has no share message.
   2. Copy sits at the end of the answer's text, not in the row of buttons.
   3. + replaces the three dots: Add to plan adds the answer's places to the newest NAVI plan; New plan starts a plan from them in a new
      conversation, where NAVI asks "What else do you want to do?". The plans are kept in this browser, like My plans, and are listed
      under My plans (the calendar). The rules are concierge_controls_core.js (tested in tools/concierge_controls.test.mjs).
   4. History keeps its button and opens a left drawer, as the Claude app does, with New chat in the middle, between the title and the
      conversations, and the conversations by day. The conversations are the ones the page already keeps (index.html sessions).
   Every sheet, menu and drawer comes in with the app's popup motion; a card in a sheet plays its place's mood animation (scenes3d.js),
   as listing cards do on the map. Light and dark, phone width and desktop. Loaded after concierge.js; uses the page's globals. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const K=window.NAVI_CTRL_CORE;if(!K||!$('apLog'))return;
const store=(()=>{try{const s=window.localStorage;s.getItem('x');return s;}catch(e){return {getItem:()=>null,setItem:()=>{throw new Error('blocked');}};}})();
const RM=typeof REDUCED!=='undefined'?REDUCED:matchMedia('(prefers-reduced-motion: reduce)').matches;
const say=t=>{try{if(typeof toast==='function')toast(t);}catch(e){}};
const signedIn=()=>{try{return localStorage.getItem('atlas.signedin')==='1';}catch(e){return false;}};
const needSignIn=()=>{try{window.NAVI_SOCIAL&&NAVI_SOCIAL.needSignIn?NAVI_SOCIAL.needSignIn():window.NAVI_API&&NAVI_API.signin&&NAVI_API.signin();}catch(e){}};
const cityName=m=>{try{return m?title(nice(m)):'';}catch(e){return m||'';}};
const glyph=c=>{try{return c?catGlyph(c):'';}catch(e){return '';}};
const groupOfC=c=>{try{return groupOf(c||'');}catch(e){return 'other';}};
/* Where this page keeps things: the iPhone shell says it is the app (injected_js.dart sets window.LetsNaviApp); elsewhere a browser. */
const inApp=()=>!!(window.LetsNaviApp&&typeof window.LetsNaviApp==='object');
const keptWhere=()=>inApp()?'in the app on this phone':'in this browser';

/* ---------------------------------------------------------------- style: the concierge's tokens, outside #askPanel too */
const css=`
.nvc{--nvc-bg:#0d0d10;--nvc-sf:#131316;--nvc-sf2:#1a1a1f;--nvc-ln:rgba(255,255,255,.14);--nvc-tx:#F4F4F6;--nvc-mu:#A3A5AE;--nvc-red:#FF1238;--nvc-redt:#FF1238;--nvc-redbg:rgba(255,18,56,.14);color:var(--nvc-tx);font-family:var(--mono)}
html[data-theme=light] .nvc{--nvc-bg:#ffffff;--nvc-sf:#f6f6f8;--nvc-sf2:#eeeef1;--nvc-ln:rgba(17,18,22,.12);--nvc-tx:#111216;--nvc-mu:#5F616C;--nvc-redt:#D60F2F;--nvc-redbg:rgba(255,18,56,.10)}
.nvc [hidden]{display:none !important}
.nvc svg.i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.nvc-scrim{position:fixed;inset:0;z-index:74;background:rgba(0,0,0,.45);animation:nvc-fade .2s ease-out}
html[data-theme=light] .nvc-scrim{background:rgba(17,18,22,.28)}
@keyframes nvc-fade{from{opacity:0}to{opacity:1}}
/* a sheet, as the app's other sheets come up (social.js nvs-up) */
.nvc-sheet{position:fixed;left:0;right:0;bottom:0;z-index:75;margin:0 auto;width:100%;max-width:520px;max-height:88vh;transition:padding-bottom .28s cubic-bezier(.38,.7,.125,1);display:flex;flex-direction:column;box-sizing:border-box;
  background:var(--nvc-bg);border:1px solid var(--nvc-ln);border-bottom:0;border-radius:22px 20px 0 0;box-shadow:0 -18px 50px rgba(0,0,0,.45);padding-bottom:max(var(--ln-bottom,0px),var(--kb,0px));animation:nvc-up .24s cubic-bezier(.2,.7,.2,1);overscroll-behavior:contain}
@keyframes nvc-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.nvc-hd{flex:none;display:flex;align-items:center;gap:8px;min-height:56px;padding:0 4px 0 16px;border-bottom:1px solid var(--nvc-ln)}
.nvc-hd h2{flex:1;margin:0;font:700 17px/1.2 var(--mono);letter-spacing:-.02em;color:var(--nvc-tx)}
.nvc-x,.nvc-back{width:44px;height:44px;display:grid;place-items:center;padding:0;border:0;border-radius:999px;background:transparent;color:var(--nvc-tx);cursor:pointer}
.nvc-x:active,.nvc-back:active{background:var(--nvc-sf2)}
.nvc-body{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:12px 16px 16px}
.nvc-lab{display:block;margin:16px 0 8px;font-family:var(--pixel);font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--nvc-mu)}
.nvc-note{margin:12px 0 0;font-size:13px;line-height:1.45;color:var(--nvc-mu)}
.nvc-note.err{color:var(--nvc-redt)}
.nvc-note[hidden]{display:none}
/* the card a share is about, with its place's mood animation */
.nvc-card{position:relative;border:1px solid var(--nvc-ln);border-radius:22px;background:var(--nvc-sf);overflow:hidden}
.nvc-scene{display:block;width:100%;height:112px;background:linear-gradient(180deg,transparent,var(--nvc-redbg))}
.nvc-ph{display:block;width:100%;height:112px;object-fit:cover;background:var(--nvc-sf2)}
.nvc-ph+.nvc-scene{position:absolute;left:0;top:0;background:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.35))}
.nvc-cb{padding:12px 16px}
.nvc-kind{font-size:13px;color:var(--nvc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvc-kind .cg{color:var(--cf);margin-right:4px;font-size:13px}
.nvc-name{margin-top:4px;font-size:17px;font-weight:700;letter-spacing:-.02em;line-height:1.25;overflow-wrap:anywhere}
.nvc-meta{margin-top:4px;font-size:13px;color:var(--nvc-mu);line-height:1.4}
.nvc-meta .st{color:var(--nvc-red)}
/* the share selector's three ways */
.nvc-ways{display:flex;flex-direction:column;margin-top:12px;border:1px solid var(--nvc-ln);border-radius:22px;overflow:hidden}
.nvc-way{display:grid;grid-template-columns:44px 1fr auto;column-gap:12px;align-items:center;min-height:64px;padding:8px 16px;border:0;border-top:1px solid var(--nvc-ln);background:var(--nvc-sf);color:var(--nvc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
.nvc-way:first-child{border-top:0}
.nvc-way:active{background:var(--nvc-sf2)}
.nvc-way .ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--nvc-redbg);color:var(--nvc-redt)}
.nvc-way b{display:block;font-size:15px;font-weight:600}
.nvc-way small{display:block;margin-top:2px;font-size:13px;color:var(--nvc-mu)}
.nvc-way .nvc-tag{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--nvc-mu);border:1px solid var(--nvc-ln);border-radius:999px;padding:2px 8px}
/* inputs: 16px, so the phone never zooms */
.nvc-in{width:100%;box-sizing:border-box;height:48px;padding:0 16px;border:1px solid var(--nvc-ln);border-radius:12px;background:var(--nvc-sf);color:var(--nvc-tx);font:400 16px/1.2 var(--mono);outline:0;-webkit-appearance:none;appearance:none}
.nvc-in:focus{border-color:var(--nvc-red)}
.nvc-in::placeholder{color:var(--nvc-mu)}
.nvc-ans{display:flex;gap:8px;align-items:center;margin-top:8px}
.nvc-ans .nvc-in{flex:1;min-width:0}
.nvc-ans .nvc-x{flex:none;color:var(--nvc-mu)}
.nvc-btn{height:44px;padding:0 16px;border:1px solid var(--nvc-ln);border-radius:999px;background:transparent;color:var(--nvc-tx);font:600 13px/1 var(--mono);display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;cursor:pointer}
.nvc-btn.main{border:1.5px solid var(--nvc-red)}
.nvc-btn.fill{border:0;background:var(--nvc-red);color:#fff}
.nvc-btn:disabled{opacity:.45;cursor:default}
.nvc-btn:active:not(:disabled){background:var(--nvc-sf2)}
.nvc-btn.fill:active:not(:disabled){background:#D60F2F}
.nvc-add{margin-top:8px}
.nvc-foot{flex:none;display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--nvc-ln)}
.nvc-foot .nvc-btn{flex:1}
.nvc-foot.nvc-solo{border:0;padding:4px 0 8px}
.nvc-copytext{display:block;width:100%;box-sizing:border-box;min-height:140px;margin-top:12px;padding:12px 16px;border:1px solid var(--nvc-ln);border-radius:12px;background:var(--nvc-sf);color:var(--nvc-tx);font:400 16px/1.45 var(--mono);resize:none;outline:0;-webkit-appearance:none;appearance:none}
.nvc-copytext:focus{border-color:var(--nvc-red)}
/* friends */
.nvc-row{display:grid;grid-template-columns:40px 1fr auto;column-gap:12px;align-items:center;min-height:60px;border-bottom:1px solid var(--nvc-ln)}
.nvc-row:last-child{border-bottom:0}
.nvc-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:var(--nvc-red);color:#fff;font:700 15px/1 var(--mono)}
.nvc-av img{width:100%;height:100%;object-fit:cover}
.nvc-row b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvc-row small{display:block;font-size:13px;color:var(--nvc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvc-row .nvc-btn[aria-pressed=true]{border-color:var(--nvc-ln);color:var(--nvc-mu)}
.nvc-empty{padding:24px 8px;text-align:center;font-size:15px;line-height:1.5;color:var(--nvc-mu)}
.nvc-empty b{display:block;margin-bottom:4px;color:var(--nvc-tx)}
/* the + menu, over its button */
.nvc-menu{position:fixed;z-index:75;min-width:232px;max-width:calc(100vw - 32px);padding:4px;border:1px solid var(--nvc-ln);border-radius:22px;background:var(--nvc-bg);box-shadow:0 18px 50px rgba(0,0,0,.45);transform-origin:var(--nvc-o,left bottom);animation:nvc-pop .18s cubic-bezier(.2,.7,.2,1)}
@keyframes nvc-pop{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:none}}
.nvc-menu button{width:100%;display:grid;grid-template-columns:20px 1fr;column-gap:12px;align-items:center;min-height:52px;padding:8px 12px;border:0;border-radius:16px;background:transparent;color:var(--nvc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
.nvc-menu button:active{background:var(--nvc-sf2)}
.nvc-menu button svg{grid-row:1/3;color:var(--nvc-redt)}
.nvc-menu b{font-size:15px;font-weight:600}
.nvc-menu small{font-size:13px;color:var(--nvc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* History: a drawer from the left, as the Claude app's */
.nvc-drawer{position:fixed;left:0;top:0;bottom:0;z-index:75;width:min(86vw,320px);display:flex;flex-direction:column;box-sizing:border-box;background:var(--nvc-bg);border-right:1px solid var(--nvc-ln);border-radius:0 20px 20px 0;
  box-shadow:18px 0 50px rgba(0,0,0,.45);padding:var(--ln-top,0px) 0 var(--ln-bottom,0px);animation:nvc-in .25s cubic-bezier(.2,.7,.2,1)}
@keyframes nvc-in{from{transform:translateX(-100%)}to{transform:none}}
.nvc-drawer.out{transform:translateX(-100%);transition:transform .2s ease-in}
.nvc-scrim.out{opacity:0;transition:opacity .2s ease-in}
.nvc-new{flex:none;display:flex;justify-content:center;padding:16px}
.nvc-new .nvc-btn{min-width:160px;height:44px;font-size:15px}
.nvc-list{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:0 8px 16px;border-top:1px solid var(--nvc-ln)}
.nvc-day{padding:16px 8px 4px;font-family:var(--pixel);font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--nvc-mu)}
.nvc-conv{position:relative;width:100%;display:block;min-height:52px;padding:8px 12px;border:0;border-radius:12px;background:transparent;color:var(--nvc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
.nvc-conv:active{background:var(--nvc-sf2)}
.nvc-conv[aria-current=true]{background:var(--nvc-sf)}
.nvc-conv[aria-current=true]::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:999px;background:var(--nvc-red)}
.nvc-conv b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvc-conv small{display:block;margin-top:2px;font-size:13px;color:var(--nvc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* in the conversation: Copy at the end of the answer's text, and a NAVI plan */
#askPanel .aplog .navi .txt .nvc-copy{position:relative;display:inline-grid;place-items:center;width:32px;height:32px;margin:-8px 0 -10px 4px;padding:0;vertical-align:middle;border:0;border-radius:999px;background:transparent;color:var(--cc-mu,#A3A5AE);cursor:pointer}
#askPanel .aplog .navi .txt .nvc-copy::after{content:"";position:absolute;inset:-6px}
#askPanel .aplog .navi .txt .nvc-copy svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#askPanel .aplog .navi .txt .nvc-copy:active{background:var(--cc-sf2,#131316);color:var(--cc-tx,#F4F4F6)}
#askPanel .aplog .navi .acts [data-act=plus][hidden]{display:none}
#askPanel .aplog .navi .acts [data-act=plus][aria-expanded=true]{border-color:var(--cc-red,#FF1238) !important;color:var(--cc-redt,#FF1238)}
#askPanel .aplog .nvc-planbox .acts{animation:none}
/* one Share on a NAVI plan: the share selector below it, not the plan link button moments_more.js adds to plan cards */
#askPanel .aplog .nvc-planbox .cc-plan .nvm-share{display:none}
@media (prefers-reduced-motion:reduce){.nvc-sheet,.nvc-scrim,.nvc-menu,.nvc-drawer{animation:none}.nvc-sheet{transition:none}.nvc-drawer.out,.nvc-scrim.out{transition:none}}
`;

/* ---------------------------------------------------------------- icons */
const sv=d=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I={
  x:sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  back:sv('<path d="M15 18l-6-6 6-6"/>'),
  share:sv('<path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/>'),
  friends:sv('<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5M11 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5"/>'),
  poll:sv('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 12.5h5M8 16h6.5"/>'),
  copy:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  plus:sv('<path d="M12 5v14M5 12h14"/>'),
  add:sv('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4M12 13v5M9.5 15.5h5"/>'),
  fresh:sv('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
  map:sv('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>'),
};

/* ---------------------------------------------------------------- what an answer holds */
/* The place a card stands for, read back from the card (concierge.js placeOf), so an answer opened from history still works. */
function placeOf(el){
  let p=null;
  if(el.dataset.pid!=null&&el.dataset.pid!==''&&window.NAVI_PID){const f=NAVI_PID[+el.dataset.pid];p=f&&f.properties;}
  if(!p&&el.dataset.db&&window.NAVI_DBPINS){try{p=NAVI_DBPINS.get(el.dataset.db);}catch(e){}}
  if(!p&&el.dataset.p){try{p=JSON.parse(el.dataset.p);}catch(e){}}
  const xy=(el.dataset.xy||'').split(',').map(Number),name=el.dataset.name||(p&&(p.t||p.n))||'';
  return name?{p,xy:xy.length===2&&isFinite(xy[0])&&isFinite(xy[1])?xy:null,name}:null;
}
function entryOf(x){
  let e={name:x.name};
  if(x.p&&typeof savedEntry==='function'){try{e={...savedEntry(x.p,x.xy,x.name)};}catch(err){}}
  if(x.xy)e.xy=x.xy;if(!e.m&&x.p&&x.p.m)e.m=x.p.m;
  // the listing card's own kind ("Bar & grill"), not only its broad group ("Food and Drink")
  if(x.line)e.k=x.line.split(' · ')[0];
  return K.stopOf(e);
}
/* The answer's places, in the order it shows them, once each. */
function placesIn(box){
  const out=[];
  box.querySelectorAll('[data-xy][data-name]').forEach(el=>{
    if(el.closest('.cc-booked'))return;const x=placeOf(el);if(!x||out.some(o=>o.name.toLowerCase()===x.name.toLowerCase()))return;
    // the kind line in words only: its category icon (an icon-font character) is drawn again from the category
    let kind=el.querySelector('.cc-kind,small');if(kind){kind=kind.cloneNode(true);kind.querySelectorAll('.cg').forEach(n=>n.remove());}
    const tm=el.querySelector('.tm:not(.n)');
    const img=el.querySelector('.cc-ph img,.th img');
    out.push({...x,el,line:kind?kind.textContent.replace(/\s+/g,' ').trim():'',time:tm?tm.textContent.trim():'',img:img?img.getAttribute('src'):'',
      meta:(el.querySelector('.cc-meta')||{}).innerHTML||''});
  });
  return out;
}
const replyOf=box=>{const t=box.querySelector('.txt');return t?t.textContent.replace(/\s+/g,' ').trim():'';};
const baseUrl=()=>location.origin+location.pathname;
/* What a share is about: an answer, a plan NAVI drew in an answer, or one of NAVI's own plans. */
function subjectOf(box){
  const id=box.dataset.nvcPlan;
  if(id){const pl=K.readPlans(store).find(p=>p.id===id);if(pl)return planSubject(pl);}
  const q=box.dataset.q||'',places=placesIn(box),isPlan=!!box.querySelector('.cc-plan');
  return {kind:isPlan?'plan':'answer',q,title:isPlan?q:'',reply:replyOf(box),places,url:K.shareUrl(baseUrl(),q)};
}
function planSubject(pl){
  const q=pl.stops.map(s=>s.name).join(', ');
  return {kind:'plan',q:'',title:pl.title,reply:'',places:pl.stops.map(s=>({name:s.name,line:K.stopLine(s,cityName(s.m)),p:null,xy:s.xy})),
    url:K.shareUrl(baseUrl(),'Plan my day: '+q),plan:pl};
}
const textOf=s=>K.shareText({kind:s.kind,q:s.q,title:s.title,reply:s.reply,places:s.places,url:s.url});

/* ---------------------------------------------------------------- the mood animation in a card (scenes3d.js, the map's own kit)
   The scene is drawn through a small stand-in for the map's camera, so the same figures play in the card as beside a pin. */
const BY_GROUP={food:'happy',shop:'shopping',night:'party',out:'park',arts:'quiet',other:'chill'};
function sceneFor(p){
  const S3=window.NAVI_SCENES3D;if(!S3||!p)return null;let s=null;
  try{if(window.NAVI_SCENES)s=NAVI_SCENES.sceneOf(p,p._d||{});}catch(e){}
  if(!s||!S3.kinds.includes(s.k))s={k:BY_GROUP[groupOfC(p.k||p.c)]||'happy'};
  return s;
}
function playScene(cv,p){
  const S3=window.NAVI_SCENES3D,scene=sceneFor(p);if(!S3||!scene){cv.remove();return;}
  const c=cv.getContext('2d'),t0=performance.now();let k=4;
  const frame=t=>{
    if(!cv.isConnected)return;
    const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h){requestAnimationFrame(frame);return;}
    if(cv.width!==Math.round(w*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
    c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
    const cam={getZoom:()=>16.8,project:([x,y])=>({x:w/2+x*111320*k,y:h*0.8-y*111320*k*0.45})};
    try{S3.draw(c,cam,[0,0],scene,(t-t0)/1000,1);}catch(e){cv.remove();return;}
    const reach=S3.reach?S3.reach():12;k=Math.max(1.5,Math.min(6,(w/2-24)/Math.max(6,reach-3)));
    if(!RM)requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
/* The card a sheet is about: the answer's first place as the map's listing card shows it, its photo and its mood animation. */
function cardHTML(s,first){
  const x=first||s.places[0];
  if(!x)return `<div class="nvc-card"><div class="nvc-cb"><div class="nvc-kind">${s.kind==='plan'?'Plan':'NAVI'}</div><div class="nvc-name">${E(s.title||s.q||'NAVI’s answer')}</div></div></div>`;
  const more=s.places.length-1,sub=s.kind==='plan'?`${s.places.length} stop${s.places.length===1?'':'s'}${s.title?' · '+s.title:''}`:(more>0?`and ${more} more in this answer`:'');
  return `<div class="nvc-card">${x.img?`<img class="nvc-ph" src="${E(x.img)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<canvas class="nvc-scene" aria-hidden="true"></canvas>
    <div class="nvc-cb"><div class="nvc-kind">${x.p?glyph(x.p.k||x.p.c):''}${E(x.line||(x.p&&x.p.c)||'')}</div><div class="nvc-name">${E(x.name)}</div>${x.meta?`<div class="nvc-meta">${x.meta}</div>`:''}${sub?`<div class="nvc-meta">${E(sub)}</div>`:''}</div></div>`;
}
function startScenes(el,s){const cv=el.querySelector('.nvc-scene');if(!cv)return;const x=s.places[0];playScene(cv,x&&(x.p||{n:x.name,c:(x.line||'').split(' · ')[0]}));}

/* ---------------------------------------------------------------- keyboard: Tab stays inside an open sheet or the drawer */
const FOCUSABLE='button:not([disabled]),input:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';
function trapTab(e,el){
  if(e.key!=='Tab')return;
  const f=[...el.querySelectorAll(FOCUSABLE)].filter(n=>!n.closest('[hidden]')&&n.getClientRects().length);
  if(!f.length){e.preventDefault();return;}
  const a=f[0],z=f[f.length-1],at=document.activeElement;
  if(!el.contains(at)){e.preventDefault();(e.shiftKey?z:a).focus();}
  else if(e.shiftKey&&at===a){e.preventDefault();z.focus();}
  else if(!e.shiftKey&&at===z){e.preventDefault();a.focus();}
}

/* ---------------------------------------------------------------- a sheet, as the app's others */
let open=null;
function closeOpen(){if(open){const o=open;open=null;o.close(true);}}
function sheet(titleText,{back}={}){
  closeOpen();
  const was=document.activeElement;
  const scrim=document.createElement('div');scrim.className='nvc nvc-scrim';
  const el=document.createElement('div');el.className='nvc nvc-sheet';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',titleText);
  el.innerHTML=`<div class="nvc-hd">${back?`<button type="button" class="nvc-back" data-back aria-label="Back">${I.back}</button>`:''}<h2>${E(titleText)}</h2><button type="button" class="nvc-x" data-x aria-label="Close">${I.x}</button></div><div class="nvc-body"></div>`;
  const key=e=>{if(e.key==='Escape'){e.stopPropagation();close();}else trapTab(e,el);};
  function close(quiet){scrim.remove();el.remove();document.removeEventListener('keydown',key,true);if(open&&open.el===el)open=null;if(!quiet&&was&&was.focus&&was.isConnected)try{was.focus({preventScroll:true});}catch(e){}}
  scrim.addEventListener('click',()=>close());el.querySelector('[data-x]').addEventListener('click',()=>close());
  if(back)el.querySelector('[data-back]').addEventListener('click',()=>{close(true);back();});
  document.addEventListener('keydown',key,true);
  document.body.append(scrim,el);open={el,close};
  setTimeout(()=>{const f=el.querySelector('[data-x]');f&&f.focus({preventScroll:true});},30);
  return {el,body:el.querySelector('.nvc-body'),close};
}

/* ---------------------------------------------------------------- 1. Share: Friends, Poll, Other */
function share(box){
  const s=subjectOf(box);
  const S=sheet('Share');
  S.body.innerHTML=cardHTML(s)+`<div class="nvc-ways">
    <button type="button" class="nvc-way" data-way="friends"><span class="ic">${I.friends}</span><span><b>Friends</b><small>Send ${s.kind==='plan'?'the plan':'the answer'} in Messages</small></span></button>
    <button type="button" class="nvc-way" data-way="poll"><span class="ic">${I.poll}</span><span><b>Poll</b><small>Ask your story to pick</small></span><span class="nvc-tag">Draft</span></button>
    <button type="button" class="nvc-way" data-way="other"><span class="ic">${I.share}</span><span><b>Other</b><small>Messages, Mail and more</small></span></button></div>`;
  startScenes(S.body,s);
  S.body.querySelector('.nvc-ways').addEventListener('click',e=>{
    const w=e.target.closest('[data-way]');if(!w)return;
    if(w.dataset.way==='friends'){S.close(true);friends(s,()=>share(box));}
    else if(w.dataset.way==='poll'){S.close(true);poll(s,()=>share(box));}
    else{S.close(true);other(s);}
  });
}
/* Other: the phone's own share sheet.
   - A later iPhone shell that lists 'share' in window.LetsNaviApp.can gets the words and link over its bridge and opens the iOS
     share sheet itself. Build 40 lists no 'share' (61eaa750 injected_js.dart / bridge.dart), so this never runs there.
   - Otherwise navigator.share, called straight from the tap, because a share sheet needs the tap. iPhone Build 40 has not been
     checked on a device: if its web view has no navigator.share, or refuses it, the copy sheet below opens instead.
   - Copy: copied at once where the tap still allows it; where it does not, a sheet shows the words with a Copy button, so the
     person's own tap copies them. A cancelled share sheet does nothing. */
function nativeShare(payload){
  try{const A=window.LetsNaviApp,N=window.LetsNaviNative;
    if(A&&Array.isArray(A.can)&&A.can.includes('share')&&N&&N.postMessage){N.postMessage(JSON.stringify({type:'share',...payload}));return true;}}catch(e){}
  return false;
}
function copyNow(text){
  // the old way first: it works inside the tap in web views where the clipboard API is missing or refused
  try{const t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:-9999px;top:0;opacity:0;font-size:16px';
    document.body.appendChild(t);t.select();t.setSelectionRange(0,text.length);const ok=document.execCommand&&document.execCommand('copy');t.remove();if(ok)return Promise.resolve(true);}catch(e){}
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text).then(()=>true,()=>false);
  return Promise.resolve(false);
}
function other(s){
  const text=textOf(s),words=text.endsWith(s.url)?text.slice(0,-s.url.length).trim():text;
  const title=s.kind==='plan'?'My plan on LETSNAVI':'NAVI on LETSNAVI';
  if(nativeShare({title,text:words,url:s.url}))return;
  if(navigator.share){
    let p;try{p=navigator.share({title,text:words,url:s.url});}catch(e){copySheet(s,text);return;}
    Promise.resolve(p).catch(e=>{if(!e||e.name!=='AbortError')copySheet(s,text);});
    return;
  }
  copyNow(text).then(ok=>{if(ok)say('Copied. Paste it anywhere.');else copySheet(s,text);});
}
function copySheet(s,text){
  const S=sheet('Share');
  S.body.innerHTML=`${cardHTML(s)}<p class="nvc-note">This phone did not open its share sheet. Copy the words and the link, then paste them anywhere.</p>
    <textarea class="nvc-copytext" readonly aria-label="The words and link to share">${E(text)}</textarea>`;
  S.el.querySelector('.nvc-body').insertAdjacentHTML('afterend',`<div class="nvc-foot"><button type="button" class="nvc-btn fill" data-copy>${I.copy.replace('<svg ','<svg class="i" ')}Copy</button></div>`);
  startScenes(S.body,s);
  const ta=S.body.querySelector('textarea');
  S.el.querySelector('[data-copy]').addEventListener('click',()=>copyNow(text).then(ok=>{
    if(ok){S.close();say('Copied. Paste it anywhere.');}
    else{ta.focus();ta.select();ta.setSelectionRange(0,text.length);say('Copy is blocked here. The words are selected: copy them from the menu.');}
  }));
}

/* Friends: your friends (GET /api/friends), each with Send. One text message per friend; nothing is sent until Send is tapped. */
async function api(path,opts={}){
  try{const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...opts,headers:{'Content-Type':'application/json',...(opts.headers||{})}});
    let j=null;try{j=await r.json();}catch(e){}return {status:r.status,j};}catch(e){return {status:0,j:null};}
}
const detail=(r,f)=>{const d=r&&r.j&&r.j.detail;return typeof d==='string'?d:(d&&d.message)||f;};
async function sendTo(person,text){
  const c=await api('/api/conversations',{method:'POST',body:JSON.stringify({user_id:person.id})});
  if(!((c.status===201||c.status===200)&&c.j&&c.j.id))return {ok:false,why:c.status===401?'Sign in to send.':c.status===409?'Choose a username first.':c.status===404?'You cannot message this person.':detail(c,'That did not send. Try again.')};
  const m=await api(`/api/conversations/${encodeURIComponent(c.j.id)}/messages`,{method:'POST',body:JSON.stringify({text})});
  if(m.status===201)return {ok:true};
  return {ok:false,why:m.status===429?'Too many messages this hour. Wait and try again.':m.status===422?detail(m,'That message cannot be sent.'):m.status===404?'You cannot message this person.':'That did not send. Try again.'};
}
function friends(s,back){
  const S=sheet('Send to friends',{back});
  if(!signedIn()){S.body.innerHTML=`<div class="nvc-empty"><b>Sign in to send to friends</b>Your friends and messages are part of your LETSNAVI account.</div><div class="nvc-foot nvc-solo"><button type="button" class="nvc-btn fill" data-in>Sign in</button></div>`;
    S.body.querySelector('[data-in]').addEventListener('click',()=>{S.close(true);needSignIn();});return;}
  const text=textOf(s);
  S.body.innerHTML=`${cardHTML(s)}<label class="nvc-lab" for="nvcFind">Friends</label><input class="nvc-in" id="nvcFind" type="search" placeholder="Search your friends" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40">
    <div class="nvc-list2" style="margin-top:8px"><div class="nvc-empty">Loading…</div></div><p class="nvc-note">They get it as a message: ${E(s.kind==='plan'?'the plan':'the answer')} in words, with a link that opens it on the map.</p><p class="nvc-note err" hidden></p>`;
  startScenes(S.body,s);
  const list=S.body.querySelector('.nvc-list2'),find=S.body.querySelector('#nvcFind'),err=S.body.querySelector('.err');let all=[];
  const av=p=>{const n=(p.display_name||p.username||'?');return `<span class="nvc-av">${p.avatar_url?`<img src="${E(p.avatar_url)}" alt="">`:E(n.charAt(0).toUpperCase())}</span>`;};
  const draw=()=>{const q=find.value.trim().replace(/^@/,'').toLowerCase();
    const shown=all.filter(p=>!q||String(p.username||'').toLowerCase().includes(q)||String(p.display_name||'').toLowerCase().includes(q));
    list.innerHTML=shown.length?shown.map(p=>`<div class="nvc-row" data-id="${E(p.id)}">${av(p)}<span><b>${E(p.display_name||p.username)}</b><small>@${E(p.username||'')}</small></span><button type="button" class="nvc-btn main" data-send aria-pressed="${p._sent?'true':'false'}"${p._sent?' disabled':''}>${p._sent?'Sent':'Send'}</button></div>`).join('')
      :all.length?`<div class="nvc-empty">No friend called “${E(find.value.trim())}”.</div>`:`<div class="nvc-empty"><b>No friends yet</b>Find people in Community and become friends to send them NAVI’s answers.</div>`;};
  find.addEventListener('input',draw);
  list.addEventListener('click',async e=>{
    const b=e.target.closest('[data-send]');if(!b||b.disabled)return;const row=b.closest('[data-id]'),p=all.find(x=>String(x.id)===row.dataset.id);if(!p)return;
    b.disabled=true;b.textContent='Sending…';err.hidden=true;
    const r=await sendTo(p,text);
    if(r.ok){p._sent=true;b.textContent='Sent';b.setAttribute('aria-pressed','true');say(`Sent to ${p.display_name||'@'+p.username}.`);}
    else{b.disabled=false;b.textContent='Send';err.hidden=false;err.textContent=r.why;}
  });
  api('/api/friends').then(r=>{
    if(!S.el.isConnected)return;
    if(r.status===401){list.innerHTML='<div class="nvc-empty"><b>Sign in again</b>Your sign in has ended.</div>';return;}
    if(r.status!==200){list.innerHTML='<div class="nvc-empty">Friends did not load. Check your connection and try again.</div>';return;}
    all=r.j&&Array.isArray(r.j.friends)?r.j.friends.filter(p=>p&&p.id!=null):[];draw();
  });
}

/* Poll: copies the listing card, "Your question" and "Answers". No poll endpoint exists, so Post to story is off and says why;
   Save draft keeps the poll in this browser only (concierge_controls_core.js saveDraft). Nothing is sent anywhere. */
function poll(s,back){
  const S=sheet('Poll',{back}),first=s.places[0];
  let answers=K.pollAnswersFrom(s.places.map(p=>p.name));
  const drafts=K.readDrafts(store).length;
  S.el.querySelector('.nvc-body').insertAdjacentHTML('afterend',`<div class="nvc-foot"><button type="button" class="nvc-btn" disabled aria-describedby="nvcSoon">Post to story</button><button type="button" class="nvc-btn fill" data-save>Save draft</button></div>`);
  S.body.innerHTML=`${cardHTML(s)}<label class="nvc-lab" for="nvcQ">Your question</label><input class="nvc-in" id="nvcQ" maxlength="${K.Q_MAX}" placeholder="Where should we go?" autocomplete="off">
    <span class="nvc-lab">Answers</span><div class="nvc-anslist"></div><button type="button" class="nvc-btn nvc-add" data-addans>${I.plus}Add an answer</button>
    <p class="nvc-note" id="nvcSoon">Story polls are not live yet, so LETSNAVI does not post this one. Save draft keeps it ${E(keptWhere())}${drafts?` with your ${drafts} other draft${drafts===1?'':'s'}`:''}.</p><p class="nvc-note err" hidden></p>`;
  startScenes(S.body,s);
  const box=S.body.querySelector('.nvc-anslist'),add=S.body.querySelector('[data-addans]'),err=S.body.querySelector('.err'),q=S.body.querySelector('#nvcQ');
  const read=()=>[...box.querySelectorAll('input')].map(i=>i.value);
  const draw=()=>{box.innerHTML=answers.map((a,i)=>`<div class="nvc-ans"><input class="nvc-in" maxlength="${K.A_MAX}" value="${E(a)}" placeholder="Answer ${i+1}" aria-label="Answer ${i+1}">${answers.length>2?`<button type="button" class="nvc-x" data-rm="${i}" aria-label="Remove answer ${i+1}">${I.x}</button>`:''}</div>`).join('');add.hidden=answers.length>=4;};
  draw();
  box.addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;answers=read();answers.splice(+b.dataset.rm,1);draw();});
  add.addEventListener('click',()=>{answers=[...read(),''];draw();const ins=box.querySelectorAll('input');ins[ins.length-1].focus();});
  S.el.querySelector('[data-save]').addEventListener('click',()=>{
    const r=K.saveDraft(store,{question:q.value,answers:read(),card:first?{name:first.name,line:first.line,m:first.p&&first.p.m}:{name:s.title||s.q}},Date.now());
    if(!r.ok){err.hidden=false;err.textContent=r.error;return;}
    S.close();say(`Poll saved as a draft ${keptWhere()} (${r.count} saved). It is not posted.`);
  });
  setTimeout(()=>q.focus({preventScroll:true}),260);
}

/* ---------------------------------------------------------------- 2. Copy at the end of the answer's text */
/* A conversation kept before this change (index.html sessions) still has the old row: Share pointing right, Copy in the row and
   the three dots. Opened from History, it gets the new row, so every answer has the same controls. */
const PLUS_BTN='<button data-act="plus" aria-label="Add to a plan" title="Add to a plan" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>';
const SHARE_UP='<svg viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>';
function upgradeRow(acts){
  const more=acts.querySelector('[data-act=more]');
  if(more){more.insertAdjacentHTML('afterend',PLUS_BTN);more.remove();}
  acts.querySelectorAll('[data-act=copy],.menu').forEach(n=>n.remove());
  const sh=acts.querySelector('[data-act=share]');
  if(sh&&!sh.hasAttribute('aria-haspopup')){sh.setAttribute('aria-haspopup','dialog');sh.innerHTML=SHARE_UP;}
}
function copyButtons(){
  for(const box of $('apLog').querySelectorAll('.navi')){
    const acts=box.querySelector(':scope > .acts');if(acts&&!box.classList.contains('nvc-planbox')&&(acts.querySelector('[data-act=more],[data-act=copy],.menu')||(acts.querySelector('[data-act=share]:not([aria-haspopup])'))))upgradeRow(acts);
    const txt=box.querySelector('.txt');if(!txt)continue;
    const busy=box.classList.contains('thinking')||box.classList.contains('gen')||!txt.textContent.trim()||box.querySelector('.nv-refuse')||box.classList.contains('nvc-planbox');
    const has=txt.querySelector('.nvc-copy');
    if(!busy&&!has)txt.insertAdjacentHTML('beforeend',`<button type="button" class="nvc-copy" data-act="copy" aria-label="Copy the answer" title="Copy">${I.copy}</button>`);
    // + is for answers with places: an answer with nothing to plan offers no plan action
    const plus=box.querySelector('.acts [data-act=plus]');if(plus&&!busy)plus.hidden=!placesIn(box).length;
  }
}

/* ---------------------------------------------------------------- 3. +: Add to plan, New plan */
function stopsOf(box){return placesIn(box).map(entryOf).filter(Boolean);}
const planTitle=m=>`${cityName(m)||'My'} plan · ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`;
let menuEl=null;
function closeMenu(){if(!menuEl)return;const b=menuEl._btn;menuEl.remove();menuEl=null;if(b)b.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',menuKey,true);}
const outside=e=>{if(menuEl&&!menuEl.contains(e.target)&&e.target!==menuEl._btn&&!(menuEl._btn&&menuEl._btn.contains(e.target)))closeMenu();};
const menuKey=e=>{
  if(!menuEl)return;
  if(e.key==='Escape'||e.key==='Tab'){if(e.key==='Escape')e.preventDefault();e.stopPropagation();const b=menuEl._btn;closeMenu();b&&b.focus();return;}
  // a menu moves with the arrow keys, Home and End
  const items=[...menuEl.querySelectorAll('[role=menuitem]')],i=items.indexOf(document.activeElement);
  const to=e.key==='ArrowDown'?(i+1)%items.length:e.key==='ArrowUp'?(i<=0?items.length-1:i-1):e.key==='Home'?0:e.key==='End'?items.length-1:-1;
  if(to<0)return;e.preventDefault();e.stopPropagation();items[to].focus();
};
function plus(box,btn){
  if(menuEl){const same=menuEl._btn===btn;closeMenu();if(same)return;}
  const stops=stopsOf(box);if(!stops.length){say('This answer has no places to plan.');return;}
  const act=K.activePlan(store);
  const el=document.createElement('div');el.className='nvc nvc-menu';el.setAttribute('role','menu');el.setAttribute('aria-label','Plan');el._btn=btn;
  el.innerHTML=`<button type="button" role="menuitem" data-pm="add">${I.add}<b>Add to plan</b><small>${act?E(act.title):'Starts your first plan'}</small></button>
    <button type="button" role="menuitem" data-pm="new">${I.fresh}<b>New plan</b><small>A new chat with ${stops.length===1?'this place':'these '+stops.length+' places'}</small></button>`;
  document.body.appendChild(el);menuEl=el;btn.setAttribute('aria-expanded','true');
  const r=btn.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight,left=Math.max(16,Math.min(r.right-w,innerWidth-16-w));
  const up=r.top-h-8>=8;el.style.left=left+'px';el.style.top=Math.max(8,Math.min(innerHeight-h-8,up?r.top-h-8:r.bottom+8))+'px';el.style.setProperty('--nvc-o',`${r.left+r.width/2-left}px ${up?'100%':'0'}`);
  el.addEventListener('click',e=>{const b=e.target.closest('[data-pm]');if(!b)return;closeMenu();if(b.dataset.pm==='add')addToPlan(stops);else newPlan(stops);});
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',menuKey,true);
  setTimeout(()=>{const f=el.querySelector('button');f&&f.focus({preventScroll:true});},20);
}
function addToPlan(stops){
  const r=K.addToPlan(store,stops,{title:planTitle(stops[0]&&stops[0].m)});
  if(!r.ok){say('This browser would not keep the plan. A private window can do that.');return;}
  if(r.created)bump();
  say(r.added?`Added ${r.added===1?'1 place':r.added+' places'} to ${r.plan.title}${r.full?'. It is full at 12 stops':''}. Find it in My plans.`
    :r.full?`${r.plan.title} is full at 12 stops.`:`Already in ${r.plan.title}.`);
}
function bump(){try{window.NAVI_PLANS&&NAVI_PLANS.bump&&NAVI_PLANS.bump();}catch(e){}}
/* New plan: a plan from the answer's places, in a new conversation, where NAVI asks what else. */
function newPlan(stops){
  const r=K.newPlan(store,stops,{title:planTitle(stops[0]&&stops[0].m)});
  if(!r.ok){say('This browser would not keep the plan. A private window can do that.');return;}
  bump();showPlan(r.plan,'What else do you want to do?');
}
/* One of NAVI's plans in the conversation: its stops in order with how far apart they are, Show on the map and Share. */
function planHTML(pl){
  const CC=window.NAVI_CC_CORE,legOf=(a,b)=>{try{return a.xy&&b.xy&&CC&&typeof KM==='function'?CC.legText(KM(a.xy,b.xy),typeof unit!=='undefined'?unit:'mi'):'';}catch(e){return '';}};
  const rows=pl.stops.map((s,i)=>{const leg=i?legOf(pl.stops[i-1],s):'';
    return (leg?`<li class="cc-leg">${E(leg)}</li>`:'')+`<li><button type="button" class="cc-stop g-${groupOfC(s.c)}" data-nvcstop="${i}"><span class="tm n">Stop ${i+1}</span><span class="th">${glyph(s.c)}</span><span><b>${E(s.name)}</b><small>${E(K.stopLine(s,cityName(s.m)))}</small></span></button></li>`;}).join('');
  return `<div class="cc-plan"><div class="hd"><div class="cclab">Plan · ${E(cityName(pl.m)||'NAVI')}</div><div class="sum">${E(pl.title)} · ${pl.stops.length} stop${pl.stops.length===1?'':'s'}</div></div><ol>${rows}</ol></div>`;
}
function showPlan(pl,line){
  if($('askPanel').hidden&&typeof openAsk==='function')openAsk();
  if(typeof newConversation==='function')newConversation();
  ['apHello','apCards','apHist'].forEach(id=>{const n=$(id);if(n)n.hidden=true;});
  const box=document.createElement('div');box.className='navi nb nvc-planbox';box.dataset.nvcPlan=pl.id;
  box.innerHTML=`<div class="who"><i class="spk">✦</i> NAVI<span class="meta">MY PLAN</span></div><div class="txt"></div>${planHTML(pl)}
    <div class="acts"><button type="button" class="cctour" data-nvc="planmap">${I.map}<span>Show this plan on the map</span></button><button type="button" data-nvc="planshare" aria-label="Share" title="Share" aria-haspopup="dialog">${I.share}</button></div>`;
  $('apLog').appendChild(box);
  try{typeInto(box.querySelector('.txt'),E(line),12);}catch(e){box.querySelector('.txt').textContent=line;}
  $('apBody').scrollTop=0;
}
$('apLog').addEventListener('click',e=>{
  const st=e.target.closest('[data-nvcstop]'),act=e.target.closest('[data-nvc]');if(!st&&!act)return;
  const box=e.target.closest('.nvc-planbox'),pl=box&&K.readPlans(store).find(p=>p.id===box.dataset.nvcPlan);
  if(!pl){say('This plan is no longer kept in this browser.');return;}
  if(st){const s=pl.stops[+st.dataset.nvcstop];if(s&&typeof openSavedPlace==='function')openSavedPlace(s);return;}
  if(act.dataset.nvc==='planshare'){share(box);return;}
  if(act.dataset.nvc==='planmap'){const pts=pl.stops.map(s=>s.xy).filter(Boolean);
    if(!pts.length){say('These places have no spot on the map.');return;}
    if(innerWidth<=820&&typeof openTab==='function')openTab('explore');else if(typeof naviDown==='function')naviDown();
    if(typeof showPts==='function')setTimeout(()=>showPts(pts),60);}
});
/* My plans (the calendar) lists NAVI's plans after the plans Plan my day made; a tap opens one in the conversation. */
function myPlans(){
  const p=$('apPlans');if(!p||p.hidden)return;
  p.querySelectorAll('.nvc-plsec').forEach(n=>n.remove());
  const list=K.readPlans(store);if(!list.length)return;
  const none=p.querySelector('.apnone');if(none)none.remove();
  p.insertAdjacentHTML('beforeend',`<div class="nvc-plsec"><div class="aphd" style="padding-top:12px"><b>From NAVI</b></div>${list.map(x=>`<button type="button" data-plan="" data-nvcplan="${E(x.id)}"><b>${E(x.title)}</b><small>${x.stops.length} stop${x.stops.length===1?'':'s'} · ${E(x.stops.slice(0,3).map(s=>s.name).join(', '))}</small></button>`).join('')}</div>`);
  if(!p._nvc){p._nvc=1;p.addEventListener('click',e=>{const b=e.target.closest('[data-nvcplan]');if(!b)return;e.stopPropagation();
    const pl=K.readPlans(store).find(x=>x.id===b.dataset.nvcplan);p.hidden=true;if(pl)showPlan(pl,`Here’s ${pl.title}, ${pl.stops.length} stop${pl.stops.length===1?'':'s'} so far. What else do you want to do?`);},true);}
}

/* ---------------------------------------------------------------- 4. History: the left drawer */
function history(){
  closeOpen();closeMenu();
  try{if(typeof snapshot==='function')snapshot();}catch(e){}
  const all=(()=>{try{return Array.isArray(sessions)?sessions:[];}catch(e){return [];}})(),cur=(()=>{try{return sessionId;}catch(e){return null;}})();
  const was=document.activeElement;
  const scrim=document.createElement('div');scrim.className='nvc nvc-scrim';
  // a dialog that holds the conversations' nav (one meaning each, not a nav marked as a dialog)
  const el=document.createElement('div');el.className='nvc nvc-drawer';el.setAttribute('aria-label','History');el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  const when=t=>{const d=new Date(t),today=new Date();return d.toDateString()===today.toDateString()?d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString('en-US',{month:'short',day:'numeric'});};
  const groups=K.historyGroups(all,Date.now());
  el.innerHTML=`<div class="nvc-hd"><h2>History</h2><button type="button" class="nvc-x" data-x aria-label="Close history">${I.x}</button></div>
    <div class="nvc-new"><button type="button" class="nvc-btn main" data-new>${I.plus}New chat</button></div>
    <nav class="nvc-list" aria-label="Conversations">${groups.length?groups.map(g=>`<div class="nvc-day">${E(g.label)}</div>${g.items.map(s=>`<button type="button" class="nvc-conv" data-s="${E(s.id)}" aria-current="${String(s.id)===String(cur)}"><b>${E(s.title||'Conversation')}</b><small>${E([cityName(s.city),when(s.at)].filter(Boolean).join(' · '))}</small></button>`).join('')}`).join('')
      :`<div class="nvc-empty"><b>No conversations yet</b>Ask NAVI anything. Each conversation is kept here, ${E(keptWhere())}.</div>`}</nav>`;
  let gone=false;
  const key=e=>{if(e.key==='Escape'){e.stopPropagation();close();}else trapTab(e,el);};
  function close(then){if(gone)return;gone=true;document.removeEventListener('keydown',key,true);
    const end=()=>{scrim.remove();el.remove();if(then)then();else if(was&&was.focus&&was.isConnected)try{was.focus({preventScroll:true});}catch(e){}};
    if(RM){end();return;}el.classList.add('out');scrim.classList.add('out');setTimeout(end,200);}
  scrim.addEventListener('click',()=>close());el.querySelector('[data-x]').addEventListener('click',()=>close());
  el.querySelector('[data-new]').addEventListener('click',()=>close(()=>{if(typeof newConversation==='function')newConversation();}));
  el.querySelector('.nvc-list').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;const id=b.dataset.s;close(()=>{if(typeof openSession==='function')openSession(id);});});
  document.addEventListener('keydown',key,true);
  document.body.append(scrim,el);
  setTimeout(()=>{const f=el.querySelector('[data-new]');f&&f.focus({preventScroll:true});},30);
}

/* ---------------------------------------------------------------- start */
function start(){
  const s=document.createElement('style');s.id='nvcCss';s.textContent=css;document.head.appendChild(s);
  let q=false;
  new MutationObserver(()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;copyButtons();});})
    .observe($('apLog'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  copyButtons();
  if(window.NAVI_PLANS&&NAVI_PLANS.open){const o=NAVI_PLANS.open;NAVI_PLANS.open=function(){const r=o.apply(this,arguments);myPlans();return r;};}
  addEventListener('resize',closeMenu);$('apBody').addEventListener('scroll',closeMenu,{passive:true});
}
window.NAVI_CTRL={share,plus,history,copyButtons,placesIn,subjectOf};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
