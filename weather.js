/* The weather pill and NAVI's weather rundown (Ammar, 19 November 2026:
   "Bring the UV index back ... And the NAVI rundown of the weather").
   Like the live app's pill: the sky, the temperature and the UV index; a tap
   opens the next hours, NAVI's rundown, places that suit the weather, and
   the UV index through the day. Data: Open-Meteo's free forecast for the
   middle of the map. NAVI's words are worked out from those numbers in code;
   nothing is invented. Loaded after the page's scripts; uses its globals. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let wx=null,wxAt='',open=false;

const SKY=c=>c===0?'Clear':c<=2?'Partly cloudy':c===3?'Cloudy':c<=48?'Foggy':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':c<=86?'Snow showers':'Thunderstorms';
const WET=c=>c>=51&&c!==71&&c!==73&&c!==75;
const ICON=(c,day)=>{
  if(c>=95)return '<svg viewBox="0 0 24 24"><path d="M7 15h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7 15z"/><path d="M12 15l-2 4h3l-2 4"/></svg>';
  if(WET(c))return '<svg viewBox="0 0 24 24"><path d="M7 14h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 5.5 4.3 4.3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>';
  if(c===0&&day)return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  if(c===0)return '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  if(c<=2&&day)return '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><path d="M8 2.5v1.3M2.5 8h1.3M4.1 4.1l.9.9M11.9 4.1l-.9.9"/><path d="M9 19h9a3.5 3.5 0 0 0 .3-7A5 5 0 0 0 8.6 13 3 3 0 0 0 9 19z"/></svg>';
  return '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/></svg>';
};
/* EPA's UV index categories and their advice. */
/* A neutral meter (23 Nov 2026): the level is said in words; the bar is a grey that grows stronger with the level. On white the greys are darker, with a darker number (t). */
const L=()=>window.NAVI_THEME&&NAVI_THEME.light();
const UV=v=>v<3?(L()?{n:'Low',c:'#9b9ba1',t:'#6a6c78',say:'No protection needed for most people.'}:{n:'Low',c:'#6a6c78',say:'No protection needed for most people.'})
  :v<6?(L()?{n:'Moderate',c:'#6a6c78',t:'#2b2d36',say:'Sunscreen and shade around midday if you are out long.'}:{n:'Moderate',c:'#9b9ba1',say:'Sunscreen and shade around midday if you are out long.'})
  :v<8?(L()?{n:'High',c:'#4a4c56',t:'#2b2d36',say:'Sunscreen, a hat and shade between 10 AM and 4 PM.'}:{n:'High',c:'#c9cbd3',say:'Sunscreen, a hat and shade between 10 AM and 4 PM.'})
  :v<11?(L()?{n:'Very high',c:'#2b2d36',t:'#111216',say:'Limit midday sun; sunscreen every two hours.'}:{n:'Very high',c:'#e4e6ec',say:'Limit midday sun; sunscreen every two hours.'})
  :(L()?{n:'Extreme',c:'#111216',t:'#111216',say:'Avoid the midday sun.'}:{n:'Extreme',c:'#ffffff',say:'Avoid the midday sun.'});
const hourLabel=iso=>{const h=+iso.slice(11,13);return h===0?'12 AM':h<12?h+' AM':h===12?'12 PM':(h-12)+' PM';};

function placeName(){try{return (typeof current!=='undefined'&&current)?title(nice(current)):'this area';}catch(e){return 'this area';}}

/* The pill: the sky, the temperature and the UV index. */
function pill(){
  if(!wx)return;const c=wx.current,u=Math.round(c.uv_index??0),uv=UV(c.uv_index??0);
  if(typeof disp!=='undefined'&&disp!=='weather'&&disp!=='off'){$('wxUv').innerHTML='';return;}
  $('wxIc').innerHTML=ICON(c.weather_code,c.is_day);
  $('dispVal').textContent=`${Math.round(c.temperature_2m)}°`;
  $('wxUv').innerHTML=`<i style="background:${uv.c}"></i>UV ${u}`;
  $('wxChip').setAttribute('aria-label',`Weather: ${Math.round(c.temperature_2m)} degrees, ${SKY(c.weather_code)}, UV index ${u} ${uv.n}. Open NAVI's weather rundown`);
}

