/* The NAVI page as a city concierge (24 Nov 2026): the rules it keeps, with no page in them so plain node can test them
   (tools/concierge.test.mjs). concierge.js draws the page from these.
   - What a question asks for: a table, a plan, tonight, food (the four shortcuts), and the party size of a table.
   - Where Book goes: only a link LetsNavi has stored for the place (its reservation page, else its website), or its phone. With none
     of them Book is not shown, so there is never a button that does nothing. NAVI does not hold tables.
   - Your bookings: only what the person said they booked ("Did you book it? Yes, save it"), kept in this browser. Nothing is made up.
   - A plan's times are read from NAVI's own reply; a stop the reply gives no time for shows none. */
(function(root){
'use strict';
const KEY='atlas.bookings',MAX=30;

/* ---- what a question asks for */
/* A table: "book a table", "book dinner for 4", "reserve somewhere italian", "a table for two". A bookshop, a book club or a hotel is not. */
const BOOK=/\b(book|reserve)\b[^.?!]{0,30}\b(table|dinner|lunch|brunch|breakfast|seat|restaurant|for (\d{1,2}|two|three|four|five|six|seven|eight)\b)|\btable for\b|\ba table\b|\breservations?\b|\breserve\b(?![^.?!]{0,30}\b(hotel|room|flight|car|ticket)s?\b)/i;
const PLAN=/\bplan\b|\bmy day\b|\bitinerar/i;
function intentOf(q){
  const l=String(q||'').toLowerCase();
  if(BOOK.test(l))return 'book';
  if(PLAN.test(l))return 'plan';
  return null;
}
const WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
/* "a table for 4", "for two": the party. Two when the question gives none, which is what the Book shortcut asks. */
function partyOf(q){
  const m=String(q||'').toLowerCase().match(/\bfor (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  const n=m?(WORDS[m[1]]||+m[1]):2;return n>=1&&n<=20?n:2;
}

/* ---- where Book goes */
const isUrl=u=>typeof u==='string'&&/^https?:\/\/[^\s]+$/i.test(u.trim());
const telOf=s=>{const d=String(s||'').replace(/[^\d+]/g,'');return d.replace(/\D/g,'').length>=7?d:'';};
/* The place's own reservation link from its listing report ("Reserve → https://…", backend brain/report.py `reserve_link`). */
function reserveOf(report){
  const f=report&&Array.isArray(report.facts)?report.facts.find(x=>x&&x.key==='reserve_link'&&typeof x.text==='string'):null;
  if(!f)return '';const u=(f.text.split('→')[1]||'').trim();return isUrl(u)?u:'';
}
const google=u=>/^https?:\/\/([a-z0-9-]+\.)*google\.[a-z.]+\//i.test(u);
/* From a backend record or place profile (website_url, phone, report): the best way to book, or null.
   A reservation page that is the place's own or its booking service's comes first, then the website, then a Google booking page,
   then a call. {kind:'book'|'call', url, label, via} */
function linkOf(x){
  if(!x||typeof x!=='object')return null;
  const res=reserveOf(x.report),web=isUrl(x.website_url)?x.website_url.trim():'',tel=telOf(x.phone);
  if(res&&!google(res))return {kind:'book',url:res,via:'reservation'};
  if(web)return {kind:'book',url:web,via:'website'};
  if(res)return {kind:'book',url:res,via:'reservation'};
  if(tel)return {kind:'call',url:'tel:'+tel,via:'phone'};
  return null;
}

/* ---- Your bookings */
function norm(x){
  if(!x||typeof x!=='object'||!x.name||!x.day||!/^\d{4}-\d\d-\d\d$/.test(String(x.day)))return null;
  const e={name:String(x.name),day:String(x.day),party:Math.max(1,Math.min(20,Math.round(+x.party)||2))};
  if(x.m)e.m=String(x.m);
  if(Array.isArray(x.xy)&&x.xy.length===2&&isFinite(x.xy[0])&&isFinite(x.xy[1]))e.xy=[+x.xy[0],+x.xy[1]];
  if(x.c)e.c=String(x.c);
  if(x.db)e.db=String(x.db);
  if(isUrl(x.url)||/^tel:\+?\d+$/.test(String(x.url||'')))e.url=String(x.url);
  if(x.at)e.at=+x.at||0;
  return e;
}
const same=(a,b)=>a.name===b.name&&a.day===b.day&&(!a.m||!b.m||a.m===b.m);
function read(store){
  let a=[];try{a=JSON.parse(store.getItem(KEY)||'[]');}catch(e){}
  if(!Array.isArray(a))return [];
  const out=[];for(const x of a){const e=norm(x);if(e&&!out.some(o=>same(o,e)))out.push(e);}return out;
}
/* Saves one booking the person confirmed, newest first. Returns whether it is kept, read back from the store. */
function add(store,entry){
  const e=norm(entry);if(!e)return false;
  const list=[e,...read(store).filter(o=>!same(o,e))].slice(0,MAX);
  try{store.setItem(KEY,JSON.stringify(list));}catch(x){}
  return read(store).some(o=>same(o,e));
}
function remove(store,entry){
  const e=norm(entry);if(!e)return;try{store.setItem(KEY,JSON.stringify(read(store).filter(o=>!same(o,e))));}catch(x){}
}
/* Today and later, soonest first: what the NAVI page's strip shows. `today` is the city's date, YYYY-MM-DD. */
function upcoming(list,today){return list.filter(b=>b.day>=today).sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:0);}
/* "Tonight", "Tomorrow" or "Sat 28 Nov", from the booking's day and the city's date. */
function dayLabel(day,today){
  if(day===today)return 'Tonight';
  const d=Date.parse(day+'T12:00:00Z'),t=Date.parse(today+'T12:00:00Z');
  if(isFinite(d)&&isFinite(t)&&Math.round((d-t)/864e5)===1)return 'Tomorrow';
  return isFinite(d)?new Date(d).toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):day;
}
const whenLine=(b,today)=>`${dayLabel(b.day,today)} · Table for ${b.party}`;

/* ---- a plan's times, from NAVI's own words: "7 pm Stop 0, then 9 pm Stop 1." */
const TIME=/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?\s*m\b\.?|\b(noon|midday)\b/gi;
const ORDINAL={first:0,second:1,third:2,fourth:3,fifth:4,'1st':0,'2nd':1,'3rd':2,'4th':3,'5th':4};
/* Each time said goes to the stop name nearest to it ("7 pm Stop 0", "Xochi at 7pm", "The Breakfast Klub around 10:30 a.m.").
   A closer later mention replaces a farther earlier one. "The second stop is about 11:45 PM" names that stop by order
   and wins, so the card shows the clock the reply states for it. */
function timesOf(reply,names){
  const text=String(reply||''),low=text.toLowerCase(),spans=[];let from=0;
  for(const n of names){
    const k=String(n||'').toLowerCase();let at=-1;
    if(k){let i=from;while((i=low.indexOf(k,i))>=0){const pre=i===0||!/[a-z0-9]/i.test(low[i-1]),post=i+k.length>=low.length||!/[a-z0-9]/i.test(low[i+k.length]);if(pre&&post){at=i;break;}i+=1;}}
    spans.push(at<0?null:[at,at+k.length]);if(at>=0)from=at+k.length;
  }
  const hits=[];let m;TIME.lastIndex=0;
  const label=m=>m[4]?'12 PM':`${+m[1]}${m[2]?':'+m[2]:''} ${m[3].toUpperCase()}M`;
  while((m=TIME.exec(text)))hits.push({a:m.index,b:m.index+m[0].length,label:label(m)});
  const out=names.map(()=>null),dist=names.map(()=>Infinity);
  for(const h of hits){
    let best=-1,bd=Infinity;
    // A sentence end between the time and a name ("Tacos a Go-Go. 7:30 pm: Taco Fuego.") puts that name far away: the time belongs
    // to the stop in its own sentence (AT-12, 5 Dec 2026).
    const cut=(a,b)=>/[.!?;]\s/.test(text.slice(a,b)+' ')?200:0;
    spans.forEach((s,i)=>{if(!s)return;const d=h.b<=s[0]?(s[0]-h.b<=3?s[0]-h.b:(s[0]-h.b)*3)+cut(h.b,s[0]):h.a>=s[1]?h.a-s[1]+cut(s[1],h.a):0;if(d<bd){bd=d;best=i;}});
    if(best>=0&&bd<dist[best]){out[best]=h.label;dist[best]=bd;}
  }
  const ORD=/\b(?:the\s+)?(first|second|third|fourth|fifth|last|1st|2nd|3rd|4th|5th)\s+stop\b/gi;let o;
  while((o=ORD.exec(low))){
    const idx=o[1]==='last'?names.length-1:ORDINAL[o[1]];
    if(idx==null||idx<0||idx>=names.length)continue;
    const end=o.index+o[0].length;let after=null,ad=Infinity,before=null,bd=Infinity;
    for(const h of hits){
      if(h.a>=o.index){const d=h.a>=end?h.a-end:0;if(d<=60&&d<ad){ad=d;after=h;}}
      else{const d=o.index-h.b;if(d<=40&&d<bd){bd=d;before=h;}}
    }
    const pick=after||before;if(pick)out[idx]=pick.label;
  }
  return out;
}

/* Straight-line distance between two stops, in miles or km, for the line between them in a plan. */
function legText(km,unit){
  if(!isFinite(km))return '';
  if(unit==='km')return `${km<10?km.toFixed(1):Math.round(km)} km apart`;
  const mi=km*0.621371;return `${mi<10?mi.toFixed(1):Math.round(mi)} mi apart`;
}

const api={KEY,intentOf,partyOf,linkOf,reserveOf,read,add,remove,upcoming,dayLabel,whenLine,timesOf,legText,norm};
root.NAVI_CC_CORE=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
