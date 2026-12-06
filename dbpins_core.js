/* Database pins, the pure part: tile maths, the heat-feed URL, clipping, a small cache, the place-detail helper and the curated-duplicate
   check. No DOM and no map, so plain node tests it (tools/dbpins.test.mjs). dbpins.js draws the pins; search uses placeMore too.
   $0 RULE: a place's details come ONLY from GET /api/places/{id}/profile. The bare GET /api/places/{id} counts an open for the paid
   fill of opened listings, so the Atlas never calls it; tools/dbpins.test.mjs fails if any Atlas file fetches it. */
(function(root){
'use strict';
const D2R=Math.PI/180,CAP=250;

/* ---- tiles: the web map's own z/x/y grid */
const n2=z=>Math.pow(2,z);
const lngX=(lng,z)=>(lng+180)/360*n2(z);
const latY=(lat,z)=>{const s=Math.sin(lat*D2R);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n2(z);};
const xLng=(x,z)=>x/n2(z)*360-180;
const yLat=(y,z)=>{const t=Math.PI*(1-2*y/n2(z));return Math.atan(Math.sinh(t))/D2R;};
function tileOf(lng,lat,z){return [Math.floor(lngX(lng,z)),Math.floor(latY(lat,z))];}
/* The tile's box in degrees; the half-open square [w,e) x [s,n) gives every point exactly one tile. */
function tileBox(z,x,y){return {w:xLng(x,z),e:xLng(x+1,z),n:yLat(y,z),s:yLat(y+1,z)};}
/* The tile's centre on the map's grid (not the middle latitude), which is the point the feed is asked around. */
function tileCentre(z,x,y){return [xLng(x+0.5,z),yLat(y+0.5,z)];}
function km(a,b){
  const dLat=(b[1]-a[1])*D2R,dLng=(b[0]-a[0])*D2R,s=Math.sin(dLat/2)**2+Math.cos(a[1]*D2R)*Math.cos(b[1]*D2R)*Math.sin(dLng/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(s)));
}
/* The circle that covers the whole tile, 2% to spare, rounded up to 10 m: 0.39 km for a z16 tile in Houston, 0.34 in New York. */
function tileRadius(z,x,y){
  const c=tileCentre(z,x,y),b=tileBox(z,x,y),far=Math.max(...[[b.w,b.n],[b.e,b.n],[b.w,b.s],[b.e,b.s]].map(p=>km(c,p)));
  return Math.ceil(far*1.02*100-1e-9)/100;
}
/* The one URL form the feed is asked with. Only the parameters explore_heatmap accepts (anything else is a 422), and no date and no
   category, so one cached tile serves every chip and every day for every viewer. */
function heatUrl(m,z,x,y){
  const [lng,lat]=tileCentre(z,x,y);
  return `/api/explore/heatmap?market_slug=${encodeURIComponent(m)}&type=place&near=${lat.toFixed(5)},${lng.toFixed(5)}&radius_km=${tileRadius(z,x,y).toFixed(2)}`;
}
const children=(z,x,y)=>[[z+1,2*x,2*y],[z+1,2*x+1,2*y],[z+1,2*x,2*y+1],[z+1,2*x+1,2*y+1]];
const inBox=(b,lng,lat)=>lng>=b.w&&lng<b.e&&lat>=b.s&&lat<b.n;
/* A feed answer cut to its tile: the feed answers a circle, so neighbouring circles overlap; each place is kept by the one tile that
   holds it. `raw` is the length before the cut, which is how a capped answer (250, the feed's limit) is told apart. */
function clipPoints(z,x,y,points){
  const b=tileBox(z,x,y),seen=new Set(),out=[];
  for(const p of points||[]){
    if(!p||!p.id||seen.has(p.id))continue;const lng=+p.longitude,lat=+p.latitude;
    if(!isFinite(lng)||!isFinite(lat)||!inBox(b,lng,lat))continue;seen.add(p.id);out.push(p);
  }
  return {pts:out,raw:(points||[]).length,capped:(points||[]).length>=CAP};
}
/* How far round the centre pins load: 750 m at 16.4, less closer in, never under 250 m. On a tilt the far ground runs to the horizon,
   so the view alone would ask for tiles nobody can read. */
const rangeKm=z=>Math.max(0.25,Math.min(0.75,0.75*Math.pow(2,16.4-z)));
/* The nearest distance from a point to a tile's box, in km (flat, fine at this size). */
function boxKm(b,c){
  const kx=111.32*Math.cos(c[1]*D2R),dx=c[0]<b.w?b.w-c[0]:c[0]>b.e?c[0]-b.e:0,dy=c[1]<b.s?b.s-c[1]:c[1]>b.n?c[1]-b.n:0;
  return Math.hypot(dx*kx,dy*110.57);
}
/* The tiles at z that touch the box `view` ({w,s,e,n}, or null for no limit) and the disc of radius r km round c, nearest first. */
function tilesFor(z,c,r,view){
  const dLat=r/110.57,dLng=r/(111.32*Math.cos(c[1]*D2R));
  let w=c[0]-dLng,e=c[0]+dLng,s=c[1]-dLat,n=c[1]+dLat;
  if(view){w=Math.max(w,view.w);e=Math.min(e,view.e);s=Math.max(s,view.s);n=Math.min(n,view.n);if(w>e||s>n)return [];}
  const [x0,y0]=tileOf(w,n,z),[x1,y1]=tileOf(e,s,z),out=[];
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const d=boxKm(tileBox(z,x,y),c);if(d<=r)out.push({z,x,y,d});}
  return out.sort((a,b)=>a.d-b.d);
}

