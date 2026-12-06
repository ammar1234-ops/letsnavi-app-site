/* The rules behind the NAVI answer's controls (Ammar's order, 29 Nov 2026), with no page in them so plain node can test them
   (tools/concierge_controls.test.mjs). The page part is concierge_controls.js.
   - Share: the words a friend gets in Messages. LetsNavi's messages hold text, a photo, a moment, a place or a profile
     (POST /api/conversations/{id}/messages); there is no answer or plan card, so an answer or a plan goes as one text message:
     the question, the start of NAVI's reply, its places in order, and a link that opens the question on the map.
   - Poll: a story poll's question and answers, checked here. LetsNavi has no poll endpoint yet (story polls are on hold until the
     backend serves and checks them), so a poll is never posted: it is kept as a draft in this browser only.
   - +: NAVI's own plans, kept in this browser like My plans. New plan starts one from the answer's places; Add to plan adds them
     to the newest plan (or starts one when there is none). A place already in the plan is not added twice.
   - History: the kept conversations, newest first, under Today, Yesterday, Previous 7 days and Older, by the phone's own calendar. */
(function(root){
'use strict';
const PLANS_KEY='atlas.naviplans',DRAFTS_KEY='atlas.polldrafts',MAX_PLANS=20,MAX_STOPS=12,MAX_DRAFTS=10;
const MESSAGE_MAX=2000;   // backend MESSAGE_TEXT_MAX (navi/db/models/community.py)
const Q_MAX=120,A_MAX=40,A_MIN=2,A_MOST=4;

const str=x=>x==null?'':String(x);
const clean=s=>str(s).replace(/\s+/g,' ').trim();

/* ---- a place in a plan: {name, m (city), xy, c (category), k (the listing card's own kind line, like "Bar & grill"),
   db (a database place's id), at (an event's start)} */
function stopOf(x){
  if(!x||typeof x!=='object')return null;
  const name=clean(x.name);if(!name)return null;
  const s={name};
  if(x.m)s.m=str(x.m);
  if(Array.isArray(x.xy)&&x.xy.length===2&&isFinite(x.xy[0])&&isFinite(x.xy[1])&&x.xy[0]!==null&&x.xy[1]!==null)s.xy=[+x.xy[0],+x.xy[1]];
  if(x.c)s.c=str(x.c);
  const k=clean(x.k);if(k)s.k=k.slice(0,60);
  if(x.db)s.db=str(x.db);
  if(x.at)s.at=str(x.at);
  return s;
}
/* The same place: the same name, in the same city when both say a city (saved_core.js reads a saved place the same way). */
const same=(a,b)=>a.name.toLowerCase()===b.name.toLowerCase()&&(!a.m||!b.m||a.m===b.m);
function uniq(list){const out=[];for(const x of list||[]){const s=stopOf(x);if(s&&!out.some(o=>same(o,s)))out.push(s);}return out;}

/* ---- NAVI's plans */
function normPlan(p){
  if(!p||typeof p!=='object'||!p.id)return null;
  return {id:str(p.id),title:clean(p.title)||'My plan',m:p.m?str(p.m):'',at:+p.at||0,stops:uniq(p.stops).slice(0,MAX_STOPS)};
}
function readPlans(store){
  let a=[];try{a=JSON.parse(store.getItem(PLANS_KEY)||'[]');}catch(e){}
  return Array.isArray(a)?a.map(normPlan).filter(Boolean):[];
}
function writePlans(store,list){try{store.setItem(PLANS_KEY,JSON.stringify(list.slice(0,MAX_PLANS)));return true;}catch(e){return false;}}
/* The plan Add to plan adds to: the one changed last. */
const activePlan=store=>readPlans(store)[0]||null;
const newId=now=>'np'+(+now).toString(36)+Math.random().toString(36).slice(2,6);
/* A new plan from these places, first in the list. Returns {ok, plan, added}; ok is false when the browser would not keep it. */
function newPlan(store,stops,o={}){
  const now=o.now==null?Date.now():+o.now,s=uniq(stops).slice(0,MAX_STOPS);
  const plan={id:newId(now),title:clean(o.title)||'My plan',m:o.m||(s[0]&&s[0].m)||'',at:now,stops:s};
  const ok=writePlans(store,[plan,...readPlans(store)]);
  const back=readPlans(store).find(p=>p.id===plan.id);
  return {ok:ok&&!!back,plan:back||plan,added:s.length};
}
/* Adds these places to the newest plan, leaving places already in it where they are. With no plan yet, starts one.
   Returns {ok, plan, added, created, full}: added counts only the new places; full when the plan holds MAX_STOPS. */
function addToPlan(store,stops,o={}){
  const list=readPlans(store),cur=list[0];
  if(!cur)return {...newPlan(store,stops,o),created:true,full:false};
  const now=o.now==null?Date.now():+o.now,fresh=uniq(stops).filter(s=>!cur.stops.some(x=>same(x,s)));
  const room=Math.max(0,MAX_STOPS-cur.stops.length),take=fresh.slice(0,room);
  const plan={...cur,at:now,stops:[...cur.stops,...take]};
  const ok=writePlans(store,[plan,...list.slice(1)]);
  const back=readPlans(store)[0];
  return {ok:ok&&!!back&&back.stops.length===plan.stops.length,plan:back||plan,added:take.length,created:false,full:fresh.length>take.length};
}
function removePlan(store,id){const list=readPlans(store);writePlans(store,list.filter(p=>p.id!==id));return readPlans(store).length<list.length;}

/* ---- Share: the link and the words */
/* The link that opens a question on the map, as the old Share made it (index.html). */
function shareUrl(base,q){return str(base)+'?q='+encodeURIComponent(clean(q));}
/* The words a plan's stop shows under its name: the listing's own kind, else its category, then its city. */
function stopLine(s,city){return [clean(s&&s.k)||clean(s&&s.c),clean(city)].filter(Boolean).join(' · ');}
/* The start of a reply, cut at a word, at most n characters, with an ellipsis when cut. */
function clip(s,n){s=clean(s);if(s.length<=n)return s;const cut=s.slice(0,n-1),at=cut.lastIndexOf(' ');return (at>n*0.5?cut.slice(0,at):cut).replace(/[\s,;:.-]+$/,'')+'…';}
/* One text message for an answer or a plan. o: {kind ('answer'|'plan'), q, reply, title, places:[{name, line, time}], url}.
   Always within the backend's 2000 characters: the reply is cut first, then the list of places. */
function shareText(o){
  const kind=o.kind==='plan'?'plan':'answer',url=str(o.url),places=(o.places||[]).map(p=>({name:clean(p&&p.name),line:clean(p&&p.line),time:clean(p&&p.time)})).filter(p=>p.name);
  const head=kind==='plan'?`My plan on LetsNavi${o.title?': '+clean(o.title):''}`:`NAVI on LetsNavi${o.q?': '+clip(o.q,140):''}`;
  const rows=places.map((p,i)=>`${kind==='plan'?(p.time||'Stop '+(i+1)):(i+1)+'.'} ${p.name}${p.line?' · '+p.line:''}`);
  for(let n=Math.min(8,rows.length),r=280;;){
    const body=kind==='answer'&&o.reply?clip(o.reply,r):'';
    const list=rows.slice(0,n),more=rows.length>n?`and ${rows.length-n} more`:'';
    const text=[head,body,list.join('\n'),more,url].filter(Boolean).join('\n\n');
    if(text.length<=MESSAGE_MAX)return text;
    if(r>80){r-=100;continue;}
    if(n>0){n--;continue;}
    return text.slice(0,MESSAGE_MAX);
  }
}

/* ---- Poll: a question and two to four answers */
/* The answers a poll starts with: the answer's places when it has two or more, else Yes and No. */
function pollAnswersFrom(names){
  const out=[];for(const n of names||[]){const a=clip(n,A_MAX);if(a&&!out.some(x=>x.toLowerCase()===a.toLowerCase()))out.push(a);if(out.length===A_MOST)break;}
  return out.length>=A_MIN?out:['Yes','No'];
}
/* Checks a poll. Returns {ok, error, poll:{question, answers}}; error says in words what to fix. */
function pollCheck(o){
  const question=clean(o&&o.question),answers=((o&&o.answers)||[]).map(clean).filter(Boolean);
  if(!question)return {ok:false,error:'Write your question.'};
  if(question.length>Q_MAX)return {ok:false,error:`Keep the question to ${Q_MAX} characters.`};
  if(answers.length<A_MIN)return {ok:false,error:'Give at least two answers.'};
  if(answers.length>A_MOST)return {ok:false,error:`A poll has at most ${A_MOST} answers.`};
  if(answers.some(a=>a.length>A_MAX))return {ok:false,error:`Keep each answer to ${A_MAX} characters.`};
  if(new Set(answers.map(a=>a.toLowerCase())).size!==answers.length)return {ok:false,error:'Each answer must be different.'};
  return {ok:true,error:'',poll:{question,answers}};
}
function readDrafts(store){
  let a=[];try{a=JSON.parse(store.getItem(DRAFTS_KEY)||'[]');}catch(e){}
  return Array.isArray(a)?a.filter(d=>d&&d.question&&Array.isArray(d.answers)):[];
}
/* Keeps a checked poll, with the card it copies, as a draft in this browser. Nothing is sent anywhere.
   Returns {ok, error, count}. */
function saveDraft(store,o,now){
  const c=pollCheck(o);if(!c.ok)return {ok:false,error:c.error,count:readDrafts(store).length};
  const card=o.card&&typeof o.card==='object'?{name:clean(o.card.name),line:clean(o.card.line),m:o.card.m?str(o.card.m):''}:null;
  const d={...c.poll,card:card&&card.name?card:null,at:now==null?Date.now():+now};
  const list=[d,...readDrafts(store)].slice(0,MAX_DRAFTS);
  try{store.setItem(DRAFTS_KEY,JSON.stringify(list));}catch(e){return {ok:false,error:'This browser would not keep the draft.',count:readDrafts(store).length};}
  const back=readDrafts(store);
  return back.length&&back[0].at===d.at&&back[0].question===d.question?{ok:true,error:'',count:back.length}:{ok:false,error:'This browser would not keep the draft.',count:back.length};
}

/* ---- History: conversations by day, newest first. sessions: [{id, title, at}]; now: a time in ms; tzOffset only for tests. */
function dayStart(t){const d=new Date(t);d.setHours(0,0,0,0);return d.getTime();}
function historyGroups(sessions,now){
  const today=dayStart(now==null?Date.now():now),DAY=864e5,groups=[['Today',[]],['Yesterday',[]],['Previous 7 days',[]],['Older',[]]];
  const list=(sessions||[]).filter(s=>s&&s.id!=null).slice().sort((a,b)=>(+b.at||0)-(+a.at||0));
  for(const s of list){
    const d=dayStart(+s.at||0),age=Math.round((today-d)/DAY);
    groups[age<=0?0:age===1?1:age<=7?2:3][1].push(s);
  }
  return groups.filter(g=>g[1].length).map(([label,items])=>({label,items}));
}

const api={PLANS_KEY,DRAFTS_KEY,MESSAGE_MAX,MAX_STOPS,MAX_DRAFTS,Q_MAX,A_MAX,stopOf,same,uniq,readPlans,activePlan,newPlan,addToPlan,removePlan,
  shareUrl,clip,stopLine,shareText,pollAnswersFrom,pollCheck,readDrafts,saveDraft,historyGroups};
root.NAVI_CTRL_CORE=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
