import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {bindNative} from '../web/native.js';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate){for(let i=0;i<400;i++){if(predicate())return;await sleep(5);}throw Error('DOM interaction did not settle');}
const response=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const engines=['rho','flint','primality','aks','ecm','pocklington'].map(id=>({id,available:true,operationBudgetSupported:['rho','primality','aks'].includes(id)}));
function job(status='running'){
 return {id:'same-job',n:'51',algorithm:'rho',workers:1,seed:'3',status,attempt:0,limits:{seconds:2,operations:0},algorithm_params:{},created_at:'2026-11-28T00:00:00Z',result:{kind:'factorization',status:'partial',n:'51',factors:[{value:'3',exponent:1,primality:'unknown',discovery_wall_seconds:.7,primality_wall_seconds:null}],remaining:['17'],verified_product:true,factorization_complete:false}};
}
function fixture(t,{authenticated=true,initialJob=null,onRequest=()=>{},onSession}={}){
 const dom=new JSDOM('<form id="lab-form"><input name="n" value="51"><select name="method"><option value="rho">rho</option><option value="flint">flint</option></select><select name="mode"><option value="continuous">continuous</option><option value="bounded">bounded</option></select><input name="budget" value="0"><input name="seconds" value="0"><input name="seed" value="3"></form><div id="native-panel"></div><h2 id="title"></h2><div id="result"></div><button id="run"></button><button id="stop"></button>',{url:'https://int-fac.lookeng.cn/#/lab'});
 const previous=new Map();for(const [key,value] of Object.entries({document:dom.window.document,FormData:dom.window.FormData,location:dom.window.location})){previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});}
 const calls=[];let model=initialJob,loggedIn=authenticated;
 previous.set('fetch',Object.getOwnPropertyDescriptor(globalThis,'fetch'));
 globalThis.fetch=async(url,options={})=>{
  const path=String(url).replace('/api/native',''),method=options.method||'GET',body=options.body?JSON.parse(options.body):undefined;
  calls.push({path,method,body});const custom=onRequest({path,method,body,calls});if(custom!==undefined)return await custom;
  if(path==='/auth/session')return response({authenticated:loggedIn,csrf_token:loggedIn?'fake-test-csrf':null});
  if(path==='/status')return response({cpu_count:2,supported_engines:engines});
  if(path==='/jobs'&&method==='GET')return response({jobs:model?[model]:[]});
  if(path==='/jobs'&&method==='POST'){model={...job('queued'),...body,result:{n:body.n,kind:'factorization',status:'partial',factors:[],remaining:[body.n],verified_product:true,factorization_complete:false}};return response({job:model});}
  if(path==='/jobs/same-job'&&method==='GET')return response({job:model});
  if(path==='/jobs/same-job/events?after=0')return response({events:[],next_cursor:0});
  if(path==='/jobs/same-job/cancel'){model={...model,status:'cancelled'};return response({job:model});}
  if(path==='/jobs/same-job/resume'){model={...model,...body,status:'queued',attempt:model.attempt+1};return response({job:model});}
  throw Error(`Unexpected test request ${method} ${path}`);
 };
 const document=dom.window.document,form=document.querySelector('#lab-form');
 const controller=bindNative({form,onSession,result:document.querySelector('#result'),title:document.querySelector('#title'),runButton:document.querySelector('#run'),stopButton:document.querySelector('#stop'),onJobSelected:chosen=>{form.elements.n.value=chosen.n;form.elements.method.value=chosen.algorithm;form.elements.seed.value=chosen.seed;form.elements.mode.value='bounded';form.elements.seconds.value=chosen.limits.seconds;form.elements.budget.value=chosen.limits.operations;}});
 t.after(()=>{controller.dispose();dom.window.close();for(const [key,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
 controller.activate();return {dom,document,form,controller,calls};
}

test('访客用不计操作数的引擎（FLINT）也能试算：只带时间上限，不带操作预算',async t=>{
 const guest=({path,method,body})=>{
  if(path==='/guest/jobs'&&method==='POST')return response({job:{...job('queued'),id:'guest-job',n:body.n,algorithm:body.algorithm,workers:body.workers,limits:body.limits},guest_token:'test-guest-token',guest_limits:{seconds:5,workers:1,max_digits:500}});
  if(path==='/guest/jobs/guest-job')return response({job:{...job('partial'),id:'guest-job'}});
  if(path.startsWith('/guest/jobs/guest-job/events'))return response({events:[],next_cursor:0});
 };
 const f=fixture(t,{authenticated:false,onRequest:guest});
 await until(()=>/访客/.test(f.document.querySelector('.native-status').textContent));
 await f.controller.submit({n:'8051',method:'flint',mode:'continuous',budget:'100000000',seconds:'60'});
 const trials=f.calls.filter(x=>x.method==='POST'&&x.path==='/guest/jobs');
 assert.equal(trials.length,1,'the default engine must reach the guest endpoint');
 assert.equal(trials[0].body.algorithm,'flint');assert.equal(trials[0].body.limits.operations,0);
 assert.ok(trials[0].body.limits.seconds>0&&trials[0].body.limits.seconds<=5);
 assert.doesNotMatch(f.document.querySelector('#native-message').textContent,/操作预算/);
});

test('未登录时提交走访客试算，双击只建一个；面板里没有登录表单，只有去登录页的链接',async t=>{
 const guest=({path,method,body})=>{
  if(path==='/guest/jobs'&&method==='POST')return response({job:{...job('queued'),id:'guest-job',n:body.n,workers:body.workers,limits:body.limits},guest_token:'test-guest-token',guest_limits:{seconds:5,workers:1,max_digits:500}});
  if(path==='/guest/jobs/guest-job')return response({job:{...job('partial'),id:'guest-job'}});
  if(path.startsWith('/guest/jobs/guest-job/events'))return response({events:[],next_cursor:0});
 };
 const sessions=[],f=fixture(t,{authenticated:false,onRequest:guest,onSession:x=>sessions.push(x)});
 await until(()=>/访客/.test(f.document.querySelector('.native-status').textContent));
 assert.deepEqual(sessions.at(-1),{available:true,authenticated:false,name:null});
 const input={n:'8051',method:'rho',mode:'continuous'};await Promise.all([f.controller.submit(input),f.controller.submit(input)]);
 const trials=f.calls.filter(x=>x.method==='POST'&&x.path==='/guest/jobs');
 assert.equal(trials.length,1);assert.equal(trials[0].body.n,'8051');assert.equal(trials[0].body.workers,1);assert.ok(trials[0].body.limits.seconds>0&&trials[0].body.limits.seconds<=5);
 assert.equal(f.calls.filter(x=>x.method==='POST'&&x.path==='/jobs').length,0);
 const panel=f.document.querySelector('#native-panel');
 assert.equal(panel.querySelector('form'),null);assert.equal(panel.querySelector('input[type=password]'),null);assert.equal(panel.querySelector('#native-logout'),null);
 const link=panel.querySelector('#native-login-link');assert.ok(link);assert.ok(!panel.querySelector('#native-login-box').hidden);assert.ok(panel.querySelector('#native-authorized').hidden);
 // The link takes the lab's current inputs along, so that signing in comes back to the same experiment.
 link.dispatchEvent(new f.dom.window.Event('click',{bubbles:true,cancelable:true}));
 const target=new URLSearchParams(link.getAttribute('href').split('?')[1]);
 assert.ok(link.getAttribute('href').startsWith('#/login?'));assert.equal(target.get('next'),'#/lab?n=51&method=rho&mode=continuous&budget=0&seconds=0&seed=3');
 assert.equal(f.calls.filter(x=>x.path.startsWith('/auth/')&&x.method!=='GET').length,0);
});
test('已登录时提交建自己的长任务，退出入口不在实验页',async t=>{
 const sessions=[],f=fixture(t,{onSession:x=>sessions.push(x)});
 await until(()=>!f.document.querySelector('#native-authorized').hidden);await until(()=>!f.document.querySelector('#run').disabled);
 assert.equal(sessions.at(-1).authenticated,true);assert.ok(f.document.querySelector('#native-login-box').hidden);
 assert.equal(f.document.querySelector('#native-logout'),null);assert.ok(f.document.querySelector('#native-account-link').getAttribute('href').startsWith('#/login'));
 await f.controller.submit({n:'8051',method:'rho',mode:'continuous'});
 const created=f.calls.filter(x=>x.method==='POST'&&x.path==='/jobs');assert.equal(created.length,1);assert.equal(created[0].body.n,'8051');assert.deepEqual(created[0].body.limits,{seconds:0,operations:0});
 assert.equal(f.calls.filter(x=>x.path==='/guest/jobs').length,0);
});
test('修改算法和预算先停止原作业，再带覆盖参数继续同一个原N',async t=>{
 const f=fixture(t,{initialJob:job()});await until(()=>f.document.querySelector('[data-job]'));f.document.querySelector('[data-job]').click();await until(()=>f.document.querySelector('#native-continue'));
 assert.match(f.document.querySelector('#result').textContent,/尚未验证/);assert.match(f.document.querySelector('#result').textContent,/0.700 秒/);
 f.form.elements.method.value='flint';f.form.elements.seconds.value='4';f.form.elements.budget.disabled=true;f.document.querySelector('#native-workers').value='2';
 f.document.querySelector('#native-continue').click();f.document.querySelector('#native-continue').click();await until(()=>f.calls.some(x=>x.path.endsWith('/resume')));await until(()=>!f.document.querySelector('#run').disabled);
 const writes=f.calls.filter(x=>x.method==='POST');assert.deepEqual(writes.map(x=>x.path),['/jobs/same-job/cancel','/jobs/same-job/resume']);
 const payload=writes[1].body;assert.equal(payload.algorithm,'flint');assert.equal(payload.workers,2);assert.deepEqual(payload.limits,{seconds:4,operations:0});assert.ok(!Object.hasOwn(payload,'n'));assert.ok(!f.calls.some(x=>x.path==='/jobs'&&x.method==='POST'));assert.match(f.document.querySelector('#result').textContent,/0.700 秒/);
});

test('过期慢轮询不会在重新激活后制造并发轮询链',async t=>{
 let reads=0,oldResolve,newResolve;
 const f=fixture(t,{initialJob:job(),onRequest:({path,method})=>{
  if(path==='/jobs/same-job'&&method==='GET'){
   reads++;if(reads===2)return new Promise(resolve=>{oldResolve=resolve;});if(reads===3)return new Promise(resolve=>{newResolve=resolve;});
  }
 }});
 await until(()=>f.document.querySelector('[data-job]'));f.document.querySelector('[data-job]').click();await until(()=>f.document.querySelector('#native-continue'));await until(()=>oldResolve);
 f.controller.deactivate();f.controller.activate();await until(()=>newResolve);oldResolve(response({job:job()}));await sleep(350);assert.equal(reads,3,'旧轮询不应给新轮询链追加第三个在途请求');
 newResolve(response({job:{...job('cancelled'),result:{...job().result}}}));await sleep(20);assert.equal(reads,3);
});
