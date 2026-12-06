/* 3D scenes for NAVI's tour (Ammar, 19 November 2026): "For every category,
   display its 3d animation like the current crowd animation. Have them move
   like that." Each scene is a set of actors standing on the ground around the
   place, in metres east and north of it. Every frame each actor is projected
   through the map's own camera (map.project), so the scene sits in the city in
   3D: it turns, tilts and scales with the map, nearer actors drawn over
   farther ones, exactly as the tour's crowd does. Which scene a place gets is
   still scenes.js's sceneOf.
   The character kit (Ammar, 23 November 2026: "cuter, cooler, funnier,
   colorful, but still uniform"): every figure is a chibi (big round head, small
   body, a face that shows its mood), with props, a dog and little effects, and
   every colour comes from one palette (PALS) so all scenes match. The palette
   has two modes, NAVI_SCENES3D.palette = 'color' (default: a small accent set
   tuned to sit with #FF1238) or 'red' (only the official reds, white and
   greys), each with a light-map variant chosen from NAVI_THEME at draw time.
   Round 2 (same day): hair is neutral per actor (PALS hair ramp) so friends are not clones, hero props and bubbles are
   bigger for phone scale, effects stay full strength and shrink away instead of fading to mud, and every place scene
   (sports, park, stage, cinema, shops...) is built from the same kit set pieces (pbox, kTree, kCar, kBall...).
   Round 3 (same day): every sport and venue is a setup-and-payoff story (shot, goal, catch, strike, BOO, BEEP...), sports
   get a wider pitch, effects never shrink to specks or fade to mud, light beams and pools sit under the figures, each
   mood keeps to two accents + red, and the red palette separates figures with white and grey bodies. */
(function(){
'use strict';
const TAU=Math.PI*2,SPREAD=1.7; // smaller (Ammar, 23 Nov 2026), with U below
const api={palette:'color'};    // 'color' | 'red'; read every frame, so a switch shows at once

/* ---- the palette: every colour a scene uses comes from here ---- */
const HEX={red:'#FF1238',red2:'#D60F2F',red3:'#990B22',red4:'#5C0614',white:'#FFFFFF',
  coral:'#FF6B5A',amber:'#FFB547',mint:'#3DDC97',sky:'#4DA3FF',lilac:'#A68BFF',cocoa:'#B07A55'};
/* Each mood (and scene theme) uses at most two accents beside the red. Water
   (sweat, tears, rain) is always sky in 'color' mode: the one shared exception.
   In 'red' mode water is white on the dark map and grey on the light one, so a
   sweat drop never reads as blood. */
const SETS={happy:['amber','coral'],sad:['sky','lilac'],chill:['mint','sky'],party:['lilac','amber'],quiet:['lilac','mint'],
  pro:['sky','cocoa'],fun:['coral','mint'],focus:['coral','sky'],sleepy:['lilac','sky'],coffee:['cocoa','amber'],dog:['cocoa','mint'],gym:['amber','sky']};
const MOODS={idle:1,happy:1,sad:1,chill:1,party:1,quiet:1,pro:1,fun:1,focus:1,sleepy:1,hush:1,dizzy:1};
/* Which colour set and which default face each kind of scene gets. A kind named
   like a set or a mood ('sad', 'coffee', 'gym') gets that one without an entry. */
const SET_OF={park:'dog',club:'party',sports:'fun',concert:'party',restaurant:'happy',cafe:'coffee',bar:'coffee',museum:'quiet',
  shopping:'happy',stage:'fun',fastfood:'fun',grocery:'happy',movies:'quiet',arcade:'fun',amusement:'fun',fitness:'gym',
  family:'happy',cars:'pro',travel:'chill',salon:'chill',professional:'pro',work:'pro',dogwalk:'dog',walkdog:'dog'};
const FACE_OF={park:'happy',club:'party',sports:'focus',concert:'party',restaurant:'happy',cafe:'chill',bar:'happy',museum:'quiet',
  shopping:'happy',stage:'fun',fastfood:'happy',grocery:'idle',movies:'quiet',arcade:'fun',amusement:'fun',fitness:'focus',
  family:'happy',cars:'pro',travel:'chill',salon:'chill',professional:'pro',work:'pro',coffee:'chill',dog:'happy',dogwalk:'happy',walkdog:'happy',gym:'focus'};
function makePal(mode,light){
  const red=mode==='red',ink=light?'#2B2D36':'#0B0B0E';
  const acc=red?{coral:HEX.red,amber:HEX.red,lilac:HEX.red,mint:HEX.red2,sky:HEX.red2,cocoa:HEX.red2}
               :{coral:HEX.coral,amber:HEX.amber,mint:HEX.mint,sky:HEX.sky,lilac:HEX.lilac,cocoa:HEX.cocoa};
  const P={mode,light,acc,red:HEX.red,red2:HEX.red2,red3:HEX.red3,red4:HEX.red4,white:HEX.white,
    pop:light?'#2B2D36':'#FFFFFF',popRGB:light?'43,45,54':'255,255,255',   // the colour that stands out from the ground
    face:'#FFFFFF',feat:light?'#2B2D36':'#17181E',ink,leg:light?'#2B2D36':'#E6E7EC',
    glow:light?'rgba(255,18,56,.3)':'rgba(255,18,56,.8)',blur:light?3:6,
    shadow:light?'rgba(43,45,54,.16)':'rgba(0,0,0,.55)',
    line:light?'rgba(43,45,54,.6)':'rgba(255,255,255,.75)',
    steam:light?'rgba(43,45,54,.5)':'rgba(255,255,255,.8)',
    paper:'#FFFFFF',spark:light?HEX.red:'#FFFFFF',
    blush:red?'rgba(255,18,56,.55)':'rgba(255,107,90,.8)',
    grey:light?'#8A8D99':'#8E91A0',grey2:light?'#5B5E6B':'#C9CBD3',cloud:light?'#C4C7D0':'#D5D7DE',
    water:red?(light?'#5B5E6B':'#FFFFFF'):HEX.sky,dog:red?'#FFFFFF':light?HEX.cocoa:'#C8926A',
    // hair is neutral (never a scene accent), one of four per actor, so friends are individuals, not clones
    hair:red?(light?[HEX.red4,'#2B2D36','#8A8D99',HEX.red3]:['#C9CBD3',HEX.red2,'#6E7180','#8E91A0'])
            :(light?[HEX.cocoa,'#2B2D36',HEX.red4,'#8A8D99']:['#C8926A','#4A4D5C',HEX.red3,'#A3A6B3']),
    wood:red?(light?HEX.red3:HEX.red2):light?HEX.cocoa:'#C8926A',   // trunks, counters, benches
    leaf:red?(light?'#8A8D99':'#FFFFFF'):HEX.mint,                  // fronds and canopies (never red: red leaves look scorched)
    zz:red?(light?'#2B2D36':'#FFFFFF'):HEX.lilac,                   // every Zzz, in any scene, is the sleepy colour
    silver:light?'#E6E7EC':'#C9CBD3',sets:{}};
  for(const k in SETS){
    const a1=red?HEX.red:acc[SETS[k][0]],a2=red?HEX.red2:acc[SETS[k][1]];
    P.sets[k]={a1,a2,
      crowd:red?[HEX.red,'#FFFFFF',light?'#8A8D99':'#C9CBD3',HEX.red2]:[a1,a2,HEX.red,'#FFFFFF'],    // bodies in a crowd (red mode: red, white, grey so figures separate)
      conf:red?[HEX.red,HEX.red2,'#FFFFFF',HEX.red]:[HEX.red,a1,a2,'#FFFFFF']}; // confetti, lights: red, the two accents, white (never ink)
  }
  // a set's Zzz and its sigh puffs stay inside the set's own accents (chill is mint + sky, so its Zzz is sky)
  if(!red)P.sets.chill.zz=HEX.sky;
  return P;
}
const PALS={colorD:makePal('color',false),colorL:makePal('color',true),redD:makePal('red',false),redL:makePal('red',true)};
/* What the frame being drawn shares with every actor: palette, time, the scene's colour set and face, the actor's index. */
const CUR={P:PALS.colorD,t:0,set:'fun',face:'idle',i:0};
function isLight(){try{return !!(window.NAVI_THEME&&NAVI_THEME.light&&NAVI_THEME.light());}catch(e){return false;}}
function usePal(){CUR.P=PALS[(api.palette==='red'?'red':'color')+(isLight()?'L':'D')];return CUR.P;}
/* A colour by role: 'a1'/'a2' (the scene set's accents), a palette field ('red','pop','face','ink','grey'...),
   an accent name ('mint'...), or a literal '#hex'/'rgba(...)'. */
function col(r,set){
  const P=CUR.P;if(!r)return P.pop;
  if(r.charCodeAt(0)===35||r.charCodeAt(0)===114&&r.charCodeAt(1)===103)return r;
  if(r==='a1'||r==='a2'){const S=P.sets[set||CUR.set]||P.sets.fun;return r==='a1'?S.a1:S.a2;}
  return P[r]||P.acc[r]||P.pop;
}
const setOf=o=>CUR.P.sets[(o&&o.set)||CUR.set]||CUR.P.sets.fun;
const glow=(c,on)=>{c.shadowColor=on?CUR.P.glow:'transparent';c.shadowBlur=on?CUR.P.blur:0;};
const ink=(c,w)=>{c.strokeStyle=CUR.P.ink;c.lineWidth=w;c.stroke();};

/* ---- the older primitives (stages, tables, balls, cars, trees), now palette-aware ---- */
function shadow(c,P,u,r){glow(c,false);c.fillStyle=CUR.P.shadow;c.beginPath();c.ellipse(P.x,P.y+0.6*u,r*u,r*0.36*u,0,0,TAU);c.fill();}
const rgbOf=rgb=>!rgb||rgb==='255,255,255'?CUR.P.popRGB:rgb;
function ball(c,P,U,z,r,colr){
  glow(c,false);c.fillStyle=CUR.P.shadow;c.beginPath();c.ellipse(P.x,P.y+0.3*U,r*U,r*0.4*U,0,0,TAU);c.fill();
  c.fillStyle=!colr||colr==='#ffffff'?CUR.P.pop:colr;glow(c,true);c.beginPath();c.arc(P.x,P.y-z*U,r*U,0,TAU);c.fill();glow(c,false);
}
/* An upright panel standing on the ground: a stage, a counter, a cabinet, a screen. */
function slab(c,P,U,w,h,o){
  o=o||{};const x=P.x-w*U/2,y=P.y-((o.lift||0)+h)*U;
  glow(c,true);c.fillStyle=`rgba(${rgbOf(o.rgb)},${o.fill!=null?o.fill:0.12})`;c.fillRect(x,y,w*U,h*U);
  c.strokeStyle=`rgba(${CUR.P.popRGB},.9)`;c.lineWidth=1.2;c.strokeRect(x,y,w*U,h*U);glow(c,false);
}
/* A patch on the ground: a table, a pool of light. Its screen shape comes from the camera. */
function disc(c,P,G,R,rgb,a){const g=G(R);glow(c,false);c.fillStyle=`rgba(${rgbOf(rgb)},${a})`;c.beginPath();c.ellipse(P.x,P.y,g.rx,g.ry,0,0,TAU);c.fill();}
function car(c,P,U){
  shadow(c,P,U,2.6);glow(c,true);c.fillStyle=`rgba(${CUR.P.popRGB},.9)`;c.fillRect(P.x-2.5*U,P.y-1.6*U,5*U,1.2*U);
  c.fillRect(P.x-1.4*U,P.y-2.5*U,2.6*U,0.95*U);glow(c,false);
  c.fillStyle=CUR.P.light?'#F6F6F8':'#050506';c.beginPath();c.arc(P.x-1.5*U,P.y-0.35*U,0.5*U,0,TAU);c.arc(P.x+1.5*U,P.y-0.35*U,0.5*U,0,TAU);c.fill();
}
function tree(c,P,U){
  const Q=CUR.P;shadow(c,P,U,1.8);glow(c,true);c.fillStyle=Q.pop;c.fillRect(P.x-0.3*U,P.y-3*U,0.6*U,3*U);
  c.fillStyle=Q.mode==='red'?`rgba(${Q.popRGB},.2)`:Q.light?'rgba(61,220,151,.55)':'rgba(61,220,151,.35)';
  c.strokeStyle=`rgba(${Q.popRGB},.9)`;c.lineWidth=1.2;c.beginPath();c.arc(P.x,P.y-4.6*U,2.2*U,0,TAU);c.fill();c.stroke();glow(c,false);
}
function wheel(c,P,U,t){
  const Q=CUR.P,R=7.5*U,cy=P.y-9.5*U;glow(c,true);c.strokeStyle=`rgba(${Q.popRGB},.9)`;c.lineWidth=1.3;
  c.beginPath();c.moveTo(P.x-3.5*U,P.y);c.lineTo(P.x,cy);c.lineTo(P.x+3.5*U,P.y);c.stroke();
  c.beginPath();c.arc(P.x,cy,R,0,TAU);c.stroke();
  const cf=(Q.sets[CUR.set]||Q.sets.fun).conf;
  for(let i=0;i<8;i++){const a=t*0.5+i*TAU/8,gx=P.x+Math.cos(a)*R,gy=cy+Math.sin(a)*R;
    c.beginPath();c.moveTo(P.x,cy);c.lineTo(gx,gy);c.stroke();c.fillStyle=cf[i%4];c.fillRect(gx-0.7*U,gy,1.4*U,1.2*U);}
  glow(c,false);
}

/* ---- little shapes the kit draws with, in the actor's own units ---- */
function heartPath(c,x,y,r){c.moveTo(x,y+r);c.bezierCurveTo(x-r*1.7,y-r*0.2,x-r*0.8,y-r*1.5,x,y-r*0.55);c.bezierCurveTo(x+r*0.8,y-r*1.5,x+r*1.7,y-r*0.2,x,y+r);}
function starPath(c,x,y,r){c.moveTo(x,y-r);c.quadraticCurveTo(x,y,x+r,y);c.quadraticCurveTo(x,y,x,y+r);c.quadraticCurveTo(x,y,x-r,y);c.quadraticCurveTo(x,y,x,y-r);}
function star5(c,x,y,r){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*0.45:r;i?c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q):c.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}c.closePath();}
function dropPath(c,x,y,r){c.moveTo(x,y-r*1.6);c.bezierCurveTo(x+r*1.2,y-r*0.2,x+r,y+r,x,y+r);c.bezierCurveTo(x-r,y+r,x-r*1.2,y-r*0.2,x,y-r*1.6);}
function rrect(c,x,y,w,h,r){c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function notePath(c,x,y,r){c.ellipse(x,y,r*0.62,r*0.46,-0.4,0,TAU);}
const backOut=k=>{const q=k-1;return 1+2.70158*q*q*q+1.70158*q*q;};

/* ---- effects, drawn in units around (x, y); n pieces, s size ---- */
function steam(c,t,x,y,n,s,lw){
  const ga=c.globalAlpha;c.strokeStyle=CUR.P.steam;c.lineWidth=(lw||0.22)*s;c.lineCap='round';
  for(let i=0;i<n;i++){const k=(t*0.55+i/n+i*0.13)%1,ox=x+(i-(n-1)/2)*0.38*s,oy=y-k*1.5*s,w=Math.sin(t*2.2+i*2.3)*0.24*s;
    c.globalAlpha=ga*Math.min(1,Math.sin(k*Math.PI)*1.8);c.beginPath();c.moveTo(ox,oy);c.bezierCurveTo(ox+w+0.28*s,oy-0.3*s,ox-w-0.28*s,oy-0.62*s,ox+w*0.5,oy-0.95*s);c.stroke();}
  c.globalAlpha=ga;
}
/* Full strength for most of their life (faint effects die on onyx and on the white map), fading only at the end. */
const lifeA=k=>k<0.08?k/0.08:k>0.8?(1-k)/0.2:1;
function hearts(c,t,x,y,n,s,S){
  const ga=c.globalAlpha,L=CUR.P.light;
  for(let i=0;i<n;i++){const k=(t*0.4+i/n)%1,hx=x+(i-(n-1)/2)*0.6*s+Math.sin(k*5+i)*0.3*s,hy=y-k*2.4*s,r=(0.26+k*0.16)*s*(k>0.8?(1-k)/0.2:1);   // shrink away, never fade to brown
    if(r<0.1*s)continue;c.globalAlpha=ga*(k<0.08?k/0.08:1);c.fillStyle=i%2?S.a1:CUR.P.red;c.beginPath();heartPath(c,hx,hy,r);c.fill();
    if(L){c.strokeStyle=CUR.P.ink;c.lineWidth=0.08*s;c.stroke();}}
  c.globalAlpha=ga;
}
function sparkles(c,t,x,y,n,r,S){
  const ga=c.globalAlpha;
  for(let i=0;i<n;i++){const a=i*2.4+t*0.4,d=r*(0.55+((i*37)%10)/22),tw=Math.max(0,Math.sin(t*3.4+i*1.9));
    if(tw<0.3)continue;c.fillStyle=i%2?S.a2:CUR.P.spark;c.beginPath();starPath(c,x+Math.cos(a)*d,y+Math.sin(a)*d*0.75,0.5*tw);c.fill();}
  c.globalAlpha=ga;
}
function notes(c,t,x,y,n,s,S){
  const ga=c.globalAlpha,P=CUR.P;c.lineCap='round';
  for(let i=0;i<n;i++){const k=(t*0.42+i/n)%1,nx=x+(i-(n-1)/2)*0.7*s+Math.sin(k*6+i*2)*0.35*s,ny=y-k*2.3*s,r=0.42*s*(k>0.6?Math.max(0.01,(1-k)/0.4):1),cl=i%3===0?S.a1:i%3===1?(P.light?P.red:'#FFFFFF'):S.a2;
    if(r<0.12*s)continue;
    c.globalAlpha=ga*(k<0.08?k/0.08:1);c.fillStyle=cl;c.strokeStyle=cl;c.lineWidth=r*0.26;
    c.beginPath();notePath(c,nx,ny,r);c.fill();if(P.light){c.strokeStyle=P.ink;c.lineWidth=r*0.16;c.stroke();c.strokeStyle=cl;c.lineWidth=r*0.26;}
    c.beginPath();c.moveTo(nx+r*0.55,ny-r*0.1);c.lineTo(nx+r*0.55,ny-r*2.1);c.quadraticCurveTo(nx+r*1.4,ny-r*1.7,nx+r*1.2,ny-r*1.05);c.stroke();}
  c.globalAlpha=ga;
}
/* A burst of a dozen big flakes thrown wide (a 140 degree cone), fluttering as they fall. */
function confetti(c,t,x,y,n,s,S){
  const ga=c.globalAlpha,cyc=2.2,k=(((t%cyc)+cyc)%cyc)/cyc,tau=k*cyc,L=CUR.P.light;
  if(k<0.08){c.globalAlpha=ga*(1-k/0.08);c.fillStyle=CUR.P.spark;c.beginPath();starPath(c,x,y,0.9*s*(0.5+k*6));c.fill();}
  for(let i=0;i<n;i++){const a=-Math.PI/2+(((i*0.618)%1)-0.5)*2.44,v=(3.7+((i*37)%10)*0.3)*s,
    px=x+Math.cos(a)*v*tau*0.8+Math.sin(t*5+i*2)*0.25*s*tau,py=y+Math.sin(a)*v*tau*0.85+2.6*s*tau*tau,
    fl=Math.cos(t*9+i),w=0.6*s*Math.abs(fl)+0.08*s,h=0.34*s;
    c.globalAlpha=ga*(k>0.6?(1-k)/0.4:1);c.fillStyle=S.conf[i%4];
    c.save();c.translate(px,py);c.rotate(Math.sin(t*9+i)*0.9);c.fillRect(-w/2,-h/2,w,h);
    if(L){c.strokeStyle=CUR.P.ink;c.lineWidth=0.06*s;c.strokeRect(-w/2,-h/2,w,h);}c.restore();}
  c.globalAlpha=ga;
}
function zzz(c,t,x,y,s,S){
  const ga=c.globalAlpha,P=CUR.P;c.lineJoin='round';c.lineCap='round';
  for(let i=0;i<3;i++){const k=(t*0.45+i/3)%1,zx=x+k*1.0*s+Math.sin(k*6)*0.12*s,zy=y-k*1.9*s,r=(0.22+0.26*k)*s;
    c.globalAlpha=ga*(k<0.15?k/0.15:k>0.75?(1-k)/0.25:1);c.beginPath();c.moveTo(zx-r,zy-r);c.lineTo(zx+r,zy-r);c.lineTo(zx-r,zy+r);c.lineTo(zx+r,zy+r);
    if(P.light||P.mode!=='red'){c.strokeStyle=P.ink;c.lineWidth=0.3*s;c.stroke();}
    c.strokeStyle=(S&&S.zz)||P.zz;c.lineWidth=0.17*s;c.stroke();}
  c.globalAlpha=ga;
}
/* A comic pout: a red anger mark (four bent strokes) that pops and pulses beside the head, at full strength. */
function fume(c,t,x,y,s){
  const P=CUR.P,k=(t*2.2)%1,sc=(k<0.15?backOut(k/0.15):1-0.25*Math.sin((k-0.15)/0.85*Math.PI))*s;
  c.save();c.translate(x+1.35*s,y-1.2*s);c.scale(sc,sc);c.lineCap='round';c.beginPath();
  for(let i=0;i<4;i++){const ca=Math.cos(i*Math.PI/2),sa=Math.sin(i*Math.PI/2),q=(px,py)=>[px*ca-py*sa,px*sa+py*ca];
    const A=q(0.16,-0.5),B=q(0.2,-0.2),C=q(0.5,-0.16);c.moveTo(A[0],A[1]);c.quadraticCurveTo(B[0],B[1],C[0],C[1]);}
  c.strokeStyle=P.ink;c.lineWidth=0.34;c.stroke();c.strokeStyle=P.red;c.lineWidth=0.2;c.stroke();c.restore();
}
function drop(c,x,y,r){const P=CUR.P;c.fillStyle=P.water;c.beginPath();dropPath(c,x,y,r);c.fill();if(P.light||P.mode==='red'){c.strokeStyle=P.ink;c.lineWidth=r*0.3;c.stroke();}}
function sweat(c,t,x,y,s){const ga=c.globalAlpha,k=(t*0.75)%1;c.globalAlpha=ga*(1-k*k);drop(c,x,y+k*0.7*s,0.24*s);c.globalAlpha=ga;}
function rainCloud(c,t,x,y,s,sad,fall,drops){
  const P=CUR.P,ga=c.globalAlpha,F=fall==null?1.9:fall,rm=P.mode==='red'&&!P.light;c.lineCap='round';
  if(drops!==false)for(let i=0;i<4;i++){const k=(t*1.3+i*0.29)%1,dx=x+(-0.75+i*0.5)*s,dy=y+0.4*s+k*F*s;   // short slanted drops, full strength, stopping at hat height
    c.globalAlpha=ga*(k<0.75?1:(1-k)/0.25)*(rm?0.75:1);c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-0.08*s,dy+0.3*s);
    if(P.light){c.strokeStyle=P.ink;c.lineWidth=0.2*s;c.stroke();}
    c.strokeStyle=rm?'#FFB3C0':P.water;c.lineWidth=0.12*s;c.stroke();}
  c.globalAlpha=ga;c.fillStyle=P.cloud;c.beginPath();
  c.arc(x-0.62*s,y,0.5*s,Math.PI*0.5,Math.PI*1.5);c.arc(x-0.05*s,y-0.32*s,0.66*s,Math.PI*1.1,Math.PI*1.95);c.arc(x+0.66*s,y,0.46*s,Math.PI*1.4,Math.PI*0.5);c.closePath();
  c.fill();c.save();c.clip();c.fillStyle=P.light?'rgba(43,45,54,.22)':'rgba(43,45,54,.38)';c.fillRect(x-1.3*s,y+0.12*s,2.6*s,0.5*s);c.restore();   // a darker underside
  ink(c,0.1*s);
  if(sad!==false){c.fillStyle=P.feat;c.beginPath();c.arc(x-0.28*s,y-0.12*s,0.07*s,0,TAU);c.arc(x+0.22*s,y-0.12*s,0.07*s,0,TAU);c.fill();
    c.strokeStyle=P.feat;c.lineWidth=0.07*s;c.beginPath();c.arc(x-0.03*s,y+0.2*s,0.16*s,Math.PI*1.15,Math.PI*1.85);c.stroke();}
}
function bubbles(c,t,x,y,n,s){
  const P=CUR.P,ga=c.globalAlpha;c.lineWidth=0.09*s;
  for(let i=0;i<n;i++){const k=(t*0.35+i/n)%1,bx=x+Math.sin(t*2+i*1.9)*0.35*s+(i-(n-1)/2)*0.45*s,by=y-k*2.8*s,r=(0.18+0.12*((i*7)%3))*s;
    c.globalAlpha=ga*(1-k);c.strokeStyle=P.line;c.beginPath();c.arc(bx,by,r,0,TAU);c.stroke();
    c.fillStyle=P.spark;c.beginPath();c.arc(bx-r*0.35,by-r*0.35,r*0.22,0,TAU);c.fill();}
  c.globalAlpha=ga;
}
/* Tiny icons for the emote bubble, centred on (x, y), r about half their size. */
function icon(c,name,x,y,r,S){
  const P=CUR.P;c.lineCap='round';c.lineJoin='round';
  switch(name){
    case 'heart':c.fillStyle=P.red;c.beginPath();heartPath(c,x,y+r*0.1,r*0.75);c.fill();break;
    case 'note':case 'music':c.fillStyle=S.a1;c.strokeStyle=S.a1;c.lineWidth=r*0.22;c.beginPath();notePath(c,x-r*0.25,y+r*0.45,r*0.75);c.fill();
      c.beginPath();c.moveTo(x+r*0.18,y+r*0.4);c.lineTo(x+r*0.18,y-r*0.8);c.quadraticCurveTo(x+r*0.85,y-r*0.5,x+r*0.7,y);c.stroke();break;
    case 'coffee':c.fillStyle=S.a2===P.acc.cocoa?S.a2:S.a1;c.beginPath();rrect(c,x-r*0.6,y-r*0.3,r*0.95,r*0.9,r*0.18);c.fill();
      c.strokeStyle=c.fillStyle;c.lineWidth=r*0.18;c.beginPath();c.arc(x+r*0.4,y+r*0.12,r*0.24,-Math.PI/2,Math.PI/2);c.stroke();
      c.strokeStyle=P.grey;c.lineWidth=r*0.13;c.beginPath();c.moveTo(x-r*0.3,y-r*0.45);c.quadraticCurveTo(x-r*0.1,y-r*0.7,x-r*0.3,y-r*0.95);c.moveTo(x+r*0.05,y-r*0.45);c.quadraticCurveTo(x+r*0.25,y-r*0.7,x+r*0.05,y-r*0.95);c.stroke();break;
    case 'star':c.fillStyle=S.a1;c.beginPath();star5(c,x,y+r*0.05,r*0.85);c.fill();break;
    case 'sun':c.fillStyle=S.a1;c.strokeStyle=S.a1;c.lineWidth=r*0.14;c.beginPath();c.arc(x,y,r*0.42,0,TAU);c.fill();
      c.beginPath();for(let i=0;i<8;i++){const a=i*TAU/8;c.moveTo(x+Math.cos(a)*r*0.6,y+Math.sin(a)*r*0.6);c.lineTo(x+Math.cos(a)*r*0.85,y+Math.sin(a)*r*0.85);}c.stroke();break;
    case 'bolt':c.fillStyle=S.a1;c.beginPath();c.moveTo(x+r*0.2,y-r*0.9);c.lineTo(x-r*0.5,y+r*0.1);c.lineTo(x-r*0.05,y+r*0.1);c.lineTo(x-r*0.25,y+r*0.9);c.lineTo(x+r*0.5,y-r*0.15);c.lineTo(x+r*0.05,y-r*0.15);c.closePath();c.fill();break;
    case 'rain':c.fillStyle=P.grey;c.beginPath();c.arc(x-r*0.3,y-r*0.2,r*0.35,0,TAU);c.arc(x+r*0.2,y-r*0.35,r*0.42,0,TAU);c.arc(x+r*0.5,y-r*0.1,r*0.3,0,TAU);c.fill();
      c.strokeStyle=P.water;c.lineWidth=r*0.14;c.beginPath();c.moveTo(x-r*0.3,y+r*0.35);c.lineTo(x-r*0.4,y+r*0.7);c.moveTo(x+r*0.2,y+r*0.35);c.lineTo(x+r*0.1,y+r*0.7);c.stroke();break;
    case 'zzz':c.strokeStyle=P.zz;c.lineWidth=r*0.18;c.beginPath();c.moveTo(x-r*0.5,y-r*0.5);c.lineTo(x+r*0.5,y-r*0.5);c.lineTo(x-r*0.5,y+r*0.5);c.lineTo(x+r*0.5,y+r*0.5);c.stroke();break;
    case 'dots':c.fillStyle=P.feat;c.beginPath();for(let i=-1;i<=1;i++)c.arc(x+i*r*0.55,y,r*0.16,0,TAU);c.fill();break;
    case 'paw':c.fillStyle=S.a2===P.acc.cocoa||S.a1===P.acc.cocoa?P.acc.cocoa:P.red;c.beginPath();c.ellipse(x,y+r*0.3,r*0.38,r*0.3,0,0,TAU);c.fill();
      c.beginPath();for(let i=0;i<3;i++){c.moveTo(x+(i-1)*r*0.4+r*0.18,y-r*0.3+(i===1?-r*0.15:0));c.arc(x+(i-1)*r*0.4,y-r*0.3+(i===1?-r*0.15:0),r*0.18,0,TAU);}c.fill();break;
    case 'dumbbell':c.strokeStyle=P.grey2;c.lineWidth=r*0.16;c.beginPath();c.moveTo(x-r*0.6,y);c.lineTo(x+r*0.6,y);c.stroke();
      c.fillStyle=P.red;c.fillRect(x-r*0.8,y-r*0.42,r*0.3,r*0.84);c.fillRect(x+r*0.5,y-r*0.42,r*0.3,r*0.84);break;
    case 'bang':c.fillStyle=P.red;c.beginPath();rrect(c,x-r*0.15,y-r*0.8,r*0.3,r*1.05,r*0.14);c.arc(x,y+r*0.62,r*0.16,0,TAU);c.fill();break;
    case 'ask':c.strokeStyle=S.a1;c.lineWidth=r*0.24;c.beginPath();c.arc(x,y-r*0.3,r*0.38,Math.PI*1.05,Math.PI*2.35);c.lineTo(x,y+r*0.25);c.stroke();
      c.fillStyle=S.a1;c.beginPath();c.arc(x,y+r*0.68,r*0.15,0,TAU);c.fill();break;
    case 'smile':c.fillStyle=S.a1;c.beginPath();c.arc(x,y,r*0.75,0,TAU);c.fill();c.fillStyle=P.feat;c.beginPath();c.arc(x-r*0.26,y-r*0.15,r*0.1,0,TAU);c.arc(x+r*0.26,y-r*0.15,r*0.1,0,TAU);c.fill();
      c.strokeStyle=P.feat;c.lineWidth=r*0.1;c.beginPath();c.arc(x,y+r*0.05,r*0.35,0.15*Math.PI,0.85*Math.PI);c.stroke();break;
    case 'laptop':c.fillStyle=P.grey2;c.beginPath();rrect(c,x-r*0.65,y-r*0.6,r*1.3,r*0.9,r*0.1);c.fill();c.fillStyle=S.a1;c.fillRect(x-r*0.5,y-r*0.47,r,r*0.64);
      c.fillStyle=P.grey;c.fillRect(x-r*0.85,y+r*0.35,r*1.7,r*0.2);break;
    case 'drop':drop(c,x,y+r*0.15,r*0.5);break;
    case 'burger':c.fillStyle=P.acc.amber;c.beginPath();c.ellipse(x,y-r*0.2,r*0.72,r*0.42,0,Math.PI,TAU);c.closePath();c.fill();
      c.fillStyle=P.acc.mint;c.fillRect(x-r*0.75,y-r*0.12,r*1.5,r*0.14);c.fillStyle=P.acc.cocoa;c.beginPath();rrect(c,x-r*0.7,y+r*0.02,r*1.4,r*0.24,r*0.1);c.fill();
      c.fillStyle=P.acc.amber;c.beginPath();rrect(c,x-r*0.68,y+r*0.3,r*1.36,r*0.26,r*0.12);c.fill();break;
    case 'plane':c.fillStyle=S.a1;c.save();c.translate(x,y);c.rotate(-0.4);c.beginPath();c.ellipse(0,0,r*0.85,r*0.2,0,0,TAU);c.fill();
      c.beginPath();c.moveTo(-r*0.1,0);c.lineTo(-r*0.45,-r*0.62);c.lineTo(-r*0.2,-r*0.62);c.lineTo(r*0.3,0);c.lineTo(-r*0.2,r*0.62);c.lineTo(-r*0.45,r*0.62);c.closePath();c.fill();
      c.beginPath();c.moveTo(-r*0.7,0);c.lineTo(-r*0.9,-r*0.32);c.lineTo(-r*0.6,-r*0.05);c.fill();c.restore();break;
  }
}
const ICONS=['heart','note','coffee','star','sun','bolt','rain','zzz','dots','paw','dumbbell','bang','ask','smile','laptop','drop','burger','plane'];
/* A speech bubble that pops in, holds and pops out on a loop, with an icon in it. */
function emote(c,t,x,y,name,s,ph,S){
  const cyc=((t*0.28+(ph||0))%1+1)%1;if(cyc>0.8)return;
  const out=cyc>0.72?(0.8-cyc)/0.08:1,sc=(cyc<0.09?Math.max(0.35,backOut(cyc/0.09)):0.6+0.4*out)*s;if(out<0.4)return;
  c.save();if(out<1)c.globalAlpha*=out;c.translate(x,y+Math.sin(t*3)*0.06);c.scale(sc,sc);
  c.fillStyle=CUR.P.paper;c.beginPath();rrect(c,-0.95,-0.85,1.9,1.55,0.55);c.fill();ink(c,0.12);
  c.beginPath();c.moveTo(-0.5,0.66);c.lineTo(-0.78,1.12);c.lineTo(-0.08,0.68);c.closePath();c.fill();
  c.beginPath();c.moveTo(-0.5,0.7);c.lineTo(-0.78,1.12);c.lineTo(-0.08,0.7);ink(c,0.12);
  c.fillStyle=CUR.P.paper;c.fillRect(-0.48,0.6,0.38,0.12);
  icon(c,name,0,-0.08,0.6,S);c.restore();
}

/* ---- the chibi figure ----
   Options (all optional): mood (idle happy sad chill party quiet pro fun focus sleepy), facing (-1 left, 0 front, 1 right),
   arms (the hand holding the prop, -1..1: 0 down, 0.5 out, 1 up, below 0 across the front), arms2 (the other hand; defaults
   to arms), hand (1 right or -1 left: which hand is 'arms'), walk (a phase in radians: legs step), bob (units, + is down),
   hop (units off the ground), z (lift in U, like standing on a stage), lean (radians), sq (squash, -0.3..0.3), sit,
   k (size), hat (party cap beanie band bow phones), hair (short bun pony none), glasses (shades round), tie,
   prop (cup laptop briefcase dumbbell leash drink book balloon phone bag), steam (false hides a cup's steam),
   color (a role or '#hex' for the body), role, set, fx ('zzz' 'sweat' 'tear' 'hearts' 'notes' 'sparkles' 'rain' 'bubbles'
   'confetti' 'steam', or an array of them), emote (an icon name: see ICONS), t (time; default the scene's), ph (phase). */
const ARM_DEF={cup:0.36,laptop:-0.24,briefcase:0.03,dumbbell:0.06,leash:0.3,drink:0.36,book:-0.26,balloon:0.6,phone:0.72,bag:0.04,
  mic:0.62,stick:-0.05,racket:0.35,bat:0.8,mitt:0.42,popcorn:-0.18,scissors:0.55,guitar:-0.22};
const TWO_HANDED={laptop:1,book:1,guitar:1,popcorn:1};
const armAng=a=>a<=0.5?a*Math.PI:(0.5+(a-0.5)*0.64)*Math.PI;   // above out, the arms open into a \o/ rather than cover the face
function handAt(side,a,by,out){const th=armAng(a),sx=side*0.7,sy=by-0.38;out[0]=sx+side*Math.sin(th)*1.05;out[1]=sy+Math.cos(th)*1.05;return out;}
const HA=[0,0],HB=[0,0];
function chibi(c,P,U,o){
  const Q=CUR.P,S=setOf(o),u=U*(o.k||1),t=o.t!=null?o.t:CUR.t,ph=o.ph||0,m=o.mood||CUR.face||'idle',
    sit=!!o.sit,f=o.facing||0,hand=o.hand||(f||1),hop=Math.max(0,o.hop||0),prop=o.prop;
  const body=o.color?col(o.color,o.set):o.role?col(o.role,o.set):S.a1;
  const shr=1/(1+hop*0.3);glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.25*u,1.35*u*shr,0.45*u*shr,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y-(o.z||0)*U-hop*u+(o.bob||0)*u);c.scale(u,u);
  if(o.lean)c.rotate(o.lean);
  if(o.sq)c.scale(1+o.sq,1-o.sq);
  c.lineCap='round';c.lineJoin='round';
  const by=sit?-1.15:-1.75,hy=by-1.6,bry=sit?0.75:0.85,fx=f*0.38,fy=hy+0.12;
  // legs
  if(o.legs===false){}
  else if(o.cross){for(let s=-1;s<=1;s+=2){c.beginPath();c.moveTo(s*0.45,by+0.35);c.quadraticCurveTo(s*1.25,-0.05,-s*0.35,-0.12);ink(c,0.62);c.strokeStyle=Q.leg;c.lineWidth=0.38;c.stroke();}}   // cross-legged
  else for(let s=-1;s<=1;s+=2){const w=o.walk,dx=w==null?0:s*Math.sin(w)*0.32,lift=w==null?0:Math.max(0,s*Math.cos(w))*0.22;
    const x0=s*0.38,y0=by+bry*0.55,x1=sit?s*0.55+f*0.35:x0+dx,y1=sit?-0.05:-lift;
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);ink(c,0.62);c.strokeStyle=Q.leg;c.lineWidth=0.38;c.stroke();}
  // body
  glow(c,true);c.fillStyle=body;c.beginPath();c.ellipse(0,by,0.95,bry,0,0,TAU);c.fill();glow(c,false);ink(c,0.16);
  if(o.tie||m==='pro'){c.fillStyle=Q.face;c.beginPath();c.moveTo(-0.38,by-0.78);c.lineTo(0,by-0.35);c.lineTo(0.38,by-0.78);c.closePath();c.fill();
    if(o.tieSw){c.save();c.translate(0,by-0.5);c.rotate(o.tieSw);c.translate(0,0.5-by);}
    c.fillStyle=body===Q.red?Q.red4:Q.red;c.beginPath();c.moveTo(-0.13,by-0.5);c.lineTo(0.13,by-0.5);c.lineTo(0.17,by+0.3);c.lineTo(0,by+0.48);c.lineTo(-0.17,by+0.3);c.closePath();c.fill();if(o.tieSw)c.restore();}
  // head
  glow(c,true);c.fillStyle=Q.face;c.beginPath();c.arc(0,hy,1.3,0,TAU);c.fill();glow(c,false);ink(c,0.16);
  // hair: a neutral colour per actor (o.hc: an index 0-3 or a colour role), unless a hat sits there
  const hair=o.hair===undefined?'short':o.hair;
  if(hair&&hair!=='none'&&o.hat!=='cap'&&o.hat!=='beanie'&&o.hat!=='helmet'){
    c.fillStyle=typeof o.hc==='string'?col(o.hc,o.set):Q.hair[((o.hc!=null?o.hc:Math.round(ph*2.7))%4+4)%4];
    if(hair==='flat'){c.beginPath();rrect(c,-1.2,hy-1.62,2.4,0.95,0.3);c.fill();ink(c,0.14);}
    else{
    if(hair==='bun'){c.beginPath();c.arc(-0.15*f,hy-1.35,0.48,0,TAU);c.fill();ink(c,0.14);}
    if(hair==='pony'){const sw=Math.sin(t*4+ph)*0.12;c.beginPath();c.ellipse(-(f||1)*1.25,hy-0.25+sw,0.38,0.62,0.35*(f||1),0,TAU);c.fill();ink(c,0.14);}
    c.beginPath();c.arc(0,hy,1.33,Math.PI*1.03,Math.PI*1.97);
    c.quadraticCurveTo(1.05+fx*0.2,hy-0.35,0.55+fx,hy-0.55);c.quadraticCurveTo(0.1+fx,hy-0.2,-0.2+fx,hy-0.62);c.quadraticCurveTo(-0.75,hy-0.3,-1.31,hy-0.1);
    c.closePath();c.fill();ink(c,0.14);}
  }
  // face
  face(c,m,fx,fy,t,ph,o);
  if(o.glasses==='shades'){c.fillStyle=Q.feat;c.beginPath();rrect(c,fx-0.82,fy-0.28,0.68,0.42,0.16);rrect(c,fx+0.14,fy-0.28,0.68,0.42,0.16);c.fill();
    c.strokeStyle=Q.feat;c.lineWidth=0.1;c.beginPath();c.moveTo(fx-0.15,fy-0.16);c.lineTo(fx+0.15,fy-0.16);c.stroke();
    c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=0.07;c.beginPath();c.moveTo(fx-0.65,fy-0.1);c.lineTo(fx-0.45,fy-0.22);c.moveTo(fx+0.3,fy-0.1);c.lineTo(fx+0.5,fy-0.22);c.stroke();}
  else if(o.glasses==='round'){c.strokeStyle=Q.feat;c.lineWidth=0.09;c.beginPath();c.arc(fx-0.45,fy,0.3,0,TAU);c.moveTo(fx+0.75,fy);c.arc(fx+0.45,fy,0.3,0,TAU);c.moveTo(fx-0.15,fy);c.lineTo(fx+0.15,fy);c.stroke();}
  if(o.hatS!=null&&o.hatS!==1){c.save();c.translate(0,hy-1.3);c.scale(o.hatS,o.hatS);c.translate(0,1.3-hy);}   // a hat popping on
  hat(c,o.hat,hy,f,S,t,ph,o.hatC?col(o.hatC,o.set):S.a2,o.hatK);if(o.hatS!=null&&o.hatS!==1)c.restore();
  // arms, then the prop in the hand
  const a1=o.arms!=null?o.arms:prop&&ARM_DEF[prop]!=null?ARM_DEF[prop]:0.07,
    a2=o.arms2!=null?o.arms2:o.arms!=null?o.arms:prop&&TWO_HANDED[prop]?a1:0.07;
  handAt(hand,a1,by,HA);handAt(-hand,a2,by,HB);
  for(let j=0;j<2;j++){const s=j?-hand:hand,H=j?HB:HA;
    c.beginPath();c.moveTo(s*0.7,by-0.38);c.lineTo(H[0],H[1]);ink(c,0.6);c.strokeStyle=body;c.lineWidth=0.36;c.stroke();
    c.fillStyle=Q.face;c.beginPath();c.arc(H[0],H[1],0.23,0,TAU);c.fill();ink(c,0.1);}
  if(o.shh){const sx=-hand*0.7,sy=by-0.38,mx=fx+0.02,my=fy+0.62;   // a finger to the lips: shhh
    c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(-hand*1.25,by-0.9,mx-hand*0.15,my+0.1);ink(c,0.6);c.strokeStyle=body;c.lineWidth=0.36;c.stroke();
    c.fillStyle=Q.face;c.beginPath();c.arc(mx-hand*0.12,my+0.12,0.24,0,TAU);c.fill();ink(c,0.1);
    c.beginPath();c.moveTo(mx,my+0.05);c.lineTo(mx,my-0.55);ink(c,0.3);c.strokeStyle=Q.face;c.lineWidth=0.16;c.stroke();}
  if(prop){if(o.propK){c.save();c.translate(HA[0],HA[1]);c.scale(o.propK,o.propK);c.translate(-HA[0],-HA[1]);}
    propAt(c,prop,HA[0],HA[1],hand,by,sit,t,ph,o,S);if(o.propK)c.restore();}
  // attached effects
  if(o.fx){const L=typeof o.fx==='string'?null:o.fx,n=L?L.length:1;for(let j=0;j<n;j++)fxAt(c,L?L[j]:o.fx,hy,f,t+ph,S);}
  if(o.emote)emote(c,t,1.55,hy-2.3,o.emote,1.3,ph*0.37,S);
  c.restore();
}
function face(c,m,fx,fy,t,ph,o){
  const Q=CUR.P;c.fillStyle=Q.feat;c.strokeStyle=Q.feat;c.lineWidth=0.13;c.lineCap='round';
  const blink=((t+ph*1.37)%3.8+3.8)%3.8<0.13;
  const dots=(r,dy)=>{if(blink){c.beginPath();c.moveTo(fx-0.62,fy+dy);c.lineTo(fx-0.3,fy+dy);c.moveTo(fx+0.3,fy+dy);c.lineTo(fx+0.62,fy+dy);c.stroke();return;}
    c.beginPath();c.arc(fx-0.45,fy+dy,r,0,TAU);c.arc(fx+0.45,fy+dy,r,0,TAU);c.fill();
    c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(fx-0.4,fy+dy-r*0.4,r*0.32,0,TAU);c.arc(fx+0.5,fy+dy-r*0.4,r*0.32,0,TAU);c.fill();c.fillStyle=Q.feat;};
  const up=(x)=>{c.beginPath();c.arc(x,fy+0.1,0.2,Math.PI*1.15,Math.PI*1.85);c.stroke();};      // ^ closed happy eye
  const down=(x,d)=>{c.beginPath();c.arc(x,fy-0.08,0.2,Math.PI*0.15,Math.PI*0.85);c.stroke();}; // ‿ resting eye
  const blush=()=>{c.fillStyle=Q.blush;c.beginPath();c.ellipse(fx-0.78,fy+0.36,0.24,0.14,0,0,TAU);c.ellipse(fx+0.78,fy+0.36,0.24,0.14,0,0,TAU);c.fill();c.fillStyle=Q.feat;};
  const grin=(w,open)=>{c.beginPath();c.arc(fx,fy+0.36,w,0,Math.PI);c.closePath();c.fill();
    if(open){c.fillStyle=Q.red;c.beginPath();c.ellipse(fx,fy+0.36+w*0.62,w*0.5,w*0.28,0,0,TAU);c.fill();c.fillStyle=Q.feat;}};
  switch(m){
    case 'happy':up(fx-0.45);up(fx+0.45);grin(0.3,true);blush();break;
    case 'party':up(fx-0.45);up(fx+0.45);grin(0.38+Math.abs(Math.sin(t*6+ph))*0.06,true);blush();break;
    case 'fun':up(fx-0.45);c.beginPath();c.arc(fx+0.45,fy,0.17,0,TAU);c.fill();grin(0.34,true);blush();break;   // a wink
    case 'sad':dots(0.15,0.08);c.beginPath();c.moveTo(fx-0.7,fy-0.22);c.lineTo(fx-0.3,fy-0.4);c.moveTo(fx+0.7,fy-0.22);c.lineTo(fx+0.3,fy-0.4);c.stroke();
      c.beginPath();c.arc(fx,fy+0.68,0.24,Math.PI*1.15,Math.PI*1.85);c.stroke();
      if(o.tear!==false){const ga=c.globalAlpha,k=((t*0.7+ph)%1+1)%1;c.globalAlpha=ga*(1-k);drop(c,fx-0.5,fy+0.32+k*0.9,0.2);c.globalAlpha=ga;c.fillStyle=Q.feat;}break;
    case 'chill':down(fx-0.45);down(fx+0.45);c.beginPath();c.arc(fx+0.05,fy+0.28,0.22,Math.PI*0.2,Math.PI*0.8);c.stroke();break;
    case 'quiet':dots(0.13,0.12);c.beginPath();c.moveTo(fx-0.12,fy+0.45);c.lineTo(fx+0.12,fy+0.45);c.stroke();blush();break;
    case 'pro':dots(0.16,0.02);c.beginPath();c.moveTo(fx-0.62,fy-0.36);c.lineTo(fx-0.28,fy-0.33);c.moveTo(fx+0.28,fy-0.38);c.lineTo(fx+0.62,fy-0.44);c.stroke();
      c.beginPath();c.moveTo(fx-0.22,fy+0.42);c.quadraticCurveTo(fx+0.05,fy+0.56,fx+0.3,fy+0.32);c.stroke();break;
    case 'focus':dots(0.16,0.04);c.lineWidth=0.15;c.beginPath();c.moveTo(fx-0.72,fy-0.42);c.lineTo(fx-0.28,fy-0.24);c.moveTo(fx+0.72,fy-0.42);c.lineTo(fx+0.28,fy-0.24);c.stroke();
      c.beginPath();c.moveTo(fx-0.24,fy+0.45);c.lineTo(fx+0.24,fy+0.45);c.stroke();break;
    case 'hush':down(fx-0.45);down(fx+0.45);blush();break;   // eyes shut (the finger covers the mouth)
    case 'dizzy':c.lineWidth=0.1;for(let s=-1;s<=1;s+=2){const ex=fx+s*0.45,a0=t*9*s;c.beginPath();
        for(let i=0;i<=14;i++){const a=a0+i*0.75,r=0.03+i*0.015;i?c.lineTo(ex+Math.cos(a)*r,fy+Math.sin(a)*r):c.moveTo(ex+Math.cos(a)*r,fy+Math.sin(a)*r);}c.stroke();}
      c.lineWidth=0.12;c.beginPath();c.moveTo(fx-0.28,fy+0.5);c.quadraticCurveTo(fx-0.14,fy+0.38,fx,fy+0.5);c.quadraticCurveTo(fx+0.14,fy+0.62,fx+0.28,fy+0.5);c.stroke();break;
    case 'sleepy':down(fx-0.45);down(fx+0.45);c.beginPath();c.arc(fx,fy+0.45,0.11+Math.sin(t*1.5+ph)*0.03,0,TAU);c.stroke();blush();break;
    default:dots(0.17,0);c.beginPath();c.arc(fx,fy+0.26,0.26,Math.PI*0.18,Math.PI*0.82);c.stroke();
  }
}
function hat(c,h,hy,f,S,t,ph,hc,hk){
  if(!h)return;const Q=CUR.P,top=hy-1.3;
  switch(h){
    case 'party':{const tilt=Math.sin(t*3+ph)*0.08;c.save();c.translate(0.15,top+0.3);c.rotate(0.18+tilt);
      c.fillStyle=Q.red;c.beginPath();c.moveTo(-0.62,0);c.lineTo(0.62,0);c.lineTo(0,-1.75);c.closePath();c.fill();ink(c,0.13);
      c.strokeStyle=Q.face;c.lineWidth=0.16;c.beginPath();c.moveTo(-0.38,-0.62);c.lineTo(0.4,-0.55);c.moveTo(-0.18,-1.15);c.lineTo(0.2,-1.12);c.stroke();
      c.fillStyle=S.a1===Q.red?Q.face:S.a1;c.beginPath();c.arc(0,-1.8,0.26,0,TAU);c.fill();ink(c,0.1);c.restore();break;}
    case 'helmet':c.fillStyle=hc;c.beginPath();c.arc(0,hy-0.1,1.42,Math.PI*1.0,Math.PI*2.0);c.lineTo(1.42,hy-0.32);c.lineTo(-1.42,hy-0.32);c.closePath();c.fill();ink(c,0.15);   // an open-face helmet: the eyes show
      c.strokeStyle=hk||Q.face;c.lineWidth=0.3;c.beginPath();c.moveTo(0,hy-1.5);c.lineTo(0,hy-0.5);c.stroke();
      c.fillStyle=hc;c.beginPath();c.arc(-(f||1)*1.2,hy+0.2,0.36,0,TAU);c.fill();ink(c,0.1);break;   // an ear guard on the far side
    case 'flat':break;
    case 'cap':c.fillStyle=hc;c.beginPath();c.arc(0,hy,1.36,Math.PI,TAU);c.closePath();c.fill();ink(c,0.14);
      c.beginPath();c.ellipse((f||1)*1.15,hy-0.05,0.75,0.2,0,0,TAU);c.fill();ink(c,0.12);
      c.fillStyle=Q.red;c.beginPath();c.arc(0,top+0.02,0.17,0,TAU);c.fill();break;
    case 'beanie':c.fillStyle=hc;c.beginPath();c.arc(0,hy-0.08,1.38,Math.PI*1.02,Math.PI*1.98);c.closePath();c.fill();ink(c,0.14);
      c.fillStyle=Q.red;c.beginPath();rrect(c,-1.38,hy-0.42,2.76,0.42,0.18);c.fill();ink(c,0.12);
      c.fillStyle=Q.face;c.beginPath();c.arc(0,top-0.2,0.34,0,TAU);c.fill();ink(c,0.12);break;
    case 'band':c.strokeStyle=Q.red;c.lineWidth=0.38;c.beginPath();c.arc(0,hy,1.3,Math.PI*1.12,Math.PI*1.88);c.stroke();
      c.lineWidth=0.22;c.beginPath();c.moveTo(-(f||1)*1.15,hy-0.55);c.lineTo(-(f||1)*1.7,hy-0.2+Math.sin(t*8+ph)*0.15);c.stroke();break;
    case 'bow':c.fillStyle=Q.red;c.beginPath();c.moveTo(0.75,top+0.35);c.lineTo(0.2,top-0.05);c.lineTo(0.25,top+0.7);c.closePath();
      c.moveTo(0.75,top+0.35);c.lineTo(1.3,top+0.05);c.lineTo(1.2,top+0.75);c.closePath();c.fill();ink(c,0.1);
      c.fillStyle=Q.red4;c.beginPath();c.arc(0.75,top+0.35,0.16,0,TAU);c.fill();break;
    case 'phones':c.strokeStyle=Q.feat;c.lineWidth=0.22;c.beginPath();c.arc(0,hy,1.45,Math.PI*1.05,Math.PI*1.95);c.stroke();
      c.fillStyle=S.a1;for(let s=-1;s<=1;s+=2){c.beginPath();rrect(c,s*1.3-0.24,hy-0.4,0.48,0.8,0.2);c.fill();ink(c,0.1);}break;
    case 'beret':c.fillStyle=hc;c.beginPath();c.ellipse(-0.15,top+0.32,1.3,0.48,-0.12,0,TAU);c.fill();ink(c,0.13);
      c.strokeStyle=Q.ink;c.lineWidth=0.14;c.beginPath();c.moveTo(-0.15,top-0.15);c.lineTo(0.05,top-0.45);c.stroke();break;
    case 'top':c.fillStyle=Q.feat;c.beginPath();c.ellipse(0,top+0.35,1.35,0.32,0,0,TAU);c.fill();ink(c,0.12);
      c.beginPath();rrect(c,-0.8,top-1.25,1.6,1.6,0.15);c.fill();ink(c,0.12);c.fillStyle=Q.red;c.fillRect(-0.8,top-0.05,1.6,0.3);break;
  }
}
function propAt(c,prop,hx,hy,side,by,sit,t,ph,o,S){
  const Q=CUR.P;
  switch(prop){
    case 'cup':c.fillStyle=Q.face;c.beginPath();c.moveTo(hx-0.32,hy-0.6);c.lineTo(hx+0.32,hy-0.6);c.lineTo(hx+0.24,hy+0.22);c.lineTo(hx-0.24,hy+0.22);c.closePath();c.fill();ink(c,0.1);
      c.fillStyle=S.a2===Q.acc.cocoa?S.a2:S.a1;c.fillRect(hx-0.3,hy-0.32,0.58,0.26);
      c.fillStyle=Q.red;c.beginPath();rrect(c,hx-0.38,hy-0.76,0.76,0.18,0.06);c.fill();ink(c,0.08);
      c.beginPath();heartPath(c,hx,hy-0.05,0.13);c.fill();
      if(o.steam!==false)steam(c,t+ph,hx,hy-0.85,2,0.8,o.steamW);break;
    case 'laptop':{const ly=sit?by+0.15:by+0.1;c.fillStyle=Q.grey2;c.beginPath();rrect(c,-0.85,ly-0.95,1.7,1.05,0.12);c.fill();ink(c,0.12);
      c.fillStyle=Q.red;c.beginPath();heartPath(c,0,ly-0.45,0.17);c.fill();
      c.fillStyle=Q.grey;c.beginPath();rrect(c,-1.0,ly+0.08,2.0,0.2,0.08);c.fill();ink(c,0.08);break;}
    case 'briefcase':c.beginPath();c.arc(hx,hy+0.25,0.24,Math.PI,TAU);ink(c,0.26);c.strokeStyle=Q.face;c.lineWidth=0.12;c.stroke();
      c.fillStyle=S.a2;c.beginPath();rrect(c,hx-0.58,hy+0.22,1.16,0.8,0.12);c.fill();ink(c,0.12);
      c.fillStyle=Q.face;c.fillRect(hx-0.1,hy+0.42,0.2,0.14);break;
    case 'dumbbell':c.beginPath();c.moveTo(hx-0.75,hy);c.lineTo(hx+0.75,hy);ink(c,0.34);c.strokeStyle=Q.grey2;c.lineWidth=0.18;c.stroke();   // THE gym icon: chunky plates
      for(let s=-1;s<=1;s+=2){c.fillStyle=Q.grey2;c.beginPath();c.ellipse(hx+s*0.72,hy,0.22,0.5,0,0,TAU);c.fill();ink(c,0.12);
        c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.ellipse(hx+s*0.72,hy,0.09,0.28,0,0,TAU);c.fill();
        c.fillStyle=Q.red;c.beginPath();rrect(c,hx+s*0.47-0.07,hy-0.2,0.14,0.4,0.05);c.fill();ink(c,0.07);}break;
    case 'leash':c.strokeStyle=Q.red;c.lineWidth=0.14;c.beginPath();c.arc(hx,hy+0.05,0.2,0,TAU);c.stroke();break;
    case 'drink':c.fillStyle=S.a2;c.beginPath();c.moveTo(hx-0.42,hy-0.95);c.lineTo(hx+0.42,hy-0.95);c.lineTo(hx,hy-0.3);c.closePath();c.fill();ink(c,0.09);
      c.strokeStyle=Q.ink;c.lineWidth=0.09;c.beginPath();c.moveTo(hx,hy-0.3);c.lineTo(hx,hy+0.1);c.moveTo(hx-0.2,hy+0.1);c.lineTo(hx+0.2,hy+0.1);c.stroke();
      c.strokeStyle=Q.face;c.beginPath();c.moveTo(hx+0.1,hy-0.8);c.lineTo(hx+0.38,hy-1.3);c.stroke();
      c.fillStyle=Q.red;c.beginPath();c.arc(hx-0.2,hy-1.02,0.13,0,TAU);c.fill();break;
    case 'book':{const ly=by+0.05;c.fillStyle=S.a2;c.beginPath();rrect(c,-0.98,ly-0.62,1.96,1.0,0.1);c.fill();ink(c,0.1);
      c.fillStyle=Q.face;c.beginPath();c.moveTo(0,ly-0.4);c.quadraticCurveTo(-0.45,ly-0.62,-0.88,ly-0.5);c.lineTo(-0.88,ly+0.28);c.quadraticCurveTo(-0.45,ly+0.16,0,ly+0.34);
      c.quadraticCurveTo(0.45,ly+0.16,0.88,ly+0.28);c.lineTo(0.88,ly-0.5);c.quadraticCurveTo(0.45,ly-0.62,0,ly-0.4);c.closePath();c.fill();
      c.strokeStyle=Q.ink;c.lineWidth=0.07;c.beginPath();c.moveTo(0,ly-0.4);c.lineTo(0,ly+0.34);c.moveTo(-0.7,ly-0.25);c.lineTo(-0.2,ly-0.2);c.moveTo(0.2,ly-0.2);c.lineTo(0.7,ly-0.25);c.moveTo(-0.7,ly);c.lineTo(-0.2,ly+0.05);c.moveTo(0.2,ly+0.05);c.lineTo(0.7,ly);c.stroke();break;}
    case 'balloon':{const up=o.bal||0,bx=hx+side*0.4+Math.sin(t*1.3+ph)*0.15,bY=hy-2.9-up+Math.sin(t*1.7+ph)*0.15;
      c.strokeStyle=Q.line;c.lineWidth=0.07;c.beginPath();
      if(up>0.15){c.moveTo(bx,bY+0.72);c.quadraticCurveTo(bx-0.3,bY+1.4,bx+Math.sin(t*6)*0.3,bY+2.1);}   // slipped: the string dangles free
      else{c.moveTo(hx,hy);c.quadraticCurveTo(hx+side*0.1,hy-1.2,bx,bY+0.72);}c.stroke();
      glow(c,true);c.fillStyle=o.balloon?col(o.balloon,o.set):Q.red;c.beginPath();c.ellipse(bx,bY,0.58,0.7,0,0,TAU);c.fill();glow(c,false);ink(c,0.1);
      c.beginPath();c.moveTo(bx-0.12,bY+0.78);c.lineTo(bx+0.12,bY+0.78);c.lineTo(bx,bY+0.66);c.closePath();c.fill();
      c.fillStyle='rgba(255,255,255,.65)';c.beginPath();c.ellipse(bx-0.22,bY-0.28,0.12,0.2,-0.5,0,TAU);c.fill();break;}
    case 'book1':c.save();c.translate(hx,hy-0.2);c.rotate(side*0.25);c.fillStyle=S.a2;c.beginPath();rrect(c,-0.42,-0.6,0.84,1.1,0.1);c.fill();ink(c,0.1);
      c.fillStyle=Q.paper;c.fillRect(side>0?0.3:-0.42,-0.5,0.12,0.9);c.fillStyle=Q.red;c.fillRect(-0.05,-0.7,0.14,0.35);c.restore();break;
    case 'phone':c.fillStyle=Q.feat;c.beginPath();rrect(c,hx-0.24,hy-0.7,0.48,0.82,0.1);c.fill();
      c.fillStyle=S.a1;c.fillRect(hx-0.16,hy-0.6,0.32,0.56);break;
    case 'bag':c.strokeStyle=Q.ink;c.lineWidth=0.12;c.beginPath();c.arc(hx,hy+0.3,0.22,Math.PI,TAU);c.stroke();
      c.fillStyle=S.a2;c.beginPath();rrect(c,hx-0.42,hy+0.25,0.84,0.85,0.1);c.fill();ink(c,0.1);
      c.fillStyle=Q.red;c.beginPath();heartPath(c,hx,hy+0.65,0.16);c.fill();break;
    case 'mic':c.beginPath();c.moveTo(hx,hy+0.15);c.lineTo(hx-side*0.3,hy-0.55);ink(c,0.32);c.strokeStyle=Q.feat;c.lineWidth=0.18;c.stroke();
      c.fillStyle=Q.grey2;c.beginPath();c.arc(hx-side*0.36,hy-0.68,0.26,0,TAU);c.fill();ink(c,0.1);
      c.fillStyle=Q.red;c.fillRect(hx-side*0.3-0.12,hy-0.5,0.24,0.1);break;
    case 'stick':{const ex=hx+side*1.0,ey=-0.08;c.beginPath();c.moveTo(hx-side*0.25,hy-0.5);c.lineTo(ex,ey);c.lineTo(ex+side*0.75,ey+0.02);
      ink(c,0.36);c.strokeStyle=Q.wood;c.lineWidth=0.2;c.stroke();c.strokeStyle=Q.feat;c.lineWidth=0.22;c.beginPath();c.moveTo(ex,ey);c.lineTo(ex+side*0.72,ey+0.02);c.stroke();break;}
    case 'racket':{const rx=hx+side*0.55,ry=hy-0.95;c.beginPath();c.moveTo(hx,hy);c.lineTo(rx,ry+0.5);ink(c,0.3);c.strokeStyle=Q.feat;c.lineWidth=0.16;c.stroke();
      c.fillStyle=Q.light?'rgba(255,255,255,.85)':'rgba(255,255,255,.25)';c.beginPath();c.ellipse(rx,ry,0.45,0.6,side*0.3,0,TAU);c.fill();
      c.save();c.clip();c.strokeStyle=S.a2;c.lineWidth=0.06;c.beginPath();for(let i=-2;i<=2;i++){c.moveTo(rx+i*0.18,ry-0.7);c.lineTo(rx+i*0.18,ry+0.7);c.moveTo(rx-0.6,ry+i*0.2);c.lineTo(rx+0.6,ry+i*0.2);}c.stroke();c.restore();
      c.beginPath();c.ellipse(rx,ry,0.45,0.6,side*0.3,0,TAU);ink(c,0.16);c.strokeStyle=Q.red;c.lineWidth=0.1;c.stroke();break;}
    case 'bat':{const bx=hx-side*0.55,bY=hy-1.5;c.beginPath();c.moveTo(hx,hy+0.1);c.lineTo(bx,bY);ink(c,0.46);c.strokeStyle=Q.wood;c.lineWidth=0.24;c.stroke();
      c.beginPath();c.moveTo(hx+(bx-hx)*0.45,hy+(bY-hy)*0.45);c.lineTo(bx,bY);c.lineWidth=0.36;c.stroke();break;}
    case 'mitt':c.fillStyle=Q.wood;c.beginPath();c.arc(hx,hy,0.46,0,TAU);c.fill();ink(c,0.12);
      c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=0.07;c.beginPath();c.arc(hx,hy,0.24,0,TAU);c.stroke();break;
    case 'popcorn':{const px=0,py=by+0.1;c.fillStyle=Q.face;c.beginPath();for(let i=0;i<5;i++)c.arc(px-0.42+i*0.21,py-0.72-(i%2)*0.12,0.2,0,TAU);c.fill();ink(c,0.08);
      c.fillStyle=Q.face;c.beginPath();c.moveTo(px-0.55,py-0.65);c.lineTo(px+0.55,py-0.65);c.lineTo(px+0.42,py+0.35);c.lineTo(px-0.42,py+0.35);c.closePath();c.fill();ink(c,0.1);
      c.fillStyle=Q.red;for(let i=0;i<3;i++){c.beginPath();c.moveTo(px-0.42+i*0.33,py-0.65);c.lineTo(px-0.28+i*0.33,py-0.65);c.lineTo(px-0.24+i*0.3,py+0.35);c.lineTo(px-0.34+i*0.3,py+0.35);c.closePath();c.fill();}break;}
    case 'scissors':{const a=Math.sin(t*14+ph)*0.35;c.strokeStyle=Q.grey2;c.lineWidth=0.12;c.save();c.translate(hx,hy-0.1);
      for(let s=-1;s<=1;s+=2){c.save();c.rotate(-side*0.9+s*a);c.beginPath();c.moveTo(0,0);c.lineTo(0,-0.75);ink(c,0.24);c.strokeStyle=Q.grey2;c.lineWidth=0.12;c.stroke();c.restore();}
      c.fillStyle=Q.red;c.beginPath();c.arc(0,0.18,0.14,0,TAU);c.fill();ink(c,0.06);c.restore();break;}
    case 'guitar':{const gy=by+0.15;c.save();c.rotate(-0.5);c.beginPath();c.moveTo(0.2,gy-0.1);c.lineTo(1.65,gy-0.1);ink(c,0.34);c.strokeStyle=Q.wood;c.lineWidth=0.18;c.stroke();
      c.fillStyle=Q.red;c.beginPath();c.ellipse(-0.25,gy,0.62,0.5,0,0,TAU);c.ellipse(0.35,gy-0.05,0.42,0.36,0,0,TAU);c.fill();ink(c,0.12);
      c.fillStyle=Q.feat;c.beginPath();c.arc(-0.1,gy-0.05,0.14,0,TAU);c.fill();c.restore();break;}
  }
}
function fxAt(c,name,hy,f,t,S){
  switch(name){
    case 'zzz':zzz(c,t,0.9,hy-1.25,1,S);break;
    case 'sweat':sweat(c,t,1.1+f*0.2,hy-0.55,1);break;
    case 'tear':{const ga=c.globalAlpha,k=(t*0.7%1+1)%1;c.globalAlpha=ga*(1-k);drop(c,f*0.38-0.5,hy+0.45+k*0.9,0.13);c.globalAlpha=ga;break;}
    case 'hearts':hearts(c,t,0,hy-1.7,3,1,S);break;
    case 'notes':notes(c,t,0.3,hy-1.7,3,1,S);break;
    case 'sparkles':sparkles(c,t,0,hy-0.2,5,2.1,S);break;
    case 'rain':rainCloud(c,t,0,hy-2.6,1.1);break;
    case 'bubbles':bubbles(c,t,0.7,hy-1.5,4,1);break;
    case 'confetti':confetti(c,t,0,hy-1.8,14,1,S);break;
    case 'steam':steam(c,t,0,hy-1.5,3,1);break;
    case 'fume':fume(c,t,0,hy-0.6,1);break;
    case 'dizzy':proDizzy(c,t,0,hy-1.55,S);break;
  }
}

/* ---- the dog: trotting legs, a wagging tail, and a leash back to its walker ----
   Options: facing (1 right, -1 left), trot (0 standing, 1 trotting; more is faster), wag (tail speed), hop (units),
   k (size), color, leash ([x, y] of the walker in scene metres: the leash runs to that figure's hand),
   lx/lz (the walker's hand offset in U, default facing*1.55 and 1.5), t, ph. */
function dog(c,P,U,o,proj){
  const Q=CUR.P,u=U*(o.k||0.85),t=o.t!=null?o.t:CUR.t,ph=o.ph||0,f=o.facing||1,run=o.trot==null?1:o.trot,hop=Math.max(0,o.hop||0),
    colr=o.color?col(o.color,o.set):Q.dog,w=t*11*Math.max(0.6,run)+ph;
  glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*u,1.5*u,0.45*u,0,0,TAU);c.fill();
  if(o.leash&&proj){const L=proj(o.leash[0],o.leash[1]),hx=L.x+(o.lx!=null?o.lx:f*1.55)*U,hY=L.y-(o.lz!=null?o.lz:1.5)*U,
      cx=P.x+f*0.85*u,cy=P.y-(1.5+hop)*u;
    // the leash: thick, in the colour that stands out from the ground, sagging like a real one
    const sag=Math.max(0.3,1.6-Math.hypot(hx-cx,hY-cy)/(6*U))*U+Math.sin(t*3+ph)*0.2*u;
    c.lineCap='round';c.beginPath();c.moveTo(hx,hY);c.quadraticCurveTo((hx+cx)/2,Math.max(hY,cy)+sag,cx,cy);
    if(!Q.light){c.strokeStyle=Q.ink;c.lineWidth=Math.max(2,0.4*U);c.stroke();}
    c.strokeStyle=Q.light?Q.ink:'rgba(255,255,255,.92)';c.lineWidth=Math.max(1.4,0.24*U);c.stroke();}
  c.save();c.translate(P.x,P.y-hop*u);c.scale(u*f,u);if(o.sq)c.scale(1+o.sq,1-o.sq);c.lineCap='round';c.lineJoin='round';
  const LX=[-0.75,-0.4,0.45,0.8];
  for(let j=0;j<4;j++){const sw=run?Math.sin(w+(j%2?Math.PI:0)+(j>1?Math.PI/2:0))*0.3:0;
    c.beginPath();c.moveTo(LX[j],-0.9);c.lineTo(LX[j]+sw,-0.05);ink(c,0.5);c.strokeStyle=colr;c.lineWidth=0.3;c.stroke();}
  const rm=Q.mode==='red',spot=rm?Q.red:'rgba(0,0,0,.28)',wa=1.0+Math.sin(t*(o.wag||18)+ph)*(o.wagA||0.75);   // a big, thick wagging tail
  c.beginPath();c.moveTo(-1.0,-1.35);c.quadraticCurveTo(-1.55,-1.45,-1.0-Math.cos(wa)*1.15,-1.35-Math.sin(wa)*1.15);ink(c,0.6);c.strokeStyle=colr;c.lineWidth=0.38;c.stroke();
  glow(c,true);c.fillStyle=colr;c.beginPath();c.ellipse(0,-1.2,1.2,0.62,0,0,TAU);c.fill();glow(c,false);ink(c,0.14);
  c.fillStyle=spot;c.beginPath();c.ellipse(-0.35,-1.42,0.38,0.26,0,0,TAU);c.fill();          // a patch on its back (red spots in the red palette)
  if(colr!==Q.face&&colr!=='#FFFFFF'){c.fillStyle=Q.face;c.beginPath();c.ellipse(0.85,-1.05,0.36,0.3,0,0,TAU);c.fill();}   // a white chest patch
  c.fillStyle=colr;c.beginPath();c.arc(1.15,-1.85,0.64,0,TAU);c.fill();ink(c,0.14);
  c.fillStyle=Q.face;c.beginPath();c.ellipse(1.62,-1.66,0.34,0.25,0,0,TAU);c.fill();ink(c,0.08);
  c.fillStyle=Q.feat;c.beginPath();c.arc(1.93,-1.74,0.12,0,TAU);c.fill();
  c.beginPath();c.arc(1.3,-2.0,0.11,0,TAU);c.fill();
  if(run){c.fillStyle=Q.red;c.beginPath();c.ellipse(1.68,-1.4+Math.sin(t*9+ph)*0.03,0.1,0.17,0,0,TAU);c.fill();}  // panting
  c.fillStyle=colr;c.beginPath();c.ellipse(0.82,-1.8,0.24,0.5,0.45+Math.sin(w*1.3)*0.45*Math.min(1,run),0,TAU);c.fill();   // the ear flaps as it trots
  c.fillStyle=spot;c.fill();ink(c,0.1);                                                      // the ear, a shade darker (red in the red palette)
  c.strokeStyle=Q.red;c.lineWidth=0.2;c.beginPath();c.moveTo(0.62,-1.68);c.lineTo(0.86,-1.28);c.stroke();   // the collar
  c.restore();
}

/* ---- the old figure, re-skinned as a chibi so every existing scene turns cute ----
   Old options: k, z, bob, sit, color, arms (left), arms2 (right), carry (+1 bag in the right hand, -1 left). */
const HAIRS=['short','bun','pony'];
function fig(c,P,U,o){
  o=o||{};const i=CUR.i,S=CUR.P.sets[CUR.set]||CUR.P.sets.fun,old=a=>a==null?undefined:Math.atan2(0.95,-1.7*a)/Math.PI;
  const L=old(o.arms),R=o.arms2!=null?old(o.arms2):L,hand=o.carry>0?1:o.carry<0?-1:-1;
  chibi(c,P,U,{k:o.k,z:o.z,bob:o.bob,sit:o.sit,mood:o.mood||(i%3===1?'happy':CUR.face),
    color:o.color?(o.color.toLowerCase()==='#ff1238'?CUR.P.red:o.color):S.crowd[i%4],hair:HAIRS[i%3],ph:i*0.73,
    hand,arms:hand>0?R:L,arms2:hand>0?L:R,prop:o.carry?'bag':undefined});
}

/* ---- shorthand for building a scene ---- */
const F=(x,y,o)=>({x,y,d:(c,P,U)=>fig(c,P,U,o)});
const S=(x,y,w,h,o)=>({x,y,d:(c,P,U)=>slab(c,P,U,w,h,o)});
const D=(x,y,R,rgb,a)=>({x,y,g:1,d:(c,P,U,G)=>disc(c,P,G,R,rgb,a)});
const B=(x,y,z,r,col)=>({x,y,d:(c,P,U)=>ball(c,P,U,z,r,col)});
const C=(x,y)=>({x,y,d:(c,P,U)=>car(c,P,U)});
const T=(x,y)=>({x,y,d:(c,P,U)=>tree(c,P,U)});
const DG=(x,y,t)=>({x,y,d:(c,P,U,G,proj)=>dog(c,P,U,{t},proj)});
/* The kit: a chibi, a dog, and effects. Effects take {z (height in U), dx (sideways in their units), k (size), n, t, ph, set}. */
const CH=(x,y,o)=>({x,y,d:(c,P,U)=>chibi(c,P,U,o||{})});
const DOG=(x,y,o)=>({x,y,d:(c,P,U,G,proj)=>dog(c,P,U,o||{},proj)});
function fxActor(x,y,o,top,fn){o=o||{};return {x,y,top:top||o.top?1:0,d:(c,P,U)=>{const u=U*(o.k||1);
  c.save();c.translate(P.x+(o.dx||0)*u,P.y-(o.z!=null?o.z:4)*U);c.scale(u,u);glow(c,false);fn(c,o.t!=null?o.t:CUR.t,o,setOf(o));c.restore();}};}
const STEAM=(x,y,o)=>fxActor(x,y,o,0,(c,t,o)=>steam(c,t+(o.ph||0),0,0,o.n||3,1));
const HEARTS=(x,y,o)=>fxActor(x,y,o,0,(c,t,o,S)=>hearts(c,t+(o.ph||0),0,0,o.n||3,1,S));
const SPARKS=(x,y,o)=>fxActor(x,y,o,0,(c,t,o,S)=>sparkles(c,t+(o.ph||0),0,0,o.n||6,o.r||2.4,S));
const NOTES=(x,y,o)=>fxActor(x,y,o,0,(c,t,o,S)=>notes(c,t+(o.ph||0),0,0,o.n||3,1,S));
const CONFETTI=(x,y,o)=>fxActor(x,y,o,0,(c,t,o,S)=>confetti(c,t+(o.ph||0),0,0,o.n||18,1,S));
const ZZZ=(x,y,o)=>fxActor(x,y,o,0,(c,t,o,S)=>zzz(c,t+(o.ph||0),0,0,1,S));
const SWEAT=(x,y,o)=>fxActor(x,y,o,0,(c,t,o)=>sweat(c,t+(o.ph||0),0,0,1));
const RAIN=(x,y,o)=>fxActor(x,y,o,0,(c,t,o)=>rainCloud(c,t+(o.ph||0),0,0,o.s||1.2,o.sad));
const BUBBLES=(x,y,o)=>fxActor(x,y,o,0,(c,t,o)=>bubbles(c,t+(o.ph||0),0,0,o.n||4,1));
const EMOTE=(x,y,o)=>{o=o||{};if(o.k==null)o.k=1.3;return fxActor(x,y,o,0,(c,t,o,S)=>emote(c,t,0,0,o.icon||'heart',1,o.ph||0,S));};
/* A disco light pool on the ground: coloured spots turning inside radius R metres. */
const POOL=(x,y,o)=>{o=o||{};return {x,y,g:1,d:(c,P,U,G)=>{
  const Q=CUR.P,S=setOf(o),t=o.t!=null?o.t:CUR.t,R=o.R||7,n=o.n||6,g=G(R),ga=c.globalAlpha;glow(c,false);
  c.globalAlpha=ga*(Q.light?0.1:0.14);c.fillStyle=S.a1;c.beginPath();c.ellipse(P.x,P.y,g.rx,g.ry,0,0,TAU);c.fill();
  for(let i=0;i<n;i++){const a=t*0.7*(o.spin||1)+i*TAU/n,r=0.5+0.25*Math.sin(t*1.3+i);
    c.globalAlpha=ga*(0.3+0.2*Math.sin(t*5+i*1.7));c.fillStyle=S.conf[i%4];c.beginPath();
    c.ellipse(P.x+Math.cos(a)*g.rx*r,P.y+Math.sin(a)*g.ry*r,g.rx*0.2,g.ry*0.2,0,0,TAU);c.fill();}
  c.globalAlpha=ga;}};};
/* A mirror ball hanging z U up, beams sweeping the floor. Drawn after everything (top). */
function discoBeams(c,P,U,o){
  const Q=CUR.P,S=setOf(o),t=o.t!=null?o.t:CUR.t,bx=P.x,bY=P.y-(o.z||10)*U,ga=c.globalAlpha;glow(c,false);
  for(let i=0;i<4;i++){const a=t*0.9+i*TAU/4,ex=P.x+Math.cos(a)*5*U,ey=P.y+Math.sin(a)*2*U;
    c.globalAlpha=ga*(Q.light?0.12:0.16);c.fillStyle=S.conf[i%4];c.beginPath();c.moveTo(bx,bY);c.lineTo(ex-0.9*U,ey);c.lineTo(ex+0.9*U,ey);c.closePath();c.fill();}
  c.globalAlpha=ga;
}
/* The beams alone, on the ground layer, so the light falls behind the dancers instead of washing over their faces. */
const DISCOBEAMS=(x,y,o)=>{o=o||{};return {x,y,g:1,d:(c,P,U)=>discoBeams(c,P,U,o)};};
const DISCO=(x,y,o)=>{o=o||{};return {x,y,top:1,d:(c,P,U)=>{
  const Q=CUR.P,S=setOf(o),t=o.t!=null?o.t:CUR.t,u=U*(o.k||1),bx=P.x,bY=P.y-(o.z||10)*U,ga=c.globalAlpha;glow(c,false);
  if(!o.nobeams)discoBeams(c,P,U,o);c.strokeStyle=Q.line;c.lineWidth=1;c.beginPath();c.moveTo(bx,bY-u);c.lineTo(bx,bY-5*u);c.stroke();
  glow(c,true);c.fillStyle=Q.silver;c.beginPath();c.arc(bx,bY,1.05*u,0,TAU);c.fill();glow(c,false);   // a silver ball (never a dark 'bomb')
  c.save();c.beginPath();c.arc(bx,bY,1.05*u,0,TAU);c.clip();c.strokeStyle=Q.grey;c.lineWidth=Math.max(0.6,0.06*u);c.beginPath();
  for(let i=-2;i<=2;i++){c.moveTo(bx-1.1*u,bY+i*0.42*u);c.lineTo(bx+1.1*u,bY+i*0.42*u);c.moveTo(bx+i*0.42*u,bY-1.1*u);c.lineTo(bx+i*0.42*u,bY+1.1*u);}c.stroke();
  for(let r=-1;r<=1;r++)for(let q=-1;q<=1;q++){const fl=Math.sin(t*6+r*2+q*3+(r*q));if(fl<0.2)continue;
    c.globalAlpha=ga*fl;c.fillStyle=(r+q+4)%3===0?S.conf[(r*3+q+9)%4]:'#FFFFFF';c.fillRect(bx+q*0.42*u-0.17*u,bY+r*0.42*u-0.17*u,0.34*u,0.34*u);}
  c.restore();c.globalAlpha=ga;c.beginPath();c.arc(bx,bY,1.05*u,0,TAU);ink(c,Math.max(1,0.14*u));}};};
const step=(t,v,ph)=>Math.sin(t*v+(ph||0))*0.16;                 // a walking bob
const hopOf=(t,v,ph,h)=>Math.abs(Math.sin(t*v+(ph||0)))*(h||1);  // a bouncy hop, in units
const along=(pts,s)=>{const n=pts.length,i=Math.floor(s)%n,f=s-Math.floor(s),a=pts[i],b=pts[(i+1)%n];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,f];};
const wrap=(v,span)=>((v%span)+span)%span-span/2;                // a walk that leaves one side and returns on the other


/* A contented sigh: "ahh", three fat white puffs drifting from a mouth at (hx, hy) toward dir; ah runs 0..1. */
function ahhPuff(c,hx,hy,U,dir,ah){
  const Q=CUR.P,ga=c.globalAlpha;c.globalAlpha=ga*Math.min(1,(1-ah)*2.5);c.fillStyle=Q.light?'#FFFFFF':'#FFFFFF';
  for(let i=0;i<3;i++){const e=Math.min(1,ah*1.3+i*0.22),px=hx-dir*(1.6+e*2.0+i*0.3)*U,py=hy+(0.4-e*1.3-i*0.35)*U,r=(0.32+e*0.3-i*0.06)*U;
    c.beginPath();c.arc(px,py,r,0,TAU);c.arc(px-dir*r*0.75,py-r*0.3,r*0.72,0,TAU);c.arc(px+dir*r*0.6,py-r*0.45,r*0.6,0,TAU);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.08*U);c.stroke();}
  c.globalAlpha=ga;
}

/* ======== mood scene helpers: happy ======== */
/* ---- 'happy' scene helpers: a round table with a red cloth, and a cherry cake ---- */
const hpClamp=v=>v<0?0:v>1?1:v,hpEase=v=>{v=hpClamp(v);return v*v*(3-2*v);};
/* An actor drawn at a fraction al of the frame's opacity (0 hides it). */
function hpFade(a,al){const d=a.d;a.d=(c,P,U,G,pj)=>{if(al<=0.01)return;const ga=c.globalAlpha;c.globalAlpha=ga*al;d(c,P,U,G,pj);c.globalAlpha=ga;};return a;}
/* The cake on its plate, bottom centre at (x, y) on screen; u the unit, k how much is left (1 whole), w a wobble. */
function hpCake(c,x,y,u,k,w,lit){
  const Q=CUR.P,TP=Math.PI*2,lw=0.14*u,rm=Q.mode==='red',cakeC=rm?Q.face:col('a2'),icing=rm?Q.red:Q.face;   // red palette: a white cake with red icing, clear of the red clothc.shadowBlur=0;c.lineJoin='round';
  c.fillStyle=Q.face;c.beginPath();c.ellipse(x,y,1.25*u,0.42*u,0,0,TP);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  if(k<=0.02)return;
  const hw=0.85*u*(0.55+0.45*k),h=1.05*u*(0.35+0.65*k)*(1-w*0.18),sx=1+w*0.12,top=y-0.12*u-h;
  c.save();c.translate(x,y-0.12*u);c.scale(sx,1);c.translate(-x,-(y-0.12*u));
  c.fillStyle=cakeC;c.beginPath();c.moveTo(x-hw,top);c.lineTo(x-hw,y-0.12*u);c.ellipse(x,y-0.12*u,hw,0.3*u,0,Math.PI,0,true);c.lineTo(x+hw,top);c.closePath();
  c.shadowColor=Q.glow;c.shadowBlur=Q.blur;c.fill();c.shadowBlur=0;c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  // frosting with three drips
  c.fillStyle=icing;c.beginPath();c.ellipse(x,top,hw+0.05*u,0.32*u,0,0,TP);c.fill();
  for(let i=-1;i<=1;i++){c.beginPath();c.ellipse(x+i*hw*0.6,top+0.28*u,0.15*u*k+0.04*u,(0.22+(i&1)*0.12)*u,0,0,TP);c.fill();}
  c.beginPath();c.ellipse(x,top,hw+0.05*u,0.32*u,0,0,TP);c.strokeStyle=Q.ink;c.lineWidth=lw*0.8;c.stroke();
  // the cherry, with a stem and a shine
  if(k>0.5){c.strokeStyle=Q.ink;c.lineWidth=0.1*u;c.beginPath();c.moveTo(x,top-0.3*u);c.quadraticCurveTo(x+0.1*u,top-0.7*u,x+0.32*u,top-0.78*u);c.stroke();
    c.fillStyle=rm?Q.red2:Q.red;c.beginPath();c.arc(x,top-0.22*u,0.3*u,0,TP);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw*0.8;c.stroke();
    c.fillStyle='rgba(255,255,255,.8)';c.beginPath();c.arc(x-0.1*u,top-0.32*u,0.08*u,0,TP);c.fill();
    // one candle, striped, with a flickering amber flame
    const cx=x+0.45*u,cb=top-0.05*u,ch=0.75*u,fl=Math.sin(CUR.t*23)*0.06+Math.sin(CUR.t*37)*0.04;
    c.fillStyle=Q.face;c.fillRect(cx-0.1*u,cb-ch,0.2*u,ch);c.strokeStyle=Q.ink;c.lineWidth=lw*0.6;c.strokeRect(cx-0.1*u,cb-ch,0.2*u,ch);
    c.fillStyle=Q.red;c.fillRect(cx-0.1*u,cb-ch*0.7,0.2*u,0.12*u);c.fillRect(cx-0.1*u,cb-ch*0.35,0.2*u,0.12*u);
    if(lit!==false){c.save();c.translate(cx,cb-ch-0.08*u);c.rotate(fl);c.scale(1,1+fl*1.5);
      const ga=c.globalAlpha;c.globalAlpha=ga*(Q.light?0.3:0.4);c.fillStyle=rm?Q.red:Q.acc.amber;c.beginPath();c.arc(0,-0.22*u,0.62*u,0,TP);c.fill();c.globalAlpha=ga;   // a warm halo so the flame pops from the air
      c.fillStyle=rm?Q.red:Q.acc.amber;c.shadowColor=rm?Q.red:Q.acc.amber;c.shadowBlur=Q.blur*1.6;c.beginPath();dropPath(c,0,-0.18*u,0.24*u);c.fill();c.shadowBlur=0;
      c.fillStyle=Q.face;c.beginPath();dropPath(c,0,-0.1*u,0.1*u);c.fill();c.restore();}}
  c.restore();
}
/* The table: a pedestal, a red cloth with white dots along its hem, a white top. R metres across, top z U up.
   cake: a function (c, x, yTop, U) that draws what sits on the table. */
function hpTable(x,y,R,z,cake){return {x,y,d:(c,P,U,G)=>{
  const Q=CUR.P,TP=Math.PI*2,g=G(R),ty=P.y-z*U,sk=0.7*U,lw=0.16*U;c.shadowBlur=0;
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,g.rx*0.85,g.ry*0.85,0,0,TP);c.fill();
  c.fillStyle=Q.grey;c.fillRect(P.x-0.3*U,ty,0.6*U,z*U);c.fillRect(P.x-1.1*U,P.y-0.25*U,2.2*U,0.35*U);
  // the cloth: its hanging band, then the top
  const rm=Q.mode==='red';   // the red palette swaps it (a white hem, a red top) so the red diners stand clear of it
  c.fillStyle=rm?Q.face:Q.red;c.beginPath();c.moveTo(P.x-g.rx,ty);c.lineTo(P.x-g.rx,ty+sk);c.ellipse(P.x,ty+sk,g.rx,g.ry,0,Math.PI,0,true);c.lineTo(P.x+g.rx,ty);c.closePath();
  c.shadowColor=Q.glow;c.shadowBlur=Q.blur;c.fill();c.shadowBlur=0;c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  c.fillStyle=rm?Q.red:Q.face;for(let i=-2;i<=2;i++){const a=Math.PI/2-i*0.5;c.beginPath();c.arc(P.x+Math.cos(a)*g.rx*0.98,ty+sk*0.62+Math.sin(a)*g.ry,0.17*U,0,TP);c.fill();}
  c.fillStyle=rm?Q.red:Q.face;c.beginPath();c.ellipse(P.x,ty,g.rx,g.ry,0,0,TP);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  c.strokeStyle=rm?Q.face:col('a1');c.lineWidth=0.22*U;c.setLineDash([0.5*U,0.45*U]);c.beginPath();c.ellipse(P.x,ty,g.rx*0.78,g.ry*0.74,0,0,TP);c.stroke();c.setLineDash([]);
  if(cake)cake(c,P.x,ty,U);
}};}
/* A "clink!" burst: a four-point star with rays, q 0..1 through its life. */
function hpClink(c,x,y,u,q){
  u*=1.6;const Q=CUR.P,s=q<0.3?backOut(q/0.3)*1.2:q<0.7?1.2:1.2*(1-q)/0.3,ga=c.globalAlpha;if(s<0.05)return;c.shadowBlur=0;
  c.fillStyle=Q.face;c.beginPath();const r=1.0*u*s;c.moveTo(x,y-r);c.quadraticCurveTo(x,y,x+r,y);c.quadraticCurveTo(x,y,x,y+r);c.quadraticCurveTo(x,y,x-r,y);c.quadraticCurveTo(x,y,x,y-r);c.fill();
  c.strokeStyle=Q.ink;c.lineWidth=0.08*u;c.stroke();
  c.strokeStyle=Q.red;c.lineWidth=0.22*u;c.lineCap='round';c.beginPath();
  for(let i=0;i<4;i++){const a=i*Math.PI/2+0.785,r0=(0.9+q*0.6)*u*Math.min(1,s),r1=r0+0.55*u*Math.min(1,s);c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0*0.85);c.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1*0.85);}
  c.stroke();c.globalAlpha=ga;
}

/* ======== mood scene helpers: sad ======== */
/* ---- the 'sad' scene (a place that is closed right now): a little shop asleep behind a CLOSED sign, a visitor
   who knocks, gets their own tiny rain cloud, then a heart-sun peeks over the awning: see you tomorrow. 8 s loop. ---- */
const sadK=v=>v<0?0:v>1?1:v, sadE=v=>{v=sadK(v);return v*v*(3-2*v);};
/* An actor drawn at a fraction a of the frame's opacity (a walk-in fades in, a walk-off fades out). */
const sadFade=(a,act)=>a>=0.999?act:{x:act.x,y:act.y,g:act.g,top:act.top,d:(c,P,U,G,proj)=>{if(a<=0.01)return;
  const ga=c.globalAlpha;c.globalAlpha=ga*a;act.d(c,P,U,G,proj);c.globalAlpha=ga;}};
/* The shop front: wall, red-and-white scalloped awning, a door with a swinging CLOSED sign, dark windows, and Zzz. */
function sadShop(c,P,U,t,knock,swing,shake){
  const Q=CUR.P,S=setOf(null),wall=Q.light?'#E9EAEE':Q.ink,br=1+Math.sin(t*TAU/3)*0.03;glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,4.3*U,0.9*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineJoin='round';c.lineCap='round';
  // the wall
  glow(c,true);c.fillStyle=wall;c.beginPath();rrect(c,-3.5,-6.5,7,6.5,0.25);c.fill();glow(c,false);
  c.fillStyle=`rgba(${Q.popRGB},.07)`;c.fill();c.strokeStyle=Q.light?Q.grey:Q.line;c.lineWidth=Q.light?0.16:0.14;c.stroke();
  // the windows are the shop's eyes, shut tight: lights off, closed lids, a sleepy droop line over each
  for(let s=-1;s<=1;s+=2){const wx=s*2.45;c.fillStyle=Q.light?'rgba(43,45,54,.18)':`rgba(${Q.popRGB},.14)`;c.beginPath();rrect(c,wx-0.72,-4.7,1.44,2.5,0.22);c.fill();ink(c,0.12);
    c.strokeStyle=Q.light?Q.ink:Q.pop;c.lineWidth=0.22;c.beginPath();c.moveTo(wx-0.5,-3.55);c.lineTo(wx+0.5,-3.55);   // a flat shut lid with drooping lashes
    for(let i=-1;i<=1;i++){c.moveTo(wx+i*0.32,-3.55);c.lineTo(wx+i*0.38,-3.25);}c.stroke();
    c.lineWidth=0.14;c.beginPath();c.moveTo(wx-0.5,-4.3+s*0.08);c.lineTo(wx+0.5,-4.3-s*0.08);c.stroke();}
  // the awning breathes with the snores: a roof cap, then scalloped stripes of the official red and white
  c.save();c.translate(0,-7.75);c.scale(1,br);c.translate(0,7.75);
  c.fillStyle=Q.red3;c.beginPath();rrect(c,-4.0,-7.75,8.0,0.5,0.22);c.fill();ink(c,0.12);
  for(let i=0;i<6;i++){const x0=-3.9+i*1.3,x1=x0+1.3;c.fillStyle=i%2?Q.face:Q.red;c.beginPath();c.moveTo(x0,-7.3);c.lineTo(x1,-7.3);c.lineTo(x1,-6.35);
    c.arc(x0+0.65,-6.35,0.65,0,Math.PI);c.closePath();c.fill();ink(c,0.1);}
  c.restore();
  // the door, rattling when knocked
  c.save();c.translate(shake,0);
  c.fillStyle=S.a2;c.beginPath();rrect(c,-1.25,-5.4,2.5,5.4,0.55);c.fill();ink(c,0.15);
  c.strokeStyle=`rgba(0,0,0,.22)`;c.lineWidth=0.1;c.beginPath();rrect(c,-0.85,-1.9,1.7,1.45,0.18);c.stroke();
  c.fillStyle=`rgba(${Q.popRGB},${Q.light?0.55:0.16})`;c.beginPath();c.moveTo(-0.8,-4.25);c.arc(0,-4.25,0.8,Math.PI,TAU);c.closePath();c.fill();ink(c,0.1);   // an arched window, dark inside
  c.fillStyle=Q.face;c.beginPath();c.arc(0.82,-2.4,0.19,0,TAU);c.fill();ink(c,0.08);                                // the knob
  // two planks nailed across the door in an X: closed, readable from the air
  for(let j=-1;j<=1;j+=2){c.save();c.translate(0,-2.9);c.rotate(j*0.62);c.fillStyle=Q.wood;c.beginPath();rrect(c,-1.75,-0.24,3.5,0.48,0.1);c.fill();ink(c,0.12);
    c.fillStyle=Q.ink;c.beginPath();c.arc(-1.4,0,0.08,0,TAU);c.arc(1.4,0,0.08,0,TAU);c.fill();c.restore();}
  // the CLOSED sign on a nail, swinging: a bold red sign (the word only when it is big enough to read)
  c.save();c.translate(0,-4.55);c.rotate(swing);
  c.strokeStyle=Q.ink;c.lineWidth=0.1;c.beginPath();c.moveTo(-0.75,0.5);c.lineTo(0,0);c.lineTo(0.75,0.5);c.stroke();
  c.fillStyle=Q.red;c.beginPath();rrect(c,-1.3,0.42,2.6,1.05,0.26);c.fill();ink(c,0.14);
  const px=c.getTransform().a;c.fillStyle=Q.face;
  if(px*0.6>=7){c.font='900 0.62px system-ui,Segoe UI,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('CLOSED',0,0.96);}
  else{c.beginPath();rrect(c,-0.85,0.82,1.7,0.28,0.12);c.fill();}
  c.fillStyle=Q.ink;c.beginPath();c.arc(0,0,0.1,0,TAU);c.fill();c.restore();
  c.restore();
  // knock knock: little impact marks by the door's edge
  if(knock>0.02){const ga=c.globalAlpha;c.globalAlpha=ga*knock;c.strokeStyle=Q.pop;c.lineWidth=0.14;const r0=0.35+(1-knock)*0.35;c.beginPath();
    for(let i=-1;i<=1;i++){const a=Math.PI+i*0.55;c.moveTo(-1.35+Math.cos(a)*r0,-2.55+Math.sin(a)*r0);c.lineTo(-1.35+Math.cos(a)*(r0+0.45),-2.55+Math.sin(a)*(r0+0.45));}
    c.stroke();c.globalAlpha=ga;}
  // the shop itself is asleep
  zzz(c,t,3.0,-8.1,1.05,S);
  c.restore();
}
/* The heart-sun that peeks over the awning: turning rays, a smiling face, a little wave. rise 0 hidden, 1 fully up. */
function sadSun(c,P,U,t,rise){
  if(rise<=0.01)return;const Q=CUR.P;glow(c,false);
  c.save();c.translate(P.x-1.7*U,P.y-(6.3+rise*3.0)*U);c.scale(U,U);c.lineCap='round';
  const ga=c.globalAlpha,S=setOf(null);c.globalAlpha=ga*sadK((rise-0.45)/0.4);c.lineWidth=0.32;
  for(let j=0;j<2;j++){c.strokeStyle=j?(Q.mode==='red'?Q.face:S.a2):Q.red;c.beginPath();
    for(let i=j;i<10;i+=2){const a=t*0.6+i*TAU/10,r1=1.75+Math.sin(t*4+i)*0.08;c.moveTo(Math.cos(a)*r1,-0.15+Math.sin(a)*r1);c.lineTo(Math.cos(a)*(r1+0.6),-0.15+Math.sin(a)*(r1+0.6));}
    if(Q.light){c.save();c.strokeStyle=Q.ink;c.lineWidth=0.46;c.stroke();c.restore();}c.stroke();}
  c.globalAlpha=ga;
  c.rotate(Math.sin(t*2.4)*0.08);
  glow(c,true);c.fillStyle=Q.red;c.beginPath();heartPath(c,0,0.55,1.15);c.fill();glow(c,false);ink(c,0.13);
  c.fillStyle=Q.feat;c.beginPath();c.arc(-0.42,-0.2,0.15,0,TAU);c.arc(0.42,-0.2,0.15,0,TAU);c.fill();
  c.fillStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(-0.37,-0.26,0.05,0,TAU);c.arc(0.47,-0.26,0.05,0,TAU);c.fill();
  c.strokeStyle=Q.feat;c.lineWidth=0.12;c.beginPath();c.arc(0,0.02,0.26,Math.PI*0.15,Math.PI*0.85);c.stroke();
  c.fillStyle='rgba(255,255,255,.38)';c.beginPath();c.ellipse(-0.72,0.12,0.2,0.12,0,0,TAU);c.ellipse(0.72,0.12,0.2,0.12,0,0,TAU);c.fill();
  const wv=Math.sin(t*11)*0.35;if(rise>0.5){c.fillStyle=Q.red;c.beginPath();c.arc(1.55+Math.cos(-0.9+wv)*0.2,-0.6+Math.sin(-0.9+wv)*0.5,0.28,0,TAU);c.fill();ink(c,0.1);}  // a tiny waving hand
  c.restore();
}
/* The visitor's very own rain cloud, popping in, raining, then drifting off. */
function sadCloud(c,P,U,t,a,s,dx,dz,drops){
  if(a<=0.01)return;const ga=c.globalAlpha;c.globalAlpha=ga*a;glow(c,false);
  c.save();c.translate(P.x+dx*U,P.y-(7.7+dz)*U+Math.sin(t*2.2)*0.12*U);c.scale(U,U);rainCloud(c,t,0,0,s,true,0.62,drops);c.restore();c.globalAlpha=ga;
}
/* A puddle growing under the cloud, with rings where the drops land. */
function sadPuddle(c,P,G,t,R,a){
  if(a<=0.01||R<0.05)return;const Q=CUR.P,g=G(R),ga=c.globalAlpha;glow(c,false);
  c.globalAlpha=ga*a*(Q.light?0.55:0.5);c.fillStyle=Q.water;c.beginPath();c.ellipse(P.x,P.y,g.rx,g.ry,0,0,TAU);c.fill();
  c.globalAlpha=ga*a*0.8;c.strokeStyle=Q.light?Q.ink:Q.water;c.lineWidth=Math.max(1,0.1*G(1).rx);c.stroke();
  c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=1.2;
  for(let i=0;i<4;i++){const k=(t*1.3+i*0.29)%1,ox=(-0.45+i*0.3)*g.rx;c.globalAlpha=ga*a*(1-k)*0.9;c.beginPath();c.ellipse(P.x+ox,P.y,g.rx*0.4*k+0.5,g.ry*0.4*k+0.3,0,0,TAU);c.stroke();}   // a ripple ring for each drop
  c.globalAlpha=ga;
}
/* A speech bubble on the scene's own clock: icon shown from time a for d seconds. */
function sadSay(c,P,U,L,a,d,icon,S){const s=(L-a)/d*0.8;if(s<0||s>=0.8)return false;
  c.save();c.translate(P.x+1.7*U,P.y-6.0*U);c.scale(U,U);emote(c,s/0.28,0,0,icon,1.4,0,S);c.restore();return true;}

/* ======== mood scene helpers: fun ======== */
/* ---- fun: an arcade cabinet and a tiny loop-the-loop coaster ----
   funCab: a cabinet whose screen plays a little invaders game, then flashes a big star on a win (win: seconds since the win, or -1).
   funLoop: a vertical loop of track with a two-seat car whizzing round it, riders screaming with joy at the top. */
function funCab(c,P,U,t,win){
  const Q=CUR.P,S=setOf();glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,1.9*U,0.6*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineJoin='round';c.lineCap='round';
  // the box, with a darker side face so it reads as a solid
  c.fillStyle=Q.red3;c.beginPath();c.moveTo(1.25,-0.05);c.lineTo(1.65,-0.35);c.lineTo(1.65,-5.75);c.lineTo(1.25,-5.6);c.closePath();c.fill();ink(c,0.12);
  c.fillStyle=Q.red;c.beginPath();rrect(c,-1.3,-5.6,2.55,5.6,0.22);c.fill();ink(c,0.16);   // no glow on the body: only the screen lights up
  // the marquee with chasing bulbs
  c.fillStyle=S.a1;c.beginPath();rrect(c,-1.45,-6.2,2.85,0.85,0.25);c.fill();ink(c,0.14);
  for(let i=0;i<5;i++){const on=((Math.floor(t*8)+i)%3)===0||win>=0&&Math.sin(t*20+i)>0;
    c.fillStyle=on?Q.face:Q.red4;c.beginPath();c.arc(-1.05+i*0.53,-5.78,0.15,0,TAU);c.fill();}
  // the screen
  const sx=-1.12,sy=-5.2,sw=2.3,sh=2.0;
  c.fillStyle=Q.ink;c.beginPath();rrect(c,sx-0.12,sy-0.12,sw+0.24,sh+0.24,0.2);c.fill();
  c.save();c.beginPath();rrect(c,sx,sy,sw,sh,0.14);c.clip();
  if(win<0){
    c.fillStyle=Q.feat;c.fillRect(sx,sy,sw,sh);
    const ox=Math.sin(t*2.2)*0.32;c.fillStyle=S.a2;                       // invaders marching
    for(let r=0;r<2;r++)for(let i=0;i<3;i++){const ix=sx+0.5+i*0.66+ox,iy=sy+0.38+r*0.55+((Math.floor(t*4)+i)%2)*0.06;
      c.fillRect(ix-0.23,iy-0.13,0.46,0.27);c.fillRect(ix-0.3,iy+0.08,0.13,0.14);c.fillRect(ix+0.17,iy+0.08,0.13,0.14);
      c.fillStyle=Q.feat;c.fillRect(ix-0.12,iy-0.06,0.08,0.08);c.fillRect(ix+0.05,iy-0.06,0.08,0.08);c.fillStyle=S.a2;}
    const px=sx+sw/2+Math.sin(t*3.1)*0.7;c.fillStyle=Q.face;                // the ship and its shots
    c.beginPath();c.moveTo(px-0.32,sy+sh-0.14);c.lineTo(px+0.32,sy+sh-0.14);c.lineTo(px,sy+sh-0.55);c.closePath();c.fill();
    const k=(t*2.6)%1;c.fillStyle=Q.red;c.fillRect(px-0.06,sy+sh-0.65-k*1.2,0.12,0.28);
    if(Math.sin(t*9)>0.85){c.fillStyle=S.a1;c.beginPath();starPath(c,sx+sw/2+ox,sy+0.4,0.28);c.fill();}  // a hit flash
  }else{
    const fl=Math.floor(win*8)%2;c.fillStyle=fl?S.a1:Q.face;c.fillRect(sx,sy,sw,sh);
    c.strokeStyle=fl?Q.face:S.a1;c.lineWidth=0.16;c.beginPath();          // rays turning
    for(let i=0;i<8;i++){const a=win*3+i*TAU/8;c.moveTo(sx+sw/2,sy+sh/2);c.lineTo(sx+sw/2+Math.cos(a)*1.6,sy+sh/2+Math.sin(a)*1.6);}c.stroke();
    const sc=0.62+Math.min(1,win*4)*0.14+Math.sin(win*12)*0.06;c.fillStyle=Q.red;c.shadowColor=Q.glow;c.shadowBlur=Q.blur*2;c.beginPath();star5(c,sx+sw/2,sy+sh/2+0.05,sc);c.fill();glow(c,false);ink(c,0.08);
  }
  c.restore();
  c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.moveTo(sx+0.15,sy+0.12);c.lineTo(sx+0.55,sy+0.12);c.lineTo(sx+0.15,sy+0.65);c.closePath();c.fill();   // glass glint
  // the control ledge: a joystick that wiggles and two buttons that blink
  c.fillStyle=Q.red2;c.beginPath();rrect(c,-1.55,-3.05,3.1,0.55,0.18);c.fill();ink(c,0.13);
  const ja=win<0?Math.sin(t*17)*0.45:0.15;c.strokeStyle=Q.ink;c.lineWidth=0.16;c.beginPath();c.moveTo(-0.7,-2.95);c.lineTo(-0.7+Math.sin(ja)*0.55,-2.95-Math.cos(ja)*0.55);c.stroke();
  c.fillStyle=S.a2;c.beginPath();c.arc(-0.7+Math.sin(ja)*0.55,-2.95-Math.cos(ja)*0.55,0.2,0,TAU);c.fill();ink(c,0.09);
  for(let i=0;i<2;i++){const pr=win<0&&Math.sin(t*21+i*2)>0.3;c.fillStyle=i?Q.face:S.a1;
    c.beginPath();c.ellipse(0.25+i*0.62,-3.0+(pr?0.05:0),0.2,0.12,0,0,TAU);c.fill();ink(c,0.08);}
  // the kick plate and coin slot
  c.fillStyle=Q.red4;c.beginPath();rrect(c,-0.42,-1.7,0.84,0.62,0.1);c.fill();
  c.fillStyle=S.a1;c.fillRect(-0.06,-1.6,0.12,0.4);
  // JACKPOT: coins spit out of the slot in arcs, amber discs (white in the red palette) with an ink rim and a glint
  if(win>=0&&win<2.2)for(let i=0;i<6;i++){const e=win-i*0.12;if(e<0||e>1.1)continue;const dir=i%2?1:-1,vx=dir*(1.2+(i%3)*0.6),
      x=vx*e,y=-1.4-e*4.2+e*e*5.2,r=0.32*(e>0.9?(1.1-e)/0.2:1);if(r<0.08)continue;
    c.fillStyle=Q.mode==='red'?Q.face:Q.acc.amber;c.beginPath();c.ellipse(x,y,r*Math.abs(Math.cos(win*9+i))+0.08,r,0,0,TAU);c.fill();ink(c,0.08);
    c.fillStyle='#FFFFFF';c.beginPath();starPath(c,x+r*0.4,y-r*0.5,0.16);c.fill();}
  c.restore();
}
function funLoop(c,P,U,t){
  const Q=CUR.P,S=setOf(),R=1.8,cy=-2.35;glow(c,false);U*=1.4;
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.15*U,3.0*U,0.6*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  // supports, then the run-in rails and the loop: a solid accent track with an ink edge (no glow: it sits back)
  c.strokeStyle=Q.grey;c.lineWidth=0.2;c.beginPath();c.moveTo(-1.3,0);c.lineTo(0,cy);c.lineTo(1.3,0);
  c.moveTo(-2.5,0);c.lineTo(-2.5,cy+R);c.moveTo(2.5,0);c.lineTo(2.5,cy+R);c.stroke();
  c.beginPath();c.moveTo(-2.9,cy+R);c.lineTo(2.9,cy+R);c.moveTo(R,cy);c.arc(0,cy,R,0,TAU);
  c.strokeStyle=Q.ink;c.lineWidth=0.5;c.stroke();c.strokeStyle=Q.mode==='red'?Q.face:S.a2;c.lineWidth=0.3;c.stroke();
  c.strokeStyle=Q.red;c.lineWidth=0.12;c.beginPath();                    // red ties round the loop
  for(let i=0;i<12;i++){const a=i*TAU/12;c.moveTo(Math.sin(a)*(R-0.2),cy+Math.cos(a)*(R-0.2));c.lineTo(Math.sin(a)*(R+0.2),cy+Math.cos(a)*(R+0.2));}c.stroke();
  // the car: fast through the bottom, slow over the top
  const p=(t/2.9)%1,th=TAU*p+0.62*Math.sin(TAU*p),top=Math.cos(th)<-0.55;
  c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=0.09;c.beginPath();   // motion streaks trailing the car round the loop
  for(let j=0;j<3;j++){const r=R-0.65-j*0.22,a0=th-0.25,a1=th-0.85-j*0.15;c.moveTo(Math.sin(a0)*r,cy+Math.cos(a0)*r);
    for(let i=1;i<=6;i++){const a=a0+(a1-a0)*i/6;c.lineTo(Math.sin(a)*r,cy+Math.cos(a)*r);}}c.stroke();
  c.save();c.translate(Math.sin(th)*(R-0.18),cy+Math.cos(th)*(R-0.18));c.rotate(-th);c.scale(1.25,1.25);
  for(let j=0;j<2;j++){const rx=-0.42+j*0.84,ry=-1.02,arm=top?1.2:0.9+Math.sin(t*9+j)*0.3;   // two riders, hands way up
    c.strokeStyle=Q.ink;c.lineWidth=0.3;c.beginPath();c.moveTo(rx-0.25,ry+0.15);c.lineTo(rx-0.45,ry-0.45*arm);c.moveTo(rx+0.25,ry+0.15);c.lineTo(rx+0.45,ry-0.45*arm);c.stroke();
    c.fillStyle=Q.face;c.beginPath();c.arc(rx,ry,0.4,0,TAU);c.fill();ink(c,0.09);
    c.fillStyle=Q.hair[j?3:0];c.beginPath();c.arc(rx,ry,0.42,Math.PI*1.2,Math.PI*1.8);c.closePath();c.fill();
    c.strokeStyle=Q.feat;c.fillStyle=Q.feat;c.lineWidth=0.08;c.beginPath();c.arc(rx-0.15,ry+0.02,0.09,Math.PI*1.1,Math.PI*1.9);c.arc(rx+0.15,ry+0.02,0.09,Math.PI*1.1,Math.PI*1.9);c.stroke();
    c.beginPath();c.ellipse(rx,ry+0.18,0.11,0.14,0,0,TAU);c.fill();}   // both riders shout 'wee!'
  glow(c,true);c.fillStyle=Q.red;c.beginPath();rrect(c,-0.95,-0.68,1.9,0.62,0.26);c.fill();glow(c,false);ink(c,0.11);c.fillStyle=Q.face;
  c.fillRect(-0.95,-0.45,1.9,0.14);
  c.fillStyle=Q.ink;c.beginPath();c.arc(-0.55,-0.02,0.15,0,TAU);c.arc(0.55,-0.02,0.15,0,TAU);c.fill();
  c.restore();
  if(top){const ga=c.globalAlpha;c.globalAlpha=ga*0.85;sparkles(c,t,0,cy-R-0.6,4,1.2,S);c.globalAlpha=ga;}
  c.restore();
}

/* ======== mood scene helpers: party ======== */
/* ---- party props: a light-up dance floor, the DJ booth, speakers ----
   lt is the time inside the scene's 8 s loop; the beat is every 0.5 s (120 bpm). */
const PFG=new Float32Array(72);   // the floor's 6 x 6 corner grid, projected once a frame
function partyFloor(c,proj,lt,drop){
  const Q=CUR.P,S=setOf(),N=5,T=3.6,h=N*T/2,ga=c.globalAlpha,bi=Math.floor(lt*2),bf=lt*2-bi,kick=(1-bf)*(1-bf);
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const p=proj(-h+i*T,-h+j*T),k=(j*(N+1)+i)*2;PFG[k]=p.x;PFG[k+1]=p.y;}
  glow(c,false);c.lineJoin='round';
  const rm=Q.mode==='red',hit=drop&&lt<4.5,hero=(bi*7+3)%25,cols=rm?[Q.red,Q.face,Q.red2]:[S.a1,S.a2,Q.red];   // the drop's first beat slams the floor bright
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const ring=Math.max(Math.abs(i-2),Math.abs(j-2)),id=j*N+i,
      lit=drop?((bi-ring)%3+3)%3===0:(i*2+j*3+bi)%5===0,        // groove: a few tiles flash on each beat; drop: rings ripple out
      k0=(j*(N+1)+i)*2,k1=k0+2,k2=k0+(N+1)*2+2,k3=k0+(N+1)*2,
      mx=(PFG[k0]+PFG[k1]+PFG[k2]+PFG[k3])/4,my=(PFG[k0+1]+PFG[k1+1]+PFG[k2+1]+PFG[k3+1])/4,q=0.9;
    c.beginPath();c.moveTo(mx+(PFG[k0]-mx)*q,my+(PFG[k0+1]-my)*q);c.lineTo(mx+(PFG[k1]-mx)*q,my+(PFG[k1+1]-my)*q);
    c.lineTo(mx+(PFG[k2]-mx)*q,my+(PFG[k2+1]-my)*q);c.lineTo(mx+(PFG[k3]-mx)*q,my+(PFG[k3+1]-my)*q);c.closePath();
    const on=lit||!drop&&id===hero;
    if(on){c.globalAlpha=ga*(hit||id===hero&&!drop?0.95:0.62+kick*0.3);c.fillStyle=drop&&ring===0?Q.face:cols[(i+j*2+bi)%3];}
    else{c.globalAlpha=ga*(Q.light?0.85:0.9);c.fillStyle=Q.light?'#FFFFFF':'#16161D';}
    c.fill();c.globalAlpha=ga*(Q.light?0.25:0.22);c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=1;c.stroke();
  }
  c.globalAlpha=ga;
}
function partyBooth(c,P,U,lt){
  const Q=CUR.P,S=setOf(),w=7.4*U,h=2.2*U,x0=P.x-w/2,y0=P.y-h,bi=Math.floor(lt*2),bf=lt*2-bi,kick=(1-bf)*(1-bf),lw=Math.max(1,0.12*U);
  // the deck top and two spinning turntables
  glow(c,false);c.fillStyle=Q.grey;c.beginPath();rrect(c,x0-0.25*U,y0-0.8*U,w+0.5*U,0.9*U,0.25*U);c.fill();ink(c,lw);
  for(let s=-1;s<=1;s+=2){const cx=P.x+s*1.9*U,cy=y0-0.36*U,a=lt*TAU*1.5*s;
    c.fillStyle=Q.ink;c.beginPath();c.ellipse(cx,cy,1.05*U,0.32*U,0,0,TAU);c.fill();c.strokeStyle=Q.grey2;c.lineWidth=lw;c.stroke();
    c.fillStyle=Q.red;c.beginPath();c.ellipse(cx,cy,0.3*U,0.1*U,0,0,TAU);c.fill();
    c.fillStyle=Q.spark;c.beginPath();c.arc(cx+Math.cos(a)*0.72*U,cy+Math.sin(a)*0.21*U,0.13*U,0,TAU);c.fill();}
  // the front panel with a red stripe and an equaliser jumping to the beat
  glow(c,true);c.fillStyle=Q.feat;c.beginPath();rrect(c,x0,y0,w,h,0.3*U);c.fill();glow(c,false);c.strokeStyle=Q.line;c.lineWidth=1;c.stroke();
  c.fillStyle=Q.red;c.fillRect(x0+0.3*U,y0+0.22*U,w-0.6*U,0.24*U);
  for(let i=0;i<9;i++){const bh=(0.28+0.72*Math.abs(Math.sin(lt*7.3+i*1.7))*(0.45+0.55*kick))*h*0.55,bx=x0+0.75*U+i*(w-1.5*U)/8-0.22*U;
    c.fillStyle=S.conf[i%4];c.beginPath();rrect(c,bx,y0+h-0.28*U-bh,0.44*U,bh,0.1*U);c.fill();}
}
function partySpeaker(c,P,U,lt){
  const Q=CUR.P,S=setOf(),bf=lt*2-Math.floor(lt*2),kick=(1-bf)*(1-bf),w=2.3*U*(1+kick*0.04),h=3.5*U*(1-kick*0.03),x0=P.x-w/2,y0=P.y-h,lw=Math.max(1,0.1*U);
  glow(c,true);c.fillStyle=Q.feat;c.beginPath();rrect(c,x0,y0,w,h,0.3*U);c.fill();glow(c,false);c.strokeStyle=Q.line;c.lineWidth=1;c.stroke();
  for(let j=0;j<2;j++){const r=(j?0.82*(1+kick*0.16):0.42)*U,cy=y0+h*(j?0.66:0.24);
    c.fillStyle=Q.grey;c.beginPath();c.arc(P.x,cy,r,0,TAU);c.fill();ink(c,lw);
    c.fillStyle=S.a1;c.beginPath();c.arc(P.x,cy,r*0.45,0,TAU);c.fill();ink(c,lw*0.7);}
}

/* ======== mood scene helpers: quiet ======== */
/* ---- the quiet scene's own pieces: a bench, a reader's book, a painting that winks, a pop-up bubble, floating motes ---- */
const qSS=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);};
/* A park/gallery bench seen from the front: two back slats, a seat, four legs. Drawn just behind its sitter. */
function qBench(c,P,U){
  const Q=CUR.P,S=setOf();glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.25*U,2.6*U,0.6*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  for(let s=-1;s<=1;s+=2){c.beginPath();c.moveTo(s*1.8,-1.95);c.lineTo(s*1.8,0);ink(c,0.42);c.strokeStyle=Q.grey;c.lineWidth=0.22;c.stroke();}
  glow(c,true);c.fillStyle=S.a2;
  c.beginPath();rrect(c,-2.25,-1.95,4.5,0.36,0.12);c.fill();c.beginPath();rrect(c,-2.25,-1.42,4.5,0.36,0.12);c.fill();
  c.beginPath();rrect(c,-2.4,-0.8,4.8,0.36,0.12);c.fill();glow(c,false);
  c.beginPath();rrect(c,-2.25,-1.95,4.5,0.36,0.12);ink(c,0.12);c.beginPath();rrect(c,-2.25,-1.42,4.5,0.36,0.12);ink(c,0.12);
  c.beginPath();rrect(c,-2.4,-0.8,4.8,0.36,0.12);ink(c,0.12);
  c.restore();
}
/* The reader's book, in the sitter's own units (same origin and bob as chibi). lift 0 = open on the lap,
   1 = held up to the nose (we see the cover). flip 0..1 turns a page right to left. */
function qBook(c,P,U,bob,lift,flip){
  const Q=CUR.P,S=setOf(),by=-1.15;glow(c,false);
  c.save();c.translate(P.x,P.y+bob*U);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  if(lift<0.5){const ly=by+0.05-lift*0.5;
    c.fillStyle=S.a2;c.beginPath();rrect(c,-1.02,ly-0.64,2.04,1.04,0.1);c.fill();ink(c,0.1);
    c.fillStyle=Q.paper;c.beginPath();c.moveTo(0,ly-0.4);c.quadraticCurveTo(-0.45,ly-0.62,-0.9,ly-0.5);c.lineTo(-0.9,ly+0.28);c.quadraticCurveTo(-0.45,ly+0.16,0,ly+0.34);
    c.quadraticCurveTo(0.45,ly+0.16,0.9,ly+0.28);c.lineTo(0.9,ly-0.5);c.quadraticCurveTo(0.45,ly-0.62,0,ly-0.4);c.closePath();c.fill();
    c.strokeStyle=Q.ink;c.lineWidth=0.07;c.beginPath();c.moveTo(0,ly-0.4);c.lineTo(0,ly+0.34);
    c.moveTo(-0.72,ly-0.25);c.lineTo(-0.2,ly-0.2);c.moveTo(0.2,ly-0.2);c.lineTo(0.72,ly-0.25);c.moveTo(-0.72,ly);c.lineTo(-0.2,ly+0.05);c.moveTo(0.2,ly+0.05);c.lineTo(0.72,ly);c.stroke();
    if(flip>0&&flip<1){const a=flip*Math.PI,w=0.9*Math.cos(a),h=Math.sin(a)*0.45;
      c.fillStyle=Q.paper;c.beginPath();c.moveTo(0,ly-0.4);c.quadraticCurveTo(w*0.5,ly-0.62-h,w,ly-0.5-h);c.lineTo(w,ly+0.28-h);c.quadraticCurveTo(w*0.5,ly+0.16-h,0,ly+0.34);c.closePath();c.fill();ink(c,0.07);
      const ga=c.globalAlpha;c.globalAlpha=ga*Math.sin(a);c.strokeStyle=Q.line;c.lineWidth=0.08;c.beginPath();       // a little whoosh
      c.arc(w*0.6,ly-0.75-h,0.35,Math.PI*1.15,Math.PI*1.7);c.moveTo(w*0.6+0.25,ly-0.95-h);c.arc(w*0.6,ly-0.95-h,0.25,Math.PI*1.9,Math.PI*2.3);c.stroke();c.globalAlpha=ga;}
  }else{const ly=by-0.62,k=1.12;c.translate(0,ly);c.scale(k,k);   // held up to the nose: only the eyes and glasses peek over
    c.fillStyle=Q.red;c.beginPath();c.moveTo(0.42,0.5);c.lineTo(0.62,0.5);c.lineTo(0.62,1.05);c.lineTo(0.52,0.94);c.lineTo(0.42,1.05);c.closePath();c.fill();   // the bookmark ribbon
    glow(c,true);c.fillStyle=S.a2;c.beginPath();rrect(c,-1.05,-0.66,2.1,1.24,0.14);c.fill();glow(c,false);ink(c,0.12);
    c.fillStyle='rgba(0,0,0,.18)';c.fillRect(-1.0,-0.62,0.22,1.16);
    c.fillStyle=Q.paper;c.beginPath();rrect(c,-0.5,-0.42,1.15,0.34,0.08);c.fill();
    c.fillStyle=Q.mode==='red'?Q.paper:Q.red;c.beginPath();heartPath(c,0.08,0.22,0.17);c.fill();
  }
  c.restore();
}
/* A painting on an easel: a portrait whose eyes follow the visitor (look -1..0) and who winks (wink true). */
function qFrame(c,P,U,t,look,wink,burst){
  const Q=CUR.P,S=setOf(),red=Q.mode==='red';glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,1.7*U,0.5*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(-1.25,0);c.lineTo(-0.3,-5.2);c.moveTo(1.25,0);c.lineTo(0.3,-5.2);c.moveTo(-1.55,-1.72);c.lineTo(1.55,-1.72);
  ink(c,0.42);c.strokeStyle=Q.grey;c.lineWidth=0.22;c.stroke();
  glow(c,true);c.fillStyle=Q.red;c.beginPath();rrect(c,-1.8,-5.15,3.6,3.3,0.22);c.fill();glow(c,false);ink(c,0.16);
  c.fillStyle=Q.paper;c.beginPath();rrect(c,-1.42,-4.78,2.84,2.56,0.1);c.fill();ink(c,0.1);
  c.save();c.beginPath();c.rect(-1.42,-4.78,2.84,2.56);c.clip();
  const hy=-3.55;
  c.fillStyle=S.a1;c.beginPath();c.ellipse(0,-2.0,1.05,0.62,0,0,TAU);c.fill();ink(c,0.09);              // shoulders
  c.beginPath();c.ellipse(0,hy+0.22,0.9,1.0,0,0,TAU);c.fill();ink(c,0.09);                                 // long hair behind
  c.fillStyle=Q.face;c.beginPath();c.arc(0,hy,0.68,0,TAU);c.fill();ink(c,0.09);
  c.fillStyle=S.a1;c.beginPath();c.arc(0,hy,0.71,Math.PI*1.05,Math.PI*1.95);c.quadraticCurveTo(0.2,hy-0.25,-0.05,hy-0.42);c.quadraticCurveTo(-0.4,hy-0.25,-0.69,hy-0.12);c.closePath();c.fill();
  const ex=look*0.13;c.fillStyle=Q.feat;c.strokeStyle=Q.feat;c.lineWidth=0.08;
  c.beginPath();c.arc(-0.24+ex,hy+0.05,0.085,0,TAU);c.fill();
  if(wink){c.beginPath();c.arc(0.24+ex,hy+0.1,0.11,Math.PI*1.15,Math.PI*1.85);c.stroke();}
  else{c.beginPath();c.arc(0.24+ex,hy+0.05,0.085,0,TAU);c.fill();}
  c.beginPath();c.arc(ex*0.5+0.02,hy+0.2,wink?0.2:0.15,Math.PI*0.2,Math.PI*0.8);c.stroke();                  // the famous little smile
  c.fillStyle=Q.blush;c.beginPath();c.ellipse(-0.42+ex,hy+0.25,0.13,0.08,0,0,TAU);c.ellipse(0.42+ex,hy+0.25,0.13,0.08,0,0,TAU);c.fill();
  c.restore();
  sparkles(c,t,0,-3.5,3,2.3,S);
  if(burst>0&&burst<1){const ga=c.globalAlpha,b=backOut(Math.min(1,burst*3));c.globalAlpha=ga*(burst<0.6?1:(1-burst)/0.4);   // the wink: a big sparkle
    c.fillStyle=Q.light?Q.red:Q.face;c.beginPath();starPath(c,1.1,-4.5,0.4+b*0.8);c.fill();if(Q.light){c.strokeStyle=Q.ink;c.lineWidth=0.06;c.stroke();}
    c.fillStyle=Q.red;c.beginPath();starPath(c,0.45,-5.4,0.2+b*0.35);c.fill();c.globalAlpha=ga;}
  c.restore();
}
/* A speech bubble that pops in and out over k = 0..1, holding 'shh' or a kit icon. */
function qBub(c,x,y,s,k,what){
  if(k<=0||k>=1)return;const Q=CUR.P,sc=(k<0.14?backOut(k/0.14):k>0.86?(1-k)/0.14:1)*s;if(sc<=0.01)return;
  const w=what==='shh'?1.25:0.95;glow(c,false);
  c.save();c.translate(x,y+Math.sin(k*20)*0.04*s);c.scale(sc,sc);c.lineCap='round';c.lineJoin='round';
  const bg=what==='shh'?(Q.light?'#ECE8FA':'#E4DEFF'):Q.paper;   // the hush is a soft lilac-grey whisper, not a shout
  c.fillStyle=bg;c.beginPath();rrect(c,-w,-0.85,w*2,1.55,0.6);c.fill();ink(c,0.12);
  c.beginPath();c.moveTo(-0.5,0.66);c.lineTo(-0.82,1.14);c.lineTo(-0.08,0.68);c.closePath();c.fill();
  c.beginPath();c.moveTo(-0.5,0.7);c.lineTo(-0.82,1.14);c.lineTo(-0.08,0.7);ink(c,0.12);
  c.fillStyle=bg;c.fillRect(-0.48,0.6,0.38,0.12);
  if(what==='shh'){c.fillStyle=Q.feat;c.font='700 0.8px system-ui,Segoe UI,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('shh',0,-0.1);}
  else icon(c,what,0,-0.08,0.6,setOf());
  c.restore();
}
/* Soft dots drifting up through the room, in world space (proj), drawn behind the figures. */
function qMotes(c,U,proj,t){
  const Q=CUR.P,S=setOf(),ga=c.globalAlpha;glow(c,false);
  for(let i=0;i<10;i++){const k=(t*0.08+i*0.173)%1,bx=((i*7.3)%22)-11+Math.sin(t*0.7+i*1.3)*0.8,by=((i*4.1)%11)-2,M=proj(bx,by),
    r=(0.09+((i*3)%4)*0.035)*U,y=M.y-(1.2+k*8)*U;
    c.fillStyle=i%3===0?S.a1:i%3===1?S.a2:Q.spark;
    if(i%3<2){c.globalAlpha=ga*Math.sin(k*Math.PI)*0.18;c.beginPath();c.arc(M.x,y,r*2.4,0,TAU);c.fill();}
    c.globalAlpha=ga*Math.sin(k*Math.PI)*0.7;c.beginPath();c.arc(M.x,y,r,0,TAU);c.fill();}
  c.globalAlpha=ga;
}

/* ======== mood scene helpers: chill ======== */
/* ---- chill scene pieces: a bean bag, a boombox, a palm, a hammock with its sleeper ---- */
/* A squashy bean bag at P (screen), sq = squash 0..0.1, colr = fill. Drawn in units. */
function beanBag(c,P,U,sq,colr){
  const Q=CUR.P,w=1.55*(1+sq),h=1.05*(1-sq);
  c.save();c.translate(P.x,P.y);c.scale(U,U);glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(0,0.2,1.85,0.55,0,0,TAU);c.fill();
  glow(c,true);c.fillStyle=colr;c.beginPath();c.moveTo(-w,-0.15);
  c.bezierCurveTo(-w*1.12,-h*1.9,-w*0.35,-h*1.75,0,-h*1.3);
  c.bezierCurveTo(w*0.35,-h*1.75,w*1.12,-h*1.9,w,-0.15);
  c.quadraticCurveTo(0,0.42,-w,-0.15);c.closePath();c.fill();glow(c,false);ink(c,0.15);
  c.fillStyle='rgba(255,255,255,.28)';c.beginPath();c.ellipse(-w*0.55,-h*1.35,0.32,0.16,-0.5,0,TAU);c.fill();
  c.restore();
}
/* A palm tree at P leaning dir (-1/1); part 0 draws the trunk, 1 the fronds. */
function palm(c,P,U,dir,t,part){
  const Q=CUR.P,S=setOf(),tx=dir*0.9,ty=-5.4;
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';glow(c,false);
  if(!part){
    c.fillStyle=Q.shadow;c.beginPath();c.ellipse(0,0.15,1.1,0.35,0,0,TAU);c.fill();
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-dir*0.25,-2.7,tx,ty);ink(c,0.78);
    c.strokeStyle=Q.grey;c.lineWidth=0.52;c.stroke();   // a grey trunk: the fronds carry the colour
    c.strokeStyle=Q.ink;c.lineWidth=0.1;c.beginPath();
    for(let i=1;i<6;i++){const s=i/6,x=2*(1-s)*s*(-dir*0.25)+s*s*tx,y=2*(1-s)*s*-2.7+s*s*ty;c.moveTo(x-0.25,y+0.07);c.lineTo(x+0.25,y-0.07);}
    c.stroke();
  }else{
    c.translate(tx,ty);
    for(let i=0;i<5;i++){const a=Math.PI*(-1.05+i*0.27)+Math.sin(t*1.3+i*1.1)*0.07;
      c.save();c.rotate(a);c.fillStyle=Q.leaf;c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(0.9,-0.62,1.9,0.28);c.quadraticCurveTo(0.95,0.05,0,0);c.closePath();c.fill();ink(c,0.1);
      c.strokeStyle='rgba(0,0,0,.2)';c.lineWidth=0.07;c.beginPath();c.moveTo(0.1,0);c.quadraticCurveTo(0.95,-0.25,1.8,0.22);c.stroke();c.restore();}
    c.fillStyle=Q.red;c.beginPath();c.arc(-0.22,0.28,0.24,0,TAU);c.arc(0.25,0.32,0.24,0,TAU);c.fill();ink(c,0.08);  // two red coconuts
  }
  c.restore();
}

/* ======== mood scene helpers: pro ======== */
/* ---- 'pro' scene helpers: a desk worker, a handshake that ends in a head bonk, little pop-up bubbles ---- */
const PRO_L=6,PRO_NO={},PRO_A={x:0,y:0},PRO_B={x:0,y:0};
const proSm=(a,b,v)=>{const k=v<=a?0:v>=b?1:(v-a)/(b-a);return k*k*(3-2*k);};
/* A speech bubble shown from lt=a to lt=b (pops in, holds, shrinks out): 'graph' (bars rising), 'check' (drawn stroke by
   stroke), or any kit icon name. */
function proBubble(c,lt,a,b,x,y,kind,S,fl){
  if(lt<a||lt>b)return;const k=lt-a,sc=k<0.3?backOut(k/0.3):b-lt<0.2?(b-lt)/0.2:1;if(sc<=0.01)return;
  const Q=CUR.P;c.save();c.translate(x,y+Math.sin(lt*3)*0.06);c.scale(sc,sc);c.save();if(fl)c.scale(-1,1);
  c.fillStyle=Q.paper;c.beginPath();rrect(c,-0.95,-0.85,1.9,1.55,0.55);c.fill();ink(c,0.12);
  c.beginPath();c.moveTo(-0.5,0.66);c.lineTo(-0.78,1.12);c.lineTo(-0.08,0.68);c.closePath();c.fill();
  c.beginPath();c.moveTo(-0.5,0.7);c.lineTo(-0.78,1.12);c.lineTo(-0.08,0.7);ink(c,0.12);
  c.fillStyle=Q.paper;c.fillRect(-0.48,0.6,0.38,0.12);c.restore();c.lineCap='round';c.lineJoin='round';
  if(kind==='graph'){
    for(let i=0;i<3;i++){const h=(0.28+i*0.26)*proSm(0.15+i*0.2,0.45+i*0.2,k);if(h<=0.01)continue;
      c.fillStyle=i===2?Q.red:S.a1;c.beginPath();rrect(c,-0.66+i*0.47,0.42-h,0.34,h,0.06);c.fill();}
    const p=proSm(0.8,1.0,k);if(p>0){const ty=-0.4-p*0.12;c.fillStyle=Q.red;c.beginPath();c.moveTo(0.28,ty);c.lineTo(0.62,ty);c.lineTo(0.45,ty-0.3);c.closePath();c.fill();}
  }else if(kind==='check'){
    const d=proSm(0.05,0.45,k)*1.52;c.strokeStyle=S.a1;c.lineWidth=0.3;c.beginPath();c.moveTo(-0.5,-0.08);
    if(d<=0.52){const f=d/0.52;c.lineTo(-0.5+0.38*f,-0.08+0.36*f);}
    else{const f=(d-0.52);c.lineTo(-0.12,0.28);c.lineTo(-0.12+0.67*f,0.28-0.73*f);}c.stroke();
  }else icon(c,kind,0,-0.08,0.6,S);
  c.restore();
}
/* The bonk: a red star that pops at (x, y) with little lines flying out; k runs 0..1. */
function proBonk(c,x,y,k){
  const Q=CUR.P,sc=k<0.3?backOut(k/0.3):k<0.85?1:Math.max(0,(1-k)/0.15),r=1.95*sc;if(r<0.1)return;   // full strength, then it shrinks away (never fades to a stain)
  c.lineCap='round';c.beginPath();
  for(let i=0;i<6;i++){const a=i*TAU/6+0.25,r0=r*1.15+k*0.6,r1=r0+0.9*sc;c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);c.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1);}
  c.strokeStyle=Q.ink;c.lineWidth=0.4;c.stroke();c.strokeStyle=Q.light?Q.red:'#FFFFFF';c.lineWidth=0.24;c.stroke();   // impact lines
  c.fillStyle=Q.mode==='red'?Q.face:Q.acc.amber;c.beginPath();star5(c,x,y,r);c.fill();ink(c,0.16);
  c.fillStyle=Q.mode==='red'?Q.red:'#FFFFFF';c.beginPath();star5(c,x,y,r*0.5);c.fill();
}
/* Dizzy stars circling over a head at (x, y). */
function proDizzy(c,t,x,y,S){
  const Q=CUR.P;for(let i=0;i<3;i++){const a=t*7+i*TAU/3;c.fillStyle=i===1?S.a1:Q.red;c.beginPath();starPath(c,x+Math.cos(a)*0.95,y+Math.sin(a)*0.32,0.3);c.fill();}
}
/* The desk: someone types hard behind a laptop (a graph bubble), sips their coffee, then cheers at a big check mark. */
/* A whiteboard on an easel behind the desk: a red bar chart that grows through the loop, an arrow shooting up. */
function proBoard(c,P,U,lt){
  const Q=CUR.P,S=setOf(PRO_NO);glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,2.2*U,0.5*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(-1.8,0);c.lineTo(-1.2,-6.6);c.moveTo(1.8,0);c.lineTo(1.2,-6.6);ink(c,0.42);c.strokeStyle=Q.grey;c.lineWidth=0.22;c.stroke();
  c.fillStyle=Q.paper;c.beginPath();rrect(c,-3.0,-7.4,6.0,4.4,0.25);c.fill();ink(c,0.16);
  c.strokeStyle=Q.grey;c.lineWidth=0.1;c.beginPath();c.moveTo(-2.5,-3.55);c.lineTo(2.5,-3.55);c.stroke();
  const g=proSm(0.2,4.6,lt)*(1-proSm(5.6,5.95,lt));
  for(let i=0;i<4;i++){const h=(0.7+i*0.75)*Math.min(1,Math.max(0,g*4-i*0.6));if(h<=0.02)continue;
    c.fillStyle=i===3?Q.red:i%2?S.a1:Q.red2;c.beginPath();rrect(c,-2.2+i*1.15,-3.6-h,0.8,h,0.1);c.fill();ink(c,0.08);}
  if(g>0.75){const k=Math.min(1,(g-0.75)/0.25);c.strokeStyle=Q.red;c.lineWidth=0.22;c.beginPath();c.moveTo(-2.2,-4.0);c.lineTo(-2.2+4.5*k,-4.0-2.6*k);c.stroke();
    c.fillStyle=Q.red;c.save();c.translate(-2.2+4.5*k,-4.0-2.6*k);c.rotate(-0.52);c.beginPath();c.moveTo(0.4,0);c.lineTo(-0.2,-0.32);c.lineTo(-0.2,0.32);c.closePath();c.fill();c.restore();}
  c.restore();
}
function proDesk(c,P,U,t,lt,S){
  const Q=CUR.P,type=lt<2.8,sip=!type&&lt<4.2,done=lt>=4.2,lift=sip?proSm(2.8,3.15,lt)*(1-proSm(3.85,4.2,lt)):0,held=lift>0.02;
  chibi(c,P,U,{sit:1,z:0.45,color:'a1',hair:'bun',ph:0.4,hand:1,
    mood:type?'focus':sip?'chill':'happy',hc:0,
    arms:type?-0.1+Math.sin(t*31)*0.08:sip?0.3+lift*0.3:0.95+Math.sin(t*10)*0.08,
    arms2:type?-0.1+Math.cos(t*27)*0.08:sip?-0.05:0.95+Math.cos(t*10)*0.08,
    prop:held?'cup':undefined,propK:1.4,steamW:0.3,fx:type&&lt>1.1?'sweat':done?'sparkles':undefined,
    bob:type?Math.abs(Math.sin(t*14))*0.07:0,hop:done?hopOf(t,8,0,0.6):0});
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  c.fillStyle=CUR.P.shadow;c.beginPath();c.ellipse(0,0.15,2.7,0.55,0,0,TAU);c.fill();   // a crisp shadow under the desk
  // the desk: a top, a front with a red stripe
  c.fillStyle=Q.grey;c.beginPath();rrect(c,-2.1,-1.35,4.2,1.35,0.12);c.fill();ink(c,0.12);
  c.fillStyle=Q.red;c.fillRect(-2.04,-1.02,4.08,0.18);
  c.fillStyle=Q.grey2;c.beginPath();rrect(c,-2.35,-1.6,4.7,0.3,0.12);c.fill();ink(c,0.12);
  // the laptop, seen from behind: a white lid with a red heart in a soft screen glow, and bold typing marks on each side
  {const ga=c.globalAlpha;c.globalAlpha=ga*(Q.light?0.3:0.35);c.fillStyle=S.a1;c.beginPath();c.ellipse(-0.47,-2.15,1.6,0.95,0,0,TAU);c.fill();c.globalAlpha=ga;}
  c.fillStyle=Q.paper;c.beginPath();rrect(c,-1.6,-2.75,2.25,1.2,0.16);c.fill();ink(c,0.12);
  c.fillStyle=Q.red;c.beginPath();heartPath(c,-0.47,-2.15,0.26);c.fill();
  if(type){c.beginPath();
    for(let s=-1;s<=1;s+=2){if(Math.sin(t*23+s*1.3)<0.1)continue;const x0=s<0?-1.8:0.85;c.moveTo(x0,-2.3);c.lineTo(x0+s*0.35,-2.55);c.moveTo(x0+s*0.05,-1.95);c.lineTo(x0+s*0.45,-2.0);}
    ink(c,0.24);c.strokeStyle=Q.light?Q.red:'#FFFFFF';c.lineWidth=0.12;c.stroke();}
  // the coffee waits on the desk while it is not being sipped
  if(!held)propAt(c,'cup',1.5,-1.82,1,0,true,t,0,PRO_NO,S);
  proBubble(c,lt,0.35,2.6,1.7,-5.3,'graph',S);
  c.save();c.translate(1.9,-5.6);c.scale(1.3,1.3);proBubble(c,lt,4.3,5.9,0,0,'check',S);c.restore();
  c.restore();
}
/* Two colleagues walk up, shake hands (too long, too keen), bow at the same moment, bonk heads, laugh, and back away waving. */
function proShake(c,P,U,t,lt,S){
  const off=lt<1?3.4-1.65*proSm(0,1,lt):lt<5?1.75:1.75+1.65*proSm(5,6,lt),moving=lt<1||lt>5,shake=lt>=1&&lt<2.6;
  const arm=lt<1?0.07+0.43*proSm(0.5,1,lt):shake?0.45+Math.sin((lt-1)*22)*0.3*Math.min(1,(lt-1)*4):lt<2.85?0.5-0.43*proSm(2.6,2.85,lt):lt<5?0.1:0.86+Math.sin(t*11)*0.14;
  const lean=lt<1?0:lt<2.6?0.12*Math.min(1,(lt-1)*4):lt<2.7?0.12*(1-proSm(2.6,2.7,lt)):lt<3.1?0.14*proSm(2.7,3.1,lt):lt<3.3?0.14-0.24*proSm(3.1,3.3,lt):lt<3.9?-0.1*(1-proSm(3.3,3.9,lt))*Math.cos((lt-3.3)*12):0;
  const bonk=lt>=3.1&&lt<3.9,laugh=lt>=3.9&&lt<5,mood=lt<1?'pro':lt<2.7?'happy':lt<3.1?'pro':bonk?'dizzy':'happy',
    hit=lt>=3.08&&lt<3.4?0.12*Math.sin((lt-3.08)/0.32*Math.PI):0;   // the heads squash on contact
  const walk=moving?(lt<1?t*9:-t*9):undefined;
  PRO_A.x=P.x-off*U;PRO_A.y=P.y;PRO_B.x=P.x+off*U;PRO_B.y=P.y;
  chibi(c,PRO_B,U,{facing:-1,hand:-1,arms:arm,arms2:0.07,tie:true,color:CUR.P.mode==='red'?'white':'a2',hair:'pony',hc:CUR.P.mode==='red'?1:0,ph:1.3,walk,lean:-lean,sq:hit,
    mood:laugh?'fun':mood,hop:laugh?hopOf(t,10,1.2,0.3):0,fx:bonk?'sweat':undefined});
  chibi(c,PRO_A,U,{facing:1,hand:1,arms:arm,arms2:0.07,tie:true,color:CUR.P.mode==='red'?'red':'a1',hair:'short',hc:CUR.P.mode==='red'?0:1,ph:0,walk,lean,sq:hit,
    mood,hop:laugh?hopOf(t,10,0,0.3):0,fx:bonk?'sweat':undefined});
  c.save();c.translate(P.x,P.y);c.scale(U,U);
  if(shake){const hy=-2.3-Math.sin((lt-1)*22)*0.3;sparkles(c,t,0,hy,6,1.5,S);c.fillStyle=CUR.P.light?CUR.P.red:CUR.P.face;c.beginPath();starPath(c,0,hy-0.9,0.45+Math.abs(Math.sin(t*9))*0.25);c.fill();}
  if(lt>=3.08&&lt<3.75)proBonk(c,0,-4.3,(lt-3.08)/0.67);
  if(lt>=3.25&&lt<3.95){const ga=c.globalAlpha;c.globalAlpha=ga*Math.min(1,(3.95-lt)/0.2);proDizzy(c,t,-off,-5.0,S);proDizzy(c,t+0.5,off,-5.0,S);c.globalAlpha=ga;}
  c.restore();
}

/* ======== mood scene helpers: coffee ======== */
/* ---- coffee scene pieces: a cafe counter with an espresso machine, a cup that slides, an aroma trail ---- */
const cfSm=(a,b,v)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};   // smoothstep
/* A little paper cup drawn at (x, y) = its base, s px per unit. */
function cfCup(c,x,y,s){
  const Q=CUR.P;c.fillStyle=Q.face;c.beginPath();c.moveTo(x-0.34*s,y-0.95*s);c.lineTo(x+0.34*s,y-0.95*s);c.lineTo(x+0.25*s,y);c.lineTo(x-0.25*s,y);c.closePath();c.fill();ink(c,Math.max(1,0.1*s));
  c.fillStyle=col('a1');c.fillRect(x-0.3*s,y-0.62*s,0.6*s,0.3*s);
  c.fillStyle=Q.red;c.beginPath();rrect(c,x-0.4*s,y-1.12*s,0.8*s,0.2*s,0.07*s);c.fill();ink(c,Math.max(1,0.08*s));
}
/* The counter (x0..x1 at y, d deep, h U tall) with the espresso machine at mx, the cup at cx (null: none). */
function cfCounter(c,U,proj,o){
  const Q=CUR.P,red=Q.mode==='red',h=o.h*U,lw=Math.max(1,0.13*U);
  const A=proj(o.x0,o.y),B=proj(o.x1,o.y),Cb=proj(o.x1,o.y+o.d),Db=proj(o.x0,o.y+o.d);
  const front=red?Q.red3:col('cocoa'),side=red?Q.red4:'rgba(0,0,0,.25)';
  glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.moveTo(A.x,A.y+0.5*U);c.lineTo(B.x,B.y+0.5*U);c.lineTo(Cb.x,Cb.y);c.lineTo(Db.x,Db.y);c.closePath();c.fill();
  c.lineJoin='round';
  // the end that faces the camera
  const E=proj(o.x1+1,o.y+o.d/2),M=proj(o.x1,o.y+o.d/2),east=E.y>M.y,s0=east?B:A,s1=east?Cb:Db;
  c.fillStyle=front;c.beginPath();c.moveTo(s0.x,s0.y);c.lineTo(s1.x,s1.y);c.lineTo(s1.x,s1.y-h);c.lineTo(s0.x,s0.y-h);c.closePath();c.fill();
  c.fillStyle=side;c.fill();ink(c,lw);
  // front
  glow(c,true);c.fillStyle=front;c.beginPath();c.moveTo(A.x,A.y);c.lineTo(B.x,B.y);c.lineTo(B.x,B.y-h);c.lineTo(A.x,A.y-h);c.closePath();c.fill();glow(c,false);ink(c,lw);
  // planks
  c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=lw;c.beginPath();
  for(let i=1;i<6;i++){const f=i/6,x=A.x+(B.x-A.x)*f,y=A.y+(B.y-A.y)*f;c.moveTo(x,y-0.15*U);c.lineTo(x,y-h+0.5*U);}c.stroke();
  // a red band under the top, and a big heart badge in the middle
  c.fillStyle=Q.red;c.beginPath();c.moveTo(A.x,A.y-h+0.45*U);c.lineTo(B.x,B.y-h+0.45*U);c.lineTo(B.x,B.y-h);c.lineTo(A.x,A.y-h);c.closePath();c.fill();
  const mx=(A.x+B.x)/2,my=(A.y+B.y)/2-h*0.42;
  c.fillStyle=Q.paper;c.beginPath();c.arc(mx,my,0.9*U,0,TAU);c.fill();ink(c,lw);
  c.fillStyle=red?Q.red:Q.red;c.beginPath();heartPath(c,mx,my+0.07*U,0.48*U);c.fill();
  // the top
  c.fillStyle=Q.paper;c.beginPath();c.moveTo(A.x,A.y-h);c.lineTo(B.x,B.y-h);c.lineTo(Cb.x,Cb.y-h);c.lineTo(Db.x,Db.y-h);c.closePath();c.fill();ink(c,lw);
  // the espresso machine, standing on the top
  const P=proj(o.mx,o.y+o.d*0.5),bx=P.x,by=P.y-h,u=U*0.72,tt=o.tt;
  const pull=tt>0.3&&tt<2.6,ding=tt>=2.6&&tt<3.2,shake=pull?Math.sin(tt*45)*0.07*U:0,jump=ding?Math.sin((tt-2.6)/0.6*Math.PI)*0.9*u:0;   // a happy little hop at the ding
  c.save();c.translate(bx+shake,by-jump);
  c.fillStyle=Q.cloud;glow(c,true);c.beginPath();rrect(c,-1.6*u,-3.3*u,3.2*u,3.3*u,0.45*u);c.fill();glow(c,false);ink(c,lw);
  c.fillStyle=Q.red;c.beginPath();rrect(c,-1.75*u,-3.7*u,3.5*u,0.6*u,0.25*u);c.fill();ink(c,lw);
  // a coffee bean on top
  c.fillStyle=col('cocoa');c.beginPath();c.ellipse(0,-4.05*u,0.55*u,0.38*u,0,0,TAU);c.fill();ink(c,lw*0.8);
  c.strokeStyle=Q.ink;c.lineWidth=lw*0.8;c.beginPath();c.moveTo(-0.4*u,-4.0*u);c.quadraticCurveTo(0,-4.25*u,0.4*u,-4.1*u);c.stroke();
  // the face of the machine: two dot eyes that squeeze shut while it works, a little mouth
  c.fillStyle=Q.feat;c.strokeStyle=Q.feat;c.lineWidth=Math.max(1,0.14*u);c.lineCap='round';
  if(pull){c.lineWidth=Math.max(1,0.2*u);c.beginPath();c.moveTo(-1.0*u,-2.7*u);c.lineTo(-0.4*u,-2.4*u);c.lineTo(-1.0*u,-2.1*u);c.moveTo(1.0*u,-2.7*u);c.lineTo(0.4*u,-2.4*u);c.lineTo(1.0*u,-2.1*u);c.stroke();   // > < squeezing hard
    c.beginPath();c.ellipse(0,-1.95*u,0.22*u,0.16*u+Math.abs(Math.sin(tt*20))*0.06*u,0,0,TAU);c.fill();}
  else if(ding){c.beginPath();c.arc(-0.65*u,-2.3*u,0.2*u,Math.PI*1.15,Math.PI*1.85);c.moveTo(0.85*u,-2.3*u);c.arc(0.65*u,-2.3*u,0.2*u,Math.PI*1.15,Math.PI*1.85);c.stroke();}
  else{c.beginPath();c.arc(-0.65*u,-2.4*u,0.15*u,0,TAU);c.arc(0.65*u,-2.4*u,0.15*u,0,TAU);c.fill();}
  c.beginPath();if(ding){c.arc(0,-1.95*u,0.28*u,0,Math.PI);c.closePath();c.fill();}else c.arc(0,-2.1*u,0.2*u,Math.PI*0.2,Math.PI*0.8),c.stroke();
  // the group head and the spout
  c.fillStyle=Q.ink;c.beginPath();rrect(c,-0.7*u,-1.6*u,1.4*u,0.4*u,0.12*u);c.fill();
  c.fillStyle=Q.red;c.beginPath();rrect(c,0.55*u,-1.52*u,1.2*u,0.24*u,0.1*u);c.fill();ink(c,Math.max(1,0.08*u));
  // the light: blinks while pulling, flashes on the ding
  c.fillStyle=pull?(Math.sin(tt*14)>0?Q.red:Q.red4):ding?Q.spark:Q.red3;c.beginPath();c.arc(1.05*u,-2.85*u,0.2*u,0,TAU);c.fill();
  // the shot: a stream into the cup under the spout, the cup filling
  const fill=cfSm(0.5,2.4,tt);
  if(pull&&tt>0.5){c.strokeStyle=col('cocoa');c.lineWidth=Math.max(1,0.14*u);c.beginPath();c.moveTo(0,-1.2*u);c.lineTo(0,-0.6*u);c.stroke();}
  if(tt<3.0){c.fillStyle=Q.face;c.beginPath();c.moveTo(-0.42*u,-0.85*u);c.lineTo(0.42*u,-0.85*u);c.lineTo(0.32*u,0);c.lineTo(-0.32*u,0);c.closePath();c.fill();ink(c,lw*0.8);
    if(fill>0){c.fillStyle=col('cocoa');c.fillRect(-0.34*u,-0.1*u-0.6*u*fill,0.68*u,0.6*u*fill);}}
  // the steam wand hisses in puffs while it works
  if(pull){steam(c,tt*2.4,-2.1*u,-3.2*u,3,1.95*u,0.2);steam(c,tt*2.4+0.4,2.1*u,-3.2*u,3,1.95*u,0.2);}   // it hisses out of both sides
  else steam(c,CUR.t,0.4*u,-4.4*u,2,1.3*u,0.2);   // and always a lazy curl of steam over the bean
  c.restore();
  // DING: a starburst over the machine
  if(ding){const k=(tt-2.6)/0.6,ga=c.globalAlpha;c.globalAlpha=ga*(1-k*k);c.fillStyle=Q.spark;glow(c,true);
    c.beginPath();starPath(c,bx+1.9*u,by-4.6*u,(0.5+backOut(Math.min(1,k*3))*0.6)*u);c.fill();glow(c,false);
    c.strokeStyle=Q.red;c.lineWidth=Math.max(1,0.16*u);c.beginPath();
    for(let i=0;i<6;i++){const a=i*TAU/6-0.3,r0=(1.1+k*1.2)*u,r1=r0+0.55*u;c.moveTo(bx+1.9*u+Math.cos(a)*r0,by-4.6*u+Math.sin(a)*r0);c.lineTo(bx+1.9*u+Math.cos(a)*r1,by-4.6*u+Math.sin(a)*r1);}
    c.stroke();c.globalAlpha=ga;}
  // the fresh cup slides along the counter to the customer, and the empty one comes back to rest at the end
  let cx=null,ca=1;
  if(tt>=3.0&&tt<3.8){const k=cfSm(3.0,3.8,tt);cx=o.mx+(o.cx-o.mx)*k;}
  if(tt>=6.55){cx=o.cx;ca=1-cfSm(6.75,7.1,tt);}
  if(cx!=null){const Pc=proj(cx,o.y+o.d*0.35),ga=c.globalAlpha;c.globalAlpha=ga*ca;cfCup(c,Pc.x,Pc.y-h,U*0.85);
    if(tt<3.8){c.strokeStyle=Q.line;c.lineWidth=Math.max(1,0.1*u);c.beginPath();for(let i=0;i<3;i++){c.moveTo(Pc.x-(0.9+i*0.15)*u,Pc.y-h-(0.25+i*0.28)*u);c.lineTo(Pc.x-(1.6+i*0.25)*u,Pc.y-h-(0.25+i*0.28)*u);}c.stroke();
      steam(c,CUR.t,Pc.x,Pc.y-h-1.1*u,2,0.7*u);}
    c.globalAlpha=ga;}
}
/* A cartoon aroma ribbon drifting from a to b (scene metres, za/zb lift in U), its head at progress k. */
function cfAroma(c,U,proj,o){
  const k=o.k;if(k<=0||k>=1.15)return;
  const A=proj(o.a[0],o.a[1]),B=proj(o.b[0],o.b[1]),ax=A.x,ay=A.y-o.za*U,bx=B.x,by=B.y-o.zb*U,ga=c.globalAlpha;
  const Q=CUR.P,fade=k>1?(1.15-k)/0.15:1,f0=Math.max(0,k-0.55),f1=Math.min(1,k),pt=(f)=>{const x=ax+(bx-ax)*f,y=ay+(by-ay)*f-Math.sin(f*Math.PI)*1.6*U;return [x,y+Math.sin(f*14-CUR.t*6)*0.55*U];};
  c.lineCap='round';c.lineJoin='round';c.beginPath();   // a fat wavy amber ribbon of coffee smell
  for(let i=0;i<=20;i++){const q=pt(f0+(f1-f0)*i/20);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);}
  c.globalAlpha=ga*fade*0.75;c.strokeStyle=Q.ink;c.lineWidth=Math.max(2,0.5*U);c.stroke();
  c.strokeStyle=Q.mode==='red'?Q.face:Q.acc.amber;c.lineWidth=Math.max(1.5,0.35*U);c.stroke();
  c.globalAlpha=ga*fade;for(let j=0;j<2;j++){const f=f0+(f1-f0)*(0.35+j*0.45),q=pt(f);   // two little hearts riding it
    c.fillStyle=Q.red;c.beginPath();heartPath(c,q[0],q[1]-0.35*U,0.38*U);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.08*U);c.stroke();}
  c.globalAlpha=ga;
}
/* A round pouf to sit on. */
function cfPouf(c,P,U){
  const Q=CUR.P,lw=Math.max(1,0.12*U),top=P.y-0.75*U;glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,1.7*U,0.55*U,0,0,TAU);c.fill();
  c.fillStyle=col('a2');c.beginPath();c.ellipse(P.x,P.y-0.1*U,1.45*U,0.5*U,0,0,Math.PI);c.lineTo(P.x-1.45*U,top);c.ellipse(P.x,top,1.45*U,0.5*U,0,Math.PI,TAU);c.closePath();c.fill();ink(c,lw);
  c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.ellipse(P.x,top,1.45*U,0.5*U,0,0,TAU);c.fill();ink(c,lw);
}

/* ======== mood scene helpers: dogwalk ======== */
/* ---- dogwalk: a path loop, a hydrant, a bench, a tennis ball and timed pop-up bubbles ---- */
const DW_L={cx:-7.5,cy:0.5,rx:8,ry:4.6},DW_DASH=[4,5],DW_NODASH=[];
const dwEase=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
/* Paw prints fading out behind the trotting dog along its loop (a0: the dog's angle on the loop). */
function dwPaws(c,proj,U,a0){
  const Q=CUR.P,L=DW_L,ga=c.globalAlpha;glow(c,false);
  for(let i=1;i<=5;i++){const a=a0-i*0.2,sd=i%2?1:-1,tx=-Math.sin(a)*L.rx,ty=Math.cos(a)*L.ry,tl=Math.hypot(tx,ty)||1,
      x=L.cx+Math.cos(a)*L.rx+(-ty/tl)*0.35*sd,y=L.cy+Math.sin(a)*L.ry+(tx/tl)*0.35*sd,p=proj(x,y),r=0.3*U;
    c.globalAlpha=ga*(1-i/6)*(Q.light?0.75:0.85);c.fillStyle=Q.mode==='red'?Q.pop:col('a2');c.beginPath();
    c.ellipse(p.x,p.y,r,r*0.6,0,0,TAU);for(let j=-1;j<=1;j++){c.moveTo(p.x+j*r*0.75+r*0.24,p.y-r*0.85);c.arc(p.x+j*r*0.75,p.y-r*0.85+(j?0:-r*0.18),r*0.24,0,TAU);}c.fill();}
  c.globalAlpha=ga;
}
/* A tennis ball, z U off the ground and dx U sideways; sh draws its shadow on the ground below. */
function dwBall(c,P,U,z,dx,sh){
  const Q=CUR.P,r=0.5*U,x=P.x+(dx||0)*U,y=P.y-(z+0.5)*U;glow(c,false);
  if(sh){const s=1/(1+z*0.15);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(x,P.y+0.15*U,0.45*U*s,0.16*U*s,0,0,TAU);c.fill();}
  glow(c,true);c.fillStyle=col('a2');c.beginPath();c.arc(x,y,r,0,TAU);c.fill();glow(c,false);ink(c,Math.max(1,0.1*U));
  c.strokeStyle=Q.face;c.lineWidth=Math.max(0.8,0.08*U);c.beginPath();c.arc(x-r*1.05,y,r*0.8,-0.85,0.85);c.stroke();
}
/* A fire hydrant in the official red: the dog's favourite thing in the park. */
function dwHydrant(c,P,U){
  const Q=CUR.P;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,0.95*U,0.32*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineJoin='round';
  c.fillStyle=Q.red;glow(c,true);c.beginPath();rrect(c,-0.5,-1.85,1.0,1.85,0.16);c.fill();glow(c,false);ink(c,0.13);
  c.beginPath();c.arc(0,-1.85,0.52,Math.PI,TAU);c.closePath();c.fill();ink(c,0.13);
  c.fillStyle=Q.red3;c.beginPath();rrect(c,-0.82,-1.36,1.64,0.44,0.16);c.fill();ink(c,0.11);
  c.beginPath();rrect(c,-0.68,-0.22,1.36,0.26,0.08);c.fill();ink(c,0.1);
  c.fillStyle=Q.face;c.beginPath();c.arc(0,-2.42,0.15,0,TAU);c.fill();ink(c,0.08);
  c.restore();
}
/* A park bench, wood in cocoa (red2 in the red palette). */
function dwBench(c,P,U){
  const Q=CUR.P,w=col('cocoa');glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,3.1*U,0.55*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineJoin='round';
  c.fillStyle=Q.grey;c.fillRect(-2.35,-3.0,0.26,3.0);c.fillRect(2.09,-3.0,0.26,3.0);
  c.fillStyle=w;c.beginPath();rrect(c,-2.75,-3.15,5.5,0.5,0.16);c.fill();ink(c,0.12);
  c.beginPath();rrect(c,-2.75,-2.4,5.5,0.45,0.16);c.fill();ink(c,0.12);
  c.beginPath();rrect(c,-2.95,-1.25,5.9,0.42,0.16);c.fill();ink(c,0.12);
  c.restore();
}
/* A speech bubble shown for dur seconds (age = seconds since it appeared), popping in and out. Drawn on top. */
function dwPop(x,y,icon,z,age,dur,big){
  return {x,y,top:1,d:(c,P,U)=>{if(age<0||age>dur)return;
    const k=age<0.22?backOut(age/0.22):age>dur-0.15?(dur-age)/0.15:1;if(k<=0.01)return;
    c.save();c.translate(P.x+1.4*U,P.y-(z+0.6)*U);c.scale(U,U);glow(c,false);emote(c,0,0,0,icon,k*(big||1.35),0.4,setOf());c.restore();}};
}
/* Where a chibi's prop hand is, in U from its feet (side 1 right, -1 left; arms as CH's 'arms'; sit as CH's). */
function dwHand(side,a,sit,out){const by=sit?-1.15:-1.75;handAt(side,a,by,out);out[1]=-out[1];return out;}
const DW_H=[0,0];

/* ======== mood scene helpers: gym ======== */
/* ---- gym props: a treadmill (deck, belt, rails, console with a speed screen) and a flexer whose biceps pump ---- */
const TM_L=3,TM_W=1.05;   // treadmill half length (east-west) and half width, scene metres
const TQ=[[-1,-1],[1,-1],[1,1],[-1,1]],TA=[0,0,0,0,0,0,0,0];
/* The deck and belt, lying on the ground around (x, y); off slides the belt stripes (0..1). */
function treadDeck(c,U,proj,x,y,off){
  const Q=CUR.P,h=0.5*U,A=TA;glow(c,false);
  for(let i=0;i<4;i++){const p=proj(x+TQ[i][0]*TM_L,y+TQ[i][1]*TM_W);A[i*2]=p.x;A[i*2+1]=p.y;}
  c.fillStyle=Q.shadow;c.beginPath();for(let i=0;i<4;i++)c[i?'lineTo':'moveTo'](A[i*2]+0.25*U,A[i*2+1]+0.35*U);c.closePath();c.fill();
  c.lineJoin='round';
  for(let i=0;i<4;i++){const j=(i+1)%4;c.fillStyle=Q.red3;c.beginPath();c.moveTo(A[i*2],A[i*2+1]);c.lineTo(A[j*2],A[j*2+1]);
    c.lineTo(A[j*2],A[j*2+1]-h);c.lineTo(A[i*2],A[i*2+1]-h);c.closePath();c.fill();ink(c,Math.max(1,0.12*U));}
  c.fillStyle=Q.feat;c.beginPath();for(let i=0;i<4;i++)c[i?'lineTo':'moveTo'](A[i*2],A[i*2+1]-h);c.closePath();c.fill();
  c.strokeStyle=Q.line;c.lineWidth=Math.max(1,0.1*U);c.stroke();
  // belt stripes running east (backwards under a runner facing west)
  c.strokeStyle=Q.light?'#C9CBD3':'#5B5E6B';c.lineWidth=Math.max(1.5,0.3*U);c.lineCap='round';c.beginPath();
  for(let k=0;k<5;k++){const s=-TM_L+0.45+((k+off*5/6)%5)/5*(TM_L*2-0.9),p=proj(x+s,y-TM_W*0.7),q=proj(x+s,y+TM_W*0.7);c.moveTo(p.x,p.y-h);c.lineTo(q.x,q.y-h);}
  c.stroke();
  // red side rails along the long edges
  c.strokeStyle=Q.red;c.lineWidth=Math.max(1.5,0.32*U);c.beginPath();
  c.moveTo(A[0],A[1]-h);c.lineTo(A[2],A[3]-h);c.moveTo(A[6],A[7]-h);c.lineTo(A[4],A[5]-h);c.stroke();
}
/* The console at the west end: two posts, handrails, and a screen whose bars fill with speed (lvl 0..1). */
function treadConsole(c,U,proj,x,y,lvl,t){
  const Q=CUR.P,S=setOf(),h=0.5*U,top=3.3*U,rail=2.3*U,w=Math.max(1.4,0.26*U);glow(c,false);c.lineCap='round';
  const a=proj(x-TM_L+0.25,y-TM_W*0.8),b=proj(x-TM_L+0.25,y+TM_W*0.8),ra=proj(x-TM_L+2,y-TM_W*0.8),rb=proj(x-TM_L+2,y+TM_W*0.8);
  for(let k=0;k<2;k++){const p=k?a:b,r=k?ra:rb;   // the far post first
    c.beginPath();c.moveTo(p.x,p.y-h);c.lineTo(p.x,p.y-top);c.moveTo(p.x,p.y-rail);c.lineTo(r.x,r.y-rail);
    ink(c,w+Math.max(1,0.2*U));c.strokeStyle=k?Q.red:Q.red2;c.lineWidth=w;c.stroke();}
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2-top,pw=2.3*U,ph=1.25*U;
  c.fillStyle=Q.red;c.beginPath();rrect(c,mx-pw/2-0.3*U,my-ph*0.8-0.3*U,pw+0.6*U,ph+0.6*U,0.4*U);c.fill();ink(c,Math.max(1,0.14*U));   // a solid red console (no glow: it smeared)
  c.fillStyle=Q.feat;glow(c,true);c.beginPath();rrect(c,mx-pw/2,my-ph*0.8,pw,ph,0.3*U);c.fill();glow(c,false);ink(c,Math.max(1,0.1*U));
  const n=Math.max(1,Math.min(5,Math.round(lvl*5))),max=n===5,fl=max&&Math.sin(t*22)>0;
  const pulse=1+Math.max(0,Math.sin(t*12))*0.15;
  for(let i=0;i<5;i++){const bh=(0.22+i*0.13)*U*(i<n?pulse:1),bx=mx-pw/2+0.32*U+i*0.36*U;
    c.fillStyle=i<n?(max?(fl?Q.red:S.a1):i<3?S.a1:Q.red):Q.grey;c.globalAlpha*=i<n?1:0.35;
    c.fillRect(bx,my+ph*0.2-bh,0.24*U,bh);c.globalAlpha/=i<n?1:0.35;}
}
/* A chibi striking a muscle pose. fl: which arms flex (1 right, 2 left, 3 both). A flexing arm is drawn as an
   upper arm out level (the chibi's own arm, set to 0.5), a forearm up to the fist, and a round bicep on top that
   swells with pump (0..1). */
function flexer(c,P,U,o,fl,pump){
  o.hand=1;if(fl&1)o.arms=0.5;if(fl&2)o.arms2=0.5;
  chibi(c,P,U,o);
  const Q=CUR.P,u=U*(o.k||1),by=-1.75,body=o.color?col(o.color,o.set):setOf(o).a1;
  c.save();c.translate(P.x,P.y-(o.z||0)*U-Math.max(0,o.hop||0)*u+(o.bob||0)*u);c.scale(u,u);if(o.lean)c.rotate(o.lean);if(o.sq)c.scale(1+o.sq,1-o.sq);
  c.lineCap='round';
  for(let s=1;s>=-1;s-=2){if(!(fl&(s>0?1:2)))continue;
    const ex=s*1.75,ey=by-0.38,fx=s*(1.62-pump*0.08),fy=by-1.62-pump*0.12;
    c.beginPath();c.moveTo(ex,ey);c.lineTo(fx,fy);ink(c,0.6);
    c.fillStyle=body;c.beginPath();c.arc(ex,ey,0.25,0,TAU);c.fill();
    c.beginPath();c.moveTo(ex,ey);c.lineTo(fx,fy);c.strokeStyle=body;c.lineWidth=0.36;c.stroke();
    c.fillStyle=Q.face;c.beginPath();c.arc(fx,fy,0.27,0,TAU);c.fill();ink(c,0.1);
    const r=0.3+0.13*pump,bx=s*1.2,bY=ey-0.12-r*0.55;
    c.fillStyle=body;c.beginPath();c.arc(bx,bY,r,Math.PI*0.9,Math.PI*2.1);c.closePath();c.fill();ink(c,0.11);
    c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=0.08;c.beginPath();c.arc(bx,bY,r*0.6,Math.PI*1.2,Math.PI*1.55);c.stroke();}
  c.restore();
}
const easeIO=k=>k<0?0:k>1?1:k*k*(3-2*k);

/* ======== venue helpers: kit-style set pieces for the place scenes (sports, park, stage, shops...) ======== */
/* A solid box on the ground, x0..x1 east-west and y0..y1 south-north (scene metres), h U tall: its shadow, the end that
   faces the camera, its south face, then its top. Leaves the front face's corners in VB so callers can decorate it. */
const VB={ax:0,ay:0,bx:0,by:0,h:0};
function pbox(c,proj,U,x0,y0,x1,y1,h,front,top,o){
  o=o||{};const Q=CUR.P,H=h*U,lw=Math.max(1,0.13*U),A=proj(x0,y0),B=proj(x1,y0),C2=proj(x1,y1),D2=proj(x0,y1);
  glow(c,false);c.lineJoin='round';
  if(!o.flat){c.fillStyle=Q.shadow;c.beginPath();c.moveTo(A.x,A.y+0.35*U);c.lineTo(B.x,B.y+0.35*U);c.lineTo(C2.x,C2.y);c.lineTo(D2.x,D2.y);c.closePath();c.fill();}
  const E=proj(x1+1,(y0+y1)/2),M=proj(x1,(y0+y1)/2),east=E.y>M.y,s0=east?B:A,s1=east?C2:D2;
  c.fillStyle=front;c.beginPath();c.moveTo(s0.x,s0.y);c.lineTo(s1.x,s1.y);c.lineTo(s1.x,s1.y-H);c.lineTo(s0.x,s0.y-H);c.closePath();c.fill();
  c.fillStyle='rgba(0,0,0,.25)';c.fill();ink(c,lw);
  if(o.glow)glow(c,true);c.fillStyle=front;c.beginPath();c.moveTo(A.x,A.y);c.lineTo(B.x,B.y);c.lineTo(B.x,B.y-H);c.lineTo(A.x,A.y-H);c.closePath();c.fill();glow(c,false);ink(c,lw);
  if(o.stripe){c.fillStyle=o.stripe;c.beginPath();c.moveTo(A.x,A.y-H+0.5*U);c.lineTo(B.x,B.y-H+0.5*U);c.lineTo(B.x,B.y-H+0.18*U);c.lineTo(A.x,A.y-H+0.18*U);c.closePath();c.fill();}
  if(top){c.fillStyle=top;c.beginPath();c.moveTo(A.x,A.y-H);c.lineTo(B.x,B.y-H);c.lineTo(C2.x,C2.y-H);c.lineTo(D2.x,D2.y-H);c.closePath();c.fill();ink(c,lw);}
  VB.ax=A.x;VB.ay=A.y;VB.bx=B.x;VB.by=B.y;VB.h=H;return VB;
}
/* A point on the front face of the last box: f 0..1 west to east, v U up from the ground. */
const vbAt=(f,v,U)=>[VB.ax+(VB.bx-VB.ax)*f,VB.ay+(VB.by-VB.ay)*f-v*U];
/* A round tree: a wood trunk and a three-lobed canopy (never red), swaying a little, with two red fruits. */
function kTree(c,P,U,t,s){
  const Q=CUR.P,u=U*(s||1),sw=Math.sin(t*1.1+P.x*0.07)*0.06;glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*u,1.9*u,0.5*u,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(u,u);c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-2.6);ink(c,0.78);c.strokeStyle=Q.wood;c.lineWidth=0.52;c.stroke();
  c.translate(0,-3.7);c.rotate(sw);
  c.beginPath();c.arc(-0.8,0.25,1.0,0,TAU);c.moveTo(1.75,0.3);c.arc(0.8,0.3,0.95,0,TAU);c.moveTo(1.2,-0.5);c.arc(0,-0.5,1.2,0,TAU);
  c.strokeStyle=Q.ink;c.lineWidth=0.3;c.stroke();c.fillStyle=Q.leaf;c.fill();
  c.fillStyle='rgba(255,255,255,.28)';c.beginPath();c.ellipse(-0.45,-1.05,0.45,0.25,-0.5,0,TAU);c.fill();
  c.fillStyle=Q.red;c.beginPath();c.arc(0.7,0.25,0.19,0,TAU);c.moveTo(-0.6,-0.1);c.arc(-0.79,-0.1,0.19,0,TAU);c.fill();
  c.restore();
}
/* A cartoon car in side view, f its facing; mv spins the wheels. */
function kCar(c,P,U,colr,f,t,mv){
  const Q=CUR.P,white=colr===Q.white||colr==='#FFFFFF';glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.15*U,2.9*U,0.55*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U*(f||1),U);c.lineJoin='round';c.lineCap='round';
  c.fillStyle=colr;c.beginPath();c.moveTo(-1.55,-1.8);c.quadraticCurveTo(-1.15,-2.95,-0.25,-2.95);c.lineTo(0.6,-2.95);c.quadraticCurveTo(1.35,-2.95,1.75,-1.8);c.closePath();c.fill();ink(c,0.14);
  glow(c,true);c.beginPath();rrect(c,-2.6,-2.0,5.2,1.4,0.5);c.fill();glow(c,false);ink(c,0.14);
  c.fillStyle=Q.light?'#DCE9F7':'#E9F2FF';c.beginPath();c.moveTo(-1.25,-1.95);c.quadraticCurveTo(-1.0,-2.7,-0.35,-2.7);c.lineTo(-0.35,-1.95);c.closePath();c.fill();ink(c,0.08);
  c.beginPath();c.moveTo(-0.05,-1.95);c.lineTo(-0.05,-2.7);c.lineTo(0.55,-2.7);c.quadraticCurveTo(1.1,-2.7,1.4,-1.95);c.closePath();c.fill();ink(c,0.08);
  c.fillStyle=white?Q.red:Q.face;c.fillRect(-2.45,-1.42,4.9,0.18);
  c.fillStyle=Q.acc.amber;c.beginPath();c.arc(2.42,-1.55,0.2,0,TAU);c.fill();ink(c,0.06);
  c.fillStyle=Q.red;c.fillRect(-2.6,-1.75,0.22,0.35);
  for(let s=-1;s<=1;s+=2){const wx=s*1.55;c.fillStyle=Q.feat;c.beginPath();c.arc(wx,-0.55,0.62,0,TAU);c.fill();ink(c,0.1);
    c.fillStyle=Q.grey2;c.beginPath();c.arc(wx,-0.55,0.27,0,TAU);c.fill();
    if(mv){const a=t*9;c.strokeStyle=Q.feat;c.lineWidth=0.08;c.beginPath();c.moveTo(wx+Math.cos(a)*0.27,-0.55+Math.sin(a)*0.27);c.lineTo(wx-Math.cos(a)*0.27,-0.55-Math.sin(a)*0.27);c.stroke();}}
  c.restore();
}
/* Balls: 'basket', 'soccer', 'football', 'tennis', 'baseball', 'puck', 'bowl'. Big and bold so they read from the air.
   ballAt draws one centred on screen (x, y); rot spins its seam. kBall stands it z U up with a ground shadow. */
const ballR=(kind,U)=>(kind==='basket'?0.8:kind==='soccer'?0.72:kind==='bowl'?0.75:kind==='football'?0.6:kind==='puck'?0.55:0.55)*U;
function ballAt(c,x,y,U,kind,rot){
  const Q=CUR.P,r=ballR(kind,U),lw=Math.max(1,0.11*U),rm=Q.mode==='red';glow(c,false);c.lineCap='round';c.lineJoin='round';
  if(kind==='football'){c.save();c.translate(x,y);c.rotate(rot==null?-0.5:rot);c.fillStyle=rm?Q.red2:Q.acc.cocoa;c.beginPath();c.ellipse(0,0,r*1.5,r*0.88,0,0,TAU);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
    c.strokeStyle=Q.face;c.lineWidth=lw*1.1;c.beginPath();c.moveTo(-r*0.5,-r*0.06);c.lineTo(r*0.5,-r*0.06);for(let i=-1;i<=1;i++){c.moveTo(i*r*0.25,-r*0.32);c.lineTo(i*r*0.25,r*0.18);}c.stroke();c.restore();return;}
  if(kind==='puck'){c.fillStyle=Q.feat;c.beginPath();c.ellipse(x,y+r*0.4,r*1.25,r*0.55,0,0,TAU);c.fill();c.fillRect(x-r*1.25,y,r*2.5,r*0.4);c.beginPath();c.ellipse(x,y,r*1.25,r*0.55,0,0,TAU);c.fill();
    c.strokeStyle=Q.light?Q.ink:Q.face;c.lineWidth=lw*1.2;c.stroke();return;}
  c.fillStyle=kind==='basket'?(rm?Q.red:Q.acc.coral):kind==='tennis'?(rm?Q.face:Q.acc.amber):kind==='bowl'?Q.red:Q.face;
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  c.save();c.translate(x,y);c.rotate(rot||0);c.lineWidth=lw*0.9;c.beginPath();c.arc(0,0,r*0.96,0,TAU);c.clip();
  if(kind==='basket'){c.strokeStyle=Q.ink;c.beginPath();c.moveTo(0,-r);c.lineTo(0,r);c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(-r*0.7,-r*0.75);c.quadraticCurveTo(-r*0.15,0,-r*0.7,r*0.75);c.moveTo(r*0.7,-r*0.75);c.quadraticCurveTo(r*0.15,0,r*0.7,r*0.75);c.stroke();}
  else if(kind==='soccer'){c.fillStyle=Q.feat;c.beginPath();for(let i=0;i<5;i++){const a=i*TAU/5-Math.PI/2;i?c.lineTo(Math.cos(a)*r*0.36,Math.sin(a)*r*0.36):c.moveTo(Math.cos(a)*r*0.36,Math.sin(a)*r*0.36);}c.closePath();c.fill();
    for(let i=0;i<5;i++){const a=i*TAU/5+Math.PI/2;c.beginPath();c.arc(Math.cos(a)*r*0.98,Math.sin(a)*r*0.98,r*0.3,0,TAU);c.fill();}}
  else if(kind==='tennis'){c.strokeStyle=rm?Q.red:'#FFFFFF';c.lineWidth=lw*1.1;c.beginPath();c.arc(-r*1.05,0,r*0.8,-0.85,0.85);c.moveTo(r*0.25,-r*0.66);c.arc(r*1.05,0,r*0.8,Math.PI-0.85,Math.PI+0.85);c.stroke();}
  else if(kind==='baseball'){c.strokeStyle=Q.red;c.beginPath();c.arc(-r*1.1,0,r*0.85,-0.7,0.7);c.moveTo(r*0.45,-r*0.55);c.arc(r*1.1,0,r*0.85,Math.PI-0.7,Math.PI+0.7);c.stroke();}
  else if(kind==='bowl'){c.fillStyle=Q.feat;c.beginPath();c.arc(-r*0.22,-r*0.3,r*0.14,0,TAU);c.arc(r*0.16,-r*0.4,r*0.14,0,TAU);c.arc(0,r*0.02,r*0.14,0,TAU);c.fill();}
  c.restore();
  if(kind==='bowl'||kind==='basket'){c.fillStyle='rgba(255,255,255,.4)';c.beginPath();c.ellipse(x-r*0.42,y-r*0.48,r*0.22,r*0.12,-0.6,0,TAU);c.fill();}
}
function kBall(c,P,U,z,kind,rot){
  const Q=CUR.P,r=ballR(kind,U),s=1/(1+z*0.12);glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.1*U,r*1.2*s,r*0.42*s,0,0,TAU);c.fill();
  ballAt(c,P.x,kind==='puck'?P.y-0.2*U-z*U:P.y-z*U-r,U,kind,rot);
}
/* A ball in flight in screen space from (ax, ay) to (bx, by), k 0..1, lifted by an arc of lift px, with a short fading trail. */
function flight(c,U,ax,ay,bx,by,k,lift,kind,rot){
  const Q=CUR.P,ga=c.globalAlpha,r=ballR(kind,U);
  for(let j=3;j>=1;j--){const q=k-j*0.055;if(q<0)continue;c.globalAlpha=ga*(0.5-j*0.12);c.fillStyle=Q.light?Q.ink:'#FFFFFF';c.beginPath();
    c.arc(ax+(bx-ax)*q,ay+(by-ay)*q-Math.sin(q*Math.PI)*lift,r*(1-j*0.18),0,TAU);c.fill();}
  c.globalAlpha=ga;const x=ax+(bx-ax)*k,y=ay+(by-ay)*k-Math.sin(k*Math.PI)*lift;ballAt(c,x,y,U,kind,rot);return [x,y];
}
/* A goal seen face on: a net hatch and two posts and a bar (white, or net colour), w by h U; b (U) bulges the net back. */
function kGoal(c,P,U,w,h,colr,b){
  const Q=CUR.P,x0=P.x-w*U/2,x1=P.x+w*U/2,y0=P.y,yt=P.y-h*U,lw=Math.max(1.5,0.3*U),bb=(b||0)*U;glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.1*U,w*U*0.55,0.35*U,0,0,TAU);c.fill();
  c.save();c.beginPath();if(bb>0)c.ellipse(P.x,(y0+yt)/2,(x1-x0)/2+bb*0.5,(y0-yt)/2+bb*0.4,0,0,TAU);else c.rect(x0,yt,x1-x0,y0-yt);c.clip();
  c.fillStyle=Q.light?'rgba(43,45,54,.06)':'rgba(255,255,255,.07)';c.fillRect(x0-bb,yt-bb,x1-x0+bb*2,y0-yt+bb*2);
  c.strokeStyle=Q.light?'rgba(43,45,54,.35)':'rgba(255,255,255,.4)';c.lineWidth=1;c.beginPath();
  const st=0.6*U,hh=y0-yt+bb*2;for(let xx=x0-hh-bb;xx<x1+hh+bb;xx+=st){c.moveTo(xx,yt-bb);c.lineTo(xx+hh,y0+bb);c.moveTo(xx,y0+bb);c.lineTo(xx+hh,yt-bb);}c.stroke();c.restore();
  c.lineJoin='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x0,yt);c.lineTo(x1,yt);c.lineTo(x1,y0);
  c.strokeStyle=Q.ink;c.lineWidth=lw+Math.max(1.2,0.18*U);c.stroke();c.strokeStyle=colr||Q.face;c.lineWidth=lw;c.stroke();
}
/* A basketball hoop on a post: a white backboard with a red square, a red rim and a net. f: the side the board faces. */
function kHoop(c,P,U,f){
  const Q=CUR.P;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.15*U,1.2*U,0.35*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';const bx=f*0.9;
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-5.6);c.lineTo(bx,-5.6);ink(c,0.5);c.strokeStyle=Q.grey;c.lineWidth=0.28;c.stroke();
  c.fillStyle=Q.paper;c.beginPath();rrect(c,bx-1.5,-7.2,3.0,1.95,0.18);c.fill();ink(c,0.15);
  c.strokeStyle=Q.red;c.lineWidth=0.16;c.strokeRect(bx-0.55,-6.65,1.1,0.85);
  c.strokeStyle=Q.light?Q.grey:'rgba(255,255,255,.8)';c.lineWidth=0.08;c.beginPath();
  for(let i=0;i<5;i++){const x=bx-0.6+i*0.3;c.moveTo(x,-5.3);c.lineTo(bx+(x-bx)*0.55,-4.35);}c.moveTo(bx-0.45,-4.85);c.lineTo(bx+0.45,-4.85);c.stroke();
  c.beginPath();c.ellipse(bx,-5.3,0.72,0.22,0,0,TAU);ink(c,0.3);c.strokeStyle=Q.red;c.lineWidth=0.17;c.stroke();
  c.restore();
}
/* Pitch markings: a boundary, the halfway line and a centre circle; fill 'ice' tints a rink pale sky with red and blue lines. */
function kField(c,proj,U,w,h,fill){
  const Q=CUR.P,ga=c.globalAlpha,A=proj(-w,-h),B=proj(w,-h),C2=proj(w,h),D2=proj(-w,h),rm=Q.mode==='red';glow(c,false);
  c.beginPath();c.moveTo(A.x,A.y);c.lineTo(B.x,B.y);c.lineTo(C2.x,C2.y);c.lineTo(D2.x,D2.y);c.closePath();
  if(fill==='ice'){c.globalAlpha=ga*(rm?(Q.light?0.5:0.12):Q.light?0.28:0.16);c.fillStyle=rm?(Q.light?'#FFFFFF':'#FFFFFF'):Q.acc.sky;c.fill();}
  c.globalAlpha=ga*(Q.light?0.45:0.32);c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=Math.max(1,0.14*U);c.stroke();
  const M0=proj(0,-h),M1=proj(0,h);c.beginPath();c.moveTo(M0.x,M0.y);c.lineTo(M1.x,M1.y);
  for(let i=0;i<=24;i++){const a=i*TAU/24,p=proj(Math.cos(a)*h*0.35,Math.sin(a)*h*0.35);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);}
  if(fill==='ice'){c.globalAlpha=ga*0.8;c.strokeStyle=Q.red;c.lineWidth=Math.max(1.2,0.24*U);}
  c.stroke();
  if(fill==='ice'){c.strokeStyle=rm?Q.red3:Q.acc.sky;c.beginPath();for(let s=-1;s<=1;s+=2){const a=proj(s*w*0.36,-h),b=proj(s*w*0.36,h);c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);}c.stroke();}
  c.globalAlpha=ga;
}
/* A bowling pin, white with a red neck stripe, standing at (x, y) on screen, tipped by rot. */
function kPin(c,x,y,U,rot){
  const Q=CUR.P;c.save();c.translate(x,y);c.rotate(rot);c.scale(U,U);
  c.fillStyle=Q.face;c.beginPath();c.moveTo(0,-1.75);c.bezierCurveTo(0.32,-1.75,0.3,-1.25,0.16,-1.05);c.bezierCurveTo(0.55,-0.75,0.45,0,0.2,0);
  c.lineTo(-0.2,0);c.bezierCurveTo(-0.45,0,-0.55,-0.75,-0.16,-1.05);c.bezierCurveTo(-0.3,-1.25,-0.32,-1.75,0,-1.75);c.closePath();c.fill();ink(c,0.1);
  c.fillStyle=Q.red;c.fillRect(-0.2,-1.22,0.4,0.12);c.restore();
}
/* A shopping cart: a wire basket with fruit in it, a handle and two wheels, f its facing. */
function kCart(c,P,U,f,t){
  const Q=CUR.P;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.1*U,1.4*U,0.35*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U*f,U);c.lineCap='round';c.lineJoin='round';
  c.fillStyle=Q.acc.mint;c.beginPath();c.arc(-0.4,-2.05,0.3,0,TAU);c.fill();ink(c,0.06);
  c.fillStyle=Q.red;c.beginPath();c.arc(0.15,-2.15,0.32,0,TAU);c.fill();ink(c,0.06);
  c.fillStyle=Q.acc.amber;c.beginPath();c.arc(0.6,-2.0,0.26,0,TAU);c.fill();ink(c,0.06);
  c.fillStyle=Q.light?'rgba(43,45,54,.08)':'rgba(255,255,255,.12)';c.beginPath();c.moveTo(-1.0,-2.0);c.lineTo(1.1,-2.0);c.lineTo(0.85,-0.8);c.lineTo(-0.8,-0.8);c.closePath();c.fill();
  c.strokeStyle=Q.light?Q.ink:Q.grey2;c.lineWidth=0.12;c.stroke();
  c.lineWidth=0.06;c.beginPath();for(let i=1;i<4;i++){const x=-1.0+i*0.52;c.moveTo(x,-2.0);c.lineTo(x*0.82,-0.8);}c.moveTo(-0.92,-1.4);c.lineTo(0.98,-1.4);c.stroke();
  c.lineWidth=0.14;c.beginPath();c.moveTo(-1.0,-2.0);c.lineTo(-1.35,-2.45);c.moveTo(-0.8,-0.8);c.lineTo(-0.7,-0.45);c.lineTo(0.75,-0.45);c.stroke();
  c.fillStyle=Q.feat;c.beginPath();c.arc(-0.6,-0.22,0.2,0,TAU);c.arc(0.6,-0.22,0.2,0,TAU);c.fill();
  c.restore();
}
/* A rolling suitcase, its handle up. */
function kSuitcase(c,P,U,colr){
  const Q=CUR.P;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.1*U,0.9*U,0.3*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(-0.3,-1.7);c.lineTo(-0.3,-2.6);c.lineTo(0.3,-2.6);c.lineTo(0.3,-1.7);ink(c,0.3);c.strokeStyle=Q.grey2;c.lineWidth=0.14;c.stroke();
  c.fillStyle=colr;c.beginPath();rrect(c,-0.7,-1.8,1.4,1.6,0.22);c.fill();ink(c,0.12);
  c.fillStyle=Q.face;c.fillRect(-0.7,-1.15,1.4,0.18);c.fillStyle=Q.red;c.beginPath();heartPath(c,0.25,-0.6,0.17);c.fill();
  c.fillStyle=Q.feat;c.beginPath();c.arc(-0.45,-0.12,0.13,0,TAU);c.arc(0.45,-0.12,0.13,0,TAU);c.fill();
  c.restore();
}
/* An open shop front: a wall, a scalloped awning (red and white, or the scene accent), lit windows with goods, an OPEN door. */
function kShop(c,P,U,t,acc,goods,bump){
  const Q=CUR.P,S=setOf();glow(c,false);
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.2*U,4.3*U,0.9*U,0,0,TAU);c.fill();
  c.save();c.translate(P.x,P.y);c.scale(U,U);c.lineJoin='round';c.lineCap='round';
  glow(c,true);c.fillStyle=Q.light?'#E9EAEE':Q.feat;c.beginPath();rrect(c,-3.5,-6.5,7,6.5,0.25);c.fill();glow(c,false);ink(c,0.14);
  for(let s=-1;s<=1;s+=2){const wx=s*2.25;c.fillStyle=Q.light?'#FFF6E0':'#FFF1CC';c.beginPath();rrect(c,wx-0.95,-4.8,1.9,2.7,0.22);c.fill();ink(c,0.12);   // a warm lit window
    c.save();c.translate(wx,-3.2);const b=Math.sin(t*2+s)*0.06;
    if(goods==='dress'){c.fillStyle=s<0?Q.red:acc;c.beginPath();c.moveTo(-0.25,-1.0+b);c.lineTo(0.25,-1.0+b);c.lineTo(0.55,0.45+b);c.lineTo(-0.55,0.45+b);c.closePath();c.fill();ink(c,0.07);}
    else{c.fillStyle=s<0?acc:Q.red;c.beginPath();rrect(c,-0.5,-0.4+b,1.0,0.85,0.12);c.fill();ink(c,0.07);c.strokeStyle=Q.ink;c.lineWidth=0.08;c.beginPath();c.arc(0,-0.4+b,0.28,Math.PI,TAU);c.stroke();}
    c.restore();c.fillStyle=Q.red;c.beginPath();heartPath(c,wx+0.55,-4.3,0.16);c.fill();}
  c.fillStyle=acc;c.beginPath();rrect(c,-0.85,-4.4,1.7,4.4,0.5);c.fill();ink(c,0.14);   // the door
  c.fillStyle=Q.light?'#FFF6E0':'#FFF1CC';c.beginPath();rrect(c,-0.55,-3.9,1.1,1.4,0.35);c.fill();ink(c,0.08);
  c.save();c.translate(0,-2.15-(bump?Math.abs(Math.sin(t*12))*0.35:0));c.rotate(Math.sin(t*(bump?14:2.1))*(bump?0.22:0.06));c.fillStyle=Q.face;c.beginPath();rrect(c,-0.75,0,1.5,0.62,0.18);c.fill();c.strokeStyle=Q.red;c.lineWidth=0.1;c.stroke();
  c.fillStyle=Q.red;c.font='900 0.42px system-ui,Segoe UI,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('OPEN',0,0.33);c.restore();
  c.fillStyle=Q.red3;c.beginPath();rrect(c,-4.0,-7.75,8.0,0.5,0.22);c.fill();ink(c,0.12);
  for(let i=0;i<6;i++){const x0=-3.9+i*1.3,x1=x0+1.3;c.fillStyle=i%2?Q.face:acc;c.beginPath();c.moveTo(x0,-7.3);c.lineTo(x1,-7.3);c.lineTo(x1,-6.35);
    c.arc(x0+0.65,-6.35,0.65,0,Math.PI);c.closePath();c.fill();ink(c,0.1);}
  c.restore();
}
/* A spot beam from (x0, y0) on screen down to a pool at (x1, y1), w wide. */
function beam(c,x0,y0,x1,y1,w,colr,a){const ga=c.globalAlpha;c.globalAlpha=ga*a;c.fillStyle=colr;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1-w,y1);c.lineTo(x1+w,y1);c.closePath();c.fill();
  c.beginPath();c.ellipse(x1,y1,w,w*0.32,0,0,TAU);c.fill();c.globalAlpha=ga;}
/* A sports player: team colours (one side the scene accent, the other white), the 'fun' set. */
const teamOf=i=>i%2?'white':'red';   // red vs white, in both palettes
function player(x,y,i,o){o.color=o.color||teamOf(i);if(o.ph==null)o.ph=i*0.73;return CH(x,y,o);}
/* A ball passed round a ring of players, arcing between them. */
function passed(t,pts,period,zmax,kind){const [x,y,f]=along(pts,t/period);return {x,y,d:(c,P,U)=>kBall(c,P,U,0.3+Math.sin(f*Math.PI)*zmax,kind)};}
function team(t,n,spread,speed){return Array.from({length:n},(_,i)=>[Math.cos(i*TAU/n+t*speed)*(spread*0.55+(i%3)*spread*0.2),Math.sin(i*TAU/n+t*speed*1.3)*(spread*0.4+(i%2)*spread*0.15)]);}
/* Whether the player at index i is moving toward the ball: its facing. */
const faceTo=(x,bx)=>bx>=x?1:-1;

const sLerp=(a,b,k)=>a+(b-a)*k;
/* A white impact star with ink and red rays, k 0..1 through its life (pops, holds, shrinks away), r in U. */
function popStar(c,x,y,U,k,r){const s=k<0.25?backOut(k/0.25):k<0.7?1:(1-k)/0.3;if(s<0.05)return;const Q=CUR.P;glow(c,false);
  c.fillStyle=Q.light?Q.acc.amber:'#FFFFFF';if(Q.mode==='red')c.fillStyle=Q.face;c.beginPath();star5(c,x,y,r*s*U);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.1*U);c.stroke();
  c.strokeStyle=Q.red;c.lineWidth=Math.max(1,0.16*U);c.lineCap='round';c.beginPath();
  for(let i=0;i<6;i++){const a=i*TAU/6+0.3,r0=(r*1.2+k*0.6)*U*s,r1=r0+0.5*U*s;c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);c.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1);}c.stroke();}
/* Every sport is a little story with a payoff: a shot, a goal, a catch, a strike, and somebody celebrating. */
const SPORT={
  /* 4.4 s: dribble up, jump shot (arc and trail), swish, fist pump, the teammate runs in for a high five. */
  basketball(t){const L=4.4,lt=((t%L)+L)%L,out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>kField(c,proj,U,13,6.5)},
      {x:-13.5,y:0.5,d:(c,P,U)=>kHoop(c,P,U,1)},{x:13.5,y:0.5,d:(c,P,U)=>kHoop(c,P,U,-1)}];
    const sy=-0.5,sx=lt<1.4?sLerp(-2,4.5,easeIO(lt/1.4)):lt<3.6?4.5:sLerp(4.5,-2,easeIO((lt-3.6)/0.8)),moving=lt<1.4||lt>=3.6,
      jump=lt>=1.4&&lt<1.9?Math.sin((lt-1.4)/0.5*Math.PI)*1.5:0,cheer=lt>=2.6&&lt<3.6,five=lt>=2.95&&lt<3.4,swish=lt>=2.5&&lt<3.1;
    out.push(player(sx,sy,0,{facing:lt>=3.6||five?-1:1,hand:five?-1:1,walk:moving?t*10:undefined,bob:moving?step(t,10):0,hop:jump||(cheer&&!five?hopOf(t,8,0,0.45):0),
      arms:lt<1.4?0.12+Math.abs(Math.sin(t*9))*0.12:lt<1.9?1:cheer?(five?0.95:0.9+Math.sin(t*14)*0.1):0.3,arms2:lt>=1.4&&lt<1.9?0.95:cheer&&!five?0.25:0.1,
      mood:cheer?'party':lt<1.9?'focus':'idle',fx:cheer?'sparkles':undefined,ph:0.2}));
    const k5=lt<2.6?0:lt<2.95?easeIO((lt-2.6)/0.35):lt<3.6?1:1-easeIO((lt-3.6)/0.8),tx=sLerp(-9,sx-5.6,k5),ty=sLerp(4,sy+0.4,k5);
    out.push(player(tx,ty,0,{facing:1,hand:1,walk:lt>=2.6&&lt<2.95||lt>=3.6?t*11:undefined,bob:step(t,11)*(lt>=2.6&&lt<2.95?1:0.3),
      arms:five?0.95:0.25,arms2:cheer?0.6:0.1,mood:cheer?'happy':'focus',ph:1.4}));
    if(five)out.push({x:sx-2.8,y:sy+0.2,top:1,d:(c,P,U)=>popStar(c,P.x,P.y-5.4*U,U,(lt-2.95)/0.45,0.9)});
    out.push(player(sx+3.6,sy-5.5,1,{facing:-1,hand:-1,mood:lt>=2.5?'sad':'focus',tear:false,arms:lt>=1.3&&lt<2.0?1:0.45,arms2:lt>=1.3&&lt<2.0?1:0.45,
      hop:lt>=1.4&&lt<1.9?Math.sin((lt-1.4)/0.5*Math.PI)*0.9:0,fx:lt>=2.5&&lt<4?'sweat':undefined,ph:2.1}),
      player(-9+Math.sin(t*0.9)*2,-5.5,1,{facing:faceTo(-9,sx),walk:t*7,bob:step(t,7),mood:'focus',arms:0.4,arms2:0.4,ph:3.3}));
    // the ball: dribbled, held up, shot, through the net, bouncing under the hoop, passed back
    if(lt<1.4)out.push({x:sx+1.0,y:sy-0.3,d:(c,P,U)=>kBall(c,P,U,Math.abs(Math.sin(t*9))*1.8,'basket',t*6)});
    else if(lt<1.6)out.push({x:sx+0.4,y:sy,top:1,d:(c,P,U)=>kBall(c,P,U,4.9+jump,'basket',0)});
    else if(lt<2.5)out.push({x:13.5,y:0.5,top:1,d:(c,P,U,G,proj)=>{const A=proj(sx+0.4,sy);flight(c,U,A.x,A.y-6.9*U,P.x-0.9*U,P.y-6.1*U,(lt-1.6)/0.9,4.5*U,'basket',lt*8);}});
    else if(lt<2.8)out.push({x:13.5,y:0.5,d:(c,P,U)=>{const k=(lt-2.5)/0.3;ballAt(c,P.x-0.9*U,P.y-(6.1-k*2.6)*U,U*(1-k*0.2),'basket',0);}});
    else if(lt<3.6)out.push({x:12.2,y:0.3,d:(c,P,U)=>kBall(c,P,U,Math.abs(Math.cos((lt-2.8)*8))*2.2*(1-(lt-2.8)/0.9),'basket',lt*5)});
    else{const k=(lt-3.6)/0.8;out.push({x:sLerp(12.2,sx+1.0,k),y:sLerp(0.3,sy-0.3,k),top:1,d:(c,P,U)=>kBall(c,P,U,Math.sin(k*Math.PI)*3.5+0.8*k,'basket',lt*6)});}
    if(swish)out.push(SPARKS(13.5,0.5,{z:5.4,n:6,r:1.6,dx:-0.7,top:1}));
    return out;},
  /* 6 s: three pass it round the centre circle, a long ball to the striker, a shot into the bulging net, the keeper
     dives the wrong way and ends face down (sweat), the striker knee-slides with both arms up. */
  soccer(t){const L=6,lt=((t%L)+L)%L,GX=15.5,out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>kField(c,proj,U,15,8)},
      {x:-GX,y:0,d:(c,P,U)=>kGoal(c,P,U,4.2,2.6)},{x:GX,y:0,d:(c,P,U)=>kGoal(c,P,U,4.2,2.6,null,lt>=3.95&&lt<5.6?Math.max(0,1.2-(lt-3.95)*1.2):0)}];
    const pts=team(t,3,9,0.2).map(([x,y])=>[x-4,y]),pass=lt<2.6;
    pts.forEach(([x,y],i)=>out.push(player(x,y,i,{mood:'happy',facing:faceTo(x,0),walk:t*8+i,bob:step(t,8,i),ph:i*0.7})));
    const sx=lt<3.2?sLerp(1,7,easeIO(lt/3.2)):lt<3.5?sLerp(7,8.5,(lt-3.2)/0.3):lt<4.0?8.5:lt<5.0?sLerp(8.5,11,easeIO((lt-4)/1)):11,sy=lt<3.2?sLerp(-4,0.5,easeIO(lt/3.2)):0.5,
      slide=lt>=4.0&&lt<5.0,party=lt>=4.0;
    out.push(player(sx,sy,0,{facing:1,walk:lt<3.5?t*11:undefined,bob:lt<3.5?step(t,11):0,sit:slide,lean:slide?-0.25:lt>=3.45&&lt<3.65?0.2:0,
      arms:party?0.95+Math.sin(t*12)*0.05:0.3,arms2:party?0.95:0.3,hop:lt>=5?hopOf(t,8,0,0.5):0,mood:party?'party':'focus',fx:slide?'sparkles':undefined,ph:0.4}));
    // the keeper: shuffles, dives the wrong way, ends face down with a sweat drop
    const dive=lt>=3.6&&lt<4.0,down=lt>=4.0,kx=GX-1.6,ky=down?2.6:dive?sLerp(0,2.6,(lt-3.6)/0.4):Math.sin(t*1.7)*0.8;
    out.push(player(kx,ky,1,{facing:-1,mood:down?'sad':'focus',tear:false,arms:dive||down?1:0.85,arms2:dive||down?1:0.85,hat:'cap',hatC:'red',
      lean:down?1.45:dive?1.45*(lt-3.6)/0.4:0,hop:dive?Math.sin((lt-3.6)/0.4*Math.PI)*1.2:down?0:hopOf(t,3.4,0,0.25),fx:down?'sweat':undefined,ph:5}),
      player(-GX+1.6,Math.sin(t*1.3)*1.2,1,{facing:1,mood:'focus',arms:0.85,arms2:0.85,hat:'cap',hatC:'red',hop:hopOf(t,3.4,1,0.25),ph:4}));
    // the ball
    let bx=null,by=0,bz=0,fly=null;
    if(pass){const B=along(pts,lt/0.65);bx=B[0];by=B[1];bz=Math.sin(B[2]*Math.PI)*0.5;}
    else if(lt<3.2){const A=along(pts,2.6/0.65),k=(lt-2.6)/0.6;bx=sLerp(A[0],sx+0.6,k);by=sLerp(A[1],sy-0.2,k);bz=Math.sin(k*Math.PI)*2.5;}
    else if(lt<3.5){bx=sx+0.8;by=sy-0.2;}
    else if(lt<3.95)fly=(lt-3.5)/0.45;
    else if(lt<5.6){bx=GX+0.4;by=0.3;bz=Math.abs(Math.sin((lt-3.95)*7))*0.6*Math.max(0,1-(lt-3.95));}
    if(fly!=null)out.push({x:GX,y:0.3,top:1,d:(c,P,U,G,proj)=>{const A=proj(9.3,0.3);flight(c,U,A.x,A.y-0.75*U,P.x,P.y-1.6*U,fly,1.2*U,'soccer',lt*14);}});
    else if(bx!=null)out.push({x:bx,y:by,d:(c,P,U)=>kBall(c,P,U,bz,'soccer',t*8)});
    if(lt>=3.95&&lt<4.6)out.push({x:GX,y:0,top:1,d:(c,P,U)=>popStar(c,P.x,P.y-3.6*U,U,(lt-3.95)/0.65,1.0)});
    return out;},
  /* 5 s: two a side skate and pass the puck (an ice spray on every slap); the right goalie flops into the splits and
     sees stars. */
  hockey(t){const L=5,lt=((t%L)+L)%L,out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>kField(c,proj,U,15,7.5,'ice')},
      {x:-15,y:0,d:(c,P,U)=>kGoal(c,P,U,3.2,1.9,CUR.P.red)},{x:15,y:0,d:(c,P,U)=>kGoal(c,P,U,3.2,1.9,CUR.P.red)}];
    const p=team(t,4,12,0.45),per=0.7,B=along(p,t/per),bx=B[0],by=B[1],bf=B[2],seg=Math.floor(t/per)%4,src=p[seg];
    p.forEach(([x,y],i)=>{const f=faceTo(x,bx),hit=i===seg&&bf<0.18;out.push(player(x,y,i,{mood:hit?'fun':'focus',facing:f,hand:f,prop:'stick',lean:f*0.16,walk:t*4+i,bob:step(t,4,i)*0.5,
      arms:hit?0.5:undefined,hat:'helmet',hatC:i%2?'white':'red',hatK:i%2?CUR.P.red:CUR.P.face}));});
    out.push({x:bx,y:by,d:(c,P,U)=>kBall(c,P,U,0,'puck')});
    if(bf<0.25)out.push({x:src[0],y:src[1],top:1,d:(c,P,U)=>{const Q=CUR.P,k=bf/0.25;c.fillStyle=Q.light?Q.acc.sky:'#FFFFFF';   // ice spray off the blade
      for(let i=0;i<6;i++){const a=-Math.PI*(0.15+i*0.14),r=(0.6+k*1.8)*U,s=0.24*U*(1-k);if(s<0.05*U)continue;c.beginPath();c.arc(P.x+Math.cos(a)*r*1.3,P.y-0.3*U+Math.sin(a)*r*0.6,s,0,TAU);c.fill();}}});
    const split=lt>=2.6&&lt<4.6;
    out.push(player(13.6,0,1,{facing:-1,hand:-1,prop:'stick',sit:split,mood:split?'dizzy':'focus',arms:split?0.9:0.3,arms2:split?0.9:0.5,hat:'helmet',hatC:'white',hatK:CUR.P.red,
      sq:split?0.08:0,fx:split&&lt>2.9?'dizzy':undefined,hop:lt>=2.45&&lt<2.6?Math.sin((lt-2.45)/0.15*Math.PI)*0.8:0,ph:6}),
      player(-13.6,Math.sin(t*1.5)*0.7,0,{facing:1,hand:1,prop:'stick',mood:'focus',arms:0.3,arms2:0.5,hat:'helmet',hatC:'red',hatK:CUR.P.face,ph:7}));
    return out;},
  /* 5 s: two a side square up in two lines with a gap, the hike, the QB throws a spiral (arc and trail), the receiver
     catches it (a star) and does a touchdown dance; the defender who was beaten sweats. */
  football(t){const L=5,lt=((t%L)+L)%L,out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>kField(c,proj,U,15,8)}];
    const push=lt>=0.4&&lt<2.4?Math.sin(t*9)*0.06:0;
    out.push(player(-2.9,3,0,{mood:'focus',facing:1,lean:0.16+push,arms:0.45,arms2:0.45,hat:'helmet',hatC:'red',hatK:CUR.P.face,ph:3}),
      player(2.9,3,1,{mood:'focus',facing:-1,lean:-0.16-push,arms:0.45,arms2:0.45,hat:'helmet',hatC:'white',hatK:CUR.P.red,ph:7}));
    const qx=-11,qy=-1,throwing=lt>=1.1&&lt<1.4,rx=lt<0.5?-4:lt<2.4?sLerp(-4,11,easeIO((lt-0.5)/1.9)):11,ry=-5.5,caught=lt>=2.4,td=lt>=2.6;
    out.push(player(qx,qy,0,{facing:1,hand:1,arms:lt<1.1&&lt>=0.4?-0.1:throwing?1:0.3,arms2:0.2,lean:throwing?0.15:lt>=0.4&&lt<1.1?-0.12:0,mood:caught?'party':'focus',
      hop:td?hopOf(t,7,0,0.3):0,hat:'helmet',hatC:'red',hatK:CUR.P.face,ph:11}));
    out.push(player(rx,ry,0,{facing:td?(Math.floor(lt*4)%2?1:-1):1,walk:lt<2.4&&lt>=0.5?t*12:undefined,bob:lt<2.4?step(t,12):0,
      arms:lt>=2.1&&lt<2.6?1:td?0.95:0.25,arms2:lt>=2.1&&lt<2.6?1:td?(Math.floor(lt*4)%2?0.95:0.2):0.25,hop:td?hopOf(t,9,0,0.8):0,mood:td?'party':'focus',
      fx:td?'sparkles':undefined,hat:'helmet',hatC:'red',hatK:CUR.P.face,ph:12}));
    out.push(player(lt<2.4?sLerp(1,5,easeIO(Math.max(0,lt-0.6)/1.8)):5,ry+1.5,1,{facing:1,walk:lt<2.4?t*11:undefined,bob:lt<2.4?step(t,11,1):0,
      mood:caught?'sad':'focus',tear:false,fx:caught?'sweat':undefined,arms:caught?-0.2:0.4,arms2:caught?-0.2:0.4,hat:'helmet',hatC:'white',hatK:CUR.P.red,ph:13}));
    if(lt<0.4){const k=lt/0.4;out.push({x:sLerp(-2.2,qx+0.8,k),y:sLerp(3,qy,k),d:(c,P,U)=>kBall(c,P,U,1.2+Math.sin(k*Math.PI)*1.2,'football',-0.3)});}
    else if(lt<1.25)out.push({x:qx+0.6,y:qy-0.1,d:(c,P,U)=>kBall(c,P,U,lt<1.1?2.4:4.4,'football',-0.6)});
    else if(lt<2.4)out.push({x:10,y:ry,top:1,d:(c,P,U,G,proj)=>{const A=proj(qx+0.6,qy-0.1),Bp=proj(rx+0.5,ry);flight(c,U,A.x,A.y-5*U,Bp.x,Bp.y-5.4*U,(lt-1.25)/1.15,6*U,'football',-0.4+(lt-1.25)*0.6);}});
    else out.push({x:rx+0.5,y:ry,top:1,d:(c,P,U)=>{ballAt(c,P.x,P.y-(td?5.6+hopOf(t,9,0,0.8):5.2)*U,U,'football',td?Math.sin(t*12)*0.6:-0.4);}});
    if(lt>=2.4&&lt<3.0)out.push({x:rx,y:ry,top:1,d:(c,P,U)=>popStar(c,P.x+1.0*U,P.y-6.6*U,U,(lt-2.4)/0.6,0.9)});
    return out;},
  /* A rally: the ball arcs over the net with a trail, squashes off each racket with an impact star; every third point
     the right player dives, misses, and lies flat with a sweat drop while the left one twirls the racket. */
  tennis(t){const per=1.8,n=Math.floor(t/per),f=((t%per)+per)%per/per*2,g=f<1?f:2-f,miss=n%3===2,ya=Math.sin(t*1.6)*3.5,yb=Math.sin(t*1.6+2)*3.5;
    const dive=miss&&f>=0.85,flat=miss&&f>=1.0,hitA=g<0.12&&!(miss&&f>=1),hitB=g>0.88&&!miss;
    const out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>kField(c,proj,U,12,5.5)},
      {x:0,y:0,d:(c,P,U,G,proj)=>{const Q=CUR.P,a=proj(0,-6.2),b=proj(0,6.2),h=1.85*U;glow(c,false);   // the net: a white band over a mesh
        c.save();c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(b.x,b.y-h);c.lineTo(a.x,a.y-h);c.closePath();
        c.fillStyle=Q.light?'rgba(43,45,54,.1)':'rgba(255,255,255,.12)';c.fill();c.clip();c.strokeStyle=Q.light?'rgba(43,45,54,.4)':'rgba(255,255,255,.38)';c.lineWidth=1;c.beginPath();
        for(let i=0;i<=24;i++){const k=i/24,x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k;c.moveTo(x,y);c.lineTo(x,y-h);}c.stroke();c.restore();
        c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(a.x,a.y-h);c.lineTo(b.x,b.y-h);c.lineTo(b.x,b.y);c.strokeStyle=Q.ink;c.lineWidth=Math.max(2,0.5*U);c.stroke();
        c.strokeStyle=Q.face;c.lineWidth=Math.max(1.2,0.3*U);c.stroke();}}];
    out.push(player(-11,ya,0,{facing:1,hand:1,prop:'racket',walk:t*9,bob:step(t,9),arms:hitA?0.85:flat&&f>=1.2?0.6+Math.sin(t*16)*0.35:0.3,mood:hitA?'fun':flat&&f>=1.2?'party':'focus',
      hop:flat&&f>=1.2?hopOf(t,8,0,0.3):0,hat:'band',ph:1}));
    out.push(player(11,yb,1,{facing:-1,hand:-1,prop:'racket',walk:dive?undefined:t*9+2,bob:dive?0:step(t,9,2),arms:hitB||dive?0.9:0.3,mood:flat?'sad':hitB?'fun':'focus',tear:false,
      lean:flat?-1.45:dive?-1.45*Math.min(1,(f-0.85)/0.15):0,hop:dive&&!flat?0.6:0,fx:flat?'sweat':undefined,hat:'cap',hatC:'red',ph:2}));
    if(!flat)out.push({x:0,y:0,top:1,d:(c,P,U,G,proj)=>{const A=proj(-10,ya),Bp=proj(10,yb),from=f<1?A:Bp,to=f<1?Bp:A,k=f<1?f:f-1,sq=(k<0.06||k>0.94)?0.75:1;
      flight(c,U*sq,from.x,from.y-1.6*U,to.x,to.y-1.6*U,k,3.6*U,'tennis',t*10);}});
    else out.push({x:13.5,y:yb+1.5,d:(c,P,U)=>kBall(c,P,U,Math.abs(Math.sin((f-1)*12))*0.8*(2-f),'tennis',t*6)});
    if(hitA)out.push({x:-11,y:ya,top:1,d:(c,P,U)=>popStar(c,P.x+1.6*U,P.y-3.6*U,U,(f<1?g:1-g)/0.12,0.5)});
    if(hitB)out.push({x:11,y:yb,top:1,d:(c,P,U)=>popStar(c,P.x-1.6*U,P.y-3.6*U,U,(1-g)/0.12,0.5)});
    return out;},
  /* 3.3 s: the pitcher winds up, the ball flies in with a trail, CRACK (a big star), the ball sails out and the batter
     legs it to first while an outfielder chases. */
  baseball(t){const f=(t*0.3)%1,swing=f>0.26&&f<0.36,hit=f>=0.3,run=f>=0.34&&f<0.9,
      out=[{x:0,y:0,g:1,d:(c,P,U,G,proj)=>{const Q=CUR.P,ga=c.globalAlpha,B4=[[-9,0],[0,-6],[9,0],[0,6]];   // a cocoa infield, thick white baselines and big white bases
        c.globalAlpha=ga*(Q.light?0.4:0.3);c.fillStyle=Q.mode==='red'?Q.red3:Q.acc.cocoa;c.beginPath();
        B4.forEach((b,i)=>{const p=proj(b[0]*1.25+1.5,b[1]*1.35);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);});c.closePath();c.fill();
        c.globalAlpha=ga*(Q.light?0.6:0.5);c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=Math.max(1.5,0.26*U);c.beginPath();
        B4.forEach((b,i)=>{const p=proj(b[0],b[1]);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);});c.closePath();c.stroke();c.globalAlpha=ga;
        c.fillStyle=Q.face;B4.forEach(b=>{const p=proj(b[0],b[1]);c.beginPath();c.moveTo(p.x,p.y-0.7*U);c.lineTo(p.x+0.9*U,p.y);c.lineTo(p.x,p.y+0.5*U);c.lineTo(p.x-0.9*U,p.y);c.closePath();c.fill();ink(c,Math.max(1,0.1*U));});}}];
    const rk=run?easeIO((f-0.34)/0.5):f>=0.9?1:0,bx=sLerp(-9,-0.6,rk),byy=sLerp(-1.8,-6,rk);
    out.push(player(0.5,0,0,{facing:-1,prop:'mitt',hand:1,arms:f<0.15?0.2+f*6:0.5,arms2:f<0.2?1:0.2,mood:hit?'sad':'focus',tear:false,hat:'cap',hatC:'white',lean:f<0.2?0.15-f:0,ph:1}),
      player(bx,byy,1,{facing:1,hand:1,prop:run||f>=0.9?undefined:'bat',walk:run?t*16:undefined,bob:run?step(t,16)*1.4:0,lean:run?0.2:swing?0.25:-0.05,
        arms:run?0.4+Math.sin(t*16)*0.3:swing?0.25:0.85,arms2:run?0.4-Math.sin(t*16)*0.3:swing?0.25:0.85,mood:hit?'party':'focus',fx:run?'sweat':undefined,hat:'helmet',hatC:'red',hatK:CUR.P.face,ph:2}),
      player(-12,0.5,1,{sit:1,prop:'mitt',hand:1,facing:1,arms:0.4,mood:hit?'sad':'focus',tear:false,hat:'cap',hatC:'white',ph:3}),
      player(6.5,-7.5,1,{facing:-1,bob:step(t,3),prop:'mitt',hand:-1,arms:0.4,mood:'focus',ph:4}),player(6.5,7.5,1,{facing:-1,bob:step(t,3,1),prop:'mitt',hand:-1,arms:0.4,mood:'focus',ph:5}),
      player(hit&&f<0.9?sLerp(15,19,easeIO((f-0.3)/0.6)):15,-1,1,{facing:1,walk:hit&&f<0.9?t*12:undefined,bob:hit?step(t,12):0,prop:'mitt',hand:-1,arms:hit?0.95:0.4,mood:hit?'sad':'focus',tear:false,fx:hit&&f<0.9?'sweat':undefined,ph:6}));
    if(f>0.12&&f<0.3)out.push({x:-8.6,y:-1.5,top:1,d:(c,P,U,G,proj)=>{const A=proj(0.3,-0.1);flight(c,U,A.x,A.y-2.6*U,P.x,P.y-1.9*U,(f-0.12)/0.18,0.8*U,'baseball',t*12);}});
    else if(f>=0.3&&f<0.85){const h=(f-0.3)/0.55;out.push({x:sLerp(-8.5,22,h),y:sLerp(-1.6,-0.6,h),top:1,d:(c,P,U)=>kBall(c,P,U,1.6+Math.sin(h*Math.PI)*9,'baseball',t*10)});}
    else if(f<=0.12)out.push({x:0.9,y:-0.1,d:(c,P,U)=>kBall(c,P,U,2.0+f*4,'baseball',0)});
    if(f>=0.3&&f<0.46)out.push({x:-8.6,y:-1.8,top:1,d:(c,P,U)=>popStar(c,P.x+0.8*U,P.y-2.8*U,U,(f-0.3)/0.16,1.3)});
    return out;},
  /* 4.4 s: the bowler rolls (the ball's holes turning), STRIKE, pins fly, a star, and the friend leaps up for a high five. */
  bowling(t){const f=(t*0.45)%1,roll=f>=0.15&&f<0.62,strike=f>=0.62,k=Math.min(1,Math.max(0,(f-0.15)/0.47)),bx=-8+16.5*k,five=f>=0.7&&f<0.86,
      out=[{x:0,y:-1.6,d:(c,P,U,G,proj)=>{const Q=CUR.P;
        pbox(c,proj,U,-11,-2.4,11,2.4,0.18,Q.light?'#8A8D99':'#3A3C46',Q.light?'#8A8D99':'#3A3C46',{flat:1});   // the gutters
        pbox(c,proj,U,-11,-1.6,11,1.6,0.25,Q.wood,Q.wood,{flat:1});                                            // the lane: boards and arrows
        c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=Math.max(1,0.08*U);c.beginPath();for(let i=-3;i<=3;i++){const a=proj(-11,i*0.45),b=proj(11,i*0.45);c.moveTo(a.x,a.y-0.25*U);c.lineTo(b.x,b.y-0.25*U);}c.stroke();
        c.fillStyle=Q.red;for(let i=-2;i<=2;i++){const p=proj(-3.5+Math.abs(i)*0.7,i*0.6);c.beginPath();c.moveTo(p.x+0.45*U,p.y-0.25*U);c.lineTo(p.x-0.3*U,p.y-0.55*U);c.lineTo(p.x-0.3*U,p.y+0.05*U);c.closePath();c.fill();ink(c,Math.max(1,0.06*U));}}}];
    out.push(player(-10.5,0,0,{facing:1,hand:1,arms:f<0.15?-0.2+f*3:roll&&k<0.2?0.6:five?0.95:0.1,lean:f<0.15?0.2:0,mood:strike?'party':roll?'focus':'happy',
      hop:strike&&!five?hopOf(t,9,0,0.7):0,arms2:strike?1:0.1,fx:strike?'sparkles':undefined,ph:1}));
    out.push(player(five?-5.6:-6,five?2.2:5.2,1,{facing:five?-1:1,hand:-1,sit:!strike,mood:strike?'party':'idle',arms:five?0.95:strike?0.9:0.07,arms2:strike?0.9:0.07,
      hop:strike&&f<0.7?Math.sin((f-0.62)/0.08*Math.PI)*1.2:0,ph:2.4}));
    if(five)out.push({x:-8.05,y:1.1,top:1,d:(c,P,U)=>popStar(c,P.x,P.y-5.2*U,U,(f-0.7)/0.16,0.8)});
    if(f<0.15)out.push({x:-9.3,y:-0.1,d:(c,P,U)=>kBall(c,P,U,0.8,'bowl',0)});
    else if(roll)out.push({x:bx,y:0,d:(c,P,U)=>kBall(c,P,U,0,'bowl',k*26)});
    const PIN=[[0,0],[1,-0.6],[1,0.6],[2,-1.2],[2,0],[2,1.2]];
    out.push({x:9,y:0.2,d:(c,P,U,G,proj)=>{const e=strike?(f-0.62)/0.38:0;
      for(let i=PIN.length-1;i>=0;i--){const q=PIN[i],p=proj(8.6+q[0]*0.9,q[1]),fly=e>0?Math.min(1,e*3):0,dx=fly*(1+q[1])*2.4*U,dy=-Math.sin(fly*Math.PI)*(2.5+i*0.5)*U;
        if(e>0.6)continue;kPin(c,p.x+dx,p.y+dy,U*1.3,fly*(q[1]>=0?1:-1)*(2.5+i));}}});
    if(strike&&f<0.9)out.push(EMOTE(-10.5,0,{icon:'star',z:6,dx:-1.8,top:1,ph:(f-0.62)*3-t*0.28}),SPARKS(9.5,0,{z:1.5,n:7,r:2.2,top:1}));
    return out;}
};

/* ---- one scene per kind of place ---- */
const SCENES={
  /* ---- the mood scenes (happy, sad, fun, party, quiet, chill, pro, coffee, dogwalk, gym) ---- */
  /* happy (restaurants, dining, family places): four friends at a table laugh at a joke, a waiter hops in with a
     cherry cake, everyone cheers, they clink glasses ("clink!"), then gobble the cake in three bites. A 7 s loop. */
  happy(t){
    const L=7,s=((t%L)+L)%L,TX=0,TY=0.6,TZ=1.5,out=[];
    const cheer=s>=2.6&&s<4.1,toast=hpEase((s-4.0)/0.35)*(1-hpEase((s-4.85)/0.3)),eat=s>=5.0,look=s>=1.1&&s<2.6;
    // the cake: on the tray until 2.0, flying to the table until 2.6, then eaten in three bites
    const bites=(s>5.3)+(s>5.8)+(s>6.3),left=s<2.6?0:[1,0.66,0.36,0][bites];
    const land=s-2.6,bite=bites?s-[0,5.3,5.8,6.3][bites]:9,
      wob=land>=0&&land<0.9?Math.sin(land*22)*Math.exp(-land*5):bite<0.4?Math.sin(bite*30)*Math.exp(-bite*8)*0.6:0;
    out.push(hpTable(TX,TY,3.8,TZ,s<2.6?null:(c,x,y,U)=>{const ga=c.globalAlpha,f=s>6.45?1-hpClamp((s-6.45)/0.4):1;
      if(f<=0.01)return;c.globalAlpha=ga*f;hpCake(c,x,y-0.1*U,U*1.95,left,wob,s<5.05);c.globalAlpha=ga;}));
    // the friends: [x, y, the hand holding the glass (toward the table), body colour, hair, hat]
    const rm=CUR.P.mode==='red',blow=s>=4.95&&s<5.3,puff=s>=5.1&&s<6.3,FR=[[-4.6,4.3,1,rm?'white':'a2','bun',null],[5.3,5.6,-1,rm?'grey2':'red','short','cap'],[-7.6,0.4,1,rm?'red':'a1','pony','bow'],[7.6,0.4,-1,'white','short',null]];
    for(let i=0;i<4;i++){const [x,y,h,body,hair,hatv]=FR[i],back=y>0;
      const o={sit:true,set:'happy',color:body,hair,hc:[0,1,3,2][i],hat:hatv||undefined,hand:h,prop:'drink',ph:i*0.9,facing:back?0:h,arms:0.36,arms2:0.07};
      if(cheer){const q=hpEase((s-2.6)/0.2)*(1-hpEase((s-3.85)/0.25));o.mood='party';o.arms=0.36+q*0.62;o.arms2=0.07+q*0.9;
        o.hop=hopOf(t,9,i*0.8,0.5)*q;}
      else if(toast>0){o.mood=s>4.4&&s<4.9?'party':'happy';o.arms=0.36+toast*0.5;o.lean=h*0.22*toast;o.facing=h;}
      else if(eat){o.mood=i===1?'fun':'happy';o.sq=Math.sin(t*11+i*1.4)*0.05;o.bob=Math.abs(Math.sin(t*5+i))*-0.08;}
      else if(i===0){o.mood='fun';o.arms2=0.07+(0.38+Math.sin(t*7)*0.3)*hpEase(s/0.4);o.lean=Math.sin(t*3.5)*0.06;}   // telling the joke
      else{const lg=Math.max(0,Math.sin(t*2.3+i*1.7));o.mood=lg>0.25?'party':'happy';o.bob=-Math.abs(Math.sin(t*16+i))*0.12*lg;o.lean=Math.sin(t*16+i)*0.04*lg;}
      if(i===2&&blow){o.mood='quiet';o.lean=0.3;o.sq=-0.08;o.facing=1;}   // the birthday guest blows the candle out
      if(i===1&&puff){o.mood='happy';o.facing=0;o.lean=-0.12;}           // and the smoke drifts over the next guest, who blinks ^^
      if(look&&back)o.facing=1;
      const eh=(s-4.95+L)%L;if(i===2&&eh<2.8){o.emote='heart';o.ph=(eh*0.28-t*0.28)/0.37;}   // a heart bubble from the first bite into the next loop
      out.push(CH(x,y,o));}
    // the waiter: hops in with the cake held high, lands it, jumps for joy, bows and hops away
    let wx,wy,wf=-1,wo={mood:'happy',set:'happy',color:'white',tie:true,hair:'short',hand:-1,arms:0.78,arms2:0.07,ph:3.1},tray=1,al=1;
    const A=[21,-11.5],B=[14.6,-5.6];
    if(s<2.0){const q=hpEase(s/2.0);wx=A[0]+(B[0]-A[0])*q;wy=A[1]+(B[1]-A[1])*q;wo.walk=t*10;wo.hop=hopOf(t,5,0,0.55);al=hpClamp(s/0.35);}
    else if(s<2.6){wx=B[0];wy=B[1];wo.arms=0.78-hpEase((s-2.25)/0.3)*0.4;tray=2;}
    else if(s<4.3){wx=B[0];wy=B[1];tray=0;const j=(s-2.85)/0.55;
      wo.arms=0.95;wo.arms2=0.95;
      if(j>=0&&j<1){wo.hop=Math.sin(j*Math.PI)*1.6;wo.sq=-0.12*Math.sin(j*Math.PI);}
      else if(j<0)wo.sq=0.14*Math.sin(-j/0.45*Math.PI);
      else if(j<1.35)wo.sq=0.16*Math.sin((j-1)/0.35*Math.PI);
      if(s>3.65){const b=Math.sin(hpClamp((s-3.65)/0.6)*Math.PI);wo.lean=-0.45*b;wo.arms=0.95-b*0.9;wo.arms2=0.95-b*0.9;wo.mood=b>0.4?'chill':'happy';}}
    else{const q=hpEase((s-4.3)/1.9);wx=B[0]+(A[0]-B[0])*q;wy=B[1]+(A[1]-B[1])*q;wf=1;wo.hand=1;wo.walk=t*10;wo.hop=hopOf(t,5,0,0.4);
      tray=3;al=1-hpClamp((s-5.7)/0.2);wo.arms=0.05;}
    wo.facing=wf;if(s>=2.6){wo.emote='heart';wo.ph=((s-2.7)*0.28-t*0.28)/0.37;}
    if(al>0.01){const W=CH(wx,wy,wo),hop=wo.hop||0,sd=wo.hand;
      out.push(hpFade({x:wx,y:wy,d:(c,P,U,G,pj)=>{W.d(c,P,U,G,pj);
        if(tray===0)return;
        const Q=CUR.P,a=Math.PI*(0.5+(wo.arms-0.5)*0.64),hx=P.x+sd*(0.7+Math.sin(a)*1.05)*U,hy=P.y-hop*U+(-2.13+Math.cos(a)*1.05)*U;
        c.shadowBlur=0;c.fillStyle=Q.grey2;c.beginPath();
        if(tray===3)c.ellipse(hx+sd*0.2*U,hy-0.1*U,0.3*U,0.9*U,0,0,Math.PI*2);   // the empty tray, held upright at the side
        else c.ellipse(hx+sd*0.25*U,hy-0.2*U,1.45*U,0.38*U,0,0,Math.PI*2);
        c.fill();c.strokeStyle=Q.ink;c.lineWidth=0.14*U;c.stroke();
        if(tray===1)hpCake(c,hx+sd*0.25*U,hy-0.35*U,U*1.0,1,Math.sin(t*10)*0.25);
      }},al));}
    // the cake flying from the tray to the table
    if(tray===2&&s>=2.2){const q=hpEase((s-2.2)/0.4);
      out.push({x:TX,y:TY,top:1,d:(c,P,U,G,pj)=>{const W=pj(B[0],B[1]),a=Math.PI*(0.5+(0.78-0.5)*0.64),
        x0=W.x-(0.7+Math.sin(a)*1.05)*U-0.25*U,y0=W.y+(-2.13+Math.cos(a)*1.05)*U-0.55*U,x1=P.x,y1=P.y-(TZ+0.1)*U;
        hpCake(c,x0+(x1-x0)*q,y0+(y1-y0)*q-Math.sin(q*Math.PI)*3*U,U*(1.0+0.95*q),1,0);}});}
    // sparkles when the cake lands, hearts while everyone cheers, a clink when the glasses meet, sparkles while they eat
    out.push(hpFade(SPARKS(TX,TY,{z:3.2,n:7,r:2.6,top:1}),s>=2.55&&s<3.5?1-hpClamp((s-3.1)/0.4):0));
    out.push(hpFade(HEARTS(TX,TY,{z:5.6,n:4,k:1.4,top:1}),cheer?hpClamp((s-2.7)/0.2)*(1-hpClamp((s-3.8)/0.3)):0));
    if(s>=4.4&&s<5.0){const q=(s-4.4)/0.6;out.push({x:TX,y:TY,top:1,d:(c,P,U)=>hpClink(c,P.x,P.y-7.4*U,U,q)});}
    if(puff){const q=(s-5.1)/1.2;out.push({x:TX,y:TY,top:1,d:(c,P,U,G,pj)=>{const Q=CUR.P,G1=pj(5.3,5.6),x0=P.x+0.85*U,y0=P.y-(TZ+3.3)*U,   // a puff of candle smoke drifting to the next guest
      x1=G1.x,y1=G1.y-3.9*U,px=x0+(x1-x0)*q,py=y0+(y1-y0)*q-Math.sin(q*Math.PI)*1.4*U,r=(0.35+q*0.45)*U,ga=c.globalAlpha;
      c.globalAlpha=ga*(q<0.75?1:(1-q)/0.25);c.fillStyle=Q.light?Q.cloud:'#FFFFFF';c.beginPath();c.arc(px,py,r,0,TAU);c.arc(px-r*0.8,py+r*0.2,r*0.7,0,TAU);c.arc(px+r*0.7,py-r*0.3,r*0.65,0,TAU);c.fill();
      c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.08*U);c.stroke();c.globalAlpha=ga;}});}
    out.push(hpFade(SPARKS(TX,TY,{z:2.6,n:4,r:1.8,top:1,ph:1.3}),eat&&s<6.5?hpClamp((s-5.1)/0.3):0));
    return out;},
  sad(t){
    /* 8 s: walk up humming (0-1.7), knock knock (1.7-2.9), "?" then a rain cloud just for them, a tear, a puddle (2.9-5.5),
       "!" a heart-sun peeks over the awning, hop and wave (5.5-7.1), wave goodbye and walk off (7.1-8). */
    const L=((t%8)+8)%8,SX=3,SY=3,X0=-3.8,Y0=-0.8;
    let x=X0,f=1,mood='idle',arms=0.07,arms2=0.07,walk,bob=0,hop=0,sq=0,lean=0,fx,a=1,knock=0,hand;
    let swing=Math.sin(t*2.1)*0.05;
    if(L>=1.85&&L<4.6){const e=L-1.85;swing+=Math.exp(-e*1.4)*Math.sin(e*9)*0.42;}
    if(L<1.7){const k=L/1.7;x=-12+(X0+12)*(1-(1-k)*(1-k));walk=t*8;bob=step(t,16);mood='idle';a=sadK(L/0.35);}
    else if(L<2.9){const e=L-1.7;let p=0;
      for(let i=0;i<3;i++){const d=e-(0.18+i*0.3);if(d>=0&&d<0.3){p=Math.max(0,1-d/0.12);knock=Math.max(knock,1-d/0.3);}}
      arms=0.55+p*0.12;lean=0.1+p*0.08;mood=e>0.95?'quiet':'idle';}
    else if(L<5.5){const e=L-2.9;f=0;mood='sad';sq=0.08;bob=0.16+Math.abs(Math.sin(t*3.2))*0.06;arms=-0.3;arms2=-0.3;lean=0.18+Math.sin(t*1.1)*0.03;fx='tear';   // shoulders slumped
      walk=Math.PI/2+Math.max(0,Math.sin(t*2.6))*1.2;   // a slow, glum kick at the ground
      if(e<0.25)f=1;}
    else if(L<7.1){const e=L-5.5;f=0;
      if(e<0.45){mood='quiet';hop=e<0.15?e/0.15*0.35:0.35*(1-(e-0.15)/0.3);}
      else{mood='happy';hop=e<1.2?hopOf(t,7.5,0,0.55):0;arms=0.86+Math.sin(t*12)*0.14;fx='sparkles';}}
    else{const e=L-7.1;f=-1;hand=-1;x=X0-e*e*4-e*2.5;walk=t*8;bob=step(t,16);mood='happy';arms=0.07;arms2=0.8+Math.sin(t*12)*0.15;a=1-sadK((e-0.5)/0.4);}
    const cloudA=L<5.5?a:1-sadK((L-5.5)/0.6),drops=L>=3.0&&L<5.5,
      cs=L<2.9?1.15:L<3.3?1.15+0.55*backOut(sadK((L-2.9)/0.4)):1.7,cdx=L>5.5?(L-5.5)*5:0,cdz=L>5.5?(L-5.5)*2.5:0;
    const pr=L<3.1?0:Math.min(1,(L-3.1)/2.2)*2.6,pa=L<5.6?1:1-sadK((L-5.6)/1.6);
    const rise=L<5.35?0:L<7.35?Math.min(1.08,backOut(sadK((L-5.35)/0.55))):1-sadE((L-7.35)/0.6);
    const shake=knock>0.5?Math.sin(t*60)*0.07:0;
    return [
      {x:X0,y:Y0,g:1,d:(c,P,U,G)=>sadPuddle(c,P,G,t,pr,pa)},
      {x:SX,y:SY+0.4,d:(c,P,U)=>sadSun(c,P,U,t,rise)},
      {x:SX,y:SY,d:(c,P,U)=>sadShop(c,P,U,t,knock,swing,shake)},
      sadFade(a,CH(x,Y0,{mood,facing:f,hand,arms,arms2,walk,bob,hop,sq,lean,fx,hair:'pony',set:'sad',color:CUR.P.mode==='red'?'grey2':undefined})),
      {x:L<5.5?x:X0,y:Y0,top:1,d:(c,P,U)=>sadCloud(c,P,U,t,cloudA,cs,cdx,cdz,drops)},
      {x:X0,y:Y0,top:1,d:(c,P,U)=>{const S=setOf(null);sadSay(c,P,U,L,2.7,0.9,'ask',S)||sadSay(c,P,U,L,5.45,0.6,'bang',S)||sadSay(c,P,U,L,6.15,0.95,'heart',S);}}
    ];},
  /* fun (arcades, theme parks, bowling, mini golf...): two friends duel at an arcade cabinet, button-mashing; the screen
     flashes a star, the left one leaps \o/ under confetti while the right one gets a tiny rain cloud, then laughs it off and
     hops along. A kid with a balloon bounces nearby and a little coaster car whizzes round a loop. 6.4 s loop. */
  fun(t){
    const L=6.4,q=((t%L)+L)%L,w=q-3.4,red=CUR.P.mode==='red',out=[];
    out.push({x:0,y:2.2,d:(c,P,U)=>funCab(c,P,U,t,w>=0?w:-1)});
    out.push({x:13,y:7.5,d:(c,P,U)=>funLoop(c,P,U,t)});
    const m1=Math.sin(t*26)*0.15,m2=Math.sin(t*23+1)*0.15,jig=Math.abs(Math.sin(t*13))*0.1;
    let hA=0;
    if(w<0){
      out.push(CH(-4.3,0.2,{mood:'focus',facing:1,color:'a1',hat:'cap',hatC:'white',arms:0.45+m1,arms2:-0.3-m2,bob:jig,lean:0.07,fx:q>1.2?'sweat':undefined,ph:0.3}));
      out.push(CH(4.3,0.2,{mood:'focus',facing:-1,color:red?'white':'red',hair:'bun',arms:0.45+m2,arms2:-0.3-m1,bob:Math.abs(Math.sin(t*12+1))*0.1,lean:-0.07,fx:q>1.6?'sweat':undefined,ph:1.1}));
    }else{
      hA=hopOf(w,7.2,0,1.5)*(w<2.2?1:0.45);
      out.push(CH(-4.3,0.2,{mood:'party',facing:w<1.2?0:1,color:'a1',hat:'cap',hatC:'white',arms:1+Math.sin(t*14)*0.06,arms2:1-Math.sin(t*14)*0.06,hop:hA,sq:hA<0.15?0.12:-0.05,fx:'sparkles',ph:0.3}));
      if(w<1.4)out.push(CH(4.3,0.2,{mood:'sad',tear:false,facing:0,color:red?'white':'red',hair:'bun',arms:-0.2,arms2:-0.2,sq:0.1,lean:-0.05,bob:0.12,fx:'fume',ph:1.1}));   // a pout, all puffed up
      else{const h=hopOf(w,6,0.5,0.55);
        out.push(CH(4.3,0.2,{mood:'fun',facing:-1,color:red?'white':'red',hair:'bun',arms:0.8+Math.sin(t*10)*0.15,arms2:0.1,hop:h,ph:1.1}));}
      if(w<1.8)out.push(CONFETTI(-2,2.2,{t:w,z:7.5,n:12,top:1}));
      out.push(EMOTE(-4.3,0.2,{icon:'star',t:w,z:6.6+hA,dx:2.6,top:1}));
    }
    // the balloon kid: at the jackpot the string slips, the balloon floats up, the kid leaps... and catches it
    const slip=w>=0.1&&w<1.6,bal=slip?(w<0.7?(w-0.1)/0.6*2.4:2.4*(1-easeIO((w-0.7)/0.6))):0,leap=w>=0.35&&w<1.35,
      hk=leap?Math.sin((w-0.35)/1.0*Math.PI)*1.3:hopOf(t,4.6,0,0.45);
    out.push(CH(-10.5,-1,{k:0.72,mood:slip&&w<1.2?'sad':'happy',tear:false,facing:1,color:'white',hair:'pony',prop:'balloon',balloon:'a2',bal,hand:-1,
      arms:leap?1:0.62,arms2:leap?1:w>=0?0.95+Math.sin(t*12)*0.05:0.25+Math.max(0,Math.sin(t*4.6))*0.4,hop:hk,fx:w>=1.35&&w<2.6?'hearts':slip&&w<0.7?'sweat':undefined,ph:2.2}));
    return out;
  },
  /* party (8 s loop, a beat every 0.5 s): a light-up floor under a disco ball, a DJ in headphones scratching at the booth,
     four dancers hopping on the beat, a shy one at the edge sweating. 0-2.8 s groove, 2.8-4 s the build (the DJ's hand
     goes up, everyone crouches), 4 s the drop: confetti bursts out of the ball, everyone jumps, the floor ripples, and the
     shy one goes "!" and joins in with a party hat. */
  party(t){
    const L=8,lt=((t%L)+L)%L,drop=lt>=4,bt=lt*2,bi=Math.floor(bt),bf=bt-bi,kick=(1-bf)*(1-bf),
      crouch=lt>=3.55&&lt<4,big=lt>=4&&lt<5,build=lt>=2.8&&lt<4,
      ts=Math.floor(t/L)*12+(drop?4+(lt-4)*2:lt),                   // light time: spins twice as fast after the drop
      H=crouch?0:!drop?0.7:big?1.9:0.9,nod=kick*0.15,sway=(Math.floor(bt*2)%2?1:-1)*0.1*(drop?0.4:1);
    const hop=ph=>hopOf(lt,TAU,ph,H),
      sq=ph=>crouch?0.24:H?0.16*Math.max(0,1-Math.abs(Math.sin(lt*TAU+ph))*5):0,   // squash as the feet land
      armA=ph=>crouch?0.12:big?0.92+Math.sin(lt*14+ph)*0.08:(bi%2?0.98:0.32),
      armB=ph=>crouch?0.12:big?0.92+Math.cos(lt*14+ph)*0.08:(bi%2?0.32:0.98);
    const pt=Math.floor(bt/2)%2?1:-1,spin=[1,0,-1,0][Math.floor(lt*6)%4],
      ct=lt<6.2?lt-4:lt-6.2,                                           // confetti time since the last burst
      dj=build?Math.min(1,(lt-2.8)/0.9):0;
    const out=[
      {x:0,y:0,g:1,d:(c,P,U,G,proj)=>partyFloor(c,proj,lt,drop)},
      {x:-8.6,y:14,d:(c,P,U)=>partySpeaker(c,P,U,lt)},
      {x:8.6,y:14,d:(c,P,U)=>partySpeaker(c,P,U,lt)},
      CH(0,14.9,{mood:drop?'party':'chill',hat:'phones',glasses:'shades',color:'red',z:0.9,bob:kick*0.22,
        arms:drop?armA(0):0.42+Math.sin(lt*TAU*2)*0.07,arms2:drop?armB(0):0.45+dj*0.55}),
      {x:0,y:13.5,d:(c,P,U)=>partyBooth(c,P,U,lt)},
      NOTES(-8.6,14,{z:4.4,n:2,k:1.3}),NOTES(8.6,14,{z:4.4,n:2,k:1.3,ph:0.5}),
      // the hat dancer
      CH(-6.6,-0.6,{mood:drop?'party':'happy',hat:'party',hair:'pony',hc:0,color:'a1',hop:hop(0),sq:sq(0),bob:nod,lean:sway,arms:armA(0),arms2:armB(0),ph:0.3}),
      // the cool one in shades, pointing at the sky and switching sides
      CH(6,4.2,{mood:'fun',glasses:'shades',hat:'cap',hatC:'a1',color:'red',bob:nod,facing:pt,hand:pt,lean:-pt*0.1,hop:hop(1.2)*0.6,sq:sq(1.2),
        arms:big?armA(1):crouch?0.1:1,arms2:big?armB(1):crouch?0.1:-0.35,ph:1.1}),
      // the kid, spinning
      CH(0.4,-3,{k:0.78,mood:drop?'party':'fun',hat:'party',hair:'bun',hc:2,color:'a2',facing:drop&&!big?0:spin,hop:hop(0),sq:sq(0),lean:-sway,
        arms:armA(2),arms2:armB(2),fx:drop?'sparkles':undefined,ph:2.2}),
      // the one with a drink, swaying and waving
      CH(-10,-6,{mood:'happy',prop:'drink',hair:'bun',hc:1,color:'white',bob:crouch?0.3:kick*0.18,lean:Math.sin(lt*Math.PI)*0.1,
        hop:big?hop(0):0,arms2:crouch?0.1:bi%2?0.98:0.62,emote:!build&&!big?'note':undefined,ph:1.7}),
      // the shy one: sweating at the edge until the drop
      {x:12,y:-5.4,d:(c,P,U)=>{if(!drop)return;const e=lt-4;if(e>0.9)return;   // the party hat pops on, with a sparkle burst
        c.save();c.translate(P.x,P.y-(6.0+hop(0.6))*U);c.scale(U,U);const ga=c.globalAlpha;c.globalAlpha=ga*(1-e/0.9);sparkles(c,t,0,0,6,1.6+e,setOf());c.globalAlpha=ga;c.restore();}},
      // before the drop he taps one foot; at the drop he busts out a stiff robot dance with ^^ eyes
      (()=>{const rb=Math.floor(lt*4)%4,RA=[0.5,0.5,-0.25,0.95],RB=[-0.25,0.95,0.5,0.5];
        return CH(12,-5.4,{mood:drop?'happy':'quiet',hat:drop?'party':undefined,hatS:drop?Math.max(0.01,backOut(Math.min(1,(lt-4)/0.3))):1,hair:'short',hc:3,color:'a1',fx:drop?'sparkles':'sweat',
          walk:drop?undefined:Math.PI/2+Math.max(0,Math.sin(lt*TAU))*1.1,bob:drop?(rb%2?0.1:0):0,
          arms:drop?RA[rb]:-0.22,arms2:drop?RB[rb]:-0.22,lean:drop?(rb<2?0.1:-0.1):Math.sin(lt*1.6)*0.04,facing:drop?(rb<2?1:-1):-1,ph:3.1});})(),
      DISCOBEAMS(0,2,{z:10,t:ts}),
      DISCO(0,2,{z:10,k:1.1,t:ts,nobeams:1})
    ];
    if(lt>=3.7&&lt<6.4)out.push(EMOTE(12,-5.4,{icon:'bang',z:5.4+(drop?hop(0.6):0),dx:1.35,t:lt-3.7,top:1}));
    if(drop)out.push(CONFETTI(0,1.7,{z:10,n:14,t:ct,top:1}),CONFETTI(-8.6,14,{z:4,n:8,t:ct,top:1}),CONFETTI(8.6,14,{z:4,n:8,t:ct,top:1}));
    return out;},
  /* quiet (museums, galleries, libraries, bookstores, worship, quiet gardens), an 8 s story:
     a reader on a bench turns pages, then giggles at the book; the red librarian goes "shh" and the reader hides
     behind the book, eyes peeking. Meanwhile a visitor in a beret creeps closer to a portrait whose eyes follow
     him... it winks, he jumps back with a "!" and leaves smitten (hearts). Soft dots drift up through the hush. */
  quiet(t){
    const p=((t%8)+8)%8,ss=qSS;
    // the reader on the bench
    const RX=-8.2,RY=1.4,gig=p>=2.6&&p<3.9,lift=ss(3.85,4.2,p)*(1-ss(5.7,6.15,p)),
      flip=p<1.4?ss(0.55,1.25,p):p<2.6?ss(1.8,2.5,p):p>6.4?ss(6.7,7.4,p):0,
      rdx=gig?Math.sin(t*23)*0.07:0,rbob=gig?-Math.abs(Math.sin(t*17))*0.12:lift*0.05,
      rO={mood:gig?'happy':lift>0.4?'sad':'quiet',tear:false,sit:true,hair:'pony',hc:0,glasses:'round',arms:-0.26-0.24*lift,bob:rbob,fx:lift>0.4?'sweat':undefined,ph:0.3};
    // the librarian
    const LX=0.4,LY=-6.0,shh=p>=3.3&&p<6.3,lc=CUR.P.mode==='red'?'grey2':'a1',lhop=p>=3.3&&p<3.62?Math.sin((p-3.3)/0.32*Math.PI)*0.55:0;
    // the visitor and the portrait
    const vx=p<1.6?2.6:p<3.2?2.6+1.4*ss(1.6,3.2,p):p<6.1?4.0:p<6.75?4.0-1.4*ss(6.1,6.75,p):2.6,
      walking=p>=1.6&&p<3.2,startle=p>=6.1&&p<6.75,smit=p>=6.75,
      vhop=startle?Math.sin((p-6.1)/0.65*Math.PI)*1.8:0,
      peek=p>=3.55&&p<4.6,   // the laugh makes him turn round, sweating
      vO=startle?{mood:'sad',tear:false,color:'white',hat:'beret',hatC:'a1',hc:1,facing:1,hop:vhop,arms:0.95,fx:'sweat',ph:2.2}
        :smit?{mood:'happy',color:'white',hat:'beret',hatC:'a1',hc:1,facing:1,arms:-0.38,lean:Math.sin(t*3)*0.08,fx:'hearts',ph:2.2}
        :peek?{mood:'quiet',color:'white',hat:'beret',hatC:'a1',hc:1,facing:-1,hand:1,arms:0.07,arms2:0.07,fx:'sweat',ph:2.2}
        :{mood:p>=3.2?'pro':'idle',color:'white',hat:'beret',hatC:'a1',hc:1,facing:1,hand:-1,arms:p>=3.2?0.74+Math.sin(t*6)*0.06:-0.6,arms2:0.04,walk:walking?t*6:undefined,   // studying the portrait, stroking his chin
          bob:walking?step(t,12)*0.7:Math.sin(t*2.4)*0.05,lean:p>=3.2?0.2*ss(3.3,5.6,p)+Math.sin(t*1.2)*0.05:0,ph:2.2},
      FX=8.6,FY=5.2,wink=p>=5.85&&p<6.4;
    return [
      {x:RX,y:RY+0.35,d:(c,P,U)=>qBench(c,P,U)},
      {x:RX,y:RY,d:(c,P,U)=>{const Q={x:P.x+rdx*U,y:P.y};CH(0,0,rO).d(c,Q,U);qBook(c,Q,U,rbob,lift,flip);}},
      CH(LX,LY,shh?{mood:'hush',color:lc,hair:'bun',hc:1,glasses:'round',shh:true,hand:1,prop:'book1',arms:0.3,hop:lhop,lean:-0.08,facing:-1,ph:1.1}
                  :{mood:'quiet',color:lc,hair:'bun',hc:1,glasses:'round',prop:'book',facing:-1,bob:Math.sin(t*1.6)*0.04,lean:Math.sin(t*0.9)*0.05,ph:1.1}),
      {x:LX,y:LY,top:1,d:(c,P,U)=>qBub(c,P.x+1.15*U,P.y-(6.4+lhop)*U,U*1.05,(p-3.35)/3.0,'shh')},
      {x:FX,y:FY,d:(c,P,U)=>qFrame(c,P,U*1.6,t,-ss(2.6,4.0,vx),wink,(p-5.85)/0.7)},
      {x:FX,y:FY-3.2,d:(c,P,U,G,proj)=>{const Q=CUR.P,a=proj(FX-3.4,FY-3.2),b=proj(FX+3.4,FY-3.2),h=2.0*U,lw=Math.max(1,0.14*U);glow(c,false);   // a velvet rope: instant museum
        c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y-h*0.85);c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-h*0.3,b.x,b.y-h*0.85);ink(c,Math.max(2,0.5*U));c.strokeStyle=Q.red;c.lineWidth=Math.max(1.4,0.3*U);c.stroke();
        for(const p0 of [a,b]){c.beginPath();c.moveTo(p0.x,p0.y);c.lineTo(p0.x,p0.y-h);ink(c,Math.max(2,0.42*U));c.strokeStyle=Q.grey2;c.lineWidth=Math.max(1.2,0.24*U);c.stroke();
          c.fillStyle=Q.grey2;c.beginPath();c.arc(p0.x,p0.y-h,0.3*U,0,TAU);c.fill();ink(c,lw);c.fillStyle=Q.grey;c.beginPath();c.ellipse(p0.x,p0.y,0.55*U,0.2*U,0,0,TAU);c.fill();ink(c,lw);}}},
      CH(vx,1.2,vO),
      {x:vx,y:1.2,top:1,d:(c,P,U)=>qBub(c,P.x+1.8*U,P.y-(7.2+vhop)*U,U*1.4,(p-6.12)/1.0,'bang')}
    ];},
  /* Chill (lounges, wine and cocktail bars, breweries, spas, beaches, gardens): an 8 s loop. Two friends on bean bags
     sway to a bouncing boombox, clink glasses (a sparkle), sip and sigh "ahh"; one in shades gets a cool glint. Behind
     them a sleeper swings in a hammock between two palms, a nose bubble swelling with each snore until it pops,
     a startled "!", and straight back to Zzz. */
  chill(t){
    const L=8,lt=((t%L)+L)%L,beat=Math.abs(Math.sin(t*Math.PI/0.55)),sway=Math.sin(t*Math.PI/2)*0.16;
    const win=(a,b)=>lt>a&&lt<b?Math.sin((lt-a)/(b-a)*Math.PI):0;
    const ch=win(1.5,3.1),clink=lt>2.1&&lt<2.8?(lt-2.1)/0.7:-1,sipA=win(3.4,4.7),sipB=win(4.3,5.6);
    const ahA=lt>4.5&&lt<5.6?(lt-4.5)/1.1:-1,ahB=lt>5.4&&lt<6.5?(lt-5.4)/1.1:-1,POP=6.7;
    const ay=-3,ax=-8.4,bx=-0.6,swing=Math.sin(t*TAU/3);   // the hammock swings on a slow 3 s period
    const seat=(x,y,dir,o,ah)=>({x,y,d:(c,P,U)=>{
      const Q=CUR.P,red=Q.mode==='red',sq=beat*0.07;
      beanBag(c,P,U,sq,dir>0?(red?Q.red3:col('a1')):(red?(Q.light?Q.grey:Q.grey2):col('a2')));
      o.z=1.3-sq*1.3;o.bob=beat*(dir>0?0.2:0.08);chibi(c,P,U,o);   // the shades guy nods hard to the boombox
      const hx=P.x+Math.sin(o.lean)*3*U,hy=P.y-(o.z+2.75-o.bob)*U;
      if(ah>=0)ahhPuff(c,hx,hy,U,dir,ah);   // the sigh: "ahh"
      if(o.glasses&&lt>0.5&&lt<1.1){const g=Math.sin((lt-0.5)/0.6*Math.PI);c.fillStyle=Q.spark;c.beginPath();  // a cool glint on the shades
        starPath(c,hx+0.72*U,hy-0.08*U,(0.12+g*0.38)*U);c.fill();}}});
    const out=[
      seat(ax,ay,1,{sit:1,mood:ahA>=0?'happy':sipA>0.3?'quiet':'chill',color:'red',glasses:'shades',hair:'short',hc:1,facing:ch>0.25?1:0,
        prop:'drink',hand:1,arms:0.36+ch*0.4+sipA*0.52,arms2:0.1+sway*0.6,lean:sway+ch*0.14,ph:0},ahA),
      seat(bx,ay,-1,{sit:1,mood:ahB>=0?'happy':sipB>0.3?'quiet':'chill',hair:'bun',hc:0,color:'white',facing:ch>0.25?-1:0,
        prop:'drink',hand:-1,arms:0.36+ch*0.4+sipB*0.52,arms2:0.1-sway*0.6,lean:sway-ch*0.14,ph:1.3},ahB),
      {x:-12,y:-1.6,d:(c,P,U)=>{const Q=CUR.P,S=setOf(),r=0.4+beat*0.14;   // the boombox, hopping on the beat
        c.save();c.translate(P.x,P.y);c.scale(U*1.3,U*1.3);glow(c,false);c.lineCap='round';c.lineJoin='round';
        c.fillStyle=Q.shadow;c.beginPath();c.ellipse(0,0.15,1.5,0.42,0,0,TAU);c.fill();c.translate(0,-beat*0.3);
        c.beginPath();c.moveTo(-0.7,-1.5);c.lineTo(-0.7,-2);c.lineTo(0.7,-2);c.lineTo(0.7,-1.5);ink(c,0.42);c.strokeStyle=Q.grey2;c.lineWidth=0.2;c.stroke();
        glow(c,true);c.fillStyle=Q.red;c.beginPath();rrect(c,-1.4,-1.6,2.8,1.6,0.38);c.fill();glow(c,false);ink(c,0.14);
        for(let s=-1;s<=1;s+=2){c.fillStyle=Q.feat;c.beginPath();c.arc(s*0.72,-0.78,r,0,TAU);c.fill();ink(c,0.08);
          c.fillStyle=S.a2;c.beginPath();c.arc(s*0.72,-0.78,r*0.42,0,TAU);c.fill();}
        c.fillStyle=Q.paper;c.fillRect(-0.2,-1.32,0.4,0.28);
        notes(c,t,0.3,-3.5,2,1.2,S);c.restore();}},
      {x:(ax+bx)/2,y:ay,top:1,d:(c,P,U)=>{if(clink<0)return;const Q=CUR.P,S=setOf(),e=clink,ga=c.globalAlpha;   // clink!
        c.save();c.translate(P.x,P.y-4.1*U);c.scale(U,U);c.globalAlpha=ga*(1-e*e);c.lineCap='round';
        c.fillStyle=Q.spark;c.beginPath();starPath(c,0,0,0.3+backOut(Math.min(1,e*3))*0.55);c.fill();
        c.lineWidth=0.18;for(let i=0;i<6;i++){const a=i*TAU/6-Math.PI/2,r0=0.75+e*1.0;c.strokeStyle=i%2?S.a1:Q.red;
          c.beginPath();c.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);c.lineTo(Math.cos(a)*(r0+0.55),Math.sin(a)*(r0+0.55));c.stroke();}
        c.globalAlpha=ga;c.restore();}},
      {x:7,y:4.5,d:(c,P,U,G,proj)=>{   // the hammock between two palms, and its sleeper
        const Q=CUR.P,S=setOf(),red=Q.mode==='red',A=proj(1.6,4.5),B=proj(12.4,4.5),u=U*0.92;
        glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse((A.x+B.x)/2+swing*1.1*U,(A.y+B.y)/2+0.25*U,2.7*U,0.6*U,0,0,TAU);c.fill();
        palm(c,A,U,-1,t,0);palm(c,B,U,1,t+1,0);
        const x1=A.x-0.15*U,y1=A.y-2.9*U,x2=B.x+0.15*U,y2=B.y-2.9*U,e1x=x1+(x2-x1)*0.14,e1y=y1+(y2-y1)*0.14+0.5*U,e2x=x1+(x2-x1)*0.86,e2y=y1+(y2-y1)*0.86+0.5*U,
          mx=(e1x+e2x)/2+swing*1.4*U,my=(e1y+e2y)/2;
        c.strokeStyle=Q.line;c.lineWidth=Math.max(1,0.12*U);c.beginPath();c.moveTo(x1,y1);c.lineTo(e1x,e1y);c.moveTo(x2,y2);c.lineTo(e2x,e2y);c.stroke();
        const cloth=red?Q.red:col('a2');
        c.fillStyle=cloth;c.beginPath();c.moveTo(e1x,e1y);c.quadraticCurveTo(mx,my+0.3*U,e2x,e2y);c.quadraticCurveTo(mx,my+3*U,e1x,e1y);c.fill();c.fillStyle='rgba(0,0,0,.3)';c.fill();   // the back of the cloth
        const th=Math.atan2(e2y-e1y,e2x-e1x)-Math.PI/2+0.5+swing*0.1,sn=Math.sin(th),cs=Math.cos(th),awake=lt>=POP&&lt<POP+1,
          bxc=mx+0.1*U,byc=my+(0.7-(awake?Math.max(0,1-(lt-POP)/0.35)*0.7:0))*U,px=bxc-2.3*sn*u,py=byc+2.3*cs*u,hop=(P.y-py)/u;
        chibi(c,{x:px,y:P.y},U,{k:1.05,lean:th,hop,mood:awake?'idle':'sleepy',hand:1,arms:-0.35,arms2:1,legs:false,color:'white',hair:'pony',hc:1,ph:2.1});   // legs folded inside the hammock
        glow(c,true);c.fillStyle=cloth;c.beginPath();c.moveTo(e1x,e1y);c.quadraticCurveTo(mx,my+0.9*U,e2x,e2y);c.quadraticCurveTo(mx,my+3*U,e1x,e1y);c.fill();glow(c,false);   // the front lip, tucked high: just a head and a foot show
        c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.14*U);c.stroke();
        c.strokeStyle=Q.face;c.lineWidth=Math.max(1,0.16*U);c.beginPath();   // a white stripe along the middle of the lip
        for(let i=0;i<=6;i++){const q=0.2+i*0.1,w0=(1-q)*(1-q),w1=2*(1-q)*q,w2=q*q,sx=w0*e1x+w1*mx+w2*e2x,sy=w0*e1y+w1*(my+2.45*U)+w2*e2y;i?c.lineTo(sx,sy):c.moveTo(sx,sy);}
        c.stroke();
        {const q=0.74,w0=(1-q)*(1-q),w1=2*(1-q)*q,w2=q*q,fx0=w0*e1x+w1*mx+w2*e2x,fy0=w0*e1y+w1*(my+2.2*U)+w2*e2y,dg=Math.sin(t*TAU/3+0.6)*0.3*U;   // one bare foot dangling over the edge
          c.lineCap='round';c.beginPath();c.moveTo(fx0,fy0-0.2*U);c.lineTo(fx0+dg,fy0+1.0*U);ink(c,Math.max(2,0.6*u));c.strokeStyle=Q.leg;c.lineWidth=Math.max(1.2,0.38*u);c.stroke();
          c.fillStyle=Q.face;c.beginPath();c.ellipse(fx0+dg+0.15*U,fy0+1.1*U,0.3*U,0.2*U,0.3,0,TAU);c.fill();ink(c,Math.max(1,0.1*U));}
        palm(c,A,U,-1,t,1);palm(c,B,U,1,t+1,1);
        c.save();c.translate(px,py);c.scale(u,u);c.rotate(th);
        if(lt<POP){const k=lt/POP,r=(0.12+k*0.8+Math.sin(t*5)*0.04*k)*1.4,cx=0.35+r*0.8,cy=-2.7+r*0.6,ga=c.globalAlpha;   // the snore bubble
          c.fillStyle=Q.mode==='red'?'rgba(255,255,255,.3)':Q.light?'rgba(77,163,255,.25)':'rgba(77,163,255,.35)';c.strokeStyle=Q.light?Q.ink:Q.pop;c.lineWidth=0.11;c.beginPath();c.arc(cx,cy,r,0,TAU);c.fill();c.stroke();
          c.fillStyle='#FFFFFF';c.beginPath();c.ellipse(cx-r*0.35,cy-r*0.4,r*0.26,r*0.16,-0.6,0,TAU);c.fill();c.globalAlpha=ga;}
        else if(lt<POP+0.35){const e=(lt-POP)/0.35,ga=c.globalAlpha;c.globalAlpha=ga*(1-e);c.strokeStyle=Q.line;c.lineWidth=0.12;c.beginPath();
          for(let i=0;i<8;i++){const a=i*TAU/8,r=0.9+e*0.8;c.moveTo(1.1+Math.cos(a)*r,-2.15+Math.sin(a)*r);c.lineTo(1.1+Math.cos(a)*(r+0.35),-2.15+Math.sin(a)*(r+0.35));}
          c.stroke();c.globalAlpha=ga;}
        c.restore();
        c.save();c.translate(px+3.35*sn*u,py-3.35*cs*u);c.scale(u,u);   // over the head, upright
        if(awake){const s=backOut(Math.min(1,(lt-POP)/0.25));c.translate(0.2,-2.2);c.scale(s,s);c.fillStyle=Q.paper;c.beginPath();c.arc(0,0,0.85,0,TAU);c.fill();ink(c,0.12);icon(c,'bang',0,0,0.7,S);}
        else zzz(c,t,0.6,-1.6,1.3,S);
        c.restore();}}
    ];
    return out;},
  /* professional (offices, coworking, banks, hotels, airports): a 6 s story. At the desk someone types hard (a graph
     bubble), sips their coffee, then cheers at a big check mark. Two colleagues walk up, shake hands far too keenly, bow
     at the same moment and bonk heads (a red star, dizzy stars), laugh, and back away waving. A cool briefcase walker
     in shades crosses the front, stops to stare at the bonk ("!"), and hurries on. */
  pro(t){const lt=((t%PRO_L)+PRO_L)%PRO_L,s=lt<3.1?lt:lt<3.9?3.1:lt-0.8,wx=-13+26*s/5.2,fade=Math.min(1,s/0.35,(5.2-s)/0.35),stop=lt>=3.1&&lt<3.9;
    return [
      {x:-7.5,y:11.5,d:(c,P,U)=>proBoard(c,P,U,lt)},
      {x:-7.5,y:8,d:(c,P,U)=>proDesk(c,P,U,t,lt,setOf(PRO_NO))},
      {x:6,y:3,d:(c,P,U)=>proShake(c,P,U,t,lt,setOf(PRO_NO))},
      {x:wx,y:-9,d:(c,P,U)=>{const ga=c.globalAlpha;c.globalAlpha=ga*Math.max(0,fade);
        const bob=stop?0:-Math.abs(Math.sin(t*5))*0.3;   // a bouncy strut
        chibi(c,P,U,{mood:stop?'sad':'pro',tear:false,tie:true,tieSw:stop?0:Math.sin(t*10)*0.5,glasses:stop?undefined:'shades',color:CUR.P.mode==='red'?'white':'red',hair:'short',hc:1,prop:'briefcase',propK:1.4,ph:2.1,
          facing:stop?0:1,walk:stop?undefined:t*10,bob,lean:stop?0:-0.08+Math.sin(t*5)*0.05,arms:stop?0.03:0.06+Math.sin(t*10)*0.16,arms2:stop?0.07:0.12-Math.sin(t*10)*0.4,fx:stop?'sweat':undefined});
        c.save();c.translate(P.x,P.y);c.scale(U,U);c.save();c.translate(-1.9,-6.0);c.scale(1.3,1.3);proBubble(c,lt,3.15,3.9,0,0,'bang',setOf(PRO_NO),1);c.restore();c.restore();c.globalAlpha=ga;}}
    ];},
  /* coffee: the barista pulls a shot (the machine squeezes its eyes shut and hisses), DING, the barista ta-das,
     the aroma drifts over and wakes the laptop napper with a jolt, the cup slides down the counter, and the
     customer sips with closed eyes in bliss while hearts float up. One loop is 2/0.28 s (about 7 s). */
  coffee(t){
    const L=2/0.28,tt=((t%L)+L)%L,base=t-tt,out=[];
    const em=(x,y,z,dx,icon,s0,dur)=>{const e=tt-s0;if(e<0||e>=dur)return;const r=e>dur-0.22?(dur-e)/0.22:1,k=e<0.3?Math.max(0.35,backOut(e/0.3)):0.55+0.45*r;
      if(r>0.4)out.push(hpFade(EMOTE(x,y,{icon,z,dx:dx/k,k:k*1.3,top:1,ph:0.4-0.28*t}),r));};   // our own pop in and out: shrinks to 55% while it fades, never to a speck
    const CX=-4.5,CY=6,MX=-2.7,END=3.3;
    // the barista behind the counter
    const bxx=0.4,byy=9.4,pull=tt<2.6,ta=tt>=2.6&&tt<3.3,wave=tt>=3.3&&tt<4.8;
    const taHop=ta?Math.sin((tt-2.6)/0.7*Math.PI)*1.1:0;
    out.push(CH(bxx,byy,{mood:pull?'focus':ta||wave?'happy':'chill',set:'coffee',color:'red',hair:'bun',facing:pull?-1:1,hand:pull?-1:1,
      arms:pull?0.42+Math.sin(tt*9)*0.04:ta?1:wave?0.82+Math.sin(tt*11)*0.18:-0.15+Math.sin(tt*3)*0.12,
      arms2:pull?0.3:ta?1:wave?0.1:-0.15-Math.sin(tt*3)*0.12,hop:taHop,bob:pull?step(tt,5)*0.6:0,
      fx:pull&&tt>1.1?'sweat':ta?'sparkles':tt>4.8?'notes':undefined,ph:0.2}));
    // the counter and its machine
    out.push({x:0,y:CY,d:(c,P,U,G,proj)=>cfCounter(c,U,proj,{x0:CX,x1:4.5,y:CY,d:2.2,h:2.1,mx:MX,cx:END,tt})});
    // the customer: waits, gets the cup, sips with eyes closed, sets the empty cup down
    const has=tt>=3.8&&tt<6.6,sip=cfSm(4.1,4.6,tt)*(1-cfSm(6.1,6.5,tt)),gr=tt>=3.75&&tt<4.2;
    out.push(CH(7.4,3.0,{mood:has&&tt>4.4&&tt<6.4?'chill':has||tt>=6.6?'happy':'idle',set:'coffee',color:'cocoa',hair:'pony',hat:'beanie',facing:-1,
      prop:has?'cup':undefined,propK:2.2,steamW:0.3,arms:has?0.36+sip*0.4:tt>=3.55&&tt<3.8||tt>=6.55&&tt<6.75?0.5:0.06,arms2:0.06,
      hop:gr?Math.sin((tt-3.75)/0.45*Math.PI)*0.6:0,bob:has?Math.sin(tt*2.2)*0.05:step(tt,8)*0.5,lean:-sip*0.12,
      fx:sip>0.5?'hearts':undefined,ph:1.3}));
    em(7.4,3.0,5.8,1.5,'coffee',0.2,3.2);em(7.4,3.0,6.2,1.5,'heart',4.9,1.6);
    if(tt>=4.6&&tt<5.7)out.push({x:7.4,y:3.0,top:1,d:(c,P,U)=>ahhPuff(c,P.x-0.6*U,P.y-3.4*U,U,-1,(tt-4.6)/1.1)});   // the sip, then "ahh"
    // the laptop napper on a stool: zzz, then the aroma arrives with the DING and wakes them, then furious typing
    out.push({x:-8.5,y:-2.5,d:(c,P,U)=>cfPouf(c,P,U)});
    const wake=tt>=2.6&&tt<3.15,awake=tt>=2.6;
    out.push(CH(-8.5,-2.6,{mood:!awake?'sleepy':wake?'idle':'focus',set:'coffee',color:'white',hair:'short',hc:1,glasses:'round',sit:1,prop:'laptop',
      arms:awake&&!wake?-0.24+Math.sin(tt*31)*0.07:-0.3,arms2:awake&&!wake?-0.24+Math.cos(tt*29)*0.07:-0.3,
      lean:!awake?0.16+Math.sin(tt*1.6)*0.04:0,bob:!awake?Math.sin(tt*1.6)*0.06:0,
      hop:wake?Math.sin((tt-2.6)/0.55*Math.PI)*1.3:0,sq:wake?-0.12:0,
      fx:!awake?'zzz':tt>3.6?'sweat':undefined,ph:2.1}));
    em(-8.5,-2.6,5.0,1.5,'bang',2.62,1.1);
    if(awake&&!wake)out.push({x:-8.5,y:-2.6,top:1,d:(c,P,U)=>{const Q=CUR.P;   // keys flying off the laptop: frantic typing
      for(let j=0;j<2;j++){const k=((tt*2.6+j*0.5)%1),x=P.x+(j?1:-1)*(0.6+k*1.8)*U,y=P.y-(2.4+Math.sin(k*Math.PI)*2.0)*U,h=0.36*U*(k<0.75?1:(1-k)/0.25);if(h<0.1*U)continue;
        c.save();c.translate(x,y);c.rotate((j?1:-1)*k*2.5);c.fillStyle=Q.face;c.beginPath();rrect(c,-h,-h,h*2,h*2,h*0.35);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.1*U);c.stroke();
        c.fillStyle=Q.ink;c.fillRect(-h*0.45,-h*0.1,h*0.9,h*0.22);c.fillRect(-h*0.1,-h*0.45,h*0.22,h*0.6);c.restore();}}});   // a white key cap with a little letter on it
    out.push({x:-8.5,y:-2.6,top:1,d:(c,P,U,G,proj)=>cfAroma(c,U,proj,{a:[MX-1.3,CY+1.1],b:[-8.5,-2.6],za:3.6,zb:3.4,k:(tt-1.2)/1.4})});
    return out;},
  /* Walking the dog (8 s story). Left: a walker and their pup trot a path loop; the pup screeches to a stop at the
     red hydrant, sniffs (...), falls in love (heart), hops, and drags the walker on. Right: an owner on a bench plays
     fetch: a real throw (the pup runs, grabs the ball, brings it back, tosses it into the hand: heart), then a fake
     throw (the pup runs out, looks left and right, ?, spots the ball still in the hand, !, and races back). */
  dogwalk(t){
    const out=[],L=DW_L,lt=((t%8)+8)%8;
    /* -- the loop: moving for 6.5 s, stopped 1.5 s at the hydrant -- */
    const STOP=5,HOLD=1.5,MOVE=8-HOLD,DA=0.95,TH=Math.PI;
    const still=lt>=STOP&&lt<STOP+HOLD,age=lt-STOP,m=lt<STOP?lt:still?STOP:lt-HOLD;
    const tw=TH-DA+TAU*(m-STOP)/MOVE,td=tw+DA;
    const wx=L.cx+Math.cos(tw)*L.rx,wy=L.cy+Math.sin(tw)*L.ry;
    let dx=L.cx+Math.cos(td)*L.rx,dy=L.cy+Math.sin(td)*L.ry;
    const f=dx>=wx?1:-1,df=still?1:(-Math.sin(td)>=0?1:-1);
    const HYX=L.cx+Math.cos(TH)*L.rx+1.6,HYY=L.cy-3.4;  // the hydrant, by the loop's south-west bend
    if(still){const g=dwEase(age/0.3)*(1-dwEase((age-1.2)/0.3));      // the pup drags off the path to it
      dx+=(HYX-3.5-dx)*g;dy+=(HYY+0.3-dy)*g;if(age<0.9)dx+=Math.sin(t*22)*0.12;}   // sniff sniff
    out.push({x:L.cx,y:L.cy,g:1,d:(c,P,U,G,proj)=>dwPaws(c,proj,U,td)});
    const love=still&&age>=0.9,yank=still&&age<0.4?Math.sin(age/0.4*Math.PI):0,wa=still?0.46:0.3,wb=still?0:step(t,16);   // the walker gets yanked off their feet
    dwHand(f,wa,false,DW_H);const lx=DW_H[0],lz=DW_H[1]-wb+yank*0.9;
    out.push(CH(wx,wy,{mood:still?(age<0.9?'idle':'happy'):'happy',hat:'cap',hatC:'white',color:'red',prop:'leash',facing:f,arms:wa,arms2:still?0.75+Math.sin(t*13)*0.15:0.08+Math.sin(t*8)*0.1,
      walk:still?(yank>0?t*16:undefined):t*8,bob:wb,hop:yank*0.9,lean:still?f*(0.14+yank*0.3):0,fx:still&&age<0.9?'sweat':undefined,ph:0.3}));
    out.push(DOG(dx,dy,{k:1.3,facing:df,trot:still?0:1.2,wag:still?50:44,wagA:0.6,hop:love?hopOf(t,11,0,0.7):still?0:hopOf(t,8,0,0.2),
      sq:love?Math.sin(t*24)*0.1:0,leash:[wx,wy],lx,lz}));
    out.push({x:HYX,y:HYY,d:(c,P,U)=>dwHydrant(c,P,U)});
    out.push(dwPop(dx,dy,'dots',4.6,age,0.85),dwPop(dx,dy,'heart',4.6,age-0.9,0.75,1.7));
    /* -- fetch by the bench: a real throw, then a fake one, 4 s each -- */
    const BX=8.5,BY=6,HX=13.2,HY=2.4,LX=14.5,LY=-5.5,real=lt<4,p=(lt%4)/4,k=1.15;
    out.push({x:BX,y:BY+0.6,d:(c,P,U)=>dwBench(c,P,U)});
    let oa=0.2,om='happy';
    if(p<0.15)oa=0.2+0.8*dwEase(p/0.15);                             // wind up
    else if(p<0.28)oa=1-0.6*dwEase((p-0.15)/0.13);                    // and throw
    else if(!real&&p>=0.36&&p<0.66)oa=1.0+Math.sin(lt*14)*0.05;      // "it's right here!" held up high
    else oa=real&&p>0.8&&p<0.9?0.2+0.5*((p-0.8)/0.1):real&&p>=0.9?0.7-0.5*((p-0.9)/0.1):0.4-Math.min(0.2,(p-0.28)*0.6);
    if(!real&&p>=0.15)om=p<0.8?'fun':'happy';
    out.push(CH(BX,BY,{sit:1,mood:om,facing:1,hair:'pony',hc:0,color:'mint',arms:oa,arms2:0.05,ph:1.7,bob:Math.sin(t*2)*0.04}));
    /* the pup */
    const lerp=(a,b,s)=>a+(b-a)*s;
    let px=HX,py=HY,pf=-1,trot=0,hop=hopOf(t,9,0.5,0.35),wag=46;
    const MX=lerp(HX,LX,0.55),MY=lerp(HY,LY,0.55);
    if(real){
      if(p>=0.18&&p<0.44){const s=dwEase((p-0.18)/0.26);px=lerp(HX,LX,s);py=lerp(HY,LY,s);pf=1;trot=1.8;hop=0;}
      else if(p>=0.44&&p<0.5){px=LX;py=LY;pf=1;hop=hopOf(t,12,0,0.25);}
      else if(p>=0.5&&p<0.8){const s=dwEase((p-0.5)/0.3);px=lerp(LX,HX,s);py=lerp(LY,HY,s);trot=1.6;hop=0;}
      else if(p>=0.8){hop=hopOf(t,10,0,0.5);wag=34;}
    }else{
      if(p>=0.18&&p<0.36){const s=dwEase((p-0.18)/0.18);px=lerp(HX,MX,s);py=lerp(HY,MY,s);pf=1;trot=1.8;hop=0;}
      else if(p>=0.36&&p<0.64){px=MX;py=MY;pf=((lt*3.2)|0)%2?-1:1;hop=0;wag=6;}
      else if(p>=0.64&&p<0.82){const s=dwEase((p-0.64)/0.18);px=lerp(MX,HX,s);py=lerp(MY,HY,s);trot=1.8;hop=0;}
      else if(p>=0.82){hop=hopOf(t,10,0,0.5);wag=34;}
    }
    const po={facing:pf,trot,wag,wagA:0.6,hop,k,ph:1.3,color:'white'};   // a white pup (red ears and spots in the red palette)
    out.push({x:px,y:py,d:(c,P,U)=>dog(c,P,U,po)});
    /* the ball */
    dwHand(1,oa,true,DW_H);const bhx=DW_H[0],bhz=DW_H[1]-0.34;
    const mouth=(x,y,f,h)=>({x,y:y-0.05,d:(c,P,U)=>dwBall(c,P,U,(1.45*k-0.3+h*k),f*1.8*k,false)});
    if(real&&p>=0.15&&p<0.44){const s=Math.min(1,(p-0.15)/0.27),
        z=s<1?lerp(bhz,0,s)+Math.sin(s*Math.PI)*6.5:Math.sin(Math.min(1,(p-0.42)/0.02)*Math.PI)*0.8;
      out.push({x:lerp(BX,LX,s),y:lerp(BY,LY,s),d:(c,P,U)=>dwBall(c,P,U,Math.max(0,z),lerp(bhx,0,s),true)});
      if(s<1)for(let j=1;j<=3;j++){const s2=Math.max(0,s-j*0.05),z2=lerp(bhz,0,s2)+Math.sin(s2*Math.PI)*6.5;   // a short arc trail behind the ball
        out.push({x:lerp(BX,LX,s2),y:lerp(BY,LY,s2),top:1,d:(c,P,U)=>{const Q=CUR.P,ga=c.globalAlpha;c.globalAlpha=ga*(0.55-j*0.14);c.fillStyle=Q.mode==='red'?Q.pop:col('a2');
          c.beginPath();c.arc(P.x+lerp(bhx,0,s2)*U,P.y-(z2+0.5)*U,(0.42-j*0.08)*U,0,TAU);c.fill();c.globalAlpha=ga;}});}}
    else if(real&&p>=0.44&&p<0.8)out.push(mouth(px,py,pf,hop));
    else if(real&&p>=0.8&&p<0.88){const s=(p-0.8)/0.08,z=lerp(1.45*k-0.3+hop*k,bhz,s)+Math.sin(s*Math.PI)*3;
      out.push({x:lerp(px,BX,s),y:lerp(py,BY,s)-0.05,d:(c,P,U)=>dwBall(c,P,U,z,lerp(-1.8*k,bhx,s),true)});}
    else out.push({x:BX,y:BY-0.05,d:(c,P,U)=>dwBall(c,P,U,bhz,bhx,false)});
    /* the pup's bubbles */
    if(real)out.push(dwPop(HX,HY,'heart',3.6,p<0.5?-1:(p-0.86)*4,0.55));
    else out.push(dwPop(MX,MY,'ask',3.6,(p-0.38)*4,0.6),dwPop(MX,MY,'bang',3.6,(p-0.57)*4,0.5),dwPop(HX,HY,'heart',3.6,(p-0.86)*4,0.55));
    return out;},
  /* Gym time, a 6 s loop. A runner on a treadmill that keeps speeding up until it flings them back (bang!), then
     calms down; a lifter whose third curl stalls (shaking, sweat flying) and then wins (dumbbell up, bolt); a
     jumping-jacks pair, the kid always a beat late; a muscle-head cycling poses (biceps pump, sparkles, a kissed
     bicep); and a yogi "meditating" mid-air, fast asleep. */
  gym(t){
    const L=6,p=(((t%L)+L)%L)/L,rm=CUR.P.mode==='red',out=[];
    // the treadmill and its runner (back middle), facing the console in the west
    const tx=-1.5,ty=9,pk=Math.cos(TAU*(p-0.75)),lvl=(pk+1)/2,ph=15*t+9*L/TAU*Math.sin(TAU*(p-0.75)),
      fl=Math.max(0,pk-0.6)/0.4,slide=fl*fl*2.6,rx=tx+0.9+slide,flung=fl>0.25,down=fl>0.7;   // flung off, tumbling back onto their bottom
    out.push({x:tx,y:ty,g:1,d:(c,P,U,G,proj)=>treadDeck(c,U,proj,tx,ty,(ph*0.16)%6)},
      {x:tx-TM_L,y:ty,d:(c,P,U,G,proj)=>treadConsole(c,U,proj,tx,ty,lvl,t)},
      CH(rx,ty,{z:down?0.05:0.5,facing:-1,walk:down?undefined:ph,sit:down,bob:down?0:-Math.abs(Math.sin(ph))*0.28,hair:'pony',hc:0,color:rm?'white':'a2',
        mood:down?'dizzy':flung?'sad':lvl>0.55?'focus':'happy',tear:false,lean:down?0.18:flung?0.6*fl:-0.05-lvl*0.12,
        arms:flung?0.85+Math.sin(t*31)*0.15:0.22+Math.sin(ph)*0.2,arms2:flung?0.85-Math.sin(t*31)*0.15:0.22-Math.sin(ph)*0.2,
        fx:down?'dizzy':lvl>0.45?'sweat':undefined,ph:0.3}));
    if(p>0.66&&p<0.88)out.push(EMOTE(rx,ty-0.05,{icon:'bang',z:6.4,ph:Math.max(0.002,(p-0.66)/0.22*0.8)-t*0.28}));
    // the lifter (front left): two curls, a third that stalls, then the win
    const p2=(p+0.4)%1,cx=-6,cy=-6,q=Math.min(3,p2/0.66*3),r=Math.floor(q),f=q-r,win=p2>=0.66;
    let curl,shake=0;
    if(r<2)curl=Math.sin(Math.PI*f);
    else if(f<0.35)curl=0.55*easeIO(f/0.35);
    else if(f<0.8){curl=0.55+Math.sin(t*38)*0.06;shake=Math.sin(t*45)*0.08;}
    else curl=0.55+0.45*easeIO((f-0.8)/0.2);
    const cel=win?easeIO((p2-0.66)/0.05)*(1-easeIO((p2-0.95)/0.05)):0;
    out.push(CH(cx,cy,{prop:'dumbbell',propK:1.25,hand:1,hat:'band',hc:1,color:rm?'grey2':'a1',mood:win?'happy':'focus',
      arms:win?0.06+cel*0.94:0.06+curl*0.56,arms2:win?0.07+cel*0.9:0.07,lean:shake,   // the curl tops out at shoulder height
      hop:win?Math.abs(Math.sin((p2-0.66)*L*7))*0.55*cel:0,sq:win?0:curl>0.5&&r===2?0.06:0,fx:'sweat',ph:1.1}));
    if(r===2&&f>0.3&&!win){out.push(SWEAT(cx,cy-0.05,{z:4.4,dx:-1.7,ph:0.2}),SWEAT(cx,cy-0.05,{z:4.9,dx:1.9,ph:0.55}));}
    if(win)out.push(EMOTE(cx,cy-0.05,{icon:'bolt',z:6.6,dx:1.5,ph:Math.max(0.002,Math.min(0.8,(p2-0.66)/0.34*0.8))-t*0.28}));
    // jumping jacks (front right): 8 a loop
    {const j=0.5-0.5*Math.cos(TAU*8*p);
      out.push(CH(7.5,-5,{mood:'fun',hair:'bun',hc:2,color:rm?'white':'a2',arms:0.06+j*0.94,walk:j*Math.PI/2,hop:Math.abs(Math.sin(TAU*8*p))*0.6,ph:2}));}
    // the muscle-head (back right): four poses a loop, each landing with a squash and a pump
    const n=Math.floor(p*4),g=p*4-n,pump=Math.exp(-g*5),fx=n===3?'hearts':'sparkles';
    const po=n===1?{f:1,fl:1,a2:-0.35,lean:0.08}:n===3?{f:1,fl:1,a2:0.12,lean:0.14}:{f:0,fl:3,a2:undefined,lean:0};
    out.push({x:9,y:9.5,d:(c,P,U)=>flexer(c,P,U,{k:1.12,mood:n===3?'happy':'fun',glasses:n===3?undefined:'shades',hair:'short',hc:1,hat:'band',color:'red',
      sq:0.16*pump,bob:0.25*pump,fx:n===3?undefined:fx,ph:0.6,facing:po.f,arms2:po.a2,lean:po.lean},po.fl,pump)});
    if(n===3)out.push(HEARTS(9,9.5,{z:7.2,n:3,k:1.5,top:1}));   // the bicep kiss: big red hearts
    // the yogi (back left): cross-legged on a mat, floating, asleep
    const yh=0.4+0.15*Math.sin(TAU*p);
    out.push({x:-13,y:8,g:1,d:(c,P,U,G,proj)=>{const a=proj(-15.4,7.0),b=proj(-10.6,7.0),d=proj(-10.6,9.0),e=proj(-15.4,9.0),Q=CUR.P;
        glow(c,false);c.fillStyle=Q.mode==='red'?Q.red:col('a2');c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(d.x,d.y);c.lineTo(e.x,e.y);c.closePath();c.fill();ink(c,Math.max(1,0.12*U));
        const s=1/(1+yh*0.5);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.1*U,1.5*U*s,0.42*U*s,0,0,TAU);c.fill();}},   // her shadow on the mat: she floats just above it
      CH(-13,8,{sit:1,cross:1,mood:'sleepy',hair:'bun',hc:3,color:'white',arms:-0.05,arms2:-0.05,hop:yh,fx:'zzz',ph:3.3}),   // meditating... asleep, floating
      SPARKS(-13,8,{z:1.2,n:3,r:1.8,k:1.2}));
    return out;
  },
  /* park (parks, trails, nature), a 4.8 s story: a walker and their pup stroll a loop along the front; behind them a
     frisbee flies, a second pup races under it, leaps and catches it (a star), the catcher cheers and the pup trots the
     frisbee back for a heart. Trees stand at the edges so nobody is hidden. */
  park(t){const L=4.8,lt=((t%L)+L)%L,a=t*0.32,out=[{x:-15,y:9,d:(c,P,U)=>kTree(c,P,U,t)},{x:15,y:10,d:(c,P,U)=>kTree(c,P,U,t,1.1)},{x:16,y:-5,d:(c,P,U)=>kTree(c,P,U,t,0.9)},{x:-16,y:-4,d:(c,P,U)=>kTree(c,P,U,t,0.85)}];
    const wx=Math.cos(a)*9,wy=Math.sin(a)*2.2-7,f=-Math.sin(a)>=0?1:-1,dx=Math.cos(a+0.55)*9,dy=Math.sin(a+0.55)*2.2-7,df=-Math.sin(a+0.55)>=0?1:-1;
    dwHand(f,0.3,false,DW_H);const lx=DW_H[0],lz=DW_H[1]-step(t,16);
    out.push(CH(wx,wy,{prop:'leash',facing:f,walk:t*8,bob:step(t,16),mood:'happy',hat:'cap',hatC:'a2',color:'red',ph:0.3}),
      DOG(dx,dy,{k:1.15,facing:df,trot:1.2,wag:44,wagA:0.6,hop:hopOf(t,8,0,0.2),leash:[wx,wy],lx,lz}));
    // the frisbee game
    const AX=-9,AY=5,BX=9.5,BY=5.5,CX=5,CY=5.2,throwing=lt<0.45,flying=lt>=0.45&&lt<1.9,caught=lt>=1.9,back=lt>=2.4&&lt<4.3;
    out.push(CH(AX,AY,{facing:1,hand:1,mood:lt>=4.2?'happy':'fun',arms:throwing?-0.2+lt*2:flying&&lt<0.7?0.7:lt>=4.2?0.5:0.15,arms2:0.1,lean:throwing?0.1:0,
      hair:'bun',hc:0,color:'a2',emote:lt>=4.0?'heart':undefined,ph:lt>=4?(lt-4)*0.28-t*0.28+0.05:1.1}));
    out.push(CH(BX,BY,{facing:-1,mood:caught&&lt<3.2?'party':'happy',arms:caught&&lt<3.2?0.95:0.2,arms2:caught&&lt<3.2?0.95:0.2,hop:caught&&lt<3.2?hopOf(t,8,0,0.5):0,hair:'short',hc:1,color:'white',ph:2.3}));
    let px,py,pf=1,trot=1.6,hop=0;
    if(lt<0.45){px=AX+3;py=AY-0.6;trot=0;hop=hopOf(t,9,0,0.3);}
    else if(lt<1.6){const k=easeIO((lt-0.45)/1.15);px=sLerp(AX+3,CX,k);py=sLerp(AY-0.6,CY,k);}
    else if(lt<2.4){px=CX;py=CY;trot=0;hop=lt<2.05?Math.sin((lt-1.6)/0.45*Math.PI)*2.4:0;}
    else if(lt<4.3){const k=easeIO((lt-2.4)/1.9);px=sLerp(CX,AX+3,k);py=sLerp(CY,AY-0.6,k);pf=-1;}
    else{px=AX+3;py=AY-0.6;pf=-1;trot=0;hop=hopOf(t,9,0,0.3);}
    const po={k:1.05,facing:pf,trot,wag:46,wagA:0.6,hop,color:'white',ph:0.9};
    out.push({x:px,y:py,d:(c,P,U)=>{dog(c,P,U,po);
      if(caught&&lt<4.4){const u=U*po.k,Q=CUR.P;c.save();c.translate(P.x+pf*2.05*u,P.y-(1.55+hop)*u);c.scale(u,u);c.rotate(pf*0.3);   // the frisbee in its mouth
        c.fillStyle=Q.mode==='red'?Q.red:col('a2');c.beginPath();c.ellipse(0,0,0.7,0.26,0,0,TAU);c.fill();ink(c,0.1);c.strokeStyle=Q.face;c.lineWidth=0.08;c.beginPath();c.ellipse(0,0,0.42,0.14,0,0,TAU);c.stroke();c.restore();}}});
    if(flying)out.push({x:CX,y:CY,top:1,d:(c,P,U,G,proj)=>{const A=proj(AX+0.8,AY),k=(lt-0.45)/1.45,Q=CUR.P,x=sLerp(A.x,P.x+2*U,k),y=sLerp(A.y-3.4*U,P.y-4.9*U,k)-Math.sin(k*Math.PI)*3*U;
      c.save();c.translate(x,y);c.scale(U,U);c.rotate(Math.sin(t*20)*0.1);c.fillStyle=Q.mode==='red'?Q.red:col('a2');c.beginPath();c.ellipse(0,0,0.8,0.3,0,0,TAU);c.fill();ink(c,0.1);
      c.strokeStyle=Q.face;c.lineWidth=0.08;c.beginPath();c.ellipse(0,0,0.48,0.16,0,0,TAU);c.stroke();c.restore();
      c.strokeStyle=Q.light?Q.ink:'#FFFFFF';c.lineWidth=Math.max(1,0.1*U);c.lineCap='round';c.beginPath();for(let i=1;i<=3;i++){c.moveTo(x-(1.1+i*0.25)*U,y+(i-2)*0.25*U);c.lineTo(x-(1.9+i*0.35)*U,y+(i-2)*0.3*U);}c.stroke();}});
    if(lt>=1.9&&lt<2.5)out.push({x:CX,y:CY,top:1,d:(c,P,U)=>popStar(c,P.x+2.4*U,P.y-5.2*U,U,(lt-1.9)/0.6,0.8)});
    return out;},
  sports(t,s){return (SPORT[s&&s.g]||SPORT.basketball)(t);},
  /* concert (concerts, music venues): a band on a solid stage under sweeping spot beams, speakers thumping, notes rising;
     the crowd jumps in a wave that runs left to right on the beat, two fans hold up glowing phones. */
  concert(t){const bt=t*2,bi=Math.floor(bt),kick=(1-(bt-bi))*(1-(bt-bi)),out=[
      {x:0,y:12,g:1,d:(c,P,U,G,proj)=>{const Q=CUR.P,S=setOf(),op=c.globalCompositeOperation;if(!Q.light)c.globalCompositeOperation='lighter';   // the beams fall on the floor, behind the crowd
        for(let i=0;i<2;i++){const s=i?1:-1,sx=P.x+s*8*U,sy=P.y-11*U,a=t*1.4+i*1.7+(bi%2)*0.3,tx=P.x+Math.sin(a)*7*U;
          beam(c,sx,sy,tx,P.y+4.5*U,2.0*U,i?S.a2:S.a1,Q.light?0.16:0.3);}c.globalCompositeOperation=op;}},
      {x:0,y:10.5,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,-8,10.5,8,14.5,1.6,Q.red3,Q.light?'#D6D8DE':Q.grey,{stripe:Q.red});
        for(let i=0;i<5;i++){const p=vbAt(0.1+i*0.2,0.9,U);c.fillStyle=(i+bi)%2?Q.face:setOf().a2;c.beginPath();c.arc(p[0],p[1],0.24*U,0,TAU);c.fill();}}},
      {x:-10.5,y:13,d:(c,P,U)=>partySpeaker(c,P,U,t%8)},{x:10.5,y:13,d:(c,P,U)=>partySpeaker(c,P,U,t%8)},
      CH(0,12.6,{z:1.6,prop:'mic',hand:1,mood:'party',arms2:bi%4<2?0.95:0.3,hop:hopOf(t,TAU,0,0.35),hat:'top',ph:0.4}),
      CH(-5,13,{z:1.6,prop:'guitar',mood:'fun',lean:Math.sin(t*Math.PI)*0.12,bob:kick*0.2,hair:'pony',color:'a2',ph:1.3}),
      CH(5,13,{z:1.6,prop:'guitar',mood:'chill',glasses:'shades',bob:kick*0.2,lean:-Math.sin(t*Math.PI)*0.1,color:'white',ph:2.4}),
      NOTES(0,12.6,{z:8,n:3,k:1.3})];
    for(let j=0;j<5;j++){const x=(j-2)*5,y=-1-(j%2)*2.2,w=Math.max(0,Math.sin(t*TAU*0.5-j*0.8)),phone=j===1||j===3;   // the wave runs left to right
      out.push(CH(x,y,{mood:w>0.5?'party':'happy',hop:w*1.1,arms:phone?0.95:0.95+Math.sin(t*8+j)*0.05,arms2:phone?0.3+w*0.4:w>0.3?0.95:0.4,
        prop:phone?'phone':undefined,hat:j===2?'party':undefined,glasses:j===4?'shades':undefined,color:['a1','white','red','a2'][j%4],ph:j*0.9}));
      if(phone)out.push({x,y,top:1,d:(c,P,U)=>{const Q=CUR.P,ga=c.globalAlpha,hx=P.x+(1.55)*U,hy=P.y-(4.1+w*1.1)*U;c.globalAlpha=ga*(0.35+0.2*Math.sin(t*5+j));   // the phone's glow
        c.fillStyle=Q.light?Q.acc.amber:'#FFFFFF';c.beginPath();c.arc(hx,hy,0.75*U,0,TAU);c.fill();c.globalAlpha=ga;}});}
    return out;},
  /* stage (comedy clubs, theatres), 4 s: the comedian works the room, the punchline lands (a star), a laugh wave runs
     along the row ("HA" bubbles, heads back, ^^), one guy gets it a beat late and laughs alone, and a heart flies up
     to the stage as the comedian bows. */
  stage(t){const L=4,lt=((t%L)+L)%L,punch=lt>=2.2&&lt<3.6,bow=lt>=3.2&&lt<3.9,out=[
      {x:0,y:9,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,-7,9,7,12.5,1.4,Q.red3,Q.light?'#D6D8DE':Q.grey,{stripe:Q.face});
        const L0=proj(-7,12.5),R0=proj(7,12.5),h=8.5*U,lw=Math.max(1,0.13*U);   // the curtains and their valance
        for(let s=0;s<2;s++){const p=s?R0:L0,dir=s?-1:1,sw=Math.sin(t*1.3+s)*0.15*U;c.fillStyle=Q.red;c.beginPath();c.moveTo(p.x,p.y-1.4*U);c.lineTo(p.x,p.y-h);
          c.lineTo(p.x+dir*3.2*U,p.y-h);c.quadraticCurveTo(p.x+dir*1.6*U+sw,p.y-h*0.55,p.x+dir*1.2*U+sw,p.y-1.4*U);c.closePath();c.fill();ink(c,lw);
          c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=lw;c.beginPath();c.moveTo(p.x+dir*0.8*U,p.y-h);c.lineTo(p.x+dir*0.6*U,p.y-1.6*U);c.moveTo(p.x+dir*1.7*U,p.y-h);c.quadraticCurveTo(p.x+dir*1.1*U,p.y-h*0.5,p.x+dir*1.0*U,p.y-1.6*U);c.stroke();}
        c.fillStyle=Q.red;c.beginPath();c.moveTo(L0.x,L0.y-h);c.lineTo(R0.x,R0.y-h);c.lineTo(R0.x,R0.y-h+1.2*U);for(let i=8;i>=0;i--){const k=i/8;c.quadraticCurveTo(L0.x+(R0.x-L0.x)*(k+0.0625),L0.y+(R0.y-L0.y)*(k+0.0625)-h+1.9*U,L0.x+(R0.x-L0.x)*k,L0.y+(R0.y-L0.y)*k-h+1.2*U);}
        c.closePath();c.fill();ink(c,lw);
        const sp=proj(0,10.6);beam(c,sp.x,sp.y-h,sp.x,sp.y-1.4*U,1.9*U,Q.light?Q.acc.amber:'#FFFFFF',Q.light?0.18:0.12);}},
      CH(0,10.6,{z:1.4,prop:'mic',hand:1,mood:punch?'fun':'happy',arms2:bow?0.07:punch?0.85:0.35+Math.sin(t*5)*0.25,lean:bow?0.4*Math.sin((lt-3.2)/0.7*Math.PI):Math.sin(t*2)*0.05,
        walk:!punch?t*4:undefined,bob:!punch?step(t,8)*0.5:0,glasses:'round',color:'red',ph:0.4})];
    if(lt>=2.2&&lt<3.0)out.push(EMOTE(0,10.6,{icon:'star',z:7.6,dx:1.3,top:1,ph:(lt-2.2)/0.8*0.75-t*0.28}));
    for(let j=0;j<5;j++){const late=j===4,st=late?3.25:2.3+j*0.12,en=late?3.95:3.3,lg=lt>=st&&lt<en?Math.min(1,(lt-st)*5)*Math.min(1,(en-lt)*5):0,x=(j-2)*4.8,y=-1-(j%2)*1.6;
      out.push(CH(x,y,{sit:1,mood:lg>0.2?'party':late&&punch?'quiet':'idle',bob:-Math.abs(Math.sin(t*16+j))*0.18*lg,lean:-0.2*lg+Math.sin(t*12+j)*0.06*lg,
        arms:lg>0.2?0.55+Math.sin(t*18+j)*0.25:0.07,arms2:lg>0.2?0.55-Math.sin(t*18+j)*0.25:0.07,fx:late&&punch&&lt<3.25?'sweat':undefined,color:['a1','white','a2','red','white'][j],hc:j,ph:j*0.8}));
      if(lg>0.3)out.push({x,y,top:1,d:(c,P,U)=>{const Q=CUR.P,k=((lt-st)*1.6+j*0.3)%1,s=(k<0.15?backOut(k/0.15):1)*U*0.9;if(k>0.85)return;   // HA!
        c.save();c.translate(P.x+(j%2?1.4:-1.4)*U,P.y-(4.6+k*1.2)*U);c.scale(s,s);c.fillStyle=Q.paper;c.beginPath();rrect(c,-1.0,-0.6,2.0,1.2,0.5);c.fill();ink(c,0.12);
        c.fillStyle=Q.red;c.font='900 0.8px system-ui,Segoe UI,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('HA',0,0.04);c.restore();}});}
    if(lt>=3.2&&lt<3.85)out.push({x:0,y:4,top:1,d:(c,P,U,G,proj)=>{const Q=CUR.P,A=proj(-2.4,-1),B=proj(0.8,10.3),k=(lt-3.2)/0.65,x=sLerp(A.x,B.x,k),y=sLerp(A.y-3*U,B.y-2.2*U,k)-Math.sin(k*Math.PI)*4*U;   // a heart thrown to the stage
      c.fillStyle=Q.red;c.beginPath();heartPath(c,x,y,0.6*U);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.1*U);c.stroke();}});
    return out;},
  /* movies (cinemas), 7 s: a little red car bounces along the screen... a ghost pops out (the screen flashes), the
     whole row jumps out of their seats, popcorn explodes upward, one hides behind her hands, then they all laugh. */
  movies(t){const L=7,lt=((t%L)+L)%L,scare=lt>=4&&lt<4.9,after=lt>=4.9&&lt<6.2,out=[
      {x:0,y:13,d:(c,P,U)=>{const Q=CUR.P,w=12*U,h=6*U,x0=P.x-w/2,y0=P.y-h-1.4*U,lw=Math.max(1,0.14*U);glow(c,false);
        c.strokeStyle=Q.grey;c.lineWidth=Math.max(1,0.3*U);c.beginPath();c.moveTo(x0+1.5*U,P.y);c.lineTo(x0+1.5*U,y0+h);c.moveTo(x0+w-1.5*U,P.y);c.lineTo(x0+w-1.5*U,y0+h);c.stroke();
        glow(c,true);c.fillStyle=Q.face;c.beginPath();rrect(c,x0-0.4*U,y0-0.4*U,w+0.8*U,h+0.8*U,0.4*U);c.fill();glow(c,false);ink(c,lw);
        c.save();c.beginPath();rrect(c,x0,y0,w,h,0.2*U);c.clip();c.fillStyle=scare&&Math.floor(lt*10)%2?Q.red3:'#1C2340';c.fillRect(x0,y0,w,h);
        c.fillStyle=Q.mode==='red'?Q.red3:'#2E3A66';c.beginPath();c.ellipse(x0+w*0.3,y0+h*1.05,w*0.42,h*0.42,0,0,TAU);c.ellipse(x0+w*0.85,y0+h*1.1,w*0.35,h*0.4,0,0,TAU);c.fill();
        c.fillStyle='#FFFFFF';for(let i=0;i<5;i++){c.beginPath();c.arc(x0+((i*0.23+0.1)%1)*w,y0+(0.12+(i%3)*0.1)*h,0.12*U,0,TAU);c.fill();}   // stars
        const cx=x0+((lt/4)%1.2)*w-0.1*w,cy=y0+h*0.72-Math.abs(Math.sin(lt*7))*0.35*U;   // the little red car
        if(!scare&&lt<4.9){c.save();c.translate(cx,cy);c.scale(U*0.55,U*0.55);c.fillStyle=Q.red;c.beginPath();rrect(c,-2,-1.4,4,1.1,0.4);c.fill();c.beginPath();rrect(c,-1.1,-2.2,2.0,1.0,0.35);c.fill();
          c.fillStyle='#FFFFFF';c.fillRect(-0.8,-2.0,0.6,0.6);c.fillRect(0.0,-2.0,0.6,0.6);c.fillStyle=Q.feat;c.beginPath();c.arc(-1.2,-0.3,0.45,0,TAU);c.arc(1.2,-0.3,0.45,0,TAU);c.fill();c.restore();}
        if(scare){const k=Math.min(1,(lt-4)/0.2),s=backOut(k)*U*1.6;c.save();c.translate(P.x,y0+h*0.58);c.scale(s,s);c.rotate(Math.sin(lt*30)*0.05);   // BOO: a ghost
          c.fillStyle='#FFFFFF';c.beginPath();c.moveTo(-1.3,1.4);c.lineTo(-1.3,-0.3);c.arc(0,-0.3,1.3,Math.PI,0);c.lineTo(1.3,1.4);for(let i=0;i<4;i++)c.quadraticCurveTo(1.3-i*0.65-0.33,1.0,1.3-(i+1)*0.65,1.4);c.closePath();c.fill();
          c.fillStyle=Q.feat;c.beginPath();c.ellipse(-0.45,-0.35,0.22,0.32,0,0,TAU);c.ellipse(0.45,-0.35,0.22,0.32,0,0,TAU);c.ellipse(0,0.45,0.32,0.4,0,0,TAU);c.fill();c.restore();}
        c.restore();}},
      {x:0,y:4,g:1,d:(c,P,U,G)=>{const Q=CUR.P,g=G(9),ga=c.globalAlpha;c.globalAlpha=ga*(scare?(Q.light?0.22:0.2):0.06)*(0.8+0.2*Math.sin(t*9));
        c.fillStyle=scare?Q.red:Q.light?Q.acc.sky:'#FFFFFF';c.beginPath();c.ellipse(P.x,P.y,g.rx,g.ry,0,0,TAU);c.fill();c.globalAlpha=ga;}}];
    for(let j=0;j<5;j++){const x=(j-2)*4.8,y=1.5-(j%2)*1.6,hide=j===3&&scare,jp=scare&&!hide?Math.max(0,Math.sin(Math.min(1,(lt-4)/0.55)*Math.PI))*2.2:0;
      out.push(CH(x,y,{sit:!scare||hide,mood:hide?'hush':scare?'sad':after?(j%2?'party':'happy'):j===3?'chill':'idle',tear:false,hop:jp,prop:j%3===1&&!scare?'popcorn':undefined,
        arms:hide?0.62:scare?1:j%3===1?undefined:-0.15,arms2:hide?0.62:scare?1:undefined,sq:hide?0.12:0,fx:scare&&j%2?'sweat':undefined,bob:after?-Math.abs(Math.sin(t*15+j))*0.15:Math.sin(t*1.3+j)*0.04,
        color:['a1','white','a2','red','white'][j],hc:j,ph:j*0.8}));
      if(scare&&j%3===1)out.push({x,y,top:1,d:(c,P,U)=>{const Q=CUR.P,e=(lt-4)/0.9;   // the popcorn explodes upward
        for(let i=0;i<9;i++){const a=-Math.PI/2+(i-4)*0.32,v=(5+(i%3))*U,px=P.x+Math.cos(a)*v*e*1.1,py=P.y-(2.6+jp)*U+Math.sin(a)*v*e+9*U*e*e,r=0.32*U*(e>0.8?(1-e)/0.2:1);if(r<0.05*U)continue;
          c.fillStyle=Q.face;c.beginPath();c.arc(px,py,r,0,TAU);c.arc(px+r*0.6,py-r*0.4,r*0.7,0,TAU);c.fill();c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.07*U);c.stroke();}}});}
    if(scare)out.push(EMOTE(-4.8,-0.1,{icon:'bang',z:6.4,top:1,ph:(lt-4)/0.9*0.75-t*0.28}));
    return out;},
  /* fastfood (burgers, drive-thrus): a red kiosk with a big burger sign that bounces on every order; a car rolls up,
     the server waves, the car drives off happy; a kid at a table chomps a burger in three big bites, crumbs fly, ^^ and a heart. */
  fastfood(t){const L=8,lt=((t%L)+L)%L,stopX=-1.2,cx=lt<3?-15+(stopX+15)*easeIO(lt/3):lt<5?stopX:stopX+17*Math.pow((lt-5)/3,2),at=lt>=3&&lt<5,out=[
      {x:0,y:4.5,g:1,d:(c,P,U,G,proj)=>{const Q=CUR.P,a=proj(-16,4.5),b=proj(16,4.5);c.strokeStyle=Q.light?'rgba(43,45,54,.35)':'rgba(255,255,255,.3)';c.lineWidth=Math.max(1,0.18*U);
        DW_DASH[0]=0.8*U;DW_DASH[1]=0.9*U;c.setLineDash(DW_DASH);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.setLineDash(DW_NODASH);}},
      {x:-1,y:8,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,-5,8,3,11,5.0,Q.red,Q.light?'#D6D8DE':Q.grey,{stripe:Q.face});
        const p0=vbAt(0.3,2.5,U),p1=vbAt(0.8,4.3,U),w=p1[0]-p0[0],h=p0[1]-p1[1];c.fillStyle=Q.feat;c.beginPath();rrect(c,p0[0],p1[1],w,h,0.2*U);c.fill();ink(c,Math.max(1,0.12*U));
        c.save();c.beginPath();rrect(c,p0[0],p1[1],w,h,0.2*U);c.clip();chibi(c,{x:p0[0]+w/2,y:p0[1]+1.9*U},U,{k:0.9,mood:at?'happy':'idle',hat:'cap',hatC:'red',color:'white',arms:at?0.9+Math.sin(t*12)*0.1:0.07,ph:1.2});c.restore();
        c.strokeStyle=Q.face;c.lineWidth=Math.max(1,0.18*U);c.beginPath();rrect(c,p0[0],p1[1],w,h,0.2*U);c.stroke();ink(c,Math.max(1,0.08*U));
        const ding=lt>=3&&lt<3.6?Math.sin((lt-3)/0.6*Math.PI):0,r=vbAt(0.5,5.0,U),bb=Math.sin(t*3)*0.15*U-ding*1.4*U;c.save();c.translate(r[0],r[1]-2.4*U+bb);c.rotate(ding*0.25*Math.sin(lt*30));c.scale(1+ding*0.15,1+ding*0.15);
        c.fillStyle=Q.paper;c.beginPath();c.arc(0,0,2.0*U,0,TAU);c.fill();ink(c,Math.max(1,0.14*U));icon(c,'burger',0,0,1.9*U,setOf());c.restore();
        if(ding>0){c.save();c.translate(r[0]+2.4*U,r[1]-4.2*U+bb);c.scale(U,U);sparkles(c,t,0,0,4,1.4,setOf());c.restore();}}},
      {x:cx,y:4.5,d:(c,P,U)=>kCar(c,P,U,col('a1'),1,t,!at)},
      {x:wrap(lt*3.2-8,40)-6,y:5,d:(c,P,U)=>kCar(c,P,U,CUR.P.white,1,t,1)}];
    if(at)out.push(EMOTE(cx,4.5,{icon:'burger',z:5.2,top:1,ph:(lt-3)/2*0.75-t*0.28}));
    // the chomping kid at a little table
    const KX=8.5,KY=-3.5,bites=lt<1?0:lt<2?1:lt<3?2:lt<4.8?3:0,left=[1,0.68,0.4,0][bites],chomp=[1,2,3].some(b=>lt>=b&&lt<b+0.25),done=lt>=3&&lt<4.8;
    out.push({x:KX,y:KY+1.4,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,KX-1.8,KY+0.8,KX+1.8,KY+2.2,1.6,Q.grey,Q.paper);}},
      CH(KX,KY,{k:0.85,facing:0,mood:done?'happy':chomp?'party':'fun',arms:done?0.95:0.62,arms2:done?0.95:0.62,sq:chomp?0.1:0,hop:done?hopOf(t,8,0,0.4):0,hair:'pony',hc:0,color:'a2',
        emote:done?'heart':undefined,ph:done?(lt-3)*0.28-t*0.28+0.05:2.2}));
    if(left>0)out.push({x:KX,y:KY,top:1,d:(c,P,U)=>{const s=1.3*left*U;c.save();c.translate(P.x,P.y-3.1*U*0.85+(chomp?0.15*U:0));icon(c,'burger',0,0,s,setOf());c.restore();
      if(chomp){const Q=CUR.P,e=(lt%1)/0.25;c.fillStyle=Q.acc.amber;for(let i=0;i<5;i++){const a=-0.5+i*0.5,px=P.x+Math.cos(a)*(0.8+e*1.6)*U,py=P.y-2.6*U+Math.sin(a)*0.5*U+e*e*1.5*U;c.beginPath();c.arc(px,py,0.14*U,0,TAU);c.fill();}}}});   // crumbs
    return out;},
  /* grocery (supermarkets): three shelves of big, bold goods; shoppers push carts around the aisles; one cart clips a
     tower of cans that wobbles wildly ("!") and settles; a shopper finds the thing on the top shelf (a heart). */
  grocery(t){const out=[];
    for(let i=0;i<3;i++){const x=(i-1)*9;out.push({x,y:9,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,x-3.6,9,x+3.6,10.4,3.4,Q.light?'#FFFFFF':'#E9EAEE',Q.light?'#E9EAEE':Q.grey2);
      const cl=Q.mode==='red'?[Q.red,Q.red2,Q.red]:[Q.red,Q.acc.amber,Q.red];for(let r=0;r<3;r++){const a=vbAt(0,0.6+r*1.0,U),b=vbAt(1,0.6+r*1.0,U);c.strokeStyle=Q.grey;c.lineWidth=Math.max(1,0.12*U);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
        for(let k=0;k<3;k++){const p=vbAt(0.18+k*0.32,1.0+r*1.0,U);c.fillStyle=cl[(k+r+i)%3];c.beginPath();rrect(c,p[0]-0.75*U,p[1]-0.36*U,1.5*U,0.76*U,0.18*U);c.fill();ink(c,Math.max(1,0.08*U));
          c.fillStyle=Q.face;c.fillRect(p[0]-0.45*U,p[1]-0.1*U,0.9*U,0.2*U);}}}});}
    const L=6,lt=((t%L)+L)%L,bump=lt>=2.0&&lt<3.4?(lt-2.0):-1,wob=bump>=0?Math.sin(bump*14)*0.28*Math.exp(-bump*1.6):0;
    for(let i=0;i<2;i++){const s=t*0.12+i/2,[x,y]=along([[-12,4],[12,4],[12,-3],[-12,-3]],s*4),seg=Math.floor(s*4)%4,f=seg===0?1:seg===2?-1:i%2?1:-1;
      out.push({x:x+f*1.9,y,d:(c,P,U)=>kCart(c,P,U,f,t)},CH(x,y,{facing:f,walk:t*8+i,bob:step(t,14,i),hand:f,arms:0.32,arms2:0.32,mood:'happy',color:['a1','white'][i],ph:i*1.3}));}
    // the can tower and the shopper who clips it
    const TX=5,TY=-7,sx=lt<2?sLerp(-4,3,easeIO(lt/2)):lt<3.4?3:sLerp(3,-4,easeIO((lt-3.4)/2.6));
    out.push({x:TX,y:TY,d:(c,P,U)=>{const Q=CUR.P;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.15*U,2.2*U,0.5*U,0,0,TAU);c.fill();
      for(let r=0;r<4;r++){const n=4-r;for(let k=0;k<n;k++){const ox=(k-(n-1)/2)*1.05,oy=-r*1.15,sh=wob*(r+1)*0.9;c.save();c.translate(P.x+(ox+sh*r*0.4)*U,P.y+oy*U);c.rotate(wob*(r*0.3));
        c.fillStyle=Q.mode==='red'?Q.face:Q.acc.amber;c.beginPath();rrect(c,-0.48*U,-1.1*U,0.96*U,1.1*U,0.18*U);c.fill();ink(c,Math.max(1,0.08*U));c.fillStyle=Q.red;c.fillRect(-0.48*U,-0.75*U,0.96*U,0.4*U);c.restore();}}}},
      {x:sx+1.9,y:TY-0.4,d:(c,P,U)=>kCart(c,P,U,lt<3.4?1:-1,t)},
      CH(sx,TY-0.4,{facing:lt<3.4?1:-1,hand:lt<3.4?1:-1,walk:lt<2||lt>=3.4?t*8:undefined,bob:step(t,14),arms:0.32,arms2:bump>=0&&bump<0.9?0.95:0.32,mood:bump>=0&&bump<1.1?'sad':'happy',tear:false,
        fx:bump>=0&&bump<1.2?'sweat':undefined,hop:bump>=0&&bump<0.3?Math.sin(bump/0.3*Math.PI)*0.8:0,color:'red',hair:'bun',hc:2,ph:2.6}));
    if(bump>=0&&bump<1.1)out.push(EMOTE(sx,TY-0.4,{icon:'bang',z:5.6,dx:1.4,top:1,ph:bump/1.1*0.75-t*0.28}));
    const RL=5,rt=((t%RL)+RL)%RL,reach=rt<2.2,found=rt>=2.2&&rt<3.6;
    out.push(CH(-4.5,7.6,{facing:0,hand:1,arms:reach?0.95:found?0.95:0.07,arms2:found?0.95:0.07,hop:found?hopOf(t,9,0,0.5):0,mood:reach?'focus':found?'party':'happy',hat:'beanie',hatC:'red',color:'a2',fx:reach?'sweat':undefined,ph:3.3}));
    if(found)out.push(EMOTE(-4.5,7.6,{icon:'heart',z:5.6,top:1,ph:(rt-2.2)/1.4*0.75-t*0.28}));
    return out;},
  /* cars (car shows, dealerships, raceways): three cars in a showroom row (red, white, one accent), each on a turntable;
     a salesman in shades polishes the middle one until it sparkles... it honks BEEP, he jumps out of his skin, then laughs. */
  cars(t){const L=5,lt=((t%L)+L)%L,polish=lt<2.6,beep=lt>=2.6&&lt<3.3,laugh=lt>=3.3,shine=polish?lt/2.6:1,out=[];
    const CS=[[-10,8,()=>col('a1'),1],[0,8,()=>CUR.P.red,-1],[10,8,()=>CUR.P.white,-1]];
    CS.forEach(([x,y,cf,f],i)=>{out.push({x,y:y-0.1,g:1,d:(c,P,U,G)=>{const Q=CUR.P,g=G(3.6);c.fillStyle=Q.light?'#E6E7EC':'#1A1B22';c.beginPath();c.ellipse(P.x,P.y,g.rx,g.ry,0,0,TAU);c.fill();c.strokeStyle=Q.light?Q.grey:'#3A3C46';c.lineWidth=Math.max(1,0.14*U);c.stroke();}},
      {x,y,d:(c,P,U)=>{const hop=i===1&&beep?Math.abs(Math.sin((lt-2.6)*14))*0.4*U:0;kCar(c,{x:P.x,y:P.y-hop},U,cf(),f,t,0);}});});
    out.push(SPARKS(0,8,{z:2.5,n:Math.round(2+shine*5),r:3.2,top:1}));
    if(beep)out.push({x:0,y:8,top:1,d:(c,P,U)=>{const Q=CUR.P,k=(lt-2.6)/0.7,s=(k<0.2?backOut(k/0.2):k>0.8?0.55+0.45*(1-k)/0.2:1)*U*1.1;
      c.save();c.translate(P.x+3.4*U,P.y-4.6*U);c.scale(s,s);c.fillStyle=Q.paper;c.beginPath();rrect(c,-1.5,-0.65,3.0,1.3,0.55);c.fill();ink(c,0.12);
      c.fillStyle=Q.red;c.font='900 0.8px system-ui,Segoe UI,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('BEEP',0,0.04);c.restore();}});
    const jumpH=beep?Math.sin(Math.min(1,(lt-2.6)/0.45)*Math.PI)*1.8:0;
    out.push(CH(4.6,4.6,{facing:-1,hand:-1,arms:polish?0.42+Math.sin(t*10)*0.18:beep?1:0.6,arms2:beep?1:0.07,tie:true,mood:beep?'sad':laugh?'fun':'pro',tear:false,glasses:beep?undefined:'shades',color:'white',hair:'short',hc:1,
      hop:jumpH||(laugh&&lt<4.3?hopOf(t,10,0,0.25):0),lean:polish?Math.sin(t*10)*0.06:0,fx:beep?'sweat':undefined,ph:0.6}));
    if(polish)out.push({x:4.6,y:4.6,top:1,d:(c,P,U)=>{const Q=CUR.P;c.fillStyle=Q.face;c.beginPath();c.ellipse(P.x-(1.75+Math.sin(t*10)*0.25)*U,P.y-(2.8+Math.cos(t*10)*0.25)*U,0.42*U,0.3*U,0,0,TAU);c.fill();ink(c,Math.max(1,0.08*U));}});   // the polishing cloth
    for(let i=0;i<2;i++){const x=wrap(t*2.3+i*18,36),stop=Math.abs(x+10)<2.5;
      out.push(CH(x,-2.5-i*2,{facing:stop?0:1,walk:stop?undefined:t*8+i,bob:stop?0:step(t,14,i),mood:stop?'party':'happy',arms:stop?0.9:0.07,arms2:stop?0.9:0.07,
        emote:stop?'heart':undefined,color:['a1','red'][i],hc:i+2,ph:i*1.7}));}
    return out;},
  /* travel (hotels, airports, resorts): a check-in desk under a departures board whose tiles flip one by one, a paper
     plane looping overhead, travellers rolling bumpy suitcases past, and one asleep on their suitcase, Zzz. */
  travel(t){const out=[
      {x:1,y:9,d:(c,P,U,G,proj)=>{const Q=CUR.P,S=setOf();pbox(c,proj,U,-4,9,6,11,2.2,Q.red,Q.paper,{stripe:Q.face});
        const p=proj(1,11),bw=9*U,bh=3.2*U,x0=p.x-bw/2,y0=p.y-8.6*U;c.strokeStyle=Q.grey;c.lineWidth=Math.max(1,0.25*U);c.beginPath();c.moveTo(x0+1.5*U,y0+bh);c.lineTo(x0+1.5*U,p.y-2.2*U);c.moveTo(x0+bw-1.5*U,y0+bh);c.lineTo(x0+bw-1.5*U,p.y-2.2*U);c.stroke();
        glow(c,true);c.fillStyle=Q.feat;c.beginPath();rrect(c,x0,y0,bw,bh,0.3*U);c.fill();glow(c,false);ink(c,Math.max(1,0.14*U));
        const fi=Math.floor(t*5)%21,fk=(t*5)%1;
        for(let r=0;r<3;r++)for(let k=0;k<7;k++){const id=r*7+k,flip=id===fi,sy=flip?Math.abs(Math.cos(fk*Math.PI)):1,state=(Math.floor((t*5-id)/21)+id)%3;
          c.fillStyle=k===6?(r===1?Q.red:S.a1):[S.a1,S.a2,Q.face][state];const tx=x0+0.6*U+k*1.15*U,ty=y0+0.45*U+r*0.9*U;
          c.fillRect(tx,ty+0.3*U*(1-sy),0.85*U,0.6*U*sy);}}},
      CH(1,12.2,{tie:true,mood:'pro',color:'white',hair:'bun',hc:2,arms:0.5+Math.sin(t*2.5)*0.3,arms2:0.07,ph:0.5}),
      {x:1,y:11,top:1,d:(c,P,U)=>{const Q=CUR.P,a=t*1.3,x=P.x+Math.cos(a)*5*U,y=P.y-11.5*U+Math.sin(a)*1.6*U,dir=-Math.sin(a)>=0?1:-1;   // a paper plane looping overhead
        c.save();c.translate(x,y);c.scale(U*dir,U);c.rotate(Math.cos(a)*0.3);c.fillStyle='#FFFFFF';c.beginPath();c.moveTo(1.1,0);c.lineTo(-0.9,-0.55);c.lineTo(-0.45,0);c.lineTo(-0.9,0.45);c.closePath();c.fill();ink(c,0.09);
        c.strokeStyle=Q.grey;c.lineWidth=0.06;c.beginPath();c.moveTo(1.1,0);c.lineTo(-0.45,0);c.stroke();c.restore();}}];
    for(let i=0;i<3;i++){const x=wrap(t*2.4+i*13,40),bump=Math.abs(Math.sin(t*9+i))*0.25;
      out.push({x:x-1.9,y:-1-(i%2)*3,d:(c,P,U)=>kSuitcase(c,{x:P.x,y:P.y-bump*U},U,[col('a1'),CUR.P.red,col('a2')][i])},
        CH(x,-1-(i%2)*3,{facing:1,hand:-1,arms:0.12,walk:t*8+i,bob:step(t,14,i),mood:i===1?'happy':'idle',hat:i===2?'cap':undefined,hatC:'a2',glasses:i===0?'shades':undefined,
          color:['white','a1','red'][i],emote:i===1?'plane':undefined,ph:i*1.4}));}
    out.push({x:-10,y:4,d:(c,P,U)=>kSuitcase(c,P,U,col('a2'))},CH(-10,4,{sit:1,z:1.5,mood:'sleepy',lean:0.12+Math.sin(t*1.4)*0.05,fx:'zzz',color:'a1',hat:'beanie',hatC:'white',ph:3.3}));
    return out;},
  /* salon (beauty, barbers, nails): two stations, each a round mirror and a red chair; stylists snip away with big
     scissors, clippings fall, and every few seconds a customer sees the new look: ta-da sparkles on the mirror, a happy
     face, and the girl waiting with a magazine peeks over it. */
  salon(t){const out=[];let reveal=false;
    for(let i=0;i<2;i++){const x=i?7:-7,L=5,lt=((t+i*2.5)%L+L)%L,ta=lt>=3.6;if(ta)reveal=true;
      out.push({x,y:9.5,d:(c,P,U)=>{const Q=CUR.P,u=U;glow(c,false);c.fillStyle=Q.shadow;c.beginPath();c.ellipse(P.x,P.y+0.15*u,1.2*u,0.35*u,0,0,TAU);c.fill();   // the mirror on its stand
        c.strokeStyle=Q.grey;c.lineWidth=Math.max(1,0.3*u);c.beginPath();c.moveTo(P.x,P.y);c.lineTo(P.x,P.y-4*u);c.stroke();
        c.fillStyle=Q.silver;c.beginPath();c.ellipse(P.x,P.y-6*u,2.1*u,2.5*u,0,0,TAU);c.fill();c.strokeStyle=Q.red;c.lineWidth=Math.max(1.5,0.4*u);c.stroke();ink(c,Math.max(1,0.1*u));
        c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=Math.max(1,0.22*u);c.beginPath();c.moveTo(P.x-1.0*u,P.y-5.2*u);c.lineTo(P.x-0.2*u,P.y-7.2*u);c.stroke();
        if(ta){c.save();c.translate(P.x,P.y-6*u);c.scale(u,u);sparkles(c,t,0,0,6,2.6,setOf());if(lt<4.2){c.fillStyle=Q.light?Q.acc.amber:'#FFFFFF';c.beginPath();star5(c,1.6,-2.2,0.5+backOut(Math.min(1,(lt-3.6)/0.25))*0.4);c.fill();ink(c,0.1);}c.restore();}}});
      out.push({x,y:6.5,d:(c,P,U)=>{const Q=CUR.P;c.fillStyle=Q.grey;c.fillRect(P.x-0.2*U,P.y-1.4*U,0.4*U,1.4*U);c.fillRect(P.x-1.0*U,P.y-0.25*U,2.0*U,0.3*U);   // the chair
        c.fillStyle=Q.red;c.beginPath();rrect(c,P.x-1.5*U,P.y-4.4*U,3.0*U,2.4*U,0.5*U);c.fill();ink(c,Math.max(1,0.13*U));
        chibi(c,{x:P.x,y:P.y-0.6*U},U,{sit:1,z:1.0,mood:ta?'party':lt<1.5?'chill':'idle',color:'white',hair:i?'pony':'short',hc:i?0:1,arms:ta?0.9:-0.3,arms2:ta?0.9:-0.3,ph:i*2});
        c.fillStyle=Q.red;c.beginPath();rrect(c,P.x-1.6*U,P.y-1.95*U,3.2*U,0.55*U,0.25*U);c.fill();ink(c,Math.max(1,0.13*U));}});
      const sx=x+(i?-3.4:3.4)+Math.sin(t*1.3+i)*0.4;
      out.push(CH(sx,6.2,{facing:i?1:-1,hand:i?1:-1,prop:ta?undefined:'scissors',propK:1.7,arms:ta?0.95:0.62+Math.sin(t*7+i)*0.08,arms2:ta?0.95:0.2,mood:ta?'happy':'focus',hop:ta?hopOf(t,8,i,0.4):0,
        color:i?'a2':'a1',hat:i?'bow':undefined,hair:i?'bun':'short',hc:i?3:2,ph:i*1.5+0.5}));
      if(!ta)out.push({x,y:6.5,top:1,d:(c,P,U)=>{const Q=CUR.P;c.strokeStyle=Q.hair[i?0:1];c.lineWidth=Math.max(1.2,0.18*U);c.lineCap='round';   // falling clippings
        for(let k=0;k<4;k++){const q=((t*1.2+k/4+i*0.3)%1),px=P.x+(k-1.5)*0.6*U+Math.sin(q*9+k)*0.3*U,py=P.y-(6.2-q*4.5)*U;if(q>0.9)continue;c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+0.25*U,py-0.1*U,px+0.4*U,py+0.25*U);c.stroke();}}});
      else out.push(EMOTE(x,6.5,{icon:'heart',z:6.8,dx:1.2,top:1,ph:(lt-3.6)/1.4*0.75-t*0.28}));}
    out.push(CH(0,-4,{sit:1,prop:'book',mood:reveal?'happy':'chill',hat:'bow',hair:'pony',hc:0,color:'a2',bob:reveal?-0.25:Math.sin(t*1.5)*0.04,arms:reveal?-0.45:undefined,emote:reveal?'heart':undefined,ph:3.7}));
    return out;},
  /* bar (pubs, taverns): a wood counter, a bartender shaking a cocktail like mad, three regulars on stools; on the
     toast all four glasses meet in the middle (a white spark) and everyone goes ^^. */
  bar(t){const L=5,lt=((t%L)+L)%L,clink=lt>=1.6&&lt<2.6,out=[
      {x:0,y:6.5,d:(c,P,U,G,proj)=>{const Q=CUR.P;pbox(c,proj,U,-10,6.5,10,8.5,1.8,Q.wood,Q.paper,{stripe:Q.red});
        c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=Math.max(1,0.12*U);c.beginPath();for(let i=1;i<7;i++){const p=vbAt(i/7,0.2,U),q=vbAt(i/7,1.9,U);c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);}c.stroke();
        for(let i=0;i<4;i++){const p=proj([-8.5,-4.2,1.8,8.5][i],7.2),bx=p.x,by=p.y-1.8*U,cl=[Q.red,col('a2'),Q.face,col('a1')][i];   // bottles on the bar
          c.fillStyle=cl;c.beginPath();rrect(c,bx-0.3*U,by-1.3*U,0.6*U,1.3*U,0.18*U);c.rect(bx-0.12*U,by-1.8*U,0.24*U,0.6*U);c.fill();ink(c,Math.max(1,0.08*U));}}},
      CH(12,5.5,{mood:clink?'happy':'fun',tie:true,color:'red',hair:'short',hc:1,facing:-1,prop:'drink',hand:1,arms:clink?0.62:0.85+Math.sin(t*20)*0.12,arms2:clink?0.07:0.85+Math.cos(t*20)*0.12,
        lean:clink?-0.15:0,bob:clink?0:Math.abs(Math.sin(t*20))*0.08,ph:0.2})];
    const stools=[[-6.5,'a1',1],[-1.5,'white',1],[4.5,'a2',-1]];
    stools.forEach(([x,cl,f],i)=>{out.push(   // the regulars sit behind the bar: heads, hands and drinks over the counter
      CH(x,9.6,{sit:1,z:1.3,prop:'drink',hand:f,facing:clink?f:0,mood:clink||lt>=2.6&&lt<3.4?'happy':i===1?'fun':'chill',
        arms:clink?0.62:0.36,lean:clink?f*0.15:0,hop:lt>=2.0&&lt<2.9?hopOf(t,9,i,0.25):0,color:cl,hc:i,ph:i*1.1}));});
    if(clink)out.push({x:1.5,y:9.6,top:1,d:(c,P,U)=>hpClink(c,P.x,P.y-7.2*U,U,(lt-1.6)/1.0)});
    return out;},
  /* shopping (shops, malls, markets): two open shop fronts whose OPEN signs bounce as people walk in; one shopper's bag
     pile grows into a wobbling tower (sweat drop, but ^^), another stops at a window and falls in love (a heart). */
  shopping(t){const out=[];
    for(let i=0;i<4;i++){const dir=i%2?1:-1,x=wrap(t*2.6*dir+i*10,36),y=i%2?3.5:0,stop=i===0&&Math.abs(x+7.5)<2.5;
      if(i===1){const n=1+Math.floor(((x+18)/36)*4.99),wob=Math.sin(t*5)*0.08*n;   // the bag tower: more bags with every shop passed
        out.push(CH(x,y,{facing:dir,walk:t*7,bob:step(t,14),hand:dir,prop:'bag',propK:1.3,arms:0.75,arms2:0.75,lean:wob*0.5,mood:n>3?'happy':'fun',fx:n>2?'sweat':undefined,color:'white',hc:1,ph:1.3}),
          {x,y,top:1,d:(c,P,U)=>{const Q=CUR.P;for(let k=0;k<n;k++){c.save();c.translate(P.x+Math.sin(wob*3+k*0.5)*k*0.12*U,P.y-(5.0+k*1.0)*U);c.rotate(wob*(k+1)*0.4);
            c.fillStyle=k%2?Q.red:Q.mode==='red'?Q.face:col('a1');c.beginPath();rrect(c,-0.75*U,-0.9*U,1.5*U,0.9*U,0.12*U);c.fill();ink(c,Math.max(1,0.08*U));
            c.strokeStyle=Q.ink;c.lineWidth=Math.max(1,0.08*U);c.beginPath();c.arc(0,-0.9*U,0.3*U,Math.PI,TAU);c.stroke();c.restore();}}});continue;}
      out.push(CH(x,y,{facing:stop?0:dir,walk:stop?undefined:t*8+i,bob:stop?0:step(t,14,i),hand:dir,prop:'bag',propK:1.4,arms:stop?0.9:0.1+Math.sin(t*8+i)*0.08,arms2:stop?0.9:0.07,
        mood:stop?'party':'happy',emote:stop?'heart':undefined,hat:i===2?'beret':i===3?'bow':undefined,hatC:'a2',color:['a1','white','red','a2'][i],ph:i*1.3}));}
    const near=sx=>{for(let i=0;i<4;i++){const dir=i%2?1:-1,x=wrap(t*2.6*dir+i*10,36);if(Math.abs(x-sx)<1.5)return 1;}return 0;};
    out.push({x:-7.5,y:11,d:(c,P,U)=>kShop(c,P,U*0.85,t,CUR.P.red,'dress',near(-7.5))},{x:7.5,y:11,d:(c,P,U)=>kShop(c,P,U*0.85,t,CUR.P.mode==='red'?CUR.P.red2:col('a1'),'bag',near(7.5))});
    return out;}

};
/* Kinds sceneOf no longer picks (their places now get a mood scene) still draw, as that mood, so an older saved tour
   still plays and every scene keeps the one look. */
SCENES.club=SCENES.party;SCENES.restaurant=SCENES.happy;SCENES.cafe=SCENES.coffee;SCENES.museum=SCENES.quiet;
SCENES.arcade=SCENES.fun;SCENES.amusement=SCENES.fun;SCENES.fitness=SCENES.gym;SCENES.family=SCENES.happy;

/* Draws a list of actors on the map's canvas around the place, through the map's camera.
   set/face: the colour set and default face for the frame (see SETS, FACE_OF). */
function render(c,map,at,list,t,alpha,set,face,spread){
  usePal();CUR.t=t;CUR.set=CUR.P.sets[set]?set:'fun';CUR.face=face||'idle';
  const lat=at[1],mLat=1/111320,mLng=1/(111320*Math.cos(lat*Math.PI/180));
  // The figures are drawn larger than life so they read from the air, so the ground they stand on is spread to match.
  const SP=SPREAD*(spread||1),proj=(x,y)=>map.project([at[0]+x*SP*mLng,lat+y*SP*mLat]);
  const U=Math.max(0.5,Math.min(1.6,(map.getZoom()-14)/2.2))*3.5;
  const W=innerWidth,H=innerHeight,seen=[];let far=0;
  for(let i=0;i<list.length;i++){const it=list[i],P=proj(it.x,it.y);if(!it.top){const r=Math.hypot(it.x,it.y);if(r>far)far=r;}if(P.x>-80&&P.y>-80&&P.x<W+80&&P.y<H+80)seen.push({it,i,P});}
  REACH=Math.min(24,far*SP+3);   // how far out (metres) the scene stands: the page's crowd keeps outside it
  // the ground first, then everything standing on it, the far side before the near side, then what hangs over it all
  const lay=it=>it.g?0:it.top?2:1;
  seen.sort((a,b)=>(lay(a.it)-lay(b.it))||(a.P.y-b.P.y));
  c.save();c.globalAlpha=alpha;
  for(const {it,i,P} of seen){
    const G=R=>{const e=proj(it.x+R,it.y),n=proj(it.x,it.y+R);return {rx:Math.max(2,Math.hypot(e.x-P.x,e.y-P.y)),ry:Math.max(1.5,Math.hypot(n.x-P.x,n.y-P.y))};};
    CUR.i=i;it.d(c,P,U,G,proj);
  }
  glow(c,false);c.restore();
}
function draw(c,map,at,scene,t,alpha){
  const make=scene&&SCENES[scene.k];if(!make||alpha<=0.02)return;
  const k=scene.k,set=scene.set||SET_OF[k]||(SETS[k]?k:'fun'),face=scene.face||FACE_OF[k]||(MOODS[k]?k:'idle');
  usePal();CUR.t=t;CUR.set=CUR.P.sets[set]?set:'fun';CUR.face=face;   // the palette and set first: scene builders read them
  render(c,map,at,make(t,scene),t,alpha,set,face,k==='sports'?1.4:1);   // a pitch needs room: sports spread wider, the figures stay the same size
}
/* The tour's crowd (index.html) in the same kit: a small chibi passer-by, half a scene actor's size, in the scene's crowd
   colours, with an ink outline and dot eyes, so the crowd and the scene read as one picture (in-map check, 23 Nov 2026:
   the old white pills crowded over the chibis). Cheap: a few fills per person, no glow, no allocation. s = the page's zoom scale. */
let REACH=0;
function folk(c,x,y,s,ph,i,a){
  const Q=usePal(),S=Q.sets[CUR.set]||Q.sets.fun,u=s*3.5*0.5,w=Math.sin(ph),b=Math.abs(Math.cos(ph))*0.25*u,lw=Math.max(0.8,0.16*u);
  c.save();c.globalAlpha=a;c.lineCap='round';
  c.fillStyle=Q.shadow;c.beginPath();c.ellipse(x,y+0.2*u,1.2*u,0.4*u,0,0,TAU);c.fill();
  c.strokeStyle=Q.leg;c.lineWidth=Math.max(1,0.4*u);c.beginPath();c.moveTo(x-0.35*u,y-1.2*u-b);c.lineTo(x-0.35*u+w*0.3*u,y);c.moveTo(x+0.35*u,y-1.2*u-b);c.lineTo(x+0.35*u-w*0.3*u,y);c.stroke();
  c.fillStyle=S.crowd[i&3];c.beginPath();c.ellipse(x,y-1.7*u-b,0.9*u,0.8*u,0,0,TAU);c.fill();c.strokeStyle=Q.ink;c.lineWidth=lw;c.stroke();
  const hy=y-3.25*u-b;c.fillStyle=Q.face;c.beginPath();c.arc(x,hy,1.2*u,0,TAU);c.fill();c.stroke();
  c.fillStyle=Q.hair[i&3];c.beginPath();c.arc(x,hy,1.22*u,Math.PI*1.05,Math.PI*1.95);c.closePath();c.fill();
  if(u>=1.6){c.fillStyle=Q.feat;c.beginPath();c.arc(x-0.42*u,hy+0.15*u,0.16*u,0,TAU);c.arc(x+0.42*u,hy+0.15*u,0.16*u,0,TAU);c.fill();}
  c.restore();
}
api.folk=folk;api.reach=()=>REACH;
api.draw=draw;api.drawList=render;api.kinds=Object.keys(SCENES);api.sports=Object.keys(SPORT);
api.sets=Object.keys(SETS);api.moods=Object.keys(MOODS);api.icons=ICONS;
api.props=Object.keys(ARM_DEF);api.hats=['party','cap','beanie','band','bow','phones'];
api.pal=()=>usePal();
api.kit={CH,DOG,STEAM,HEARTS,SPARKS,NOTES,CONFETTI,ZZZ,SWEAT,RAIN,BUBBLES,EMOTE,POOL,DISCO,DISCOBEAMS,F,S,D,B,C,T,DG,step,hopOf,along,wrap,col};
window.NAVI_SCENES3D=api;
})();
