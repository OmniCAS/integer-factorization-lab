import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {bookModel} from '../web/book.js';
import {commentThread,commentPages,commentConfig,createCommentController,setupComments} from '../web/comments.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const model=bookModel(data);

test('one thread per chapter and one for the home page; queries never start a new thread',()=>{
 assert.equal(commentThread(model,''),'/');
 assert.equal(commentThread(model,'#/'),'/');
 const article=model.chapters.find(chapter=>chapter.kind==='article'),guide=model.chapters.find(chapter=>chapter.kind==='guide');
 assert.equal(commentThread(model,`#/read/${article.ref}?section=s-x`),`/read/${article.ref}`);
 assert.equal(commentThread(model,`#/algorithm/${guide.ref}`),`/algorithm/${guide.ref}`);
 assert.equal(commentThread(model,'#/lab?n=8051&method=rho'),'/lab');
 for(const hash of ['#/contents','#/search?q=rho','#/part/problem','#/read/no-such-chapter','#/competition/rsa-challenge','#/read/../x','#cc-ab12'])assert.equal(commentThread(model,hash),null,hash);
});
test('dist/comment-pages.json lists every thread once, sorted, within the service limit',async()=>{
 const pages=commentPages(model);
 assert.equal(pages.length,model.chapters.length+1);
 assert.deepEqual(pages,[...pages].sort());assert.ok(pages.length<=500);
 for(const chapter of model.chapters)assert.equal(commentThread(model,chapter.href),chapter.href.slice(1));
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(root,'dist/comment-pages.json'),'utf8')),pages);
});
test('the configuration is optional, an https origin and a site id, with no credentials',()=>{
 assert.equal(commentConfig('',''),null);assert.equal(commentConfig(undefined,'site'),null);
 assert.deepEqual(commentConfig('https://comments.example.test/','integer-factorization-lab'),{api:'https://comments.example.test',site:'integer-factorization-lab'});
 for(const api of ['http://example.test','https://u:p@example.test','https://example.test/x','https://example.test/?token=x'])assert.equal(commentConfig(api,'site'),null,api);
 assert.equal(commentConfig('https://example.test','bad/id'),null);
});
function fixture(load){
 const mounted=[],shells=[];
 const container={children:[],append(x){x.parent=this;this.children.push(x);}};
 const show=createCommentController({config:{api:'https://comments.example.test',site:'s'},load:load??(async()=>({mount:async x=>{mounted.push(x);}})),
  shell:(page,retry)=>{const s={element:{page,remove(){s.removed=true;}},target:{page},retry,fail(e){s.failure=e;}};shells.push(s);return s;}});
 return {show,mounted,shells,container};
}
test('the widget mounts once per thread, in Chinese, and a late load cannot mount a thread already left',async()=>{
 const f=fixture();await f.show('/lab',f.container);await f.show('/lab',f.container);
 assert.equal(f.mounted.length,1);assert.equal(f.mounted[0].locale,'zh');assert.equal(f.mounted[0].page,'/lab');
 let open;const gate=new Promise(r=>{open=r;});const g=fixture(async()=>{await gate;return {mount:async x=>g.mounted.push(x)};});
 const first=g.show('/read/problem',g.container),second=g.show('/',g.container);open();await Promise.all([first,second]);
 assert.deepEqual(g.mounted.map(x=>x.page),['/']);
});
test('a failed load offers a retry; without configuration nothing is loaded',async()=>{
 let calls=0;const f=fixture(async()=>{if(++calls===1)throw Error('offline');return {mount:async x=>f.mounted.push(x)};});
 await f.show('/',f.container);assert.ok(f.shells[0].failure);await f.shells[0].retry();assert.equal(f.mounted.length,1);
 let loads=0;const off=createCommentController({config:null,load:async()=>{loads++;}});await off('/',f.container);assert.equal(loads,0);
});
test('on a chapter page the section sits at the end of the text; elsewhere there is none',async()=>{
 const dom=new JSDOM('<main><div class="page book-layout"><div class="book-main"><div class="book-body"><article>text</article></div></div></div></main>');
 const previous=globalThis.document;globalThis.document=dom.window.document;
 try{
  const main=dom.window.document.querySelector('main');
  const off=setupComments(model,null);await off('#/lab',main);assert.equal(main.querySelector('.site-discussion'),null);
  const show=setupComments(model,{api:'https://comments.example.test',site:'s'});
  const pending=show('#/lab',main);
  const section=main.querySelector('.book-body > .site-discussion');
  assert.ok(section);assert.match(section.textContent,/留言与讨论/);assert.doesNotMatch(section.textContent,/本站|本轮|核查|快照|登记|口径/);
  assert.equal(section.querySelector('[data-comment-page]').dataset.commentPage,'/lab');
  await show('#/contents',main);assert.equal(main.querySelector('.site-discussion'),null);
  await pending.catch(()=>{});
 }finally{globalThis.document=previous;}
});
