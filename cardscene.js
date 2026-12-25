/* Every listing card plays its place's signature animation (Ammar, 24 November 2026: "Put animations on every card popup."
   "These are our signature animations." "When listings popup, you should always be able to see an animation with its pin next
   to it in the space showing the map over the listing card").
   Whenever a place's card opens (a pin, a bundle member, a database pin, a search hit, NAVI's "show on map", See more and Back),
   the camera puts the place's pin in the free map between the top bar and the card, and the place's own scene (the tour's
   scenes3d kit, chosen by scenes.js's sceneOf as the tour does, or by the place's category when sceneOf has none) plays on the
   ground beside the pin, never over it. A small gap shrinks the scene, never the pin's room. The scene plays for as long as the
   card is open, fades out when it closes, and the next place's scene fades in after it. Nothing draws while no card is open.
   Reduced motion: one still pose, redrawn only when the map moves. Loaded after listing.js; uses the page's globals.
   Every stop of NAVI's tour shows the same picture (Ammar, 24 Dec 2026: "when you are doing a tour, the animations come out blurry. But
   when you actually click the pin, the animation is able to fully load and it isn't blurry. Fix this inconsistency."). index.html hands
   each stop here (stop, below): the same scene, drawn the same way beside the same lit pin, in the gap between the tour card's foot and
   the chat bar. Until then the tour drew its own: the scene on top of the place, up to 48 tiny passers-by round and over it, no lit pin,
   and a fade counted in frames, so on a busy phone the scene stood there half drawn for seconds while the camera turned. */
(function(){
'use strict';
if(typeof map==='undefined'||typeof showCard!=='function')return;
const $=id=>document.getElementById(id);
const RM=typeof REDUCED!=='undefined'&&REDUCED;
// a place sceneOf leaves without a scene still gets one, from its category's group (index.html groupOf)
const BY_GROUP={food:'happy',shop:'shopping',night:'party',out:'park',arts:'quiet',other:'chill'};
const PIN_W=26,PIN_H=62;   // half the pin's width and its height over its foot, in px, with a little air (pins.js boxOf)
const STEM=38;             // the thin line under the tour's card, which hangs over the pin (index.html .holo .stem)

const cv=document.createElement('canvas');cv.id='cardScene';cv.setAttribute('aria-hidden','true');
cv.style.cssText='position:fixed;inset:0;z-index:2;pointer-events:none';
$('tourResume').before(cv);
const c=cv.getContext('2d');
/* On a short phone a place's card leaves room for its pin and scene: about 160 px of map under the top bar. The card scrolls inside
   itself instead, with its buttons kept in view (listing.js keepRowInView) and its X held at the top corner so it always closes in
   one tap. Tall phones are not changed: their card is shorter than this.
   (375x667 check, 24 Nov 2026: a card with photos left 31 px of map, the pin sat under the search bar and the scene could not fit.) */
const css=document.createElement('style'),L='.askbar.hasmsg:has(.cbmsg[data-owner=listing])';
css.textContent=`@media (max-width:820px){${L}{max-height:min(calc(100vh - var(--tabh) - 90px),max(300px,calc(100vh - var(--tabh) - 250px)))}
  ${L} .cbmsg[data-owner=listing] .cbhd{position:sticky;top:8px;float:right;margin:-4px -4px 0 0}
  ${L} .cbmsg[data-owner=listing] .cbx{background:var(--glass-solid)}}`;
document.head.append(css);
// drawn at the screen's own resolution (24 Dec 2026): it was held at 2, two thirds of an iPhone's, so its lines were softened by a stretch
function size(){
  const d=devicePixelRatio||1,w=innerWidth,h=innerHeight;
  if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);cv.style.width=w+'px';cv.style.height=h+'px';}
  c.setTransform(d,0,0,d,0,0);
}
size();

let cur=null,out=null,raf=0,last=0,drawn=false,openTok=0;

