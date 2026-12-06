/* A tapped listing (Ammar, 19 November 2026: "where are the animations and
   why can't I open a listing to see more?"). The card in NAVI's chat box now
   plays the place's own scene, and See more opens its full profile: the
   listing report first, the gallery last (his rule of 23 October): rating,
   price, open now and the week's hours, popular times by day, what people
   like and say, its features, time spent, then every photo. Everything is
   LetsNavi's own data from details/<city>.json; nothing is invented.
   Loaded after the page's scripts; uses its globals. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CDN='https://cdn.letsnavi.com/';
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const FE={delivery:'Delivery',takeout:'Takeout',dine_in:'Dine-in',dog_friendly:'Dog friendly',great_cocktails:'Great cocktails',happy_hour:'Happy hour',outdoor_seating:'Outdoor seating',
  live_music:'Live music',reservations:'Takes reservations',wheelchair:'Wheelchair accessible',wifi:'Wi-Fi',parking:'Parking',kid_friendly:'Good for kids',vegan:'Vegan options',
  vegetarian:'Vegetarian options',gluten_free:'Gluten-free options',brunch:'Brunch',late_night:'Open late',breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner',coffee:'Coffee',dessert:'Dessert'};
const feName=k=>FE[k]||String(k).replace(/_/g,' ').replace(/^\w/,c=>c.toUpperCase());

/* --- the scene, playing in whichever canvases are on screen --- */
/* No animation in a listing (Ammar, 19 Nov): scenes play only on NAVI's tour, on the map. */
const CARD_SCENES=false;
const live=new Set();let raf=0,t0=performance.now();
function loop(t){
  raf=0;
  for(const cv of live){if(!cv.isConnected){live.delete(cv);continue;}
    const w=cv.offsetWidth,h=cv.offsetHeight;if(!w)continue;const d=devicePixelRatio||1;
    if(cv.width!==Math.round(w*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
    const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
    window.NAVI_SCENES.draw(c,cv._scene,{x:w/2,y:h-6},cv._s||3,(t-t0)/1000,1);}
  if(live.size)raf=requestAnimationFrame(loop);
}
/* A scene pops up, plays a few seconds, fades and is removed: it never stands and keeps no slot (Ammar, 19 Nov). */
function play(cv,scene,s,ms=3600){if(!scene||!window.NAVI_SCENES||(typeof REDUCED!=='undefined'&&REDUCED))return false;cv._scene=scene;cv._s=s;live.add(cv);if(!raf)raf=requestAnimationFrame(loop);
  setTimeout(()=>{cv.classList.add('gone');setTimeout(()=>{live.delete(cv);cv.remove();},400);},ms);return true;}

/* --- the place's own actions (the critic's B3, 24 Nov 2026): Directions by name and address, Reserve, Tickets, Call and Website,
   each only when the place's stored records hold it, so no button is ever dead. One tap on a pin opens the card; the second tap is
   the action. The address, phone, website and booking link come from the read-only GET /api/places/{id}/profile (dbpins_core.js
   profileOf), never the bare /api/places/{id}; an event's ticket link comes with NAVI's answer (navi_api.js). --- */
const CORE=()=>window.NAVI_DBCORE;
const APPLE=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idMaps=new Map();
/* Each place's database id once read, kept by place, so a Book tap (which must open its page at once) can say which place it is the
   same way the NAVI page does: one place, one id, so a booking made from either is the same booking. */
const knownIds=new WeakMap();
/* The place's database id: its own for a database pin or a search hit, details/id/<city>.json for a curated pin; an event has none. */
function uuidOf(p){
  if(!p||p.t)return Promise.resolve(null);
  if(p.id&&UUID.test(p.id))return Promise.resolve(p.id);
  if(p.i==null||!p.m)return Promise.resolve(null);
  // a city with no id file keeps its empty answer; a failed fetch (offline, a dropped connection) is asked again on the next card
  if(!idMaps.has(p.m))idMaps.set(p.m,fetch(typeof detailsIdUrl==='function'?detailsIdUrl(p.m):`details/id/${p.m}.json`).then(r=>r.ok?r.json():{}).catch(()=>{idMaps.delete(p.m);return {};}));
  return idMaps.get(p.m).then(j=>{const u=j&&j[p.i];if(u&&UUID.test(u)){knownIds.set(p,u);return u;}return null;});
}
/* What the profile holds for the row, or null while it has not come (or there is none). Already merged for a database place. */
const cts=new WeakMap();
function contactNow(p){return p&&(p._d&&p._d.ct||cts.get(p))||null;}
function contact(p){
  const now=contactNow(p);if(now)return Promise.resolve(now);
  return uuidOf(p).then(u=>u&&CORE()?CORE().profileOf(u):null).then(x=>{const c=x&&CORE()?CORE().contactOf(x):null;if(c)cts.set(p,c);return c;}).catch(()=>null);
}
/* Book (24 Nov 2026): where it goes is booking_core.js bookLink, the same as the NAVI page's Book, so an OpenTable or Resy page opens
   as its own links allow and a stored link LetsNavi cannot vouch for is not opened. With no booking link there is no Book: Call when a
   phone is stored, else Website, as the row already has them. A Book tap (and a Call to a place that takes bookings) keeps a planned
   entry and asks "Did you book it?" when the person comes back (bookings_ui.js), into the one list the Wallet and NAVI page read. */
const BOOK=()=>window.NAVI_BOOKCORE;
function bookOf(p,ct){
  if(p.t||!ct||!BOOK())return null;
  const l=BOOK().bookLink({reservation_url:ct.rsv,website_url:ct.web,phone:ct.tel},{today:typeof TZQ==='function'?new Date().toLocaleDateString('en-CA',{timeZone:TZQ(p.m)}):undefined});
  return l.kind==='book'?l:null;
}
function actionsFor(p,d,ct){
  const C=CORE();if(!C)return [];const ev=!!p.t,takesRes=((d&&d.fe)||[]).includes('reservations');
  const acts=C.actionsOf({name:ev?(p.v||p.t):(p.n||''),title:p.t,ad:ct&&ct.ad||'',area:ev?'':(p.lc||''),city:C.cityOf(p.m),gid:ct&&ct.gid||'',
    tel:ct&&ct.tel,web:ct&&ct.web,rsv:ct&&ct.rsv,takesRes,ev,tu:p.tu||'',apple:APPLE});
  if(ev||!BOOK())return acts;
  const bk=bookOf(p,ct),out=acts.filter(a=>a.k!=='rsv'&&!(bk&&a.k==='web'&&a.href===bk.url));
  if(bk)out.splice(1,0,{k:'rsv',label:'Book',href:bk.url,aria:'Book at '+(p.n||'this place')});
  // Call dials the number as booking_core.js reads it (E.164, a US number with a stray "+" fixed), the same as the NAVI page and Wallet;
  // a Call to a place that takes bookings is a booking too: asked about on return
  const tel=ct&&BOOK().callLink({phone:ct.tel});
  // a number booking_core cannot read (a vanity number, say) keeps its own Call, dialled as the row has it, with no question after
  out.forEach(a=>{if(a.k==='call'&&tel)a.href=tel;if(a.k==='rsv'||(a.k==='call'&&tel&&(takesRes||bk)))a.track=1;});
  return out;
}
const actHtml=acts=>acts.map(a=>`<button data-act="${a.k}" data-href="${esc(a.href)}"${a.track?' data-track="1"':''} aria-label="${esc(a.aria||a.label)}">${esc(a.label)}</button>`).join('');
function go(h){if(!h)return;if(h.startsWith('tel:'))location.href=h;else window.open(h,'_blank','noopener');}
/* Book or Call to a place that takes bookings: the planned entry and its question (bookings_ui.js), then the link. */
function book(b,x){
  const NB=window.NAVI_BOOKING,p=x&&x.p;if(!NB||!p){go(b.dataset.href);return;}
  const ct=x.ct||{};
  NB.open({name:p.n,m:p.m,db:p.kind==='dbplace'?p.id:(knownIds.get(p)||''),pid:p.kind==='dbplace'?'':(p.i!=null?p.i:''),xy:x.xy,c:p.c,
    place:{reservation_url:ct.rsv,website_url:ct.web,phone:ct.tel}},{call:b.dataset.act==='call'});
}
/* Puts the row's actions in front of Save, replacing what was there; the row's own listener opens them. x: the place it stands for. */
function fillRow(row,acts,x){
  // no actions worked out (the helper did not load): the row keeps what it had
  if(!row||!acts.length)return;row.querySelectorAll('[data-act],[data-l=dir],[data-a=dir]').forEach(b=>b.remove());
  row._place=x||null;if(x&&x.p&&!x.p.t&&x.p.kind!=='dbplace')uuidOf(x.p).catch(()=>{}); // read now, so a Book tap knows it
  const at=row.querySelector('.lsave')||row.firstChild;
  if(at)at.insertAdjacentHTML('beforebegin',actHtml(acts));else row.insertAdjacentHTML('afterbegin',actHtml(acts));
  if(!row._acts){row._acts=1;row.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;e.stopPropagation();
    if(b.dataset.track&&row._place)book(b,row._place);else go(b.dataset.href);});}
}
/* The street address, under the hours, in the hours' own style. */
function fillAddress(after,cls,ad){
  if(!after)return;const box=after.parentElement;let el=box.querySelector(':scope > .laddr');
  if(!ad){if(el)el.remove();return;}
  if(!el){el=document.createElement('div');el.className=cls+' laddr';after.after(el);}el.textContent=ad;
}
/* On a small phone (320 by 568) the wrapped row can end below the chat box's visible bottom, with Website, Save and See more out of
   sight, and NAVI's line above it is still typing itself out. For the card's first 6 s, while the box grows, it scrolls just far enough
   to keep the whole row in view; it never scrolls back up, and stops as soon as the person touches or scrolls the box themselves. */
