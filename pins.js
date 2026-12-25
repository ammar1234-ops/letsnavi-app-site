/* The live build's Explore pins on Atlas (Ammar, 19 Nov 2026: "Copy the same functionality, size, color, design and placement of the
   app.letsnavi.com explore map icons" and "give the same shadow listing title name that appears on the app.letsnavi.com build").
   Ported from the app's own source, navi_mobile/lib/features/explore:
   - presentation/explore_marker.dart: the pin (a 34 pt red badge, corner 11, on an 8 pt stem with a ground mark, a red glow and a dark
     shadow, a 16 pt white symbol), the bundle (44 x 39 with a white rim, its count over two kinds and a plus) and the event circle
     (44 pt, black, a red rim inside three days and white after).
   - presentation/explore_screen.dart, pickPinsForView: a listing joins the first icon within 14 pt of its point (mapBundleReach); only the
     largest groups stay bundles, one for every five lone pins (mapBundleRatio); a bundle takes in any icon it touches; zoomed in, only
     listings in the same building bundle.
   - presentation/explore_screen.dart, pinLabelsFor: up to 15 names in the city view and 20 closer in, each in a dark box with what the
     place is under it, tried under the pin, right of it, left, above, then under to either side. A name never covers a bundle, a named
     pin or a control, and a lone pin a name covers is left off.
   - domain/map_tiers.dart (tiers.js): places worth going to first, everyday errands and chains left off the city view.
   Three things are Ammar's own for Atlas, all 19 Nov: fewer icons (10% fewer, then "Put 10% less icons on the map": 61, 36 and 81 for the app's
   75, 45 and 100), "20% more bundles" (a bundle for every 4.17 lone pins, not 5), and "do not allow icons to overlap each-other": an icon
   that would touch one already placed joins it instead, at every zoom, where the app lets lone pins overlap a little.
   One thing here the app's flat map has no need of: on a tilted view the buildings stand in front of the pins (Ammar, 19 Nov: "Have
   buildings sit in front of pins on the layering on a tilt until zoomed into or pressed on"). A pin behind a building is then drawn a
   little faded and without its ground glow; zooming in, or pressing a pin or a building, brings it to full strength.
   It used to be drawn under the buildings, which are solid, so downtown, where nearly every pin stands behind a tower, the busiest
   streets looked empty (critic review, 24 Nov 2026: downtown Houston with no pins in light mode, Manhattan's pins cut in half). It now
   stays readable over the buildings, in light and dark, Map and Satellite; the buildings themselves are unchanged. */
