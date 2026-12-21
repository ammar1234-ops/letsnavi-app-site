// Exercise the actual paywall and referral handlers with offline provider responses.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../premium.js'),'utf8').split('// Present the membership offer')[0];
class Element {
  constructor(){this.innerHTML='';this.children=[];this.listeners={};this.dataset={};this.textContent='';this.disabled=false;this.value='';this.nodes={};}
  setAttribute(){} remove(){} appendChild(el){this.children.push(el);return el;}
  querySelector(s){return this.nodes[s]||(this.nodes[s]=new Element());}
  querySelectorAll(){return [];}
  addEventListener(t,f){this.listeners[t]=f;}
}
function setup({native=false,amount=499,trial=14,referralDays=14,referralReply}={}) {
  const document={head:new Element(),body:new Element(),createElement:()=>new Element(),querySelectorAll:()=>[],addEventListener(){}};
  const calls=[];
  const win={addEventListener(){},dispatchEvent(){},LetsNaviApp:native?{can:['premium']}:null};
  const context={window:win,document,localStorage:{getItem:()=> '1'},location:{search:''},URLSearchParams,Intl,Date,JSON,Promise,CustomEvent:class{},setTimeout(){},fetch:async(path,opts)=>{
    calls.push({path,opts});
    const reply=path==='/api/auth/me'?{premium:false}:path.endsWith('/plans')?{trial_days:trial,referral_access_days:referralDays,plans:[{key:'student',available:true,eligible:true,amount_cents:499,currency:'usd',interval:'month'},{key:'yearly',available:true,eligible:true,amount_cents:7999,currency:'usd',interval:'year'},{key:'monthly',available:true,eligible:true,amount_cents:amount,currency:'usd',interval:'month'}]}:referralReply;
    return {status:reply?200:404,json:async()=>reply};
  }};
  if(native)context.LetsNaviApp=win.LetsNaviApp;
  vm.runInNewContext(source,context);
  return {document,win,calls};
}
test('one universal price, fourteen-day trial, no student or annual offer',async()=>{
  const {win,document}=setup();await win.NAVI_PREMIUM.open();
  const body=document.body.children[0].querySelector('.nvs-scroll');
  assert.match(body.innerHTML,/\$4\.99/);assert.match(body.innerHTML,/14-day free trial/);
  assert.doesNotMatch(body.innerHTML,/Student|Yearly|data-k="student"|data-k="yearly"/);
});
test('stale backend prices cannot open checkout',async()=>{
  const {win,document,calls}=setup({amount:999});await win.NAVI_PREMIUM.open();
  assert.match(document.body.children[0].querySelector('.nvs-scroll').innerHTML,/being updated/);
  assert.equal(calls.some(x=>x.path.includes('checkout')),false);
});
test('native purchase stays with Apple and exposes the correct offer',async()=>{
  const {win,document,calls}=setup({native:true});await win.NAVI_PREMIUM.open();
  const body=document.body.children[0].querySelector('.nvs-scroll');
  assert.match(body.innerHTML,/14 days free/);assert.match(body.innerHTML,/\$4\.99 a month/);
  assert.match(body.innerHTML,/data-ln-native="premium"/);assert.equal(calls.some(x=>x.path.includes('checkout')),false);
});
test('referral redemption starts no purchase and reports no renewal',async()=>{
  const until=new Date(Date.now()+14*86400000).toISOString();
  const {win,document,calls}=setup({referralReply:{premium:true,until,will_renew:false}});
  await win.NAVI_PREMIUM.open();
  const box=document.body.children[0].querySelector('.nvs-scroll').children[0];
  box.querySelector('input').value='inviter';
  await box.querySelector('form').listeners.submit({preventDefault(){}});
  assert.match(box.querySelector('[role="status"]').textContent,/No subscription was started/);
  assert.equal(calls.filter(x=>x.opts.method==='POST').length,1);
  assert.equal(calls.at(-1).path,'/api/billing/premium/referral/redeem');
});
test('an older backend never shows a referral form it cannot fulfill',async()=>{
  const {win,document}=setup({referralDays:0});await win.NAVI_PREMIUM.open();
  assert.equal(document.body.children[0].querySelector('.nvs-scroll').children.length,0);
});
