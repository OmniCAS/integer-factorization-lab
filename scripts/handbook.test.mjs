import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as lib from '../web/lib.js';
import * as bookModule from '../web/book.js';
import * as i18n from '../web/i18n.js';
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
 Object.assign(window,lib,native,records,problems,bookModule,i18n,{e:lib.escapeHTML});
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
 // Every algorithm page and every article is one chapter of the book, exactly once.
 const placed=data.book.parts.flatMap(part=>part.chapters);
 for(const kind of ['guide','article']){
  const refs=placed.filter(c=>c.kind===kind).map(c=>c.ref);
  assert.equal(new Set(refs).size,refs.length,`${kind}: a page has one place in the book`);
  assert.deepEqual(new Set(refs),new Set((kind==='guide'?data.guides:data.articles).map(x=>x.id)));
 }
 for(const chapter of placed)assert.ok(chapter.title&&['guide','article','lab','problems','index','sources','code'].includes(chapter.kind));
 for(const part of data.book.parts)assert.ok(part.id&&part.title&&part.intro&&part.chapters.length);
});

test('目录列出全部章节，正文各章连续编号，附录用字母',async()=>{
 const f=await browser('#/contents');try{
  const main=f.document.querySelector('#main'),body=main.querySelector('.book-contents'),model=bookModule.bookModel(data);
  for(const guide of data.guides)assert.ok(body.querySelector(`a[href="#/algorithm/${guide.id}"]`),guide.id);
  for(const article of data.articles)assert.ok(body.querySelector(`a[href="#/read/${article.id}"]`),article.id);
  assert.equal(body.querySelectorAll('section').length,data.book.parts.length);
  const numbered=model.chapters.filter(c=>!c.appendix).map(c=>c.number);
  assert.deepEqual(numbered,numbered.map((_,i)=>String(i+1)));
  assert.deepEqual(model.chapters.filter(c=>c.appendix).map(c=>c.number).slice(0,3),['A','B','C']);
  assert.equal(main.querySelectorAll('.kmap-track').length,4);
  assert.equal(main.querySelectorAll('.kmap-engine').length,6);
  assert.equal(main.querySelector('.book-toc'),null,'knowledge map is full-width without duplicate left TOC');
  for(const chapter of model.chapters)assert.ok(body.querySelector(`a[href="${chapter.href}"]`),chapter.href);
 }finally{f.close();}
 const reading=await browser('#/read/problem');try{
  const model=bookModule.bookModel(data);
  for(const chapter of model.chapters)assert.ok(reading.document.querySelector(`.book-toc a[href="${chapter.href}"]`),chapter.href);
 }finally{reading.close();}
 const index=await browser('#/algorithms');try{
  assert.ok(index.document.querySelector('#main a[download][href="resources/algorithm-handbook.xlsx"]'));
  assert.ok((await fs.stat(path.join(root,'dist/resources/algorithm-handbook.xlsx'))).size>10000);
 }finally{index.close();}
 const moved=await browser('#/read');try{assert.ok(moved.document.querySelector('.book-contents'),'the old reading list leads to the contents');}finally{moved.close();}
});

