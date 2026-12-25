/* Satellite mode (Ammar, 23 Nov 2026: "Let's build a satellite mode. So only 2 map modes, the one we have now, in both dark and white,
   and satellite mode.")
   Two map modes: Map (the style in index.html, dark or white with Appearance) and Satellite. One tap on the layers button over the
   find-me button switches them; Profile > Preferences > Map mode holds the same choice. Saved in this browser (atlas.mapmode), and a
   ?map=satellite or ?map=map link opens that mode for the visit without saving it.
   Satellite adds photo layers over the ground fills and changes visibility and a few paint values only, so Map stays exactly as it is.
   Roads go faint, place and street names are white on a dark halo, the heat is softer so the photo shows through, and the buildings
   are a faint glass over the roofs. Pins, bundles, events, Metro, a tour and its scenes, and terrain all run on top unchanged, except
   that the markers wear their black body here in both themes (24 Nov 2026, pins.js skin). The screen controls (search, chips, chat
   bar, cards, tabs) keep following dark or light.
   Imagery, all public domain, with no key and no account:
   - USGS The National Map, USGSImageryOnly: cached tiles to z16. NAIP (USDA, 0.6 to 1 m) in the US, Blue Marble and Landsat for the
     rest of the globe, so the globe is never blank. Outside the US it has no tiles past about z9.
   - USGS The National Map, USGSNAIPPlus: NAIP with 0.3 m city imagery, drawn on request, used only from zoom 16.6 in. Asked as jpgpng:
     a JPEG where the tile is all photo, a clear PNG where it has none (off a coast, over a lake, outside the US), never a black square.
   If a tile fails, the Map's own ground shows under it. If the imagery does not load at all, the Map comes back with a short notice. */
