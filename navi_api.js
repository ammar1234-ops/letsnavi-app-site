/* NAVI 1.0 on Atlas (Ammar, 19 Nov 2026): "ask navi" and "navi concierge" are the same NAVI running it, and it is the real one.
   Every question goes to the concierge API (POST /api/concierge/query, same origin through vercel.json). The API reads the question,
   searches LETSNAVI's data and writes the reply, and it alone decides when a question is hard enough for a model.
   Its records become cards in the listing format and the stops of a tour on the map.
   The in-browser brain (navi_brain.js) answers only when the API cannot be reached or the person asks for it, and the answer says so.
   The search bar at the top never comes here: it matches by code and asks only the backend's place search (index.html). */
(function(){
const QUERY='/api/concierge/query',LOGIN='/api/auth/login',WAIT=60000,MAX_STOPS=6;
// sid: the conversation NAVI 1.0 is keeping, so a follow-up ("too far", "something cheaper") is read against what came before.
let sid=null,lastView=null,viaTour=false,cssOn=false,seq=0;

function css(){
  if(window.NAVI_BRAIN&&NAVI_BRAIN.css)NAVI_BRAIN.css();
  if(cssOn)return;cssOn=true;const s=document.createElement('style');s.id='naviApiCss';s.textContent=`
  .nv-off{margin:6px 0 2px;font-size:13px;line-height:1.45;color:var(--accent)}
  .nv-out .nb-ph{position:relative}
  .nv-credit{position:absolute;right:8px;bottom:6px;padding:2px 7px;border-radius:999px;background:rgba(0,0,0,.6);font-size:11px;color:#d0d0d0}
  .nv-next{margin-top:16px}
  .nv-left{margin-top:12px}
  .nv-in{display:grid;gap:8px;max-width:360px;margin-top:14px}
  .nv-in input{height:42px;padding:0 14px;border-radius:12px;border:1px solid #131316;background:#09090b;color:#fff;font-family:var(--mono);font-size:16px}
  .nv-in input:focus{outline:0;border-color:var(--accent)}
  .nv-err{min-height:1.2em;font-size:13px;color:var(--accent)}
  .nv-in select{height:42px;padding:0 34px 0 14px;border-radius:12px;border:1px solid #131316;background:#09090b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a8a92' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center/14px;color:#fff;font-family:var(--mono);font-size:16px;appearance:none;-webkit-appearance:none;min-width:0;width:100%}
  .nv-in select:focus{outline:0;border-color:var(--accent)}
  .nv-in select:invalid{color:#8a8a92}
  .nv-up{display:grid;gap:8px}
  .nv-up[hidden]{display:none}
  .nv-dob{border:0;margin:0;padding:0;min-width:0;display:grid;gap:6px}
  .nv-dob legend{padding:0 0 6px;font-size:12px;letter-spacing:.04em;color:#8a8a92}
  .nv-dob>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr) minmax(0,1.15fr);gap:8px}
  .nv-dob select{padding:0 26px 0 12px;background-position:right 9px center}
  .nv-ok{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45;color:#c9c9ce;cursor:pointer}
  .nv-ok input{flex:none;width:18px;height:18px;margin:1px 0 0;accent-color:var(--accent);cursor:pointer}
  .nv-ok a{color:inherit;text-decoration:underline;text-underline-offset:2px}
  /* Sign in, Create account and Continue follow the app's primary button (colour direction C, 23 Nov 2026): a NAVI red border on the
     surface, not a red fill, the words in the text colour, as Plan my day and Sign in in Profile */
  .nv-in .nb-btn.red{background:#09090b;border:1.5px solid var(--brand);color:#fff}
  /* the NAVI page greys every button's border (index.html, .askpanel .nb-btn, !important); these three keep the red one */
  .askpanel .nv-in .nb-btn.red{border-color:var(--brand) !important}
  .nv-in .nb-btn.red:not([disabled]):hover{background:#141417;border-color:var(--brand)}
  html[data-theme=light] .nv-in .nb-btn.red{background:#FFFFFF;border-color:var(--brand);color:#111216}
  html[data-theme=light] .nv-in .nb-btn.red:not([disabled]):hover{background:#F0F0F3;border-color:var(--brand)}
  .nv-in .nb-btn[disabled]{opacity:.45;cursor:default}
  .nv-alt{justify-self:start;padding:2px 0;border:0;background:none;color:#8a8a92;font-family:var(--mono);font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
  .nv-alt:hover{color:#fff}
  .nv-h{display:block;font-size:15px;color:#fff}
  .nv-p{margin:0;font-size:13px;line-height:1.5;color:#c9c9ce}
  html[data-theme=light] .nv-in select{border-color:#D6D7DD;background-color:#F6F6F8;color:#111216}
  html[data-theme=light] .nv-in select:focus{border-color:var(--accent)}
  html[data-theme=light] .nv-in select:invalid,html[data-theme=light] .nv-dob legend,html[data-theme=light] .nv-alt{color:#6A6C78}
  html[data-theme=light] .nv-ok,html[data-theme=light] .nv-p{color:#3A3C46}
  html[data-theme=light] .nv-alt:hover,html[data-theme=light] .nv-h{color:#111216}
  html[data-theme=light] .nv-off{color:var(--accent-2)}
  html[data-theme=light] .nv-credit{background:rgba(255,255,255,.9);color:#6A6C78;box-shadow:0 1px 4px rgba(17,18,22,.12)}
  html[data-theme=light] .nv-in input{border-color:#D6D7DD;background:#F6F6F8;color:#111216}
  html[data-theme=light] .nv-in input:focus{border-color:var(--accent)}
  html[data-theme=light] .nv-err{color:var(--accent-2)}`;
  document.head.appendChild(s);
}

const cityName=m=>title(nice(m));
const marketOf=q=>cityIn(q.toLowerCase())||current||cityOf();
/* The city a question is asked for (AT-07, 5 Dec 2026): a shared link's own city (index.html, opts.market) first; then a city in the
   words, or the one open; with neither (NAVI opened first), the visitor's own city (index.html homeCity), not the hard default. */
async function marketAsk(q,opts={}){
  if(opts.market&&MARKETS.some(r=>r[0]===opts.market))return opts.market;
  if(!cityIn(q.toLowerCase())&&!current&&typeof homeCity==='function')return homeCity();
  return marketOf(q);
}
/* Where the person is, only when they shared it and it is in the city asked about. */
function nearOf(m){
  if(typeof me==='undefined'||!me)return null;
  const at=me.getLngLat(),r=MARKETS.find(x=>x[0]===m);
  if(!r||Math.hypot(r[3]-at.lng,r[2]-at.lat)>1.2)return null;
  return `${at.lat.toFixed(5)},${at.lng.toFixed(5)}`;
}
/* The map box on screen, for a question typed over the map: NAVI answers for the part of town in view (Ammar, 25 Dec 2026: "wherever you
   are zoomed in on the map should be the area that is searched"). It is measured between the search bar and the chat bar: a tilted camera
   sees nearly two screens past the middle along its top edge (map.getBounds), and picks came from out there.
   A tour leaves the camera on one stop, so until the person moves the map themselves the box from before the tour is kept. */
['mousedown','touchstart','wheel'].forEach(e=>map.getCanvasContainer().addEventListener(e,()=>{viaTour=false;},{passive:true}));
document.addEventListener('click',e=>{if(e.target.closest('#zoomIn,#zoomOut,#locBtn,#searchList,#cityMenu,#listRows'))viaTour=false;});
const boxOf=pts=>{const n=v=>+v.toFixed(5),x=pts.map(p=>p.lng),y=pts.map(p=>p.lat);return {south:n(Math.min(...y)),west:n(Math.min(...x)),north:n(Math.max(...y)),east:n(Math.max(...x))};};
function onScreen(){
  const c=map.getContainer(),w=c.clientWidth,h=c.clientHeight,top=h*0.22,low=h*0.8;
  return boxOf([[0,top],[w,top],[w,low],[0,low]].map(p=>map.unproject(p)));
}
function viewOf(m,opts){
  if(!opts.explore||mode!=='city'||current!==m||map.getZoom()<9)return null;
  if(lastView&&lastView.m===m&&viaTour)return lastView.box;
  const box=onScreen();
  lastView={m,box};return box;
}
/* What the next question is about while the tour has the camera: the part of town the last one was asked for or, when most of its answer
   is somewhere else ("tacos in Montrose" asked over the Heights, then "something cheaper"), the part of town the answer is in. */
function answerArea(stops,m){
  const at=stops.map(s=>({lng:s.xy[0],lat:s.xy[1]})),b=lastView&&lastView.m===m?lastView.box:null;
  if(!at.length||(b&&at.filter(p=>p.lng>=b.west&&p.lng<=b.east&&p.lat>=b.south&&p.lat<=b.north).length*2>=at.length))return;
  lastView={m,box:boxOf(at.flatMap(p=>[{lng:p.lng-0.01,lat:p.lat-0.01},{lng:p.lng+0.01,lat:p.lat+0.01}]))};
}

/* "Near me" is where the person is, never the part of the map on screen (Ammar, 25 Dec 2026: "Anytime someone says near me, Navi should
   take the location"). NEARBY says it without "me"; asked about an open place (index.html placeAsk) that is near the place. */
const NEAR_ME=/\b(?:near(?:est)?|close(?:st|r)?|next|around|by)(?: to)? (?:me|us(?![ -]?\d)|my|where i)\b|\b(?:from|of) (?:me|my (?:place|house|home|location|hotel))\b|\bcerca de mi\b|\bmy (?:location|area|neighbou?rhood)\b/i,
  NEARBY=/\bnear ?by\b|\bclose ?by\b|\bclosest\b|\bnearest\b|\bwalking distance\b/i;
const fromMe=q=>{const s=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'');return NEAR_ME.test(s)||(NEARBY.test(s)&&!(typeof placeAsk!=='undefined'&&placeAsk));};
function locate(){
  return new Promise(res=>{
    if(!navigator.geolocation){res(null);return;}
    navigator.geolocation.getCurrentPosition(p=>res([p.coords.longitude,p.coords.latitude]),()=>res(null),{enableHighAccuracy:false,timeout:5000,maximumAge:6e4});
  });
}
/* Where the person is now. It is read again when the last reading is over two minutes old, since they may have moved since the app opened;
   an older reading is used rather than keeping the answer waiting for more than a second and a half. */
let hereAt=0;
async function findMe(){
  const had=typeof me!=='undefined'&&me;if(had&&Date.now()-hereAt<12e4)return;
  const at=await(had?Promise.race([locate(),new Promise(r=>setTimeout(r,1500,null))]):locate());
  if(at){setMe(at);hereAt=Date.now();}
}
/* The person's own city, for "near me" asked with the map somewhere else. A city in the words still wins ("near me in Austin"). */
function cityOfMe(q){
  if(cityIn(q.toLowerCase())||typeof me==='undefined'||!me)return null;
  const at=me.getLngLat(),r=MARKETS.reduce((b,x)=>Math.hypot(x[3]-at.lng,x[2]-at.lat)<Math.hypot(b[3]-at.lng,b[2]-at.lat)?x:b);
  return nearOf(r[0])?r[0]:null;
}
async function post(url,body){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),WAIT);
  try{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body),signal:ctl.signal});
    let j=null;try{j=await r.json();}catch(e){}
    return {status:r.status,j};
  }finally{clearTimeout(t);}
}
const errText=(j,fallback)=>j&&typeof j.detail==='string'&&j.detail?j.detail:fallback;
async function send(body){
  const b={...body};let r=await post(QUERY,b);
  // a map box the city cannot search is refused before a question is taken: ask again without it
  if(r.status===422&&b.view){delete b.view;r=await post(QUERY,b);}
  // the conversation is gone or belongs to another account (a guest who has just signed in): start a new one
  if(r.status===404&&b.session_id){sid=null;delete b.session_id;r=await post(QUERY,b);}
  return r;
}

