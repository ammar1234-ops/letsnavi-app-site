/* NAVI's brain for the Atlas concept (Ammar, 19 Nov 2026: "2x smarter than
   Google's Ask Maps"). It reads one line the way a concierge would (city,
   date, time, budget per person, cuisines, vibe, who it's for, the order of
   the evening, the kind of show) and checks every part against LETSNAVI's
   own data: price level against the budget, opening hours at the planned
   time on that weekday, the event's own date and start time, and the travel
   between stops. When a part can't be met it says so and offers the nearest
   thing the data does hold. Nothing is invented: every name, rating, dish,
   time and price shown comes from data.js or details/<city>.json.
   Loaded after the page's scripts; uses the page's globals. */
(function(){
'use strict';
const CDN='https://cdn.letsnavi.com/';
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
const MON3=MONTHS.map(x=>x.slice(0,3));
const WDL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

/* ------------------------------------------------------------ dates */
const todayKey=m=>new Date().toLocaleDateString('en-CA',{timeZone:TZQ(m)});
const addDays=(k,n)=>{const d=new Date(k+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const wdOf=k=>(new Date(k+'T12:00:00Z').getUTCDay()+6)%7;
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
const longDate=k=>new Date(k+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});
const shortDate=k=>new Date(k+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
const r15=x=>Math.floor(x/15)*15,c15=x=>Math.ceil(x/15)*15;
const tm=min=>clock(((min%1440)+1440)%1440);

/* ------------------------------------------------------------ vocab */
// Each cuisine: what the person may say (ask), the place-type words (pt), a
// name test, a strict nationality word for names of places typed otherwise,
// dish words (only used when the place's type is generic) and close cousins
// offered when nothing matches.
const CUISINES={
  italian:{label:'Italian',ask:/italian|\bpasta\b|trattoria|osteria/,pt:/italian|trattoria|osteria|ristorante/,name:/italian|trattoria|osteria|ristorante|\bpasta|cucina|\bitalia/,word:/italian|trattoria|osteria|ristorante/,dish:/pasta|risotto|carbonara|tiramisu|gnocchi|lasagn|ravioli|bolognese|osso buco|cacio e pepe|burrata|linguine|fettuccine|pappardelle|rigatoni/,near:['mediterranean','french']},
  persian:{label:'Persian',ask:/persian|iranian/,pt:/persian|iranian/,name:/persian|iranian|kabob|kebab|kabab|shiraz|darband|kasra|tehran|isfahan/,word:/persian|iranian/,dish:/koobideh|kubideh|tahdig|joojeh|ghormeh|barg\b|fesenjan|zereshk|kabob|kebab|kabab/,near:['mediterranean']},
  mexican:{label:'Mexican',ask:/mexican|tex.?mex|tacos?\b|taqueria|burrito|enchilada/,pt:/mexican|tex.?mex|taco|burrito/,name:/taco|taqu|mexic|cantina|tex.?mex|burrito/,word:/mexic|taco|taqu/,dish:/\btacos?\b|enchilada|burrito|quesadilla|al pastor|birria|fajita|tamale|carnitas|barbacoa/,near:[]},
  japanese:{label:'Japanese',ask:/japanese|ramen|izakaya|udon/,pt:/japanese|ramen|izakaya/,name:/ramen|izakaya|japan|tokyo|udon|yakitori/,word:/japan|ramen|izakaya/,dish:/ramen|udon|tonkotsu|gyoza|yakitori|katsu|tempura|takoyaki/,near:['sushi']},
  sushi:{label:'Sushi',ask:/sushi|omakase|sashimi/,pt:/sushi/,name:/sushi|omakase/,word:/sushi|omakase/,dish:/sushi|sashimi|nigiri|omakase|hand roll|toro\b/,near:['japanese']},
  thai:{label:'Thai',ask:/\bthai\b/,pt:/\bthai/,name:/\bthai\b|siam|bangkok/,word:/\bthai\b/,dish:/pad thai|pad see ew|tom yum|tom kha|green curry|khao soi|panang/,near:['vietnamese','chinese']},
  indian:{label:'Indian',ask:/indian|pakistani|biryani|tandoor|curry/,pt:/indian|pakistani|bangladeshi|nepal/,name:/india|tandoor|masala|biryani|punjab|bombay|mumbai|delhi|pakistan|karahi/,word:/india|pakistan/,dish:/biryani|tikka|masala|naan|tandoori|korma|vindaloo|karahi|samosa|paneer|dosa/,near:['mediterranean']},
  chinese:{label:'Chinese',ask:/chinese|dim sum|dumplings?|szechuan|sichuan|cantonese/,pt:/chinese|dim.sum|cantonese|szechuan|sichuan/,name:/china|chinese|dim sum|dumpling|szechuan|sichuan|hunan|peking|canton/,word:/china|chinese/,dish:/dim sum|dumpling|xiao long|peking duck|mapo|kung pao|chow mein|lo mein/,near:['vietnamese','thai']},
  mediterranean:{label:'Mediterranean',ask:/mediterranean|greek|lebanese|turkish|middle eastern|arab|shawarma|falafel/,pt:/mediterranean|greek|lebanese|turkish|middle.eastern|arab|shawarma|falafel|afghan/,name:/mediterr|greek|leban|turk|shawarma|falafel|gyro|beirut|istanbul|athens/,word:/mediterr|greek|leban|turk/,dish:/hummus|shawarma|falafel|gyro|baba ghanoush|tabbouleh|baklava|souvlaki|moussaka/,near:['persian']},
  steak:{label:'Steakhouse',ask:/steak|chophouse/,pt:/steak/,name:/steak|chophouse|chop house/,word:/steak/,dish:/ribeye|filet mignon|wagyu|tomahawk|porterhouse|\bsteak\b/,near:['seafood']},
  seafood:{label:'Seafood',ask:/seafood|\bfish\b|oysters?|crawfish|cajun|creole|lobster|\bcrab/,pt:/seafood|fish|oyster|cajun|creole/,name:/seafood|fish|oyster|crawfish|cajun|creole|crab|lobster|boil/,word:/seafood|oyster|cajun|creole/,dish:/oyster|crawfish|gumbo|etouffee|lobster|redfish|ceviche/,near:['steak']},
  bbq:{label:'Barbecue',ask:/\bbbq\b|barbecue|barbeque|brisket|smokehouse/,pt:/barbecue|bbq|barbeque/,name:/bbq|barbecue|barbeque|smokehouse/,word:/bbq|barbecue/,dish:/brisket|burnt ends|pulled pork|beef rib/,near:[]},
  vegan:{label:'Vegan',ask:/vegan|plant.based|vegetarian/,pt:/vegan|vegetarian/,name:/vegan|plant|veggie/,word:/vegan|vegetarian/,dish:/vegan/,fact:/vegan_options|vegetarian_options/,near:[]},
  french:{label:'French',ask:/french|bistro|brasserie/,pt:/french|brasserie|bistro/,name:/french|bistro|brasserie|\bchez\b|maison/,word:/french|bistro|brasserie/,dish:/escargot|coq au vin|crepe|steak frites|bouillabaisse|souffl/,near:['italian']},
  korean:{label:'Korean',ask:/korean|\bkbbq\b|bibimbap/,pt:/korean/,name:/korea|seoul|kbbq|bulgogi/,word:/korea/,dish:/bulgogi|bibimbap|kimchi|galbi|japchae|tteokbokki/,near:['japanese']},
  vietnamese:{label:'Vietnamese',ask:/vietnamese|\bpho\b|banh mi/,pt:/vietnamese/,name:/\bpho\b|banh mi|saigon|vietnam|hanoi/,word:/vietnam|\bpho\b/,dish:/\bpho\b|banh mi|bun bo|com tam/,near:['thai','chinese']},
  pizza:{label:'Pizza',ask:/pizza/,pt:/pizza/,name:/pizz/,word:/pizz/,dish:/pizza|margherita/,near:['italian']},
  burger:{label:'Burgers',ask:/burgers?\b/,pt:/burger/,name:/burger/,word:/burger/,dish:/burger/,near:[]},
};
const ALL_PT=Object.values(CUISINES).map(c=>c.pt);
// Kinds of places. t = default minute of day, w = acceptable window for the
// planner, stay = minutes the planner allows.
const PLACE_KINDS=[
  {k:'dinner',re:/\bdinner\b|\bsupper\b|\bdine\b|\bdining\b|\beat\b|restaurants?|\bfood\b|date night|somewhere to eat/,label:'Dinner',t:1140,w:[1020,1260],stay:90,need:75,food:1},
  {k:'lunch',re:/\blunch\b/,label:'Lunch',t:750,w:[690,870],stay:60,need:60,food:1},
  {k:'brunch',re:/\bbrunch\b/,label:'Brunch',t:660,w:[570,780],stay:75,need:75,food:1},
  {k:'breakfast',re:/\bbreakfast\b/,label:'Breakfast',t:540,w:[420,660],stay:45,need:45,food:1},
  {k:'coffee',re:/\bcoffee\b|\bcaf[eé]s?\b|espresso|latte/,label:'Coffee',t:600,w:[420,1080],stay:45,need:45},
  {k:'drinks',re:/\bdrinks?\b|\bbars?\b|cocktails?|\bpubs?\b|nightcap|wine bar|\blounge\b|happy hour|\bbeers?\b/,label:'Drinks',t:1260,w:[960,1560],stay:75,need:60},
  {k:'dessert',re:/dessert|ice cream|gelato|bakery|sweets/,label:'Dessert',t:1230,w:[720,1380],stay:40,need:40},
  {k:'park',re:/\bparks?\b|outdoors?|\bhike\b|trails?\b|nature/,label:'Outdoors',t:600,w:[420,1080],stay:60,need:60},
  {k:'museum',re:/museums?|galler(y|ies)|exhibits?/,label:'Museums',t:660,w:[600,1020],stay:90,need:75},
  {k:'shopping',re:/shopping|\bshops?\b|boutiques?|\bmall\b/,label:'Shopping',t:780,w:[600,1200],stay:60,need:60},
];
const EVENT_KINDS=[
  {k:'electronic',re:/\braves?\b|\bedm\b|electronic|\bdjs?\b|techno|house music|dance music|club night|clubbing/,label:'a rave (electronic/DJ)'},
  {k:'concert',re:/concerts?|live music|\bgigs?\b|\bbands?\b|\bmusic\b|\bjazz\b|\bblues\b|\brock\b|\bcountry music\b|\bhip.?hop\b|\br&b\b|\brap\b|acoustic|singer.?songwriter|open mic|\bkaraoke\b|\bindie\b|\bpunk\b|\bmetal\b/,label:'a concert'},
  {k:'comedy',re:/comedy|stand.?up|comedian/,label:'a comedy show'},
  {k:'theater',re:/theat(er|re)\b|musical|broadway|\bplays?\b|opera|ballet|symphony/,label:'theater'},
  {k:'sports',re:/\bgame\b|sports?\b|basketball|football|hockey|baseball|soccer|volleyball/,label:'a game'},
];
const SEQ=/\bthen\b|\band after(?: that)?\b|\bafter that\b|\bafterwards?\b|\bfollowed by\b|\bafter dinner\b|\bafter the show\b/g;
const DJS=/afrojack|kaskade|john summit|ti[eë]sto|martin garrix|deadmau5|\bzedd\b|illenium|skrillex|diplo|alesso|steve aoki|marshmello|calvin harris|david guetta|armin van buuren|above & beyond|odesza|r[uü]f[uü]s du sol|\bfisher\b|chris lake|dom dolla|gryffin|seven lions|excision|subtronics|\bgriz\b|\brezz\b|alison wonderland|black coffee|carl cox|charlotte de witte|amelie lens|eric prydz|porter robinson|madeon|san holo|louis the child|\bkygo\b|galantis|mau p|james hype|sofi tukker|disclosure|purple disco machine|vintage culture|boris brejcha|\banyma\b|keinemusik|solomun|tale of us|maceo plex|lane 8|nghtmre|slander|zeds dead|liquid stranger|svdden death|sullivan king|kayzo|sub focus|wilkinson|chase & status|\bhamdi\b|levity|cloonee|deorro|loud luxury|tchami|malaa|claptone|meduza|cid\b|ARMNHMR/i;
const CLUBS=/ductwork|stereo live|\bcl[eé]\b|nightclub|night club|\bspace\b|elsewhere|brooklyn mirage|avant gardner|echostage|\bclub vinyl\b|1902|the church nightclub|marquee nightclub|omnia|zouk|hakkasan|\bxs\b/i;
const ADDON=/\bvip\b|upgrade|\bsuites?\b|package|parking|ticket ?\+ ?hotel|hotel package|early entry/i;
const NOT_EDM=/broadway rave|toddler rave|kids?'? rave|baby rave|family rave/i;

/* Review facts and how NAVI says them, with weights for the vibes. */
const SAY={upscale:'people call it upscale',romantic:'people call it romantic',date_spot:'people call it a good date spot',cozy:'people call it cozy',peaceful:'people call it peaceful',quiet:'people say it is quiet',
  wine_list:'people mention the wine list',cocktails:'people like the cocktails',reservations:'people recommend booking',private_dining:'there is private dining',fireplace:'people mention the fireplace',rooftop:'people mention the rooftop',
  scenic_view:'people like the view',city_view:'people like the city view',skyline:'people like the skyline view',water_view:'people like the water view',trendy:'people call it trendy',hidden_gem:'people call it a hidden gem',
  attentive_service:'people praise the attentive service',friendly_staff:'people say the staff are friendly',good_value:'people say it is good value',large_portions:'people mention big portions',dessert:'people mention the desserts',
  live_music:'people mention live music',lively:'people call it lively',dj:'people mention a DJ',dancing:'people mention dancing',happy_hour:'people mention happy hour',late_night:'people say it stays open late',
  outdoor_seating:'people like the outdoor seating',patio:'people like the patio',brunch:'people come for brunch',breakfast:'people come for breakfast',coffee:'people mention the coffee',clean:'people say it is clean',
  casual:'people call it casual',craft_beer:'people mention the craft beer',bar_seating:'people mention bar seating',vegetarian_options:'people mention vegetarian options',vegan_options:'people mention vegan options',halal:'people say it is halal',
  crowded:'people say it gets crowded',long_wait:'people mention a wait',loud:'people say it gets loud',slow_service:'people mention slow service',kid_friendly:'people say it is good for kids'};
const W={
  date:{plus:{upscale:3,romantic:3,date_spot:1.2,cozy:2,peaceful:1.5,quiet:1.5,wine_list:2,cocktails:1,reservations:1,private_dining:1,fireplace:1.5,rooftop:1.5,scenic_view:1.5,city_view:1,skyline:1,water_view:1,trendy:1,hidden_gem:1,attentive_service:0.8},
        minus:{loud:2,crowded:1,casual:1.5,long_wait:1,slow_service:1.5,kid_friendly:1.2,playground:2,kids_menu:1,arcade_games:2,sports_on_tv:1.5,all_you_can_eat:1.5},
        fe:{great_cocktails:0.6,private_dining:0.4,fireplace:0.6,reservations:0.4,rooftop:0.8,kid_friendly:-0.3,all_you_can_eat:-1,sports_viewing:-0.8}},
  quiet:{plus:{quiet:3,peaceful:3,cozy:1.5,good_for_work:1},minus:{loud:3,crowded:2,lively:1.5,dj:2,live_music:1,long_wait:1},fe:{}},
  lively:{plus:{lively:2,live_music:1.5,dj:1,dancing:1,happy_hour:0.5,cocktails:0.5},minus:{quiet:1,peaceful:1},fe:{live_music:0.6,great_cocktails:0.3}},
  casual:{plus:{casual:1.5,good_value:1,large_portions:0.5},minus:{upscale:1},fe:{}},
  base:{plus:{attentive_service:0.4,friendly_staff:0.3,good_value:0.3},minus:{slow_service:0.8,long_wait:0.4},fe:{}},
};
const POSITIVE=new Set(Object.keys(SAY).filter(k=>!['crowded','long_wait','loud','slow_service','kid_friendly','casual'].includes(k)));
const BAND=[null,[0,15],[15,30],[30,60],[60,Infinity]];
const BANDTXT=[null,'about $15 or less a person','about $15–30 a person','about $30–60 a person','over $60 a person'];

/* ------------------------------------------------------------ understanding */
function findTime(seg){
  const s=seg.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g,' ');
  let x=s.match(/\b(\d{1,2})(?::(\d\d))?\s*(am|pm|a\.m\.|p\.m\.)/i)||s.match(/\bat (\d{1,2})(?::(\d\d))?\b(?!\s*(?:st|nd|rd|th|%|\$))/i);
  if(!x)return null;let h=+x[1],mm=+(x[2]||0);if(h>23||mm>59)return null;
  const ap=(x[3]||'').toLowerCase();
  if(ap.startsWith('p')&&h<12)h+=12;else if(ap.startsWith('a')&&h===12)h=0;else if(!ap&&h>=1&&h<=11)h=h<=6||h>=7?h+12:h;
  if(!ap&&/brunch|breakfast|coffee|morning/.test(seg)&&h>=19)h-=12;
  return h*60+mm;
}
function understand(raw){
  const q=String(raw||'').trim(),lq=q.toLowerCase().replace(/[’']/g,"'");
  const explicitCity=cityIn(lq),m=explicitCity||current||cityOf();
  const it={q,lq,m,explicitCity:!!explicitCity,nearMe:/near me|nearby|close by|around me|around here/.test(lq),notes:[],parts:[]};
  // the date, in the city's own calendar
  const today=todayKey(m);let date=null,how='';
  const md=lq.match(new RegExp(`\\b(${MON3.join('|')})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`))||null;
  const dm=lq.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MON3.join('|')})[a-z]*\\b`));
  const sl=lq.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  const ymd=(mo,d)=>{const y=+today.slice(0,4);let k=`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(daysBetween(today,k)<-60)k=`${y+1}${k.slice(4)}`;return k;};
  if(md)date=ymd(MON3.indexOf(md[1])+1,+md[2]),how='named';
  else if(dm)date=ymd(MON3.indexOf(dm[2])+1,+dm[1]),how='named';
  else if(sl&&+sl[1]<=12&&+sl[2]<=31)date=ymd(+sl[1],+sl[2]),how='named';
  let rel=null;
  if(/\btomorrow\b|\btmrw\b|\btmr\b/.test(lq))rel=addDays(today,1);
  else if(/\btonight\b|\btoday\b|\bthis evening\b|\bright now\b|\bnow\b/.test(lq))rel=today;
  else if(/\bthis weekend\b|\bweekend\b/.test(lq)){const w=wdOf(today);rel=w>=5?today:addDays(today,5-w);}
  else{const w=WDL.findIndex(d=>new RegExp(`\\b${d.toLowerCase()}s?\\b|\\b${d.slice(0,3).toLowerCase()}\\b`).test(lq));
    if(w>=0){let n=(w-wdOf(today)+7)%7;if(/\bnext\b/.test(lq)&&n<7)n+=n===0?7:0;rel=addDays(today,n);}}
  if(date&&rel&&rel!==date)it.notes.push(`You said ${shortDate(date)} and also ${rel===today?'today':rel===addDays(today,1)?'tomorrow':shortDate(rel)}; I went with ${shortDate(date)}.`);
  it.date=date||rel||today;it.dateSaid=!!(date||rel);it.wd=wdOf(it.date);it.today=today;it.offset=daysBetween(today,it.date);
  // budget per person
  let b=null;const pp=/(a|per|each)\s*(person|head|pp)|\bpp\b|\beach\b/.test(lq),total=/for (two|2|us|both)|\btotal\b|all in/.test(lq);
  const bm=lq.match(/(?:under|less than|below|max(?:imum)?|no more than|up to|at most|within|<)\s*\$\s*(\d+)/)||lq.match(/\$\s*(\d+)\s*(?:or less|max|tops|or under|budget)/)||lq.match(/\$\s*(\d+)\s*(?:a|per)\s*(?:person|head)/)||lq.match(/(?:under|less than|below)\s*(\d+)\s*(?:dollars|bucks)/);
  if(bm){let n=+bm[1];if(total&&!pp)n=Math.round(n/2);b={n,pp,total:total&&!pp,maxPl:n<=15?1:n<=30?2:n<=60?3:4,prefer:n<=20?1:n<=55?2:n<=90?3:4};}
  else if(/\bcheap\b|inexpensive|\bbudget\b|affordable|\bcheap eats\b/.test(lq))b={cheap:1,maxPl:1,prefer:1};
  else if(/fancy|upscale|splurge|fine dining|high.end|classy|bougie|luxur/.test(lq))b={fancy:1,minPl:3,prefer:4};
  it.budget=b;if(b&&b.n&&!b.pp&&!b.total)it.notes.push(`I read $${b.n} as per person.`);
  // vibe and company
  it.date_=/\bnice\b|romantic|\bdate\b|anniversary|intimate|special occasion|girlfriend|boyfriend|\bwife\b|husband|partner|fianc|\bgf\b|\bbf\b|upscale|fancy|classy/.test(lq);
  it.vibes=[];if(it.date_)it.vibes.push('date');
  if(/\bquiet\b|peaceful|\bcalm\b|low.key|relaxed|not loud|not too loud/.test(lq))it.vibes.push('quiet');
  if(/casual|laid.back|no.frills|\bchill\b/.test(lq))it.vibes.push('casual');
  if(/lively|buzzing|energetic|\bvibey\b|\bparty\b|\bfun\b/.test(lq))it.vibes.push('lively');
  it.with=/girlfriend|\bgf\b/.test(lq)?'your girlfriend':/boyfriend|\bbf\b/.test(lq)?'your boyfriend':/\bwife\b/.test(lq)?'your wife':/husband/.test(lq)?'your husband':/partner|fianc/.test(lq)?'your partner':
    /\bkids?\b|children|family|toddler/.test(lq)?'the family':/friends|\bgroup\b|\bcrew\b/.test(lq)?'friends':/\bdate\b/.test(lq)?'a date':'';
  it.kids=it.with==='the family';
  // cuisines (in the order said)
  it.cuisines=Object.entries(CUISINES).map(([k,c])=>{const x=lq.match(c.ask);return x?[k,x.index,x[0]]:null;}).filter(Boolean).sort((a,b)=>a[1]-b[1]);
  if(it.cuisines.some(c=>c[0]==='sushi')&&it.cuisines.some(c=>c[0]==='japanese'&&/japanese/.test(c[2])===false))it.cuisines=it.cuisines.filter(c=>c[0]!=='japanese');
  it.cuisineWords=it.cuisines.map(c=>/tacos?/.test(c[2])?'tacos':CUISINES[c[0]].label);
  it.cuisines=it.cuisines.map(c=>c[0]);
  // parts, in the order said; "then" and friends confirm the order
  const hits=[];
  PLACE_KINDS.forEach(k=>{const x=lq.match(k.re);if(x)hits.push({type:'place',kind:k,at:x.index});});
  let evk=EVENT_KINDS.map(k=>{const x=lq.match(k.re);return x?{k:k.k,at:x.index,label:k.label}:null;}).filter(Boolean);
  if(evk.length>1&&evk.some(e=>e.k==='concert')&&!/concert|live music|\bband|\bgig/.test(lq))evk=evk.filter(e=>e.k!=='concert');
  if(!evk.length&&/\bshows?\b|\bevents?\b|something to do|\bgo out\b|\btickets?\b/.test(lq)){const x=lq.match(/\bshows?\b|\bevents?\b|something to do|\bgo out\b|\btickets?\b/);evk=[{k:'show',at:x.index,label:'a show'}];}
  if(/\bshows?\b/.test(lq)&&evk.length&&evk.every(e=>e.k==='concert')&&!/concert|music|\bband|\bgig/.test(lq))evk=[{k:'show',at:evk[0].at,label:'a show'}];
  if(evk.length)hits.push({type:'event',kinds:evk.sort((a,b)=>a.at-b.at),at:Math.min(...evk.map(e=>e.at))});
  // a cuisine with no meal word: a meal by the time of day said
  if(it.cuisines.length&&!hits.some(h=>h.type==='place'&&h.kind.food)){
    const k=/brunch/.test(lq)?'brunch':/lunch|noon|afternoon/.test(lq)?'lunch':/breakfast|morning/.test(lq)?'breakfast':'dinner';
    const at=lq.search(CUISINES[it.cuisines[0]].ask);hits.push({type:'place',kind:PLACE_KINDS.find(p=>p.k===k),at:Math.max(0,at)});}
  // "dinner" and "eat" both: keep one food part
  const seenFood=[];
  const parts=hits.sort((a,b)=>a.at-b.at).filter(h=>{if(h.type!=='place'||!h.kind.food)return true;if(seenFood.length)return false;seenFood.push(h);return true;});
  // "drinks" as part of "dinner and drinks" stays a separate stop; a bar
  // asked with cocktails as a dinner vibe ("nice dinner with cocktails") too.
  const seqAt=[...lq.matchAll(SEQ)].map(x=>x.index);
  it.sequence=seqAt.length>0;
  const time=findTime(lq);
  parts.forEach((p,i)=>{p.i=i;if(time!=null&&(p.type==='place')&&!p.time&&!parts.some(o=>o.time!=null))p.time=time;});
  if(time!=null&&!parts.some(p=>p.time!=null)&&parts.length)parts[0].time=time;
  if(parts.length===1&&parts[0].type==='place'&&!parts[0].time){
    if(/late night|late-night|after midnight/.test(lq))parts[0].time=1350;
    else if(/\btonight\b|\bthis evening\b|\bnight\b/.test(lq)&&!parts[0].kind.food)parts[0].time=Math.max(parts[0].kind.t,1200);
  }
  if(/late night|late-night/.test(lq))it.late=true;
  // the cuisine and budget belong to the food part
  parts.forEach(p=>{if(p.type==='place'&&p.kind.food){p.cuisines=it.cuisines;p.cuisineWords=it.cuisineWords;p.budget=it.budget;}
    if(p.type==='place'&&!p.kind.food&&p.kind.k==='drinks'&&it.budget&&!parts.some(o=>o.kind&&o.kind.food))p.budget=it.budget;});
  // "Cat cafe" is no plain cafe: this offline copy cannot check it, so it says so (24 December 2026)
  const sk=lq.match(/\b(cats?|kitty|kitten|dogs?|puppy|board ?games?|gaming|internet|speakeasy|karaoke|arcade|hookah) (caf[eé]|bar|lounge)s?\b/);
  if(sk&&parts.length)it.notes.push(`I can't check for a ${sk[0]} without the live service, so these are the plain kind.`);
  it.parts=parts;
  it.serve=parts.length>0;
  return it;
}

/* ------------------------------------------------------------ checks */
function openFor(d,wd,min,need){
  if(!d||!d.h||!d.h.length)return {ok:null};
  if(min>=1440){min-=1440;wd=(wd+1)%7;}
  for(const r of d.h){const o=r[1],c=r[2]<=r[1]?r[2]+1440:r[2];
    if(r[0]===wd&&min>=o&&min+need<=c||r[0]===(wd+6)%7&&c>1440&&min+1440>=o&&min+1440+need<=c){
      // the close is read across midnight and the next days' hours, so a place open all day never "closes 12 AM" (critic M7)
      const sp=NAVI_TIME.spans(d.h,wd).find(x=>x[0]<=min&&min<x[1]);
      return sp?{ok:true,close:sp[1],allDay:sp[1]-min>1440}:{ok:true,close:r[0]===wd?c:c-1440};}}
  // open that day at all? then say when
  const rows=d.h.filter(r=>r[0]===wd).sort((a,b)=>a[1]-b[1]);
  return {ok:false,rows};
}
function fit(pl,b){
  if(!b)return 'na';if(!pl)return 'unknown';
  if(b.fancy)return pl>=3?'fits':'under';
  if(b.cheap)return pl<=1?'fits':pl===2?'maybe':'over';
  const [lo,hi]=BAND[pl];return hi<=b.n?'fits':lo<b.n?'maybe':'over';
}
const ptOf=d=>String(d.pt||'').toLowerCase();
const FROM={'new-york-ny':'Lower Manhattan','houston-tx':'downtown Houston'};
const fromName=m=>FROM[m]||('the centre of '+title(nice(m)));
const fastFood=pt=>/fast_food|fast food|food_court|food court|food truck|buffet|cafeteria|vending|convenience|gas station/.test(pt);
function cuisineHit(cu,f,d){
  const C=CUISINES[cu],pt=ptOf(d),n=f.properties.n.toLowerCase();
  if(C.pt.test(pt))return {s:3,by:'type'};
  const other=ALL_PT.some(r=>r!==C.pt&&r.test(pt));
  if(other)return C.word.test(n)?{s:1.6,by:'name'}:null;
  if(C.name.test(n))return {s:2.4,by:'name'};
  const dish=(d.d||[]).filter(([x,r])=>C.dish.test(String(x).toLowerCase())&&r>=3).sort((a,b)=>b[1]-a[1])[0];
  if(dish)return {s:1,by:'dish',dish};
  if(C.fact&&((d.f||[]).some(x=>C.fact.test(x[0])&&x[2]>=3)||(d.fe||[]).some(x=>C.fact.test(x))))return {s:0.8,by:'fact'};
  return null;
}
const KIND_TEST={
  brunch:(f,d)=>/breakfast|brunch|diner|pancake|waffle/.test(ptOf(d))||/brunch|breakfast|pancake|waffle/.test(f.properties.n.toLowerCase())||(d.f||[]).some(x=>x[0]==='brunch'&&x[2]>=2)||((d.d||[]).some(x=>/benedict|pancake|waffle|mimosa|french toast|omelet|chilaquiles|brunch/.test(String(x[0]).toLowerCase())&&x[1]>=3)&&(d.f||[]).some(x=>x[0]==='breakfast'&&x[2]>=3)),
  breakfast:(f,d)=>/breakfast|cafe|coffee|bakery|diner|pancake|donut/.test(ptOf(d))||/breakfast|pancake|waffle|\begg|diner|donut|kolache/.test(f.properties.n.toLowerCase())||(d.f||[]).some(x=>x[0]==='breakfast'&&x[2]>=3),
  coffee:(f,d)=>/coffee|cafe|espresso|\btea(?:_|\b)/.test(ptOf(d))||/coffee|caf[eé]|espresso|roast/.test(f.properties.n.toLowerCase()),
  drinks:(f,d)=>f.properties.c==='Nightlife'||/\bbar\b|bar$|\bpub\b|lounge|brew|wine|cocktail|biergarten|beer|tavern|taproom|nightclub|speakeasy/.test(ptOf(d))||/\bbar\b|lounge|tavern|\bpub\b|cocktail|brewery|speakeasy|wine bar/.test(f.properties.n.toLowerCase())||((d.f||[]).some(x=>x[0]==='cocktails'&&x[2]>=4)&&(d.fe||[]).includes('great_cocktails')),
  dessert:(f,d)=>/dessert|ice_cream|ice cream|bakery|gelato|frozen|donut|cake|chocolate/.test(ptOf(d))||/dessert|ice cream|gelato|bakery|cake|creamery|sweet/.test(f.properties.n.toLowerCase()),
};
function catFor(kind){return kind.k==='park'?['Outdoor']:kind.k==='museum'?['Arts and Culture']:kind.k==='shopping'?['Shopping']:kind.k==='drinks'?['Nightlife','Food and Drink']:['Food and Drink'];}
function vibeScore(it,d,extra){
  let s=0;const sets=['base',...it.vibes,...(extra||[])];const facts=d.f||[];
  for(const v of sets){const w=W[v];if(!w)continue;
    for(const [k,kind,n] of facts){if(w.plus[k])s+=w.plus[k]*Math.log2(1+n)*0.7;if(w.minus[k])s-=w.minus[k]*Math.log2(1+n)*0.7;}
    for(const k of d.fe||[])if(w.fe[k])s+=w.fe[k];}
  return s;
}
function busyAt(d,wd,min){const rows=busyRows(d);if(!rows)return null;const h=Math.floor(((min%1440)+1440)%1440/60);const v=rows[min>=1440?(wd+1)%7:wd][h];return v==null?null:v;}
const busyWord=v=>v>=7?'packed':v>=5?'busy':v>=3?'steady':v>0?'quiet':'empty';

/* ------------------------------------------------------------ places */
function rankPlaces(it,part,ctx,at){
  // at: {min, near:[lng,lat]|null}
  const kind=part.kind,cats=catFor(kind),want=part.cuisines||[],budget=part.budget;
  const dateish=it.date_&&kind.food,out=[],seen=new Map();
  for(const f of ctx.feats){
    const p=f.properties;if(!cats.includes(p.c))continue;
    const d=ctx.D[p.i]||{},pt=ptOf(d);
    if(kind.k!=='shopping'&&typeof NAVI_TOUR!=='undefined'&&NAVI_TOUR.isErrand(p.n,pt))continue; // food is never a grocery store
    if(kind.food&&(kind.k!=='breakfast')&&(dateish||it.vibes.includes('quiet'))&&fastFood(pt))continue;
    if(kind.food&&/coffee|cafe|bakery|ice_cream|dessert/.test(pt)&&!['brunch','breakfast'].includes(kind.k)&&!want.length)continue;
    if(KIND_TEST[kind.k]&&!KIND_TEST[kind.k](f,d))continue;
    let cu=null,cs=0;
    if(want.length){for(const k of want){const h=cuisineHit(k,f,d);if(h&&h.s>cs){cs=h.s;cu={k,...h};}}if(!cu)continue;
      // "tacos" means tacos: a Mexican place, a taqueria, or tacos in the reviews
      if(cu.k==='mexican'&&(part.cuisineWords||[]).includes('tacos')&&!(/mexican|tex.?mex|taco/.test(pt)||/taco|taqu|mexic/.test(p.n.toLowerCase())||(d.d||[]).some(x=>/\btacos?\b/i.test(x[0]))))continue;}
    if((p.ra||0)<(dateish?4.0:3.8)||(p.r||0)<20)continue;
    const pf=fit(d.pl,budget);
    const op=openFor(d,ctx.wd,at.min,kind.need);
    let s=(p.ra||0)*Math.log10((p.r||0)+10)*0.55+cs*1.2+vibeScore(it,d,kind.k==='drinks'?['lively']:null);
    if(kind.k==='brunch'){const bf=(d.f||[]).find(x=>x[0]==='brunch');if(bf)s+=Math.log2(1+bf[2]);}
    if(kind.k==='drinks'&&(p.c==='Nightlife'||/\bbar\b|bar$|\bpub\b|lounge|beer|wine|cocktail|tavern|biergarten/.test(pt)))s+=1.5;
    if(budget){s+={fits:1.5,maybe:-1.5,unknown:-2.5,over:-9,under:-3}[pf]||0;if(d.pl&&d.pl===budget.prefer)s+=1;}
    if(dateish&&d.pl>=3&&pf!=='over')s+=0.8;
    s+=op.ok===true?1:op.ok===null?-2.2:-12;
    const bz=busyAt(d,ctx.wd,at.min);if(it.vibes.includes('quiet')&&bz!=null)s+=bz<=2?2:bz<=3?1.5:bz>=7?-2.5:bz>=5?-1.5:0;
    if(dateish&&bz!=null&&bz>=7)s-=1;
    let tr=null;if(at.near){tr=travel(f.geometry.coordinates,at.near,ctx.mode);s-=tr/9;}
    else if(it.nearMe&&ctx.meXY){tr=travel(ctx.meXY,f.geometry.coordinates,ctx.mode);s-=tr/12;}
    else{const km=KM(ctx.origin,f.geometry.coordinates);s-=Math.min(4,km/(it.nearMe?6:12));}
    const key=p.n.toLowerCase().replace(/[^a-z0-9]/g,'');
    const c={f,p,d,cu,fit:pf,op,s,tr,xy:f.geometry.coordinates,id:'p:'+p.i,kind:part.kind};
    const prev=seen.get(key);if(prev){if(prev.s>=s)continue;out.splice(out.indexOf(prev),1);}
    seen.set(key,c);out.push(c);
  }
  return out.sort((a,b)=>b.s-a.s);
}
function pickPlaces(it,part,ctx,at,n){
  let list=rankPlaces(it,part,ctx,at);const notes=[];const want=part.cuisines||[];
  const good=c=>c.op.ok!==false&&c.fit!=='over'&&(c.fit!=='unknown'||!part.budget);
  let ok=list.filter(good);
  // when enough places clearly fit the budget, the "may run past it" ones step aside
  if(part.budget&&ok.filter(c=>c.fit==='fits').length>=3)ok=ok.filter(c=>c.fit==='fits');
  else if(part.budget&&ok.some(c=>c.fit==='maybe')&&!part._alt)notes.push(`Few places on the map are clearly inside ${budgetText(part.budget)}, so some shown may run past it.`);
  // cuisines with nothing that fits: say so, then offer their cousins
  const missing=want.filter(k=>!ok.some(c=>c.cu&&c.cu.k===k));
  for(const k of missing){
    const any=list.filter(c=>c.cu&&c.cu.k===k);const L=CUISINES[k].label;
    const why=!any.length?`I don't see a ${L} place for this on the map in ${title(nice(ctx.m))}`:
      any.every(c=>c.op.ok===false)?`No ${L} place on the map is open at ${tm(at.min)} on ${WDL[ctx.wd]}`:
      `No ${L} place on the map fits ${budgetText(part.budget)}${any.some(c=>c.fit==='unknown')?' with a listed price':''}`;
    const cousins=CUISINES[k].near.filter(x=>!want.includes(x));
    if(cousins.length){const alt=pickPlaces(it,{...part,cuisines:cousins,_alt:1},ctx,at,2).list;
      if(alt.length){alt.forEach(a=>a.alt=k);ok=ok.concat(alt);notes.push(`${why}; here ${alt.length>1?'are':'is'} ${CUISINES[cousins[0]].label} ${alt.length>1?'ones':'one'} instead.`);continue;}}
    notes.push(why+'.');
  }
  // a budget with too few fitting: show the "price not listed" ones, clearly marked
  if(ok.length<2&&part.budget&&!part._alt){const unk=list.filter(c=>c.op.ok!==false&&c.fit==='unknown').slice(0,2-ok.length);
    if(unk.length){ok=ok.concat(unk);notes.push(`Few places that fit have a listed price, so ${unk.length>1?'two are':'one is'} shown with “price not listed”.`);}}
  if(!ok.length&&!part._alt){const any=list.filter(c=>c.op.ok!==false).slice(0,n);if(any.length&&part.budget){ok=any;notes.push(`Nothing fits ${budgetText(part.budget)} on the map, so these are the closest, marked over budget.`);}}
  // diversity: the best of each cuisine first, then by score; clear budget fits before the rest
  const tier=c=>part.budget?(c.fit==='fits'?0:c.fit==='maybe'?1:2):0;
  ok.sort((a,b)=>(tier(a)-tier(b))||(b.s-a.s));
  const pick=[];if(want.length>1)for(const k of want){const c=ok.find(x=>x.cu&&x.cu.k===k&&!x.alt);if(c)pick.push(c);}
  for(const c of ok){if(pick.length>=n)break;if(!pick.includes(c))pick.push(c);}
  return {list:pick.sort((a,b)=>(tier(a)-tier(b))||(b.s-a.s)).slice(0,n),notes,pool:list};
}
function budgetText(b){if(!b)return '';if(b.cheap)return 'a cheap budget ($)';if(b.fancy)return 'an upscale budget';return `$${b.n} a person`;}

/* ------------------------------------------------------------ events */
const normV=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+-\s*[a-z .]+$/,'').replace(/-\s*(houston|austin|dallas|new york|chicago)$/,'').replace(/\bthe\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
function eventKind(p){
  const t=p.t||'',v=p.v||'';
  if(NOT_EDM.test(t))return p.c==='Family'?'family':'theater';
  if(/\brave\b|\bedm\b|\bdj\b|techno|\bb2b\b|dubstep|trance|drum ?(&|and|n) ?bass|house music/i.test(t)||DJS.test(t)||(CLUBS.test(v)&&(p.c==='Music'||p.c==='Nightlife')))return 'electronic';
  if(p.c==='Comedy'||/comedy|stand.?up|comedian/i.test(t)||(/punch ?line|improv|comedy|laugh|funny bone|cap city/i.test(v)&&p.c!=='Sports'))return 'comedy';
  if(p.c==='Music'||p.c==='Nightlife')return 'concert';
  if(p.c==='Sports')return 'sports';
  if(/theat|musical|broadway|shakespeare|\bplay\b|opera|ballet|symphony|burlesque|orchestra|social club/i.test(t)||/theat|opera|playhouse|stage/i.test(v)||p.c==='Arts and Culture')return 'theater';
  return (p.c||'other').toLowerCase();
}
const EV_STAY={electronic:180,concert:150,comedy:100,theater:150,sports:150};
const EV_SAY={electronic:'Electronic / DJ night',concert:'Live concert',comedy:'Stand-up comedy',theater:'Theater and stage',sports:'Live sports',family:'Family event',festivals:'Festival',entertainment:'Entertainment'};
function venueOf(e,ctx){
  const p=e.properties,key=normV(p.v);if(!key)return null;
  if(ctx.venues.has(key))return ctx.venues.get(key);
  let best=null,bd=1e9;
  for(const f of ctx.feats){const n=normV(f.properties.n);if(!n)continue;
    const named=n===key||(Math.min(n.length,key.length)>=5&&(n.includes(key)||key.includes(n)));
    if(!named)continue;const km=KM(e.geometry.coordinates,f.geometry.coordinates);if(km<2&&km<bd){bd=km;best=f;}}
  if(!best){for(const f of ctx.feats){const km=KM(e.geometry.coordinates,f.geometry.coordinates);if(km>0.075||km>=bd)continue;
      const d=ctx.D[f.properties.i]||{};if(!/venue|theat|music|club|hall|arena|stadium|comedy|amphithe|auditorium/.test(ptOf(d))||/sports bar|restaurant|grill/.test(ptOf(d)))continue;
      if(ctx.venueNames.has(normV(f.properties.n)))continue; // another event venue, not this one
      bd=km;best=f;}}
  const v=best?{f:best,p:best.properties,d:ctx.D[best.properties.i]||{}}:null;ctx.venues.set(key,v);return v;
}
function listEvents(it,part,ctx,date){
  const now=localNow(ctx.m),isToday=date===ctx.today,groups=new Map();
  for(const e of ctx.evs){const p=e.properties;if(ADDON.test(p.t))continue;if(dateKey(p.s,ctx.m)!==date)continue;
    const st=minOf(p.s,ctx.m);if(isToday&&st<now.min+10)continue;
    const k=eventKind(p),g=(p.t+'|'+p.v).toLowerCase();
    if(!groups.has(g))groups.set(g,{t:p.t,v:p.v,k,c:p.c,items:[]});groups.get(g).items.push({e,p,st,xy:e.geometry.coordinates,id:'e:'+p.t+p.s,k});}
  const all=[...groups.values()];all.forEach(g=>{g.items.sort((a,b)=>a.st-b.st);g.venue=venueOf(g.items[0].e,ctx);});
  const kinds=part.kinds.map(x=>x.k),want=kinds.includes('show')?['concert','comedy','theater','electronic']:kinds;
  const hit=all.filter(g=>want.includes(g.k));
  return {all,hit,want};
}
function eventScore(g,want){const i=want.indexOf(g.k);const v=g.venue;
  return (i<0?0:(want.length-i)*3)+(v&&v.p.ra?v.p.ra*Math.log10((v.p.r||0)+10)*0.25:2.2)+(g.items[0].p.im?0.2:0);}

/* ------------------------------------------------------------ solving */
function startPoint(m){const L=LAND[m],mk=MARKETS.find(r=>r[0]===m);return L?[L[0],L[1]]:[mk[3],mk[2]];}
function solve(it,D){
  const m=it.m,feats=window.NAVI_PLACES.features.filter(f=>f.properties.m===m),evs=(window.NAVI_EVENTS?window.NAVI_EVENTS.features:[]).filter(f=>f.properties.m===m);
  const ctx={m,D,feats,evs,wd:it.wd,today:it.today,mode:m==='new-york-ny'?'transit':'drive',venues:new Map(),venueNames:new Set(evs.map(e=>normV(e.properties.v))),
    origin:startPoint(m),meXY:(typeof me!=='undefined'&&me)?[me.getLngLat().lng,me.getLngLat().lat]:null};
  const now=localNow(m),isToday=it.date===it.today,res={ctx,sections:[],notes:[...it.notes],plan:null,pts:[]};
  if(it.nearMe&&!ctx.meXY)res.notes.push(`I don't have your location, so distances are from ${fromName(m)}. Tap the locate button for distances from you.`);
  const parts=it.parts,evIdx=parts.findIndex(p=>p.type==='event');
  if(it.vibes.includes('quiet'))res.notes.push(`I judged “quiet” from reviews that call a place quiet, peaceful or cozy, and from LETSNAVI's busy data for ${WDL[it.wd]}s where we have it.`);
  // 1. events first: they have fixed times
  let evSec=null,anchor=null;
  if(evIdx>=0){
    const part=parts[evIdx],before=parts[evIdx-1],after=parts[evIdx+1];
    const L=listEvents(it,part,ctx,it.date);let groups=L.hit,note='';
    const earliest=before&&before.type==='place'?before.kind.w[0]+before.kind.stay+20:0;
    const feasible=g=>g.items.some(x=>x.st>=earliest);
    if(!groups.length){
      const askLabel=part.kinds.map(k=>k.label).join(' or ');
      const near={electronic:['concert'],concert:['electronic','comedy'],comedy:['concert','theater'],theater:['concert','comedy'],sports:['concert','comedy'],show:['sports']}[part.kinds[0].k]||['concert'];
      // the next date that has one
      let next=null;for(let k=1;k<=10&&!next;k++){const dk=addDays(it.date,k);const x=listEvents(it,part,ctx,dk).hit;if(x.length)next={dk,g:x.sort((a,b)=>eventScore(b,L.want)-eventScore(a,L.want))[0]};}
      const alt=L.all.filter(g=>near.includes(g.k));
      note=`I don't see ${askLabel} in ${title(nice(m))}'s listings for ${longDate(it.date)}.`+(next?` The next one listed is ${next.g.t} at ${next.g.v} on ${shortDate(next.dk)}, ${tm(next.g.items[0].st)}.`:'')+(alt.length?` Here's what's on that night instead.`:'');
      groups=alt;res.notes.push(note);
    }
    groups=groups.sort((a,b)=>(feasible(b)-feasible(a))||(eventScore(b,L.want)-eventScore(a,L.want)));
    const shown=groups.slice(0,4);
    if(part.kinds.some(k=>k.k==='electronic')&&L.hit.length){const n=L.hit.filter(g=>g.k==='electronic').length;
      res.notes.push(n?`${n===1?'Only one':n} electronic or DJ ${n===1?'night is':'nights are'} listed that night; I put ${n===1?'it':'them'} first.`:`No electronic or DJ night is listed that night, so these are concerts.`);}
    if(shown.length&&shown.every(g=>g.items.every(x=>x.p.p==null)))res.notes.push(`None of these listings include a ticket price, so I say “price not listed” instead of guessing.`);
    if(shown.length)res.notes.push(`Event times are the listed start times; door times aren't in the listings.`);
    evSec={type:'event',part,groups:shown,want:L.want,earliest};
    if(shown.length){const g=shown.find(feasible)||shown[0];anchor={g,x:g.items.find(x=>x.st>=earliest)||g.items[g.items.length-1]};}
  }
  // 2. places around the anchor
  const secs=[];let prevEnd=null,prevXY=null;
  parts.forEach((part,i)=>{
    if(part.type==='event'){secs.push(evSec);if(anchor){prevEnd=anchor.x.st+(EV_STAY[anchor.g.k]||120);prevXY=anchor.x.xy;}return;}
    const kind=part.kind,nextIsEvent=parts[i+1]&&parts[i+1].type==='event'&&anchor;
    let min=part.time!=null?part.time:kind.t,near=null,why='';
    if(part.time==null&&nextIsEvent){min=Math.min(kind.w[1],r15(anchor.x.st-15-20-kind.stay));near=anchor.x.xy;}
    // after another stop, but not before its own hours: dinner waits for dinner time
    else if(part.time==null&&prevEnd!=null){min=Math.max(kind.food?kind.t:kind.w[0],c15(prevEnd+15));near=prevXY;}
    if(isToday&&i===0&&min<now.min+15){min=c15(now.min+15);}
    const P=pickPlaces(it,part,ctx,{min,near},4);
    res.notes.push(...P.notes);
    secs.push({type:'place',part,min,near,list:P.list,pool:P.pool});
    prevEnd=min+kind.stay;prevXY=P.list[0]?P.list[0].xy:prevXY;
  });
  // 3. one connected plan: best pairs around the event, times recomputed
  const placeBefore=evIdx>0?secs[evIdx-1]:null,placeAfter=evIdx>=0?secs[evIdx+1]:null;
  if(evSec&&evSec.groups.length&&placeBefore&&placeBefore.list.length){
    const kind=placeBefore.part.kind;let best=null;
    for(const c of placeBefore.list)for(const g of evSec.groups)for(const x of g.items){
      const tr=travel(c.xy,x.xy,ctx.mode),s=Math.min(kind.w[1],r15(x.st-15-tr-kind.stay));
      if(s<kind.w[0]||(isToday&&s<now.min))continue;const op=openFor(c.d,ctx.wd,s,kind.need);if(op.ok===false)continue;
      const sc=c.s+eventScore(g,evSec.want)*1.2-tr/8-(x.st-(s+kind.stay+tr))/40+(op.ok?0.5:0);
      if(!best||sc>best.sc)best={sc,c,g,x,tr,s,op};}
    if(best){anchor={g:best.g,x:best.x};placeBefore.min=best.s;
      const stops=[{kind:'place',c:best.c,arr:best.s,stay:kind.stay,tr:0,op:best.op}, {kind:'event',g:best.g,x:best.x,arr:best.x.st,stay:EV_STAY[best.g.k]||120,tr:best.tr}];
      if(placeAfter&&placeAfter.list.length){const a=afterStop(placeAfter,best.x,best.g,ctx);if(a)stops.push(a);}
      res.plan={stops,pairs:alsoPairs(placeBefore,evSec,best,ctx,kind,isToday,now)};
    } else res.notes.push(`I couldn't fit ${kind.label.toLowerCase()} before any of these start times with the travel between, so the list shows each on its own.`);
    // each card's time, against the plan's event
    placeBefore.list.forEach(c=>{const tr=travel(c.xy,anchor.x.xy,ctx.mode);c.at=Math.max(kind.w[0],Math.min(kind.w[1],r15(anchor.x.st-15-tr-kind.stay)));c.op=openFor(c.d,ctx.wd,c.at,kind.need);c.trTo=tr;});
  } else if(evSec&&evSec.groups.length&&placeAfter&&placeAfter.list.length){
    const g=anchor.g,x=anchor.x,a=afterStop(placeAfter,x,g,ctx);
    res.plan={stops:[{kind:'event',g,x,arr:x.st,stay:EV_STAY[g.k]||120,tr:0},...(a?[a]:[])],pairs:[]};
  } else if(parts.length>1&&secs.every(s=>s.type==='place'&&s.list.length)){
    let t=null,at=null;const stops=[];
    secs.forEach(s=>{const c=s.list[0],tr=at?travel(at,c.xy,ctx.mode):0;const arr=t==null?s.min:Math.max(s.min,c15(t+tr));stops.push({kind:'place',c,arr,stay:s.part.kind.stay,tr,op:openFor(c.d,ctx.wd,arr,s.part.kind.need)});t=arr+s.part.kind.stay;at=c.xy;});
    res.plan={stops,pairs:[]};
  }
  secs.forEach(s=>{if(s.type==='place')s.list.forEach(c=>{if(c.at==null)c.at=s.min;});});
  res.sections=secs.filter(Boolean);
  res.sections.forEach(s=>{if(s.type==='place')s.list.forEach(c=>res.pts.push(c.xy));else s.groups.forEach(g=>res.pts.push(g.items[0].xy));});
  if(res.plan)res.plan.stops.forEach(s=>{const xy=s.kind==='event'?s.x.xy:s.c.xy;if(!res.pts.some(p=>p[0]===xy[0]&&p[1]===xy[1]))res.pts.push(xy);});
  return res;
}
function afterStop(sec,x,g,ctx){
  const end=x.st+(EV_STAY[g.k]||120),kind=sec.part.kind;let best=null;
  for(const c of sec.pool.slice(0,60)){const tr=travel(x.xy,c.xy,ctx.mode),arr=Math.max(kind.w[0],c15(end+tr));const op=openFor(c.d,ctx.wd,arr,kind.need);if(op.ok===false)continue;
    if(sec.part.budget&&['over'].includes(c.fit))continue;
    const sc=c.s-tr/5+(op.ok?0.6:0);if(!best||sc>best.sc)best={sc,c,tr,arr,op};}
  if(!best)return null;
  sec.list=[best.c,...sec.list.filter(c=>c!==best.c)].slice(0,4);
  sec.list.forEach(c=>{c.trFrom=travel(x.xy,c.xy,ctx.mode);c.at=Math.max(kind.w[0],c15(end+c.trFrom));c.op=openFor(c.d,ctx.wd,c.at,kind.need);});
  best.c.at=best.arr;best.c.op=best.op;best.c.trFrom=best.tr;sec.min=best.arr;sec.afterOf=g;
  return {kind:'place',c:best.c,arr:best.arr,stay:kind.stay,tr:best.tr,op:best.op};
}
function alsoPairs(pb,es,best,ctx,kind,isToday,now){
  const out=[];
  for(const g of es.groups){if(g===best.g)continue;let b=null;
    for(const c of pb.list)for(const x of g.items){const tr=travel(c.xy,x.xy,ctx.mode),s=Math.min(kind.w[1],r15(x.st-15-tr-kind.stay));
      if(s<kind.w[0]||(isToday&&s<now.min))continue;const op=openFor(c.d,ctx.wd,s,kind.need);if(op.ok===false)continue;
      const sc=c.s-tr/3-Math.max(0,x.st-(s+kind.stay+tr)-30)/15;if(!b||sc>b.sc)b={sc,c,g,x,tr,s};}
    if(b)out.push(b);if(out.length>=2)break;}
  return out;
}

/* ------------------------------------------------------------ words */
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+(a.length>2?',':'')+' or '+a[a.length-1];
const andList=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+(a.length>2?',':'')+' and '+a[a.length-1];
function partLabel(p,it){
  if(p.type==='event')return list(p.kinds.map(k=>k.label));
  const cw=p.cuisineWords&&p.cuisineWords.length?list(p.cuisineWords):'';
  return cw?(cw==='tacos'?`tacos for ${p.kind.label.toLowerCase()}`:`${p.kind.label.toLowerCase()}, ${cw}`):p.kind.label.toLowerCase();
}
function intro(it,res){
  const C=esc(title(nice(it.m))),when=it.offset===0?(/tonight|evening|night/.test(it.lq)?'tonight':'today'):it.offset===1?'tomorrow':'';
  const dl=`<b>${esc(longDate(it.date))}</b>${when?` (${when})`:''}`;
  const hasEv=it.parts.some(p=>p.type==='event');
  const parts=it.parts.map(p=>{let s=esc(partLabel(p,it));if(p.type==='place'&&p.budget)s+=p.budget.n?` at <b>$${p.budget.n} a person or less</b>`:p.budget.cheap?`, <b>cheap ($)</b>`:`, <b>upscale</b>`;
    const sec=res.sections.find(x=>x.part===p);const t=p.time!=null?p.time:(!hasEv&&p.type==='place'&&sec)?sec.min:null;if(t!=null)s+=` around <b>${tm(t)}</b>`;return s;});
  const what=parts.map((s,i)=>i===0?s:(it.sequence||it.parts[i].type!==it.parts[i-1].type?'then '+s:s));
  const vibe=it.vibes.includes('date')?'somewhere nice for a date':it.vibes.includes('quiet')?'somewhere quiet':it.vibes.includes('lively')?'somewhere lively':it.vibes.includes('casual')?'somewhere casual':'';
  const lead=it.vibes.includes('date')&&res.plan?`Here's a ${WDL[it.wd]} ${res.plan.stops.some(s=>s.arr>=1020)?'night':'day'} out for ${dl} in <b>${C}</b>`:`Here's what I found for ${dl} in <b>${C}</b>`;
  const withWho=it.with?` with ${esc(it.with)}`:'';
  const checks=[];
  if(it.parts.some(p=>p.type==='place'&&p.budget))checks.push('price levels against your budget');
  if(it.parts.some(p=>p.type==='place'))checks.push(`${WDL[it.wd]}'s opening hours at the time you'd arrive`);
  if(it.parts.some(p=>p.type==='event'))checks.push(`${WDL[it.wd]}'s event listings and start times`);
  if(res.plan&&res.plan.stops.length>1)checks.push(`the ${res.ctx.mode==='transit'?'transit ride':'drive'} between stops`);
  return `${lead}${withWho}: ${what.join(', ')}${vibe?`, ${vibe}`:''}. I checked ${andList(checks)}${res.plan&&res.plan.stops.length>1?', so the plan below actually works':''}.`;
}
function hoursChip(c,wd){
  if(c.op.ok===true)return `<span class="nb-chip ok">Open at ${tm(c.at)} ${WDL[wd].slice(0,3)}${c.op.allDay?' · open 24 hours':c.op.close!=null?` · closes ${NAVI_TIME.closeClock(c.op.close)}`:''}</span>`;
  if(c.op.ok===null)return `<span class="nb-chip">Hours not listed</span>`;
  const r=(c.op.rows||[])[0];return `<span class="nb-chip warn">Closed at ${tm(c.at)}${r?` · opens ${tm(r[1])}`:''}</span>`;
}
function priceChip(c,b){
  const pl=c.d.pl;if(!pl)return `<span class="nb-chip">Price not listed</span>`;
  if(!b)return `<span class="nb-chip">${PRICE(pl)}</span>`;
  const f=c.fit;return f==='fits'?`<span class="nb-chip ok">${PRICE(pl)} · fits ${esc(budgetText(b))}</span>`:f==='maybe'?`<span class="nb-chip">${PRICE(pl)} · may run past ${b.cheap?'cheap':'$'+b.n}</span>`:f==='under'?`<span class="nb-chip">${PRICE(pl)} · not upscale</span>`:`<span class="nb-chip warn">${PRICE(pl)} · over budget</span>`;
}
function kindOf(d,p){
  const pt=String(d.pt||'');if(!pt||/^(building|internet_access|commercial|amenity)/.test(pt))return p.c;
  if(/^[a-z_]+(\.[a-z_]+)+$/.test(pt)){const a=pt.split('.'),last=a[a.length-1].replace(/_/g,' ');
    if(a[1]==='fast_food')return cap(last)+' · fast food';
    if(a.length===2)return cap(last);
    if(a[1]==='restaurant'&&!/house|grill|bar|shop|pizza|steak|seafood|barbecue|burger|sandwich|chicken|noodle|sushi|ramen|taco|wings|diner|buffet|soup|tapas/.test(last))return cap(last)+' restaurant';
    return cap(last);}
  return cap(pt.replace(/_/g,' '));
}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function photos(list,cls){
  const ph=list.filter(Boolean).slice(0,3);if(!ph.length)return '';
  return `<div class="nb-ph n${ph.length}${cls?' '+cls:''}">${ph.map(u=>`<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="NAVI_BRAIN._drop(this)">`).join('')}</div>`;
}
const phUrl=x=>!x||!x[0]?null:/^https?:/.test(x[0])?x[0]:CDN+String(x[0]).replace(/^\//,'');
function why(c,it,part,ctx){
  const d=c.d,out=[];
  const dishes=(d.d||[]).filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]).slice(0,2);
  if(dishes.length)out.push(dishes.length>1?`Reviewers highlight the <b>${esc(dishes[0][0])}</b> and <b>${esc(dishes[1][0])}</b> (${dishes[0][1]} and ${dishes[1][1]} reviewers).`:`Reviewers highlight the <b>${esc(dishes[0][0])}</b> (${dishes[0][1]} reviewers).`);
  const wts=Object.assign({},W.base.plus,...it.vibes.map(v=>(W[v]||{}).plus||{}));
  const good=(d.f||[]).filter(x=>POSITIVE.has(x[0])&&x[2]>=2).sort((a,b)=>((wts[b[0]]||0.2)*b[2])-((wts[a[0]]||0.2)*a[2])).slice(0,2);
  if(good.length)out.push(cap(andList(good.map(x=>`${SAY[x[0]]||factLine(x).toLowerCase()} (${x[2]})`)))+'.');
  const fe=(d.fe||[]).filter(x=>['private_dining','great_cocktails','fireplace','rooftop','outdoor_seating','vegan_options','vegetarian_options','live_music','late_night','reservations'].includes(x)).slice(0,3)
    .map(x=>({private_dining:'private dining',great_cocktails:'cocktails',fireplace:'a fireplace',rooftop:'a rooftop',outdoor_seating:'outdoor seating',vegan_options:'vegan options',vegetarian_options:'vegetarian options',live_music:'live music',late_night:'late hours',reservations:'reservations'})[x]);
  if(fe.length)out.push(`Listed with ${andList(fe)}.`);
  if(part.budget&&d.pl)out.push(`${PRICE(d.pl)} is ${BANDTXT[d.pl]}${c.fit==='fits'&&part.budget.n?`, inside your $${part.budget.n}`:c.fit==='maybe'?`, so it may run past ${part.budget.cheap?'cheap':'$'+part.budget.n}`:''}.`);
  const bz=busyAt(d,ctx.wd,c.at);if(bz!=null)out.push(`Usually ${busyWord(bz)} around ${tm(Math.floor(c.at/60)*60)} on ${WDL[ctx.wd]}s, from LETSNAVI's busy data.`);
  const bad=(d.f||[]).filter(x=>['crowded','long_wait','loud','slow_service'].includes(x[0])&&x[2]>=5).sort((a,b)=>b[2]-a[2])[0];
  if(bad&&(it.vibes.includes('date')||it.vibes.includes('quiet')))out.push(`Heads-up: ${SAY[bad[0]]} (${bad[2]} reviewers).`);
  if(c.alt)out.push(`Offered because no ${CUISINES[c.alt].label} place fit.`);
  if(c.cu&&c.cu.by==='dish'&&!dishes.length)out.push(`Matched on ${esc(c.cu.dish[0])} mentions.`);
  return out.join(' ');
}
function placeCard(c,n,it,part,ctx){
  const p=c.p,d=c.d,km=KM(ctx.meXY||ctx.origin,c.xy),from=ctx.meXY?'from you':'from '+fromName(ctx.m).replace(/ Houston$/,'');
  // the concierge page draws the map's own card (concierge.js), with this answer's reasons and distances
  if(window.NAVI_CC)return NAVI_CC.card({p,xy:c.xy,d,why:why(c,it,part,ctx),whyHtml:true,
    chips:[`${dist(km)} ${from}`,c.trTo!=null&&ctxEvent(ctx)?`${c.trTo} min to the show`:'',c.trFrom!=null?`${c.trFrom} min from the show`:''].filter(Boolean)});
  /* The real listing format, the same as the map card (showListing): kind and area, name, rating, reviews and price, and the hours line. */
  const kind=d.pt&&!/[._]/.test(d.pt)?d.pt:p.c;
  const st=typeof openState==='function'?openState(d,p.m):null;
  const meta=[p.ra?`\u2605 ${p.ra}`:'',p.r?`${(+p.r).toLocaleString()} reviews`:'',d.pl?PRICE(d.pl):''].filter(Boolean).join(' \u00b7 ');
  return `<div class="nb-card" data-k="${esc(c.id)}">${photos((d.ph||[]).map(phUrl))}
    <div class="nb-hd"><span class="nb-n">${n}</span><div><div class="lk">${esc(kind)}${placeArea(p)?' \u00b7 '+esc(placeArea(p)):''}</div><div class="ln">${esc(p.n)}</div>${meta?`<div class="lm">${esc(meta)}</div>`:''}<div class="ls ${st&&st.open?'ok':''}">${st?esc(st.text):'Hours not listed'}</div></div></div>
    <div class="nb-chips">${part.budget||d.pl?priceChip(c,part.budget):''}<span class="nb-chip">${esc(dist(km))} ${from}</span>${c.trTo!=null&&ctxEvent(ctx)?`<span class="nb-chip">${c.trTo} min to the show</span>`:''}${c.trFrom!=null?`<span class="nb-chip">${c.trFrom} min from the show</span>`:''}</div>
    <p class="nb-why">${why(c,it,part,ctx)}</p>
    <div class="nb-btns"><button class="nb-btn" data-nb="dir" data-id="${esc(c.id)}">Directions</button>${(()=>{const at={xy:c.xy},on=typeof isSaved==='function'&&isSaved(p.n,p.m,at),lab=on?'Saved. Tap to remove':'Save';return `<button class="nb-btn lsave" data-nb="save" data-id="${esc(c.id)}" data-sname="${esc(p.n)}" data-sm="${esc(p.m||'')}" ${typeof savedData==='function'?savedData(at):''} aria-pressed="${on}" aria-label="${lab}" title="${lab}">${typeof saveIcon==='function'?saveIcon(on):'Save'}</button>`;})()}<button class="nb-btn" data-nb="map" data-id="${esc(c.id)}">Show on map</button></div></div>`;
}
const ctxEvent=ctx=>ctx._event;
function eventCard(g,n,it,ctx,earliest){
  const x=g.items[0],p=x.p,v=g.venue,vd=v?v.d:{},times=g.items.map(i=>tm(i.st));
  const price=g.items.some(i=>i.p.p!=null)?(()=>{const ps=g.items.map(i=>i.p.p).filter(z=>z!=null);const lo=Math.min(...ps);return lo?`From $${Math.round(lo)}`:'Free';})():'Price not listed';
  const age=(p.t.match(/\b(18|21) ?(\+|and over|and up)/i)||[])[1];
  const vibe=[EV_SAY[g.k]||cap(g.k),p.c&&EV_SAY[g.k]!==p.c?`listed under ${p.c}`:'',age?`${age}+ per the listing`:''].filter(Boolean).join(' · ');
  const vfacts=v?(vd.f||[]).filter(f=>f[2]>=2&&!['restrooms','parking','clean'].includes(f[0])).slice(0,2).map(f=>SAY[f[0]]||factLine(f).toLowerCase()):[];
  const early=earliest&&g.items.every(i=>i.st<earliest);
  const vph=v?(vd.ph||[]).map(phUrl).slice(0,2):[];
  return `<div class="nb-card ev" data-k="${esc(x.id)}">${photos([p.im,...vph])}
    <div class="nb-hd"><span class="nb-n">${n}</span><div><div class="lk">${esc(p.c)} \u00b7 Event${p.v?' \u00b7 '+esc(p.v):''}</div><div class="ln">${esc(p.t)}</div><div class="lm">${esc([shortDate(it.date)+' \u00b7 '+(times.length>1?andList(times):times[0]),price,p.tk?'Tickets on sale':''].filter(Boolean).join(' \u00b7 '))}</div>
    <div class="nb-meta">${esc(p.v||'')}${v&&v.p.ra?` · <span class="nb-st">★ <span class="num">${v.p.ra}</span></span> <span class="num">(${Number(v.p.r).toLocaleString()})</span>`:''}${v&&vd.pt&&!/[._]/.test(vd.pt)?` · ${esc(vd.pt)}`:''}</div></div></div>
    <div class="nb-chips"><span class="nb-chip ok">${esc(shortDate(it.date))} · ${times.length>1?andList(times):times[0]}</span><span class="nb-chip">${esc(price)}</span>${p.tk?'<span class="nb-chip">Tickets available</span>':''}</div>
    <p class="nb-why"><b>${esc(vibe)}</b>.${vfacts.length?` About the venue: ${andList(vfacts)}.`:''}${early?` Starts at ${times[0]}, too early to fit dinner first.`:''}</p>
    <div class="nb-btns"><button class="nb-btn" data-nb="map" data-id="${esc(x.id)}">Show on map</button><button class="nb-btn" data-nb="save" data-id="${esc(x.id)}">Save</button></div></div>`;
}
function header(s,it){
  if(s.type==='event'){const p=s.part;return `${cap(list(p.kinds.map(k=>k.label.replace(/^an? /,''))))} · ${shortDate(it.date)}`;}
  const p=s.part,cw=p.cuisineWords&&p.cuisineWords.length?' · '+cap(list(p.cuisineWords)):'';
  const b=p.budget?(p.budget.n?` under $${p.budget.n} a person`:p.budget.cheap?' · cheap ($)':' · upscale'):'';
  const at=s.afterOf?` after the show`:'';
  return `${p.kind.label}${cw}${b}${at} · ${tm(s.min)}`;
}
function planBlock(res,it){
  const pl=res.plan,ctx=res.ctx,mode=ctx.mode==='transit'?'transit ride':'drive',ic=`<i class="nb-mi">${ctx.mode==='transit'?'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 20l-1.5 1.5M15 20l1.5 1.5"/></svg>':'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16h14v-4l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/></svg>'}</i>`;
  const rows=pl.stops.map((s,i)=>{
    const leg=i&&s.tr?`<div class="nb-leg">${ic} about ${s.tr} min ${mode}${s.kind==='event'?` · ${Math.max(0,s.arr-(pl.stops[i-1].arr+pl.stops[i-1].stay)-s.tr)} min to spare`:''}</div>`:'';
    const nm=s.kind==='event'?esc(s.x.p.t):esc(s.c.p.n),sub=s.kind==='event'?`${esc(s.x.p.v||'')} · listed start`:`${esc(cap(s.c.kind.label))} · about ${s.stay} min`;
    return leg+`<div class="nb-tl"><span class="t num">${tm(s.arr)}</span><span class="d"></span><div><div class="nm">${nm}</div><div class="sub">${sub}</div></div></div>`;
  }).join('');
  const last=pl.stops[pl.stops.length-1];
  const also=(pl.pairs||[]).map(b=>`${esc(b.c.p.n)} at ${tm(b.s)}, then ${esc(b.x.p.t)} at ${tm(b.x.st)}`);
  return `<div class="nb-sec nb-plan" style="animation-delay:${0.15*(res.sections.length+1)}s"><div class="nb-h"><span class="tag">ONE CONNECTED PLAN</span></div>
    <div class="nb-card plan"><div class="nb-sum">${esc(shortDate(it.date))} · ${tm(pl.stops[0].arr)} to about ${tm(last.arr+last.stay)} · ${pl.stops.reduce((a,s)=>a+(s.tr||0),0)} min of travel</div>${rows}
    ${also.length?`<p class="nb-why">Also works: ${also.join('; ')}.</p>`:''}
    <p class="nb-fine">Travel times are estimated from distance. Leave 15 minutes to get in.</p>
    <div class="nb-btns"><button class="nb-btn red" data-nb="plan">Open as my plan</button><button class="nb-btn" data-nb="saveplan">Save this plan</button></div></div></div>`;
}
function dayOf(res,it){
  const pl=res.plan,ctx=res.ctx;let at=null;
  const stops=pl.stops.map(s=>{const xy=s.kind==='event'?s.x.xy:s.c.xy,km=at?KM(at,xy):0,from=at||xy;at=xy;
    return s.kind==='event'?{kind:'event',id:s.x.id,e:s.x.e,tr:s.tr,arr:s.arr,stay:s.stay,km,xy,from}:{kind:'place',id:s.c.id,f:s.c.f,d:s.c.d,tr:s.tr,arr:s.arr,op:s.op.ok===true?true:null,stay:s.stay,km,xy,from};});
  const ints=[...new Set(stops.map(s=>s.kind==='event'?s.e.properties.c:s.f.properties.c))];
  const last=stops[stops.length-1];
  const o={m:ctx.m,ints,date:it.date,dateLabel:it.offset===0?'Today':it.offset===1?'Tomorrow':shortDate(it.date),wd:it.wd,start:stops[0].arr,end:last.arr+last.stay,mode:ctx.mode,maxLeg:60,limit:4,origin:stops[0].xy};
  return {o,stops,travel:stops.reduce((a,s,i)=>a+(i?s.tr:0),0),ends:last.arr+last.stay};
}

/* ------------------------------------------------------------ the answer */
let CSS_ON=false;
function css(){
  if(CSS_ON)return;CSS_ON=true;const s=document.createElement('style');s.id='naviBrainCss';s.textContent=`
  .aplog .navi.nb .txt{white-space:normal}
  .nb-notes{margin:12px 0 0;display:grid;gap:6px;animation:nbin .4s ease both}
  .nb-note{position:relative;padding-left:16px;font-size:14px;line-height:1.5;color:#9b9ba1}
  .nb-note::before{content:'';position:absolute;left:2px;top:.62em;width:6px;height:6px;border-radius:50%;background:#FF1238;box-shadow:0 0 6px rgba(255,18,56,.7)}
  .nb-sec{margin-top:20px;animation:nbin .45s ease both}
  .nb-h{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-family:var(--mono);font-size:15px;font-weight:600;color:#fff;line-height:1.35}
  .nb-h .tag{font-family:var(--pixel);font-size:11px;font-weight:500;letter-spacing:.16em;color:#FF1238}
  .nb-card{margin-top:10px;padding:12px;border-radius:22px;background:#0d0d10;border:1px solid #141417}
  .nb-card.hot{border-color:#FF1238;box-shadow:0 0 0 1px rgba(255,18,56,.35)}
  .nb-ph{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;gap:4px;height:156px;margin-bottom:12px;border-radius:16px;overflow:hidden;background:#0d0d10}
  .nb-ph img{display:block;width:100%;height:100%;object-fit:cover;background:#0d0d10}
  .nb-ph img:first-child{grid-row:1/3}
  .nb-ph.n1{grid-template-columns:1fr;grid-template-rows:1fr}
  .nb-ph.n2{grid-template-columns:1fr 1fr;grid-template-rows:1fr} .nb-ph.n2 img:first-child{grid-row:auto}
  .nb-hd{display:grid;grid-template-columns:24px 1fr;gap:10px;align-items:start}
  .nb-n{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgba(255,18,56,.16);color:#fff;font-family:var(--pixel);font-size:12px;font-weight:700;margin-top:1px}
  .nb-nm{font-family:var(--mono);font-size:16px;font-weight:600;color:#fff;line-height:1.3}
  .nb-meta{margin-top:3px;font-size:13px;line-height:1.45;color:#9b9ba1}
  .nb-meta .num,.nb-tl .num,.nb-chip .num{font-family:var(--pixel);font-size:12px}
  .nb-st{color:#ececee}
  .nb-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
  .nb-chip{padding:4px 10px;border-radius:999px;background:#0d0d10;border:1px solid #1a1a1e;font-size:12px;line-height:1.35;color:#ececee}
  .nb-chip.ok{border-color:rgba(255,255,255,.35);color:#fff}
  .nb-chip.warn{border-color:rgba(255,18,56,.45);color:#FF1238}
  .nb-why{margin:10px 0 0;font-size:14px;line-height:1.55;color:#ececee}
  .nb-why b{color:#fff;font-weight:600}
  .nb-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .nb-btn{height:34px;padding:0 14px;border-radius:999px;border:1px solid #1a1a1e;background:#09090b;color:#fff;font-family:var(--mono);font-size:13px;cursor:pointer}
  .nb-btn:hover{background:#141417} .nb-btn.red{background:#FF1238;border-color:#FF1238} .nb-btn.red:hover{background:#D60F2F;border-color:#D60F2F}
  .nb-btn[aria-pressed=true]{border-color:#FF1238;color:#FF1238}
  .nb-card.plan{background:linear-gradient(180deg,rgba(255,18,56,.08),rgba(255,18,56,0) 60%),#0d0d10}
  .nb-sum{font-family:var(--pixel);font-size:12px;letter-spacing:.04em;color:#9b9ba1;margin:2px 0 10px}
  .nb-tl{display:grid;grid-template-columns:88px 14px 1fr;gap:8px;align-items:start;padding:6px 0}
  .nb-tl .t{color:#fff;padding-top:2px} .nb-tl .d{width:10px;height:10px;margin-top:5px;border-radius:50%;background:#050506;border:2px solid #FF1238;box-shadow:0 0 8px rgba(255,18,56,.6)}
  .nb-tl .nm{font-size:15px;font-weight:600;color:#fff;line-height:1.35} .nb-tl .sub{font-size:13px;color:#9b9ba1;margin-top:2px}
  .nb-leg{margin:0 0 0 100px;padding:4px 0 4px 12px;border-left:2px dashed rgba(255,18,56,.45);font-size:13px;color:#9b9ba1} .nb-mi{font-style:normal;color:transparent;text-shadow:0 0 0 #9b9ba1}
  .nb-fine{margin:10px 0 0;font-size:12px;color:#6c6c72}
  @keyframes nbin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @media (max-width:820px){.nb-ph{height:132px}.nb-tl{grid-template-columns:80px 14px 1fr}.nb-leg{margin-left:92px}}
  @media (prefers-reduced-motion:reduce){.nb-sec,.nb-notes{animation:none}}
  /* light theme (Ammar, 23 Nov 2026): the white sample's colours, only under html[data-theme=light]; dark above is untouched */
  html[data-theme=light] .nb-note{color:#6A6C78}
  html[data-theme=light] .nb-note::before{background:#FF1238;box-shadow:0 0 6px rgba(255,18,56,.35)}
  html[data-theme=light] .nb-h{color:#111216}
  html[data-theme=light] .nb-h .tag{color:#D60F2F}
  html[data-theme=light] .nb-card{background:#FFFFFF;border-color:#E4E5EA;box-shadow:0 1px 3px rgba(17,18,22,.08)}
  html[data-theme=light] .nb-card.hot{border-color:#FF1238;box-shadow:0 0 0 1px rgba(255,18,56,.18)}
  html[data-theme=light] .nb-ph{background:#F0F0F3}
  html[data-theme=light] .nb-ph img{background:#F0F0F3}
  html[data-theme=light] .nb-n{background:rgba(255,18,56,.10);color:#D60F2F}
  html[data-theme=light] .nb-nm{color:#111216}
  html[data-theme=light] .nb-meta{color:#6A6C78}
  html[data-theme=light] .nb-st{color:#2B2D36}
  html[data-theme=light] .nb-chip{background:#F0F0F3;border-color:#E4E5EA;color:#2B2D36}
  html[data-theme=light] .nb-chip.ok{border-color:#9B9BA1;color:#111216}
  html[data-theme=light] .nb-chip.warn{border-color:rgba(255,18,56,.45);color:#D60F2F}
  html[data-theme=light] .nb-why{color:#2B2D36}
  html[data-theme=light] .nb-why b{color:#111216}
  html[data-theme=light] .nb-btn{border-color:#D6D7DD;background:#FFFFFF;color:#111216}
  html[data-theme=light] .nb-btn:hover{background:#F0F0F3} html[data-theme=light] .nb-btn.red{background:#FF1238;border-color:#FF1238;color:#FFFFFF} html[data-theme=light] .nb-btn.red:hover{background:#D60F2F;border-color:#D60F2F}
  html[data-theme=light] .nb-btn[aria-pressed=true]{border-color:#FF1238;color:#D60F2F}
  html[data-theme=light] .nb-card.plan{background:linear-gradient(180deg,rgba(255,18,56,.08),rgba(255,18,56,0) 60%),#FFFFFF}
  html[data-theme=light] .nb-sum{color:#6A6C78}
  html[data-theme=light] .nb-tl .t{color:#111216} html[data-theme=light] .nb-tl .d{background:#FFFFFF;border-color:#FF1238;box-shadow:0 0 8px rgba(255,18,56,.3)}
  html[data-theme=light] .nb-tl .nm{color:#111216} html[data-theme=light] .nb-tl .sub{color:#6A6C78}
  html[data-theme=light] .nb-leg{border-left-color:rgba(255,18,56,.45);color:#6A6C78} html[data-theme=light] .nb-mi{color:transparent;text-shadow:0 0 0 #6A6C78}
  html[data-theme=light] .nb-fine{color:#6A6C78}`;
  document.head.appendChild(s);
}
const SAVED='atlas.saved';
function saveItem(x){let a=[];try{a=JSON.parse(localStorage.getItem(SAVED)||'[]')}catch(e){}a=a.filter(y=>y.id!==x.id);a.unshift(x);try{localStorage.setItem(SAVED,JSON.stringify(a))}catch(e){}}
/* Places on the part of the map in view that fit what was asked, by cuisine or by kind, best first: NAVI 1.0's answer
   checks them before saying nothing that fits is here (critic B1). Nothing is returned when the question names neither. */
async function inView(q,view,m){
  const it=understand(q),cu=it.cuisines||[],kinds=(it.parts||[]).filter(p=>p.type==='place'&&KIND_TEST[p.kind.k]).map(p=>p.kind.k);
  if(!cu.length&&!kinds.length)return [];
  // the city's places may not be loaded yet (per-city data, index.html placesFor): wait, or a city just flown to reads as empty
  if(typeof placesFor==='function')await placesFor(m);
  // and its extra places (index.html moreFor, 23 Nov 2026), so a place pinned in view from among them counts; at most 3 s
  if(typeof moreFor==='function')await Promise.race([moreFor(m),new Promise(w=>setTimeout(w,3000))]);
  const D=await details(m),out=[];
  for(const f of window.NAVI_PLACES.features){const p=f.properties,c=f.geometry.coordinates;
    if(p.m!==m||c[1]<view.south||c[1]>view.north||c[0]<view.west||c[0]>view.east)continue;
    const d=D[p.i]||{};
    if(cu.length?cu.some(k=>{const h=cuisineHit(k,f,d);return h&&h.s>=1.6;}):kinds.some(k=>KIND_TEST[k](f,d)))out.push(f);}
  const score=f=>(f.properties.ra||0)*Math.log10((f.properties.r||0)+10);
  return out.sort((a,b)=>score(b)-score(a)).slice(0,3);
}
async function answer(q,box){
  css();const it=understand(q);
  if(!ready)await new Promise(r=>map.once('load',r));
  if(current!==it.m||(typeof mode!=='undefined'&&mode!=='city'))enterCity(it.m,{quiet:true});
  const D=await details(it.m);
  const res=solve(it,D);res.ctx._event=res.sections.some(s=>s.type==='event');
  box.classList.add('nb');box._brain={it,res};box._pts=res.pts;
  const meta=box.querySelector('.meta');if(meta)meta.textContent=title(nice(it.m)).toUpperCase();
  try{map.getSource('hits').setData({type:'FeatureCollection',features:res.pts.map((c,i)=>({type:'Feature',geometry:{type:'Point',coordinates:c},properties:{i:i+1}}))});window.naviRings=true;}catch(e){}
  // only the newest answer tours: an older one still being written must not take the map from the question asked after it
  // on the NAVI page the tour waits for "Show these on the map" (concierge.js); asked over the map, it starts by itself
  box._tour=()=>naviTour(res,it,0);
  typeInto(box.querySelector('.txt'),intro(it,res),12,()=>{render(box,it,res);if(box===$('apLog').lastElementChild&&$('askPanel').hidden)naviTour(res,it);});
  return res;
}
/* NAVI always takes you on a tour of what it found (Ammar, 19 Nov): the strongest five, places then events, once the camera is in the city. */
function naviTour(res,it,wait=1400){
  const stops=[];
  for(const s of res.sections){
    if(stops.length>=5)break;
    if(s.type==='event'){for(const g of s.groups)for(const x of g.items)if(stops.length<5)stops.push({type:'Feature',geometry:{type:'Point',coordinates:x.xy},properties:{...x.p,n:x.p.t,lc:x.p.v}});}
    else for(const c of s.list)if(stops.length<5)stops.push({type:'Feature',geometry:{type:'Point',coordinates:c.xy},properties:c.p});
  }
  if(!stops.length||typeof tour!=='function')return;
  const run=++tourRun,go=()=>setTimeout(()=>{if(run===tourRun)tour(stops,it.m);},wait);
  map.isMoving()?map.once('moveend',go):go();
}
function render(box,it,res){
  if(box._rendered)return;box._rendered=1;
  const ctx=res.ctx;let n=0;
  const notes=res.notes.length?`<div class="nb-notes">${res.notes.map(x=>`<div class="nb-note">${esc(x)}</div>`).join('')}</div>`:'';
  const secs=res.sections.map((s,i)=>{
    const head=`<div class="nb-h">${esc(header(s,it))}</div>`;
    const cards=s.type==='event'?s.groups.map(g=>eventCard(g,++n,it,ctx,s.earliest)).join(''):s.list.map(c=>placeCard(c,++n,it,s.part,ctx)).join('');
    const empty=(s.type==='event'?!s.groups.length:!s.list.length)?`<p class="nb-why">Nothing on the map fits this part. Try another day, a wider budget or another kind of place.</p>`:'';
    return `<div class="nb-sec" style="animation-delay:${0.15*i}s">${head}${cards}${empty}</div>`;}).join('');
  const planHtml=res.plan&&res.plan.stops.length>1?planBlock(res,it):'';
  const fine=`<div class="nb-fine" style="margin-top:14px">Price levels map to rough per-person ranges: $ up to about $15, $$ $15–30, $$$ $30–60, $$$$ over $60. Ratings, dishes and review facts come from LETSNAVI's place data; hours are checked where we have them.</div>`;
  box.querySelector('.acts').insertAdjacentHTML('beforebegin',`<div class="nb-out">${notes}${secs}${planHtml}${fine}</div>`);
  const byId=new Map();res.sections.forEach(s=>{if(s.type==='place')s.list.forEach(c=>byId.set(c.id,{place:c}));else s.groups.forEach(g=>g.items.forEach(x=>byId.set(x.id,{ev:x,g})));});
  box.querySelector('.nb-out').addEventListener('click',e=>{
    const b=e.target.closest('[data-nb]');if(!b)return;e.stopPropagation();const act=b.dataset.nb,x=byId.get(b.dataset.id);
    if(act==='dir'&&x){const dxy=x.place?x.place.xy:x.ev.xy;window.open('https://www.google.com/maps/dir/?api=1&destination='+dxy[1]+','+dxy[0],'_blank','noopener');}
    else if(act==='map'&&x){const xy=x.place?x.place.xy:x.ev.xy,props=x.place?x.place.p:x.ev.p;
      box.querySelectorAll('.nb-card').forEach(c=>c.classList.toggle('hot',c.dataset.k===b.dataset.id));
      const phone=innerWidth<=820;if(phone)openTab('explore');
      map.flyTo({center:xy,zoom:16.2,pitch:60,bearing:map.getBearing(),padding:phone?{bottom:Math.round(innerHeight*0.35)}:{left:460},speed:0.9,essential:true});
      showCard(props,xy);}
    else if(act==='save'&&x){const s=x.place?{id:x.place.id,name:x.place.p.n,m:it.m,xy:x.place.xy}:{id:x.ev.id,name:x.ev.p.t,m:it.m,xy:x.ev.xy,at:x.ev.p.s};
      if(typeof toggleSaved==='function'){b.dataset.sname=s.name;b.dataset.sm=s.m||'';b.dataset.sat=JSON.stringify({xy:s.xy});toggleSaved({...s,c:x.place?x.place.p.c:x.ev.p.c});}
      else{saveItem(s);b.innerHTML=typeof saveIcon==='function'?saveIcon(true):'Saved';b.setAttribute('aria-label','Saved');b.setAttribute('aria-pressed','true');toast(`Saved ${s.name} in this browser.`);}}
    else if(act==='plan'&&res.plan){const day=dayOf(res,it);plan.ints=day.o.ints;plan.banned=new Set();plan.day=day;naviMode('plan');showDay(day);}
    else if(act==='saveplan'&&res.plan){const day=dayOf(res,it);savePlan(day);b.textContent='Saved ✓';b.setAttribute('aria-pressed','true');toast('Saved to your plans. Find it on Profile.');}
  });
  setTimeout(()=>{const body=$('apBody');if(body)body.scrollTop=box.offsetTop-12;},200);
}
function _drop(img){const g=img.parentElement;img.remove();if(!g)return;const k=g.querySelectorAll('img').length;if(!k){g.remove();return;}g.className=g.className.replace(/\bn\d\b/,'n'+k);}

window.NAVI_BRAIN={understand,answer,inView,solve,css,_drop,_kindOf:kindOf,_openFor:openFor,_eventKind:eventKind};
})();
