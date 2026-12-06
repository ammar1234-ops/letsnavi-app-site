/* Your bookings, kept in this browser (no account needed), with no page in them so plain node tests them (tools/bookings.test.mjs).
   Wallet › Bookings and NAVI's "Your bookings" strip read the same list. Only what the person told LetsNavi goes in: Book opens the
   venue's page and keeps a planned entry; "Did you book it? Yes, save it" marks it booked; No takes it out. NAVI never makes one up.
   An entry: {id, name, m (city), db (a database place's id), pid (an Atlas place id), date 'YYYY-MM-DD' (also as day, which the
   NAVI page's first version reads), time 'HH:MM', party, provider, url, tel, xy, c, status 'planned'|'booked'|'cancelled', at}.
   Two lists: atlas.bookings holds ONLY bookings the person confirmed (the NAVI page's "Your bookings" strip reads it as that), and
   atlas.bookings.planned holds Book taps not yet answered. A planned tap never shows on the NAVI page as a booking; "Yes, save it"
   moves it over; Remove takes a booking off both lists (it is not kept as "cancelled", which the NAVI page would still show).
   One list for the whole Atlas (24 Nov 2026): the NAVI page (concierge.js) and the place card both read and write it here, through
   these calls only. The NAVI page's first version wrote its bookings to this same key as {name, day, party, m, xy, c, db, url, at}
   with no status and no id; norm reads that shape as booked, and migrate() rewrites it once, in this shape, keeping every entry.
   Signed-in sync waits for navi_user_bookings (navi_backend/migrations/proposed): the same fields, so a list moves over whole.
   A browser that refuses storage (a private window, blocked site data) is said so in every answer ({ok:false, reason:'blocked'}):
   nothing here throws. */
(function(root){
'use strict';
const KEY='atlas.bookings',PLANNED='atlas.bookings.planned',PENDING='atlas.bookings.pending',MAX=50,MAX_PLANNED=20,STATUS=['planned','booked','cancelled'];
const ASK_FOR_MS=6*3600e3; // a Book tap older than six hours is not asked about any more

const str=v=>v==null?'':String(v).trim();
function dateOf(v){
  const s=str(v),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);if(!m)return '';
  const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?s:'';
}
const timeOf=v=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(str(v));return m?m[0]:'';};
const urlOf=v=>{const s=str(v);return /^https?:\/\/[^\s/@]+\.[^\s]+$/i.test(s)?s:'';};
const telOf=v=>{const s=str(v);return /^tel:\+\d{8,15}$/.test(s)?s:'';};
/* A phone the NAVI page's first version saved as "tel:7136447669" (no country code): dialled as the US number it is, through
   booking_core.js e164 when it is loaded. */
const telFix=v=>{const s=str(v);if(!/^tel:/i.test(s)||!root.NAVI_BOOKCORE)return '';const n=root.NAVI_BOOKCORE.e164(s.slice(4));return n?'tel:'+n:'';};
/* The same booking: the same place (its id, else its name in the same city) on the same day. */
function idOf(e){return [e.db?'db:'+e.db:e.pid?'p:'+e.pid:'n:'+e.name.toLowerCase()+'|'+(e.m||''),e.date||''].join('|');}

function norm(x){
  if(!x||typeof x!=='object')return null;
  const name=str(x.name);if(!name)return null;
  const e={name};
  if(x.m)e.m=str(x.m);
  // placeId, from a caller that does not know which: a uuid is a database place, anything else an Atlas place
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str(x.placeId));
  const db=str(x.db)||(uuid?str(x.placeId):'');if(db)e.db=db;
  const pid=str(x.pid)||(!uuid?str(x.placeId):'');if(pid)e.pid=pid;
  const date=dateOf(x.date||x.day);if(date){e.date=date;e.day=date;}
  const time=timeOf(x.time);if(time)e.time=time;
  const pm=/^(?:table for\s*)?(\d{1,2})$/i.exec(str(x.party)),party=pm?+pm[1]:0;if(party>=1&&party<=20)e.party=party;
  if(x.provider)e.provider=str(x.provider);
  // the booking page is a web page; a Call card saves its tel: as url (the NAVI page does), which is the phone, not a page
  const url=urlOf(x.url);if(url)e.url=url;
  const tel=telOf(x.tel)||telOf(x.url)||telFix(x.tel)||telFix(x.url);if(tel)e.tel=tel;
  if(Array.isArray(x.xy)&&x.xy.length===2&&isFinite(x.xy[0])&&isFinite(x.xy[1]))e.xy=[+x.xy[0],+x.xy[1]];
  if(x.c)e.c=str(x.c);
  // the NAVI page's first version saved only bookings the person confirmed, with no status: those are booked
  e.status=STATUS.includes(x.status)?x.status:'booked';
  e.at=+x.at||0;
  e.id=str(x.id)||idOf(e);
  return e;
}

