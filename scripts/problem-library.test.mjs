import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as lib from '../web/lib.js';
import * as bookModule from '../web/book.js';
import * as i18n from '../web/i18n.js';
import * as native from '../web/native.js';
import * as record from '../web/experiment-record.js';
import * as problems from '../web/problem-library.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// npm run check builds once before running these tests; never start another build here.
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const library=data.problemLibrary,records=data.competitions;
const sourceLibrary=JSON.parse(await fs.readFile(path.join(root,'content/problem-library.json'),'utf8'));
const source=String(await fs.readFile(path.join(root,'web/app.js'))).replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));
const markup=await fs.readFile(path.join(root,'web/index.html'),'utf8');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate){for(let i=0;i<100;i++){if(predicate())return;await sleep(5);}throw Error('The isolated application did not settle');}

async function browser(hash,{authenticated=false,initialJob=null}={}){
 const errors=[],calls=[],workers=[];let model=initialJob;
 const console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(markup,{url:`https://int-fac.lookeng.cn/${hash}`,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const window=dom.window;
 window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,record,problems,bookModule,i18n,{e:lib.escapeHTML});
 window.Worker=class{constructor(...args){workers.push(args);throw Error('Selecting a problem must not start a worker');}};
 const json=value=>new Response(JSON.stringify(value));
 const fetch=async(input,options={})=>{
  const url=new URL(String(input),window.document.baseURI),method=options.method||'GET';
  const body=options.body?JSON.parse(options.body):undefined;calls.push({path:url.pathname,method,body});
  if(url.pathname==='/data.json')return json(data);
  if(url.pathname==='/api/native/auth/session')return json({authenticated,csrf_token:authenticated?'fake-library-test-csrf':null});
  if(url.pathname==='/api/native/status')return json({cpu_count:2,supported_engines:Object.keys(native.nativeEngineLabels).map(id=>({id,available:true,operationBudgetSupported:['rho','aks','primality'].includes(id)}))});
  if(url.pathname==='/api/native/jobs'&&method==='GET')return json({jobs:model?[model]:[]});
  if(url.pathname==='/api/native/jobs'&&method==='POST'){
   model={id:'mock-only-no-computation',n:body.n,algorithm:body.algorithm,workers:2,seed:body.seed||'0',attempt:0,status:'partial',limits:body.limits,
    result:{n:body.n,kind:'factorization',status:'partial',factors:[],remaining:[body.n],verified_product:true,factorization_complete:false}};
   return json({job:model});
  }
  if(model&&url.pathname===`/api/native/jobs/${model.id}`&&method==='GET')return json({job:model});
  if(model&&url.pathname===`/api/native/jobs/${model.id}/events`&&method==='GET')return json({events:[],next_cursor:0});
  throw Error(`Unexpected isolated request ${method} ${url.pathname}`);
 };
 window.fetch=fetch;
 const previous=new Map();
 for(const [key,value]of Object.entries({document:window.document,FormData:window.FormData,location:window.location,fetch})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 }
 const close=()=>{window.__disposeApp?.();dom.window.close();for(const [key,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}};
 try{
  await vm.runInContext(`(async()=>{${source}\n globalThis.__disposeApp=()=>{activeNativeView?.dispose();stopWorker();};})()`,dom.getInternalVMContext(),{filename:'web/app.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(window.document.querySelector('#main').textContent,/研究手册未能打开/);
  return {dom,window,document:window.document,calls,workers,errors,close};
 }catch(error){close();throw error;}
}
function assertIdle(f){assert.deepEqual(f.errors,[]);assert.equal(f.workers.length,0);assert.equal(f.calls.filter(c=>c.method!=='GET').length,0);}
function settings(form){return Object.fromEntries(['execution','method','mode','seconds','budget','seed','maxR'].map(name=>[name,form.elements[name].value]));}

test('题库保持原53条索引，数值/位数/来源/运行范围可独立核对',()=>{
 assert.deepEqual(library,sourceLibrary);assert.equal(library.schemaVersion,1);
 assert.equal(records.length,53);assert.equal(records.filter(x=>x.group==='china').length,36);
 const recordIds=new Set(records.map(r=>r.id)),instanceIds=new Set(library.instances.map(x=>x.id));
 assert.equal(instanceIds.size,library.instances.length);assert.ok(library.instances.length>=3);
 const states=new Set(['active','upcoming','ended','standing','research','archived','unverified']);
 for(const event of library.currentEvents){
  assert.ok(states.has(event.state));assert.ok(event.checkedAt&&event.sources.length);
  assert.equal(event.submissionVerified,false,'Browsing a public event does not verify submission access');
  for(const id of event.competitionIds)assert.ok(recordIds.has(id));
  for(const s of event.sources)assert.ok(['http:','https:'].includes(new URL(s.url).protocol));
 }
 for(const row of library.coverage){
  assert.ok(Number.isInteger(row.indexedProblems)&&row.indexedProblems>=0);
  if(row.verifiedProblems!=null)assert.ok(Number.isInteger(row.verifiedProblems)&&row.verifiedProblems>=0&&row.verifiedProblems<=row.indexedProblems);
  if(row.expectedProblems!=null)assert.ok(Number.isInteger(row.expectedProblems)&&row.expectedProblems>=row.indexedProblems);
  const matching=records.filter(r=>r.series===row.series&&String(r.year||'')===String(row.year||''));
  if(row.year!=null&&matching.length)assert.equal(row.indexedProblems,matching.length);
 }
 for(const entry of library.problemResources||[]){
  assert.ok(recordIds.has(entry.competitionId));assert.ok(entry.resources.length);
  for(const resource of entry.resources)assert.ok(['http:','https:'].includes(new URL(resource.url).protocol));
 }
 for(const x of library.instances){
  assert.ok(recordIds.has(x.competitionId));assert.equal(typeof x.n,'string');assert.match(x.n,/^[0-9]+$/);assert.ok(BigInt(x.n)>=2n);
  assert.equal(x.n.length,x.decimalDigits);assert.equal(BigInt(x.n).toString(2).length,x.bitLength);
  assert.equal(createHash('sha256').update(x.n).digest('hex'),x.inputSha256);
  assert.ok(['factorize','find-factor','primality'].includes(x.goal));assert.ok(['general','structured','primality'].includes(x.taskModel));
  assert.ok(['not-run','partial','complete'].includes(x.runStatus));assert.ok(x.structure&&x.labScope&&x.source.checkedAt);
  assert.ok(['http:','https:'].includes(new URL(x.source.url).protocol));
  if(x.source.documentSha256!=null)assert.match(x.source.documentSha256,/^[a-f0-9]{64}$/);
  if(x.referenceFactors?.length)assert.equal(x.referenceFactors.reduce((p,f)=>{assert.equal(typeof f,'string');return p*BigInt(f);},1n),BigInt(x.n),'A displayed complete reference split must multiply to the whole input');
 }
 for(const title of ['RSA-100','RSA-129']){
  const x=library.instances.find(x=>x.title.includes(title));assert.ok(x);assert.equal(x.runStatus,'not-run','Published historical answers are not a new local factor search');
  if(title==='RSA-129')assert.match([x.title,...x.notes].join(' '),/前身|非.*正式/);
 }
 const rsaEvent=library.currentEvents.find(x=>x.competitionIds.includes('rsa-challenge'));
 assert.ok(rsaEvent&&['archived','ended'].includes(rsaEvent.state));assert.match(rsaEvent.summary,/2007|停办|结束|退役/);
 assert.doesNotMatch(JSON.stringify(library),/\/home\/|\/Users\/|file:\/\//);
});

test('活动状态与年份分开，model/run组合不能跨同题不同实例拼接',()=>{
 const rows=[{id:'annual',title:'Only record metadata',series:'Tests',year:2026,relationshipCategory:'direct'},
  {id:'old',title:'Historical',series:'Tests',year:2018,relationshipCategory:'direct'},
  {id:'standing',title:'Standing',series:'Practice',year:null,relationshipCategory:'direct'},
  {id:'unknown',title:'Unknown',series:'Practice',year:null,relationshipCategory:'pending'}];
 const numeric=[{id:'a-general',competitionId:'annual',title:'plain integer',taskModel:'general',runStatus:'not-run'},
  {id:'a-structured',competitionId:'annual',title:'special leak',taskModel:'structured',runStatus:'complete'}];
 const fixture={checkedAt:'2026-11-28',instances:numeric,currentEvents:[{competitionIds:['annual'],state:'ended'},
  {competitionIds:['standing'],state:'standing'}]};
 assert.equal(problems.lifecycleFor(rows[0],fixture).state,'ended');assert.equal(problems.lifecycleFor(rows[1],fixture).state,'archived');
 assert.equal(problems.lifecycleFor(rows[3],fixture).state,'unverified');
 assert.deepEqual(problems.filterProblemRecords(rows,new URLSearchParams('state=active'),fixture),[]);
 assert.deepEqual(problems.filterProblemRecords(rows,new URLSearchParams('state=standing'),fixture).map(x=>x.id),['standing']);
 const milestones={...fixture,currentEvents:[{competitionIds:['annual'],state:'active'},{competitionIds:['annual'],state:'upcoming'}]};
 for(const state of ['active','upcoming'])assert.deepEqual(problems.filterProblemRecords(rows,new URLSearchParams({state}),milestones).map(x=>x.id),['annual']);
 const multiTags=problems.renderLifecycleTag(rows[0],milestones);assert.match(multiTags,/官方标示进行中/);assert.match(multiTags,/尚未开始/);
 const combined=new URLSearchParams('model=general&run=complete');
 assert.deepEqual(problems.filterProblemRecords(rows,combined,fixture),[]);
 assert.deepEqual(problems.filterProblemInstances(rows,combined,fixture),[]);
 assert.deepEqual(problems.filterProblemInstances(rows,new URLSearchParams('model=structured&run=complete&q=special'),fixture).map(x=>x.id),['a-structured']);
 assert.deepEqual(problems.filterProblemInstances(rows,new URLSearchParams({model:'structured',run:'complete',q:'Only record metadata'}),fixture).map(x=>x.id),['a-structured']);
 assert.deepEqual(problems.filterProblemRecords(rows,new URLSearchParams('year=2018'),fixture).map(x=>x.id),['old']);
 assert.deepEqual(problems.filterProblemRecords(rows,new URLSearchParams('ready=1'),fixture).map(x=>x.id),['annual']);
});

test('真实题库筛选可经URL往返，每个载入入口只携带实例ID和初始方法',()=>{
 for(const x of library.instances){
  const {path,params}=lib.parseRoute(problems.instanceRoute(x));assert.equal(path,'/lab');
  assert.equal(params.get('instance'),x.id);assert.equal(params.has('n'),false);assert.equal(params.has('referenceFactors'),false);
  assert.equal(params.get('execution'),x.labMethod==='fermat'?'browser':'recall');
  const record=records.find(r=>r.id===x.competitionId);
  const filter=lib.parseRoute(lib.routeURL('/competitions',{view:'inputs',year:record.year,model:x.taskModel,run:x.runStatus}));
  assert.ok(problems.filterProblemInstances(records,filter.params,library).some(i=>i.id===x.id));
 }
 const missing=problems.renderProblemInstances([]);assert.match(missing,/尚无已核对/);assert.doesNotMatch(missing,/href="#\/lab/);
 assert.match(problems.renderLabProblemNotice(library.instances[0]),/点击运行才开始/);
});

test('题库页面链接刷新完整还原大整数，不自动创建作业或浏览器Worker',async()=>{
 const routes=new Map(),pages=Math.ceil(library.instances.length/12);
 for(let index=1;index<=pages;index++){
  const page=await browser(`#/competitions?view=inputs&page=${index}`);
  try{
   const cards=[...page.document.querySelectorAll('.problem-instance')];assert.equal(cards.length,Math.min(12,library.instances.length-(index-1)*12));
   for(const card of cards){
    const x=library.instances.find(x=>card.id===`instance-${x.id}`);assert.ok(x);assert.ok(!routes.has(x.id));
    assert.equal(card.querySelector('.problem-integer').textContent,x.n);
    const href=card.querySelector('a[href^="#/lab"]').getAttribute('href');assert.equal(href,problems.instanceRoute(x));routes.set(x.id,href);
   }
   if(index<pages){
    const next=[...page.document.querySelectorAll('.pager a')].find(a=>a.textContent.includes('下一页'));assert.ok(next);
    const params=lib.parseRoute(next.getAttribute('href')).params;assert.equal(params.get('view'),'inputs');assert.equal(params.get('page'),String(index+1));
   }
   assertIdle(page);
  }finally{page.close();}
 }
 assert.equal(routes.size,library.instances.length);
 const candidates=[...new Map([
   [...library.instances].sort((a,b)=>b.decimalDigits-a.decimalDigits)[0],
   library.instances.find(x=>x.title.includes('RSA-100')),
   library.instances.find(x=>x.title.includes('RSA-129')),
   library.instances.find(x=>x.labMethod==='fermat')
  ].filter(Boolean).map(x=>[x.id,x])).values()];
 for(const x of candidates){
  const f=await browser(routes.get(x.id));
  try{
   const n=f.document.querySelector('#lab-n');assert.equal(n.value,x.n);assert.equal(n.hasAttribute('maxlength'),false);
   assert.ok(f.document.querySelector('.lab-problem-notice').textContent.includes(x.labScope));assertIdle(f);
  }finally{f.close();}
 }
});

test('实验页输入卡片：选中题库条目即载入，执行位置开关与位数读数随输入更新，不创建作业或Worker',async()=>{
 const f=await browser('#/lab?execution=browser&method=rho');
 try{
  const d=f.document,w=f.window||d.defaultView,form=d.querySelector('#lab-form'),picker=d.querySelector('#lab-problem-instance'),size=d.querySelector('#lab-size');
  assert.equal(size.textContent,'4 位 · 13 比特','the default 8051 is read as 4 digits, 13 bits');
  const sample=[...library.instances].sort((a,b)=>b.decimalDigits-a.decimalDigits)[0];
  picker.value=sample.id;picker.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(form.elements.n.value,sample.n,'choosing an entry loads it without a second click');
  assert.equal(size.textContent,`${sample.decimalDigits} 位 · ${sample.bitLength} 比特`);
  const [local,server]=d.querySelectorAll('[data-segmented="lab-execution"] button');
  assert.equal(local.getAttribute('aria-pressed'),'true');assert.equal(server.getAttribute('aria-pressed'),'false');
  server.click();
  assert.equal(form.elements.execution.value,'recall');assert.equal(server.getAttribute('aria-pressed'),'true');assert.equal(local.getAttribute('aria-pressed'),'false');
  local.click();assert.equal(form.elements.execution.value,'browser');
  assert.ok(d.querySelector('.lab-run #run-factor'),'Run sits in the same row as the execution switch and the method');
  assert.equal(d.querySelector('#lab-form input[type=password]'),null,'no credential field on the lab page');
  assertIdle(f);
 }finally{f.close();}
});

test('同页picker载入只改变N及题意上下文，自定义N不冒充已核原实例',async()=>{
 const f=await browser('#/lab?execution=browser&method=rho&mode=bounded&seconds=9&budget=31&seed=4');
 try{
  const form=f.document.querySelector('#lab-form'),before=settings(form),picker=f.document.querySelector('#lab-problem-instance');assert.ok(picker);
  const b1=f.document.querySelector('#native-ecm-b1'),curves=f.document.querySelector('#native-ecm-curves');b1.value='300000';curves.value='7';
  const sample=[...library.instances].sort((a,b)=>b.decimalDigits-a.decimalDigits)[0];
  picker.value=sample.id;f.document.querySelector('#lab-load-instance').click();
  assert.equal(form.elements.n.value,sample.n);assert.deepEqual(settings(form),before);
  assert.equal(b1.value,'300000');assert.equal(curves.value,'7');
  assert.ok(f.document.querySelector('#lab-problem-context').textContent.includes(sample.title));assertIdle(f);
 }finally{f.close();}
 const sample=[...library.instances].sort((a,b)=>b.decimalDigits-a.decimalDigits)[0];
 const modified=await browser(problems.instanceRoute(sample)+'&n=00017');
 try{
  assert.equal(modified.document.querySelector('#lab-n').value,'00017');
  assert.equal(modified.document.querySelector('.lab-problem-notice'),null,'A changed integer is not the audited original sample');assertIdle(modified);
 }finally{modified.close();}
});

test('只有明确点击运行才发出原生作业请求，公布参考因子不会进入搜索参数',async()=>{
 const sample=library.instances.find(x=>x.title.includes('RSA-100'));
 const f=await browser(problems.instanceRoute(sample),{authenticated:true});
 try{
  await until(()=>f.calls.some(x=>x.path==='/api/native/status')&&!f.document.querySelector('#native-authorized').hidden);
  assertIdle(f);f.document.querySelector('#run-factor').click();
  await until(()=>f.calls.some(x=>x.path==='/api/native/jobs'&&x.method==='POST'));
  const writes=f.calls.filter(x=>x.method==='POST');assert.equal(writes.length,1);
  assert.equal(writes[0].body.n,sample.n);
  assert.ok(Object.keys(writes[0].body).every(k=>['n','algorithm','workers','seed','algorithm_params','limits'].includes(k)));
  assert.ok(!Object.hasOwn(writes[0].body,'referenceFactors'));assert.ok(!Object.hasOwn(writes[0].body,'resume'));
  assert.equal(f.workers.length,0);assert.deepEqual(f.errors,[]);
 }finally{f.close();}
});

test('切换到不同整数的历史作业后不保留原题库样例的身份说明',async()=>{
 const sample=library.instances.filter(x=>x.labMethod!=='fermat').sort((a,b)=>b.decimalDigits-a.decimalDigits)[0];
 const old={id:'mock-history-only',n:'51',algorithm:'rho',workers:2,seed:'7',attempt:0,status:'partial',created_at:'2026-11-28T00:00:00Z',limits:{seconds:0,operations:17},
  result:{n:'51',kind:'factorization',status:'partial',factors:[],remaining:['51'],verified_product:true,factorization_complete:false}};
 const f=await browser(problems.instanceRoute(sample),{authenticated:true,initialJob:old});
 try{
  await until(()=>f.document.querySelector('[data-job="mock-history-only"]'));
  assert.ok(f.document.querySelector('#lab-problem-context').textContent.includes(sample.title));
  f.document.querySelector('[data-job="mock-history-only"]').click();
  await until(()=>f.document.querySelector('#lab-n').value==='51');
  assert.ok(!f.document.querySelector('#lab-problem-context').textContent.includes(sample.title));assertIdle(f);
 }finally{f.close();}
});

test('随机出题视图即时生成题目，载入实验页时带完整的N，不创建作业或Worker',async()=>{
 const page=await browser('#/competitions?view=random&k=2&min=10&max=10&count=3&seed=wired');let href,n;
 try{
  await until(()=>page.document.querySelectorAll('.gen-problem').length===3);
  assert.deepEqual([...page.document.querySelectorAll('.problem-views a')].map(a=>a.classList.contains('selected')),[false,false,true]);
  assert.equal(page.document.querySelector('h1').textContent,'随机出题');assert.equal(page.document.querySelector('form[data-filter]'),null);
  const card=page.document.querySelector('.gen-problem');n=card.dataset.n;href=card.querySelector('a[href^="#/lab"]').getAttribute('href');
  const factors=[...card.querySelectorAll('.gen-answer li code')].map(x=>BigInt(x.textContent));
  assert.equal(factors.length,2);assert.ok(factors.every(p=>String(p).length===10));assert.equal(String(factors[0]*factors[1]),n);
  assert.equal(lib.parseRoute(href).params.get('n'),n);assertIdle(page);
 }finally{page.close();}
 const lab=await browser(href);
 try{assert.equal(lab.document.querySelector('#lab-n').value,n);assertIdle(lab);}finally{lab.close();}
 const catalog=await browser('#/competitions');
 try{
  const tabs=[...catalog.document.querySelectorAll('.problem-views a')];assert.equal(tabs.length,3);
  assert.equal(tabs[2].getAttribute('href'),'#/competitions?view=random');assert.equal(catalog.document.querySelector('[data-gen]'),null);assertIdle(catalog);
 }finally{catalog.close();}
});