/* ---- a small least-recently-used cache, with an age limit when ttl is given */
function lru(max,ttl,now){
  now=now||(()=>Date.now());const m=new Map();
  return {
    get(k){const v=m.get(k);if(!v)return undefined;m.delete(k);m.set(k,v);return v.v;},
    peek(k){const v=m.get(k);return v&&v.v;},
    fresh(k){const v=m.get(k);return !!v&&(!ttl||now()-v.t<ttl);},
    set(k,v){m.delete(k);m.set(k,{v,t:now()});while(m.size>max)m.delete(m.keys().next().value);return v;},
    has(k){return m.has(k);},delete(k){return m.delete(k);},clear(){m.clear();},
    get size(){return m.size;},keys(){return m.keys();},values(){return [...m.values()].map(x=>x.v);}
  };
}

/* ---- the place's details from its profile */
const DAYN=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
/* "8 AM–2 PM", "11:30 AM–2:30 PM, 5–10 PM", "Open 24 hours", "Closed" into details' rows: [weekday (0 = Monday), opens, closes]
   in minutes, a close past midnight counted on from 1440. A text it cannot read is left out, and the card says hours are not listed. */
function hoursOf(list){
  const out=[],mins=(h,mm,ap)=>(+h%12+(/p/i.test(ap)?12:0))*60+(+mm||0);
  for(const x of list||[]){
    const wd=DAYN.indexOf(String(x&&x.day||'').toLowerCase()),t=String(x&&x.text||'').replace(/[   ]/g,' ').trim();if(wd<0)continue;
    if(/open 24 hours/i.test(t)){out.push([wd,0,1440]);continue;}
    for(const part of t.split(/\s*,\s*/)){
      const a=/^(\d{1,2})(?::(\d{2}))?\s*([AP]M)?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*([AP]M)$/i.exec(part);if(!a)continue;
      let o=mins(a[1],a[2],a[3]||a[6]);const c=mins(a[4],a[5],a[6]);
      if(!a[3]&&o>c&&o>=720)o-=720; // "11–2 PM" opens at 11 AM
      out.push([wd,o,c<=o?c+1440:c]);
    }
  }
  return out;
}
/* "$$" is 2; anything else ("$10–20", "Inexpensive") is no price level. */
const priceLevel=t=>/^\${1,4}$/.test(String(t||'').trim())?String(t).trim().length:0;
const cap1=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
/* Merges a profile into the place object in place. p._d is changed, never replaced: the card binds d = p._d when it opens, so a late
   profile still reaches See more. A search hit (search=true) takes exactly what search always took: the type, the hours, the
   neighbourhood before the town, and, only when it has no photo yet, the thumbnail, photos and gallery, so the search card looks as
   it does on dev. */