async function ask(q,box,opts={}){
  css();
  // an account that owes the age and Terms check answers it before NAVI does
  if(pending){box._nv={q,opts};typeInto(box.querySelector('.txt'),esc('Before NAVI answers, your account needs one thing.'),12);showCheck(box,pending);if(opts.explore)openAsk();return;}
  // the map's places help NAVI's answer, but a question never waits on a slow map for more than 6 s (build 38 review)
  if(!ready)await new Promise(r=>{map.once('load',r);setTimeout(r,6000);});
  let m=await marketAsk(q,opts),view=viewOf(m,opts);
  const my=++seq,mine=fromMe(q);box._nv={q,opts};
  if(opts.explore)cbSay('navi',cityName(m).toUpperCase(),'Thinking\u2026');
  // "near me" needs to know where the person is: the browser asks once, and a no leaves the question to the map in view or the city
  if(mine){await findMe();m=cityOfMe(q)||m;}
  const near=nearOf(m);
  if(mine&&near){ // the map in view has no say, and a follow-up during the tour is still about where they are
    const [y,x]=near.split(',').map(Number);view=null;lastView={m,box:boxOf([{lng:x-0.04,lat:y-0.035},{lng:x+0.04,lat:y+0.035}])};
  }
  box._view=view;
  const body={message:q.slice(0,1000),market_slug:m};if(sid)body.session_id=sid;if(view)body.view=view;if(near)body.near=near;
  let r;try{r=await send(body);}catch(e){console.error(e);if(my===seq)offline(q,box,opts);return;}
  // not for an answer a new conversation has already let go (New chat or History during the wait: the box is gone)
  if(r.status===200&&r.j&&my===seq&&box.isConnected)warmFirst(r.j.items,m);
  // the answer is matched to the map's own places, in any city: wait for every city's places (per-city data, 23 Nov 2026)
  if(typeof placesFor==='function')await placesFor(null);
  // and the answer city's extra places (index.html moreFor), so a place among them is its own pin; at most 3 s
  if(typeof moreFor==='function')await Promise.race([moreFor(m),new Promise(w=>setTimeout(w,3000))]);
  // and the city's details (photos, hours, kind), so a card for a place the map has is drawn as the map draws it
  if(typeof details==='function'){try{box._D=await details(m);}catch(e){box._D={};}}
  if(!box.isConnected)return; // a new conversation was started while NAVI was thinking
  const j=r.j;
  if(r.status===200&&j&&typeof j.reply==='string'){await honest(j,view,m,q);if(!box.isConnected)return;}
  // an answer that arrives after a newer question is written into its own place in the conversation and nothing else
  if(my!==seq){if(r.status===200&&j&&typeof j.reply==='string'){box.classList.add('nb');typeInto(box.querySelector('.txt'),esc(j.reply),12,()=>render(box,j,(j.items||[]).map(it=>stopOf(it,m)).filter(Boolean).slice(0,MAX_STOPS),!!near));}return;}
  if(r.status===200&&j&&typeof j.reply==='string'){show(box,j,m,opts,!!near);return;}
  if([401,402,403,409,422,429].includes(r.status)){
    const text=errText(j,r.status===401?'Sign in to keep asking NAVI.':'NAVI could not answer that.');
    refuse(box,q,opts,text,r.status===401||/sign in/i.test(text));return;
  }
  offline(q,box,opts);
}