/* The listing card is on screen: NAVI's chat box holds a place's card, and nothing covers the map (See more, NAVI's panel, the tour). */
function cardOn(){
  if(typeof cbOwner==='undefined'||cbOwner!=='listing')return false;
  const card=document.querySelector('#cbCard .lcard');if(!card||card.classList.contains('mcard'))return false;
  const b=document.body.classList;if(b.contains('pfopen')||b.contains('touring')||b.contains('pageopen'))return false;
  const m=$('cbMsg');return !!m&&!m.hidden&&m.getClientRects().length>0;
}
/* A stop of the tour is on show: its card is up, and nothing covers the map (See more, a page). */
const holoUp=()=>document.body.classList.contains('touring')&&$('holo').classList.contains('on');
function tourOn(){const b=document.body.classList;return holoUp()&&!b.contains('pfopen')&&!b.contains('pageopen');}
const showing=s=>s.tour?tourOn():cardOn();
/* The free map: under the top bar, above the chat box, and clear of the buttons down the sides (Metro, Filter, the map controls), so
   the pin's name is never under a button. On a short phone with a tall card that leaves too little room (375x667 check, 24 Nov 2026),
   so there only the buttons that reach into the middle of the screen, where the pin and its scene stand, count.
   On the tour (t) it starts under the tour card's foot and its stem; the map's buttons are away then, all but Filter. */
const ROOMY=150;
function gapIn(f0,f1,t){
  const W=innerWidth,band=[W*f0,W*f1];let top=0,bottom=innerHeight;
  const over=r=>r.width&&r.height&&r.right>band[0]&&r.left<band[1];
  const shown=e=>{const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05;};
  for(const s of t?['.topbar']:['.topbar','#metroBtn','.wxchip']){const e=document.querySelector(s);if(!e||!shown(e))continue;const r=e.getBoundingClientRect();if(over(r))top=Math.max(top,r.bottom);}
  if(t)top=Math.max(top,t.foot()+STEM-8);
  const ab=$('askbar');if(ab&&ab.getClientRects().length)bottom=Math.min(bottom,ab.offsetTop); // where the bar rests, also while the keyboard holds it up
  for(const s of t?['.filterbtn']:['.filterbtn','.mapctl']){const e=document.querySelector(s);if(!e||!shown(e))continue;const r=e.getBoundingClientRect();if(over(r)&&r.top<bottom)bottom=Math.min(bottom,r.top);}
  return {top:Math.round(top+8),bottom:Math.round(bottom-8)};
}
function gap(t){const g=gapIn(0.12,0.88,t);return g.bottom-g.top>=ROOMY?g:gapIn(0.32,0.64,t);}
/* One of the kit's units in px at a zoom: how large scenes3d draws its figures. */
const unit=z=>Math.max(0.5,Math.min(1.6,(z-14)/2.2))*3.5;
/* How far the scene reaches round its spot on screen at this zoom and tilt: its ground (scenes3d's reach, in metres) and its figures
   standing up from it (about nine of the kit's units tall). Measured at the pin, where the scene stands; all the way round (turns) when
   the camera is going to circle it. */
const ROUND=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]),CROSS=[[1,0],[-1,0],[0,1],[0,-1]];
function extent(xy,reach,turns){
  const S3=window.NAVI_SCENES3D,R=reach||Math.max(14,(S3&&S3.reach&&S3.reach())||20),lat=xy[1],mLat=1/111320,mLng=1/(111320*Math.cos(lat*Math.PI/180));
  const P=map.project(xy),pts=(turns?ROUND:CROSS).map(([e,n])=>map.project([xy[0]+e*R*mLng,lat+n*R*mLat]));
  const U=unit(map.getZoom());
  let l=0,r=0,t=0,b=0;for(const q of pts){l=Math.max(l,P.x-q.x);r=Math.max(r,q.x-P.x);t=Math.max(t,P.y-q.y);b=Math.max(b,q.y-P.y);}
  return {l:l+2.5*U,r:r+2.5*U,t:t+10*U,b:b+1.5*U};
}
/* A stop of the tour is measured once, when its card is laid out, and held: the gap, how far its scene reaches from every side, and its size
   in the gap. Measured on every frame, as for a card, it would swell and slide while the camera turns. The reach is the scene's usual one
   (the middle of a few moments of its loop): one figure walking off for a while does not push the whole scene away from its pin. */
