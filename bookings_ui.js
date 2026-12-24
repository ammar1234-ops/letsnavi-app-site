/* Book, Call and Your bookings on the page (24 Nov 2026, Ammar: "Let's get bookings and calls integrated."). The rules live in
   booking_core.js (where Book goes) and bookings_core.js (the list); this file is the thin part the place card's action row and the
   NAVI page's "NAVI suggests" card call, through window.NAVI_BOOKING:
     bookLink(place, {party, date, time})  where Book goes, from stored records only
     callLink(place)                       tel:+1… or null
     open(card, {party, date, time})        opens the venue's or platform's own page (or dials), and asks "Did you book it?" on return
     saveBooking(entry) / listBookings({when})   the list in this browser
     askDidYouBook(card)                    the prompt now, for a card
     track(card, link, opts)                keeps a planned entry for a Book or Call tap that opened elsewhere (the NAVI page's own
                                            Book link), so its question is asked once, wherever it is answered
     renderWallet(el, m)                    Wallet › Bookings, the one Bookings section
   One list, one question per tap (24 Nov 2026): the NAVI page asks "Did you book it?" in the conversation as soon as Book is tapped
   there. When the person comes back while that question is on screen, it is the question: the sheet is not shown as well. When it is
   not on screen (the NAVI page was closed), the sheet asks, and its answer also settles the conversation's question
   (the "navi:booking" event), so neither is asked twice.
   NAVI never holds a table, never fills in a booking site for the person, never sees a card number or a password: Book opens the
   venue's own page and the person books there. "Did you book it?" shows when they come back to LETSNAVI (visibilitychange); only
   "Yes, save it" puts a booking in the Wallet. */