/* NAVI 1.0 said no (a guest's questions are used up, a month's limit, a city it is not in). Its own sentence is shown,
   with a sign in where that is the way on. The password goes from the form straight to the API and is never kept. */
function refuse(box,q,opts,text,signin){
  const meta=box.querySelector('.meta');if(meta)meta.textContent='NAVI 1.0';
  typeInto(box.querySelector('.txt'),esc(text),12);
  const form=signin?signForm():'';
  box.querySelectorAll('.nv-refuse').forEach(n=>n.remove());
  box.querySelector('.acts').insertAdjacentHTML('beforebegin',`<div class="nv-refuse">${form}<div class="nb-btns"><button class="nb-btn" data-nv="local">Answer from the map\u2019s data instead</button></div></div>`);
  if(opts.explore){
    if(typeof tourRest==='function')tourRest();
    cbSay('navi','NAVI 1.0',esc(text));
    if(signin)openAsk();
    else{$('cbCard').innerHTML='<div class="tourask"><button data-nvl="1">Answer from the map\u2019s data</button></div>';$('cbCard').onclick=e=>{if(e.target.closest('[data-nvl]'))offline(q,box,opts,true);};}
  }
  $('apBody').scrollTop=$('apBody').scrollHeight;
}

/* ---- sign in, sign up and the one-time age and Terms check (23 Nov 2026)
   The same rule as the app (navi_mobile sign_in_panel.dart, legal_check_page.dart) and the server (domain/legal.py): sign up sends a
   date of birth, and the Terms and Privacy versions once they are in force; a signed in account that has not confirmed its age or
   accepted the Terms in force is asked once, and NAVI waits until it answers. The server checks the age and says no in its own words.
   Sign up goes to /api/auth/register on this host, so the campus campaign cookie (path /api/auth on app.letsnavi.com) goes with it. */
const AC=window.NAVI_ACCOUNT_CORE,REGISTER='/api/auth/register',VERSIONS='/api/legal/versions',ME='/api/auth/me',ACCEPT='/api/legal/accept',
  DOB='/api/me/date-of-birth',LOGOUT='/api/auth/logout',REFERRAL='/api/auth/referral',SIGNED='atlas.signedin';
let versions=null,pending=null;
async function get(url){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),WAIT);
  try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:ctl.signal});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,j};}
  finally{clearTimeout(t);}
}
async function loadVersions(){try{const r=await get(VERSIONS);if(r.status===200&&r.j){versions=r.j;return r.j;}}catch(e){}return null;}
const flag=on=>{try{on?localStorage.setItem(SIGNED,'1'):localStorage.removeItem(SIGNED);}catch(e){}};
const opt=(v,t)=>`<option value="${esc(String(v))}">${esc(String(t))}</option>`;
function dobHtml(){
  let days='';for(let d=1;d<=31;d++)days+=opt(d,d);
  return `<fieldset class="nv-dob"><legend>Date of birth</legend><div>`+
    `<select name="bday" required autocomplete="bday-day" aria-label="Day of birth"><option value="">Day</option>${days}</select>`+
    `<select name="bmonth" required autocomplete="bday-month" aria-label="Month of birth"><option value="">Month</option>${AC.MONTHS.map((m,i)=>opt(i+1,m.slice(0,3))).join('')}</select>`+
    `<select name="byear" required autocomplete="bday-year" aria-label="Year of birth"><option value="">Year</option>${AC.years().map(y=>opt(y,y)).join('')}</select>`+
    `</div></fieldset>`;
}
function consentText(askAge,v){
  return AC.consentParts(askAge,v).map(p=>typeof p==='string'?esc(p):`<a href="${esc(p[1])}" target="_blank" rel="noopener">${esc(p[0])}</a>`).join('');
}
const consentHtml=(askAge,v)=>`<label class="nv-ok"><input type="checkbox" name="agree"><span data-consent>${consentText(askAge,v)}</span></label>`;
function signForm(){
  return `<form class="nv-in" novalidate data-mode="in">`+
    `<input name="identifier" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Email or phone" aria-label="Email or phone">`+
    `<input name="password" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">`+
    `<div class="nv-up" hidden><select name="heard" required aria-label="How did you hear about LETSNAVI?"><option value="">How did you hear about us?</option>${AC.HEARD.map(([v,t])=>opt(v,t)).join('')}</select>`+
    `<input name="referral" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="Referral code (optional)" aria-label="Referral code, optional">`+
    `${dobHtml()}${consentHtml(true,versions)}</div>`+
    `<div class="nb-btns" style="margin-top:0"><button type="submit" class="nb-btn red">Sign in</button></div><div class="nv-err" role="alert"></div>`+
    `<button type="button" class="nv-alt" data-nvmode>Create a new account</button></form>`;
}
const dobOf=f=>AC.birthDate(f.elements.bday.value,f.elements.bmonth.value,f.elements.byear.value);
const dobChosen=f=>!!(f.elements.bday.value&&f.elements.bmonth.value&&f.elements.byear.value);
/* Create account and Continue stay off until the date and the box are given, as in the app. */
function gate(f){
  const go=f.querySelector('[type=submit]');if(!go)return;
  if(f.dataset.mode==='up')go.disabled=!(f.elements.agree.checked&&dobChosen(f));
  else if(f.dataset.mode==='check'){const s=f._nv;go.disabled=!((!s.askAge||dobChosen(f))&&(!(s.askAge||s.askTerms)||(f.elements.agree&&f.elements.agree.checked))&&(!s.askTerms||AC.inForce(versions)));}
}
function drawConsent(f,askAge,v){const c=f.querySelector('[data-consent]');if(c)c.innerHTML=consentText(askAge,v);if(f.elements.agree)f.elements.agree.checked=false;gate(f);}
function setMode(f,up){
  f.dataset.mode=up?'up':'in';f.querySelector('.nv-up').hidden=!up;
  const pw=f.elements.password;pw.autocomplete=up?'new-password':'current-password';pw.placeholder=up?`Password, at least ${AC.PASSWORD_MIN} characters`:'Password';
  f.querySelector('[type=submit]').textContent=up?'Create account':'Sign in';
  f.querySelector('[data-nvmode]').textContent=up?'I already have an account':'Create a new account';
  f.querySelector('.nv-err').textContent='';
  if(up){drawConsent(f,true,versions);if(!versions)loadVersions().then(v=>{if(v&&f.isConnected)drawConsent(f,true,v);});}
  else f.querySelector('[type=submit]').disabled=false;
}

