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
async function* walk(dir){for(const x of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,x.name);if(x.isDirectory())yield* walk(p);else yield p;}}
for await(const f of walk('dist')){
 assert.ok(!/(?:^|\/)(?:reference|playground|node_modules|\.git)(?:\/|$)|\.env/.test(f),`Forbidden output ${f}`);
 assert.ok(!/\.(?:pdf|ps|docx?|zip|ipynb|pem|key)$/i.test(f),`Raw archive/secret type ${f}`);
 assert.ok(path.extname(f)!=='.html'||f==='dist/index.html',`Unexpected HTML ${f}`);
}
for(const f of ['web/app.js','web/lib.js','web/factor-worker.js','scripts/build.mjs','scripts/dev.mjs'])execFileSync(process.execPath,['--check',f]);
console.log(`Content and output checks passed: ${data.articles.length} reader articles, ${data.code.length} code files, no raw research archive in dist.`);
