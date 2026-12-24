// Exercise the real sign-in handler without accounts, cookies, or external requests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const source=fs.readFileSync('gate/gate.js','utf8');
const handler=source.slice(source.indexOf('  async function signIn()'),source.indexOf("  f.addEventListener('submit'"));
async function run(login,session){
  const calls=[],writes=[],destinations=[];
  const ctx={f:{elements:{identifier:{value:'fixture-user'},password:{value:'fixture-password'}}},
    btn:{disabled:false},err:{textContent:''},SIGNED:'atlas.signedin',next:'/'};
  Object.assign(ctx,{call:async(...args)=>{calls.push(args);return args[0].endsWith('/login')?login:session;},
    store:{set:(...args)=>writes.push(['set',...args]),del:(...args)=>writes.push(['del',...args])},
    go:path=>destinations.push(path),AC:{authMessage:()=> 'Login refused'}});
  vm.runInNewContext(handler,ctx);await ctx.signIn();
  return {...ctx,calls,writes,destinations};
}
const accepted={status:200,j:{user:{id:'user-a'}}};
test('matching retained session opens the app only after the check',async()=>{
  const r=await run(accepted,{status:200,j:{id:'user-a'}});
  assert.deepEqual(r.destinations,['/']);assert.deepEqual(r.writes,[['set','atlas.signedin','1']]);
  assert.deepEqual(r.calls[1],['/api/auth/me','GET',undefined,9000]);
  assert.equal(r.f.elements.password.value,'');assert.equal(r.btn.disabled,false);
});
for(const [label,session] of [['missing cookie',{status:401}],['other account',{status:200,j:{id:'user-b'}}],
  ['malformed response',{status:200,j:{}}],['server unavailable',{status:503}],['network unavailable',{status:0}]]){
  test(label+' keeps the user on the gate with an actionable error',async()=>{
    const r=await run(accepted,session);
    assert.deepEqual(r.destinations,[]);assert.deepEqual(r.writes,[['del','atlas.signedin']]);
    assert.match(r.err.textContent,/confirm your session|keep your session/);
    assert.equal(r.f.elements.password.value,'');assert.equal(r.btn.disabled,false);
  });
}
test('wrong credentials do not trigger a session check',async()=>{
  const r=await run({status:401},null);
  assert.equal(r.calls.length,1);assert.deepEqual(r.destinations,[]);assert.deepEqual(r.writes,[]);
  assert.equal(r.err.textContent,'Login refused');assert.equal(r.btn.disabled,false);
});