/* "Before you continue": over the sign in form, in the same NAVI answer. It cannot be skipped: NAVI asks it again before any answer. */
function checkHtml(u){
  const askAge=u.date_of_birth_required===true,askTerms=u.terms_acceptance_required===true;
  return `<form class="nv-in" novalidate data-mode="check"><b class="nv-h">Before you continue</b><p class="nv-p">${esc(AC.checkIntro(askAge,askTerms))}</p>`+
    `${askAge?dobHtml():''}<div data-box>${askAge||AC.inForce(versions)?consentHtml(askAge,askTerms?versions:null):''}</div>`+
    `<div class="nb-btns" style="margin-top:0"><button type="submit" class="nb-btn red" disabled>Continue</button><button type="button" class="nb-btn" data-nvout>Sign out</button></div><div class="nv-err" role="alert"></div></form>`;
}
function showCheck(box,u){
  pending=u;css();
  box.querySelectorAll('.nv-refuse').forEach(n=>n.remove());
  document.querySelectorAll('#apLog [data-mode=check]').forEach(n=>n.closest('.nv-refuse').remove()); // one check on the page at a time
  box.querySelector('.acts').insertAdjacentHTML('beforebegin',`<div class="nv-refuse">${checkHtml(u)}</div>`);
  const f=box.querySelector('.nv-refuse form');f._nv={askAge:u.date_of_birth_required===true,askTerms:u.terms_acceptance_required===true};gate(f);
  // Terms alone wait for the versions, so the box never asks less than what will be recorded
  if(f._nv.askTerms&&!AC.inForce(versions))loadVersions().then(v=>{
    if(!f.isConnected)return;
    if(v&&!AC.inForce(v))f._nv.askTerms=false; // nothing in force after all: there is nothing to accept
    if(!f._nv.askAge&&!f._nv.askTerms){done(box,f);return;}
    if(!v){f.querySelector('.nv-err').textContent='LETSNAVI could not be reached. Check your connection.';return;}
    f.querySelector('[data-box]').innerHTML=consentHtml(f._nv.askAge,v);gate(f);
  });
  if(box.closest('#apLog'))$('apBody').scrollTop=$('apBody').scrollHeight;
}
function reask(box){
  const q=(box._nv&&box._nv.q)||box.dataset.q||'';if(!q)return;
  box.querySelector('.txt').innerHTML='';box.classList.add('thinking');ask(q,box,{});
}
function done(box,f){pending=null;f.closest('.nv-refuse').remove();toast('Thanks. You can carry on.');reask(box);}
function signedIn(box,f,u,said){
  flag(true);toast(said);
  if(AC.needsCheck(u)){showCheck(box,u);return;}
  pending=null;f.closest('.nv-refuse').remove();
  if(box.hasAttribute('data-nv-signin')){const t=box.querySelector('.txt');if(t)t.textContent='You’re signed in. Ask NAVI anything.';return;}
  reask(box);
}
/* Sign in from anywhere (Profile, Wallet): the NAVI page opens with the sign in form, Create a new account under it. Ammar, 26 Nov 2026:
   "users are not able to sign in"; the buttons only said sign in was in the app. The app calls this same function (injected_js signIn). */
function signinPanel(){
  // full-screen pages and sheets sit over NAVI's page: each closes by its own button, then any its close drew again is removed
  [...document.querySelectorAll('.nvs-sheet,body>.nvs-layer')].reverse().forEach(n=>{const b=n.isConnected&&n.querySelector('[data-x],[data-back]');if(b)try{b.click();}catch(e){console.error(e);}});
  document.querySelectorAll('.nvs-sheet,.nvs-scrim,body>.nvs-layer').forEach(n=>n.remove());
  try{if(window.NAVI_LISTING&&NAVI_LISTING.closeProfile)NAVI_LISTING.closeProfile();}catch(e){}
  css();if(typeof openAsk==='function')openAsk();
  try{if(typeof naviMode==='function')naviMode('ask');}catch(e){}
  ['apHello','apCards','apHist'].forEach(id=>{const n=document.getElementById(id);if(n)n.hidden=true;});
  const log=$('apLog');log.querySelectorAll('[data-nv-signin]').forEach(n=>n.remove());
  log.insertAdjacentHTML('beforeend',`<div class="navi" data-nv-signin><div class="who"><i class="spk">✦</i> NAVI<span class="meta">SIGN IN</span></div><div class="txt">Sign in to keep your plans and NAVI conversations.</div><div class="nv-refuse">${signForm()}</div><div class="acts"></div></div>`);
  $('apBody').scrollTop=$('apBody').scrollHeight;
}
/* why 'signout' is the person's own Sign out: auth_state.js then forgets this account's saves, plans, NAVI history and bookings here
   (AT-05; review 5 Dec 2026, finding 2). With no why (a 401 "you were signed out") only the flag goes and their things stay. */