window.weather=weather=function(){
  const c=map.getCenter(),k=c.lat.toFixed(1)+','+c.lng.toFixed(1);if(k===wxAt&&wx){pill();return;}wxAt=k;
  if(typeof disp!=='undefined'&&disp==='weather')$('dispVal').textContent='…';
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}`+
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,uv_index,is_day`+
    `&hourly=temperature_2m,precipitation_probability,uv_index,weather_code&forecast_hours=14`+
    `&daily=uv_index_max,sunset&forecast_days=1&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph`;
  fetch(url).then(r=>r.ok?r.json():Promise.reject(r.status)).then(d=>{if(k!==wxAt)return;wx=d;pill();if(open)render();})
    .catch(()=>{if(typeof disp!=='undefined'&&disp==='weather'){$('dispVal').textContent='--';$('wxUv').innerHTML='';}wxAt='';});
};

/* NAVI's rundown, worked out from the numbers. */
function rundown(){
  const c=wx.current,h=wx.hourly,now=h.time.findIndex(t=>t>=wx.current.time.slice(0,13));
  const i0=Math.max(0,now),next=h.precipitation_probability.slice(i0,i0+6).filter(v=>v!=null);
  const rainMax=next.length?Math.max(...next):null,rainAt=rainMax!=null?h.time[i0+next.indexOf(rainMax)]:null;
  const t=Math.round(c.temperature_2m),feel=Math.round(c.apparent_temperature),uvPeak=wx.daily.uv_index_max[0];
  let peakAt=null,pv=-1;h.uv_index.forEach((v,i)=>{if(h.time[i].slice(0,10)===wx.daily.time[0]&&v>pv){pv=v;peakAt=h.time[i];}});
  const parts=[`It's <b>${t}°</b> and ${SKY(c.weather_code).toLowerCase()} in <b>${esc(placeName())}</b>${Math.abs(feel-t)>=3?`, feels like <b>${feel}°</b>`:''}, wind ${Math.round(c.wind_speed_10m)} mph.`];
  if(rainMax==null)parts.push('The rain forecast isn’t available for the next hours.');
  else if(rainMax<20)parts.push(`Rain chance stays under <b>${Math.max(10,Math.ceil(rainMax/10)*10)}%</b> for the next 6 hours, so outdoor plans are safe.`);
  else if(rainMax<50)parts.push(`Some chance of rain, up to <b>${rainMax}%</b> around ${hourLabel(rainAt)}; bring something just in case.`);
  else parts.push(`Rain is likely, <b>${rainMax}%</b> around ${hourLabel(rainAt)}; I'd plan indoors.`);
  if(uvPeak!=null){const u=UV(uvPeak);parts.push(uvPeak<3?`UV stays <b>low</b> today.`:`UV peaks at <b>${Math.round(uvPeak)} (${u.n.toLowerCase()})</b>${peakAt?` around ${hourLabel(peakAt)}`:''}. ${u.say}`);}
  const sunset=wx.daily.sunset&&wx.daily.sunset[0];if(sunset&&c.is_day)parts.push(`Sunset is <b>${hourLabel(sunset).replace(' ',':'+sunset.slice(14,16)+' ')}</b>.`);
  const outdoorOk=(rainMax==null||rainMax<30)&&t>=55&&t<=88&&!WET(c.weather_code)&&c.is_day;
  return {html:parts.join(' '),outdoorOk};
}

/* Places that suit the weather, near the middle of the map: LETSNAVI's own data. */
function picks(outdoorOk){
  const c=map.getCenter(),want=outdoorOk?/^(Outdoor|Sports)$/:/^(Arts and Culture|Entertainment|Food and Drink|Shopping)$/;
  const km=(a,b)=>{const r=Math.PI/180,dl=(b[1]-a[1])*r,dn=(b[0]-a[0])*r;const x=Math.sin(dl/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(x));};
  return window.NAVI_PLACES.features.filter(f=>want.test(f.properties.c)&&km([c.lng,c.lat],f.geometry.coordinates)<6)
    .sort((a,b)=>b.properties.r-a.properties.r).slice(0,3);
}

