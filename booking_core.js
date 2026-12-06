/* Book and Call, the pure part (24 Nov 2026, Ammar: "Let's get bookings and calls integrated."). No page in it, so plain node tests
   it (tools/booking.test.mjs); the place card's action row and NAVI's "NAVI suggests" card both ask it where Book goes.
   - Built ONLY from what LetsNavi has stored for the place: its booking links (navi_place_links, or the report's Reserve line), an
     event's ticket link, its phone and its website. Nothing is fetched and nothing is guessed.
   - NAVI never holds a table and never fills in a booking site for the person. It opens the venue's or the platform's own page, with
     the party size, the day and the time already chosen ONLY where that platform's own links are known to carry them:
       OpenTable restaurant page (/r/<slug>): p = party, sd = YYYY-MM-DDTHH:MM:00 (/restaurant/profile/<id> opens as stored: no
       link OpenTable wrote carries p or sd on that form, so it is not proven)
       OpenTable booking widget (/restref/client): partysize = party, datetime = YYYY-MM-DDTHH:MM
       Resy venue page (/cities/<city>/venues/<slug>): seats = party, date = YYYY-MM-DD (Resy's links carry no time)
     Each form is one OpenTable or Resy wrote itself, in links venues copied onto their own sites (stored in navi_places.website_url,
     staging, 24 Nov 2026). Tock, SevenRooms, Yelp and Google's booking pages open exactly as stored: their parameters are not proven.
     A date or party left inside a stored OpenTable, Resy or Tock link (a 2023 search, say) is taken out, so the page never opens on
     a day long gone, and a day asked for that is already past (opts.today, the city's date) is never filled in.
   - Only safe addresses: http(s) on a public name (no user:password@, no IP address, no port, no localhost). A platform's link is
     always opened over https. A reservation link on a host LetsNavi does not know is used only when it is on the venue's own stored
     website; ad and click-tracking redirects are never opened.
   - No booking link: Call (tel:, E.164 for US numbers) when a phone is stored, else Website, else nothing. */
