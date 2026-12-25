/* Tap a Metro line or station (Ammar, 19 November 2026: "tap the metro line
   and get a card like before of the metro stop data. Look at the live build
   how we show data"). Like the live app's transit card: the stop, the line
   and its direction, how far, and the next scheduled times, with Walk and
   Transit directions. Data: LETSNAVI's own stored METRO timetable
   (/api/transit/nearby, read only; it never calls METRO). On test.dev the
   page reaches it through its own /api/ (a Vercel rewrite). The card opens
   in NAVI's chat box; closing it flies back to where you were.
   Loaded after the page's scripts; uses its globals. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const API=location.hostname==='localhost'||location.hostname==='127.0.0.1'?'https://api.letsnavi.com':'';
// METRO's own line colours (23 Nov 2026), not the NAVI red ladder
const LINE_COLORS={red:'#E5484D',green:'#30A46C',purple:'#8E4EC6',blue:'#3E8ED0',orange:'#F2A541'};
// the badge's number in white or near-black, whichever reads better on the line's colour (4.5:1 or more on every line colour)
const lumOf=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4);}).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
const inkOn=h=>{const l=lumOf(h);return 1.05/(l+.05)>=(l+.05)/(lumOf('#0B0C10')+.05)?'#fff':'#0B0C10';};
const colorOf=o=>{const n=(o.route_name||'').toLowerCase();for(const k in LINE_COLORS)if(n.includes(k))return LINE_COLORS[k];return o.kind==='rail'?'#9AA0B4':'#6a6c78';};

/* The live app's own wording (transit_card.dart, departureSummary), on the city's own clock (time_core.js):
   a visitor's phone set to another zone no longer shows New York trains in Central time (critic M1). */
const summary=(o,horizon,m)=>NAVI_TIME.departures(o,horizon,TZQ(m||marketAt(0,0)));
/* METRO is Houston's agency. Other cities get plain words, and their stop kind is not guessed: New York's subway
   stops come through the timetable as "bus" (critic M1). */
const words=m=>m==='houston-tx'?{agency:'METRO',meta:'METRO',stop:k=>k==='rail'?'METRORail stop':'METRO bus stop',from:"Scheduled times from METRO's weekly timetable."}
  :{agency:'the transit',meta:'TRANSIT',stop:()=>'Transit stop',from:'Scheduled times from the weekly transit timetable.'};
const dist=m=>m<160?`${Math.round(m*3.281)} ft`:`${(m/1609.34).toFixed(1)} mi`;

function marketAt(lng,lat){
  try{if(typeof current!=='undefined'&&current)return current;}catch(e){}
  return MARKETS.reduce((b,r)=>Math.hypot(r[3]-lng,r[2]-lat)<Math.hypot(b[3]-lng,b[2]-lat)?r:b)[0];
}

