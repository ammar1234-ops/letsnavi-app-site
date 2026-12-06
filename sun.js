/* The globe lit by the real sun (Ammar, 24 Nov 2026: "On max zoom make lighting of globe more accurate with timezone. Shading of globe
   should change with globe movement and not stay uniform.")
   Zoomed out to the globe, the night side of the Earth is darker, with a soft twilight band at the edge of the day (civil, nautical and
   astronomical twilight, each darker than the one before), and the day side has a faint lift where the sun is high. The shading is painted
   onto the Earth itself, so it turns with the globe: the lit side stays over the places where it is day now, whichever way the globe faces.
   The sun's place comes from the time (UTC), its declination and the equation of time, the same sums as NOAA's solar calculator, and is
   looked at again every minute; the picture is painted again when the line has moved a degree (4 minutes).
   One picture of the whole world (Web Mercator, so it lines up with the map) is painted on a canvas and handed to the map as ordinary
   raster tiles (cut from that picture on the phone, no network), drawn just above the ground (water, land, Satellite's photo) and under the
   city glows, borders and names, so they stay readable and the city glows read as the lights of the night side. Tiles, not one stretched
   image: on the globe a single image is laid flat under the curve and the sea hides it. It shows only zoomed out: full under zoom 3.8,
   gone by zoom 5, and the layer is off past 5.2, so a city view never draws it.
   - Map dark: the night side a deeper dark, the day side a soft lift, brightest under the sun.
   - Map light: the night side a gentle slate shade; the dark names stay readable on it.
   - Satellite: Blue Marble by day, a darker night side lit by city lights: NASA Black Marble (VIIRS, 2016, from NASA's GIBS service),
     earth/night_lights.jpg. NASA's data is free to use with no restrictions; GIBS asks for a credit, which the map's credits carry.
   A test link can fix the time: ?sun=2026-11-24T06:00Z (any date the browser reads). Without it, the time is now. */