const probe=document.createElement('canvas').getContext('2d');probe.canvas.width=probe.canvas.height=1;
function fitTour(s){
  const S3=window.NAVI_SCENES3D,r=[];
  if(S3&&S3.reach&&s.scene)try{for(let i=0;i<7;i++){S3.draw(probe,map,s.xy,s.scene,0.5+i*3.7,0.03);r.push(S3.reach());}}catch(e){console.error(e);}
  const g=gap(s.tour),e=extent(s.xy,Math.max(14,r.sort((a,b)=>a-b)[r.length>>1]||20),true);
  return {g,e,k:sizeIn(g,e),z:map.getZoom(),w:innerWidth,h:innerHeight};
}
/* How large the scene is drawn beside its pin in a gap: whole when it fits, never under 0.42. */
const sizeIn=(g,e)=>Math.max(0.42,Math.min(1,(g.bottom-g.top)/(e.t+e.b),(innerWidth-12-2*PIN_W)/(e.l+e.r)));
/* Which side of the pin the scene takes: away from the pin's own name, else the side with more room. */
function sideFor(s){
  try{
    const pid=s.p&&s.p.pid;
    if(pid!=null&&map.getSource('pinnames'))for(const f of map.querySourceFeatures('pinnames')){
      if(f.properties.pid!==pid)continue;let off=f.properties.off;if(typeof off==='string')off=JSON.parse(off);
      if(off&&Math.abs(off[0])>8)return off[0]>0?-1:1;}
  }catch(e){}
  return map.project(s.xy).x>innerWidth/2?-1:1;
}
/* Where the scene stands this frame, and how small it must be to fit the gap beside the pin. */
function place(s){
  const P=map.project(s.xy),W=innerWidth,side=s.side,{g,e,k}=s.fit||(()=>{
    const g=gap(),e=extent(s.xy),roomX=side>0?W-6-(P.x+PIN_W):(P.x-PIN_W)-6;
    return {g,e,k:Math.max(0.42,Math.min(1,roomX/(e.l+e.r),(g.bottom-g.top)/(e.t+e.b)))};})();
  const ax=side>0?P.x+PIN_W+k*e.l:P.x-PIN_W-k*e.r;
  const ay=Math.max(g.top+k*e.t,Math.min(g.bottom-k*e.b,P.y));
  // the tour's camera rises over a tower in its way (index.html tourLift): the figures keep the size they came in at
  return {P,k,ax,ay,e,g,draw:s.fit?k*unit(s.fit.z)/unit(map.getZoom()):k};
}
function paint(s){
  const S3=window.NAVI_SCENES3D;if(!S3||!s.scene||s.a<=0.02)return;
  const at=place(s),ll=map.unproject([at.ax,at.ay]);
  c.save();c.translate(at.ax,at.ay);c.scale(at.draw,at.draw);c.translate(-at.ax,-at.ay);
  try{S3.draw(c,map,[ll.lng,ll.lat],s.scene,s.t,s.a);}catch(err){console.error(err);s.scene=null;}
  c.restore();drawn=true;
}
function tick(now){
  // by the clock, however few frames a busy phone draws: counted at most 1/20 s a frame, the fade and the scene itself ran slow there
  raf=0;const dt=Math.min(0.25,Math.max(0,(now-(last||now))/1000));last=now;
  if(cur&&cur.tour&&!holoUp()){if(cur.a>0.02)out=cur;cur=null;}   // the tour flew on, or ended
  const on=!!cur&&showing(cur);
  if(out){out.a=RM?0:out.a-dt*4;if(out.a<=0.02)out=null;}
  if(cur){
    // the new scene comes in once its pin has landed in the gap, not while the camera is still flying there
    const want=on&&cur.scene&&!out&&(cur.framed||(!cur.tour&&!map.isMoving()))?1:0;
    cur.a=RM?want:cur.a+(want-cur.a)*Math.min(1,dt*4);if(!RM)cur.t+=dt;
    if(!on&&cur.a<=0.02&&!cur.tour&&!document.querySelector('#cbCard .lcard'))cur=null;   // its card is gone for good
  }
  if(drawn){c.clearRect(0,0,innerWidth,innerHeight);drawn=false;}
  if(out)paint(out);if(cur)paint(cur);
  // only while a scene is up or fading; reduced motion draws once per change and does not loop
  if(!RM&&(out||(cur&&(on||cur.a>0.02))))raf=requestAnimationFrame(tick);
  else last=0;
}
function wake(){if(!raf&&(cur||out||drawn))raf=requestAnimationFrame(tick);}