(function(){
const KEY='atlas.mapmode';
const USGS='https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}';
const PLUS='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image';
const CREDIT='Imagery: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS The National Map</a>, USDA NAIP';
// the map asks for the close-in photos through a loader of ours (photo, below)
const PROTO='navi-hi';
const SOURCES={
  'sat':{type:'raster',tiles:[USGS],tileSize:256,maxzoom:16,attribution:CREDIT},
  'sat-hi':{type:'raster',tiles:[PROTO+'://'+PLUS],tileSize:512,minzoom:15,maxzoom:18}};
const RASTER={'raster-fade-duration':150,'raster-opacity-transition':{duration:500,delay:0},'raster-brightness-max':0.94,'raster-contrast':0.04};
// The photo goes over the ground fills (water, parks, land use, hillshade): where a tile is missing, the Map's ground shows instead.
const BEFORE='market-glow';
const LAYERS=[
  {id:'sat',type:'raster',source:'sat',paint:RASTER},
  {id:'sat-hi',type:'raster',source:'sat-hi',minzoom:16.6,paint:RASTER}];
// Street names, shown only in Satellite (the photo has no other way to name a street). Under the pins, the faded ones behind a
// building (pins.js pins-under) included.
const NAMES={id:'sat-road-names',type:'symbol',source:'omt','source-layer':'transportation_name',minzoom:14,
  filter:['in',['get','class'],['literal',['motorway','trunk','primary','secondary','tertiary','minor','street','residential']]],
  layout:{'symbol-placement':'line','text-field':['coalesce',['get','name:latin'],['get','name']],'text-font':['Noto Sans Regular'],
    'text-size':['interpolate',['linear'],['zoom'],14,10.5,17,12.5],'text-max-angle':30,'text-padding':4},
  paint:{'text-color':'#ffffff','text-halo-color':'rgba(5,5,6,.85)','text-halo-width':1.4}};
const NAMES_BEFORE='clusters';
// Hidden in Satellite: the water drawn over the heat, and white mode's pale road casings.
const HIDE=['water-over','roads-minor-casing','roads-major-casing','roads-motor-casing'];
const WHITE='#ffffff',HALO='rgba(5,5,6,.85)';
// Paint in Satellite: [layer, property, value]. A function gets the value Map would use and returns Satellite's.
const PAINT=[
  ['roads-minor','line-color',WHITE],['roads-major','line-color',WHITE],['roads-motor','line-color',WHITE],
  ['roads-minor','line-opacity',['interpolate',['linear'],['zoom'],12,0.06,16,0.16]],
  ['roads-major','line-opacity',['interpolate',['linear'],['zoom'],6,0.12,14,0.24]],
  ['roads-motor','line-opacity',['interpolate',['linear'],['zoom'],5,0.16,14,0.3]],
  ['state','line-color','rgba(255,255,255,.4)'],
  ['city-labels','text-color',WHITE],['city-labels','text-halo-color',HALO],['city-labels','text-halo-width',1.4],
  ['market-labels','text-color',WHITE],['market-labels','text-halo-color',HALO],['market-labels','text-halo-width',1.4],
  ['metro-labels','text-color',WHITE],['metro-labels','text-halo-color',HALO],
  // the heat at 42% of its colour, so the photo shows through it
  ['heat','heatmap-color',v=>softer(v,0.42)],
  // a faint glass over the roofs: the shape of the city on a tilt without hiding the photo
  ['buildings','fill-extrusion-color','#d8dbe3'],['buildings','fill-extrusion-opacity',0.22]];
const softer=(v,k)=>JSON.parse(JSON.stringify(v).replace(/rgba\(([^,]+),([^,]+),([^,]+),\s*([0-9.]+)\)/g,(m,r,g,b,a)=>`rgba(${r},${g},${b},${+(+a*k).toFixed(3)})`));

// The value Map mode gives a property now: white mode's from MAP_LIGHT, otherwise the style's own.
function mapValue(id,prop){
  const lt=LT(),e=lt&&MAP_LIGHT.find(x=>x[0]===id&&x[1]===prop);
  if(e)return jclone(e[2]);
  const l=layerOf(id);if(!l)return undefined;
  const v=(l.paint||{})[prop];return v===undefined?undefined:jclone(v);
}
const defaults={'fill-extrusion-opacity':1};

let mode='map',live=false,added=false;
try{const v=localStorage.getItem(KEY);if(v==='satellite')mode='satellite';}catch(e){}
try{const u=new URLSearchParams(location.search).get('map');if(u==='satellite'||u==='map')mode=u;}catch(e){}

function add(){
  if(added)return;added=true;
  for(const [id,s] of Object.entries(SOURCES))if(!map.getSource(id))map.addSource(id,s);
  for(const l of LAYERS)if(!map.getLayer(l.id))map.addLayer(l,map.getLayer(BEFORE)?BEFORE:undefined);
  if(!map.getLayer(NAMES.id))map.addLayer(NAMES,['pins-under',NAMES_BEFORE].find(id=>map.getLayer(id)));
}
function apply(){
  if(!live)return;const sat=mode==='satellite';
  if(sat)add();if(!added)return;
  const vis=sat?'visible':'none';
  for(const l of LAYERS)if(map.getLayer(l.id))map.setLayoutProperty(l.id,'visibility',vis);
  if(map.getLayer(NAMES.id))map.setLayoutProperty(NAMES.id,'visibility',vis);
  for(const id of HIDE)if(map.getLayer(id))map.setLayoutProperty(id,'visibility',sat?'none':'visible');
  for(const [id,prop,v] of PAINT){if(!map.getLayer(id))continue;
    const base=mapValue(id,prop);
    const val=sat?(typeof v==='function'?v(base):jclone(v)):(base!==undefined?base:defaults[prop]);
    if(val!==undefined)map.setPaintProperty(id,prop,val);}
  const was=document.documentElement.classList.contains('sat');
  document.documentElement.classList.toggle('sat',sat);
  ground();
  // the markers wear a black body over the photos in both themes (pins.js skin), so they hear when the photos come or go
  if(was!==sat)try{window.dispatchEvent(new Event('navimapmode'));}catch(e){}
}
function show(){
  const sat=mode==='satellite',b=document.getElementById('satBtn');
  if(b){b.setAttribute('aria-pressed',sat);b.title=sat?'Map':'Satellite';}
  const seg=document.getElementById('pfMap');
  if(seg)seg.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===mode));
}
function set(m,{save=true,quiet=false}={}){
  m=m==='satellite'?'satellite':'map';
  if(save)try{if(m==='map')localStorage.removeItem(KEY);else localStorage.setItem(KEY,m);}catch(e){}
  if(m===mode){show();return;}
  if(at){at.ctl.abort();at=null;} // switched by hand during a tour: what was asked for shows at once
  mode=m;fails=0;okAt=0;since=Date.now();apply();show();
  if(!quiet&&typeof toast==='function')toast(m==='satellite'?'Satellite':'Map');
}
/* The close-in photos. A review of the live app (IMP-0063) found that "the map turns off the sharp satellite layer for the rest of the visit
   after 6 slow tiles, so the tour zooms into low-res imagery". Since 12 Dec 2026 it came back after 45 s, but it still went, with the sharp
   photos already on screen, and a photo that failed was never asked for again while the camera stood there. Since 24 Dec 2026 nothing
   turns it off, and the map gets these photos from here:
   - one that fails is asked for again, after 2, 10, 15 and then every 30 s, for as long as it is in view or wanted ahead of a stop. The
     server draws a photo when it is asked for one. On a bad evening (24 Dec) that took 10 to 22 s, and others were refused after 10 to
     40 s (504), a refusal its CDN then repeats for about 10 s; so a photo gets 45 s to arrive.
   - one request serves everybody who wants the photo. The last KEEP photos stay in memory, so one fetched ahead of a stop is there at once. */