(function(){
const SRC='sun-night',LAYER='sun-night',PROTO='navisun',BEFORE='market-glow',LIGHTS='earth/night_lights.jpg'; // no ?v=: the release swaps __V__ in index.html only, never in a script
const SHOW_TO=5.2; // the layer's maxzoom: past this it is never drawn
const CREDIT='Night lights: NASA Black Marble, <a href="https://www.earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS</a>';
let fixed=null;
try{const s=new URLSearchParams(location.search).get('sun');if(s){const t=Date.parse(s);if(!isNaN(t))fixed=t;}}catch(e){}

/* Where the sun is overhead at time ms: [longitude, latitude] in degrees. */
const R=Math.PI/180;
function subsolar(ms){
  const T=(ms/864e5+2440587.5-2451545)/36525;
  const L0=((280.46646+T*(36000.76983+T*0.0003032))%360+360)%360;
  const M=357.52911+T*(35999.05029-0.0001537*T);
  const e=0.016708634-T*(0.000042037+0.0000001267*T);
  const C=Math.sin(M*R)*(1.914602-T*(0.004817+0.000014*T))+Math.sin(2*M*R)*(0.019993-0.000101*T)+Math.sin(3*M*R)*0.000289;
  const om=125.04-1934.136*T,lam=L0+C-0.00569-0.00478*Math.sin(om*R);
  const eps=23+(26+(21.448-T*(46.815+T*(0.00059-T*0.001813)))/60)/60+0.00256*Math.cos(om*R);
  const dec=Math.asin(Math.sin(eps*R)*Math.sin(lam*R))/R;
  const y=Math.tan(eps*R/2)**2;
  const eot=4/R*(y*Math.sin(2*L0*R)-2*e*Math.sin(M*R)+4*e*y*Math.sin(M*R)*Math.cos(2*L0*R)-0.5*y*y*Math.sin(4*L0*R)-1.25*e*e*Math.sin(2*M*R)); // minutes
  const min=((ms%864e5)+864e5)%864e5/6e4;
  let lon=-(min+eot-720)/4;lon=((lon+540)%360+360)%360-180;
  return [lon,dec];
}

/* How dark, by the sun's height (degrees): day, then the three twilights, then night. Between the points it is a straight blend, and the
   GPU blends again between pixels, so there is never a hard line. */
const NIGHT=[[2,0],[0,0.16],[-6,0.55],[-12,0.84],[-18,1]];
function nightOf(alt){
  if(alt>=NIGHT[0][0])return 0;
  for(let i=1;i<NIGHT.length;i++){const [a1,v1]=NIGHT[i-1],[a2,v2]=NIGHT[i];if(alt>=a2)return v1+(v2-v1)*(alt-a1)/(a2-a1);}
  return 1;
}
// a table by the sine of the sun's height, so no pixel needs an arcsine
const LUT_N=2048,NLUT=new Float32Array(LUT_N+1);
for(let i=0;i<=LUT_N;i++)NLUT[i]=nightOf(Math.asin(i/LUT_N*2-1)/R);

/* Per mode: the night colour and its strongest opacity, and the day lift (white) at the point under the sun. */
const LOOK={
  dark:{night:[0,2,8],a:0.7,lift:0.1},
  light:{night:[30,40,66],a:0.36,lift:0},
  sat:{night:[1,3,12],a:0.74,lift:0}};
const modeOf=()=>document.documentElement.classList.contains('sat')?'sat':(window.NAVI_THEME&&NAVI_THEME.light()?'light':'dark');

const cv=document.createElement('canvas');cv.width=cv.height=512;
let ver=0,painted=false; // ver: which picture the tiles are cut from (the tile address carries it, so a new picture means new tiles)

/* A tile, cut from the picture: z/x/y in the map's own tile grid. Runs on the phone; nothing is fetched, and the tile is handed over as a
   bitmap (no PNG to make and read back), which keeps a globe spin smooth.
   A tile whose picture was replaced while it was being made is made again from the new one. The map keeps whichever answer comes last,
   so an older answer arriving late (an empty one from before the first picture, above all) would otherwise stay: a hard-edged daylit
   square on the night side. A tile asked for before the first picture starts it and is empty until it lands; it never waits, so it
   never holds up the photo tiles behind it. */
const tc=document.createElement('canvas');tc.width=tc.height=256;
maplibregl.addProtocol(PROTO,async(params)=>{
  const m=/(\d+)\/(\d+)\/(\d+)$/.exec(params.url),z=+m[1],x=+m[2],y=+m[3],n=1<<z;
  if(!painted)draw();
  for(;;){
    const v=ver,w=cv.width/n,c=tc.getContext('2d');
    c.clearRect(0,0,256,256);
    if(painted){c.imageSmoothingEnabled=true;c.drawImage(cv,x*w,y*w,w,w,0,0,256,256);}
    const bm=await createImageBitmap(tc);
    if(v===ver)return {data:bm};
    bm.close();
  }
});
let added=false,dirty=true,lights=null,lightsAsked=false,last='',img=null; // img: the pixels, kept between draws

// Satellite's city lights: the picture's pixels, read once (same Web Mercator square as the canvas)
function askLights(){
  if(lightsAsked)return;lightsAsked=true;
  const im=new Image();im.crossOrigin='anonymous';
  im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=2048;const x=c.getContext('2d');x.drawImage(im,0,0,2048,2048);
    lights=x.getImageData(0,0,2048,2048).data;dirty=true;draw();}catch(e){console.error(e);}};
  im.onerror=()=>{lights=null;}; // without it the night side is simply darker
  im.src=LIGHTS;
}

/* Paint the picture. A big one (Satellite's, 2048 px) is painted a slice at a time, about 8 ms each, so a phone never misses a frame for
   it; the map gets the picture when it is whole. A newer paint stops an older one. */
let job=0,pending='';
function draw(){
  if(!added)return;
  if(map.getZoom()>SHOW_TO){dirty=true;return;}
  const mode=modeOf(),L=LOOK[mode],withLights=mode==='sat'&&lights;
  if(mode==='sat')askLights();
  const t=fixed??Date.now(),key=mode+(withLights?'+':'')+Math.floor(t/24e4); // the line moves 1 degree in 4 minutes: a new picture then
  if(!dirty&&(key===last||key===pending))return;
  if(!painted&&pending)return; // the first picture is never thrown away half made: it finishes, then the newer one is painted
  dirty=false;pending=key;const run=++job,t0=performance.now();
  const S=withLights?2048:512;
  if(!img||img.width!==S)img=new ImageData(S,S);
  const px=img.data,[lon0,dec]=subsolar(t),sD=Math.sin(dec*R),cD=Math.cos(dec*R);
  const cosH=new Float32Array(S);for(let i=0;i<S;i++)cosH[i]=Math.cos(((i+0.5)/S*360-180-lon0)*R);
  const [nr,ng,nb]=L.night,A=L.a,lift=L.lift;
  // the lights over the dark: final = photo*(1-n*A) + lights*n*0.9, so the colour is the night's plus lights*0.9/A
  const lk=withLights?0.9/A:0;
  let y=0,slices=0;
  const step=()=>{
    if(run!==job)return;slices++;
    const end=performance.now()+8;
    for(;y<S&&performance.now()<end;y++){
      const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+0.5)/S))),a=Math.sin(lat)*sD,b=Math.cos(lat)*cD;
      let o=y*S*4;
      for(let x=0;x<S;x++,o+=4){
        const s=a+b*cosH[x],n=NLUT[Math.round((s+1)*0.5*LUT_N)];
        if(n>0){
          let r=nr,g=ng,bl=nb;
          if(lk){r+=lights[o]*lk;g+=lights[o+1]*lk;bl+=lights[o+2]*lk;}
          px[o]=r;px[o+1]=g;px[o+2]=bl;px[o+3]=n*A*255;
        }else if(lift&&s>0){px[o]=px[o+1]=px[o+2]=255;px[o+3]=s*lift*255;}
        else px[o+3]=0;
      }
    }
    if(y<S){setTimeout(step,0);return;}
    if(cv.width!==S)cv.width=cv.height=S;
    cv.getContext('2d').putImageData(img,0,0);painted=true;
    const src=map.getSource(SRC);++ver;if(src)src.setTiles([`${PROTO}://${ver}/{z}/{x}/{y}`]);
    last=key;pending='';
    if(dirty)setTimeout(draw,0); // something changed while it was painted
    window.NAVI_SUN={at:new Date(t).toISOString(),lon:+lon0.toFixed(3),lat:+dec.toFixed(3),mode,lights:!!withLights,ms:Math.round(performance.now()-t0),slices};
  };
  step();
}

