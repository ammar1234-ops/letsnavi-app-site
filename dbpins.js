/* Database pins (Ammar, 23 Nov 2026: "show database places as pins when zoomed in close"; 26 Nov: from the city view in). The map also draws the
   searchable database places near the view that are not curated pins, as a small quiet badge with no name, under the curated pins.
   Tapping one opens the normal listing card.
   Where they come from: the place heat feed, GET /api/explore/heatmap, asked once per z16 map tile (a circle round the tile, cut back to
   the tile), the strongest 250 places in each. The answer is cached at the edge for every viewer. A tile that hits 250 is split into its
   z17 quarters closer in, and those into z18. Details on a tap come from the shared helper (dbpins_core.js placeMore), which asks only
   GET /api/places/{id}/profile, never the bare /api/places/{id} that counts an open for the paid fill.
   Loads only in a city, at zoom 16 or closer, never during a tour, within a range round the centre (so a tilt does not ask for the
   horizon), at most 6 at a time and 600 a session. Off with ?dbpins=0 (a parameter the page keeps, index.html) or window.NAVI_DBPINS_OFF:
   then this file does nothing at all, so search, NAVI and the tour behave exactly as before it. A failure changes nothing on screen.
   These places never feed the heat, the spires, the chip counts, List View, NAVI or the brain: those read NAVI_PLACES only. */