const KEEP=96,CAP=45000,WAITS=[2,10,15,30];
const photos=new Map(); // address -> {want: how many are waiting, ctl, p, data}
const gone=()=>{const e=new Error('AbortError');e.name='AbortError';return e;};
// one try: {data}, {status} for a refusal, {} for no answer
async function once(url,signal,seen){
  const ctl=new AbortController(),stop=()=>ctl.abort(),t=setTimeout(stop,CAP);signal.addEventListener('abort',stop);
  try{const r=await fetch(url,{credentials:'same-origin',headers:{accept:'image/webp,*/*'},priority:seen?'high':'auto',signal:ctl.signal});
    return r.ok?{data:await r.arrayBuffer()}:{status:r.status};}
  catch(e){return {};}
  finally{clearTimeout(t);signal.removeEventListener('abort',stop);}
}
async function ask(url,signal,seen){
  for(let n=0;;n++){
    const r=await once(url,signal,seen);
    if(signal.aborted)throw gone();
    if(r.data)return r.data;
    if(r.status===404)throw Object.assign(new Error('No photo here'),{status:404}); // the map shows what is under it
    await new Promise(go=>{const end=()=>{clearTimeout(t);signal.removeEventListener('abort',end);go();},t=setTimeout(end,1000*WAITS[Math.min(n,WAITS.length-1)]);signal.addEventListener('abort',end);});
    if(signal.aborted)throw gone();
  }
}
/* The photo at an address, for as long as signal says it is wanted. When the last one waiting lets go, the request stops. */
function photo(url,signal,seen){
  let j=photos.get(url);
  if(!j){
    const mine=j={want:0,ctl:new AbortController(),data:null};photos.set(url,mine);
    const out=()=>{if(photos.get(url)===mine)photos.delete(url);};
    mine.p=ask(url,mine.ctl.signal,seen).then(d=>{mine.data=d;out();photos.set(url,mine);for(const [u,k] of photos){if(photos.size<=KEEP)break;if(k.data)photos.delete(u);}return d;},
      e=>{out();throw e;});
    mine.p.catch(()=>{});
  }
  if(j.data){photos.delete(url);photos.set(url,j);return j.p;} // the ones used last are kept longest
  j.want++;
  return new Promise((res,rej)=>{
    let open=true;const close=()=>{open=false;j.want--;signal.removeEventListener('abort',off);};
    const off=()=>{if(!open)return;close();if(!j.want&&!j.data){if(photos.get(url)===j)photos.delete(url);j.ctl.abort();}rej(gone());};
    j.p.then(d=>{if(open){close();res(d);}},e=>{if(open){close();rej(e);}});
    if(signal.aborted)off();else signal.addEventListener('abort',off);
  });
}
/* The map runs 16 image requests at once, 8 while it moves, and a photo it is waiting for keeps its place all that time, with the quick
   photo map queued behind it. So every photo waited for adds a place. */
