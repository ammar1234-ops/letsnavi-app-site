/* Scene animations for NAVI's city tour (Ammar, 19 November 2026): when the
   tour lands on a place, a small live scene plays above it, chosen by what
   the place is. Ten kinds: park (a woman walking her dog), club (dancers and
   disco lights), sports (the event's own game), concert (a singer on stage,
   the crowd cheering), restaurant (a candlelit dinner and a waiter), cafe,
   bar, museum, shopping and stage (comedy or theater under a spotlight);
   and ten more from LetsNavi's categories (Ammar, 19 November 2026): fast
   food (a drive-thru), grocery, movies, arcade, amusement park, fitness,
   family (a playground), car culture (a car show), travel and salon.
   Drawn on the tour's crowd canvas in the same white-with-red-glow figures
   (ink with a softer glow in the light theme).
   Since 23 November 2026 sceneOf also picks the mood scenes (happy, sad,
   fun, party, quiet, chill, pro, coffee, dogwalk, gym), which only scenes3d.js
   draws; the flat drawings below cover the older kinds.
   Loaded after the page's scripts; uses no data beyond the place itself. */
(function(){
'use strict';
const RED='#ff1238',WHITE='#ffffff';
// light theme (Ammar, 23 Nov 2026): ink figures, softer red glow; set once per frame by draw()
let lt=false,FG=WHITE,SOFT='rgba(255,255,255,.55)';
function theme(){lt=!!(window.NAVI_THEME&&NAVI_THEME.light());FG=lt?'#2b2d36':WHITE;SOFT=lt?'rgba(43,45,54,.55)':'rgba(255,255,255,.55)';}

/* Which scene a place gets: the event's kind first, then whether the place is
   closed right now, then its type, then its category. The moods (Ammar,
   23 November 2026: "Sad, happy, fun, party, quiet, chill, professional,
   coffee, walking a dog, gym time") take over from the older kinds where they
   fit; the order matters, because the first rule that matches wins. */
function closedNow(p,d){
  // openState lives in index.html; it says null when the place has no hours.
  if(!d||typeof openState!=='function')return false;
  try{const st=openState(d,p.m);return !!st&&st.open===false;}catch(e){return false;}
}
function sceneOf(p,d){
  const t=((p&&p.t)||'')+' '+((p&&p.n)||'')+' '+((d&&d.pt)||'')+' '+((p&&p.c)||'');
  const s=t.toLowerCase();
  if(p&&p.t){   // an event: never sad
    if(/basketball|rockets|mavericks|spurs|knicks|nets|lakers|clippers|warriors|bulls|celtics|heat\b|nba|ncaa.*basketball/.test(s))return {k:'sports',g:'basketball'};
    if(/soccer|\bfc\b|dynamo|mls|\bunited\b|galaxy|sounders/.test(s))return {k:'sports',g:'soccer'};
    if(/football|texans|cowboys|giants|jets|nfl|\bbowl\b/.test(s))return {k:'sports',g:'football'};
    if(/tennis|\bopen\b.*(tennis|atp|wta)|atp|wta/.test(s))return {k:'sports',g:'tennis'};
    if(/baseball|astros|rangers|yankees|mets|dodgers|mlb/.test(s))return {k:'sports',g:'baseball'};
    if(/hockey|\bnhl\b|stars\b|rangers hockey/.test(s))return {k:'sports',g:'hockey'};
    if(/comedy|comedian|stand.?up|improv|theat(er|re)|musical|broadway|\bplay\b|opera|ballet/.test(s))return {k:'stage'};
    if(/\bdj\b|\brave\b|edm|techno|house music|club night|nightclub|stereo live|ductwork|avant gardner|echostage|brooklyn mirage|kaskade|tiesto|tiësto|john summit|deadmau5|illenium|zedd|marshmello|calvin harris|david guetta|dom dolla|chris lake|fisher\b|black coffee/.test(s))return {k:'party'};
    return {k:'concert'};
  }
  if(closedNow(p,d))return {k:'sad'};
  if(/bowling/.test(s))return {k:'sports',g:'bowling'};
  if(/movie theat|cinema|imax|drive.?in theat/.test(s))return {k:'movies'};
  if(/dog park|\bpets?\b|pet (store|shop|supply|supplies)|petsmart|petco|\bvet(erinary)?\b/.test(s)||
     /\bpark\b/.test(s)&&/\bdogs?\b|\bbark\b|\bpaws?\b/.test(s))return {k:'dogwalk'};
  if(/amusement|theme park|water park|six flags|carnival|fair ?grounds|arcade|escape room|laser tag|trampoline|go.?kart|mini.?golf|miniature golf|puttery|puttshack|family fun|dave & buster|main event|round1|topgolf|casino|haunted house|\bgaming\b/.test(s))return {k:'fun'};
  if(/\bgym\b|fitness|yoga|pilates|crossfit|boxing|cycling studio|martial|climbing|athletic club/.test(s))return {k:'gym'};
  if(/playground|\bkids\b|children|\bzoo\b|aquarium|\bfamily\b|splash pad/.test(s))return {k:'happy'};
  if(/car show|car culture|automotive|auto show|dealership|car dealer|car wash|speedway|raceway|\bcars\b|motor club|sim racing|racing (lounge|sim)|motorsport/.test(s))return {k:'cars'};
  if(/hotel|motel|airport|united club|admirals club|\bsky club|\boffice|cowork|co-work|\bbank\b|credit union|conference|convention|business/.test(s)&&!/food bank|blood bank|stadium|arena|ballpark|amphitheat|pavilion/.test(s))return {k:'pro'};
  if(/\binn\b|resort|\btravel\b|hostel|lodging|tourist/.test(s))return {k:'travel'};
  // A sports bar is a bar, whatever its name says; "lounge" in a name is chill only when the place is not a bar or a nightlife spot
  // (tour review, 23 Nov 2026: "Velocity, Sim Racing Lounge", a sports bar, played the beach scene).
  if(/sports bar|sports pub/.test(s))return {k:'bar'};
  if(/\bspa\b|massage|wine bar|cocktail|brewery|brewing|taproom|\bbeach\b/.test(s)||/lounge/.test(s)&&!/\bbar\b|nightlife|night ?club|\bpub\b/.test(s))return {k:'chill'};
  if(/beauty|salon|barber|nail|\bhair\b|lash|brow/.test(s))return {k:'salon'};
  if(/supermarket|grocery|convenience|h-e-b|kroger|walmart|costco|whole foods|trader joe|aldi|safeway|publix/.test(s))return {k:'grocery'};
  if(/fast.?food|burger|drive.?thru|\bwings\b|fried chicken|mcdonald|wendy|whataburger|chick-fil-a|sonic drive|popeyes|taco bell|jack in the box|five guys|church'?s chicken/.test(s))return {k:'fastfood'};
  // \bclub\b alone also hits restaurants ("Breakfast Club") and comedy clubs, so those are left to their own rules
  if(/night ?club|dance club|\bclub\b|\bdisco(theque)?\b/.test(s)&&!/golf|country club|swim|comedy|breakfast|restaurant|sam'?s club|shop|store|united club|admirals club|sky club/.test(s))return {k:'party'};
  if(/stadium|arena|ballpark|field\b|court\b|sports/.test(s))return {k:'sports',g:/ballpark|baseball/.test(s)?'baseball':/soccer/.test(s)?'soccer':'basketball'};
  if(/concert|music venue|amphitheat|live music|jazz|concert hall/.test(s))return {k:'concert'};
  if(/comedy|theat(er|re)|playhouse|opera house/.test(s))return {k:'stage'};
  if(/museum|galler|\bart\b|\barts\b|exhibit|librar|book ?(store|shop)|\bbooks\b|church|cathedral|chapel|temple|mosque|synagogue|worship|religious/.test(s)&&!/martial|\bmart\b/.test(s))return {k:'quiet'};
  if(/botanic|\bgardens?\b/.test(s)&&!/olive garden|garden (center|centre)|square garden|restaurant|grill|kitchen/.test(s))return {k:'chill'};
  if(/\bpark\b|trail|outdoor|nature/.test(s)&&!/parking/.test(s))return {k:'park'};
  if(/coffee|caf[eé]|espresso|tea house|bakery/.test(s))return {k:'coffee'};
  if(/\bbar\b|pub|tavern|beer|saloon|nightlife/.test(s))return {k:'bar'};
  if(/shop|store|mall|boutique|market|outlet|shopping/.test(s))return {k:'shopping'};
  if(/restaurant|food|grill|kitchen|bistro|trattoria|diner|steak|sushi|taco|pizza|eatery|dining|ice cream|dessert/.test(s))return {k:'happy'};
  return null;
}

/* A person: head, body, arms and legs, in white with a red glow. */
function person(c,x,y,s,o){
  o=o||{};const sw=o.walk||0,arm=o.arm||0,arm2=o.arm2!=null?o.arm2:-arm;
  c.strokeStyle=o.color||FG;c.fillStyle=o.color||FG;c.lineWidth=Math.max(1,s*0.32);c.lineCap='round';
  c.beginPath();c.arc(x,y-s*4.1,s*0.8,0,7);c.fill();                                   // head
  c.beginPath();c.moveTo(x,y-s*3.3);c.lineTo(x,y-s*1.4);c.stroke();                     // body
  c.beginPath();c.moveTo(x,y-s*1.4);c.lineTo(x+Math.sin(sw)*s*0.9,y);                    // legs
  c.moveTo(x,y-s*1.4);c.lineTo(x-Math.sin(sw)*s*0.9,y);c.stroke();
  c.beginPath();c.moveTo(x,y-s*3);c.lineTo(x+Math.cos(arm)*s*1.3,y-s*3+Math.sin(arm)*s*1.3); // arms
  c.moveTo(x,y-s*3);c.lineTo(x-Math.cos(arm2)*s*1.3,y-s*3+Math.sin(arm2)*s*1.3);c.stroke();
}
function glow(c,on){c.shadowColor=lt?'rgba(255,18,56,.45)':'rgba(255,18,56,.9)';c.shadowBlur=on?7:0;}
function ground(c,x,y,w,s){c.strokeStyle='rgba(255,18,56,.55)';c.lineWidth=1;c.beginPath();c.moveTo(x-w*s,y+1);c.lineTo(x+w*s,y+1);c.stroke();}

/* Each scene draws around (x, y), the place's ground point on screen, at size s, time t (seconds). */
const DRAW={
  park(c,x,y,s,t){
    // a woman walks her dog back and forth along a path, a tree behind them
    ground(c,x,y,16,s);
    c.fillStyle=lt?'rgba(43,45,54,.14)':'rgba(255,255,255,.18)';c.beginPath();c.arc(x+9*s,y-9*s,4*s,0,7);c.fill();c.fillRect(x+8.6*s,y-6*s,0.8*s,6*s);
    const k=Math.sin(t*0.6),px=x+k*10*s,dir=Math.cos(t*0.6)>=0?1:-1,w=t*7;
    person(c,px,y,s,{walk:Math.sin(w)*0.6,arm:Math.PI/2+0.3*dir,arm2:Math.PI/2+Math.sin(w)*0.4});
    const dx=px+dir*4.2*s,hop=Math.abs(Math.sin(w))*0.5*s;                               // the dog, ahead on the lead
    c.beginPath();c.ellipse(dx,y-1.6*s-hop,1.7*s,0.8*s,0,0,7);c.fill();
    c.beginPath();c.arc(dx+dir*1.7*s,y-2.3*s-hop,0.7*s,0,7);c.fill();
    c.beginPath();c.moveTo(dx-dir*1.6*s,y-1.9*s-hop);c.lineTo(dx-dir*2.4*s,y-2.9*s-hop+Math.sin(t*14)*0.4*s);c.stroke(); // tail wag
    c.beginPath();c.moveTo(dx-1*s,y-1*s-hop);c.lineTo(dx-1*s+Math.sin(w)*0.5*s,y);c.moveTo(dx+1*s,y-1*s-hop);c.lineTo(dx+1*s-Math.sin(w)*0.5*s,y);c.stroke();
    c.strokeStyle=SOFT;c.lineWidth=0.7;c.beginPath();c.moveTo(px+dir*1.2*s,y-2.6*s);c.quadraticCurveTo(px+dir*3*s,y-1*s,dx+dir*1.4*s,y-2.4*s-hop);c.stroke(); // the lead
  },
  club(c,x,y,s,t){
    // dancers jump under sweeping disco beams and a turning mirror ball
    const ball=[x,y-17*s];
    for(let i=0;i<5;i++){const a=t*1.4+i*1.26;c.strokeStyle=i%2?(lt?`rgba(43,45,54,${.16+.08*Math.sin(t*3+i)})`:`rgba(255,255,255,${.22+.12*Math.sin(t*3+i)})`):`rgba(255,18,56,${.35+.15*Math.sin(t*3+i)})`;c.lineWidth=2.2*s;
      const dx=Math.cos(a)*0.9,dy=Math.abs(Math.sin(a))*0.8+0.25,k=(y-ball[1])/dy;c.beginPath();c.moveTo(ball[0],ball[1]);c.lineTo(ball[0]+dx*k,y);c.stroke();}
    c.fillStyle=FG;c.beginPath();c.arc(ball[0],ball[1],1.6*s,0,7);c.fill();
    c.strokeStyle=SOFT;c.lineWidth=0.6;c.beginPath();c.moveTo(ball[0],ball[1]-1.6*s);c.lineTo(ball[0],ball[1]-4*s);c.stroke();
    ground(c,x,y,15,s);
    for(let i=0;i<6;i++){const ph=t*6+i*1.7,jump=Math.max(0,Math.sin(ph))*1.6*s;
      person(c,x+(i-2.5)*4.6*s,y-jump,s*0.9,{walk:Math.sin(ph)*0.4,arm:-Math.PI/2-0.5+Math.sin(ph)*0.5,arm2:-Math.PI/2-0.5-Math.sin(ph+1)*0.5});}
  },
  sports(c,x,y,s,t,g){
    ground(c,x,y,17,s);
    if(g==='bowling'){
      const roll=(t*0.5)%1,bx=x-14*s+roll*24*s;
      const knocked=roll>0.9;c.fillStyle=FG;
      for(let i=0;i<5;i++){const px=x+9*s+i*1.5*s;c.save();c.translate(px,y);if(knocked)c.rotate((i%2?1:-1)*(0.6+i*0.15));
        c.beginPath();c.ellipse(0,-1.2*s,0.55*s,1.2*s,0,0,7);c.fill();c.beginPath();c.arc(0,-2.8*s,0.4*s,0,7);c.fill();c.restore();}
      c.fillStyle=RED;c.beginPath();c.arc(bx,y-1*s,1.1*s,0,7);c.fill();
      person(c,x-15*s,y,s,{walk:0.5,arm:0.3,arm2:Math.PI/2});return;
    }
    if(g==='tennis'){
      c.strokeStyle=SOFT;c.lineWidth=0.8;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-4*s);c.stroke();
      const k=(Math.sin(t*2.2)+1)/2,bx=x-12*s+k*24*s,by=y-6*s-Math.sin(k*Math.PI)*6*s;
      person(c,x-13*s,y,s,{walk:Math.sin(t*5)*0.3,arm:-0.3+Math.sin(t*2.2)*0.8});person(c,x+13*s,y,s,{walk:Math.sin(t*5+1)*0.3,arm2:-0.3-Math.sin(t*2.2)*0.8});
      c.fillStyle=RED;c.beginPath();c.arc(bx,by,0.7*s,0,7);c.fill();return;
    }
    if(g==='basketball'){
      c.strokeStyle=FG;c.lineWidth=0.9;c.beginPath();c.moveTo(x+14*s,y);c.lineTo(x+14*s,y-12*s);c.lineTo(x+12*s,y-12*s);c.stroke();
      c.strokeStyle=RED;c.beginPath();c.ellipse(x+10.8*s,y-11*s,1.4*s,0.5*s,0,0,7);c.stroke();
      const k=(t*0.7)%1,bx=x-4*s+k*14.8*s,by=y-6*s-Math.sin(k*Math.PI)*9*s+(k>0.85?(k-0.85)*20*s:0);
      person(c,x-6*s,y-Math.max(0,Math.sin(t*4.4))*1.2*s,s,{arm:-Math.PI/2+0.3,arm2:-Math.PI/2-0.3});
      person(c,x+5*s,y,s,{walk:Math.sin(t*6)*0.4,arm:-1.2});
      c.fillStyle=RED;c.beginPath();c.arc(bx,by,0.9*s,0,7);c.fill();return;
    }
    // soccer, football, baseball, hockey: players run after a moving ball
    const k=Math.sin(t*0.9),bx=x+k*13*s,by=y-0.9*s-(g==='football'?Math.abs(Math.sin(t*1.8))*6*s:0);
    for(let i=0;i<4;i++){const px=bx+(i-1.5)*5*s+Math.sin(t*1.3+i)*2*s;person(c,px,y,s*0.9,{walk:Math.sin(t*9+i)*0.7,arm:0.6*Math.sin(t*9+i),color:i%2?FG:RED});}
    c.fillStyle=g==='baseball'?FG:g==='football'?'#990b22':FG;c.beginPath();
    g==='football'?c.ellipse(bx,by,1.1*s,0.7*s,t*3,0,7):c.arc(bx,by,0.8*s,0,7);c.fill();
  },
  concert(c,x,y,s,t){
    // a singer on a lit stage, the crowd cheering with hands up
    c.fillStyle='rgba(255,18,56,.22)';c.beginPath();c.moveTo(x-6*s,y-16*s);c.lineTo(x-11*s,y-5*s);c.lineTo(x+11*s,y-5*s);c.lineTo(x+6*s,y-16*s);c.fill(); // spotlight
    c.fillStyle=lt?'rgba(43,45,54,.25)':'rgba(255,255,255,.25)';c.fillRect(x-12*s,y-5*s,24*s,1.2*s); // the stage
    person(c,x,y-5*s,s,{walk:Math.sin(t*3)*0.2,arm:-Math.PI/2+0.4+Math.sin(t*3)*0.3,arm2:Math.PI*0.35});
    c.strokeStyle=FG;c.lineWidth=0.7;c.beginPath();c.moveTo(x+1.3*s,y-8*s);c.lineTo(x+2.2*s,y-5*s);c.stroke(); // the mic stand
    for(let i=0;i<4;i++){const nx=x+(i-1.5)*3.5*s+Math.sin(t*2+i)*s,ny=y-12*s-((t*0.6+i*0.25)%1)*6*s;c.fillStyle=lt?`rgba(43,45,54,${1-((t*0.6+i*0.25)%1)})`:`rgba(255,255,255,${1-((t*0.6+i*0.25)%1)})`;c.font=`${2.6*s}px sans-serif`;c.fillText('♪',nx,ny);}
    ground(c,x,y+5*s,16,s);
    for(let i=0;i<7;i++){const ph=t*5+i*1.3,up=Math.sin(ph)>0;
      person(c,x+(i-3)*3.6*s,y+5*s,s*0.8,{arm:up?-Math.PI/2-0.4:0.6,arm2:up?-Math.PI/2-0.4:0.6,color:i%3?FG:RED});}
  },
  restaurant(c,x,y,s,t){
    // a candlelit table for two, wine glasses, and a waiter walking past with a tray
    ground(c,x,y,15,s);
    c.fillStyle=lt?'rgba(43,45,54,.9)':'rgba(255,255,255,.9)';c.fillRect(x-5*s,y-3.4*s,10*s,0.7*s);c.fillRect(x-0.4*s,y-2.7*s,0.8*s,2.7*s); // the table
    const fl=Math.sin(t*12)*0.25*s;c.fillStyle=RED;c.beginPath();c.ellipse(x,y-5.1*s+fl*0.3,0.45*s,0.8*s+fl,0,0,7);c.fill(); // the candle flame
    c.fillStyle=FG;c.fillRect(x-0.2*s,y-4.3*s,0.4*s,0.9*s);
    for(const side of [-1,1]){const lean=Math.sin(t*1.5+side)*0.12;
      c.save();c.translate(x+side*6.5*s,y);c.rotate(lean*side);person(c,0,0,s,{arm:side<0?-0.2:Math.PI+0.2,arm2:Math.PI/2});c.restore();
      const gx=x+side*2.8*s;c.strokeStyle=FG;c.lineWidth=0.6;c.beginPath();c.moveTo(gx,y-3.4*s);c.lineTo(gx,y-4.4*s);c.stroke();
      c.fillStyle='rgba(214,15,47,.95)';c.beginPath();c.moveTo(gx-0.6*s,y-5.4*s);c.lineTo(gx+0.6*s,y-5.4*s);c.lineTo(gx,y-4.4*s);c.fill();}
    const wx=x+Math.sin(t*0.5)*13*s;person(c,wx,y,s,{walk:Math.sin(t*6)*0.6,arm:-0.15,arm2:Math.PI/2}); // the waiter
    c.fillStyle=FG;c.fillRect(wx+0.4*s,y-4.2*s,2.6*s,0.35*s);c.beginPath();c.arc(wx+1.7*s,y-4.4*s,0.7*s,Math.PI,0);c.fill(); // tray and cloche
  },
  cafe(c,x,y,s,t){
    ground(c,x,y,13,s);
    c.fillStyle=lt?'rgba(43,45,54,.85)':'rgba(255,255,255,.85)';c.fillRect(x-7*s,y-4*s,14*s,0.8*s); // the counter
    person(c,x-3*s,y-4*s,s*0.9,{arm:Math.sin(t*3)*0.4,arm2:Math.PI/2}); // the barista behind it
    for(const cx of [x+2*s,x+5*s]){c.fillStyle=FG;c.fillRect(cx-0.7*s,y-5.4*s,1.4*s,1.4*s);
      for(let i=0;i<3;i++){const k=(t*0.5+i/3)%1;c.strokeStyle=lt?`rgba(43,45,54,${0.6*(1-k)})`:`rgba(255,255,255,${0.6*(1-k)})`;c.lineWidth=0.6;c.beginPath();
        c.moveTo(cx,y-5.6*s-k*5*s);c.quadraticCurveTo(cx+Math.sin(t*2+i)*s,y-6.5*s-k*5*s,cx,y-7.4*s-k*5*s);c.stroke();}}
    person(c,x+10*s,y,s,{walk:Math.sin(t*4)*0.3,arm:Math.PI*0.9});
  },
  bar(c,x,y,s,t){
    ground(c,x,y,13,s);
    const clink=Math.max(0,Math.sin(t*1.6)),gap=4*s-clink*2.4*s;
    for(const side of [-1,1]){person(c,x+side*(gap+2.6*s),y,s,{arm:side<0?-0.5-clink*0.5:Math.PI+0.5+clink*0.5,arm2:Math.PI/2});
      const gx=x+side*gap;c.fillStyle='rgba(255,18,56,.9)';c.fillRect(gx-0.7*s,y-5*s,1.4*s,1.8*s);c.fillStyle=FG;c.fillRect(gx-0.7*s,y-5.2*s,1.4*s,0.4*s);}
    if(clink>0.95){c.strokeStyle=RED;c.lineWidth=0.7;for(let i=0;i<5;i++){const a=i*1.25;c.beginPath();c.moveTo(x+Math.cos(a)*s,y-6.5*s+Math.sin(a)*s);c.lineTo(x+Math.cos(a)*2.4*s,y-6.5*s+Math.sin(a)*2.4*s);c.stroke();}}
  },
  museum(c,x,y,s,t){
    ground(c,x,y,15,s);
    for(let i=0;i<3;i++){const fx=x+(i-1)*9*s;c.strokeStyle=FG;c.lineWidth=0.9;c.strokeRect(fx-3*s,y-11*s,6*s,4.5*s);
      c.fillStyle=`rgba(${['255,18,56',lt?'43,45,54':'255,255,255','153,11,34'][i]},${(i===1?0.35:i===2?0.85:0.6)+Math.sin(t+i)*0.1})`;c.fillRect(fx-2.4*s,y-10.4*s,4.8*s,3.3*s);}
    for(let i=0;i<3;i++){const k=Math.sin(t*0.3+i*2),px=x+k*12*s;person(c,px,y,s*0.95,{walk:Math.cos(t*0.3+i*2)*0.2,arm:Math.PI/2+0.2,arm2:Math.PI/2-0.2});}
  },
  shopping(c,x,y,s,t){
    ground(c,x,y,15,s);
    c.strokeStyle=SOFT;c.lineWidth=0.8;c.strokeRect(x-6*s,y-9*s,12*s,9*s);c.fillStyle='rgba(255,18,56,.35)';c.fillRect(x-6*s,y-10.6*s,12*s,1.6*s); // the storefront and awning
    for(let i=0;i<3;i++){const ph=t*0.4+i*2.1,px=x+Math.sin(ph)*14*s,w=t*6+i;person(c,px,y,s*0.95,{walk:Math.sin(w)*0.6,arm:Math.PI/2-0.15,arm2:Math.PI/2+0.15});
      c.fillStyle=i%2?RED:FG;c.fillRect(px+1*s,y-2.6*s,1.4*s,1.6*s);c.fillRect(px-2.4*s,y-2.4*s,1.3*s,1.5*s);}
  },
  stage(c,x,y,s,t){
    // comedy or theater: one performer in a spotlight, the audience laughing
    c.fillStyle=lt?'rgba(43,45,54,.1)':'rgba(255,255,255,.14)';c.beginPath();c.moveTo(x-1*s,y-18*s);c.lineTo(x-6*s,y-5*s);c.lineTo(x+6*s,y-5*s);c.lineTo(x+1*s,y-18*s);c.fill();
    c.fillStyle='rgba(255,18,56,.5)';c.fillRect(x-13*s,y-15*s,3*s,10*s);c.fillRect(x+10*s,y-15*s,3*s,10*s); // the curtains
    c.fillStyle=lt?'rgba(43,45,54,.25)':'rgba(255,255,255,.25)';c.fillRect(x-12*s,y-5*s,24*s,1*s);
    person(c,x,y-5*s,s,{arm:-0.6+Math.sin(t*2.5)*0.7,arm2:Math.PI*0.5+Math.sin(t*2.5+1)*0.5});
    for(let i=0;i<6;i++){const shake=Math.sin(t*9+i)*0.4*s*(Math.sin(t*1.2)>0?1:0);person(c,x+(i-2.5)*4*s,y+5*s+shake,s*0.75,{arm:Math.PI/2,arm2:Math.PI/2});}
    if(Math.sin(t*1.2)>0.3){c.fillStyle=lt?'rgba(43,45,54,.85)':'rgba(255,255,255,.85)';c.font=`${2.3*s}px monospace`;c.fillText('HA HA',x+6*s,y-1*s);}
  },
  fastfood(c,x,y,s,t){
    // a car rolls up to the drive-thru window, the bag comes out, the car drives off
    ground(c,x,y,17,s);
    c.strokeStyle=SOFT;c.lineWidth=0.8;c.strokeRect(x+3*s,y-9*s,12*s,9*s);c.fillStyle='rgba(255,18,56,.45)';c.fillRect(x+3*s,y-10.6*s,12*s,1.6*s);
    c.fillStyle=lt?'rgba(43,45,54,.45)':'rgba(255,255,255,.55)';c.fillRect(x+3.6*s,y-6*s,2.4*s,2.6*s);
    const k=(t*0.18)%1,stop=k>0.35&&k<0.6,cx=x-20*s+Math.min(k,0.35)/0.35*21*s+(k>0.6?(k-0.6)*60*s:0);
    car(c,cx,y,s,FG);
    if(stop){const b=Math.min(1,(k-0.35)*8);c.fillStyle=RED;c.fillRect(x+3.8*s-b*2.2*s,y-5*s,1.4*s,1.6*s);}
    c.fillStyle=FG;c.font=`${2.2*s}px monospace`;c.fillText('DRIVE THRU',x+3.4*s,y-11.4*s);
  },
  grocery(c,x,y,s,t){
    // a shopper pushes a cart along the aisle, past full shelves
    ground(c,x,y,17,s);
    for(let r=0;r<3;r++){c.strokeStyle=SOFT;c.lineWidth=0.7;c.beginPath();c.moveTo(x-15*s,y-(3+r*3)*s);c.lineTo(x+15*s,y-(3+r*3)*s);c.stroke();
      for(let i=0;i<10;i++){c.fillStyle=['rgba(255,18,56,.55)',lt?'rgba(43,45,54,.45)':'rgba(255,255,255,.45)','rgba(214,15,47,.6)','rgba(153,11,34,.75)'][(i+r*2)%4];c.fillRect(x-14*s+i*3*s,y-(5.4+r*3)*s,1.8*s,2.2*s);}}
    const k=Math.sin(t*0.4),px=x+k*12*s,dir=Math.cos(t*0.4)>=0?1:-1;
    person(c,px,y,s,{walk:Math.sin(t*6)*0.5,arm:dir>0?0:Math.PI,arm2:dir>0?Math.PI:0});
    const cx=px+dir*3.4*s;c.strokeStyle=FG;c.lineWidth=0.8;c.strokeRect(cx-1.6*s,y-3.6*s,3.2*s,2.2*s);
    c.fillStyle=RED;c.fillRect(cx-1.2*s,y-4.4*s,1.1*s,1*s);c.fillStyle='#d60f2f';c.fillRect(cx+0.2*s,y-4.2*s,0.9*s,0.8*s);
    c.fillStyle=FG;c.beginPath();c.arc(cx-1.1*s,y-0.5*s,0.4*s,0,7);c.fill();c.beginPath();c.arc(cx+1.1*s,y-0.5*s,0.4*s,0,7);c.fill();
  },
  movies(c,x,y,s,t){
    // rows of heads in the dark, lit by a flickering screen
    const fl=0.55+Math.sin(t*7)*0.12+Math.sin(t*2.3)*0.1;
    c.fillStyle=lt?`rgba(43,45,54,${fl*0.6})`:`rgba(255,255,255,${fl})`;c.fillRect(x-13*s,y-17*s,26*s,9*s);
    c.fillStyle=lt?`rgba(255,18,56,${fl})`:`rgba(255,18,56,${fl*0.6})`;c.beginPath();c.arc(x+Math.sin(t*0.8)*8*s,y-12.5*s,2*s,0,7);c.fill();
    c.fillStyle=lt?`rgba(43,45,54,${fl*0.1})`:`rgba(255,255,255,${fl*0.12})`;c.beginPath();c.moveTo(x-13*s,y-8*s);c.lineTo(x+13*s,y-8*s);c.lineTo(x+16*s,y+2*s);c.lineTo(x-16*s,y+2*s);c.fill();
    for(let r=0;r<2;r++)for(let i=0;i<7;i++){const hx=x+(i-3)*4*s+r*2*s,hy=y-(1-r)*3*s;c.fillStyle=FG;c.beginPath();c.arc(hx,hy-1.2*s,1*s,0,7);c.fill();c.fillRect(hx-1.3*s,hy-0.3*s,2.6*s,1.4*s);}
    const pop=(t*0.7)%1;c.fillStyle=RED;c.beginPath();c.arc(x+7*s,y-2*s-pop*4*s,0.45*s,0,7);c.fill();
  },
  arcade(c,x,y,s,t){
    // a row of arcade machines, screens flashing, a player jumping on a win
    ground(c,x,y,16,s);
    for(let i=0;i<4;i++){const ax=x+(i-1.5)*7*s;c.strokeStyle=FG;c.lineWidth=0.8;c.strokeRect(ax-2.2*s,y-9*s,4.4*s,9*s);
      c.fillStyle=(Math.floor(t*3)+i)%2?'rgba(255,18,56,.8)':lt?'rgba(43,45,54,.55)':'rgba(255,255,255,.8)';c.fillRect(ax-1.6*s,y-8.2*s,3.2*s,3*s);
      c.fillStyle=RED;c.beginPath();c.arc(ax-0.8*s,y-4*s,0.45*s,0,7);c.fill();c.beginPath();c.arc(ax+0.8*s,y-4*s,0.45*s,0,7);c.fill();}
    const win=Math.sin(t*1.3)>0.6,jump=win?Math.abs(Math.sin(t*9))*1.8*s:0;
    person(c,x-0.2*s,y-jump,s,{arm:win?-Math.PI/2-0.4:-0.4,arm2:win?-Math.PI/2-0.4:Math.PI+0.4});
    if(win){c.fillStyle=lt?'#d60f2f':RED;c.font=`bold ${2.4*s}px monospace`;c.fillText('WIN!',x-3*s,y-13*s);}
  },
  amusement(c,x,y,s,t){
    // a Ferris wheel turning, lights chasing round its rim
    const cy=y-11*s,R=9*s;c.strokeStyle=SOFT;c.lineWidth=0.8;
    c.beginPath();c.moveTo(x-5*s,y);c.lineTo(x,cy);c.lineTo(x+5*s,y);c.stroke();
    c.beginPath();c.arc(x,cy,R,0,7);c.stroke();
    for(let i=0;i<8;i++){const a=t*0.5+i*Math.PI/4,px=x+Math.cos(a)*R,py=cy+Math.sin(a)*R;
      c.strokeStyle=lt?'rgba(43,45,54,.25)':'rgba(255,255,255,.25)';c.beginPath();c.moveTo(x,cy);c.lineTo(px,py);c.stroke();
      c.fillStyle=i===Math.floor(t*6)%8?FG:(i%2?RED:lt?'rgba(43,45,54,.35)':'rgba(255,255,255,.45)');c.fillRect(px-1*s,py,2*s,1.6*s);}
    ground(c,x,y,16,s);
    for(let i=0;i<3;i++)person(c,x+(i-1)*8*s+Math.sin(t+i)*s,y,s*0.8,{walk:Math.sin(t*5+i)*0.4,arm:-Math.PI/2+0.4});
  },
  fitness(c,x,y,s,t){
    // a lifter presses a barbell overhead; a runner on a treadmill beside
    ground(c,x,y,16,s);
    const up=(Math.sin(t*2)+1)/2,bx=x-7*s,by=y-3*s-up*3.4*s;
    person(c,bx,y,s,{arm:-Math.PI/2-0.6-up*0.4,arm2:-Math.PI/2-0.6-up*0.4});
    c.strokeStyle=FG;c.lineWidth=0.8;c.beginPath();c.moveTo(bx-4*s,by-1.4*s);c.lineTo(bx+4*s,by-1.4*s);c.stroke();
    c.fillStyle=RED;c.fillRect(bx-4.6*s,by-2.6*s,1*s,2.4*s);c.fillRect(bx+3.6*s,by-2.6*s,1*s,2.4*s);
    c.fillStyle=lt?'rgba(43,45,54,.3)':'rgba(255,255,255,.3)';c.fillRect(x+3*s,y-0.8*s,10*s,0.8*s);c.strokeStyle=SOFT;c.beginPath();c.moveTo(x+12*s,y-0.8*s);c.lineTo(x+12.6*s,y-6*s);c.stroke();
    person(c,x+8*s,y-0.8*s,s,{walk:Math.sin(t*12)*0.9,arm:Math.sin(t*12)*0.9+0.3,arm2:-Math.sin(t*12)*0.9+0.3});
  },
  family(c,x,y,s,t){
    // a child swinging, another going down the slide, a parent watching
    ground(c,x,y,17,s);
    c.strokeStyle=SOFT;c.lineWidth=0.8;c.beginPath();c.moveTo(x-14*s,y);c.lineTo(x-11*s,y-10*s);c.lineTo(x-4*s,y-10*s);c.lineTo(x-1*s,y);c.stroke();
    const sw=Math.sin(t*2.2)*0.7,px=x-7.5*s+Math.sin(sw)*6*s,py=y-10*s+Math.cos(sw)*6*s;
    c.beginPath();c.moveTo(x-7.5*s,y-10*s);c.lineTo(px,py);c.stroke();
    person(c,px,py+1.6*s,s*0.65,{walk:0.6,arm:-Math.PI/2+0.3,arm2:-Math.PI/2-0.3});
    c.beginPath();c.moveTo(x+3*s,y);c.lineTo(x+3*s,y-7*s);c.lineTo(x+5*s,y-7*s);c.quadraticCurveTo(x+9*s,y-5*s,x+12*s,y);c.stroke();
    const k=(t*0.35)%1,sx=x+5*s+k*7*s,sy=y-7*s+k*6.6*s;person(c,sx,sy,s*0.6,{walk:0.9,arm:-Math.PI/2-0.5,arm2:-Math.PI/2+0.3});
    person(c,x+15*s,y,s,{arm:Math.PI/2+0.3,arm2:-0.2});
  },
  cars(c,x,y,s,t){
    // a car show: two cars on display, headlights pulsing, a fan taking a photo
    ground(c,x,y,17,s);
    car(c,x-7*s,y,s,RED);car(c,x+7*s,y,s,FG);
    for(const hx of [x-2.6*s,x+11.4*s]){const a=lt?0.12+Math.sin(t*1.5)*0.05:0.18+Math.sin(t*1.5)*0.08;c.fillStyle=lt?`rgba(43,45,54,${a})`:`rgba(255,255,255,${a})`;c.beginPath();c.moveTo(hx,y-1.8*s);c.lineTo(hx+7*s,y-4*s);c.lineTo(hx+7*s,y+0.5*s);c.fill();}
    const fx=x+Math.sin(t*0.5)*3*s;person(c,fx,y,s*0.95,{walk:Math.sin(t*4)*0.2,arm:-0.9,arm2:Math.PI/2});
    if(Math.sin(t*2)>0.9){c.fillStyle=lt?'rgba(255,18,56,.85)':'rgba(255,255,255,.9)';c.beginPath();c.arc(fx+1.2*s,y-4.4*s,1.2*s,0,7);c.fill();}
  },
  travel(c,x,y,s,t){
    // a traveler wheels a suitcase while a plane climbs away overhead
    ground(c,x,y,17,s);
    const k=(t*0.15)%1,pxp=x-16*s+k*34*s,pyp=y-6*s-k*12*s;
    c.save();c.translate(pxp,pyp);c.rotate(-0.33);c.fillStyle=FG;
    c.beginPath();c.ellipse(0,0,4*s,0.8*s,0,0,7);c.fill();c.beginPath();c.moveTo(-0.6*s,0);c.lineTo(-2*s,2.8*s);c.lineTo(0.8*s,0);c.fill();c.beginPath();c.moveTo(-3.2*s,0);c.lineTo(-4*s,-1.8*s);c.lineTo(-2.4*s,0);c.fill();c.restore();
    const tx=x+Math.sin(t*0.45)*12*s,dir=Math.cos(t*0.45)>=0?1:-1;
    person(c,tx,y,s,{walk:Math.sin(t*6)*0.6,arm:dir>0?Math.PI*0.75:Math.PI*0.25,arm2:Math.PI/2});
    const sx=tx-dir*2.6*s;c.strokeStyle=FG;c.lineWidth=0.7;c.beginPath();c.moveTo(tx-dir*1*s,y-3*s);c.lineTo(sx,y-2.4*s);c.stroke();
    c.fillStyle=RED;c.fillRect(sx-1*s,y-2.4*s,2*s,2*s);
  },
  salon(c,x,y,s,t){
    // a client in the chair, a stylist with a blow dryer, a mirror
    ground(c,x,y,15,s);
    c.strokeStyle=SOFT;c.lineWidth=0.8;c.strokeRect(x-9*s,y-12*s,6*s,7*s);c.fillStyle=lt?'rgba(43,45,54,.06)':'rgba(255,255,255,.08)';c.fillRect(x-9*s,y-12*s,6*s,7*s);
    c.fillStyle='rgba(255,18,56,.6)';c.fillRect(x-2*s,y-2.6*s,4*s,0.8*s);c.fillRect(x-0.3*s,y-1.8*s,0.6*s,1.8*s);
    person(c,x,y-1.8*s,s*0.85,{walk:0.9,arm:0.9,arm2:Math.PI-0.9});
    const sx=x+5*s+Math.sin(t*0.8)*1.4*s;person(c,sx,y,s,{arm:Math.PI+0.5+Math.sin(t*3)*0.3,arm2:Math.PI/2});
    const dx=sx-3.4*s,dy=y-5.6*s+Math.sin(t*3)*0.6*s;c.fillStyle=FG;c.fillRect(dx-0.6*s,dy-0.5*s,1.8*s,1*s);
    for(let i=0;i<3;i++){const k=(t*1.5+i/3)%1;c.strokeStyle=`rgba(255,18,56,${0.7*(1-k)})`;c.beginPath();c.moveTo(dx-0.8*s-k*3*s,dy-0.6*s+i*0.5*s);c.lineTo(dx-1.6*s-k*3*s,dy-0.6*s+i*0.5*s);c.stroke();}
  },
};

/* A car seen from the side, headlight lit. */
function car(c,x,y,s,color){
  c.fillStyle=color;c.beginPath();c.moveTo(x-4.4*s,y-1*s);c.lineTo(x-4.2*s,y-2.4*s);c.lineTo(x-2*s,y-2.6*s);c.lineTo(x-1*s,y-4*s);c.lineTo(x+2*s,y-4*s);c.lineTo(x+3.2*s,y-2.6*s);c.lineTo(x+4.4*s,y-2.3*s);c.lineTo(x+4.4*s,y-1*s);c.fill();
  c.fillStyle=lt?'rgba(255,255,255,.85)':'rgba(10,10,10,.85)';c.fillRect(x-0.7*s,y-3.6*s,2.4*s,1*s);
  c.fillStyle=color===RED?WHITE:RED;c.fillRect(x+3.9*s,y-2.2*s,0.5*s,0.5*s);
  c.fillStyle=lt?'#111216':'#111';c.strokeStyle=WHITE;c.lineWidth=0.5;for(const wx of [x-2.6*s,x+2.6*s]){c.beginPath();c.arc(wx,y-0.9*s,0.9*s,0,7);c.fill();c.stroke();}
}

/* Draws the scene for the place the tour is on. Called every frame by the page. */
function draw(c,scene,pt,s,t,a){
  if(!scene||!DRAW[scene.k])return;
  theme();c.save();c.globalAlpha=a;glow(c,true);
  s*=1.7;
  DRAW[scene.k](c,pt.x,pt.y-4*s,s,t,scene.g);
  c.restore();
}
window.NAVI_SCENES={sceneOf,draw,kinds:Object.keys(DRAW)};
})();
