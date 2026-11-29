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
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const markup=await fs.readFile(path.join(root,'web/index.html'),'utf8');
const app=(await fs.readFile(path.join(root,'web/app.js'),'utf8')).replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));

async function browser(hash){
 const calls=[],errors=[];const console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(markup,{url:`https://example.invalid/${hash}`,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const {window}=dom;window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,records,problems,{e:lib.escapeHTML});
 window.Worker=class{constructor(){throw Error('Reading the handbook must not start computation');}};
 const fetch=async input=>{
  const u=new URL(String(input),window.document.baseURI);calls.push(u.pathname);
  if(u.pathname==='/data.json')return new Response(JSON.stringify(data));
  throw Error(`Unexpected handbook request: ${u.pathname}`);
 };
 window.fetch=fetch;
 const previous=new Map();
 for(const [key,value] of Object.entries({document:window.document,location:window.location,FormData:window.FormData,fetch})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 }
 const close=()=>{window.__disposeApp?.();dom.window.close();for(const [key,value] of previous){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}};
 try{
  await vm.runInContext(`(async()=>{${app}\n globalThis.__disposeApp=()=>{activeNativeView?.dispose();stopWorker();};})()`,dom.getInternalVMContext(),{filename:'web/app.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(window.document.querySelector('#main').textContent,/研究手册未能打开/);
  assert.deepEqual(errors,[]);assert.deepEqual(calls,['/data.json']);
  return {document:window.document,window,close};
 }catch(error){close();throw error;}
}

test('原理页覆盖31方法与4素性方法，各条保留实质解释和可追溯来源',()=>{
 assert.equal(data.guides.length,35);
 const ids=new Set(data.guides.map(g=>g.id));assert.equal(ids.size,35);
 assert.deepEqual(ids,new Set([...data.algorithms,...data.primality].map(a=>a.id)));
 assert.equal(data.handbook.chapters.length,7);
 const chapters=new Set(data.handbook.chapters.map(c=>c.id));
 for(const g of data.guides){
  assert.ok(chapters.has(g.chapter),g.id);
  assert.ok(g.title&&g.title.trim());
  for(const key of ['intuition','correctness','complexityNote'])assert.ok(typeof g[key]==='string'&&g[key].trim().length>15,`${g.id}: ${key}`);
  assert.ok(g.math.length>=2&&g.steps.length>=3&&g.pitfalls.length>=2,g.id);
  for(const m of g.math)assert.ok(m.label&&m.formula&&m.explanation);
  for(const s of g.steps)assert.ok(s.title&&s.body);
  assert.ok(g.example.input&&g.example.result&&g.example.verification&&g.example.walkthrough.length>=2,g.id);
  assert.ok(g.relatedIds.length>=2,g.id);for(const id of g.relatedIds)assert.ok(ids.has(id),`${g.id}: ${id}`);
  assert.ok(g.sourceUrls.length,g.id);for(const url of g.sourceUrls)assert.ok(['http:','https:'].includes(new URL(url).protocol));
  assert.equal(g.reviewedAt,'2026-11-28');
 }
 assert.equal(data.manifest.checkedAt,'2026-11-26','Teaching edits do not redate the literature snapshot');
 const grouped=data.handbook.readingGroups.flatMap(g=>g.articleIds);
 assert.equal(new Set(grouped).size,grouped.length,'Each reader article has one topic home');
 assert.deepEqual(new Set(grouped),new Set(data.articles.map(a=>a.id)));
});

test('全站目录可到达全部35原理页和全部专题，下载指向实际工作簿',async()=>{
 const f=await browser('#/contents');try{
  const main=f.document.querySelector('#main');
  for(const guide of data.guides)assert.ok(main.querySelector(`a[href="#/algorithm/${guide.id}"]`),guide.id);
  for(const article of data.articles)assert.ok(main.querySelector(`a[href="#/read/${article.id}"]`),article.id);
  assert.equal(main.querySelectorAll('.chapter-card').length,7);
  assert.ok(main.textContent.includes('N = ∏ pᵢ^eᵢ'));
  assert.ok(main.querySelector('a[download][href="resources/algorithm-handbook.xlsx"]'));
  assert.ok((await fs.stat(path.join(root,'dist/resources/algorithm-handbook.xlsx'))).size>10000);
  for(const anchor of main.querySelectorAll('.directory-jumps a'))assert.ok(f.document.getElementById(new URLSearchParams(anchor.hash.split('?')[1]).get('section')));
 }finally{f.close();}
});

test('35独立页面的页内目录、跨算法链接与代码/实践入口均可解析且只读',async()=>{
 const ids=new Set(data.guides.map(g=>g.id));
 for(const guide of data.guides){
  const f=await browser(`#/algorithm/${guide.id}`);try{
   const main=f.document.querySelector('#main');assert.equal(main.querySelector('h1').textContent,guide.title);
   for(const id of ['intuition','conditions','mathematics','steps','example','correctness','limits','implementation','sources'])assert.ok(f.document.getElementById(id),`${guide.id}: ${id}`);
   for(const anchor of main.querySelectorAll('nav[aria-label="算法页内目录"] a')){
    const u=new URL(anchor.hash.slice(1),'https://local.invalid');assert.equal(u.pathname,`/algorithm/${guide.id}`);assert.ok(f.document.getElementById(u.searchParams.get('section')));
   }
   for(const anchor of main.querySelectorAll('a[href^="#/algorithm/"]'))assert.ok(ids.has(anchor.hash.slice('#/algorithm/'.length).split('?')[0]));
   const practice=data.practiceCatalog.methods.find(m=>m.id===guide.id);
   assert.equal(Boolean(main.querySelector('[data-algorithm-practice]')),Boolean(practice));
   if(practice)assert.ok(main.querySelector(`[data-algorithm-practice="${guide.id}"]`).textContent.includes(practice.scope));
   for(const a of main.querySelectorAll('a[href^="#/code?"]'))assert.ok(data.code.includes(new URLSearchParams(a.hash.split('?')[1]).get('path')));
   assert.ok(main.textContent.includes('文献快照 2026-11-26'));
   assert.ok(main.textContent.includes(guide.example.verification));
  }finally{f.close();}
 }
});

test('算法索引按章节和输出类型组合筛选，搜索包含素性与公式解释',async()=>{
 for(const [route,expected] of [
  ['#/algorithms?chapter=primality',data.guides.filter(g=>g.chapter==='primality')],
  ['#/algorithms?kind=message',data.guides.filter(g=>g.kind==='message')],
  ['#/algorithms?chapter=quantum&kind=quantum',data.guides.filter(g=>g.chapter==='quantum'&&g.kind==='quantum')]
 ]){
  const f=await browser(route);try{
   const links=[...f.document.querySelectorAll('.guide-card')].map(a=>a.hash.slice('#/algorithm/'.length));
   assert.deepEqual(new Set(links),new Set(expected.map(g=>g.id)));
  }finally{f.close();}
 }
 const f=await browser('#/search?q=Miller');try{assert.ok(f.document.querySelector('a[href="#/algorithm/primality"]'));}finally{f.close();}
 const empty=await browser('#/algorithms?q=missing-method-729431');try{assert.ok(empty.document.querySelector('.empty'));assert.equal(empty.document.querySelectorAll('.guide-card').length,0);}finally{empty.close();}
});

test('首页与阅读目录提供分组入口，保留原题和实践链接',async()=>{
 for(const route of ['#/','#/read']){
  const f=await browser(route);try{
   assert.ok(f.document.querySelector('#main a[href="#/contents"]'));
   if(route==='#/'){
    assert.equal(f.document.querySelectorAll('.chapter-card').length,7);
    assert.ok(f.document.querySelector('[data-practice-catalog]'));
    assert.ok(f.document.querySelector('#main a[href="#/read/benchmark-2018-comparison"]'));
   }else assert.equal(f.document.querySelectorAll('.reading-topic').length,data.handbook.readingGroups.length);
  }finally{f.close();}
 }
});
