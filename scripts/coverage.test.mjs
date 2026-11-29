import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as lib from '../web/lib.js';
import * as native from '../web/native.js';
import * as records from '../web/experiment-record.js';
import * as problems from '../web/problem-library.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// npm run check builds once; tests consume that output without parallel builds.
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const coverage=JSON.parse(await fs.readFile(path.join(root,'content/implementation-coverage.json'),'utf8'));
const app=(await fs.readFile(path.join(root,'web/app.js'),'utf8')).replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));
const markup=await fs.readFile(path.join(root,'web/index.html'),'utf8');

async function browser(hash,fixture=data){
 const calls=[],workers=[],errors=[];
 const console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(markup,{url:`https://int-fac.lookeng.cn/${hash}`,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const {window}=dom;window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,records,problems,{e:lib.escapeHTML});
 window.Worker=class{constructor(...args){workers.push(args);throw Error('Reading coverage must not start computation');}};
 const fetch=async(input,options={})=>{
  const u=new URL(String(input),window.document.baseURI);calls.push({path:u.pathname,method:options.method||'GET'});
  if(u.pathname==='/data.json')return new Response(JSON.stringify(fixture));
  if(u.pathname.startsWith('/code/')){
   const relative=decodeURIComponent(u.pathname.slice('/code/'.length));
   assert.ok(fixture.code.includes(relative),'Only explicitly published owned source is readable');
   return new Response(await fs.readFile(path.join(root,'dist/code',relative),'utf8'));
  }
  throw Error(`Unexpected request while reading coverage: ${u.pathname}`);
 };
 window.fetch=fetch;const previous=new Map();
 for(const [key,value]of Object.entries({document:window.document,location:window.location,FormData:window.FormData,fetch})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 }
 const close=()=>{window.__disposeApp?.();dom.window.close();for(const [key,value]of previous){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}};
 try{
  await vm.runInContext(`(async()=>{${app}\n globalThis.__disposeApp=()=>{activeNativeView?.dispose();stopWorker();};})()`,dom.getInternalVMContext(),{filename:'web/app.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(window.document.querySelector('#main').textContent,/研究手册未能打开/);
  return {document:window.document,window,calls,workers,errors,close};
 }catch(error){close();throw error;}
}
function idle(f){assert.deepEqual(f.errors,[]);assert.deepEqual(f.workers,[]);assert.ok(f.calls.every(x=>x.method==='GET'));assert.ok(!f.calls.some(x=>x.path.startsWith('/api/native/')));}
function codeLinks(element){return [...element.querySelectorAll('a[href^="#/code?"]')].map(a=>new URL(a.hash.slice(1),'https://local.invalid').searchParams.get('path'));}

test('31条公开覆盖逐项对应方法，源文件存在且不把构建中/理论标成实现',async()=>{
 assert.deepEqual(data.implementationCoverage,coverage);
 assert.equal(coverage.rows.length,31);assert.equal(new Set(coverage.rows.map(x=>x.id)).size,31);
 assert.deepEqual(new Set(coverage.rows.map(x=>x.id)),new Set(data.algorithms.map(x=>x.id)));
 assert.equal(coverage.reviewedAt,'2026-11-28');assert.equal(coverage.researchCheckedAt,'2026-11-26');
 assert.equal(data.manifest.checkedAt,'2026-11-26');
 assert.doesNotMatch(JSON.stringify(coverage),/\/home\/|\/Users\/|file:\/\/|Playground|\.\.[/\\]projects/);
 for(const row of coverage.rows){
  for(const key of ['id','implementationStatus','implementationLabel','backend','requiredInputs','applicableTo2018','applicabilityLabel','reason','validationCase','routes','sources'])assert.ok(row[key],`${row.id}: ${key}`);
  assert.ok(row.routes.length&&row.requiredInputs.length);
  for(const route of row.routes){
   assert.ok(route.state&&route.label);
   if(route.path){assert.ok(data.code.includes(route.path),`${row.id}: unpublished source ${route.path}`);await fs.access(path.join(root,'dist/code',route.path));}
   if(route.url)assert.ok(['http:','https:'].includes(new URL(route.url).protocol));
  }
 }
 const gnfs=coverage.rows.find(x=>x.id==='gnfs');
 if(gnfs.implementationStatus.includes('build-pending'))assert.match(gnfs.implementationLabel,/构建中/);
 const snfs=coverage.rows.find(x=>x.id==='snfs');
 assert.ok(snfs.routes.some(x=>x.path==='integrations/snfs_example.py'),'SNFS needs its explicit special-polynomial wrapper, not a relabeled GNFS adapter');
 assert.match(snfs.reason,/特殊|结构/,'The original input still has no supplied useful special form');
 const snfsSource=await fs.readFile(path.join(root,'dist/code/integrations/snfs_example.py'),'utf8');
 assert.match(snfsSource,/tasks\.polyselect\.import=/);assert.match(snfsSource,/tasks\.polyselect\.admin=0/);assert.match(snfsSource,/2\*x\^5-1/);
 for(const id of ['cogentic-randomized','cogentic-deterministic','fan-factories'])assert.ok(coverage.rows.find(x=>x.id===id).routes.every(x=>!x.path),`${id}: no invented executable`);
 const published=JSON.parse(await fs.readFile(path.join(root,'dist/resources/content/implementation-coverage.json'),'utf8'));assert.deepEqual(published,coverage);
});

test('新结构实现详情提供具体源码/测试与缺失的e，不沿用旧的无实现占位',async()=>{
 const f=await browser('#/algorithm/wiener');
 try{
  const section=f.document.querySelector('[data-implementation-coverage="wiener"]');assert.ok(section);
  assert.match(section.textContent,/结构实现.*小例已验/);assert.match(section.textContent,/公开e|原题没有e/);assert.match(section.textContent,/尚未加入既有factor/);
  assert.ok(codeLinks(section).includes('algorithms/structured.py'));assert.ok(codeLinks(section).includes('tests/test_structured.py'));
  assert.doesNotMatch(section.textContent,/本站未附此方法的可运行实现/);assert.match(section.textContent,/实现盘点 2026-11-28/);assert.match(section.textContent,/文献快照 2026-11-26/);idle(f);
 }finally{f.close();}
});

test('未复现理论保留缺口，实际小例提供对应源码且不混用GNFS/SNFS',async()=>{
 for(const id of ['cogentic-randomized','cogentic-deterministic','fan-factories']){
  const f=await browser(`#/algorithm/${id}`);
  try{
   const section=f.document.querySelector('[data-implementation-coverage]');assert.ok(section);
   assert.equal(codeLinks(section).length,0);assert.ok(section.querySelector('a[href^="https://"]'));
   assert.match(section.textContent,/无.*执行|未实现|未复现|无仓库/);idle(f);
  }finally{f.close();}
 }
 for(const [id,source]of [['coppersmith','algorithms/coppersmith.py'],['snfs','integrations/snfs_example.py']]){
  const f=await browser(`#/algorithm/${id}`);
  try{
   const section=f.document.querySelector('[data-implementation-coverage]');assert.ok(section);
   assert.ok(codeLinks(section).includes(source),`${id}: its own implementation source`);
   assert.match(section.textContent,/小例|实践/);assert.match(section.textContent,/原题|输入/);idle(f);
  }finally{f.close();}
 }
});

test('覆盖文章有独立盘点日期且源码/测试/JSON链接均落在实际发布内容',async()=>{
 const f=await browser('#/read/implementation-coverage');
 try{
  assert.match(f.document.querySelector('.reader-bar').textContent,/实现盘点 2026-11-28.*文献快照 2026-11-26/);
  const paths=codeLinks(f.document.querySelector('.prose'));
  for(const expected of ['algorithms/structured.py','algorithms/perfect_power.py','tests/test_structured.py','benchmarks/runner.py','benchmarks/worker.py','integrations/adapter.py'])assert.ok(paths.includes(expected),expected);
  assert.ok(f.document.querySelector('a[href="resources/content/implementation-coverage.json"]'));idle(f);
 }finally{f.close();}
});

test('自有执行器源码可查看，第三方程序/凭据加载器不进入源码清单',async()=>{
 for(const expected of ['benchmarks/runner.py','benchmarks/worker.py','server/engines.py','integrations/adapter.py','tests/test_structured.py']){
  assert.ok(data.code.includes(expected));const text=await fs.readFile(path.join(root,'dist/code',expected),'utf8');assert.doesNotMatch(text,/\/Users\/|\/home\/[a-zA-Z]|BEGIN .*PRIVATE KEY/);
 }
 assert.ok(!data.code.includes('server/app.py'));assert.ok(!data.code.some(x=>/^reference\/|playground\/|prefix\//.test(x)));
 const f=await browser('#/code?path=benchmarks%2Frunner.py');
 try{
  for(let i=0;i<100&&!f.document.querySelector('#source-code').textContent;i++)await new Promise(resolve=>setTimeout(resolve,5));
  assert.match(f.document.querySelector('#source-code').textContent,/def run_one/);assert.ok(f.document.querySelector('a[download][href="code/benchmarks/runner.py"]'));idle(f);
 }finally{f.close();}
});

test('统一对比入口仅在文章存在时显示，阅读和选择方法均不发起计算',async()=>{
 const absent=structuredClone(data);absent.articles=absent.articles.filter(x=>x.id!=='benchmark-2018-comparison');absent.manifest.reports=absent.manifest.reports.filter(x=>x.id!=='benchmark-2018-comparison');
 for(const hash of ['#/','#/algorithm/ecm']){
  const f=await browser(hash,absent);try{assert.equal(f.document.querySelector('a[href="#/read/benchmark-2018-comparison"]'),null);idle(f);}finally{f.close();}
 }
 const present=structuredClone(absent);
 // In-memory DOM fixture only: never create a placeholder publication/file.
 present.articles.push({id:'benchmark-2018-comparison',title:'2018原题统一对比',path:'docs/benchmark-2018-comparison.md',summary:'隔离测试',html:'<h1>隔离测试</h1>',toc:[],text:'隔离测试'});
 for(const hash of ['#/','#/algorithm/ecm']){
  const f=await browser(hash,present);try{assert.match(f.document.querySelector('a[href="#/read/benchmark-2018-comparison"]').textContent,/2018原题统一对比/);idle(f);}finally{f.close();}
 }
});