function signedOut(el,said,why){
  const r=el.closest('.nv-refuse');if(r)r.innerHTML=signForm();
  if(why&&window.NAVI_AUTH)NAVI_AUTH.out(why);else flag(false);
  pending=null;toast(said);
}
async function register(f,box){
  const err=f.querySelector('.nv-err'),btn=f.querySelector('[type=submit]'),identifier=f.elements.identifier.value.trim(),password=f.elements.password.value;
  if(!identifier||!password){err.textContent='Enter your email or phone and a password.';return;}
  if(!f.elements.heard.value){err.textContent='Choose how you heard about LETSNAVI.';return;}
  const dob=dobOf(f);if(!dob.ok){err.textContent=dob.message;return;}
  if(!f.elements.agree.checked)return;
  btn.disabled=true;err.textContent='';
  // The box the person ticked was drawn from these versions. If they never arrived they are asked now, and a box that said less
  // than the server asks is shown again rather than sent as agreement.
  let v=versions;
  if(!v){v=await loadVersions();if(!v){err.textContent='LETSNAVI could not be reached. Check your connection.';gate(f);return;}
    if(AC.inForce(v)){drawConsent(f,true,v);err.textContent='Read the Terms of Service and the Privacy Policy, then tick the box again.';return;}}
  if(AC.inForce(v)&&!f.querySelector('[data-consent] a')){drawConsent(f,true,v);err.textContent='Read the Terms of Service and the Privacy Policy, then tick the box again.';return;}
  let r=null;try{r=await post(REGISTER,AC.registerBody({identifier,password,dateOfBirth:dob.value,heardFrom:f.elements.heard.value,referral:f.elements.referral.value},v));}catch(x){}
  if(r&&r.status===201&&r.j&&r.j.user){
    f.elements.password.value='';
    if(r.j.verification_pending)box.querySelector('.who').insertAdjacentHTML('afterend',`<p class="nv-p" style="margin:6px 0 2px">${esc('We sent a six-digit code to your email. Enter it on ')}<a href="https://letsnavi.com/pages/account" target="_blank" rel="noopener" style="color:inherit">${esc('your account page')}</a>${esc(' to confirm it.')}</p>`);
    signedIn(box,f,r.j.user,'Account created.');return;
  }
  gate(f);
  if(!r||r.status>=500||r.status===404||r.status===405){err.textContent='Sign up can’t be reached right now. Try again in a moment.';return;}
  // the Terms changed while the form was open: show the new box rather than send the old answer
  if(r.status===422&&r.j&&r.j.detail&&/current Terms|Accept the Terms/.test(String(r.j.detail))){const nv=await loadVersions();if(nv)drawConsent(f,true,nv);}
  err.textContent=AC.authMessage(r.status,r.j,{registering:true,password});
}
async function answerCheck(f,box){
  const s=f._nv,err=f.querySelector('.nv-err'),btn=f.querySelector('[type=submit]');
  btn.disabled=true;err.textContent='';
  const fail=t=>{err.textContent=t;gate(f);};
  if(s.askAge){
    const dob=dobOf(f);if(!dob.ok)return fail(dob.message);
    let r=null;try{r=await post(DOB,{date_of_birth:dob.value});}catch(x){}
    if(!r)return fail('LETSNAVI could not be reached. Check your connection.');
    if(r.status===401){signedOut(f,'You were signed out. Sign in again.');return;}
    if(AC.isUnder18Refusal(r.status,r.j,true)){
      // Under 18: the server's sentence, as it is. The account is limited by now and asked nothing more.
      pending=null;
      f.closest('.nv-refuse').innerHTML=`<div class="nv-in"><b class="nv-h">Before you continue</b><p class="nv-p">${esc(r.j.detail)}</p><p class="nv-p">You can still look around, but NAVI and posting in Community are not available on this account.</p><div class="nb-btns" style="margin-top:0"><button type="button" class="nb-btn red" data-nvout>Sign out</button><button type="button" class="nb-btn" data-nvclose>Close</button></div></div>`;
      return;
    }
    if(r.status!==200&&r.status!==409)return fail(r.status===422?'Enter your real date of birth.':AC.authMessage(r.status,r.j,{}));
    s.askAge=false; // answered (409: it already was), so a retry after a failed accept does not ask again
  }
  if(s.askTerms){
    const v=versions&&AC.inForce(versions)?versions:await loadVersions();
    if(v&&AC.inForce(v)){
      let r=null;try{r=await post(ACCEPT,{terms_version:v.terms_version,privacy_version:v.privacy_version});}catch(x){}
      if(!r)return fail('LETSNAVI could not be reached. Check your connection.');
      if(r.status===401){signedOut(f,'You were signed out. Sign in again.');return;}
      if(r.status===422){const nv=await loadVersions();if(nv)drawConsent(f,false,nv);return fail(AC.authMessage(r.status,r.j,{}));}
      if(r.status!==200&&r.status!==409)return fail('That could not be saved. Try again.');
    }else if(!v)return fail('LETSNAVI could not be reached. Check your connection.');
  }
  done(box,f);
}

/* AT-05 (5 Dec 2026, H2): when the page stops being signed in, the old account's "Before you continue" is forgotten, so it never
   holds the next guest's question. */
window.addEventListener('navi:auth',e=>{if(e.detail&&e.detail.signedIn)return;pending=null;
  document.querySelectorAll('#apLog [data-mode=check]').forEach(n=>{const r=n.closest('.nv-refuse');if(r)r.remove();});});
/* Signed in on this browser before: the account is read once, and a check it still owes is asked before NAVI's next answer. */
(function(){let was=false;try{was=localStorage.getItem(SIGNED)==='1';}catch(e){}
  if(was)get(ME).then(r=>{if(r.status===401)flag(false);else if(r.status===200&&AC.needsCheck(r.j))pending=r.j;}).catch(()=>{});})();
/* A campus QR visit that reached the page with its campaign still on: keep the same cookie the server's redirect would have set. */
(function(){const c=AC.qrCampaign(location.search);if(c)post(REFERRAL,{campaign:c}).catch(()=>{});})();

/* The in-browser brain answers, and the answer says it is not NAVI 1.0. */
function offline(q,box,opts,asked){
  box.querySelectorAll('.nv-refuse,.nv-off').forEach(n=>n.remove());
  const line=asked?'From the map\u2019s own data, not NAVI 1.0.':'NAVI 1.0 can\u2019t be reached right now, so this answer is from the map\u2019s own data.';
  box.querySelector('.who').insertAdjacentHTML('afterend',`<div class="nv-off">${line}</div>`);
  // asked about an open place, the note stays so the place stays for the next question (it is cleared when the note is closed)
  // Asked over the map, the answer is written on the NAVI page, so that page opens: the chat bar's note used to fade after 7 s and
  // the answer was never seen (Ammar, 26 Nov 2026: "it refreshes the box and doesn't answer the question. It should answer the question always").
  if(opts.explore&&typeof openAsk==='function')openAsk();
  askLocal(q,box);
}

/* ---- the answer */
/* NAVI 1.0 says "nothing that fits is on this part of the map" from its own search. The map can show more than that
   search found (critic B1: Los Tacos No. 1 pinned in view, the answer a Taco Bell in Queens). Before it is said, the
   places in view are checked; if any fit, the sentence says the picks are beyond the map and names what is here.
   Atlas has no Nearby control, so its way to share a position, Find me, is named instead. */
