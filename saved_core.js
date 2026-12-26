/* Saved places, kept in this browser only (no account needed), with no page in them so plain node can test them
   (tools/saved.test.mjs). One list for every Save button: the listing card, See more, NAVI's cards and the tour,
   so a place saved in one is saved in all, and Profile › Saved places lists it (critic M5).
   Older saves are read too: a bare name (the card and See more) or {id, name, m, xy, at} (NAVI's cards).
   An entry is {name, m (city), xy, c (category), at (an event's start), db (a database place's id)}. */
(function(){
'use strict';
const KEY='atlas.saved',MAX=5000; // room for every place a person saves: what falls off the end is lost
function norm(x){
  if(typeof x==='string')return x.trim()?{name:x.trim()}:null;
  if(!x||typeof x!=='object'||!x.name)return null;
  const e={name:String(x.name)};
  if(x.m)e.m=String(x.m);
  if(Array.isArray(x.xy)&&x.xy.length===2&&isFinite(x.xy[0])&&isFinite(x.xy[1]))e.xy=[+x.xy[0],+x.xy[1]];
  if(x.c)e.c=String(x.c);
  if(x.at)e.at=String(x.at);
  if(x.db)e.db=String(x.db); // a database place's id, so its card opens again with its profile
  return e;
}
/* The same place: the same name, in the same city when both say a city. */
const same=(a,b)=>a.name===b.name&&(!a.m||!b.m||a.m===b.m);
function read(store){
  let a=[];try{a=JSON.parse(store.getItem(KEY)||'[]');}catch(e){}
  if(!Array.isArray(a))return [];
  const out=[];for(const x of a){const e=norm(x);if(!e)continue;const at=out.findIndex(o=>same(o,e));
    if(at<0)out.push(e);else out[at]={...e,...out[at]};} // keep the newest first, filling in what an older copy knew
  return out;
}
function write(store,list){try{store.setItem(KEY,JSON.stringify(list.slice(0,MAX)));}catch(e){}}
const has=(store,name,m)=>read(store).some(o=>same(o,{name,m}));
/* Saves or removes one place; `on` forces a side. Returns whether it is saved now, read back from the store:
   a private window or a full store can refuse the write, and then the place is not saved. */
function toggle(store,entry,on){
  const e=norm(entry);if(!e)return false;
  const list=read(store),was=list.some(o=>same(o,e)),want=on==null?!was:!!on;
  write(store,want?[{...(list.find(o=>same(o,e))||{}),...e},...list.filter(o=>!same(o,e))]:list.filter(o=>!same(o,e)));
  return read(store).some(o=>same(o,e));
}
/* Saves several at once (the tour's stops), first one first, leaving places already saved where they are. */
function add(store,entries){
  const list=read(store),fresh=[];
  for(const x of entries){const e=norm(x);if(e&&!list.some(o=>same(o,e))&&!fresh.some(o=>same(o,e)))fresh.push(e);}
  write(store,[...fresh,...list]);return fresh.length;
}
window.NAVI_SAVED={KEY,norm,same,read,has,toggle,add};
})();
