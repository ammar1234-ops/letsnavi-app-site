/* Pure helpers for the tour and Plan my day (no map, no page): the spending limit, the view a tour ends on, and what NAVI's filter
   note says. index.html uses them through window.NAVI_TOUR; tools/tour_core.test.mjs checks them in node. */
(function(root){
  /* Plan my day's spending limit, per person, for the whole day (critic review, 24 Nov 2026: "$30" and "$70" were both stored as 2, so
     $30 gave the $70 plan). Each option is now its own dollar amount. Plans saved before kept a price level (1 to 4); those still read. */
  const LEGACY={1:30,2:70,3:120,4:Infinity};
  function spendCap(v){
    const n=Number(v);
    if(!isFinite(n)||n<=0)return Infinity; // "No limit"
    if(n<=4)return LEGACY[Math.round(n)]||Infinity;
    return n;
  }
  /* What a stop costs one person, estimated from the place's price level ($ to $$$$); an event uses its own price. Unknown is 0: a park,
     a free show, a place with no price listed. */
  const LEVEL_COST={1:15,2:30,3:55,4:95};
  function stopCost(o){
    if(!o)return 0;
    if(typeof o.price==='number'&&isFinite(o.price))return Math.max(0,o.price);
    return LEVEL_COST[o.pl]||0;
  }
  /* A stop fits when the day's spend with it stays within the limit. */
  function fits(spent,cost,cap){return spent+cost<=cap;}

  /* The view a tour ends on. The tour's own camera is low and steep between the buildings, where a card opened on a place stands too
     (zoom 17, pitch 62; until 24 Dec 2026 the tour's was 17.3 and 72). A home saved there, or far from the city (saved mid-flight), or
     missing, is not a view to go back to: the city's own opening view is used instead (critic review, 24 Nov 2026: after a tour the
     camera stayed inside a building). */
  function km(a,b){
    const R=6371,r=x=>x*Math.PI/180,dLat=r(b[1]-a[1]),dLng=r(b[0]-a[0]);
    const h=Math.sin(dLat/2)**2+Math.cos(r(a[1]))*Math.cos(r(b[1]))*Math.sin(dLng/2)**2;
    return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));
  }
  const ll=c=>Array.isArray(c)?c:c&&typeof c.lng==='number'?[c.lng,c.lat]:null;
  function homeOk(home,city){
    if(!home||!ll(home.center)||!isFinite(home.zoom)||!isFinite(home.pitch))return false;
    if(home.zoom>=16.5&&home.pitch>=58)return false; // a tour stop or a place's close-up
    if(home.pitch>65)return false;
    if(city&&ll(city.center)){
      if(home.zoom<9)return false;                         // a globe or a frame from the middle of a flight
      if(km(ll(home.center),ll(city.center))>45)return false; // somewhere else
    }
    return true;
  }
  function endView(home,city){
    const v=homeOk(home,city)?home:city;
    if(!v)return null;
    return {center:ll(v.center),zoom:v.zoom,pitch:v.pitch,bearing:v.bearing||0};
  }

  /* NAVI narrowed the map to some kinds of place: the note that says so, and which kinds. Nothing when every kind is shown. */
  function narrowNote(picked,all){
    const on=all.filter(c=>picked.includes(c));
    if(!all.length||on.length>=all.length)return null;
    const names=on.length<=2?on.join(' and '):`${on.slice(0,2).join(', ')} and ${on.length-2} more`;
    return {count:on.length,text:on.length?`NAVI is showing only ${names}.`:'NAVI is showing no places.'};
  }

  /* How many stops of a tour were seen when it ended: all of them at its natural end, up to the one on show when it was ended early. */
  function seenStops(at,total,natural){
    if(natural)return total;
    return Math.max(1,Math.min(total,(at|0)+1));
  }

  /* The camera circles a stop once that stop's map has finished drawing, or once this long has passed.
     The page polls tiles: the map's idle event does not fire, because the event pings repaint every frame. */
  const DRAW_WAIT_MS=4000;
  function orbitReady(tilesLoaded,waitedMs){
    return !!tilesLoaded||(waitedMs|0)>=DRAW_WAIT_MS;
  }

  /* The city a place card names, from that place's own market. "austin-tx" is Austin. An empty market is no city:
     the last map label is not a stand-in, because at a close zoom it stays on the city the camera just left. */
  function cardCity(market){
    const name=String(market||'').replace(/-[a-z]{2}$/,'').replace(/-/g,' ').trim();
    if(!name)return '';
    return name.replace(/\b\w/g,c=>c.toUpperCase());
  }

  /* Ammar's iPhone test, 4 Dec 2026: a tour started from Ask NAVI before Explore was used flew into blurry satellite that stuttered.
     The close-in photos (sat-hi) are drawn on request and a stop nobody has viewed lately takes 6 to 14 s; nothing asked for them before
     the camera got there, and the map asks slowly while it moves. Now each stop's photo tiles are fetched ahead (satellite.js warm) and
     the tour waits for the city to land and the first stop's photos, at most TOUR_WARM_MS. WARM_MIN_MS is the NAVI page's slide down. */
  const TOUR_WARM_MS=2500,WARM_MIN_MS=420;
  // The tile a point is in, as MapLibre counts tiles (MercatorCoordinate: x from the antimeridian, y from the top).
  function tileXY(lng,lat,z){
    const n=2**z,mx=(180+lng)/360,my=(180-(180/Math.PI)*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360)))/360;
    return {z,x:((Math.floor(mx*n)%n)+n)%n,y:Math.max(0,Math.min(n-1,Math.floor(my*n)))};
  }
  // A tile's box in EPSG:3857, copied from MapLibre 5.8.0's getTileBBox and getMercCoords, so a URL here is MapLibre's to the byte
  // and the browser's cache serves the map the copy fetched ahead.
  function mercCoords(x,y,z){
    const resolution=(2*Math.PI*6378137/256)/Math.pow(2,z);
    return [x*resolution-2*Math.PI*6378137/2.0,y*resolution-2*Math.PI*6378137/2.0];
  }
  function tileBBox(x,y,z){
    y=(Math.pow(2,z)-y-1);
    const min=mercCoords(x*256,y*256,z),max=mercCoords((x+1)*256,(y+1)*256,z);
    return min[0]+','+min[1]+','+max[0]+','+max[1];
  }
  // A tile's URL from a source's template, filled the way MapLibre fills it.
  function tileUrl(tpl,t){
    return String(tpl).replace(/{z}/g,String(t.z)).replace(/{x}/g,String(t.x)).replace(/{y}/g,String(t.y))
      .replace(/{bbox-epsg-3857}/g,tileBBox(t.x,t.y,t.z));
  }
  /* The tiles a stop's camera (zoom 17, pitch 62, bearing o.bearing, the tour's padding) draws. Ammar's iPhone test, 4 Dec 2026,
     review: tilted, MapLibre 5.8 picks a zoom per tile, so the close-in photos (sat-hi, 512 px tiles) between the camera and the stop are
     z18 and the stop and just past it z17; a 3x3 round the stop fetched none of the z18 tiles and most of its ring was never drawn. Each
     row is [source, zoom, nearest and farthest tile centre along the view in tiles (- towards the camera), half width in tiles], measured
     with MapLibre 5.8.0 at 390x844 over 120 stops and headings: 96% of the sat z16 and sat-hi z17/z18 tiles it draws and over 90% of the
     far sat-hi z15/z16, about 28 tiles (10 sat, 18 sat-hi); measured again on 24 Dec 2026, when the tour's camera moved to where a tapped
     pin is seen from. The far photo map (sat z15 and out) is left to the map: it is quick (about 0.3 s). Nearest tile first in each row;
     x wraps at the antimeridian, no tile twice; hi:false leaves sat-hi out; no bearing is north. */
  const STOP_TILES=[['sat',16,-1.1,3.5,1.15],['sat-hi',18,-2.8,-0.6,1.35],['sat-hi',17,-0.7,1.6,1.25],['sat-hi',16,0.4,2.3,1.15],['sat-hi',15,0.9,1.9,0.95]];
  function stopTiles(lng,lat,o={}){
    const out=[],seen=new Set();if(!isFinite(lng)||!isFinite(lat))return out;
    lat=Math.max(-85.05,Math.min(85.05,lat));
    // ahead on screen, in tile units (x east, y south), and to the right of it
    const b=(isFinite(o.bearing)?+o.bearing:0)*Math.PI/180,ax=Math.sin(b),ay=-Math.cos(b);
    for(const [src,z,f0,f1,w] of STOP_TILES){
      if(src==='sat-hi'&&o.hi===false)continue;
      const n=2**z,fx=(180+lng)/360*n,fy=(180-(180/Math.PI)*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360)))/360*n,row=[];
      for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
        const x=Math.floor(fx)+dx,y=Math.floor(fy)+dy,vx=x+0.5-fx,vy=y+0.5-fy,f=vx*ax+vy*ay,s=Math.abs(-vx*ay+vy*ax);
        if(y<0||y>=n||f<f0||f>f1||s>w)continue;
        row.push([vx*vx+vy*vy,((x%n)+n)%n,y]);
      }
      row.sort((p,q)=>p[0]-q[0]);
      for(const [,x,y] of row){const key=src+'/'+z+'/'+x+'/'+y;if(seen.has(key))continue;seen.add(key);out.push({src,z,x,y});}
    }
    return out;
  }
  /* The bearing the next stop is seen at, from this stop's landing bearing: the slow orbit turns the camera up to 70 degrees while
     the stop is on show and the next flight adds 40 (index.html nextStop and tourCenter). */
  const NEXT_TURN=100;
  // Waits for a job, at most ms. Never rejects: says whether the cap ended the wait and how long it was.
  function capped(job,ms){
    const t0=Date.now();
    if(!(ms>0))return Promise.resolve({timedOut:true,waitedMs:0});
    return new Promise(res=>{
      let done=false,t=0;const fin=timedOut=>{if(done)return;done=true;clearTimeout(t);res({timedOut,waitedMs:Date.now()-t0});};
      t=setTimeout(()=>fin(true),ms);
      try{Promise.resolve(job).then(()=>fin(false),()=>fin(false));}catch(e){fin(false);}
    });
  }
  // The stop whose photos are fetched while stop `at` is on show: the next one; -1 after the last.
  function warmAhead(at,total){
    const i=(at|0)+1;return at>=-1&&i<(total|0)?i:-1;
  }

  /* An errand is not a day out: Swap a stop offered H-E-B and a nail salon (24 Dec 2026). Markets worth a visit (flea, farmers',
     seafood) and department stores stay. Nor is a grocery store an answer to "food near me", though our listings file some under food
     (Ammar, 25 Dec 2026: "never recommend an H-E-B or a grocery store"); the server has the same rule (domain/groceries.py). */
  const ERRAND_TYPE=/supermarket|grocery|convenience|liquor store|gas station|pharmac|drugstore|laundr|dry clean|(beauty|hair|nail) salon|barber|car (dealer|wash|repair)|storage/i;
  const ERRAND_NAME=/\bh-?e-?b\b|\bkroger\b|\bwalmart\b|\bcostco\b|sam's club|\baldi\b|\bsafeway\b|\bpublix\b|jewel-osco|\bcvs\b|walgreens|\b7-eleven\b|\bnails?\b|\bwhole foods\b|\btrader joe'?s\b|\balbertsons\b|\brandall'?s\b|\bfood town\b|\bfiesta mart\b|\bh mart\b|\b99 ranch\b|\bsprouts farmers\b|\bwinn-dixie\b|^(?:super ?)?target$|^total wine\b|^spec'?s\b/i;
  function isErrand(name,type){return ERRAND_TYPE.test(type||'')||ERRAND_NAME.test(String(name||'').replace(/\u2019/g,"'"));}

  const api={isErrand,spendCap,stopCost,fits,km,homeOk,endView,narrowNote,seenStops,DRAW_WAIT_MS,orbitReady,cardCity,LEVEL_COST,
    TOUR_WARM_MS,WARM_MIN_MS,tileXY,tileBBox,tileUrl,stopTiles,NEXT_TURN,capped,warmAhead};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.NAVI_TOUR=api;
})(typeof window!=='undefined'?window:globalThis);