const NOT_HERE=/Nothing that fits is on this part of the map, so these are the nearest beyond it(?:, in [^.]*)?\./;
async function honest(j,view,m,q){
  const fix=t=>typeof t==='string'?t.replace(/Choose Nearby to search from where you are\./g,'Tap Find me on the map to search from where you are.'):t;
  j.reply=fix(j.reply);j.limitations=fix(j.limitations);
  if(!view||!(NOT_HERE.test(j.reply)||NOT_HERE.test(j.limitations||'')))return;
  let here=[];try{here=window.NAVI_BRAIN&&NAVI_BRAIN.inView?await NAVI_BRAIN.inView(q,view,m):[];}catch(e){console.error(e);}
  // a place already in the answer is left out by its name and where it is: a chain's other branch on this map (a Taco Bell here, the
  // answer's Taco Bell in Queens) is still a place here
  const given=(j.items||[]).map(it=>it.record).filter(r=>r&&r.title).map(r=>({n:norm(r.title),xy:[+r.longitude,+r.latitude]}));
  here=here.filter(f=>!given.some(g=>g.n===norm(f.properties.n)&&(!isFinite(g.xy[0])||!isFinite(g.xy[1])||KM(g.xy,f.geometry.coordinates)<0.2)));
  if(!here.length)return;
  const line=`${(j.items||[]).length===1?'This one is':'These are'} beyond this part of the map. On the map here: ${here.map(f=>f.properties.n).join(', ')}.`;
  if(NOT_HERE.test(j.reply)){j.reply=j.reply.replace(NOT_HERE,line);if(j.limitations)j.limitations=j.limitations.replace(NOT_HERE,'').trim()||null;}
  else j.limitations=j.limitations.replace(NOT_HERE,line);
  j._here=here;
}
const naive=s=>String(s).replace(/(Z|[+-]\d\d:\d\d)$/,'');
/* `starts_local` is the city's own wall clock with no zone on it, so it is read as written. */
const when=s=>{const t=Date.parse(naive(s)+'Z');return isFinite(t)?new Date(t).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC'}):'';};
function instant(local,m){
  const utc=Date.parse(naive(local)+'Z');if(!isFinite(utc))return null;
  const shown=Date.parse(new Date(utc).toLocaleString('sv-SE',{timeZone:TZQ(m)}).replace(' ','T')+'Z');
  return isFinite(shown)?new Date(utc-(shown-utc)).toISOString():null;
}
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/* The same place on this map, by name and position, so its pin, photos and busy hours are the ones the map already shows. */
function localPlace(r,m){
  const name=norm(r.title),at=[r.longitude,r.latitude];let best=null,bd=0.25;
  for(const f of window.NAVI_PLACES.features){
    const p=f.properties,c=f.geometry.coordinates;
    if(p.m!==m||Math.abs(c[1]-at[1])>0.004||Math.abs(c[0]-at[0])>0.004)continue;
    const n=norm(p.n);if(n!==name&&!n.includes(name)&&!name.includes(n))continue;
    const d=KM(c,at);if(d<bd){bd=d;best=f;}
  }
  return best;
}
function stopOf(it,m){
  const r=it.record;if(!r||!isFinite(r.latitude)||!isFinite(r.longitude)||!r.title)return null;
  const s=r.type==='event'&&r.starts_local?instant(r.starts_local,m):null,ev=!!s,hit=ev?null:localPlace(r,m);
  const db=o=>r.id&&window.NAVI_DBPINS?NAVI_DBPINS.put({...o,id:r.id},[r.longitude,r.latitude]):o;
  // a place the map has no curated pin for is the same object as its database pin, so focusing it lights that pin
  let p=hit?hit.properties
    :ev?{t:r.title,n:r.title,c:r.primary_category||'Event',m,s,v:r.venue_name||'',lc:r.venue_name||'',im:r.image_url||'',tk:r.ticket_url?1:0,tu:/^https?:\/\//i.test(r.ticket_url||'')?r.ticket_url:'',
      // the event's Navi id: the card's Tickets button asks Navi first (tickets.js), the seller's page when Navi does not sell it
      eid:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(r.id||''))?String(r.id):''}
    :{n:r.title,c:r.primary_category||'Place',m,r:r.review_count||0,ra:r.rating||0,lc:r.neighborhood||r.venue_name||'',
      _d:{pt:r.primary_type||'',pl:r.price_level||0,ph:r.image_url?[[r.image_url,r.image_credit||'',null]]:[]}};
  if(!hit&&!ev)p=db(p);
  const xy=hit?hit.geometry.coordinates:[r.longitude,r.latitude];
  return {it,r,ev,xy,f:{type:'Feature',geometry:{type:'Point',coordinates:xy},properties:p}};
}
/* A type still in its raw source form ("catering.fast_food.sandwich") is not shown; the category is. */
const kindOf=r=>r.primary_type&&!/[._]/.test(r.primary_type)?r.primary_type:r.primary_category;
function card(s,n,nearSent){
  const r=s.r,p=s.f.properties;
  const lk=(s.ev?[`${r.primary_category||'Event'} \u00b7 Event`,r.venue_name]:[kindOf(r),r.neighborhood]).filter(Boolean).join(' \u00b7 ');
  const lm=(s.ev?[when(r.starts_local),r.price_text,r.ticket_url?'Tickets on sale':'']
    :[r.rating?`\u2605 ${r.rating}`:'',r.review_count?`${(+r.review_count).toLocaleString()} reviews`:'',r.price_text||PRICE(r.price_level)]).filter(Boolean).join(' \u00b7 ');
  // "Open 24 hours" today reads so, and a close at 00:00 reads "midnight", never "closes 12 AM" (critic M7)
  const api=s.ev?null:NAVI_TIME.apiStatus(r),st=s.ev?null:api?{ok:api.open?1:0,text:api.text}:{ok:0,text:'Hours not listed'};
  const chips=[];
  if(nearSent&&r.distance_km!=null)chips.push(`${dist(r.distance_km)} from you`);
  if(r.transit_stop&&r.transit_walk_minutes!=null)chips.push(`${r.transit_walk_minutes} min walk from ${r.transit_stop}`);
  const why=s.it.reason||r.description||'';
  const sn=p.t||p.n||r.title,ent=savedEntry(p,s.xy,sn),saved=isSaved(sn,p.m,savedAt(ent)); // the map's own name, so this card and the map's card agree
  const ref=typeof p.pid==='number'?`data-pid="${p.pid}"`:p.kind==='dbplace'?`data-db="${esc(p.id)}"`:`data-p="${esc(JSON.stringify(p))}"`;
  return `<div class="nb-card" data-k="${esc(r.id)}" data-xy="${s.xy[0]},${s.xy[1]}" data-name="${esc(r.title)}" ${ref}>
    ${r.image_url?`<div class="nb-ph n1"><img src="${esc(r.image_url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="NAVI_BRAIN._drop(this)">${r.image_credit?`<span class="nv-credit">${esc(r.image_credit)}</span>`:''}</div>`:''}
    <div class="nb-hd"><span class="nb-n">${n}</span><div><div class="lk">${esc(lk)}</div><div class="ln">${esc(r.title)}</div>${lm?`<div class="lm">${esc(lm)}</div>`:''}${st?`<div class="ls ${st.ok?'ok':''}">${esc(st.text)}</div>`:''}</div></div>
    ${chips.length?`<div class="nb-chips">${chips.map(c=>`<span class="nb-chip">${esc(c)}</span>`).join('')}</div>`:''}
    ${why?`<p class="nb-why">${esc(why)}</p>`:''}
    <div class="nb-btns"><button class="nb-btn" data-nv="dir">Directions</button><button class="nb-btn lsave" data-nv="save" data-sname="${esc(sn)}" data-sm="${esc(p.m||'')}" ${savedData(ent)} aria-label="${saveLabel(saved)}" title="${saveLabel(saved)}" aria-pressed="${saved}">${saveIcon(saved)}</button><button class="nb-btn" data-nv="map">Show on map</button></div></div>`;
}
/* The concierge page's card (concierge.js) for one record: the map's own card, with NAVI 1.0's reason and the distance it gave. */
function ccOf(s,nearSent,D){
  const r=s.r,p=s.f.properties,d=p.i!=null&&D?D[p.i]||{}:(p._d||{}),chips=[];
  if(nearSent&&r.distance_km!=null)chips.push(`${dist(r.distance_km)} from you`);
  if(r.transit_stop&&r.transit_walk_minutes!=null)chips.push(`${r.transit_walk_minutes} min walk from ${r.transit_stop}`);
  return {p,xy:s.xy,d,r,why:s.it.reason||r.description||'',chips,when:s.ev?when(r.starts_local):''};
}
function render(box,j,stops,nearSent){
  if(box._nvDone)return;box._nvDone=1;
  box._here=j._here||[];
  const here=box._here.length?`<div class="plq nv-next">${box._here.map((f,i)=>`<button data-nvh="${i}">${esc(f.properties.n)}</button>`).join('')}</div>`:'';
  const notes=[j.limitations,...(j.unmet||[]).map(u=>`Not matched: ${u}`),j.clarification&&!j.reply.includes(j.clarification)?j.clarification:''].filter(Boolean);
  const next=(j.clarification_options||[]).length?j.clarification_options:(j.next_steps||[]);
  const left=j.questions_left==null?'':`<div class="nb-fine nv-left">${j.questions_left===0?'That was your last question for now.':`${j.questions_left} question${j.questions_left===1?'':'s'} left.`}</div>`;
  // a plan is drawn as a timeline; any other answer as the map's cards, three in full and the rest as rows (concierge.js)
  const os=window.NAVI_CC?stops.map(s=>ccOf(s,nearSent,box._D)):null,m=stops.length?stops[0].f.properties.m:null;
  const cards=os?(j.kind==='itinerary'&&os.length>1?NAVI_CC.plan(os,j.reply,m):NAVI_CC.list(os)):stops.map((s,i)=>card(s,i+1,nearSent)).join('');
  box.querySelector('.acts').insertAdjacentHTML('beforebegin',`<div class="nv-out">${notes.length?`<div class="nb-notes">${notes.map(x=>`<div class="nb-note">${esc(x)}</div>`).join('')}</div>`:''}${here}${cards}${next.length?`<div class="plq nv-next">${next.map(t=>`<button data-nq="${esc(t)}">${esc(t)}</button>`).join('')}</div>`:''}${box._unread?`<div class="nb-btns"><button class="nb-btn" data-nv="local">Answer from the map’s data instead</button></div>`:''}${left}</div>`);
  setTimeout(()=>{$('apBody').scrollTop=box.offsetTop-12;},200);
}
/* Every answer with places can end in a tour that moves the map (Ammar, 19 Nov). On the NAVI page it waits for "Show these on the map"
   (the concierge design, 24 Nov 2026), so the page is not taken away while the answer is read; asked over the map, it starts by itself. */
/* Ammar's iPhone test, 4 Dec 2026: the tour flew into blurry photos that stuttered when it started before Explore was used. The NAVI
   page slides away first, and the tour waits, alongside its own wait, for index.html tourWarm (the city landed, the photos on, the first
   stop's photo map fetched): at most tour_core.js TOUR_WARM_MS. Stop, a new question or another tour (tourRun) cancels it meanwhile. */
/* Review, 4 Dec 2026: a tour index.html tour() would refuse (a question about the open place) leaves the page where it is; NAVI opened
   again during the wait keeps the page and the tour does not start; and a map still moving when the wait ends is waited out flight
   stage by flight stage (flyFlat's flatten, travel and tilt each end in a moveend), at most 4, so the tour never cuts a city's landing. */
function startTour(stops,m,wait){
  if(!stops.length||typeof tour!=='function')return;
  const run=++tourRun,feats=stops.map(s=>s.f);
  if(typeof tourBlocked==='function'&&tourBlocked())return;
  const ap=$('askPanel'),slide=!!(ap&&!ap.hidden&&typeof naviDown==='function');
  if(slide)naviDown();
  let warm=null;try{warm=typeof tourWarm==='function'?tourWarm(feats,{slide}):null;}catch(e){console.error(e);}
  const go=()=>{if(run===tourRun){viaTour=true;answerArea(stops,m);tour(feats,m);}};
  let stages=0;
  const settle=()=>{if(run!==tourRun)return;map.isMoving()&&stages++<4?map.once('moveend',()=>setTimeout(settle,0)):go();};
  Promise.all([Promise.resolve(warm).catch(()=>null),new Promise(w=>setTimeout(w,wait))]).then(()=>{
    if(run!==tourRun)return;
    if(slide&&!ap.hidden&&!ap.classList.contains('leaving'))return;
    settle();
  });
}
/* Ammar's iPhone test, 4 Dec 2026: the first place in an answer has its photo tiles fetched as soon as the answer arrives, before the map's
   places and the typed reply, so the tour's first stop has seconds more to load (satellite.js warm: Satellite only).
   Round 2, 4 Dec 2026: an answer on the NAVI page is read before "Show these on the map", and a stop's close-in photos take 5 to 10 s
   to arrive, so starting them at that tap left the first stop blurry on arrival. The first stop's whole set (photo map and close-in
   photos, about 0.8 MB) is fetched as soon as the answer arrives, for the latest answer only; the other stops still wait for the tour.
   Satellite only, and nothing with Data Saver on (satellite.js warm).
   The tiles are the ones on the camera's side of the stop (index.html tourBearing). */
function warmFirst(items,m){
  try{
    const r=(items||[]).map(it=>it&&it.record).find(r=>r&&r.title&&r.longitude!=null&&r.latitude!=null&&isFinite(r.longitude)&&isFinite(r.latitude));
    if(r)warmStop([+r.longitude,+r.latitude],m);
  }catch(e){console.error(e);}
}
/* Second review, 4 Dec 2026: nothing for a question about the open place (index.html tourBlocked): no tour follows it. */
function warmStop(xy,m){
  if(!window.NAVI_MAP||typeof NAVI_MAP.warm!=='function')return;
  if(typeof tourBlocked==='function'&&tourBlocked())return;
  NAVI_MAP.warm(xy,{bearing:typeof tourBearing==='function'?tourBearing(m):undefined});
}
function show(box,j,m,opts,nearSent){
  sid=j.session_id||sid;
  if(current!==m||mode!=='city')enterCity(m,{quiet:true});
  const stops=(j.items||[]).map(it=>stopOf(it,m)).filter(Boolean).slice(0,MAX_STOPS);
  // the first stop may sit on the map's own pin, a little off the answer's point: its tiles too (ones already on their way are not fetched again)
  if(stops.length)try{warmStop(stops[0].xy,m);}catch(e){console.error(e);}
  box.classList.add('nb');box._pts=stops.map(s=>s.xy);
  // NAVI read nothing (a code-only answer with no places, "I didn't understand that one"): concierge.js adds no booking card under it (AT-14)
  box._unread=j.kind==='degraded'&&!(j.items||[]).length;
  // the server's sentence stays (it may be Spanish, or say it is down), and there is always something to tap under it
  if(box._unread&&!(j.next_steps||[]).length&&!(j.clarification_options||[]).length)j.next_steps=['What’s good tonight?','Where should I eat right now?','Things to do this weekend'];
  // the stops' details and first photos load while the reply is typed and the camera flies, so the first card lands with its photo
  if(stops.length&&typeof tourPrefetch==='function')tourPrefetch(stops.map(s=>s.f));
  const meta=box.querySelector('.meta');if(meta)meta.textContent=`${cityName(m).toUpperCase()} \u00b7 NAVI 1.0`;
  try{map.getSource('hits').setData({type:'FeatureCollection',features:stops.map((s,i)=>({type:'Feature',geometry:{type:'Point',coordinates:s.xy},properties:{i:i+1}}))});window.naviRings=true;}catch(e){}
  const reply=esc(j.reply);
  if(stops.length)box._tour=()=>startTour(stops,m,0);
  typeInto(box.querySelector('.txt'),reply,12,()=>{render(box,j,stops,nearSent);});
  if(!opts.explore)return;
  // Asked over the map: the reply is said in the chat bar, then the tour takes over. With nothing to tour, the ways on stay as buttons.
  // the tour starts once the reply has been typed, or a few seconds after it should have been on a slow device
  const run=tourRun;let gone=false;const go=()=>{if(gone||run!==tourRun)return;gone=true;startTour(stops,m,2200);};
  cbSay('navi',cityName(m).toUpperCase(),reply,0,go);setTimeout(go,j.reply.length*22+5000);
  if(stops.length)return;
  if(typeof tourRest==='function')tourRest();
  const next=(j.clarification_options||[]).length?j.clarification_options:(j.next_steps||[]);
  if(next.length){$('cbCard').innerHTML=`<div class="tourask" style="flex-wrap:wrap">${next.map(t=>`<button data-nq="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
    $('cbCard').onclick=e=>{const b=e.target.closest('[data-nq]');if(b)askFromPanel(b.dataset.nq,{explore:true});};}
}

/* ---- the buttons, read from the card itself so a conversation opened from history still works */
$('apLog').addEventListener('click',e=>{
  const chip=e.target.closest('[data-nq]');if(chip){askFromPanel(chip.dataset.nq);return;}
  const hb=e.target.closest('[data-nvh]');if(hb){const box=hb.closest('.navi'),f=box&&box._here&&box._here[+hb.dataset.nvh];if(!f)return;
    const phone=innerWidth<=820;if(phone)openTab('explore');
    map.flyTo({center:f.geometry.coordinates,zoom:16.2,pitch:60,bearing:map.getBearing(),padding:phone?{bottom:Math.round(innerHeight*0.35)}:{left:460},speed:0.9,essential:true});
    showCard(f.properties,f.geometry.coordinates);return;}
  const b=e.target.closest('[data-nv]');if(!b)return;const act=b.dataset.nv,box=b.closest('.navi');
  if(act==='local'){const out=b.closest('.nv-out');if(out){out.remove();box._unread=false;} // the unread answer's buttons give way to the new answer
    offline((box._nv&&box._nv.q)||box.dataset.q||'',box,{},true);return;}
  const c=b.closest('.nb-card');if(!c)return;const xy=c.dataset.xy.split(',').map(Number),name=c.dataset.name;
  if(act==='dir')window.open('https://www.google.com/maps/dir/?api=1&destination='+xy[1]+','+xy[0],'_blank','noopener');
  else if(act==='save'){
    let p=null;if(c.dataset.pid!=null){const f=window.NAVI_PID[+c.dataset.pid];p=f&&f.properties;}else if(c.dataset.db&&window.NAVI_DBPINS)p=NAVI_DBPINS.get(c.dataset.db);if(!p){try{p=JSON.parse(c.dataset.p)}catch(x){}}
    toggleSaved({...(p?savedEntry(p,xy):{xy}),name:b.dataset.sname||name,m:b.dataset.sm||(p&&p.m)});
  }
  else if(act==='map'){
    let p=null;if(c.dataset.pid!=null){const f=window.NAVI_PID[+c.dataset.pid];p=f&&f.properties;}else if(c.dataset.db&&window.NAVI_DBPINS)p=NAVI_DBPINS.get(c.dataset.db);if(!p){try{p=JSON.parse(c.dataset.p)}catch(x){}}
    box.querySelectorAll('.nb-card').forEach(k=>k.classList.toggle('hot',k===c));
    const phone=innerWidth<=820;if(phone)openTab('explore');
    map.flyTo({center:xy,zoom:16.2,pitch:60,bearing:map.getBearing(),padding:phone?{bottom:Math.round(innerHeight*0.35)}:{left:460},speed:0.9,essential:true});
    if(p)showCard(p,xy);
  }
});
$('apLog').addEventListener('submit',async e=>{
  const f=e.target.closest('.nv-in');if(!f)return;e.preventDefault();
  const box=f.closest('.navi'),err=f.querySelector('.nv-err'),btn=f.querySelector('[type=submit]');
  if(f.dataset.mode==='check'){answerCheck(f,box);return;}
  if(f.dataset.mode==='up'){register(f,box);return;}
  const identifier=f.elements.identifier.value.trim(),password=f.elements.password.value;
  if(!identifier||!password){err.textContent='Enter your email or phone and your password.';return;}
  btn.disabled=true;err.textContent='';
  let r=null;try{r=await post(LOGIN,{identifier,password});}catch(x){}
  f.elements.password.value='';btn.disabled=false;
  if(!r||r.status>=500||r.status===404||r.status===405){err.textContent='Sign in can\u2019t be reached right now. Try again in a moment.';return;}
  if(r.status!==200){err.textContent=errText(r.j,'That sign in didn\u2019t work.');return;}
  signedIn(box,f,(r.j&&r.j.user)||null,'Signed in.');
});
// sign up, the age and Terms check, and their buttons
$('apLog').addEventListener('change',e=>{const f=e.target.closest('.nv-in');if(f&&f.dataset.mode)gate(f);});
$('apLog').addEventListener('click',async e=>{
  const b=e.target.closest('[data-nvmode],[data-nvout],[data-nvclose]');if(!b)return;
  const r=b.closest('.nv-refuse'),f=r&&r.querySelector('form');
  if(b.hasAttribute('data-nvmode')){setMode(f,f.dataset.mode!=='up');return;}
  if(b.hasAttribute('data-nvclose')){r.remove();return;}
  b.disabled=true;let o=null;try{o=await post(LOGOUT,{});}catch(x){}
  // 401: the session had already ended. Anything else that is not a success leaves the person signed in, and says so.
  if(!o||!(o.status>=200&&o.status<300||o.status===401)){b.disabled=false;toast('Sign out did not go through. You are still signed in. Try again.');return;}
  signedOut(b,'Signed out.','signout');
});

/* sid and resume (AT-11): History keeps NAVI's conversation id with each conversation and gives it back when one is reopened. A
   conversation the server has let go answers 404, and the question is asked again as a new one (send). */
window.NAVI_API={ask,signin:signinPanel,reset(){sid=null;lastView=null;viaTour=false;},sid:()=>sid,resume(x){sid=typeof x==='string'&&x?x:null;}};
})();