function add(){
  if(added||!map.getLayer(BEFORE))return;
  // tiles to z3 (the world 2048 px across, the night lights' own size); closer than that the map stretches z3, and past 5.2 draws none
  map.addSource(SRC,{type:'raster',tiles:[`${PROTO}://${ver}/{z}/{x}/{y}`],tileSize:256,maxzoom:3});
  map.addLayer({id:LAYER,type:'raster',source:SRC,maxzoom:SHOW_TO,paint:{'raster-opacity':['interpolate',['linear'],['zoom'],3.8,1,5,0],
    'raster-fade-duration':300,'raster-resampling':'linear'}},BEFORE);
  sea();
  added=true;dirty=true;credit();draw();
}
/* The sea is drawn twice: 'water' at the bottom and 'water-over' above the heat, so the heat never sits on the sea. Zoomed out to the globe
   there is no heat yet (it starts at zoom 6.5), so 'water-over' steps aside there and the night shows on the sea too; from zoom 5.2 in,
   where the night is gone, it is back exactly as before. */
const BORDER={}; // the border layers' own filters
function sea(){
  if(map.getLayer('water-over'))map.setPaintProperty('water-over','fill-opacity',['interpolate',['linear'],['zoom'],5,0,5.2,1]);
  // In Map mode 'water-over' also hid the borders drawn out at sea (the 12-mile lines along every coast); they stay hidden, so no new
  // lines show on the sea. Wherever 'water-over' is drawn they were under it anyway, so Map looks the same as before at every zoom.
  // Satellite never draws 'water-over' and has always shown them, so it keeps them.
  for(const id of ['country','state']){if(!map.getLayer(id))continue;
    if(!(id in BORDER))BORDER[id]=map.getFilter(id);const f=BORDER[id];
    map.setFilter(id,modeOf()==='sat'?f:(f?['all',f,['!=',['get','maritime'],1]]:['!=',['get','maritime'],1]));}
}
function credit(){
  // GIBS asks for a credit: the map's credits carry it while the night lights are on screen
  // (the credits control reads it the next time a source is shown or hidden, as switching modes or zooming does)
  const s=map.getSource(SRC);if(s)s.attribution=modeOf()==='sat'?CREDIT:undefined;
}
function onMode(){
  if(!added)return;
  // Satellite's photo is added under the city glows, which would put it over the night; keep the night right under the glows
  if(map.getLayer(BEFORE))map.moveLayer(LAYER,BEFORE);
  sea();dirty=true;draw();credit();
}

// now if the style is in, and again whenever a style loads (its sources and layers start over)
function ensure(){if(map.getLayer(BEFORE)&&!map.getSource(SRC)){added=false;add();}}
ensure();map.on('style.load',ensure);
setInterval(()=>{if(fixed===null&&!document.hidden)draw();},6e4);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
map.on('zoomend',()=>{if(dirty||map.getZoom()<=SHOW_TO)draw();});
window.addEventListener('navitheme',()=>{dirty=true;draw();});
new MutationObserver(()=>{const m=modeOf();if(m!==onMode.m){onMode.m=m;onMode();}}).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']});
onMode.m=modeOf();credit();
})();