/* ---- the store, never trusted to work */
function readRaw(store,key){try{return {ok:true,v:store.getItem(key)};}catch(e){return {ok:false,v:null};}}
function writeRaw(store,key,v){try{v==null?store.removeItem(key):store.setItem(key,v);return true;}catch(e){return false;}}
/* Whether this browser keeps what is written: a private window or blocked site data says no. */
function storageOk(store){
  if(!store)return false;const k='atlas.bookings.probe';
  if(!writeRaw(store,k,'1'))return false;const r=readRaw(store,k);writeRaw(store,k,null);return r.ok&&r.v==='1';
}
function readKey(store,key){
  const r=store?readRaw(store,key):{ok:false};let a=[];
  if(r.ok)try{a=JSON.parse(r.v||'[]');}catch(e){a=[];}
  if(!Array.isArray(a))return [];
  const out=[];for(const x of a){const e=norm(x);if(e&&!out.some(o=>o.id===e.id))out.push(e);}
  return out;
}
/* Confirmed bookings (every entry here is booked) and then the Book taps still waiting, one list. */
function read(store){
  const booked=readKey(store,KEY).filter(e=>e.status!=='cancelled').map(e=>({...e,status:'booked'}));
  const planned=readKey(store,PLANNED).filter(e=>!booked.some(b=>b.id===e.id)).map(e=>({...e,status:'planned'}));
  return [...booked,...planned];
}
/* Writes both lists back from one: booked entries to atlas.bookings, planned ones to atlas.bookings.planned. */
function save(store,list){
  if(!store)return false;
  const booked=list.filter(e=>e.status==='booked').slice(0,MAX),planned=list.filter(e=>e.status==='planned').slice(0,MAX_PLANNED);
  return writeRaw(store,KEY,JSON.stringify(booked))&&writeRaw(store,PLANNED,planned.length?JSON.stringify(planned):null);
}

/* Adds a booking, or updates the one for the same place and day (newest first); a booked one with its day also replaces that place's
   entry with no day. {ok, entry} or {ok:false, reason:'invalid'|'blocked'}. */
function add(store,entry,now){
  const e=norm({...entry,at:entry&&entry.at||now||Date.now()});
  if(!e)return {ok:false,reason:'invalid'};
  const list=read(store),old=list.find(o=>o.id===e.id);
  // planned never undoes booked: a second Book tap on a table already booked keeps it booked
  if(old&&old.status==='booked'&&e.status==='planned')e.status='booked';
  const merged={...(old||{}),...e};
  // a booking saved with its day replaces the same place's entry that had no day (a Book tap, or a Yes with the day left empty):
  // it is the same table, its day now known, so the place does not show twice
  const placeKey=x=>idOf({...x,date:''}),k=placeKey(merged);
  const gone=merged.status==='booked'&&merged.date?list.filter(o=>o.id!==e.id&&!o.date&&placeKey(o)===k).map(o=>o.id):[];
  if(!save(store,[merged,...list.filter(o=>o.id!==e.id&&!gone.includes(o.id))]))return {ok:false,reason:'blocked',entry:merged};
  const back=read(store).find(o=>o.id===e.id);
  return back?{ok:true,entry:back}:{ok:false,reason:'blocked',entry:merged};
}
function setStatus(store,id,status){
  if(!STATUS.includes(status))return {ok:false,reason:'invalid'};
  const list=read(store),e=list.find(o=>o.id===id);if(!e)return {ok:false,reason:'missing'};
  e.status=status;if(!save(store,list))return {ok:false,reason:'blocked'};
  const back=read(store).find(o=>o.id===id);return back&&back.status===status?{ok:true,entry:back}:{ok:false,reason:'blocked'};
}
/* "Did you book it? Yes, save it." */
const markBooked=(store,id)=>setStatus(store,id,'booked');
/* Wallet's Remove: off the list. It does not cancel anything with the venue, and the Wallet says so. (Kept as its own name for
   callers; a "cancelled" entry left in atlas.bookings would still show on the NAVI page, so it is removed.) */