const ROOM=Object.entries(maplibregl.config||{}).filter(([k])=>/^MAX_PARALLEL_IMAGE/.test(k));let waiting=0;
const room=d=>{waiting+=d;for(const [k,v] of ROOM)maplibregl.config[k]=v+waiting;};
maplibregl.addProtocol(PROTO,async(q,ctl)=>{
  const url=q.url.slice(PROTO.length+3),had=photos.get(url);
  if(had&&had.data)return {data:await photo(url,ctl.signal)};
  room(1);try{return {data:await photo(url,ctl.signal,true)};}finally{room(-1);}
});
/* Ammar's iPhone test, 4 Dec 2026: a tour from Ask NAVI flew into blurry photos, because a stop's photo tiles were first asked for when the
   camera got there. warm(xy) fetches the tiles a stop's camera draws first (tour_core.js stopTiles), from the same URLs the map builds:
   the close-in photos as above, the photo map's tiles into the browser's cache. With refreshExpiredTiles off the map loads those as an
   <img crossorigin=anonymous>: a CORS request with no cookies, as this fetch is, and the photo server sends no Vary, so both share one
   cache entry. Satellite only (Map has no photos), errors ignored.
   Review, 4 Dec 2026: o.bearing is the heading the stop will be seen at (stopTiles fetches the tiles on the camera's side); o.hi:false
   fetches the photo map only; nothing is fetched with the browser's Data Saver on. A URL asked for again while its fetch is still on
   its way gets that fetch's promise, so a tour waiting on stop 1 really waits for it (it used to end at once when the answer had
   already started the same tiles). The promise ends in true or null, never the tile's bytes, so the kept promises hold no tiles.
   Second review, 4 Dec 2026: a fetch that got no answer (the network dropped, or its 15 s ran out) is let go, so the next warm asks
   again; the answer's early warm failing used to leave stop 1 unfetched at the tap. Since 24 Dec 2026 so is one the server failed (5xx);
   only a place with no photo (404) is kept. */
const warmed=new Map(),WARM_MAX=800;
function warmOne(url){
  const had=warmed.get(url);if(had)return had;
  const ctl=typeof AbortController==='function'?new AbortController():null,t=ctl?setTimeout(()=>ctl.abort(),15000):0;
  // the body is read so the whole tile is stored
  const p=fetch(url,{credentials:'same-origin',headers:{accept:'image/webp,*/*'},signal:ctl?ctl.signal:undefined})
    .then(r=>r.ok?r.arrayBuffer().then(()=>true):r.status===404?false:null).catch(()=>null).then(v=>{clearTimeout(t);if(v===null&&warmed.get(url)===p)warmed.delete(url);return v?true:null;});
  warmed.set(url,p);if(warmed.size>WARM_MAX)warmed.delete(warmed.keys().next().value);
  return p;
}
/* The close-in photos of the last three calls are asked for, a minute at most: this stop's, the next one's and one more. A tour that has
   flown on leaves the older ones, so on a slow evening they do not stand in the way of the stop the camera is at. */
const AHEAD=3,WARM_FOR=60000,ahead=[];
function warm(xy,o={}){
  const none={base:Promise.resolve(),hi:Promise.resolve()},T=window.NAVI_TOUR;
  if(mode!=='satellite'||!T||!T.stopTiles||!T.tileUrl||typeof fetch!=='function'||!Array.isArray(xy))return none;
  if(typeof navigator!=='undefined'&&navigator.connection&&navigator.connection.saveData)return none;
  const tiles=T.stopTiles(+xy[0],+xy[1],{hi:o.hi!==false,bearing:o.bearing}),job=(src,get)=>Promise.all(tiles.filter(t=>t.src===src).map(get));
  const ctl=new AbortController();setTimeout(()=>ctl.abort(),WARM_FOR);
  const w={base:job('sat',t=>warmOne(T.tileUrl(USGS,t))),hi:job('sat-hi',t=>photo(T.tileUrl(PLUS,t),ctl.signal).then(()=>true,()=>null))};
  ahead.push(ctl);while(ahead.length>AHEAD)ahead.shift().abort(); // after the new ones are asked for: a photo both want goes on
  return w;
}
/* A stop of the tour never stands on a stretched photo (24 Dec 2026). The photo map ends at zoom 16, so at a stop (zoom 17) it is drawn
   four times too large and comes out soft until the close-in photos are in, and on a bad evening they are not in before the tour flies
   on. Until the ones round the stop are all there, the stop stands on the Map's own ground, which is always sharp; then the photo fades in.
   Quick photos show no change: the photo gives way only after HOLD, part way through the flight, and only close in (over). After a Stop
   the ground stays until the camera moves. Only on the tour (index.html nextStop, haltTour), and not once Satellite is switched by hand. */