function mergeProfile(p,x,search){
  if(!p||!x)return p;const d=p._d||(p._d={});
  d.ct=contactOf(x);
  if(x.primary_type)d.pt=cap1(String(x.primary_type));
  const h=hoursOf(x.weekly_hours);if(h.length)d.h=h;
  if(search){
    if(!(d.ph||[]).length){
      const ph=[];if(x.thumbnail_url)ph.push([x.thumbnail_url,x.photo_credit||'',null]);
      for(const g of [...(x.photos||[]),...(x.gallery||[])])if(g&&g.url&&!ph.some(o=>o[0]===g.url))ph.push([g.url,'',g.credit||null]);
      d.ph=ph.slice(0,12);
    }
    if(!p.lc)p.lc=x.neighborhood||x.locality||'';
    return p;
  }
  if(!p.lc)p.lc=x.locality||x.neighborhood||'';
  if(!p.ra&&x.rating)p.ra=x.rating;if(!p.r&&x.review_count)p.r=x.review_count;
  const seen=new Set(),ph=[];
  for(const it of [...(d.ph||[]),[x.thumbnail_url,x.photo_credit||'',null],...(x.photos||[]),...(x.gallery||[])].map(o=>Array.isArray(o)?o:[o&&o.url,'',o&&o.credit||null])){
    const u=it&&it[0];if(!u||seen.has(u)||ph.length>=12)continue;seen.add(u);ph.push(it);
  }
  d.ph=ph;
  const pl=priceLevel(x.price_text);if(pl)d.pl=pl;
  return p;
}
const profileUrl=id=>'/api/places/'+encodeURIComponent(id)+'/profile';
const MORE=lru(100,0);
/* One place's profile, asked once and shared: a database pin, a search hit and a curated pin's action row all wait on the same request.
   Resolves to the profile, or null when it failed (then it is asked again next time). A 404 marks the place gone and calls core.onGone(id). */
function profileOf(id,fetchFn){
  if(!id)return Promise.resolve(null);
  const f=fetchFn||(typeof fetch==='function'?fetch:null);if(!f)return Promise.resolve(null);
  let job=MORE.get(id);
  if(!job){
    const ctl=typeof AbortController==='function'?new AbortController():null,t=ctl?setTimeout(()=>ctl.abort(),4000):0;
    job=Promise.resolve().then(()=>f(profileUrl(id),ctl?{signal:ctl.signal}:{}))
      .then(r=>{if(r.status===404){api.onGone&&api.onGone(id);return null;}return r.ok?r.json():null;})
      .catch(()=>null).then(x=>{clearTimeout(t);if(!x)MORE.delete(id);return x;});
    MORE.set(id,job);
  }
  return job;
}
/* The shared place-detail helper, for search hits (search=true) and database pins alike. Resolves once the profile is merged (or failed: then the card
   stays sparse and says hours are not listed). */
function placeMore(p,fetchFn,search){
  if(!p||!p.id)return Promise.resolve(p);
  return profileOf(p.id,fetchFn).then(x=>{if(x)mergeProfile(p,x,!!search);return p;});
}