(function(root){
'use strict';

/* ---- small readers */
const str=v=>v==null?'':String(v).trim();
/* An http(s) address, or ''. javascript:, data: and the like are never a link. */
function safeUrl(v){
  const s=str(v);if(!/^https?:\/\//i.test(s))return '';
  try{
    const u=new URL(s),h=u.hostname.toLowerCase();
    if(!/^https?:$/.test(u.protocol)||!h.includes('.')||u.username||u.password||u.port)return '';
    if(/^[\d.]+$/.test(h)||h.startsWith('[')||/(^|\.)localhost$/.test(h)||/\.(local|internal|test|invalid)$/.test(h))return '';
    return u.href;
  }catch(e){return '';}
}
/* Ad and click-tracking redirects (a few stored ticket links go through one): never opened. */
const REDIRECT=/(^|\.)(doubleclick\.net|googleadservices\.com|googlesyndication\.com|bit\.ly|tinyurl\.com|t\.co|ow\.ly|lnkd\.in)$/;
const PARTY_MAX=20;
function partyOf(v){const s=typeof v==='number'?String(v):typeof v==='string'?v.trim():'';if(!/^\d{1,2}$/.test(s))return null;const n=+s;return n>=1&&n<=PARTY_MAX?n:null;}
function dateOf(v){
  const s=str(v),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);if(!m)return null;
  const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
  return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?s:null;
}
/* "19:30", "7:30 pm", "7 PM", "noon" into "19:30"; anything else is no time. */
function timeOf(v){
  const s=str(v).toLowerCase();if(!s)return null;
  if(s==='noon'||s==='midday')return '12:00';
  let m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s);if(m)return m[1].padStart(2,'0')+':'+m[2];
  m=/^(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?\s*m\.?$/.exec(s);if(!m)return null;
  const h=(+m[1]%12)+(m[3]==='p'?12:0);return String(h).padStart(2,'0')+':'+(m[2]||'00');
}

/* ---- phone numbers */
/* The first number a stored phone holds, its extension dropped, as E.164: "+1 713-357-9697", "(713) 357-9697" and "713.357.9697"
   are all "+17133579697". A US number needs its area code (ten digits, area code and exchange not starting 0 or 1); one written with
   a "+" and another country code is kept as written ("+44 20 7946 0018" is "+442079460018"). Anything else is no number. */
function e164(v){
  let s=str(v);if(!s)return null;
  s=s.split(/[;,/|]|\s+or\s+/i)[0].replace(/\s*(?:ext\.?|extension|x|#)\s*\d+\s*$/i,'').trim();
  if(/[a-z]/i.test(s.replace(/^tel:/i,'')))return null; // words in it: a note, a vanity number; not dialled blind
  let d=s.replace(/\D/g,'');
  // "+44 …", or "0044 …" (the international prefix dialled from abroad)
  const plus=/^(?:tel:)?\s*\+/i.test(s)||(/^\s*00[1-9]/.test(s)&&d.length>=10);
  if(plus&&d.startsWith('00'))d=d.slice(2);
  // "+5122108666", "+(516) 326-7721": a US number with a stray "+" and no 1 (stored that way for about a hundred places). Read as
  // written it would dial another country (+51, +7...), so ten digits in US form are a US number.
  if(plus&&!d.startsWith('1')&&d.length===10&&/^[2-9]\d\d[2-9]/.test(d))return '+1'+d;
  if(plus&&!d.startsWith('1')){
    // a country code is one to three digits: "+76065 972-775-8866" is a ZIP code glued to a number, not a number to dial
    const lead=/^(?:tel:)?\s*(?:\+|00)\s*\(?(\d+)(.?)/i.exec(s);
    if(lead&&lead[1].length>3&&lead[2]&&/[\s\-.()]/.test(lead[2]))return null;
    if(/0{6,}/.test(d))return null; // "+62-000-0000-0000": a placeholder
    return d.length>=8&&d.length<=15&&!d.startsWith('0')?'+'+d:null;
  }
  if(d.length===11&&d.startsWith('1'))d=d.slice(1);
  if(d.length!==10||!/^[2-9]\d\d[2-9]/.test(d))return null;
  return '+1'+d;
}
/* Call: "tel:+17133579697", or null when no usable number is stored. */
function callLink(place){
  const p=place||{},n=e164(p.phone)||e164(p.tel)||e164(p.international_phone)||e164(p.national_phone);
  return n?'tel:'+n:null;
}

/* ---- who serves a link */
const PROVIDERS=[
  ['opentable',/(^|\.)opentable\.[a-z.]+$/],
  ['resy',/(^|\.)resy\.com$/],
  ['tock',/(^|\.)(exploretock|tock)\.com$/],
  ['sevenrooms',/(^|\.)sevenrooms\.com$/],
  ['yelp',/(^|\.)yelp\.[a-z.]+$|^yelp\.to$/],
  ['google',/(^|\.)google\.[a-z.]+$/],
  ['toast',/(^|\.)toasttab\.com$/],
  ['square',/(^|\.)(square\.site|squareup\.com)$/],
  ['ticketmaster',/(^|\.)(ticketmaster|livenation)\.[a-z.]+$/],
  ['eventbrite',/(^|\.)eventbrite\.[a-z.]+$/],
  ['axs',/(^|\.)axs\.com$/],
  ['dice',/(^|\.)dice\.fm$/],
  ['seetickets',/(^|\.)seetickets\.[a-z.]+$/],
  ['ticketweb',/(^|\.)ticketweb\.[a-z.]+$/],
  ['universe',/(^|\.)universe\.com$/],
  ['eventim',/(^|\.)eventim\.[a-z.]+$/],
  ['etix',/(^|\.)etix\.com$/],
  ['seatgeek',/(^|\.)seatgeek\.com$/],
  ['tixr',/(^|\.)tixr\.com$/],
];
const NAMES={opentable:'OpenTable',resy:'Resy',tock:'Tock',sevenrooms:'SevenRooms',yelp:'Yelp',google:'Google',toast:'Toast',square:'Square',
  ticketmaster:'Ticketmaster',eventbrite:'Eventbrite',axs:'AXS',dice:'DICE',seetickets:'See Tickets',ticketweb:'TicketWeb',universe:'Universe',
  eventim:'Eventim',etix:'Etix',seatgeek:'SeatGeek',tixr:'Tixr',venue:'the venue'};
function providerOf(url){
  const u=safeUrl(url);if(!u)return null;const h=new URL(u).hostname.toLowerCase();
  for(const [k,re] of PROVIDERS)if(re.test(h))return k;
  return 'venue';
}
/* Whether a stored address is a page where this one place takes bookings, and not a platform's home page, a listing or an order page.
   Google counts only as its own table booking page (/maps/reserve). Yelp only as its reservations page. Toast and Square are where a
   place takes orders, so they are its website. */
function isBookingPage(url){
  const u=safeUrl(url);if(!u)return false;const x=new URL(u),pv=providerOf(u),path=x.pathname.replace(/\/+$/,'');
  switch(pv){
    case 'opentable':
      if(/^\/restref\/client$/i.test(path)||/^\/booking\//i.test(path))return x.searchParams.has('rid')||x.searchParams.has('restref')||x.searchParams.has('restRef');
      return /^\/(r\/[^/]+|restaurant\/profile\/\d+|[a-z0-9-]{3,})$/i.test(path)
        &&!/^\/(s|c|start|metro|region|neighborhood|landmark|cuisine|features|blog|about|legal|restaurant-solutions|maps|my|user)(\/|$)/i.test(path);
    case 'resy':return /^\/cities\/[^/]+\/(venues\/)?[^/]+$/i.test(path)&&!/^\/cities\/[^/]+\/search$/i.test(path);
    case 'tock':return /^\/[^/]+/.test(path)&&!/^\/(city|search|explore|about|help)(\/|$)/i.test(path);
    case 'sevenrooms':return /^\/(reservations|explore)\/[^/]+/i.test(path);
    case 'yelp':return /^\/reservations\/[^/]+/i.test(path);
    case 'google':return /^\/maps\/reserve(\/|$)/i.test(path);
    case 'venue':return true; // the venue's own reservation page, when it was stored as one
    default:return false;
  }
}
const isTicketHost=pv=>['ticketmaster','eventbrite','axs','dice','seetickets','ticketweb','universe','eventim','etix','seatgeek','tixr'].includes(pv);
/* A platform LetsNavi knows is always opened over https (every one of them serves it). */
function httpsOf(u){if(!u||providerOf(u)==='venue')return u;const x=new URL(u);x.protocol='https:';return x.href;}
/* "www.lostandfoundhouston.com" and "reservations.lostandfoundhouston.com" are one site: the last two labels of the name. */
const siteOf=u=>{try{return new URL(u).hostname.toLowerCase().split('.').slice(-2).join('.');}catch(e){return '';}};

/* The stored booking link, in order: a reservation page, then Google's table booking (navi_place_links kinds reservation, booking),
   then the report's Reserve line, then a reservation_url / booking_url / rsv field, then a website that is itself a booking page. */
function storedBooking(p){
  const cands=[];
  const links=Array.isArray(p.links)?p.links:[];
  for(const kind of ['reservation','booking'])for(const l of links)if(l&&l.kind===kind)cands.push(l.url);
  const facts=p.report&&Array.isArray(p.report.facts)?p.report.facts:[];
  const rf=facts.find(f=>f&&f.key==='reserve_link');if(rf){const m=/https?:\/\/\S+/.exec(str(rf.text));if(m)cands.push(m[0]);}
  cands.push(p.reservation_url,p.booking_url,p.rsv);
  // a platform's link must be one place's booking page; a link on a host LetsNavi does not know is taken only when it is on the
  // venue's own stored website (anything else could lead anywhere)
  const web=safeUrl(p.website_url||p.website||p.web),site=web&&providerOf(web)==='venue'?siteOf(web):'';
  for(const c of cands){
    const u=safeUrl(c);if(!u||REDIRECT.test(new URL(u).hostname))continue;const pv=providerOf(u);
    if(pv==='venue'?site&&siteOf(u)===site:!isTicketHost(pv)&&isBookingPage(u))return httpsOf(u);
  }
  if(web&&providerOf(web)!=='venue'&&!isTicketHost(providerOf(web))&&isBookingPage(web))return httpsOf(web);
  return '';
}

/* ---- filling in the party, the day and the time, only where the platform's own links do */
const STALE={opentable:['p','sd','covers','datetime','dateTime','partysize','partySize','corrid','avt','correlationId'],resy:['date','seats','time'],
  tock:['date','size','time']};
function prefill(url,ask){
  const x=new URL(url),pv=providerOf(url),path=x.pathname.replace(/\/+$/,''),got={party:null,date:null,time:null};
  const {party,date,time}=ask;
  // an old search is taken out however its names are written ("P=6&SD=…" as well as "p=6&sd=…")
  const clear=keys=>{const low=new Set(keys.map(k=>k.toLowerCase()));for(const k of [...x.searchParams.keys()])if(low.has(k.toLowerCase()))x.searchParams.delete(k);};
  if(pv==='opentable'&&/^\/r\/[^/]+$/i.test(path)){
    clear(STALE.opentable);
    if(party){x.searchParams.set('p',String(party));got.party=party;}
    if(date&&time){x.searchParams.set('sd',`${date}T${time}:00`);got.date=date;got.time=time;}
  }else if(pv==='opentable'&&/^\/restref\/client$/i.test(path)){
    clear(STALE.opentable);
    if(party){x.searchParams.set('partysize',String(party));got.party=party;}
    if(date&&time){x.searchParams.set('datetime',`${date}T${time}`);got.date=date;got.time=time;}
  }else if(pv==='resy'&&/^\/cities\/[^/]+\/venues\/[^/]+$/i.test(path)){
    clear(STALE.resy);
    if(date){x.searchParams.set('date',date);got.date=date;}
    if(party){x.searchParams.set('seats',String(party));got.party=party;}
  }else if(STALE[pv])clear(STALE[pv]); // any other form: the old search taken out, nothing filled in
  else return {url,prefilled:got};
  return {url:x.href,prefilled:got};
}

/* ---- where Book goes */
/* place: a stored record in any of the shapes the Atlas holds (a profile, the action row's contact {tel, web, rsv}, a NAVI card's
   record, a Wallet booking). opts: {party, date: 'YYYY-MM-DD', time: '19:30' or '7:30 PM'}. Returns
   {kind: 'book'|'call'|'website'|'none', url, label, prefilled: {party, date, time}, provider}; prefilled holds only what the page
   will really show chosen, null for the rest. */
function bookLink(place,opts){
  const p=place||{},o=opts||{},ask={party:partyOf(o.party),date:dateOf(o.date),time:timeOf(o.time)};
  // a day already gone is never filled in. opts.today is the city's date; without it, yesterday in UTC (no city is further behind)
  const today=dateOf(o.today)||new Date(Date.now()-864e5).toISOString().slice(0,10);
  if(ask.date&&ask.date<today)ask.date=null;
  const none={party:null,date:null,time:null};
  // an event: its ticket page is where it is booked. A box office LetsNavi does not know (the arena's own site) only over https.
  let tix=safeUrl(p.ticket_url||p.tu);
  if(tix&&(REDIRECT.test(new URL(tix).hostname)||(providerOf(tix)==='venue'&&!/^https:/.test(tix))))tix='';
  if(tix){tix=httpsOf(tix);const pv=providerOf(tix);return {kind:'book',url:tix,label:'Tickets',prefilled:none,provider:pv};}
  const rsv=storedBooking(p);
  if(rsv){
    const pv=providerOf(rsv),f=prefill(rsv,ask);
    return {kind:'book',url:f.url,label:pv==='venue'?'Reserve':`Book on ${NAMES[pv]}`,prefilled:f.prefilled,provider:pv};
  }
  const tel=callLink(p);
  if(tel)return {kind:'call',url:tel,label:'Call',prefilled:none,provider:'phone'};
  const web=safeUrl(p.website_url||p.website||p.web);
  if(web)return {kind:'website',url:web,label:'Website',prefilled:none,provider:providerOf(web)};
  return {kind:'none',url:'',label:'',prefilled:none,provider:null};
}

/* "Table for 4 · Sat 28 Nov · 7:30 PM", from what was filled in: what the Book card says will be waiting on the page. */
function filledLine(pre){
  const p=pre||{},bits=[];
  if(p.party)bits.push(`Table for ${p.party}`);
  if(p.date){const d=Date.parse(p.date+'T12:00:00Z');bits.push(new Date(d).toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}));}
  if(p.time){const [h,m]=p.time.split(':').map(Number);bits.push(`${(h%12)||12}${m?':'+String(m).padStart(2,'0'):''} ${h<12?'AM':'PM'}`);}
  return bits.join(' · ');
}

const api={bookLink,callLink,e164,providerOf,isBookingPage,safeUrl,partyOf,dateOf,timeOf,filledLine,NAMES};
root.NAVI_BOOKCORE=api;
})(typeof window!=='undefined'?window:globalThis);