const HOLD=500,over=(photo,ground)=>['interpolate',['linear'],['zoom'],15.9,photo,16.5,ground];
let at=null,plain=false; // the stop the tour is at, or flying to: {t, ctl, sharp}; plain: it stands on the Map's ground
function ground(){
  plain=!!at&&!at.sharp&&(plain||Date.now()-at.t>=HOLD);
  if(!added||mode!=='satellite')return;
  for(const l of LAYERS)if(map.getLayer(l.id))map.setPaintProperty(l.id,'raster-opacity',plain?over(1,0):1);
  // white names on a dark halo are for a photo: on white mode's ground they are dark on a white one
  const ink=plain&&LT();
  for(const id of [NAMES.id,'city-labels','metro-labels'])if(map.getLayer(id)){
    map.setPaintProperty(id,'text-color',ink?over(WHITE,'#111216'):WHITE);map.setPaintProperty(id,'text-halo-color',ink?over(HALO,WHITE):HALO);}
}
function stop(xy,o={}){
  const was=at,T=window.NAVI_TOUR,leave=()=>{was.ctl.abort();if(at===was){at=null;ground();}};
  if(!Array.isArray(xy)){if(was){if(plain)map.once('movestart',leave);else leave();}return;}
  if(mode!=='satellite'||!T||!T.stopTiles||!T.tileUrl)return;
  const s=at={t:Date.now(),ctl:new AbortController(),sharp:false};
  const near=T.stopTiles(+xy[0],+xy[1],{bearing:o.bearing}).filter(t=>t.src==='sat-hi'&&t.z>=17).map(t=>T.tileUrl(PLUS,t));
  s.sharp=near.every(u=>photos.has(u)&&!!photos.get(u).data);
  if(!s.sharp)Promise.all(near.map(u=>photo(u,s.ctl.signal,true))).then(()=>{s.sharp=true;if(s===at)ground();},()=>{});
  ground();setTimeout(ground,HOLD);
  if(was)was.ctl.abort(); // after the new ones are asked for: a photo both stops want goes on
}
/* The photos turn on by themselves once the first pins are drawn (or 5 s). A tour about to fly turns them on now, so their switch
   (it reloads the street and building tiles) happens before the flight and not during it. Resolves two frames later. */
let loadedOnce=false;
function start(){
  return new Promise(res=>{
    if(mode!=='satellite'||live||!loadedOnce){res();return;}
    try{init();}catch(e){console.error(e);}
    requestAnimationFrame(()=>requestAnimationFrame(()=>res()));
  });
}
window.NAVI_MAP={get:()=>mode,set:(m,o)=>set(m,o),warm:(xy,o)=>{try{return warm(xy,o||{});}catch(e){console.error(e);return {base:Promise.resolve(),hi:Promise.resolve()};}},start,stop:(xy,o)=>{try{stop(xy,o);}catch(e){console.error(e);}}};

/* Failure: a 404 is a place the imagery does not cover (outside the US past about z9), and the Map's ground shows there. Anything else
   (offline, a server error, a blocked request) counts. Eight failures with no tile arriving in Satellite brings the Map back for this
   visit, with a notice; the saved choice stays, so the next visit tries again. The close-in photos do not count: a failed one is asked
   for again (photo, above). */
let fails=0,okAt=0,since=Date.now();
map.on('error',e=>{
  if(!e||e.sourceId!=='sat')return;
  const st=e.error&&e.error.status;if(st===404)return;
  if(mode!=='satellite'||okAt>since)return;
  if(++fails>=8){set('map',{save:false,quiet:true});if(typeof toast==='function')toast('Satellite imagery is not loading right now, so this is the map.');}
});
map.on('sourcedata',e=>{if(e.sourceId==='sat'&&e.tile&&e.tile.state==='loaded')okAt=Date.now();});

function init(){if(live)return;live=true;apply();show();}
/* When the photos start: after the map's first full frame ('load'), since tiles added earlier hold it back, and with it the boot screen;
   then after the first pins are drawn (or 5 s), so on a phone the photos never queue in front of the pins. Map's ground shows until then. */
function afterLoad(){
  loadedOnce=true;const t=setTimeout(init,5000);
  const f=e=>{if(e.sourceId==='pinsrc'&&map.isSourceLoaded('pinsrc')&&map.querySourceFeatures('pinsrc').length){map.off('sourcedata',f);clearTimeout(t);requestAnimationFrame(()=>setTimeout(init,300));}};
  map.on('sourcedata',f);
}
if(typeof ready!=='undefined'&&ready)afterLoad();else map.once('load',afterLoad);
// a theme switch sets Map's paint again (mapTheme, registered before this); Satellite's values go back over it
window.addEventListener('navitheme',()=>{try{apply();}catch(e){console.error(e);}});

const btn=document.getElementById('satBtn');
if(btn)btn.addEventListener('click',()=>set(mode==='satellite'?'map':'satellite'));
const seg=document.getElementById('pfMap');
if(seg)seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;set(b.dataset.v,{quiet:true});});
show();
})();