const cancel=(store,id)=>remove(store,id);
function remove(store,id){
  const list=read(store);if(!list.some(o=>o.id===id))return {ok:false,reason:'missing'};
  return save(store,list.filter(o=>o.id!==id))&&!read(store).some(o=>o.id===id)?{ok:true}:{ok:false,reason:'blocked'};
}
const byWhen=(a,b)=>(a.date||'9999')<(b.date||'9999')?-1:(a.date||'9999')>(b.date||'9999')?1:(a.time||'99')<(b.time||'99')?-1:(a.time||'99')>(b.time||'99')?1:0;
/* Today and later, soonest first, booked and planned (not cancelled). A booking with no day is upcoming. today: the city's 'YYYY-MM-DD'. */
function upcoming(store,today){return read(store).filter(b=>!b.date||b.date>=today).sort(byWhen);}
/* Before today and booked, latest first. */
function past(store,today){return read(store).filter(b=>b.status==='booked'&&b.date&&b.date<today).sort(byWhen).reverse();}

/* ---- the Book tap waiting for its answer */
function setPending(store,id,now){return !!store&&writeRaw(store,PENDING,JSON.stringify({id,at:now||Date.now()}));}
/* The booking to ask about, once: read and cleared. Null when there is none, it is too old, or it is booked already. */
function takePending(store,now){
  const r=store?readRaw(store,PENDING):{ok:false};if(!r.ok||!r.v)return null;
  writeRaw(store,PENDING,null);
  let x=null;try{x=JSON.parse(r.v);}catch(e){return null;}
  if(!x||!x.id||!(+x.at)||(now||Date.now())-x.at>ASK_FOR_MS||(now||Date.now())<x.at)return null;
  const e=read(store).find(o=>o.id===x.id);
  return e&&e.status==='planned'?e:null;
}
const peekPending=store=>{const r=store?readRaw(store,PENDING):{ok:false};try{return r.ok&&r.v?JSON.parse(r.v):null;}catch(e){return null;}};

/* The Book tap's question was answered somewhere else (the NAVI page's own "Did you book it?"): it is not asked again on return. */
function clearPending(store,id){const p=peekPending(store);if(p&&(!id||p.id===id))writeRaw(store,PENDING,null);}

/* Once on load: entries the NAVI page's first version wrote (no id, no status) are rewritten in this shape, in the same order,
   none lost. Nothing is rewritten when an entry cannot be read (it stays as it is), when the list is already in this shape, or when
   the browser keeps nothing. {ok, moved}. */
function migrate(store){
  const r=store?readRaw(store,KEY):{ok:false};if(!r.ok)return {ok:false,moved:0};if(!r.v)return {ok:true,moved:0};
  let a=null;try{a=JSON.parse(r.v);}catch(e){return {ok:false,moved:0};}
  if(!Array.isArray(a))return {ok:false,moved:0};
  const old=a.filter(x=>x&&typeof x==='object'&&(!x.id||!x.status));if(!old.length)return {ok:true,moved:0};
  const list=a.map(norm);if(list.some(e=>!e))return {ok:false,moved:0};
  const seen=new Set(),out=list.filter(e=>!seen.has(e.id)&&seen.add(e.id)).filter(e=>e.status!=='cancelled');
  const planned=readKey(store,PLANNED).filter(e=>!out.some(b=>b.id===e.id)).map(e=>({...e,status:'planned'}));
  if(!save(store,[...out.map(e=>({...e,status:'booked'})),...planned]))return {ok:false,moved:0};
  const back=read(store);return {ok:out.every(e=>back.some(b=>b.id===e.id)),moved:old.length};
}

/* "No": the planned entry made by that tap goes; a booking the person had already confirmed stays. */
function answerNo(store,id){const e=read(store).find(o=>o.id===id);return e&&e.status==='planned'?remove(store,id):{ok:true};}

root.NAVI_BOOKINGS={KEY,PLANNED,PENDING,MAX,ASK_FOR_MS,norm,idOf,storageOk,read,add,markBooked,cancel,remove,upcoming,past,setPending,takePending,peekPending,clearPending,answerNo,migrate};
})(typeof window!=='undefined'?window:globalThis);