/* The camera: the pin and its scene, side by side, in the free map over the card. Waits for any flight to land; a person moving the
   map meanwhile is left alone. */
function frame(s,tok){
  if(s!==cur||tok!==openTok||s.user)return;
  if(map.isMoving()){map.once('moveend',()=>setTimeout(()=>frame(s,tok),80));return;}
  if(!showing(s))return;
  if(s.tour)s.fit=fitTour(s);
  const W=innerWidth,H=innerHeight,g=s.fit?s.fit.g:gap(),e=s.fit?s.fit.e:extent(s.xy),k=sizeIn(g,e);
  const span=2*PIN_W+k*(e.l+e.r),side=s.side;
  // the pair is centred across the screen: the pin on one side, its scene on the other
  const x=Math.round(W/2-side*span/2+side*PIN_W);
  // the foot a little under the middle of the gap, with the pin's head and the scene's figures inside it
  const lo=g.top+Math.max(PIN_H,k*e.t),hi=g.bottom-Math.max(6,k*e.b);
  const y=Math.round(lo<=hi?Math.min(hi,Math.max(lo,g.top+(g.bottom-g.top)*0.6)):hi);
  const P=map.project(s.xy),names=()=>{try{NAVI_PINS.refresh();}catch(e){}};
  // the tour draws no pins at a move's end (index.html refreshPins), so its names are placed round the scene here
  const there=()=>{
    if(s!==cur||tok!==openTok||(s.tour&&!holoUp()))return; // the next stop's flight cut this short
    s.framed=true;wake();if(s.tour){names();s.tour.landed();}
  };
  if(s.tour){const h=$('holo');h.style.setProperty('--stem',Math.round(x-(W-h.offsetWidth)/2)+'px');}   // the card's stem hangs over the pin
  // already in place: the names are placed again round the scene (pins.js), as a move's end would do
  if(Math.abs(P.x-x)<4&&Math.abs(P.y-y)<4){there();if(!s.tour)names();return;}
  const pad={left:0,right:0,top:0,bottom:0};
  if(x*2>=W)pad.left=Math.round(x*2-W);else pad.right=Math.round(W-x*2);
  if(y*2>=H)pad.top=Math.round(y*2-H);else pad.bottom=Math.round(H-y*2);
  map.once('moveend',there);   // before the move: with reduced motion it ends at once
  map.easeTo({center:s.xy,padding:pad,duration:RM?0:550,easing:t=>1-Math.pow(1-t,3),essential:true});
}
/* The card grew or shrank (its photos, a database place's details landing): the pin is put back in the gap if it left it. A stop of the
   tour is measured again when the screen itself changed. */
let refit=0;
function check(){
  clearTimeout(refit);refit=setTimeout(()=>{
    const s=cur;if(!s||!s.framed||s.user||!showing(s)||(map.isMoving()&&!s.tour)||'kbon' in document.documentElement.dataset)return; // the map stays still while the person types (keyboard.js)
    const g=gap(s.tour),P=map.project(s.xy),turned=s.tour&&s.fit&&(s.fit.w!==innerWidth||s.fit.h!==innerHeight);
    if(turned||P.y-PIN_H<g.top||P.y>g.bottom||P.x<PIN_W||P.x>innerWidth-PIN_W){if(map.isMoving())map.stop();frame(s,openTok);}
  },180);
}