(function(){
const RED='#FF1238',RED_PRESS='#D60F2F',RED_SIDE='#5C0614',INK='#050506',WHITE='#FFFFFF',DEPTH=4;
// Light mode's inks and greys (the markers' colours by mode are under "Colour rules" below). Read when each image is drawn.
const L=()=>window.NAVI_THEME&&NAVI_THEME.light(),L_SIDE='#990B22',L_INK='#111216',L_RIM='#9B9BA1',L_MUTED='#6A6C78';
const PR=Math.min(3,Math.max(2,Math.ceil(window.devicePixelRatio||1))),PAD=24;
const RATIO=5/1.2,AIR=1,SAME_BUILDING_M=15,TIER_ZOOM=13,NAMES_FAR=15,NAMES_CLOSE=20,NAME_MAX=120,NAME_GAP=2;
const FRAME_CAP=61,EVENT_CAP=36,CLOSE_CAP=81,SPLIT_ZOOM=15.6,RED_WINDOW=3*864e5,SOON_WINDOW=28*864e5,LIVE_MS=6*36e5;
// Zoomed in this far the pins come in front of the buildings again.
const FRONT_ZOOM=16.4,TILT=25,BUILDINGS_FROM=13;
// How strong a pin behind a building is drawn, and its name: readable, a step back from the pins in front.
const BEHIND=0.85;
const EMPTY={type:'FeatureCollection',features:[]};

/* ---- tiers (map_tiers.dart) */
const TD=window.NAVI_TIERS||{top:[],chains:[],shopWords:[],lodgingWords:[],ordinaryChains:[],nicheWords:[]};
const wordsOf=t=>String(t||'').toLowerCase().replace(/['\u2019]/g,'').split(/[^a-z0-9]+/).filter(Boolean);
const startsWith=(w,s,at=0)=>at+s.length<=w.length&&s.every((x,i)=>w[at+i]===x);
const byFirst=list=>{const m=new Map();for(const e of list){if(!e.w.length)continue;if(!m.has(e.w[0]))m.set(e.w[0],[]);m.get(e.w[0]).push(e);}return m;};
const phrases=list=>byFirst(list.map(p=>({w:wordsOf(p)})));
const hasAny=(w,ph)=>w.some((x,at)=>(ph.get(x)||[]).some(e=>startsWith(w,e.w,at)));
const TOP=new Set(TD.top),EATING=new Set(['Food and Drink','Nightlife']);
const EVERYDAY=byFirst(TD.chains.flatMap(g=>g.names.map(n=>({w:wordsOf(n),cats:new Set(g.categories)}))));
const ORDINARY=byFirst(TD.ordinaryChains.map(n=>({w:wordsOf(n)}))),NICHE=phrases(TD.nicheWords),SHOP=phrases(TD.shopWords),LODGING=phrases(TD.lodgingWords);
/* 0 top, 1 ordinary, 2 everyday. Worked out once for each place and kept on it. */
function tierOf(p){
  if(p._tier!=null)return p._tier;
  const c=p.c,w=wordsOf(String(p.n||'').split(' - ')[0]);let t=TOP.has(c)?0:1;
  if(w.length){
    if((EVERYDAY.get(w[0])||[]).some(e=>e.cats.has(c)&&startsWith(w,e.w)))t=2;
    else if(c==='Shopping'&&hasAny(w,NICHE))t=0;
    else if(c==='Shopping'&&hasAny(w,SHOP))t=2;
    else if(c==='Travel'&&hasAny(w,LODGING))t=2;
    else if(EATING.has(c)&&(ORDINARY.get(w[0])||[]).some(e=>startsWith(w,e.w)))t=1;
  }
  // a place with no rating or no reviews is never at the top (lacksEvidence)
  if(t===0&&!(p.r>0&&p.ra>0))t=1;
  return p._tier=t;
}

/* ---- the markers (explore_marker.dart), drawn once each */
const made=new Map();
function canvas(w,h){const cv=document.createElement('canvas');cv.width=Math.ceil(w*PR);cv.height=Math.ceil(h*PR);const c=cv.getContext('2d');c.scale(PR,PR);return [cv,c];}
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
// A box shadow as the app paints it: the shape, grown by `spread`, blurred. Canvas shadows ignore the scale, so they are scaled here.
function shadow(c,x,y,w,h,r,color,blur,dy=0,spread=0){
  c.save();c.shadowColor=color;c.shadowBlur=blur*PR;c.shadowOffsetY=dy*PR;c.fillStyle=color;rr(c,x-spread,y-spread,w+2*spread,h+2*spread,r+spread);c.fill();c.restore();
}
// halo: on the grey-white body the glyph glows in its kind's bright colour (Ammar, 27 Nov 2026: "make the icons still glow bright")
function glyph(c,kind,cx,cy,size,color,halo){c.save();c.translate(cx,cy);c.scale(size/21,size/21);c.strokeStyle=color;c.fillStyle=color;
  if(halo){c.shadowColor=`rgba(${rgbOf(fillOf(kind))},.95)`;c.shadowBlur=size*.42*PR;(ICONS[kind]||ICONS.dot)(c);}
  (ICONS[kind]||ICONS.dot)(c);c.restore();}
function face(c,cx,top,h,count,kinds,more,color,kc,halo){
  // the count in the monospace over a 3 pt gap and the 9 pt kinds, centred in the badge
  const y=top+(h-26)/2;
  c.fillStyle=color;c.font="700 14px 'Roboto Mono', ui-monospace, monospace";c.textAlign='center';c.textBaseline='middle';c.fillText(String(count),cx,y+7.5);
  const n=kinds.length+(more?1:0),w=n*9+(n-1)*2;let x=cx-w/2+4.5;
  for(const k of kinds){glyph(c,k,x,y+21.5,9,kc?kc(k):color,halo);x+=11;}
  if(more){c.strokeStyle=color;c.lineWidth=1.4;c.beginPath();c.moveTo(x-3,y+21.5);c.lineTo(x+3,y+21.5);c.moveTo(x,y+18.5);c.lineTo(x,y+24.5);c.stroke();}
}
const pillW=n=>n<100?44:54+(String(n).length-3)*14;
/* The box the map reserves for a marker: [width, height]. A place stands on its point; an event is centred on it. */
function boxOf(isEvent,count){
  if(isEvent)return count>1?[Math.max(48,pillW(count)),42]:[44,44];
  return count>1?[pillW(count),39+12]:[34,46];
}
/* Colour rules for the markers (Ammar, 5 Dec 2026, later the same day: "Revert it to the old icon color the black and white, but make the
   maps darker and lighter to stand out against the icons"; this puts back the 24 Nov rule after a morning of coloured bodies, whose
   amber food pins turned the map yellow). Every marker has the same neutral body: near-black on the dark map, white on the light map.
   Only the glyph carries the kind's colour: its fill on the black body, its ink on the white one (the fills are too pale on white). A
   bundle shows each kind's glyph in that kind's colour and its count in the body's text colour. The picked place keeps the same body and
   glyph and gets a NAVI red ring and point (red marks NAVI's pick). Events keep their rim: the kind's colour while soon, grey after; a
   soon event bundle has a thin rim in the text colour and a soft glow (0.3 at most), so it is never the brightest mark on the map.
   Satellite: the black body in both themes. Over the photos a white body flashes on every bright roof and road; the black body with
   the bright fills reads as the same mark as on the dark map, and its grey rim and lit edge keep it apart from dark trees and shadow.
   The maps themselves moved away from the bodies (MAP_LIGHT and the dark style in index.html), so the pins stand out. */
const CAT=window.NAVI_CAT,fillOf=k=>CAT?CAT.fill(k||'unknown'):RED,inkOf=k=>CAT?CAT.ink(k||'unknown'):RED_PRESS,GLYPH='#0B0C10';
const LOOK=window.NAVI_PINLOOK;
const SAT=()=>document.documentElement.classList.contains('sat');
const lookMode=()=>LOOK?LOOK.mode(!!L(),SAT()):(L()&&!SAT()?'light':'dark');
const SKINS={
  dark:{dark:true,face:'#121318',sideL:'#2A2C34',sideR:'#050506',rim:'rgba(196,199,210,.5)',glow:'rgba(255,255,255,.08)',drop:'rgba(0,0,0,.5)',
    footL:'#3A3D47',footR:'#0B0C10',text:WHITE,later:'#6A6C78',tone:fillOf,fade:.9},
  // The white body is lit like the black one (Ammar, 27 Nov 2026: "a darker shade of white like a gradient not a basic plain white,
  // match it to the black icons exactly"): an off-white face, the same low tint and highlight, deepening to a grey shade at the bottom right.
  light:{dark:false,face:'#E1E3E8',fade:.78,halo:true,sideL:'#D3D5DC',sideR:'#AEB1BA',rim:'rgba(17,18,22,.24)',glow:'rgba(17,18,22,.10)',drop:'rgba(17,18,22,.16)',
    footL:'#B9BCC6',footR:'#8C909C',text:L_INK,later:L_MUTED,tone:inkOf}};
/* The body every marker wears now: the light map's white one, else the black one (dark map, and Satellite in either theme). The kind is
   taken and not used, so dbpins.js and the callers keep one form. */
const skin=kind=>lookMode()==='light'?SKINS.light:SKINS.dark;
const shade=(hex,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
// a colour moved part of the way to white
const lift=(hex,f)=>'#'+[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16);return Math.round(v+(255-v)*f).toString(16).padStart(2,'0');}).join('');
const rgbOf=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',');
// The colour a pin lends the map under it (the ground glow and the dot at its point, index.html): the neutral grey every body shares,
// NAVI red under the picked place. An event keeps its kind's colour there: its rim and live rings mean "soon".
const NEUTRAL='#9AA0B4',colOf=(k,sel)=>sel?RED:NEUTRAL,evColOf=k=>fillOf(k);
/* The markers as solid objects (Ammar, 24 Nov 2026: "Redesign map icons to look more 3d, the bottom of it needs work"). One light, from
   the top left, for every marker: the face runs from a lifted tint at the top left to its own colour and a touch darker at the bottom
   right, a soft highlight sits near the top left corner, a bevel (a bright inner edge on the top and left, a dark one on the bottom and
   right) gives it a rounded edge, and the side wall under the face is lit on the left and in shade on the right. The drop shadow falls
   down and to the right, away from the light. The box the map reserves is as before. `S` is the body (skin()). */
function solid(c,x,y,w,h,r,S,glow){
  // an event brings its own glow and shadow (glow false)
  if(glow!==false){if(glow)shadow(c,x,y,w,h,r,glow,10);shadow(c,x+1,y+1,w,h,r,S.drop,7,2);}
  const side=c.createLinearGradient(x,0,x+w,0);side.addColorStop(0,S.sideL);side.addColorStop(1,S.sideR);
  rr(c,x,y+DEPTH,w,h,r);c.fillStyle=side;c.fill();
  bevel(c,x,y,w,h,r,S.face,false,undefined,S.fade);
}
/* The lit face on its own (the database pins use it too, dbpins.js): the tint, the highlight and the bevel. On the black body the tint
   and the highlight are kept low (lt false), so the face round the glyph stays dark enough for every kind's colour to hold 3:1 on it;
   the bright bevel edge still gives it its rounded top. */
function bevel(c,x,y,w,h,r,FACE,lt,inset=2.1,fade=.9){
  const f=c.createLinearGradient(x,y,x+w*.7,y+h);
  f.addColorStop(0,lift(FACE,lt?.3:.12));f.addColorStop(.55,FACE);f.addColorStop(1,shade(FACE,fade));
  rr(c,x,y,w,h,r);c.fillStyle=f;c.fill();
  c.save();rr(c,x,y,w,h,r);c.clip();
  const s=c.createRadialGradient(x+w*.3,y+h*.24,0,x+w*.3,y+h*.24,Math.max(w,h)*.62);s.addColorStop(0,`rgba(255,255,255,${lt?.26:.12})`);s.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=s;c.fillRect(x,y,w,h);
  const b=c.createLinearGradient(x,y,x+w*.6,y+h);b.addColorStop(0,'rgba(255,255,255,.6)');b.addColorStop(.42,'rgba(255,255,255,0)');b.addColorStop(.62,'rgba(0,0,0,0)');b.addColorStop(1,'rgba(0,0,0,.22)');
  rr(c,x+inset,y+inset,w-2*inset,h-2*inset,Math.max(1,r-inset));c.lineWidth=inset>1.5?1.2:0.9;c.strokeStyle=b;c.stroke();
  c.restore();
}
/* The bottom of a standing marker (24 Nov 2026): the side wall drawn in to a fine point in two soft curves, lit on the left like the wall,
   with a thin light line down its lit edge. The tip is the image's bottom edge, which the map sets on the place, and the map's contact
   shadow (pin-shadow, index.html) lies on the ground under it. Of three bottoms tried (this taper, a thin needle and a two-tone cone) the
   taper reads as one solid piece with the body; the needle read as a stick and the cone as a separate part. The picked place's point is
   NAVI red, in its own darker shades only (red's colour rule). */
function foot(c,cx,top,tip,S,sel){
  const l=sel?shade(RED,.86):S.footL,d=sel?shade(RED,.5):S.footR;
  const g=c.createLinearGradient(cx-7,0,cx+7,0);g.addColorStop(0,l);g.addColorStop(1,d);c.fillStyle=g;
  c.beginPath();c.moveTo(cx-8,top);c.bezierCurveTo(cx-8,top+5,cx-1.4,tip-4.5,cx,tip);c.bezierCurveTo(cx+1.4,tip-4.5,cx+8,top+5,cx+8,top);c.closePath();c.fill();
  c.beginPath();c.moveTo(cx-6.6,top+DEPTH);c.bezierCurveTo(cx-6,top+DEPTH+3,cx-1.6,tip-4,cx-0.3,tip-0.8);c.lineWidth=0.8;c.strokeStyle=S.dark?'rgba(255,255,255,.28)':'rgba(255,255,255,.55)';c.stroke();
}
function placeImage(kind,count,kinds,more,sel){
  const bundle=count>1,[w,H]=boxOf(false,count),h=H-12,[cv,c]=canvas(w+2*PAD,H+PAD),x=PAD,y=PAD,cx=x+w/2,r=bundle?(w>44?h/2:14):11,S=skin(kind||(kinds&&kinds[0]));
  foot(c,cx,y+h-1,y+H,S,sel);
  solid(c,x,y,w,h,r,S,sel?`rgba(${rgbOf(RED)},${S.dark?.34:.2})`:S.glow);
  // the rim: the body's own soft edge, or NAVI red round the picked place, a little wider so it reads at a glance
  const rw=sel?2:1.5;rr(c,x+rw/2,y+rw/2,w-rw,h-rw,r-rw/2);c.lineWidth=rw;c.strokeStyle=sel?RED:S.rim;c.stroke();
  if(bundle)face(c,cx,y,h,count,kinds,more,S.text,S.tone,S.halo);
  else glyph(c,kind,cx,y+h/2,16,S.tone(kind),S.halo);
  return cv;
}
/* An event is a disc that floats over its place (it is centred on it), so it has no point: the same body, a shallow wall under it and
   its soft shadow on the ground below. */
function eventImage(kind,count,kinds,more,soon,live){
  const [w,h]=boxOf(true,count),[cv,c]=canvas(w+2*PAD,h+2*PAD),x=PAD,y=PAD,r=h/2,k0=kind||(kinds&&kinds[0]),S=skin(k0),lt=!S.dark;
  const tone=S.tone,RIM=soon?(count>1?S.text:tone(k0)):S.later,RGB=soon&&count===1?rgbOf(tone(k0)):lt?'17,18,22':'255,255,255';
  shadow(c,x+1,y,w,h,r,lt?'rgba(17,18,22,.18)':'rgba(0,0,0,.8)',8,4);
  shadow(c,x,y,w,h,r,`rgba(${RGB},${soon?(live?0.18:0.12)*(lt?.5:1):0.06})`,live?18:14,0,live?3:2);
  shadow(c,x,y,w,h,r,`rgba(${RGB},${soon?(live?0.3:0.22)*(lt?.5:1):0.1})`,live?10:6,0,live?2:1);
  solid(c,x,y,w,h,r,S,false);
  rr(c,x+0.75,y+0.75,w-1.5,h-1.5,r-0.75);c.lineWidth=1.5;c.strokeStyle=RIM;c.stroke();
  if(count>1)face(c,x+w/2,y,h,count,kinds,more,S.text,tone,S.halo);else glyph(c,kind,x+w/2,y+h/2,21,tone(kind),S.halo);
  return cv;
}
/* A marker exactly as the map draws it, cut to its own size, for the map key in Filter (index.html). type: 'place', 'picked', 'bundle'
   (four places of the given kinds) or 'event' (one soon). Returns a data URL and its size in CSS pixels. */
function sample(type,kind,kinds){
  const ev=type==='event',n=type==='bundle'?4:1,cv=ev?eventImage(kind,1,null,false,true,false):placeImage(kind,n,kinds||[kind],false,type==='picked');
  const [w,h]=boxOf(ev,n),m=3,cw=w+2*m,ch=ev?h+2*m+DEPTH:h+m,[out,c]=canvas(cw,ch);
  c.setTransform(1,0,0,1,0,0);c.drawImage(cv,(PAD-m)*PR,(PAD-m)*PR,cw*PR,ch*PR,0,0,cw*PR,ch*PR);
  return {url:out.toDataURL(),w:cw,h:ch};
}
function ensure(id,draw){
  if(map.hasImage(id))return;const cv=draw();
  map.addImage(id,cv.getContext('2d').getImageData(0,0,cv.width,cv.height),{pixelRatio:PR});made.set(id,1);
}
/* What kinds a bundle holds: the most common first, two at most, and whether there are more (bundleKinds). */
function kindsOf(items){
  const n=new Map();for(const it of items){const k=it.p.k||'unknown';n.set(k,(n.get(k)||0)+1);}
  const order=[...n.keys()],ranked=[...order].sort((a,b)=>n.get(b)-n.get(a)||order.indexOf(a)-order.indexOf(b));
  return {kinds:ranked.slice(0,2),more:ranked.length>2};
}

/* ---- the names (pinLabelsFor, _PinLabel): the name and what the place is, light on the map's dark ink */
const NAME_FONT='600 12px Inter, system-ui, sans-serif',CAT_FONT='400 12px Inter, system-ui, sans-serif';
const meter=document.createElement('canvas').getContext('2d'),nameSizes=new Map();
const DET={};
function catLine(p){
  const d=DET[p.m]&&p.i!=null?DET[p.m][p.i]:null,pt=d&&d.pt?String(d.pt):'';
  if(!pt||/^(building|internet_access|commercial|amenity)/.test(pt))return '';
  return window.NAVI_BRAIN&&NAVI_BRAIN._kindOf?NAVI_BRAIN._kindOf(d,p):(/[._]/.test(pt)?'':pt);
}
function clip(text,font){
  meter.font=font;if(meter.measureText(text).width<=NAME_MAX)return text;
  let s=text;while(s.length>1&&meter.measureText(s+'\u2026').width>NAME_MAX)s=s.slice(0,-1);return s.trimEnd()+'\u2026';
}
function nameImage(p){
  const cat=catLine(p),id=`nl-${p.pid}-${cat?1:0}`;
  if(nameSizes.has(id)&&map.hasImage(id))return {id,...nameSizes.get(id)};
  const name=clip(p.n,NAME_FONT),kind=cat?clip(cat,CAT_FONT):'';
  meter.font=NAME_FONT;const nw=meter.measureText(name).width;meter.font=CAT_FONT;const kw=kind?meter.measureText(kind).width:0;
  // light: a white box with a soft shadow, which needs room round it; the image is padded evenly, so its centre (and its place) is the box's own
  // the label by mode (pin_look_core.js): black on a white box on the light map, white on a dark box on the dark map and over Satellite
  const lm=lookMode(),LB=LOOK?LOOK.label(lm):null,lt=LB?LB.shadow:lm==='light';
  const w=Math.ceil(Math.max(nw,kw))+10,h=Math.ceil(16+(kind?14.4:0)+2),M=lt?8:0,[cv,c]=canvas(w+2*M,h+2*M);
  if(lt){c.translate(M,M);shadow(c,0,0,w,h,6,'rgba(17,18,22,.14)',6,1);}
  rr(c,0,0,w,h,6);c.fillStyle=LB?LB.box:lt?'rgba(255,255,255,.94)':'rgba(10,10,10,.85)';c.fill();
  c.textAlign='center';c.textBaseline='middle';
  c.font=NAME_FONT;c.fillStyle=LB?LB.text:lt?L_INK:WHITE;c.fillText(name,w/2,1+8.5);
  if(kind){c.font=CAT_FONT;c.fillStyle=LB?LB.sub:lt?L_MUTED:'rgba(255,255,255,.78)';c.fillText(kind,w/2,1+16+7.2);}
  map.addImage(id,c.getImageData(0,0,cv.width,cv.height),{pixelRatio:PR});nameSizes.set(id,{w,h});
  // names come and go as the map moves: the oldest are let go so the sheet of images stays small
  if(nameSizes.size>260){for(const old of [...nameSizes.keys()].slice(0,80)){if(map.hasImage(old))map.removeImage(old);nameSizes.delete(old);}}
  return {id,w,h};
}
/* Where a name may sit, as [left, top] from the pin's point, first choice first (_pinLabelSpots). */
function spots(w,h){
  const half=17,mid=-(46-17);
  return [[-w/2,NAME_GAP],[half+NAME_GAP,mid-h/2],[-half-NAME_GAP-w,mid-h/2],[-w/2,-46-NAME_GAP-h],[NAME_GAP,NAME_GAP],[-NAME_GAP-w,NAME_GAP]];
}
const over=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const grow=(r,n)=>[r[0]-n,r[1]-n,r[2]+n,r[3]+n];
let restingControls=[];
function controls(){
  if('kbon' in document.documentElement.dataset)return restingControls; // the chat bar is up over the keyboard (keyboard.js): no name moves for that
  const out=[];
  for(const el of document.querySelectorAll('.topbar,#wxChip,#metroBtn,#filterBtn,#showAll,.mapctl,#askbar,.legend,#tourResume,.tabs')){
    const s=getComputedStyle(el);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)continue;
    const b=el.getBoundingClientRect();if(b.width&&b.height)out.push([b.left,b.top,b.right,b.bottom]);
  }
  return restingControls=out;
}

/* ---- which pins a view draws (pickPinsForView) */
function rectOf(ic,count){const [w,h]=boxOf(ic.isEvent,count),{x,y}=ic.pt;return ic.isEvent?[x-w/2,y-h/2,x+w/2,y+h/2]:[x-w/2,y-h,x+w/2,y];}
const touch=(a,b)=>over(grow(a,AIR-0.005),b);
function order(z,now){
  const b=map.getBounds(),w=b.getWest(),e=b.getEast(),so=b.getSouth(),n=b.getNorth(),all=picked.size>=cats.length,W=innerWidth,H=innerHeight;
  const seen=f=>{const [x,y]=f.geometry.coordinates;if(x<w||x>e||y<so||y>n)return null;const pt=map.project([x,y]);return pt.x<-30||pt.x>W+30||pt.y<-10||pt.y>H+50?null:pt;};
  const near=[],soon=[],tiers=[[],[],[],[]];
  for(const f of (window.NAVI_EVENTS?window.NAVI_EVENTS.features:[])){
    const p=f.properties;if(p.m!==current||!(all||picked.has(p.c)))continue;
    const t=new Date(p.s).getTime(),ahead=t-now;if(evOver(p,now)||ahead>SOON_WINDOW)continue;
    const pt=seen(f);if(!pt)continue;
    (ahead<=RED_WINDOW?near:soon).push({f,p,pt,xy:f.geometry.coordinates,isEvent:true,t,soon:ahead<=RED_WINDOW,live:ahead<LIVE_MS});
  }
  near.sort((a,b)=>a.t-b.t);soon.sort((a,b)=>a.t-b.t);
  for(const f of window.NAVI_PLACES.features){
    const p=f.properties;if(p.m!==current)continue;
    // Filter's kinds and Open now leave places out, never the one whose card is up: a tour goes to places the filter hides (24 Dec 2026)
    if(p.pid!==front&&(!picked.has(p.c)||(window.NAVI_OPEN_NOW&&!(window.NAVI_OPEN_OK&&NAVI_OPEN_OK(p)))))continue;
    const pt=seen(f);if(!pt)continue;
    tiers[p.r>0?tierOf(p):3].push({f,p,pt,xy:f.geometry.coordinates,isEvent:false});
  }
  for(const t of tiers)t.sort((a,b)=>b.p.r-a.p.r);
  // Every place shows at every zoom (Ammar, 26 Nov 2026: "All pins should show on the map at all times only governed by a per screen
  // limiter"): the everyday tier is no longer left off in the city view; it only comes after the rest, and the frame cap is the limit.
  const list=[...near,...tiers[0],...tiers[1],...soon,...tiers[2],...tiers[3]];
  // The open card's place comes first, so it stands as its own pin beside its scene, never folded into a bundle or left off by the cap
  // (cardscene.js, 24 Nov 2026: a place picked from search opened its card with no pin on the map).
  // It also comes when its tier would leave it off at this zoom.
  if(front!=null){
    const fi=list.findIndex(it=>!it.isEvent&&it.p.pid===front);
    if(fi>0)list.unshift(...list.splice(fi,1));
    else if(fi<0){const it=tiers[2].find(it=>it.p.pid===front);if(it)list.unshift(it);}
  }
  return list;
}
// the open card's pin stands alone: nothing joins it and no bundle takes it in
const isFront=ic=>front!=null&&!ic.lead.isEvent&&ic.lead.p.pid===front;
function choose(items,split){
  const icons=[];let ne=0,np=0;
  for(const it of items){
    let host=null;
    // it joins the first icon it would touch; zoomed in, also one in the same building however the two project
    const mine=rectOf(it,1);
    for(const ic of icons){if(isFront(ic))continue;if(touch(ic.rect,mine)||(split&&KM(ic.xy,it.xy)*1000<=SAME_BUILDING_M)){host=ic;break;}}
    if(host){host.members.push(it);continue;}
    // the cap is on icons: a lone pin and a bundle each take one, whatever the bundle holds
    if(it.isEvent){if(ne>=EVENT_CAP||(!split&&ne+np>=FRAME_CAP))continue;ne++;}
    else{if(split?np>=CLOSE_CAP:ne+np>=FRAME_CAP)continue;np++;}
    icons.push({isEvent:it.isEvent,lead:it,members:[it],pt:it.pt,xy:it.xy,rank:icons.length,rect:mine});
  }
  // Every group is a bundle at every zoom (26 Nov 2026), so no place that made the frame is hidden behind its group's strongest listing:
  // the bundle carries them all and its count says how many. A bundle is never drawn under or over another icon: one that touches it
  // is counted in it. With all of them kept the loop runs once.
  const groups=icons.filter(ic=>ic.members.length>1).sort((a,b)=>b.members.length-a.members.length||a.rank-b.rank);
  let owners=icons;
  for(let keep=groups.length;keep<=groups.length;keep++){
    const kept=new Set(groups.slice(0,keep)),gone=new Set();
    for(const ic of icons)ic.carried=kept.has(ic)?ic.members.slice():[ic.lead];
    for(let i=0;i<icons.length;i++){
      const b=icons[i];if(b.carried.length<2||gone.has(b))continue;
      for(let j=0;j<icons.length;j++){
        const o=icons[j];
        if(j===i||gone.has(o)||isFront(o)||(o.carried.length>1&&j<i)||!touch(rectOf(b,b.carried.length),rectOf(o,o.carried.length)))continue;
        b.carried.push(...o.carried);gone.add(o);
      }
    }
    owners=icons.filter(ic=>!gone.has(ic));
    const bundles=owners.filter(ic=>ic.carried.length>1).length;
    if(owners.length-bundles<=bundles*RATIO)break;
  }
  return owners;
}
const buildingsIn=q=>{try{return map.queryRenderedFeatures(q,{layers:['buildings']});}catch(e){return [];}};
/* Where a point above the ground lands on screen. The map only projects the ground, so the height is carried through the camera here:
   the tilt, the field of view and the padded centre are the map's own. Returns (ground point on screen, metres up) -> screen point. */
function lifter(){
  const W=map.getCanvas().clientWidth,H=map.getCanvas().clientHeight,pad=map.getPadding(),cx=W/2+((pad.left||0)-(pad.right||0))/2,cy=H/2+((pad.top||0)-(pad.bottom||0))/2;
  const th=map.getPitch()*Math.PI/180,sin=Math.sin(th),cos=Math.cos(th),fov=(map.getVerticalFieldOfView?map.getVerticalFieldOfView():36.87)*Math.PI/180,D=0.5*H/Math.tan(fov/2);
  const ppm=512*Math.pow(2,map.getZoom())/(40075016.686*Math.cos(map.getCenter().lat*Math.PI/180));
  return (pt,metres)=>{
    const sx=pt.x-cx,sy=cy-pt.y,y=sy*D/Math.max(1e-6,D*cos-sy*sin),x=sx*(y*sin+D)/D,z=metres*ppm,depth=Math.max(1,y*sin-z*cos+D);
    return {x:cx+D*x/depth,y:cy-D*(y*cos+z*sin)/depth};
  };
}
/* The ground on screen, fast. On a tilt the ground maps to the screen by one fixed 3 x 3 transform of the map's flat coordinates, so it is
   worked out once from four points the map projects itself, and ten thousand buildings then cost a few multiplications each. */
function ground(){
  const W=innerWidth,H=innerHeight,my=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI,c=map.getCenter(),ox=c.lng,oy=my(c.lat);
  const src=[[W*0.2,H*0.55],[W*0.8,H*0.55],[W*0.25,H*0.92],[W*0.75,H*0.92]].map(s=>{const l=map.unproject(s);return [l.lng-ox,my(l.lat)-oy,s[0],s[1]];});
  const A=[];for(const [x,y,u,v] of src){A.push([x,y,1,0,0,0,-u*x,-u*y,u]);A.push([0,0,0,x,y,1,-v*x,-v*y,v]);}
  for(let i=0;i<8;i++){let p=i;for(let r=i+1;r<8;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];if(Math.abs(A[i][i])<1e-12)return null;
    for(let r=0;r<8;r++){if(r===i)continue;const f=A[r][i]/A[i][i];for(let k=i;k<9;k++)A[r][k]-=f*A[i][k];}}
  const h=A.map((r,i)=>r[8]/r[i]);
  return (lng,lat)=>{const x=lng-ox,y=my(lat)-oy,w=h[6]*x+h[7]*y+1;return w<=1e-6?null:{x:(h[0]*x+h[1]*y+h[2])/w,y:(h[3]*x+h[4]*y+h[5])/w};};
}
/* What each building in view covers on screen, walls and roof: the box round its footprint and the same footprint lifted to its height,
   with how near the camera its base comes and how tall it stands on screen. The map's own query answers for footprints only, so on a
   tilt it misses the walls. */
function silhouettes(){
  const to=ground();if(!to)return [];
  // how far up the buildings are drawn at this zoom: the buildings layer's ramp, 30% at 12.5 to full at 13.2 (23 Nov 2026)
  const lift=lifter(),W=innerWidth,H=innerHeight,z=map.getZoom(),grown=z<12.5?0:Math.min(1,0.3+(z-12.5)),out=[];
  for(const b of footprints()){
    const [w,s,e,n]=b.box,h=b.h*grown;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,base=-Infinity,tall=0,ok=true;
    for(const c of [[w,s],[e,s],[e,n],[w,n]]){const p=to(c[0],c[1]);if(!p){ok=false;break;}const t=lift(p,h);
      x0=Math.min(x0,p.x,t.x);x1=Math.max(x1,p.x,t.x);y0=Math.min(y0,p.y,t.y);y1=Math.max(y1,p.y,t.y);if(p.y>base)base=p.y;tall=Math.max(tall,p.y-t.y);}
    if(!ok||x1<0||x0>W||y1<0||y0>H)continue;
    out.push({r:[x0,y0,x1,y1],base,tall,ring:b.ring,box:b.box});
  }
  return out;
}
/* The buildings the map holds, read from its tiles once and again only after new tiles arrive: asking the map for them is the slow part. */
let prints=null,printsStale=true;
function footprints(){
  if(prints&&!printsStale)return prints;
  // the buildings layer draws from 'bld' (23 Nov 2026), the same OpenFreeMap tiles; 'omt' only if that source is missing
  let feats=[];try{feats=map.querySourceFeatures(map.getSource('bld')?'bld':'omt',{sourceLayer:'building'});}catch(e){}
  prints=[];printsStale=false;
  for(const f of feats){
    const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[],h=+f.properties.render_height||10;
    for(const poly of polys){
      const ring=poly[0];let w=Infinity,e=-Infinity,s=Infinity,n=-Infinity;for(const v of ring){if(v[0]<w)w=v[0];if(v[0]>e)e=v[0];if(v[1]<s)s=v[1];if(v[1]>n)n=v[1];}
      prints.push({ring,box:[w,s,e,n],h});
    }
  }
  return prints;
}function name(owners,z,under,walls){
  const most=z<TIER_ZOOM?NAMES_FAR:NAMES_CLOSE,W=innerWidth,H=innerHeight,avoid=controls(),taken=[],named=new Map();
  // nor sits under the open card's scene (cardscene.js), so the place's own name reads beside its pin
  {const sc=window.NAVI_CARDSCENE&&NAVI_CARDSCENE.rect&&NAVI_CARDSCENE.rect();if(sc)avoid.push(sc);}
  // a name never covers a bundle or an event; a lone place with no name of its own gives way to one
  const bodies=owners.map(o=>({o,rect:rectOf(o,o.carried.length),bundle:o.carried.length>1||o.isEvent}));
  for(const o of owners){
    if(named.size>=most)break;
    if(o.isEvent||o.carried.length>1||o.behind)continue;
    const body=rectOf(o,1);if(taken.some(t=>over(t,body)))continue;
    const img=nameImage(o.lead.p);
    for(const [dx,dy] of spots(img.w,img.h)){
      const r=[o.pt.x+dx,o.pt.y+dy,o.pt.x+dx+img.w,o.pt.y+dy+img.h],air=grow(r,AIR);
      if(r[0]<0||r[1]<0||r[2]>W||r[3]>H)continue;
      // a name never covers any other pin (26 Nov 2026): the name gives way, so the pin is never left off for it
      if(bodies.some(b=>b.o!==o&&over(b.rect,air)))continue;
      if(taken.some(t=>over(t,air))||avoid.some(a=>over(a,air)))continue;
      // on a tilted view a name is placed only where no building stands, so it never covers one
      // on a tilt a name never covers a building that stands up on screen; the low ones far off may sit under it
      if(under&&walls.some(b=>b.tall>=24&&over(b.r,air)))continue;
      named.set(o,{img:img.id,off:[dx+img.w/2,dy+img.h/2]});taken.push(r);break;
    }
  }
  // Names keep clear of every pin (a pin behind a building too: it shows, faded, over the buildings, BEHIND), so every icon that made
  // the frame cap is drawn, the open card's own pin included.
  const shown=owners;
  return {shown,named,taken};
}

/* ---- buildings in front on a tilt */
const inRing=(xy,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>xy[1])!==(b[1]>xy[1])&&xy[0]<(b[0]-a[0])*(xy[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
let front=null,lastUnder=null,pingUnder=null,lastWalls=[],lastTaken=[];
// What the drawn pins, bundles, events and names cover on screen, for the database pins (dbpins.js) to keep clear of.
const tookOver=list=>{lastTaken=list;try{window.dispatchEvent(new Event('navi:pins'));}catch(e){}};
const underMode=()=>map.getPitch()>=TILT&&map.getZoom()>=BUILDINGS_FROM&&map.getZoom()<FRONT_ZOOM&&!!map.getLayer('buildings');
/* A live event's rings swell out from behind its circle, and on a tilt from behind the buildings too. */
function pings(under){
  if(under===pingUnder)return;pingUnder=under;
  for(const id of ['events-glow','events-ping','events-ping2'])if(map.getLayer(id))map.moveLayer(id,under?'buildings':'pins3d');
}
/* A pin is behind a building when the building covers the middle of its badge and stands in front of it: its base comes nearer the
   camera than the pin's foot, or the pin is inside it and it rises past the badge. A low building under a pin does not hide it. */
function covered(o,walls){
  const r=rectOf(o,o.carried.length),cx=(r[0]+r[2])/2,cy=o.isEvent?(r[1]+r[3])/2:r[1]+(r[3]-r[1]-12)/2,[x,y]=o.xy;
  return walls.some(b=>{
    if(cx<b.r[0]||cx>b.r[2]||cy<b.r[1]||cy>b.r[3])return false;
    const own=x>=b.box[0]&&x<=b.box[2]&&y>=b.box[1]&&y<=b.box[3]&&inRing(o.xy,b.ring);
    return own?b.tall>=o.pt.y-cy:b.base>o.pt.y+2;
  });
}

function setup(){
  if(!map.getLayer('pins3d')||map.getLayer('pins-under'))return;
  const pinLayout={'icon-image':['get','img'],'icon-anchor':['get','anchor'],'icon-size':1,'icon-allow-overlap':true,'icon-ignore-placement':true,'icon-pitch-alignment':'viewport','icon-rotation-alignment':'viewport','symbol-sort-key':['get','rank'],'symbol-z-order':'source'};
  const nameLayout={'icon-image':['get','img'],'icon-anchor':'center','icon-offset':['get','off'],'icon-size':1,'icon-allow-overlap':true,'icon-ignore-placement':true,'icon-pitch-alignment':'viewport','icon-rotation-alignment':'viewport'};
  const dim=['case',['==',['get','kind'],'event'],0.9*BEHIND,BEHIND];
  if(!map.getSource('pinnames'))map.addSource('pinnames',{type:'geojson',data:EMPTY});
  // the pins behind a building: over the buildings, under the pins in front (focusPins in index.html fades them)
  const over=map.getLayer('clusters')?'clusters':'pin-glow';
  map.addLayer({id:'pins-under',type:'symbol',source:'pinsrc',filter:['==',['get','u'],1],layout:pinLayout,paint:{'icon-opacity':dim}},over);
  map.addLayer({id:'names-under',type:'symbol',source:'pinnames',filter:['==',['get','u'],1],layout:nameLayout,paint:{'icon-opacity':BEHIND}},over);
  map.addLayer({id:'pin-names',type:'symbol',source:'pinnames',filter:['!=',['get','u'],1],layout:nameLayout},'events-glow');
  map.setFilter('pins3d',['!=',['get','u'],1]);
  map.setLayoutProperty('pin-labels','visibility','none');
  pingUnder=null;
}

let bundleSeq=0;const bundleGens=[],BUNDLE_GENS=4;
function refresh(){
  if(!ready||!map.getSource('pinsrc'))return;
  if(!iconFonts){fontsReady.then(refresh);return;}
  setup();
  const z=map.getZoom();
  if(mode!=='city'||!current||z<9){map.getSource('pinsrc').setData(EMPTY);map.getSource('events').setData(EMPTY);map.getSource('pinnames')&&map.getSource('pinnames').setData(EMPTY);pinBundles=[];bundleGens.length=0;tookOver([]);return;}
  // only each place's 'pt' is read here, so the small details/pt file is enough (detailsPt, 23 Nov 2026)
  if(!DET[current]&&typeof details==='function'){const m=current;(typeof detailsPt==='function'?detailsPt:details)(m).then(d=>{if(DET[m])return;DET[m]=d||{};if(current===m)refresh();});}
  const under=underMode(),split=z>=SPLIT_ZOOM,owners=choose(order(z,Date.now()),split);
  lastUnder=under;pings(under);

  const walls=under?silhouettes():[];
  lastWalls=walls;
  // Tilted and not yet zoomed in: a pin behind a building, or inside one that rises past it, is drawn faded over it (BEHIND). A pressed
  // pin comes forward; so does everything once zoomed in.
  for(const o of owners){
    o.behind=under&&!(front!=null&&o.carried.some(it=>it.p.pid===front&&!it.isEvent))&&covered(o,walls);
    o.under=o.behind;
  }
  const {shown,named,taken}=name(owners,z,under,walls);
  // AT-15 (5 Dec 2026, P19r): a bundle's id is never reused, and the bundles of the last few draws stay known, so a badge still drawn
  // from the draw before (the city turns while the new pins are on their way to the map) opens its own places, not "0 here".
  const gen={};
  let feats=shown.map((o,rank)=>{
    const p=o.lead.p,n=o.carried.length,u=o.under?1:0,anchor=o.isEvent?'center':'bottom';
    if(n>1){
      const bid=++bundleSeq,{kinds,more}=kindsOf(o.carried),l=o.lead;gen[bid]=o.carried.map(it=>it.f);
      const img=o.isEvent?`neb-${n}-${kinds.join('.')}-${+more}-${+l.soon}${+l.live}`:`nb-${n}-${kinds.join('.')}-${+more}`;
      ensure(img,()=>o.isEvent?eventImage(null,n,kinds,more,l.soon,l.live):placeImage(null,n,kinds,more));
      return {type:'Feature',geometry:{type:'Point',coordinates:o.xy},properties:{kind:'bundle',bid,rank,anchor,img,u,live:o.isEvent&&l.live?1:0,n:'',col:NEUTRAL}};
    }
    if(o.isEvent){
      const l=o.lead,img=`ne-${p.k}-${+l.soon}${+l.live}`;ensure(img,()=>eventImage(p.k,1,null,false,l.soon,l.live));
      return {type:'Feature',geometry:o.lead.f.geometry,properties:{...p,kind:'event',rank,anchor,img,u,live:l.live?1:0,n:p.t,col:evColOf(p.k)}};
    }
    const sel=front!=null&&p.pid===front,img='np-'+p.k+(sel?'-sel':'');ensure(img,()=>placeImage(p.k,1,null,false,sel));
    return {type:'Feature',geometry:o.lead.f.geometry,properties:{...p,kind:'place',rank,anchor,img,u,col:colOf(p.k,sel)}};
  });
  bundleGens.push(gen);if(bundleGens.length>BUNDLE_GENS)bundleGens.shift();
  pinBundles=Object.assign({},...bundleGens);
  // Zoomed in, every pin is drawn in front of the buildings (4 Dec 2026: see index.html, before refreshPins).
  map.getSource('pinsrc').setData({type:'FeatureCollection',features:feats});
  map.getSource('events').setData({type:'FeatureCollection',features:feats.filter(f=>f.properties.live)});
  const drawn=new Set(feats.map(f=>f.properties.pid));
  map.getSource('pinnames').setData({type:'FeatureCollection',features:[...named].filter(([o])=>drawn.has(o.lead.p.pid)).map(([o,nm])=>({type:'Feature',geometry:o.lead.f.geometry,properties:{img:nm.img,off:nm.off,pid:o.lead.p.pid,u:o.under?1:0}}))});
  tookOver([...shown.map(o=>rectOf(o,o.carried.length)),...taken]);
}

/* ---- pressing */
// a pid is the place's index in data.js; NAVI_PID finds it whether one city or every city is loaded (23 Nov 2026)
const placeOf=pid=>window.NAVI_PID[pid];
function openFeature(f){
  const p=f.properties;
  if(p.kind==='bundle'){openBundle(pinBundles[+p.bid]||[]);return;}
  const src=p.kind==='place'&&p.pid!=null?placeOf(p.pid):null;
  focusOn(src?src.properties:p,f.geometry.coordinates);showCard(src?src.properties:p,f.geometry.coordinates);
}
/* Pressing a building on a tilted view brings what is inside it forward: one place opens, several open as a list. */
function pressBuilding(e){
  // the building pressed is the one nearest the camera among those whose walls or roof are under the finger
  const {x,y}=e.point,hits=lastWalls.filter(b=>x>=b.r[0]&&x<=b.r[2]&&y>=b.r[1]&&y<=b.r[3]&&b.tall>=6).sort((a,b)=>b.base-a.base);
  if(!hits.length)return false;
  const all=picked.size>=cats.length,now=Date.now();
  const within=(f,b)=>{const c=f.geometry.coordinates;return c[0]>=b.box[0]&&c[0]<=b.box[2]&&c[1]>=b.box[1]&&c[1]<=b.box[3]&&inRing(c,b.ring);};
  let members=[];
  // the boxes are generous, so the first building under the finger that holds a listing is the one meant
  for(const b of hits){
    const inside=window.NAVI_PLACES.features.filter(f=>f.properties.m===current&&picked.has(f.properties.c)&&within(f,b)).sort((p,q)=>q.properties.r-p.properties.r);
    const shows=(window.NAVI_EVENTS?window.NAVI_EVENTS.features:[]).filter(f=>{const p=f.properties,t=new Date(p.s).getTime()-now;return p.m===current&&(all||picked.has(p.c))&&!evOver(p,now)&&t<SOON_WINDOW&&within(f,b);});
    members=[...shows,...inside];if(members.length)break;
  }
  if(!members.length)return true;
  if(members.length===1){const f=members[0];focusOn(f.properties,f.geometry.coordinates);showCard(f.properties,f.geometry.coordinates);}
  else openBundle(members);
  return true;
}
function wire(){
  map.on('click',e=>{
    if(!lastUnder||mode!=='city')return;
    if(map.queryRenderedFeatures(e.point,{layers:['pins3d','pin-names'].filter(id=>map.getLayer(id))}).length)return;
    // a pin behind a building shows over it, so pressing that pin opens it before the building is asked
    const f=map.queryRenderedFeatures(e.point,{layers:['pins-under','names-under'].filter(id=>map.getLayer(id))})[0];
    if(typeof pinsAway==='function'&&pinsAway(e,f&&f.properties.pid))return; // Metro mode: the pins are in shadow, the tap is the line's
    if(!f){pressBuilding(e);return;}
    if(f.layer.id==='names-under'){const s=placeOf(f.properties.pid);if(s){focusOn(s.properties,s.geometry.coordinates);showCard(s.properties,s.geometry.coordinates);}}
    else openFeature(f);
  });
  map.on('click','pin-names',e=>{if(typeof pinsAway==='function'&&pinsAway(e,e.features[0].properties.pid))return;const s=placeOf(e.features[0].properties.pid);if(s){focusOn(s.properties,s.geometry.coordinates);showCard(s.properties,s.geometry.coordinates);}});
  for(const id of ['pin-names']){map.on('mouseenter',id,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',id,()=>map.getCanvas().style.cursor='');}
  // the buildings take the front, or give it back, as soon as the tilt or the zoom crosses the line, not only once the map rests
  // not in a tour's flight: the tour draws the pins when it lands (refreshPins in index.html)
  let t=0;const check=()=>{if(underMode()!==lastUnder&&!t)t=setTimeout(()=>{t=0;if(!document.body.classList.contains('touring'))refresh();},60);};
  map.on('pitch',check);map.on('zoom',check);
  map.on('sourcedata',e=>{if((e.sourceId==='bld'||e.sourceId==='omt')&&e.tile)printsStale=true;});
}
/* A pressed pin comes in front of the buildings while it is open. */
const _focusOn=focusOn,_unfocus=unfocus;
focusOn=function(p,xy){front=p&&p.pid!=null?p.pid:null;const r=_focusOn(p,xy);refresh();return r;};
unfocus=function(back){front=null;const r=_unfocus(back);refresh();return r;};
window.focusOn=focusOn;window.unfocus=unfocus;

/* Draws every name and count again: after their fonts arrive late, or after the places were prepared again (index.html recount). Each
   image is removed and added back in the same task, so no frame is drawn without it. */
function redraw(){
  for(const id of nameSizes.keys())if(map.hasImage(id))map.removeImage(id);nameSizes.clear();
  for(const id of made.keys())if(/^(nb|neb)-/.test(id)){if(map.hasImage(id))map.removeImage(id);made.delete(id);}
  refresh();
}
/* A place picked from search comes in front the same way, without the camera move a press makes; closing its card lets it go. A stop of the
   tour does too (index.html lightStop): held at the start of its flight, drawn when the camera lands (draw false), and let go by drop when the
   tour leaves it, unless another pin is held by then. */
function hold(pid,draw=true){front=pid!=null?pid:null;if(draw)refresh();}
function drop(pid){if(front===pid)front=null;}
window.NAVI_PINS={refresh,redraw,boxOf,tierOf,underMode,lifter,silhouettes,hold,drop,sample,taken:()=>lastTaken,BEHIND,
  // the badge helpers, so the database pins are drawn in the same family
  draw:{canvas,rr,glyph,bevel,shade,PR,light:L,RED,RED_SIDE,L_SIDE,fill:fillOf,ink:inkOf,GLYPH,skin,mode:lookMode}};
/* The theme changed: every pin, bundle, event circle and name this file drew is let go and drawn again in the new colours. */
window.addEventListener('navitheme',()=>{
  try{for(const id of [...made.keys(),...nameSizes.keys()])if(map.hasImage(id))map.removeImage(id);}catch(e){}
  made.clear();nameSizes.clear();lastMode=lookMode();refresh();
});
/* Map or Satellite changed (satellite.js): on the light map that changes the body (white on the map, black over the photos) and the names (black on white on the map, white on dark over the photos), so both are drawn again. */
let lastMode=lookMode();
window.addEventListener('navimapmode',()=>{
  if(lookMode()===lastMode)return;lastMode=lookMode();
  try{for(const id of [...made.keys(),...nameSizes.keys()])if(map.hasImage(id))map.removeImage(id);}catch(e){}
  made.clear();nameSizes.clear();refresh();
});
/* Inter and Roboto Mono come from the Google Fonts sheet (#gfonts), which since 23 Nov 2026 no longer holds the page, so pins.js can run
   before its @font-face rules exist; fonts.load would then wait for nothing and the names would be drawn, and kept, in a fallback font.
   So: wait for the sheet (3 s at most, so pins still draw when Google Fonts is slow or blocked), make the browser read it (a style
   update: until then its faces are not in document.fonts), then wait for the faces. Whatever was drawn before the faces were in is
   drawn again once they are. */
const gcss=document.getElementById('gfonts'),sheetIn=()=>!gcss||gcss.media==='all';
const sheet=sheetIn()?Promise.resolve():new Promise(r=>{gcss.addEventListener('load',r,{once:true});gcss.addEventListener('error',r,{once:true});});
const faces=()=>{void document.documentElement.offsetWidth;return Promise.all([document.fonts.load(NAME_FONT,'Ag'),document.fonts.load(CAT_FONT,'Ag'),document.fonts.load("700 14px 'Roboto Mono'",'0')]).catch(()=>{});};
const WANT=[['Inter','600'],['Inter','400'],['Roboto Mono','700']];
const facesIn=()=>WANT.every(([fam,w])=>[...document.fonts].some(f=>f.family.replace(/["']/g,'')===fam&&String(f.weight)===w&&f.status==='loaded'));
Promise.race([sheet,new Promise(r=>setTimeout(r,3000))]).then(faces).then(()=>{
  const go=()=>{
    wire();refresh();if(facesIn())return;
    let done=false;const again=()=>{if(done||!facesIn())return;done=true;document.fonts.removeEventListener('loadingdone',again);redraw();};
    document.fonts.addEventListener('loadingdone',again);sheet.then(faces).then(again);
  };
  ready?go():map.once('load',go);
});
})();