test('35个算法章结构一致：提纲、相关章、源码与小例的链接都能解析，正文不带记账信息',async()=>{
 const ids=new Set(data.guides.map(g=>g.id)),model=bookModule.bookModel(data);
 for(const guide of data.guides){
  const f=await browser(`#/algorithm/${guide.id}`);try{
   const main=f.document.querySelector('#main'),chapter=model.chapter('guide',guide.id);
   assert.equal(main.querySelector('h1').textContent,`${chapter.number}${chapter.title}`);
   assert.equal(main.querySelector('.chapter-lead').textContent,guide.intuition);
   for(const id of ['io','math','steps','example','why','pitfalls','sources'])assert.ok(f.document.getElementById(id),`${guide.id}: ${id}`);
   for(const anchor of main.querySelectorAll('.book-right a[href*="section="]')){
    const u=new URL(anchor.hash.slice(1),'https://local.invalid');assert.equal(u.pathname,`/algorithm/${guide.id}`);assert.ok(f.document.getElementById(u.searchParams.get('section')));
   }
   for(const anchor of main.querySelectorAll('.book-main a[href^="#/algorithm/"], .book-right a[href^="#/algorithm/"]'))assert.ok(ids.has(anchor.hash.slice('#/algorithm/'.length).split('?')[0]));
   const practice=data.practiceCatalog.methods.find(m=>m.id===guide.id);
   assert.equal(Boolean(main.querySelector('[data-algorithm-practice]')),Boolean(practice));
   for(const a of main.querySelectorAll('a[href^="#/code?"]'))assert.ok(data.code.includes(new URLSearchParams(a.hash.split('?')[1]).get('path')));
   assert.ok(main.textContent.includes(guide.example.verification));
   assert.ok(main.querySelector(`.book-toc a.current[href="#/algorithm/${guide.id}"]`));
   assert.equal(main.querySelectorAll('.book-pager a').length,2);
   assert.doesNotMatch(main.querySelector('.book-main').textContent,/文献快照|实现盘点|教学校对|原登记|本站/);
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

test('首页是单栏短页：陈述、现状、入口、五步、按部分的目录，链接都指向存在的页',async()=>{
 const f=await browser('#/');try{
  const main=f.document.querySelector('#main'),home=main.querySelector('.page.home');assert.ok(home);
  assert.equal(main.querySelector('.book-left'),null,'the home page has no side columns');
  assert.equal(home.querySelector('h1').textContent,data.home.title);
  assert.ok(home.querySelector('.home-statement .math-display'));
  assert.equal(home.querySelectorAll('.home-facts > div').length,data.home.standing.length);
  assert.equal(home.querySelectorAll('.home-door').length,data.home.doors.length);
  assert.equal(home.querySelectorAll('.home-step').length,5);
  assert.equal(home.querySelectorAll('.home-part').length,data.book.parts.filter(p=>!p.appendix).length);
  const model=bookModule.bookModel(data),known=new Set([...model.chapters.map(c=>c.href),...model.parts.map(p=>p.href),'#/contents','#/lab','#/algorithms','#/competitions','#/search','#/sources']);
  for(const anchor of home.querySelectorAll('a[href^="#/"]'))assert.ok(known.has(anchor.getAttribute('href').split('?')[0]),anchor.getAttribute('href'));
  assert.doesNotMatch(home.textContent,/原理页面|题源记录|来源登记/,'no counts of pages on the home page');
 }finally{f.close();}
 for(const part of data.book.parts){
  const page=await browser(`#/part/${part.id}`);try{
   assert.equal(page.document.querySelectorAll('.book-sections > li').length,part.chapters.length);
   assert.ok(page.document.querySelector('.chapter-lead').textContent.includes(part.intro));
  }finally{page.close();}
 }
});

test('前沿实验图可打开原图，六条路线有可访问的章节入口', async () => {
  const page = await browser('#/read/research-frontier-and-roadmap');
  try {
    const main = page.document.querySelector('#main');
    const figure = main.querySelector('[data-figure="factorization-experiment-map"]');
    assert.ok(figure);
    const image = figure.querySelector('img');
    const link = figure.querySelector('a');
    const asset = 'assets/factorization-experiment-map.svg';
    assert.equal(image.getAttribute('src'), asset);
    assert.ok(image.alt.includes('六条'));
    assert.equal(link.getAttribute('href'), asset);
    assert.equal(link.target, '_blank');
    assert.equal(await fs.readFile(path.join(root, 'dist', asset), 'utf8'),
      await fs.readFile(path.join(root, 'web', asset), 'utf8'));
    const table = figure.nextElementSibling;
    assert.ok(table.classList.contains('table-scroll'));
    assert.equal(table.tabIndex, 0);
    const rows = [...table.querySelectorAll('tbody tr')];
    assert.equal(rows.length, 6);
    const destinations = new Set(bookModule.bookModel(data).chapters.map(chapter => chapter.href));
    for (const row of rows) {
      const anchors = [...row.querySelectorAll('a')];
      assert.ok(anchors.length > 0);
      for (const anchor of anchors) assert.ok(destinations.has(anchor.getAttribute('href')), anchor.href);
    }
  } finally { page.close(); }
});
