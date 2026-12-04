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
import * as library from '../web/problem-library.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// npm run check builds first; inspect that actual output without a parallel rebuild.
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const example=data.workedExamples.find(x=>x.id==='cmsecc-2018-02');
const app=await fs.readFile(path.join(root,'web/app.js'),'utf8');
const markup=await fs.readFile(path.join(root,'web/index.html'),'utf8');
// Run the actual application and real native controller without a browser server.
// Only ESM bindings and import.meta.url need adapting for this isolated DOM realm.
const source=app.replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));
const original=example.input.n,remaining=example.factorization.remaining.value;
const expectedFactors=['439883','1234567891','1732792378957','832328713672817',
 '952921534336737871','1309672216786572122317','1208925819614750508040051'];

async function browser(hash){
 const errors=[],calls=[],workers=[];
 const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(markup,{url:`https://int-fac.lookeng.cn/${hash}`,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const window=dom.window;
 window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,record,library,bookModule,i18n,{e:lib.escapeHTML});
 window.Worker=class {constructor(...args){workers.push(args);throw Error('Loading an example must not create a computation worker');}};
 const fetch=async(input,options={})=>{
  const url=new URL(String(input),window.document.baseURI),method=options.method||'GET';
  calls.push({path:url.pathname,method,body:options.body});
  if(url.pathname==='/data.json')return new Response(JSON.stringify(data));
  if(url.pathname==='/api/native/auth/session')return new Response(JSON.stringify({authenticated:false,csrf_token:null}));
  throw Error(`Loading an example must not issue ${method} ${url.pathname}`);
 };
 window.fetch=fetch;
 const previous=new Map();
 for(const [key,value]of Object.entries({document:window.document,FormData:window.FormData,location:window.location,fetch})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 }
 const close=()=>{
  window.__disposeApp?.();dom.window.close();
  for(const [key,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
 };
 try{
  await vm.runInContext(`(async()=>{${source}\n globalThis.__disposeApp=()=>{activeNativeView?.dispose();stopWorker();};})()`,dom.getInternalVMContext(),{filename:'web/app.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(window.document.querySelector('#main').textContent,/研究手册未能打开/);
  return {window,document:window.document,calls,workers,errors,close};
 }catch(error){close();throw error;}
}
function assertNoComputation(fixture){
 assert.deepEqual(fixture.errors,[]);
 assert.equal(fixture.workers.length,0);
 assert.equal(fixture.calls.filter(x=>x.method!=='GET').length,0);
 assert.equal(fixture.calls.filter(x=>/^\/api\/native\/jobs/.test(x.path)).length,0);
}
function settings(form){return Object.fromEntries(['execution','method','mode','seconds','budget','seed','maxR'].map(name=>[name,form.elements[name].value]));}

test('公开案例保留精确原数、七个素因子和未分解合数余数的数据合同',async()=>{
 assert.equal(example.schemaVersion,1);
 assert.equal(data.manifest.checkedAt,'2026-11-26');
 assert.equal(example.observedAt.slice(0,10),'2026-11-28');
 assert.match(original,/^[0-9]+$/);assert.match(remaining,/^[0-9]+$/);
 assert.equal(original.length,432);assert.equal(BigInt(original).toString(2).length,1434);
 assert.equal(example.input.decimalDigits,432);assert.equal(example.input.bitLength,1434);
 assert.equal(remaining.length,327);assert.equal(BigInt(remaining).toString(2).length,1085);
 assert.equal(example.factorization.remaining.decimalDigits,327);
 assert.equal(example.factorization.remaining.bitLength,1085);
 assert.equal(example.input.rawFileSha256,'3dbefc67822f91a49627ec80a4d84f641d3e8aff37d88548d656ec771682337e');
 assert.equal(example.input.decimalSha256,createHash('sha256').update(original).digest('hex'));
 assert.notEqual(example.input.decimalSha256,example.input.rawFileSha256);
 assert.equal(native.challenge2018.n,original,'Existing load button and new example must use the same complete integer');
 assert.deepEqual(example.factorization.factors.map(x=>x.value),expectedFactors);
 const product=example.factorization.factors.reduce((p,f)=>{
  assert.equal(typeof f.value,'string');assert.equal(f.exponent,1);assert.equal(f.primality,'prime');
  assert.equal(f.proof.proved,true);assert.equal(f.proof.independentlyRechecked,true);
  return p*BigInt(f.value)**BigInt(f.exponent);
 },BigInt(remaining));
 assert.equal(product,BigInt(original));
 assert.equal(example.factorization.verifiedProduct,true);
 assert.equal(example.factorization.completeFactorization,false);
 assert.equal(example.factorization.remaining.primality,'composite');
 assert.equal(example.factorization.remaining.proof.provedComposite,true);
 assert.doesNotMatch(JSON.stringify(example),/\/home\/|\/Users\/|file:\/\//);
 const published=JSON.parse(await fs.readFile(path.join(root,'dist/resources/content/data/cmsecc-2018-02.json'),'utf8'));
 assert.equal(published.input.n,original);assert.equal(published.factorization.remaining.value,remaining);
});

test('案例文章显示全文和独立实测日期，载入链接能在新页面直接还原原数与余数',async()=>{
 const article=await browser('#/read/cmsecc-2018-02');
 let links;
 try{
  const prose=article.document.querySelector('.experiment-example');assert.ok(prose);
  assert.ok(prose.querySelector('[data-experiment-process]'),'The actual app must render the complete process section');
  assert.ok(prose.textContent.includes(original));assert.ok(prose.textContent.includes(remaining));
  assert.match(article.document.querySelector('.chapter-head h1').textContent,/^附录 [A-Z]/);
  assert.ok(prose.querySelector('a[href="#/read/case-2018"]'),'the record points to the chapter that tells the whole story');
  links=[...prose.querySelectorAll('.example-actions a[href^="#/lab"]')].map(a=>a.getAttribute('href'));
  assert.equal(links.length,2);
  assert.ok(prose.querySelector('a[download][href="resources/content/data/cmsecc-2018-02.json"]'));
  assertNoComputation(article);
 }finally{article.close();}
 for(const [index,href]of links.entries()){
  const fixture=await browser(href);
  try{
   const form=fixture.document.querySelector('#lab-form');assert.ok(form);
   assert.equal(form.elements.n.value,index===0?original:remaining);
   assert.equal(form.elements.n.hasAttribute('maxlength'),false);
   assert.equal(form.elements.execution.value,'recall');assert.equal(form.elements.method.value,'ecm');
   assertNoComputation(fixture);
  }finally{fixture.close();}
 }
});

test('同页载入按钮只更新完整整数，保留算法与预算且不会提交作业或启动 Worker',async()=>{
 const fixture=await browser('#/lab?execution=browser&method=rho&mode=bounded&seconds=12&budget=37&seed=8');
 try{
  const form=fixture.document.querySelector('#lab-form'),before=settings(form);
  const b1=fixture.document.querySelector('#native-ecm-b1'),curves=fixture.document.querySelector('#native-ecm-curves');
  b1.value='70000';curves.value='3';
  fixture.document.querySelector('#lab-load-challenge').click();
  assert.equal(form.elements.n.value,original);assert.deepEqual(settings(form),before);
  fixture.document.querySelector('#lab-load-remainder').click();
  assert.equal(form.elements.n.value,remaining);assert.deepEqual(settings(form),before);
  assert.equal(b1.value,'70000');assert.equal(curves.value,'3');
  form.elements.execution.value='recall';form.elements.execution.dispatchEvent(new fixture.window.Event('change',{bubbles:true}));
  assert.equal(form.elements.n.value,remaining);
  form.elements.method.value='ecm';form.elements.method.dispatchEvent(new fixture.window.Event('change',{bubbles:true}));
  assert.equal(form.elements.n.value,remaining);
  form.elements.execution.value='browser';form.elements.execution.dispatchEvent(new fixture.window.Event('change',{bubbles:true}));
  assert.equal(form.elements.n.value,remaining);assert.equal(form.elements.method.value,'rho');
  await new Promise(resolve=>setImmediate(resolve));assertNoComputation(fixture);
 }finally{fixture.close();}
});

test('显式自定义整数优先于案例预设，题目页保留未完成状态和案例入口',async()=>{
 const custom=await browser('#/lab?example=cmsecc-2018-02&part=remaining&execution=browser&method=primality&n=00017');
 try{assert.equal(custom.document.querySelector('#lab-n').value,'00017');assertNoComputation(custom);}finally{custom.close();}
 const competition=await browser('#/competition/china-2018-02');
 try{
  const main=competition.document.querySelector('#main');
  assert.match(main.textContent,/7个已证素因子/);assert.match(main.textContent,/327位合数余数尚未分解/);
  assert.ok(main.querySelector('a[href="#/read/cmsecc-2018-02"]'));
  assert.match(main.textContent,/未执行原附件程序/);assertNoComputation(competition);
 }finally{competition.close();}
});