/* The place's own scene (scenes.js), or its category's. */
function sceneFor(p,d){
  if(!window.NAVI_SCENES||!window.NAVI_SCENES3D)return null;
  let scene=null;try{scene=NAVI_SCENES.sceneOf(p,d);}catch(e){}
  if(!scene||!NAVI_SCENES3D.kinds.includes(scene.k)){const gk=typeof groupOf==='function'?groupOf(p.k||p.c):'other';scene={k:BY_GROUP[gk]||'happy'};}
  return scene;
}
async function opened(p,xy){
  if(!p||!xy||!cardOn())return;
  const tok=++openTok,same=cur&&!cur.tour&&cur.xy[0]===xy[0]&&cur.xy[1]===xy[1]&&cur.p&&(cur.p.n||cur.p.t)===(p.n||p.t);
  if(!same){
    if(cur&&cur.a>0.02)out=cur;
    cur={p,xy:[+xy[0],+xy[1]],scene:null,t:RM?1.6:0,a:0,side:1,user:false,framed:false};
  }else{cur.user=false;}
  const s=cur;
  let d={};try{d=p.t?{}:(await detailOf(p))||{};}catch(e){}
  const scene=sceneFor(p,d);
  if(s!==cur||tok!==openTok)return;
  if(!same||!s.scene)s.scene=scene;
  s.side=sideFor(s);
  frame(s,tok);wake();
}
/* A stop of the tour, once its card is up (index.html tourCenter): foot() is the card's foot on screen, and landed() is called when the pin
   and its scene are in the gap, so the camera can start to circle them. */
function stop(p,xy,d,foot,landed){
  if(!p||!xy)return;
  const tok=++openTok;if(cur&&cur.a>0.02)out=cur;
  const s=cur={p,xy:[+xy[0],+xy[1]],scene:sceneFor(p,p.t?{}:d||{}),t:RM?1.6:0,a:0,side:1,user:false,framed:false,tour:{foot,landed}};
  s.side=sideFor(s);
  frame(s,tok);wake();
}
const base=showCard;
showCard=async function(p,xy){const r=await base.apply(this,arguments);try{await opened(p,xy);}catch(e){console.error(e);}return r;};

// a person moving the map takes over the camera until the next card
for(const ev of ['dragstart','zoomstart','rotatestart','pitchstart'])map.on(ev,e=>{if(e&&e.originalEvent&&cur)cur.user=true;});
// the scene follows the map; with reduced motion this is the only redraw
map.on('move',()=>{if(cur||out)wake();});
addEventListener('resize',()=>{size();wake();check();});
// the card opening, closing, growing, or being covered (See more, NAVI, the tour, the theme) wakes the scene up or lets it fade
const mo=new MutationObserver(()=>{wake();check();});
mo.observe(document.body,{attributes:true,attributeFilter:['class']});
mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
if($('cbMsg'))mo.observe($('cbMsg'),{attributes:true,attributeFilter:['hidden']});
if($('cbCard'))mo.observe($('cbCard'),{childList:true});
mo.observe($('holo'),{attributes:true,attributeFilter:['class']});   // the tour's card, up or away
if(window.ResizeObserver&&$('askbar'))new ResizeObserver(check).observe($('askbar'));
document.addEventListener('navikeysdown',check);

window.NAVI_CARDSCENE={stop,
  // where the scene stands on screen now, as [left, top, right, bottom]: pins.js keeps names out of it
  rect(){const s=cur;if(!s||!s.scene||!showing(s))return null;const at=place(s),k=at.k,e=at.e;
    return [at.ax-k*e.l,at.ay-k*e.t,at.ax+k*e.r,at.ay+k*e.b];},
  state(){const s=cur;if(!s)return {on:cardOn(),scene:null,drawing:!!raf||drawn};const at=s.scene?place(s):null,g=gap(s.tour);
    return {on:showing(s),tour:!!s.tour,framed:s.framed,name:s.p.n||s.p.t,scene:s.scene&&s.scene.k,a:+s.a.toFixed(2),drawing:!!raf||drawn,k:at&&+at.k.toFixed(2),side:s.side,
      pin:at&&[Math.round(at.P.x),Math.round(at.P.y)],anchor:at&&[Math.round(at.ax),Math.round(at.ay)],gap:[g.top,g.bottom],
      pinInGap:!!at&&at.P.y-PIN_H>=g.top-2&&at.P.y<=g.bottom+2&&at.P.x>=0&&at.P.x<=innerWidth,user:s.user};}
};
})();