let rowObs=null,rowAt=0,barTouched=0;
function keepRowInView(card){
  const bar=document.getElementById('askbar'),msg=document.getElementById('cbMsg');if(!bar||!msg)return;
  if(!bar._rowWatch){bar._rowWatch=1;const mine=()=>{barTouched=performance.now();};
    bar.addEventListener('touchstart',mine,{passive:true});bar.addEventListener('wheel',mine,{passive:true});bar.addEventListener('mousedown',mine);}
  const fit=()=>{
    if(barTouched>rowAt||document.querySelector('#cbCard .lcard')!==card||performance.now()-rowAt>6000){if(rowObs){rowObs.disconnect();rowObs=null;}return;}
    const row=card.querySelector('.lbtns');if(!row||bar.scrollHeight<=bar.clientHeight)return;
    const over=row.getBoundingClientRect().bottom+8-bar.getBoundingClientRect().bottom;if(over>0)bar.scrollTop+=over;};
  if(!rowObs||rowObs._card!==card){if(rowObs)rowObs.disconnect();rowAt=performance.now();
    if(typeof ResizeObserver==='function'){rowObs=new ResizeObserver(fit);rowObs._card=card;rowObs.observe(msg);}}
  fit();
}
function cardActions(p,d){
  const card=document.querySelector('#cbCard .lcard');if(!card||card.classList.contains('mcard'))return;
  const ct=contactNow(p),row=card.querySelector('.lbtns');fillRow(row,actionsFor(p,d,ct),{p,ct,xy:card._xy||null});
  fillAddress(card.querySelector('.ls')||card.querySelector('.lm')||card.querySelector('.ln'),'ls',ct&&ct.ad);
  keepRowInView(card);
  if(!ct&&!p.t)contact(p).then(c=>{if(c&&document.querySelector('#cbCard .lcard')===card)cardActions(p,d);});
}