/* ---- the place's own actions (the critic's B3, 24 Nov 2026): only what its stored records hold, never a dead button */
/* A link the card may open: http or https only, so a stored value can never run script. */
const safeUrl=u=>{const s=String(u||'').trim();return /^https?:\/\/[^\s"'<>]+$/i.test(s)?s:'';};
/* "+1 281-244-2100" as "tel:+12812442100"; anything with fewer than 7 digits is no number. A stored phone can hold two numbers
   ("+1 281-492-6627;+1 713-492-9708") or an extension ("+1 713-752-0314 ext. 301"): the first number is dialled, without the extension,
   so the digits never run together into a wrong number. */
function telOf(t){const s=String(t||'').split(/[;,/]|\s+or\s+/i)[0].replace(/\s*(?:ext\.?|extension|x)\s*\d+\s*$/i,'').trim(),lead=s.startsWith('+')?'+':'',dg=s.replace(/\D/g,'');return dg.length>=7&&dg.length<=15?'tel:'+lead+dg:'';}
/* The street address as a person reads it: without a leading copy of the place's own name ("Aga's Restaurant & Catering, 11842 Murphy
   Road, …") and without the country at the end. */
function addressOf(a,name){
  let s=String(a||'').trim().replace(/,\s*(United States of America|United States|USA|US)\s*$/i,'');
  const n=fold(name);if(n&&fold(s.split(',')[0])===n&&s.indexOf(',')>0)s=s.slice(s.indexOf(',')+1).trim();
  // only the city or the state ("Houston, TX", "TX", "Houston, TX 77027") is no street address: the card shows none, and Directions
  // goes by the name and the part of town
  return /^(?:[^,\d]+,\s*)?[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/.test(s)?'':s;
}
/* What a profile holds for the action row: its address, phone, website, Google place id and the stored reservation link, which is the
   report's Reserve line (navi_place_links: a reservation page first, then Google's table booking). */
function contactOf(x){
  if(!x)return null;const facts=(x.report&&Array.isArray(x.report.facts))?x.report.facts:[];
  const rf=facts.find(f=>f&&f.key==='reserve_link'),m=rf&&/https?:\/\/\S+/.exec(String(rf.text||''));
  return {ad:addressOf(x.address,x.name),tel:String(x.phone||'').trim(),web:safeUrl(x.website_url),rsv:m?safeUrl(m[0]):'',gid:String(x.google_place_id||'').trim()};
}
/* "houston-tx" as "Houston, TX". */
function cityOf(m){const a=/^(.+)-([a-z]{2})$/.exec(String(m||''));return a?a[1].split('-').map(cap1).join(' ')+', '+a[2].toUpperCase():'';}
/* Where Directions sends the person: the place by name and street address, never bare coordinates (the critic's review of 24 Nov). With no
   address yet it is the name, the part of town and the city. Apple Maps on an iPhone or iPad, Google Maps everywhere else; Google also
   gets the place's own id, so a chain's branch is the right one. */
function directionsUrl(o,apple){
  const city=o.city||'',area=o.area&&!city.toLowerCase().startsWith(String(o.area).toLowerCase())?o.area:'';
  const q=[o.name,o.ad||[area,city].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  if(apple)return 'https://maps.apple.com/?daddr='+encodeURIComponent(q);
  return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(q)+(o.gid?'&destination_place_id='+encodeURIComponent(o.gid):'');
}
/* The row, in order: Directions; Reserve when a booking link is stored (an event: Tickets when it has a ticket link); Call; Website.
   A place that takes reservations but has no link gets Call, said as calling to reserve, and no Reserve button. */
function actionsOf(o){
  const out=[{k:'dir',label:'Directions',href:directionsUrl(o,o.apple),aria:'Directions to '+(o.name||'this place')}];
  const tix=o.ev?safeUrl(o.tu):'',rsv=o.ev?'':safeUrl(o.rsv),tel=o.ev?'':telOf(o.tel),web=o.ev?'':safeUrl(o.web);
  if(tix)out.push({k:'tix',label:'Tickets',href:tix,aria:'Tickets for '+(o.title||o.name)});
  if(rsv)out.push({k:'rsv',label:'Reserve',href:rsv,aria:'Reserve at '+o.name});
  if(tel)out.push({k:'call',label:'Call',href:tel,aria:(o.takesRes&&!rsv?'Call '+o.name+' to reserve':'Call '+o.name)});
  if(web&&web!==rsv)out.push({k:'web',label:'Website',href:web,aria:o.name+' website'});
  return out;
}

/* ---- curated duplicates */
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/['`‘’ʼ´]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const GRID=0.002,cell=(lng,lat)=>Math.floor(lng/GRID)+':'+Math.floor(lat/GRID);
/* An index of one city's curated places: their ids (from details/id/<city>.json, keyed by `i`) and a 0.002-degree grid of their names. */
function curatedIndex(features,m,ids,foldFn){
  const fo=foldFn||fold,uuids=new Set(),grid=new Map();
  for(const f of features||[]){
    const p=f.properties;if(p.m!==m)continue;
    const u=ids&&p.i!=null?ids[p.i]:null;if(u)uuids.add(u);
    const [lng,lat]=f.geometry.coordinates,k=cell(lng,lat);if(!grid.has(k))grid.set(k,[]);grid.get(k).push({n:fo(p.n),xy:[lng,lat]});
  }
  return {uuids,grid,fold:fo};
}
/* A database place is already a curated pin when its id is one, or a curated place within 60 m has the same name, or one name holds the
   other (both 4 characters or more). */
function isCurated(ix,pt){
  if(!ix)return false;if(ix.uuids.has(pt.id))return true;
  const lng=+pt.longitude,lat=+pt.latitude,n=ix.fold(pt.title),gx=Math.floor(lng/GRID),gy=Math.floor(lat/GRID);
  if(!n)return false;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const c of ix.grid.get((gx+dx)+':'+(gy+dy))||[]){
    if(km(c.xy,[lng,lat])>0.06)continue;
    if(c.n===n||(c.n.length>=4&&n.length>=4&&(c.n.includes(n)||n.includes(c.n))))return true;
  }
  return false;
}
/* A feed point as the place object the card, search and NAVI share (the shape of navi_api.js stopOf and search's placeOfApi). */
function placeOf(pt,m,kindOf){
  const p={kind:'dbplace',id:pt.id,pid:'db:'+pt.id,n:pt.title,c:pt.primary_category||'Place',m,r:0,ra:0,lc:'',w:+pt.weight||0,_d:{pt:pt.primary_type?cap1(String(pt.primary_type)):''}};
  p.k=kindOf?kindOf(p):'unknown';return p;
}

const api={CAP,tileOf,tileBox,tileCentre,tileRadius,heatUrl,children,clipPoints,rangeKm,tilesFor,km,lru,hoursOf,priceLevel,mergeProfile,profileUrl,profileOf,placeMore,
  safeUrl,telOf,addressOf,contactOf,cityOf,directionsUrl,actionsOf,
  fold,curatedIndex,isCurated,placeOf,onGone:null};
root.NAVI_DBCORE=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