let seq=0;
async function get(m,lat,lng,kind){
  const r=await fetch(`${API}/api/transit/nearby?market_slug=${encodeURIComponent(m)}&lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}&area=map&kind=${kind}&limit=6`);
  if(!r.ok)throw new Error(r.status);return r.json();
}
const FARE_HINT={'houston-tx':'$1.25 single ride · $3 day pass (METRO)','new-york-ny':'$2.90 single ride (MTA)','chicago-il':'$2.25–$2.50 rail (CTA)','los-angeles-ca':'$1.75 single ride (LA Metro)','washington-dc':'$2.25–$6.75 distance fare (WMATA)','san-francisco-ca':'$2.50–$2.75 Muni / distance BART','atlanta-ga':'$2.50 single ride (MARTA)','dallas-tx':'$3 AM/PM pass (DART)','denver-co':'$2.75 local (RTD)','austin-tx':'$1.25 local (CapMetro)','miami-fl':'$2.25 single ride (Miami-Dade)','phoenix-az':'$2.00 single ride (Valley Metro)','san-diego-ca':'$2.50 single ride (MTS)'};
async function openAt(lng,lat,kind,featName){
  const m=marketAt(lng,lat),my=++seq,W=words(m);
  if(window.focusOn)focusOn({pid:null},[lng,lat]);
  cbSay('listing',W.meta,`Reading <b>live transit &amp; schedule</b> near this point…`);
  let d=null;
  try{d=await get(m,lat,lng,kind);
    if(kind!=='all'&&d.options&&!d.options.length)d=await get(m,lat,lng,'all');}
  catch(e){d=null;}
  // closed, switched off, or another card opened while the timetable was read: the stop's card does not come back by itself
  if(my!==seq||cbOwner!=='listing'||$('cbMsg').dataset.owner!=='metro')return;
  const gTransit=`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=transit`;
  const gWalk=`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  const gStops=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((featName?featName+' ':'')+'transit station')}&center=${lat},${lng}`;
  const fare=FARE_HINT[m]||'Varies by route & agency';
  const opts=d&&Array.isArray(d.options)?d.options:[];
  if(!opts.length){
    const label=featName?esc(featName):`${W.agency==='METRO'?'METRO':'Transit'} station area`;
    cbSay('listing',W.meta,`<b>${label}</b> — live arrivals, departures, routes &amp; fare via Google Maps.`);
    $('cbCard').innerHTML=`<div class="lcard mcard"><div class="lbody">
      <div class="lk">${W.stop(kind)} · ${esc(title(nice(m)))}</div>
      <div class="ln">${label}</div>
      <div class="mrow"><span class="mtx"><b>Typical fare</b><small>${esc(fare)}</small></span></div>
      <div class="ls">Open Google Maps for live arrival/departure times, platform alerts, exact route transfers, and updated fares.</div>
      <div class="lbtns"><button data-go="live">Live Times</button><button data-go="transit">Transit Route</button><button data-go="walking">Walk</button></div>
    </div></div>`;
    setStop(featName||'this transit stop');
    $('cbCard').querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{
      const k=b.dataset.go;
      window.open(k==='live'?gStops:k==='transit'?gTransit:gWalk,'_blank','noopener');
    }));
    return;
  }
  // one stop: the nearest one tapped; its lines and directions as rows
  const stop=opts[0],here=opts.filter(o=>o.stop_id===stop.stop_id),others=opts.filter(o=>o.stop_id!==stop.stop_id).slice(0,2);
  if(window.focusOn)focusOn({pid:null},[stop.longitude,stop.latitude]);
  cbSay('listing',W.meta,`<b>${esc(stop.stop_name)}</b>${stop.distance_m<20?', right here.':`, ${dist(stop.distance_m)} from where you tapped.`} Times are the stored ${W.agency==='METRO'?'METRO ':''}schedule, not live positions.`);
  const row=o=>`<div class="mrow"><span class="mbadge" style="background:${colorOf(o)};color:${inkOn(colorOf(o))}">${esc(o.kind==='rail'?((o.route_name||'').replace(/metro ?rail/i,'').replace(/ ?line/i,'').trim()||o.route_number):o.route_number.replace(/^0+/,''))}</span>
    <span class="mtx"><b>${esc((o.route_name||'Route '+o.route_number).replace(/^METRORail /i,''))} · toward ${esc(title(String(o.headsign||'').toLowerCase()))}</b><small>${esc(summary(o,d.horizon_hours,m))}</small></span></div>`;
  const dir=mode=>`https://www.google.com/maps/dir/?api=1&destination=${stop.latitude},${stop.longitude}&travelmode=${mode}`;
  $('cbCard').innerHTML=`<div class="lcard mcard"><div class="lbody">
      <div class="lk">${W.stop(stop.kind)} · ${esc(d.label||'Near this map area')}</div>
      <div class="ln">${esc(stop.stop_name)}</div>
      ${here.map(row).join('')}
      ${others.length?`<div class="lk" style="margin-top:12px">Also near</div>${others.map(o=>row(o).replace('</small></span></div>',`</small><small class="near">${esc(o.stop_name)} · ${dist(o.distance_m)}</small></span></div>`)).join('')}`:''}
      <div class="ls">${W.from} Typical fare: ${esc(fare)}.</div>
      <div class="lbtns"><button data-go="walking">Walk</button><button data-go="transit">Transit</button><button data-go="live">Google Live</button></div>
    </div></div>`;
  setStop(stop.stop_name);
  $('cbCard').querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>window.open(b.dataset.go==='live'?gStops:dir(b.dataset.go),'_blank','noopener')));
}