(function(){
'use strict';
const BC=window.NAVI_BOOKCORE,BS=window.NAVI_BOOKINGS;if(!BC||!BS)return;
const store=()=>{try{return window.localStorage;}catch(e){return null;}};
BS.migrate(store()); // the NAVI page's first-version bookings, rewritten once in the one shape, none lost
/* Tells the NAVI page (its Your bookings strip, its question in the conversation) that the list changed. */
const changed=(id,answer)=>{try{document.dispatchEvent(new CustomEvent('navi:booking',{detail:{id,answer}}));}catch(e){}};
const escH=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=msg=>{try{if(typeof toast==='function'){toast(msg);return;}}catch(e){}};
const tzOf=m=>{try{if(typeof TZQ==='function')return TZQ(m);}catch(e){}return 'America/Chicago';};
const cityNow=()=>{try{if(typeof cityOf==='function')return cityOf();}catch(e){}return 'houston-tx';};
/* The city's own date, YYYY-MM-DD: a booking for tonight in Houston is tonight on a phone set to London too. */
const todayIn=m=>new Date().toLocaleDateString('en-CA',{timeZone:tzOf(m||cityNow())});
const APPLE=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
/* "houston-tx" as "Houston, TX". */
const cityName=m=>{const p=String(m||'').split('-'),st=p.length>1?p.pop().toUpperCase():'';return p.map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')+(st?', '+st:'');};
/* Directions by the place's name and city, never bare coordinates: Apple Maps on an iPhone or iPad, Google Maps everywhere else. */
function dirUrl(b){
  const q=[b.name,cityName(b.m)].filter(Boolean).join(', ');
  return APPLE?'https://maps.apple.com/?q='+encodeURIComponent(q)+(b.xy?'&sll='+b.xy[1]+','+b.xy[0]:''):'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
}
/* Leaves for the link: a web page in a new tab, a number through a real tel: link (the dialler on a phone). */
function go(url){
  if(!url)return;
  if(/^tel:/.test(url)){const a=document.createElement('a');a.href=url;a.hidden=true;document.body.appendChild(a);a.click();a.remove();return;}
  window.open(url,'_blank','noopener');
}
/* "Sat, Dec 5 · 7:30 PM · Table for 4" */
function whenLine(b,today){
  const bits=[];
  if(b.date){
    const d=Date.parse(b.date+'T12:00:00Z'),t=Date.parse(today+'T12:00:00Z'),n=Math.round((d-t)/864e5);
    bits.push(n===0?'Today':n===1?'Tomorrow':new Date(d).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}));
  }else bits.push('Day not set');
  if(b.time)bits.push(BC.filledLine({time:b.time}));
  if(b.party)bits.push(`Table for ${b.party}`);
  return bits.join(' · ');
}

/* ---- styles, in the Atlas look: NAVI red outline primary, 44 px targets, light and dark from the page's own colours */
const css=`
.bkask{position:fixed;z-index:21;left:12px;right:12px;bottom:calc(var(--tabh,58px) + 12px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;padding:16px;border-radius:18px;
  background:var(--panel-solid,#0d0d10);border:1px solid var(--line-2,#2A2C33);color:var(--text,#fff);box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:var(--mono)}
.bkask[hidden]{display:none}
.bkask .bkeye{font-family:var(--pixel);font-size:10.5px;letter-spacing:.18em;color:var(--brand-text,#FF1238)}
.bkask h2{margin:4px 0 2px;font-size:19px;font-weight:700;color:var(--text,#fff)}
.bkask .bkwhat{font-size:14px;color:var(--muted,#9b9ba1);line-height:1.45}
.bkask .bkwhat b{color:var(--body,#ececee);font-weight:600}
.bkask .bkwhen{display:flex;gap:8px;margin-top:10px}
.bkask .bkwhen label{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted,#9b9ba1)}
.bkask .bkwhen input{width:100%;min-width:0;box-sizing:border-box;height:44px;border-radius:12px;border:1px solid var(--line-2,#2A2C33);background:transparent;color:var(--text,#fff);padding:0 10px;font:inherit;font-size:15px;color-scheme:dark}
.bkrow{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}
.bkbtn{min-height:44px;padding:0 18px;border-radius:999px;border:1.5px solid var(--brand,#FF1238);background:transparent;color:var(--text,#fff);font-family:var(--mono);font-size:15px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.bkbtn:hover{background:rgba(var(--tint),.10)}
.bkbtn:focus-visible{outline:2px solid var(--brand,#FF1238);outline-offset:2px}
.bkbtn.ghost{border:1px solid var(--line-2,#2A2C33);color:var(--body,#ececee);font-weight:600}
/* The primary keeps its NAVI red border (Ammar's rule for primary buttons, 12 and 19 Nov) where listing.js tags bordered buttons
   .glowbtn for a quiet edge; the second button stays quiet. */
.bkbtn.bkbtn:not(.ghost),.bkbtn.bkbtn:not(.ghost):hover,.bkbtn.bkbtn:not(.ghost):focus-visible{border-color:var(--brand,#FF1238)!important}
.bkbtn.sm{min-height:44px;padding:0 14px;font-size:14px}
.bkask .bkrow .bkbtn:first-child{flex:1}
.bklist{display:flex;flex-direction:column;gap:10px;margin-top:10px}
.bkitem{border:1px solid var(--line-2,#2A2C33);border-radius:14px;padding:12px}
.bkitem .bkn{display:block;width:100%;min-height:44px;padding:0;border:0;background:none;text-align:left;cursor:pointer;font-family:var(--mono);font-size:16px;font-weight:700;color:var(--text,#fff)}
.bkitem .bkw{font-size:13.5px;color:var(--muted,#9b9ba1);margin-top:2px;line-height:1.4}
.bkitem .bktag{display:inline-block;margin-left:6px;font-family:var(--pixel);font-size:10.5px;letter-spacing:.08em;color:var(--brand-text,#FF1238)}
.bkitem .bkrow{margin-top:10px;gap:8px}
.bknote{font-size:12.5px;color:var(--faint,#6c6c72);margin-top:10px;line-height:1.45}
html[data-theme=light] .bkask{background:#ffffff;border-color:#d6d7dd;box-shadow:0 14px 40px rgba(17,18,22,.16)}
html[data-theme=light] .bkask .bkwhen input{border-color:#d6d7dd;color:#111216;color-scheme:light}
html[data-theme=light] .bkbtn{color:#111216}
html[data-theme=light] .bkbtn.ghost{border-color:#d6d7dd;color:#2b2d36}
html[data-theme=light] .bkitem{border-color:#e4e5ea;background:#ffffff}
html[data-theme=light] .bkitem .bkn{color:#111216}
html[data-theme=light] .bknote{color:#6a6c78}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* ---- "Did you book it?" */
let sheet=null,asking=null,lastFocus=null;
function ensureSheet(){
  if(sheet)return sheet;
  sheet=document.createElement('section');sheet.className='bkask';sheet.id='bkAsk';sheet.hidden=true;
  sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','false');sheet.setAttribute('aria-labelledby','bkAskH');
  document.body.appendChild(sheet);
  sheet.addEventListener('keydown',e=>{if(e.key==='Escape')answer(false);});
  return sheet;
}
function closeSheet(){if(!sheet)return;sheet.hidden=true;asking=null;if(lastFocus&&document.contains(lastFocus))try{lastFocus.focus();}catch(e){}}
function showAsk(b){
  const s=ensureSheet(),today=todayIn(b.m);asking=b;lastFocus=document.activeElement;
  const how=b.provider==='phone'?'You called':b.provider&&BC.NAMES[b.provider]&&b.provider!=='venue'?`You opened ${BC.NAMES[b.provider]}`:'You opened their page';
  s.innerHTML=`<div class="bkeye">BOOKING</div><h2 id="bkAskH">Did you book it?</h2>
    <div class="bkwhat">${escH(how)} for <b>${escH(b.name)}</b>${b.date||b.party?`<br>${escH(whenLine(b,today))}`:''}</div>
    ${b.date?'':`<div class="bkwhen"><label>Day<input type="date" id="bkDay" min="${today}"></label><label>Time<input type="time" id="bkTime" value="${escH(b.time||'')}"></label></div>`}
    <div class="bkrow"><button class="bkbtn" id="bkYes" type="button">Yes, save it</button><button class="bkbtn ghost" id="bkNo" type="button">No</button></div>
    <div class="bknote">Saved in this browser, in Wallet › Bookings. NAVI does not hold tables: your booking is with ${escH(b.provider&&b.provider!=='venue'&&b.provider!=='phone'?BC.NAMES[b.provider]||'the venue':'the venue')}.</div>`;
  s.hidden=false;
  s.querySelector('#bkYes').onclick=()=>answer(true);
  s.querySelector('#bkNo').onclick=()=>answer(false);
  setTimeout(()=>{const y=s.querySelector('#bkYes');if(y&&!s.hidden)y.focus({preventScroll:true});},30);
}
function answer(yes){
  const b=asking;if(!b){closeSheet();return;}
  const S=store();
  if(!yes){BS.answerNo(S,b.id);closeSheet();changed(b.id,'no');return;}
  const day=sheet.querySelector('#bkDay'),tm=sheet.querySelector('#bkTime');
  // the picker starts empty: a day is saved only when the person picks one (never today by default), and never a day gone
  if(day&&day.value&&day.value<todayIn(b.m)){say('Pick today or a later day, or leave the day empty.');day.focus();return;}
  const date=day&&day.value?day.value:b.date||'',time=tm&&tm.value||b.time||'';
  // the day is part of which booking this is, so a day chosen here makes it a new entry and the dayless one goes
  const r=BS.add(S,{...b,date,day:date,time,status:'booked',id:date===(b.date||'')?b.id:''});
  if(r.ok&&r.entry.id!==b.id)BS.remove(S,b.id);
  closeSheet();
  if(r&&r.ok){say(`Saved: ${b.name}. It is in Wallet › Bookings.`);refreshWallet();changed(b.id,'yes');if(r.entry.id!==b.id)changed(r.entry.id,'yes');}
  else say('This browser is not keeping bookings (a private window, or site data is blocked), so it was not saved.');
}
/* Shown when the person comes back to LETSNAVI after Book: the tab or the app is visible again. pageshow covers a page restored
   from the back-forward cache, focus the desktop browsers that keep the tab visible. */
function onReturn(){
  if(document.visibilityState==='hidden'||asking)return;
  const b=BS.takePending(store());if(!b)return;
  // the NAVI page's own question for this tap is on screen: that is the one question
  const q=[...document.querySelectorAll('[data-bkask]')].find(el=>el.dataset.bkask===b.id);
  if(q&&q.isConnected&&q.getClientRects().length&&!(q.closest('[hidden]')))return;
  showAsk(b);
}
document.addEventListener('visibilitychange',onReturn);
window.addEventListener('pageshow',e=>{if(e.persisted)onReturn();});
window.addEventListener('focus',()=>{const p=BS.peekPending(store());if(p&&Date.now()-p.at>1500)onReturn();});

/* ---- the calls the other parts make */
function entryOf(card,link,opts){
  const c=card||{},pl=c.place||c.record||c,o=opts||{},pre=link.prefilled||{};
  return {name:c.name||pl.name||c.n||pl.title||c.title,m:c.m||pl.m||pl.market_slug,db:c.db||pl.db||(c.id&&/^[0-9a-f-]{36}$/i.test(c.id)?c.id:''),
    pid:c.pid!=null?c.pid:c.i!=null?c.i:'',placeId:c.placeId,
    date:pre.date||((d=>d&&(!o.today||d>=o.today)?d:'')(BC.dateOf(o.date)))||'',time:pre.time||BC.timeOf(o.time)||'',party:pre.party||BC.partyOf(o.party)||'',
    provider:link.provider,url:/^https?:/.test(link.url)?link.url:'',tel:BC.callLink(pl)||'',xy:c.xy||(isFinite(pl.longitude)&&isFinite(pl.latitude)?[+pl.longitude,+pl.latitude]:null),
    c:c.c||pl.c||pl.primary_navi_category||''};
}
/* Book: opens where bookLink says, keeps a planned entry, and asks "Did you book it?" when the person comes back.
   Returns the link it used, so a caller can show what was filled in ("Table for 4 · Sat, Dec 5 · 7:30 PM"). */
/* The ask with the city's date, so a day already gone in that city is never filled in or saved. */
function withToday(c,opts){const o=opts||{},pl=c.place||c.record||c;return {...o,today:o.today||todayIn(c.m||pl.m||pl.market_slug)};}
/* opts.call: the person tapped Call on a place that takes bookings, so the number is dialled and asked about the same way. */
function linkFor(c,opts){
  const pl=c.place||c.record||c;
  if(opts.call){const tel=BC.callLink(pl);return tel?{kind:'call',url:tel,label:'Call',prefilled:{party:null,date:null,time:null},provider:'phone'}:{kind:'none',url:'',prefilled:{},provider:null};}
  return BC.bookLink(pl,opts);
}
/* A tap whose link opens on its own (an <a href> on the NAVI page): a planned entry and the question waiting for the return. */
function track(card,link,opts){
  const c=card||{};opts=withToday(c,opts);if(!link||!link.url||link.kind==='none')return null;
  const S=store(),r=BS.add(S,{...entryOf(c,link,opts),status:'planned'});
  if(r.ok){BS.setPending(S,r.entry.id);refreshWallet();}
  return r.entry||null;
}
function open(card,opts){
  const c=card||{};opts=withToday(c,opts);const link=linkFor(c,opts);
  if(link.kind==='none'){say(`LETSNAVI has no booking page or number for ${c.name||'this place'} yet.`);return link;}
  track(c,link,opts);
  go(link.url);
  return link;
}
function saveBooking(entry){return BS.add(store(),entry);}
function listBookings(o){
  const opt=o||{},today=opt.today||todayIn(opt.m),S=store();
  const list=opt.when==='past'?BS.past(S,today):opt.when==='all'?BS.read(S):BS.upcoming(S,today);
  return opt.status?list.filter(b=>b.status===opt.status):list;
}
/* The prompt now, for a card (a NAVI card's "I booked it", say). */
function askDidYouBook(card,opts){
  const c=card||{};opts=withToday(c,opts);const link=BC.bookLink(c.place||c.record||c,opts);
  const r=BS.add(store(),{...entryOf(c,link,opts),status:'planned'});
  if(r.entry)showAsk(r.entry);return !!r.ok;
}

/* ---- Wallet › Bookings */
let walletEl=null,walletM=null;
function refreshWallet(){if(walletEl&&document.contains(walletEl))renderWallet(walletEl,walletM);}
function renderWallet(el,m){
  if(!el)return;walletEl=el;walletM=m;
  const S=store(),ok=BS.storageOk(S),today=todayIn(m),up=ok?BS.upcoming(S,today):[];
  const head=`<div class="wlh"><span class="ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/></svg></span><b>Bookings</b></div><p>Tables you told NAVI you booked, kept in this browser, soonest first. LETSNAVI does not hold them: the booking is the one you made with the place itself.</p>`;
  if(!ok){el.innerHTML=head+`<div class="empty"><b>This browser is not keeping bookings</b>A private window or blocked site data keeps nothing. Bookings you save here will not stay.</div>`;return;}
  if(!up.length){el.innerHTML=head+`<div class="empty folk">${NAVI_FOLK.html('table')}<b>No bookings yet</b>Tap Book on a place, or ask NAVI for a table. When you book it on the place’s own page and say so, it shows here.</div>`;return;}
  el.innerHTML=head+`<div class="bklist">${up.map((b,i)=>`<div class="bkitem" data-bk="${i}">
      <button class="bkn" data-a="place" type="button" aria-label="Show ${escH(b.name)} on the map">${escH(b.name)}${b.status==='planned'?'<span class="bktag">NOT CONFIRMED</span>':''}</button>
      <div class="bkw">${escH(whenLine(b,today))}${b.provider&&b.provider!=='venue'&&b.provider!=='phone'&&BC.NAMES[b.provider]?' · '+escH(BC.NAMES[b.provider]):''}${b.m&&b.m!==m?' · '+escH(cityName(b.m)):''}</div>
      <div class="bkrow">${b.status==='planned'?`<button class="bkbtn sm" data-a="yes" type="button" aria-label="I booked ${escH(b.name)}">I booked it</button>`:''}
        ${b.tel?`<button class="bkbtn sm${b.status==='planned'?' ghost':''}" data-a="call" type="button" aria-label="Call ${escH(b.name)}">Call</button>`:''}
        <button class="bkbtn sm ghost" data-a="dir" type="button" aria-label="Directions to ${escH(b.name)}">Directions</button>
        ${b.url?`<button class="bkbtn sm ghost" data-a="open" type="button" aria-label="Open the booking page for ${escH(b.name)}">Booking page</button>`:''}
        <button class="bkbtn sm ghost" data-a="rm" type="button" aria-label="Remove ${escH(b.name)} from your list">Remove</button></div></div>`).join('')}</div>
    <div class="bknote">Remove takes it off this list only. To cancel the table itself, use the booking page or call the venue.</div>`;
  el.querySelectorAll('[data-bk]').forEach(row=>{
    const b=up[+row.dataset.bk];
    row.addEventListener('click',e=>{
      const a=e.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
      if(k==='call')go(b.tel);
      else if(k==='dir')go(dirUrl(b));
      else if(k==='open')go(b.url);
      else if(k==='yes'){showAsk(b);}
      else if(k==='place'){if(typeof openSavedPlace==='function')openSavedPlace({name:b.name,m:b.m,xy:b.xy,c:b.c,db:b.db});}
      else if(k==='rm'){const r=BS.cancel(store(),b.id);say(r.ok?`${b.name} is off your list. The venue still has it until you cancel with them.`:'This browser could not change the list.');renderWallet(el,m);changed(b.id,'removed');}
    });
  });
}

window.NAVI_BOOKING={bookLink:BC.bookLink,callLink:BC.callLink,open,track,saveBooking,listBookings,askDidYouBook,renderWallet,refreshWallet,go,dirUrl,whenLine};
})();
