import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {build} from './build.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const {data,warnings}=await build();assert.equal(warnings.length,0);
const allSources=new Set(data.sources.map(x=>x.id));
for(const [name,items] of Object.entries({algorithms:data.algorithms,competitions:data.competitions,sources:data.sources})){
 assert.equal(new Set(items.map(x=>x.id)).size,items.length,`${name}: duplicate IDs`);
 for(const item of items){
  assert.ok(item.id&&item.title&&item.checkedAt,`${name}: missing identity/date`);
  for(const id of item.sourceIds||[])assert.ok(allSources.has(id),`${item.id}: unknown source ${id}`);
  if(name==='sources'){assert.equal(item.archiveIncluded,false);const u=new URL(item.url);assert.ok(['http:','https:'].includes(u.protocol),`${item.id}: unsafe URL`);}
  if(item.implementation)await fs.access(item.implementation);
 }
}
for(const item of data.competitions)for(const key of ['problemStatus','informationStatus','runStatus','answerStatus','readiness'])assert.ok(item[key],`${item.id}: missing ${key}`);
for(const [key,items] of Object.entries({algorithms:data.algorithms,competitions:data.competitions,sources:data.sources}))assert.equal(data.manifest.counts[key],items.length,`manifest count ${key}`);
assert.ok(!data.articles.some(x=>/deployment|frontend-design|AGENTS/.test(x.path)),'Maintenance docs exposed as reader pages');
const sourceJSON=JSON.stringify(data);
assert.ok(!/\/Users\/|\/home\/|file:\/\//.test(sourceJSON),'Private filesystem path in reader data');
for(const article of data.articles){
 assert.equal(new Set(article.toc.map(x=>x.id)).size,article.toc.length,`${article.id}: duplicate headings`);
 for(const match of article.html.matchAll(/href="([^\"]+)"/g)){
  const href=match[1].replaceAll('&amp;','&');
  if(href.startsWith('#/read/')){
   const u=new URL(href.slice(1),'https://local.invalid');const id=u.pathname.split('/')[2];const target=data.articles.find(x=>x.id===id);
   assert.ok(target,`${article.id}: missing reader route ${id}`);
   if(u.searchParams.has('section'))assert.ok(target.toc.some(x=>x.id===u.searchParams.get('section')),`${article.id}: missing heading ${href}`);
  }else if(href.startsWith('resources/'))await fs.access(path.join('dist',decodeURIComponent(href)));
  else if(!/^(?:https?:|#\/)/.test(href))throw Error(`${article.id}: unresolved link ${href}`);
 }
}
// The book: every algorithm page and article is a chapter exactly once, and every link written by
// hand in a chapter or on the home page leads to a page that exists.
const placed=data.book.parts.flatMap(part=>part.chapters),partIds=new Set(data.book.parts.map(part=>part.id));
for(const [kind,items] of [['guide',data.guides],['article',data.articles]]){
 const refs=placed.filter(chapter=>chapter.kind===kind).map(chapter=>chapter.ref);
 assert.equal(new Set(refs).size,refs.length,`book: a ${kind} appears twice`);
 for(const item of items)assert.ok(refs.includes(item.id),`book: ${kind} ${item.id} is not in any part`);
 for(const ref of refs)assert.ok(items.some(item=>item.id===ref),`book: unknown ${kind} ${ref}`);
}
const routeExists=href=>{
 const [route]=href.replace(/^#/,'').split('?'),[,head,id]=route.split('/');
 if(['contents','lab','competitions','algorithms','sources','code','search'].includes(head)&&!id)return true;
 if(head==='algorithm')return data.guides.some(guide=>guide.id===id);
 if(head==='read')return data.articles.some(article=>article.id===id);
 if(head==='part')return partIds.has(id);
 if(head==='competition')return data.competitions.some(item=>item.id===id);
 return false;
};
for(const article of data.articles)for(const match of article.html.matchAll(/href="(#\/[^"]*)"/g))assert.ok(routeExists(match[1].replaceAll('&amp;','&')),`${article.id}: no such page ${match[1]}`);
for(const match of JSON.stringify(data.home).matchAll(/#\/[A-Za-z0-9\/_-]+/g))assert.ok(routeExists(match[0]),`home: no such page ${match[0]}`);
// Chapter numbers in the main text are links, renumbered when the page is drawn; a number written
// as plain text would go stale when a chapter is inserted.
const mainRefs=new Set(data.book.parts.filter(part=>!part.appendix).flatMap(part=>part.chapters).filter(chapter=>chapter.kind==='article').map(chapter=>chapter.ref));
const chapterHref=href=>{const [,head,id]=href.replace(/^#/,'').split('?')[0].split('/');return placed.some(chapter=>(chapter.kind==='guide'&&head==='algorithm'||chapter.kind==='article'&&head==='read')&&chapter.ref===id);};
for(const article of data.articles.filter(article=>mainRefs.has(article.id))){
 for(const match of article.html.matchAll(/<a\b[^>]*href="(#\/[^"]*)"[^>]*>(第 ?\d+ ?章)<\/a>/g))assert.ok(chapterHref(match[1].replaceAll('&amp;','&')),`${article.id}: "${match[2]}" links to ${match[1]}, which is not a chapter`);
 const plain=article.html.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g,'').replace(/<pre[\s\S]*?<\/pre>/g,'');
 const stray=plain.match(/第 ?\d+(?:[–、-]\d+)? ?章/);
 assert.ok(!stray,`${article.id}: chapter number "${stray?.[0]}" written as plain text; link it to the chapter`);
}
assert.ok(!/第 ?\d+(?:[–、-]\d+)? ?章/.test(JSON.stringify({...data.home,actions:[]})),'home: chapter numbers are computed, not written');
// Formulas are plain text; a TeX command the renderer does not know would show up literally.
for(const article of data.articles.filter(article=>article.path.startsWith('docs/book/')))for(const match of article.html.matchAll(/<span class="math(?:-display)?">([\s\S]*?)<\/span>/g)){
 const left=match[1].replace(/<[^>]+>/g,'').match(/\\[A-Za-z]+/);
 assert.ok(!left,`${article.id}: formula keeps the TeX command ${left?.[0]}`);
}
// English overlay checks: parity on guides, book chapters, routes, and zero unexpanded TeX.
assert.ok(data.en,'missing English locale data');
assert.deepEqual(data.en.guides.map(g=>g.id),data.guides.map(g=>g.id),'EN guide IDs must match ZH');
assert.deepEqual(data.en.book.parts.map(p=>[p.id,p.chapters.map(c=>`${c.kind}:${c.ref}`)]),data.book.parts.map(p=>[p.id,p.chapters.map(c=>`${c.kind}:${c.ref}`)]),'EN book structure must match ZH');
const enTranslated=data.en.articles.filter(a=>a.path.startsWith('docs/book/en/'));
assert.equal(enTranslated.length,data.articles.filter(a=>a.path.startsWith('docs/book/')).length,'Every current book chapter must have its own English translation');
for(const article of enTranslated){
 for(const match of article.html.matchAll(/href="(#\/[^"]*)"/g))assert.ok(routeExists(match[1].replaceAll('&amp;','&')),`[en] ${article.id}: no such page ${match[1]}`);
 for(const match of article.html.matchAll(/<span class="math(?:-display)?">([\s\S]*?)<\/span>/g)){
  const left=match[1].replace(/<[^>]+>/g,'').match(/\\[A-Za-z]+/);
  assert.ok(!left,`[en] ${article.id}: formula keeps the TeX command ${left?.[0]}`);
 }
}
for(const match of JSON.stringify(data.en.home).matchAll(/#\/[A-Za-z0-9\/_-]+/g))assert.ok(routeExists(match[0]),`[en] home: no such page ${match[0]}`);
for(const step of data.home.steps)assert.ok(data.guides.some(guide=>guide.id===step.ref),`home: unknown step chapter ${step.ref}`);
async function* walk(dir){for(const x of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,x.name);if(x.isDirectory())yield* walk(p);else yield p;}}
for await(const f of walk('dist')){
 assert.ok(!/(?:^|\/)(?:reference|playground|node_modules|\.git)(?:\/|$)|\.env/.test(f),`Forbidden output ${f}`);
 assert.ok(!/\.(?:pdf|ps|docx?|zip|ipynb|pem|key)$/i.test(f),`Raw archive/secret type ${f}`);
 assert.ok(path.extname(f)!=='.html'||f==='dist/index.html',`Unexpected HTML ${f}`);
}
for(const f of ['web/app.js','web/book.js','web/i18n.js','web/comments.js','web/lib.js','web/factor-worker.js','scripts/build.mjs','scripts/dev.mjs'])execFileSync(process.execPath,['--check',f]);
console.log(`Content and output checks passed (ZH + EN): ${data.articles.length} reader articles (${enTranslated.length} EN book chapters, ${data.en.guides.length} EN guides), ${data.code.length} code files.`);