/* --- the tapped card: its scene, its actions, and See more --- */
const base=showCard;
showCard=async function(p,xy){
  if(p&&!p.t)contact(p); // asked while the card draws
  await base(p,xy);
  {const bar=document.getElementById('askbar');if(bar)bar.scrollTop=0;} // a new card starts at its top, not where the last one was scrolled
  const card=document.querySelector('#cbCard .lcard');if(!card||card.classList.contains('mcard'))return;
  card._xy=xy; // the place's point, for a Book tap's entry
  const d=p.t?{}:await detailOf(p),scene=CARD_SCENES&&window.NAVI_SCENES?NAVI_SCENES.sceneOf(p,d):null;
  if(scene){const cv=document.createElement('canvas');cv.className='lscene';cv.setAttribute('aria-hidden','true');
    $('cbTxt').after(cv);play(cv,scene,2.9);}
  cardActions(p,d);
  const btns=card.querySelector('.lbtns');
  if(btns&&!btns.querySelector('[data-more]')){const b=document.createElement('button');b.dataset.more='1';b.className='lmore';b.textContent='See more';
    b.addEventListener('click',e=>{e.stopPropagation();profile(p,xy,d,scene);});btns.append(b);}
};
/* A database place's profile can land after its card opened (dbpins.js): its actions and address fill in with the rest. */
if(typeof refreshListing==='function'){const baseRefresh=refreshListing;
  refreshListing=async function(p){await baseRefresh(p);if(p&&!p.t)cardActions(p,await detailOf(p));};}