(function(){
'use strict';
const C=window.NAVI_DBCORE;if(!C||typeof map==='undefined')return;
// 26 Nov 2026 (Ammar: "All pins should show on the map at all times only governed by a per screen limitor"): the database places
// load and show from the city view in, not only from zoom 16.4. The tile grid follows the zoom (gridZ), so a wide view asks for a few
// big tiles, each still the strongest 250, and the only limit on screen is the per-screen cap (screenCap).
const LOAD_ZOOM=10,SHOW_ZOOM=10,CLOSE_ZOOM=16.4,GRID_Z=16,SETTLE=300,MAX_WAIT=900,IN_FLIGHT=6,MAX_TILES=80,TTL=10*60e3,SESSION_CAP=3000;
// one step finer than the view, so a tile's strongest 250 reach past the curated places into the rest of the city
const gridZ=z=>Math.max(10,Math.min(GRID_Z,Math.floor(z)+1));
// how far round the centre pins load: the close-in range from 16.4, and out from there twice as far with each zoom step, up to 120 km
const rangeFor=z=>z>=CLOSE_ZOOM?C.rangeKm(z):Math.min(120,1.5*0.75*Math.pow(2,CLOSE_ZOOM-z));
const OPACITY=0.72,BADGE=22,TAP_WAIT=900,PROTECT_MS=10e3,CLIENT='atlas-pins-1';
// Quiet beside the curated pins: at most screenCap() in view (the strongest), at least 10 px between two badges, and a tap within 22 px of a
// badge's centre (a 44 px target) takes the nearest one, so a thumb neither misses nor opens the neighbour.
// The per-screen limiter: one badge for every 3,000 square px of map, between 40 and 160 (about 110 on a phone).
const PAD=5,HIT=22,WALL=1.5;
const screenCap=()=>{const cv=map.getCanvas();return Math.max(40,Math.min(160,Math.round(cv.clientWidth*cv.clientHeight/3000)));};
const BEHIND=['pins3d','pin-names','events-pins','metro-stations','plan-stop'];
const EMPTY={type:'FeatureCollection',features:[]};
const OFF=!!window.NAVI_DBPINS_OFF||/[?&]dbpins=0(?:&|$)/.test(location.search);
if(OFF)return;

const reg=new Map(),pos=new Map(),gone=new Set(),ext=new Set(); // id -> the place object; id -> [lng, lat]; ids search or NAVI put in
const tiles=C.lru(MAX_TILES,TTL);                  // 'm/z/x/y' -> {m, ids, raw, capped}
const flying=new Map(),retry=new Map(),protect=new Map();
let queue=[],requests=0,disabled=false,pauseUntil=0,held=null,tapTok=0,cardP=null,city=null,ix=null,ixFor=null,lastEmpty=true,shown=0;
const ids=new Map(),dupe=new Map(),made=new Set();
const touring=()=>document.body.classList.contains('touring');
const active=()=>!disabled&&ready&&mode==='city'&&!!current&&!!map.getSource('dbplaces');
const keyOf=(m,z,x,y)=>`${m}/${z}/${x}/${y}`;

/* ---- the shared place object */
function put(p,xy){
  if(!p||!p.id)return p;
  const e=reg.get(p.id);
  if(!e){
    p.kind='dbplace';p.pid='db:'+p.id;if(!p._d)p._d={};if(p.w==null)p.w=0;if(p.r==null)p.r=0;if(p.ra==null)p.ra=0;if(p.lc==null)p.lc='';
    if(!p.k)p.k=typeof kindOfPlace==='function'?kindOfPlace(p):'unknown';
    reg.set(p.id,p);if(xy&&!pos.has(p.id))pos.set(p.id,[+xy[0],+xy[1]]);return p;
  }
  if(e!==p){
    // fill what the known object lacks; never overwrite what it has (a profile may already have landed)
    for(const k of Object.keys(p)){
      if(k==='_d'){for(const [dk,dv] of Object.entries(p._d||{})){const cur=e._d[dk];if(cur==null||cur===''||cur===0||(Array.isArray(cur)&&!cur.length))e._d[dk]=dv;}continue;}
      if(k==='pid'||k==='kind')continue;
      const cur=e[k];if(cur==null||cur===''||cur===0)e[k]=p[k];
    }
  }
  if(xy&&!pos.has(p.id))pos.set(p.id,[+xy[0],+xy[1]]);
  return e;
}
C.onGone=id=>{gone.add(id);reg.delete(id);pos.delete(id);if(held===id)held=null;render();};
/* The places no cached tile lists any more are let go (a search hit, a NAVI stop, the held place and the open card stay), so a long
   visit keeps at most the 80 tiles' places. */
let pTimer=0;
function prune(){
  if(pTimer)return;
  pTimer=setTimeout(()=>{pTimer=0;
    const keep=new Set(ext);if(held)keep.add(held);if(cardP&&cardP.id)keep.add(cardP.id);
    for(const t of tiles.values())for(const id of t.ids)keep.add(id);
    for(const id of reg.keys())if(!keep.has(id)){reg.delete(id);pos.delete(id);dupe.delete(id);}
    const now=Date.now();for(const [k,until] of protect)if(until<=now)protect.delete(k);
  },2000);
}

/* ---- the curated places' ids, so a database place the map already draws is left out */
function idsFor(m){
  // the URL comes from index.html (detailsIdUrl), where the release step puts the commit id in for __V__ as on every other data URL
  if(!ids.has(m))ids.set(m,fetch(typeof detailsIdUrl==='function'?detailsIdUrl(m):`details/id/${m}.json`).then(r=>r.ok?r.json():{}).then(j=>j&&typeof j==='object'&&!Array.isArray(j)?j:{}).catch(()=>({})));
  return ids.get(m);
}
function index(m){
  if(ixFor===m&&ix)return ix;
  // the city's curated places may not be loaded yet (per-city data, index.html placesFor): wait for them, or every curated place in a
  // city other than the start city would be drawn again as a database pin. placesFor never rejects; if data.js could not come, the
  // index is made from what is loaded and 'navi:places' makes it again once the rest arrives.
  if(ixFor!==m){ixFor=m;ix=null;dupe.clear();
    Promise.all([idsFor(m),typeof placesFor==='function'?placesFor(m):true]).then(([j])=>{if(ixFor!==m)return;ix=C.curatedIndex(window.NAVI_PLACES.features,m,j,typeof fold==='function'?fold:undefined);dupe.clear();render();});}
  return null;
}
window.addEventListener('navi:places',()=>{ixFor=null;ix=null;dupe.clear();render();});
// a city's extra places (index.html moreFor) come after its first ones: the index is made again, or each would get a database pin too
window.addEventListener('navi:more',e=>{const c=e.detail&&e.detail.cities;if(c&&ixFor&&!c.includes(ixFor))return;ixFor=null;ix=null;dupe.clear();render();});
function curated(p,xy){
  let v=dupe.get(p.id);if(v==null){v=C.isCurated(ix,{id:p.id,title:p.n,longitude:xy[0],latitude:xy[1]});dupe.set(p.id,v);}return v;
}

/* ---- loading */
function viewBox(pad){
  const b=map.getBounds(),w=b.getWest(),e=b.getEast(),s=b.getSouth(),n=b.getNorth(),dx=(e-w)*pad,dy=(n-s)*pad;
  return {w:w-dx,e:e+dx,s:s-dy,n:n+dy};
}
/* The tiles a view needs at zoom z: the z16 grid in range, and the quarters of any capped tile closer in. */
function needed(m,z,c,view){
  const g=gridZ(z),R=rangeFor(z),out=C.tilesFor(g,c,R,view);
  for(let zz=g+1;zz<=18&&z>=zz;zz++){
    for(const t of C.tilesFor(zz,c,R,view)){
      const parent=tiles.get(keyOf(m,zz-1,t.x>>1,t.y>>1));if(parent&&parent.capped)out.push(t);
    }
  }
  return out;
}
function enqueue(m,list,prot){
  const now=Date.now();
  for(const t of list){
    const k=keyOf(m,t.z,t.x,t.y);if(prot)protect.set(k,now+PROTECT_MS);
    if(tiles.fresh(k)){tiles.get(k);continue;} // a tile still wanted is the most recently used
    if(flying.has(k)||queue.some(q=>q.k===k))continue;
    const rt=retry.get(k);if(rt&&(rt.n>3||now<rt.at))continue;
    queue.push({k,m,z:t.z,x:t.x,y:t.y});
  }
}
function cityChanged(){
  if(city===current)return;city=current;
  // another city's tiles are let go; this city's, asked for by the flight that brought us here, are kept
  for(const [k,f] of flying)if(f.m!==current){f.ctl.abort();flying.delete(k);}
  queue=queue.filter(q=>q.m===current);prune();
}
function load(){
  if(!active()||touring())return;cityChanged();
  const z=map.getZoom();if(z<LOAD_ZOOM)return;
  const m=current,c=map.getCenter(),list=needed(m,z,[c.lng,c.lat],viewBox(0.15)),want=new Set(list.map(t=>keyOf(m,t.z,t.x,t.y))),now=Date.now();
  index(m);
  // a tile that left the range is not waited for, unless a flight asked for it a moment ago
  for(const [k,f] of flying)if(!want.has(k)&&!((protect.get(k)||0)>now)){f.ctl.abort();flying.delete(k);}
  queue=queue.filter(q=>want.has(q.k)||(protect.get(q.k)||0)>now);
  enqueue(m,list,false);pump();
}
function pump(){
  while(flying.size<IN_FLIGHT&&queue.length&&!disabled){
    if(requests>=SESSION_CAP){queue=[];return;}
    const wait=pauseUntil-Date.now();if(wait>0){setTimeout(pump,wait+10);return;}
    fetchTile(queue.shift());
  }
}
function backoff(t){
  const r=retry.get(t.k)||{n:0},d=[2e3,8e3,30e3][r.n];r.n++;r.at=Date.now()+(d||0);retry.set(t.k,r);
  if(d)setTimeout(()=>{if(current===t.m)load();},d+20);
}
let warned=false;
function stop(why){disabled=true;queue=[];for(const f of flying.values())f.ctl.abort();flying.clear();if(!warned){warned=true;console.warn('Database pins are off for this visit: '+why);}render();}
function fetchTile(t){
  requests++;const ctl=new AbortController();flying.set(t.k,{ctl,m:t.m});
  fetch(C.heatUrl(t.m,t.z,t.x,t.y),{signal:ctl.signal,headers:{'x-navi-client':CLIENT}}).then(async r=>{
    if(r.status===429){pauseUntil=Date.now()+60e3;retry.set(t.k,{n:0,at:pauseUntil});setTimeout(load,60e3+20);return;}
    if(r.status>=500){backoff(t);return;}
    if(!r.ok){stop('the place feed answered '+r.status);return;}
    // an abort or a dropped line while the body is still coming throws here and is handled below like any other (never stop())
    const text=await r.text();let j=null;try{j=JSON.parse(text);}catch(e){}
    // the catch-all route can answer with a page, not the feed
    if(!j||!Array.isArray(j.points)){stop('the place feed did not answer with points');return;}
    retry.delete(t.k);
    const cut=C.clipPoints(t.z,t.x,t.y,j.points),list=[];
    for(const pt of cut.pts){
      if(gone.has(pt.id))continue;
      const p=put(C.placeOf(pt,t.m,typeof kindOfPlace==='function'?kindOfPlace:null),[+pt.longitude,+pt.latitude]);
      p.w=+pt.weight||p.w||0;list.push(pt.id);
    }
    tiles.set(t.k,{k:t.k,m:t.m,z:t.z,ids:list,raw:cut.raw,capped:cut.capped});prune();
    if(cut.capped&&t.z<18)load();
    render();
  }).catch(e=>{if(e&&e.name==='AbortError')return;backoff(t);}).finally(()=>{if(flying.get(t.k)&&flying.get(t.k).ctl===ctl)flying.delete(t.k);pump();});
}
/* A flight that lands close in asks for its tiles as it starts, so the pins are there when the camera stops. */
function prefetch(xy,z,m){
  m=m||(mode==='city'?current:null);
  if(disabled||!ready||!m||!xy||touring())return;
  if(m===current)cityChanged();
  idsFor(m);
  const zz=Math.max(SHOW_ZOOM,z||CLOSE_ZOOM);
  enqueue(m,C.tilesFor(gridZ(zz),[+xy[0],+xy[1]],rangeFor(zz),null),true);pump();
}
window.addEventListener('online',()=>{retry.clear();load();});

/* ---- drawing */
function badge(kind){
  const D=NAVI_PINS.draw,M=1,[cv,c]=D.canvas(BADGE+2*M,BADGE+2*M);
  // The same body as the big pins (NAVI_PINS.draw.skin: black on the dark map and over Satellite, white on the light map, the glyph in
  // the kind's colour), lit from the top left on a 1.5 pt wall in the same square, so the image, its place
  // and its tap area are the size they were. Quieter than a curated pin: a smaller glyph (10 pt, was 12), and the whole layer at 72%
  // (OPACITY), as before.
  const S=D.skin(kind),T=BADGE-WALL;
  D.rr(c,M,M,BADGE,BADGE,7);c.fillStyle=S.sideR;c.fill();
  D.bevel(c,M,M,BADGE,T,7,S.face,false,1.4,S.fade);
  D.rr(c,M+0.5,M+0.5,BADGE-1,T-1,6.5);c.lineWidth=1;c.strokeStyle=S.rim;c.stroke();
  D.glyph(c,kind,M+BADGE/2,M+T/2,10,S.tone(kind),S.halo);
  return {img:c.getImageData(0,0,cv.width,cv.height),PR:D.PR};
}
function ensure(kind){
  const id='nd-'+kind;if(map.hasImage(id))return true;
  if(!iconFonts||!window.NAVI_PINS||!NAVI_PINS.draw)return false;
  const b=badge(kind);map.addImage(id,b.img,{pixelRatio:b.PR});made.add(id);return true;
}
map.on('styleimagemissing',e=>{if(/^nd-/.test(e.id)&&iconFonts)ensure(e.id.slice(3));});
const redrawAll=()=>{
  for(const id of made){if(!map.hasImage(id))continue;const b=badge(id.slice(3));try{map.updateImage(id,b.img);}catch(err){map.removeImage(id);map.addImage(id,b.img,{pixelRatio:b.PR});}}
  render();
};
window.addEventListener('navitheme',redrawAll);
// Map or Satellite (satellite.js): the light map's white body turns black over the photos, as on the big pins
let lastMode=null;
window.addEventListener('navimapmode',()=>{const m=window.NAVI_PINS&&NAVI_PINS.draw&&NAVI_PINS.draw.mode?NAVI_PINS.draw.mode():null;if(m&&m!==lastMode){lastMode=m;redrawAll();}});
/* The map's own controls, so a quiet pin never peeks through the search bar, the chat bar or a button. */
const CONTROLS='.topbar,#wxChip,#metroBtn,#filterBtn,.mapctl,#askbar,.legend,#tourResume,.tabs,#naviBack';
let restingControls=[];
function controls(){
  if('kbon' in document.documentElement.dataset)return restingControls; // the chat bar is up over the keyboard (keyboard.js): no pin moves for that
  const out=[];
  for(const el of document.querySelectorAll(CONTROLS)){
    const st=getComputedStyle(el);if(st.display==='none'||st.visibility==='hidden'||+st.opacity===0)continue;
    const b=el.getBoundingClientRect();if(b.width&&b.height)out.push([b.left,b.top,b.right,b.bottom]);
  }
  return restingControls=out;
}
const over=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
/* What the layer itself would leave out (two badges closer than their size and PAD), so the cap counts only pins that show. */
function thin(feats,half){
  const boxes=[],out=[],cap=screenCap();
  for(const f of feats){
    if(out.length>=cap)break;
    const s=map.project(f.geometry.coordinates),b=[s.x-half,s.y-half,s.x+half,s.y+half];if(boxes.some(r=>over(r,b)))continue;boxes.push(b);out.push(f);
  }
  return out;
}
const sizeAt=z=>z<=16.4?0.8:z>=17.5?1:0.8+0.2*(z-16.4)/1.1;
let rTimer=0,rLast=0;
/* One pass, at most every 120 ms: the places in range and view, filtered, clear of the curated pins and names, strongest first. */
function render(){
  if(rTimer)return;const wait=Math.max(0,120-(performance.now()-rLast));
  rTimer=setTimeout(()=>{rTimer=0;rLast=performance.now();try{draw();}catch(e){console.error(e);}},wait);
}
function draw(){
  const src=map.getSource('dbplaces');if(!src)return;
  const z=map.getZoom();
  if(!active()||z<SHOW_ZOOM){if(!lastEmpty){src.setData(EMPTY);lastEmpty=true;shown=0;}return;}
  if(!iconFonts){fontsReady.then(render);return;}
  cityChanged();
  const m=current;if(!index(m))return;
  const c=map.getCenter(),at=[c.lng,c.lat],R=rangeFor(z),view=viewBox(0.05),W=map.getCanvas().clientWidth,H=map.getCanvas().clientHeight;
  const half=BADGE*sizeAt(z)/2+PAD,taken=[...(window.NAVI_PINS&&NAVI_PINS.taken?NAVI_PINS.taken():[]),...controls()];
  const all=picked.size>=cats.length,known=new Set(cats),seen=new Set(),pts=[];
  const kx=111.32*Math.cos(at[1]*Math.PI/180);
  for(const t of needed(m,z,at,view)){
    const tile=tiles.get(keyOf(m,t.z,t.x,t.y));if(!tile)continue; // get, not peek: a tile in view is never the one let go
    for(const id of tile.ids){
      if(seen.has(id))continue;seen.add(id);
      const p=reg.get(id),xy=pos.get(id);if(!p||!xy||id===held)continue;
      if(xy[0]<view.w||xy[0]>view.e||xy[1]<view.s||xy[1]>view.n)continue;
      if(Math.hypot((xy[0]-at[0])*kx,(xy[1]-at[1])*110.57)>R)continue;
      // a category with a chip shows when picked; one with no chip only when every chip is
      if(!(picked.has(p.c)||(!known.has(p.c)&&all)))continue;
      if(window.NAVI_OPEN_NOW)continue; // Open now: these pins carry no hours until their profile opens, so they wait
      if(curated(p,xy))continue;
      const s=map.project(xy);if(s.x<-half||s.y<-half||s.x>W+half||s.y>H+half)continue;
      const box=[s.x-half,s.y-half,s.x+half,s.y+half];if(taken.some(r=>over(r,box)))continue;
      pts.push({p,xy});
    }
  }
  pts.sort((a,b)=>b.p.w-a.p.w);
  let feats=pts.map(({p,xy})=>({type:'Feature',geometry:{type:'Point',coordinates:xy},properties:{id:p.id,pid:p.pid,img:'nd-'+p.k,sk:-p.w,c:p.c}}));
  // 26 Nov 2026: a building in front no longer hides a database pin (it hid most of them on the tilted city view); the per-screen cap
  // below is the only limit
  // the layer places the strongest first and drops what would crowd them; of what is left, the strongest screenCap() are drawn
  feats=thin(feats,half);
  // the held place (tapped, or picked from search) always shows
  const hp=held&&reg.get(held),hxy=held&&pos.get(held);
  if(hp&&hxy&&hp.m===m)feats.push({type:'Feature',geometry:{type:'Point',coordinates:hxy},properties:{id:hp.id,pid:hp.pid,img:'nd-'+hp.k,sk:-1e9,c:hp.c}});
  feats=feats.filter(f=>ensure(f.properties.img.slice(3)));
  src.setData({type:'FeatureCollection',features:feats});lastEmpty=!feats.length;shown=feats.length;
}

/* ---- the layer, the tap, and the hooks into the page */
function setup(){
  if(map.getSource('dbplaces'))return;
  map.addSource('dbplaces',{type:'geojson',data:EMPTY});
  // under the curated pins, their names and the events, above the buildings
  map.addLayer({id:'pins-db',type:'symbol',source:'dbplaces',minzoom:SHOW_ZOOM,layout:{'icon-image':['get','img'],'icon-anchor':'center',
    'icon-size':['interpolate',['linear'],['zoom'],SHOW_ZOOM,0.8,CLOSE_ZOOM,0.8,17.5,1],'icon-allow-overlap':false,'icon-ignore-placement':false,'icon-padding':PAD,
    'symbol-sort-key':['get','sk'],'icon-pitch-alignment':'viewport','icon-rotation-alignment':'viewport'},paint:{'icon-opacity':OPACITY}},map.getLayer('pin-glow')?'pin-glow':undefined);
  // the whole map listens, so a tap near a badge (within HIT px of its centre) counts; the nearest badge wins
  map.on('click',e=>{
    if(!map.getLayer('pins-db')||map.getZoom()<SHOW_ZOOM||!active())return;
    const under=BEHIND.filter(id=>map.getLayer(id));
    if(under.length&&map.queryRenderedFeatures(e.point,{layers:under}).length)return;
    if(performance.now()-cardAt<50)return; // another layer opened a card for this very tap
    const {x,y}=e.point;let best=null,bd=HIT;
    for(const f of map.queryRenderedFeatures([[x-HIT,y-HIT],[x+HIT,y+HIT]],{layers:['pins-db']})){
      const xy=pos.get(f.properties.id);if(!xy)continue;const s=map.project(xy),d=Math.hypot(s.x-x,s.y-y);if(d<=bd){bd=d;best=f;}
    }
    const p=best&&reg.get(best.properties.id),xy=best&&pos.get(best.properties.id);if(!p||!xy)return;
    if(typeof pinsAway==='function'&&pinsAway(e,p.pid))return; // Metro mode: the pins are in shadow, the tap is the line's
    hold(p.id);focusOn(p,xy);const tok=++tapTok;
    // the card opens with what the profile gives in 0.9 s; what lands later fills that same card in (refreshListing), unless another
    // card, a search hit or a close came first (each moves tapTok on)
    let opened=false;const more=C.placeMore(p);
    Promise.race([more,new Promise(r=>setTimeout(r,TAP_WAIT))]).then(()=>{if(tok!==tapTok)return;opened=true;cardP=p;_showCard(p,xy);});
    more.then(()=>{if(tok===tapTok&&opened&&cardP===p&&typeof refreshListing==='function')setTimeout(()=>{if(tok===tapTok)refreshListing(p);},0);});
  });
  map.on('mouseenter','pins-db',()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave','pins-db',()=>map.getCanvas().style.cursor='');
  // Metro was pressed before this layer was there: it joins the others in shadow
  if(typeof metroOn!=='undefined'&&metroOn&&!focusSaved)focusPins(null);
}
function hold(id){held=id||null;render();}
// a stop of the tour lets its pin go when the tour leaves it, unless another is held by then (index.html dropStop)
function drop(id){if(held===id)hold(null);}
const _unfocus=unfocus;
unfocus=function(){held=null;tapTok++;cardP=null;render();return _unfocus.apply(this,arguments);};
window.unfocus=unfocus;
/* Any other card (a curated pin, an event, a name, a search hit, NAVI) moves the tap token on, so a database tap still waiting for its
   profile never opens over it. */
let cardAt=-1e9;
const _showCard=showCard;
showCard=function(p){tapTok++;cardAt=performance.now();cardP=p&&p.kind==='dbplace'?p:null;return _showCard.apply(this,arguments);};
/* A database place lights only when its pin is the held one on screen: a tapped one, or a stop of the tour (index.html lightStop). One with
   no pin to light leaves the map at full strength, as it always did. */
const _focusPins=focusPins;
focusPins=function(pid,listing){
  if(typeof pid==='string'&&pid.startsWith('db:')&&pid.slice(3)!==held)pid=null;
  return _focusPins.call(this,pid,listing);
};
const _flyFlat=flyFlat;
flyFlat=function(o){try{if(o&&o.center&&o.zoom>=SHOW_ZOOM)prefetch(o.center,o.zoom);}catch(e){}return _flyFlat.apply(this,arguments);};
let sTimer=0,sFirst=0;
/* The map settles 300 ms before tiles are asked for; a camera that never rests (the slow orbit) is still served every 0.9 s. */
function settle(){
  const now=performance.now();if(!sTimer)sFirst=now;clearTimeout(sTimer);
  sTimer=setTimeout(()=>{sTimer=0;load();render();},now-sFirst>MAX_WAIT?0:SETTLE);
}
window.addEventListener('navi:pins',render);
// a quiet pin as the map draws it, for the map key in Filter (index.html)
function sample(kind){
  if(!window.NAVI_PINS||!NAVI_PINS.draw)return null;
  const b=badge(kind),cv=document.createElement('canvas');cv.width=b.img.width;cv.height=b.img.height;cv.getContext('2d').putImageData(b.img,0,0);
  return {url:cv.toDataURL(),w:b.img.width/b.PR,h:b.img.height/b.PR,opacity:OPACITY};
}
window.NAVI_DBPINS={get:id=>reg.get(String(id).replace(/^db:/,'')),sample,put:(p,xy)=>{const e=put(p,xy);if(e&&e.id)ext.add(e.id);return e;},prefetch,hold,drop,refresh:()=>{load();render();},opacity:OPACITY,
  stats:()=>{const t=tiles.values();return {requests,flying:flying.size,queued:queue.length,tiles:t.length,places:reg.size,listed:new Set(t.flatMap(x=>x.ids)).size,kept:ext.size,capped:t.filter(x=>x.capped).map(x=>x.k),byZoom:t.reduce((o,x)=>(o[x.z]=(o[x.z]||0)+1,o),{}),shown,disabled};}};
const go=()=>{setup();map.on('moveend',settle);settle();};
ready?go():map.once('load',()=>setTimeout(go,0));
})();