function render(){
  const body=$('wxBody');
  if(!wx){body.innerHTML='<p class="wxnone">Reading the forecast…</p>';return;}
  const c=wx.current,h=wx.hourly,i0=Math.max(0,h.time.findIndex(t=>t>=c.time.slice(0,13)));
  const r=rundown(),ps=picks(r.outdoorOk),uvNow=c.uv_index??0,u=UV(uvNow);
  const today=h.time.map((t,i)=>[t,h.uv_index[i]]).filter(([t])=>t.slice(0,10)===wx.daily.time[0]&&+t.slice(11,13)>=7&&+t.slice(11,13)<=19);
  body.innerHTML=`
    <div class="wxnow"><span class="wxbig">${ICON(c.weather_code,c.is_day)}<b>${Math.round(c.temperature_2m)}°</b></span>
      <span><b>${SKY(c.weather_code)}</b><small>Feels like ${Math.round(c.apparent_temperature)}° · Wind ${Math.round(c.wind_speed_10m)} mph</small></span></div>
    <div class="plnavi wxnavi"><div class="who">✦ NAVI <span class="meta">WEATHER RUNDOWN</span></div><div class="txt" id="wxSay"></div></div>
    ${ps.length?`<div class="wxsec"><div class="wxlab">${r.outdoorOk?'Good weather for':'Better indoors today'}</div>${ps.map((f,i)=>`<button class="wxpick" data-i="${i}"><b>${esc(f.properties.n)}</b><span>${esc(f.properties.c)}${f.properties.r?` · ${(+f.properties.r).toLocaleString()} reviews`:''}</span></button>`).join('')}</div>`:''}
    <div class="wxsec"><div class="wxlab">Next hours</div><div class="wxhours">${h.time.slice(i0,i0+8).map((t,k)=>{const i=i0+k;return `<div><small>${k?hourLabel(t):'Now'}</small><i>${ICON(h.weather_code[i],1)}</i><b>${Math.round(h.temperature_2m[i])}°</b><small class="${(h.precipitation_probability[i]||0)>=30?'wet':''}">${h.precipitation_probability[i]??'–'}%</small></div>`;}).join('')}</div></div>
    <div class="wxsec"><div class="wxlab">UV index</div>
      <div class="wxuvrow"><b data-uv="${uvNow}" style="color:${u.t||u.c}">${Math.round(uvNow)}</b><span><b>${u.n} now</b><small>Today's peak ${Math.round(wx.daily.uv_index_max[0]??0)} · ${UV(wx.daily.uv_index_max[0]??0).n}</small></span></div>
      <div class="wxuvbars">${today.map(([t,v])=>`<span data-uv="${v||0}" style="height:${Math.max(6,Math.min(100,(v||0)/11*100))}%;background:${UV(v||0).c}" title="${hourLabel(t)}: ${Math.round(v||0)}"></span>`).join('')}</div>
      <div class="wxuvax"><span>7A</span><span>1P</span><span>7P</span></div>
      <p class="wxtip">${u.say}</p></div>
    <p class="wxsrc">Forecast from Open-Meteo for the middle of the map. NAVI's notes are worked out from these numbers.</p>`;
  if(typeof typeInto==='function')typeInto($('wxSay'),r.html,typeof REDUCED!=='undefined'&&REDUCED?0:14);else $('wxSay').innerHTML=r.html;
  body.querySelectorAll('.wxpick').forEach(b=>b.addEventListener('click',()=>{const f=ps[+b.dataset.i];close();
    if(window.focusOn)focusOn(f.properties,f.geometry.coordinates);if(typeof showCard==='function')showCard(f.properties,f.geometry.coordinates);}));
}
function openPanel(){open=true;$('wxPanel').hidden=false;$('wxChip').setAttribute('aria-expanded','true');if(!wx)weather();render();}
function close(){open=false;$('wxPanel').hidden=true;$('wxChip').setAttribute('aria-expanded','false');}
$('wxChip').addEventListener('click',()=>open?close():openPanel());
// the picks are the places near the middle of the map, in any city: drawn again once every city's places are in (23 Nov 2026)
window.addEventListener('navi:places',()=>{if(open)render();});
$('wxX').addEventListener('click',close);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open)close();});
document.addEventListener('pointerdown',e=>{if(open&&!e.target.closest('#wxPanel,#wxChip'))close();});
/* The sky and temperature at one hour, for NAVI's evening (tonight.js): null when the forecast read is for somewhere else or stops before. */
window.NAVI_WX={at(date,min,xy){
  if(!wx||!wx.hourly||Math.abs(wx.latitude-xy[1])>.6||Math.abs(wx.longitude-xy[0])>.6)return null;
  const i=wx.hourly.time.indexOf(`${date}T${String(Math.floor(min/60)%24).padStart(2,'0')}:00`);
  return i<0||wx.hourly.temperature_2m[i]==null?null:{t:Math.round(wx.hourly.temperature_2m[i]),sky:SKY(wx.hourly.weather_code[i])};}};
if(map.loaded())weather();else map.on('load',()=>weather());
/* Light or dark switched: the UV dot, number and bars take the new greys, without typing the rundown again. */
addEventListener('navitheme',()=>{pill();$('wxBody').querySelectorAll('[data-uv]').forEach(n=>{const u=UV(+n.dataset.uv);if(n.tagName==='B')n.style.color=u.t||u.c;else n.style.background=u.c;});});
})();