const css=document.createElement('style');css.textContent=`
  .mcard .mrow{display:flex;align-items:flex-start;gap:10px;margin-top:10px}
  .mcard .mbadge{flex:none;min-width:34px;height:24px;padding:0 7px;border-radius:8px;display:grid;place-items:center;font-family:var(--pixel);font-size:12px;letter-spacing:.06em;color:#fff;text-transform:uppercase}
  .mcard .mtx{flex:1;min-width:0} .mcard .mtx b{display:block;white-space:normal;overflow-wrap:anywhere;font-size:14px;color:#fff;line-height:1.3} .mcard .mtx small{display:block;margin-top:3px;font-size:13px;color:#ececee}
  .mcard .mtx small.near{color:#9b9ba1;font-size:12px}
  html[data-theme=light] .mcard .mtx b{color:#111216} html[data-theme=light] .mcard .mtx small{color:#2b2d36}
  html[data-theme=light] .mcard .mtx small.near{color:#6a6c78}`;
document.head.appendChild(css);

/* While a Metro card is open the chat box reads "ASK NAVI about this stop"
   (Ammar, 19 Nov), and a question asked there is about that stop. */
let askStop=null;const DEFAULT_ASK=$('ask').placeholder;
function setStop(s){askStop=s;$('ask').placeholder=s?'about this stop':DEFAULT_ASK;$('ask').setAttribute('aria-label',s?`Ask NAVI about ${s}`:'Ask NAVI');}
new MutationObserver(()=>{if(askStop&&($('cbMsg').hidden||!/^(METRO|TRANSIT)$/.test($('cbMeta').textContent)))setStop(null);})
  .observe($('cbMsg'),{attributes:true,attributeFilter:['hidden'],subtree:true,childList:true,characterData:true});
$('ask').addEventListener('keydown',e=>{if(e.key==='Enter'&&askStop&&e.target.value.trim()&&!/\bnear\b|\bat\b/i.test(e.target.value))e.target.value=`${e.target.value.trim()} near ${askStop}`;},true);
$('askGo')&&$('askGo').addEventListener('click',()=>{const i=$('ask');if(askStop&&i.value.trim()&&!/\bnear\b|\bat\b/i.test(i.value))i.value=`${i.value.trim()} near ${askStop}`;},true);

// one tap on a station also lands on the line under it: the first layer hit answers, so a second read never overwrites the card
const tap=kind=>e=>{if(typeof metroOn!=='undefined'&&!metroOn)return;const oe=e.originalEvent;if(oe){if(oe._metro)return;oe._metro=1;}const f=e.features[0];
  const fn=f&&f.properties&&(f.properties.name||f.properties.name_en||f.properties.ref)||'';
  const [lng,lat]=f.geometry.type==='Point'?f.geometry.coordinates:[e.lngLat.lng,e.lngLat.lat];openAt(lng,lat,kind,fn);};
/* A tap on a station is the station's: the place pin under it no longer opens its card first, for the transit card to write over it a
   moment later. The mouseup comes before every layer's click (this map fires no 'preclick' on a tap; a phone's tap sends a mouseup
   too, as it sends the click), so a mouseup on a station marks the next 350 ms, and a card asked for in them is not opened. */
let stationAt=-1e9;
function wire(){
  const lift=e=>{if(typeof metroOn!=='undefined'&&!metroOn||!map.getLayer('metro-stations'))return;
    if(map.queryRenderedFeatures(e.point,{layers:['metro-stations']}).length)stationAt=performance.now();};
  map.on('mouseup',lift);
  const show=showCard;showCard=function(p){
    if(performance.now()-stationAt<350)return Promise.resolve();
    // Metro mode keeps the pins in shadow (index.html, metroOn): a place opened without a flight of its own (a search hit) lights its pin
    if(typeof metroOn!=='undefined'&&metroOn&&!focusSaved&&p&&!document.body.classList.contains('touring'))
      try{focusPins(p.pid!=null?p.pid:'__none__',true);}catch(e){console.error(e);}
    return show.apply(this,arguments);};
  map.on('click','metro-stations',tap('all'));map.on('click','metro-lines',tap('rail'));map.on('click','metro-casing',tap('rail'));
  ['metro-stations','metro-lines','metro-casing'].forEach(l=>{map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',l,()=>map.getCanvas().style.cursor='');});
}
if(map.loaded())wire();else map.on('load',wire);
window.NAVI_METRO={openAt,summary};
})();