/* --- the full profile --- */
function hoursTable(d,m){
  if(!d.h||!d.h.length)return '<p class="pfnone">Hours not listed.</p>';
  const today=localNow(m).wd;
  return `<table class="pfhours">${DAYS.map((name,i)=>{const rows=d.h.filter(r=>r[0]===i);
    const txt=rows.length?rows.map(r=>r[2]-r[1]>=1439&&r[1]===0?'Open 24 hours':`${clock(r[1])} – ${clock(r[2]%1440||0)}`).join(', '):'Closed';
    return `<tr class="${i===today?'today':''}"><th>${name}</th><td>${esc(txt)}</td></tr>`;}).join('')}</table>`;
}
function busyBlock(d,m){
  const rows=busyRows(d);if(!rows)return '';const n=localNow(m);
  return `<div class="pfsec"><div class="pflab">Popular times</div>
    <div class="pfdays">${DAYS.map((x,i)=>`<button data-day="${i}" aria-pressed="${i===n.wd}">${x.slice(0,3)}</button>`).join('')}</div>
    <div class="pfbars" id="pfBars"></div><div class="pfax"><span>6A</span><span>12P</span><span>6P</span><span>12A</span></div>
    <p class="pfnote">${d.b?'From recorded visit patterns.':''}</p></div>`;
}
function drawBars(d,m,day){
  const rows=busyRows(d),n=localNow(m),el=$('pfBars');if(!rows||!el)return;
  el.innerHTML=rows[day].map((v,h)=>`<span class="${day===n.wd&&h===n.h?'now':v==null?'x':''}" style="height:${(Math.max(0.6,v??0.6)/9*100).toFixed(0)}%" title="${clock(h*60)}"></span>`).join('');
}
/* onClose: called once when Back (or Escape) closes this profile; the tour card's See more uses it to carry the tour on. */
async function profile(p,xy,d,scene,onClose){
  setPlace({name:p.t||p.n,area:p.t?p.v:placeArea(p)});
  let sh=$('pfSheet');
  if(!sh){sh=document.createElement('section');sh.id='pfSheet';sh.className='pfsheet';sh.setAttribute('aria-label','Listing');document.body.appendChild(sh);}
  clearTimeout(sh._hide);sh._onClose=onClose||null; // reopened mid-close: the old close must not hide the new sheet
  const ph=photosOf(p,d),st=p.t?null:openState(d,p.m),kind=p.t?`${p.c} · Event`:(d.pt&&!/[._]/.test(d.pt)?d.pt:p.c),name=p.t||p.n;
  const facts=(d.f||[]).slice(0,6),dishes=(d.d||[]).slice(0,6),fe=(d.fe||[]);
  sh.innerHTML=`
    <header class="pfhead"><button class="iconbtn" id="pfBack" aria-label="Back to the listing on the map"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
      <span class="pfeye">${esc(kind)}${placeArea(p)?' · '+esc(placeArea(p)):''}</span></header>
    <div class="pfbody">
      <h2 class="pfname">${esc(name)}</h2>
      <div class="pfmeta">${p.ra?`<span class="stars">★ ${esc(p.ra)}</span>`:''}${p.r?`<span>${(+p.r).toLocaleString()} reviews</span>`:''}${d.pl?`<span>${PRICE(d.pl)}</span>`:''}</div>
      ${st?`<div class="pfopen ${st.open?'ok':''}">${esc(st.text)}</div>`:''}<div class="pfopen pfaddr" hidden></div>
      ${scene?'<canvas class="pfscene" id="pfScene" aria-hidden="true"></canvas>':''}
      <div class="pfbtns"><button data-a="save" class="lsave" data-sname="${esc(name)}" data-sm="${esc(p.m||'')}" aria-pressed="${isSaved(name,p.m)}" aria-label="${saveLabel(isSaved(name,p.m))}" title="${saveLabel(isSaved(name,p.m))}">${saveIcon(isSaved(name,p.m))}</button></div>
      ${dishes.length?`<div class="pfsec"><div class="pflab">People like</div>${dishes.map(([n,c])=>`<div class="lprow"><span>${esc(n)}</span><em>${c} reviewer${c===1?'':'s'}</em></div>`).join('')}</div>`:''}
      ${facts.length?`<div class="pfsec"><div class="pflab">What people say</div>${facts.map(f=>`<div class="lprow"><span>${esc(factLine(f))}</span><em>${f[2]} review${f[2]===1?'':'s'}</em></div>`).join('')}</div>`:''}
      ${!p.t?`<div class="pfsec"><div class="pflab">Hours</div>${hoursTable(d,p.m)}</div>`:''}
      ${busyBlock(d,p.m)}
      ${fe.length?`<div class="pfsec"><div class="pflab">Good to know</div><div class="pfchips">${fe.map(k=>`<span>${esc(feName(k))}</span>`).join('')}</div></div>`:''}
      ${d.ts?`<div class="pfsec"><div class="pflab">Time spent</div><p class="pftxt">People usually spend ${esc(d.ts)} here.</p></div>`:''}
      ${p.t?`<div class="pfsec"><div class="pflab">When</div><p class="pftxt">${esc(evWhen(p))}${p.v?` · ${esc(p.v)}`:''}</p></div>`:''}
      ${ph.length?`<div class="pfsec"><div class="pflab">Photos</div><div class="pfgal">${ph.map(u=>`<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</div>
        <p class="pfnote">${(d.ph||[]).some(x=>x[2])?'Photo credits: '+[...new Set((d.ph||[]).map(x=>x[2]).filter(Boolean))].map(esc).join(', '):''}</p></div>`:''}
    </div>`;
  sh.hidden=false;requestAnimationFrame(()=>sh.classList.add('on'));document.body.classList.add('pfopen');
  if(scene)play($('pfScene'),scene,3.4);
  if(d.b){drawBars(d,p.m,localNow(p.m).wd);sh.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{sh.querySelectorAll('[data-day]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawBars(d,p.m,+b.dataset.day);}));}
  $('pfBack').addEventListener('click',closeProfile);
  /* the same actions as the card, and the street address under the hours */
  const body=sh.querySelector('.pfbody'),fillSheet=ct=>{fillRow(sh.querySelector('.pfbtns'),actionsFor(p,d,ct),{p,ct,xy});
    const a=sh.querySelector('.pfaddr');if(a){a.textContent=ct&&ct.ad||'';a.hidden=!(ct&&ct.ad);}};
  fillSheet(contactNow(p));
  if(!contactNow(p)&&!p.t)contact(p).then(c=>{if(c&&sh.querySelector('.pfbody')===body)fillSheet(c);});
  sh.querySelector('.pfbtns').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;
    if(b.dataset.a==='save')toggleSaved(savedEntry(p,xy,name)); // the card under this page follows (critic M5)
  });
}
function closeProfile(){const sh=$('pfSheet');if(!sh||sh.hidden||!document.body.classList.contains('pfopen'))return;sh.classList.remove('on');document.body.classList.remove('pfopen');sh._hide=setTimeout(()=>{sh.hidden=true;},260);
  const f=sh._onClose;sh._onClose=null;if(f)f();}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('pfopen')){e.stopImmediatePropagation();closeProfile();}},true);

const css=document.createElement('style');css.textContent=`
  /* See more opens the full profile, and the listing card leaves the screen; Back brings the map back (Ammar, 23 Nov 2026). */
body.pfopen #cbMsg,body.pfopen .askbar{visibility:hidden !important;pointer-events:none}
  /* The scene plays right under the summary sentence, then fades and is gone (Ammar, 19 Nov). */
#cbMsg .lscene{display:block;position:relative;width:100%;height:96px;margin:6px 0 0;pointer-events:none;background:none;border:0;opacity:1;transition:opacity .35s}.lscene.gone,.pfscene.gone{opacity:0}
  /* See more is plain clickable text, not a pill (Ammar, 19 Nov). */
.lbtns .lmore{border:0;background:none;height:auto;padding:0 2px;margin-left:auto;color:var(--accent);font-size:12.5px;font-weight:600;text-decoration:underline;text-underline-offset:3px}.lbtns .lmore:hover{color:#fff}
  .pfsheet{position:fixed;z-index:12;left:0;right:0;top:0;bottom:0;overflow:hidden;display:flex;flex-direction:column;transform:translateY(24px);opacity:0;transition:transform .26s cubic-bezier(.2,.75,.2,1),opacity .26s;
    background:var(--navi-glass);-webkit-backdrop-filter:blur(var(--navi-blur));backdrop-filter:blur(var(--navi-blur));font-family:var(--mono);color:#fff}
  .pfsheet.on{transform:none;opacity:1} .pfsheet[hidden]{display:none}
  .pfsheet::before{content:none}
  .pfhead{position:relative;display:flex;align-items:center;gap:12px;padding:14px 16px 10px;border-bottom:1px solid rgba(var(--tint),.22)}
  .pfeye{font-family:var(--pixel);font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}
  .pfbody{position:relative;flex:1;overflow:auto;padding:16px 18px 30px;max-width:760px;width:100%;margin:0 auto;box-sizing:border-box}
  .pfname{margin:0;font-size:26px;font-weight:700;letter-spacing:-.4px}
  .pfmeta{display:flex;flex-wrap:wrap;gap:12px;margin-top:6px;color:#ececee;font-size:14px} .pfmeta .stars{color:var(--accent)}
  .pfopen{margin-top:6px;font-size:14px;color:#9b9ba1} .pfopen.ok{color:var(--accent)}
  .pfscene{display:block;position:fixed;left:50%;transform:translateX(-50%);bottom:96px;width:min(420px,92vw);height:130px;z-index:60;pointer-events:none;border:0;background:none;opacity:1;transition:opacity .35s}
  .pfbtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  .pfbtns button{height:32px;padding:0 12px;border-radius:999px;border:1.5px solid var(--accent);background:var(--navi-glass);color:#fff;font-family:var(--mono);font-size:13.5px;font-weight:600;cursor:pointer}
  .pfbtns .lsave{display:grid;place-items:center;width:34px;padding:0}
  /* Every button here is at least 44 by 44 px to the finger while it looks the size it always did, and wrapped rows sit far enough
     apart that two targets never overlap (24 Nov 2026). */
  .lbtns button,.pfbtns button{position:relative} .lbtns{row-gap:14px} .pfbtns{row-gap:12px}
  .lbtns button::after,.pfbtns button::after{content:"";position:absolute;left:50%;top:50%;width:max(100%,44px);height:max(100%,44px);transform:translate(-50%,-50%)}
  .pfaddr[hidden]{display:none}
  /* See more is plain text, but when it wraps to a line of its own it keeps the buttons' line height, so its 44 px target never reaches
     into the row above */
  #cbCard .lbtns .lmore{min-height:30px}
body.pfopen .askbar{z-index:13;bottom:12px}body.pfopen .tabs{visibility:hidden}.pfsheet>*:last-child{padding-bottom:84px}
  .pfsec{margin-top:22px} .pflab{font-family:var(--pixel);font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);margin-bottom:8px}
  .lprow{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(var(--tint),.14);font-size:14.5px} .lprow em{font-style:normal;color:#9b9ba1;font-size:12.5px;white-space:nowrap}
  .pfhours{width:100%;border-collapse:collapse;font-size:14px} .pfhours th{text-align:left;font-weight:400;color:#9b9ba1;padding:6px 0;width:42%} .pfhours td{padding:6px 0}
  .pfhours tr.today th,.pfhours tr.today td{color:#fff;font-weight:700}
  .pfdays{display:flex;gap:4px;flex-wrap:wrap} .pfdays button{height:30px;padding:0 10px;border-radius:999px;border:1px solid #111114;background:var(--navi-glass);color:#9b9ba1;font-family:var(--mono);font-size:12.5px;cursor:pointer}
  .pfdays button[aria-pressed=true]{border-color:var(--accent);color:#fff;background:rgba(var(--tint),.16)}
  .pfbars{display:flex;align-items:flex-end;gap:3px;height:70px;margin-top:12px} .pfbars span{flex:1;background:rgba(var(--tint),.55);border-radius:3px 3px 0 0} .pfbars span.now{background:#fff} .pfbars span.x{background:#111114}
  .pfax{display:flex;justify-content:space-between;font-size:10.5px;color:#6c6c72;margin-top:4px}
  .pfchips{display:flex;flex-wrap:wrap;gap:6px} .pfchips span{padding:6px 11px;border-radius:999px;border:1px solid rgba(var(--tint),.3);background:var(--navi-glass);font-size:13px}
  .pftxt{margin:0;font-size:14.5px;color:#ececee} .pfnote{margin:8px 0 0;font-size:11.5px;color:#6c6c72} .pfnone{color:#9b9ba1;font-size:14px;margin:0}
  .pfgal{display:grid;grid-template-columns:1fr 1fr;gap:6px} .pfgal img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;display:block}
  body.pfopen .topbar,body.pfopen .wxchip,body.pfopen #metroBtn,body.pfopen .mapctl,body.pfopen .filterbtn{visibility:hidden}
  /* Light (Ammar, 23 Nov 2026): the approved white sample's colours, only under html[data-theme=light]; dark above is untouched. */
html[data-theme=light] .lbtns .lmore{border:0;color:var(--accent-2);background:none}html[data-theme=light] .lbtns .lmore:hover{color:#111216}
  html[data-theme=light] .pfsheet{background:var(--navi-glass);color:#111216}
  html[data-theme=light] .pfsheet::before{content:none}
  html[data-theme=light] .pfhead{border-bottom-color:#E4E5EA}
  html[data-theme=light] .pfeye{color:#6A6C78}
  html[data-theme=light] .pfmeta{color:#2B2D36} html[data-theme=light] .pfmeta .stars{color:var(--accent-2)}
  html[data-theme=light] .pfopen{color:#6A6C78} html[data-theme=light] .pfopen.ok{color:var(--accent-2)}
  html[data-theme=light] .pfbtns button{border-color:var(--accent);background:#FFFFFF;color:#111216}
  html[data-theme=light] .pflab{color:var(--accent-2)}
  html[data-theme=light] .lprow{border-bottom-color:#E4E5EA} html[data-theme=light] .lprow em{color:#6A6C78}
  html[data-theme=light] .pfhours th{color:#6A6C78}
  html[data-theme=light] .pfhours tr.today th,html[data-theme=light] .pfhours tr.today td{color:#111216}
  html[data-theme=light] .pfdays button{border-color:#E4E5EA;background:#FFFFFF;color:#6A6C78}
  html[data-theme=light] .pfdays button[aria-pressed=true]{border-color:var(--accent);color:var(--accent-2);background:rgba(var(--tint),.1)}
  html[data-theme=light] .pfbars span.now{background:#111216} html[data-theme=light] .pfbars span.x{background:#E4E5EA}
  html[data-theme=light] .pfax{color:#6A6C78}
  html[data-theme=light] .pfchips span{border-color:#E4E5EA;background:#FFFFFF;color:#2B2D36}
  html[data-theme=light] .pftxt{color:#2B2D36} html[data-theme=light] .pfnote{color:#6A6C78} html[data-theme=light] .pfnone{color:#6A6C78}`;
document.head.appendChild(css);
window.NAVI_LISTING={profile,closeProfile};
})();

/* Button borders are a soft hologram shadow, not a line (Ammar, 19 Nov): tag every bordered button, now and as the page adds more. */
(function(){
  const tag=b=>{if(b.classList.contains('glowbtn'))return;const cs=getComputedStyle(b);if(parseFloat(cs.borderTopWidth)>0&&cs.borderTopStyle!=='none')b.classList.add('glowbtn');};
  const all=n=>{if(n.matches&&n.matches('button'))tag(n);if(n.querySelectorAll)n.querySelectorAll('button').forEach(tag);};
  all(document);
  new MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(n=>{if(n.nodeType===1)all(n);});}).observe(document.body,{childList:true,subtree:true});
})();