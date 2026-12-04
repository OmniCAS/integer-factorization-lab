import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as lib from '../web/lib.js';
import * as bookModule from '../web/book.js';
import * as i18n from '../web/i18n.js';
import * as native from '../web/native.js';
import * as records from '../web/experiment-record.js';
import * as problems from '../web/problem-library.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const resource='content/data/cmsecc-2018-02-comparison';
const jsonText=await fs.readFile(path.join(root,`${resource}.json`),'utf8');
const csvText=await fs.readFile(path.join(root,`${resource}.csv`),'utf8');
const markdown=await fs.readFile(path.join(root,'docs/benchmark-2018-comparison.md'),'utf8');
const comparison=JSON.parse(jsonText);
// This prior input record is a separate source; its historical factors are never
// used here as expected answers or sent to any solver. These tests do no search.
const original=JSON.parse(await fs.readFile(path.join(root,'content/data/cmsecc-2018-02.json'),'utf8')).input;
const decimal=/^[1-9][0-9]*$/;
const sha256=/^[a-f0-9]{64}$/;
const revision=/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/;
const bitLength=value=>BigInt(value).toString(2).length;
const product=values=>values.reduce((a,b)=>a*BigInt(b),1n);
const finiteNonnegative=(value,label)=>assert.ok(value===null||(typeof value==='number'&&Number.isFinite(value)&&value>=0),label);
const approximately=(a,b,label)=>assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)),label);
function modPow(base,exponent,modulus){let result=1n;for(base%=modulus;exponent>0n;exponent>>=1n,base=base*base%modulus)if(exponent&1n)result=result*base%modulus;return result;}

// RFC 4180 fields, including quoted newlines and doubled quotes. Keep every
// integer cell as text; converting the original N to Number would lose bits.
function parseCSV(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=c;}
  else if(c==='"'){assert.equal(field,'','Quote must start a CSV field');quoted=true;}
  else if(c===','){row.push(field);field='';}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row);row=[];field='';}
  else field+=c;
 }
 assert.equal(quoted,false,'Unterminated CSV quote');
 if(field!==''||row.length){row.push(field);rows.push(row);}
 const [headers,...values]=rows;
 assert.equal(new Set(headers).size,headers.length,'Duplicate CSV columns');
 return {headers,rows:values.map(cells=>{assert.equal(cells.length,headers.length,'CSV field count');return Object.fromEntries(headers.map((key,i)=>[key,cells[i]]));})};
}
const csv=parseCSV(csvText);

test('正式14行逐项从独立原N开始，不混入历史余数或旧YAFU自动随机行',()=>{
 assert.equal(comparison.schemaVersion,1);assert.equal(comparison.id,'cmsecc-2018-02-comparison');
 assert.equal(comparison.observedAt,'2026-11-28');
 assert.equal(comparison.input.n,original.n);
 assert.equal(comparison.input.n.length,432);assert.equal(bitLength(comparison.input.n),1434);
 const digest=createHash('sha256').update(original.n,'ascii').digest('hex');
 assert.equal(comparison.input.inputDecimalSha256,digest);assert.equal(original.decimalSha256,digest);
 assert.equal(comparison.input.referenceFactorsUsedBySolvers,false);
 assert.equal(comparison.runs.length,14);assert.equal(new Set(comparison.runs.map(r=>r.run_id)).size,14);
 const base=comparison.runs.filter(r=>r.method!=='command');
 assert.deepEqual(base.map(r=>r.method).sort(),[
  'python:trial','python:fermat','python:rho','python:pminus1','python:ecm','python:qs',
  'native:rho','native:flint','native:ecm','gmp:ecm','gmp:pm1','gmp:pp1',
 ].sort());
 for(const r of comparison.runs){
  assert.equal(r.start_mode,'independent-original-input',r.label);
  assert.equal(r.history_factors_injected,false,r.label);assert.equal(r.n,original.n,r.label);
  assert.equal(r.input_bits,1434);assert.equal(r.input_digits,432);assert.equal(r.inputDecimalSha256,digest);
 }
 const yafu=comparison.runs.filter(r=>r.implementation==='yafu-siqs');assert.equal(yafu.length,1);
 assert.equal(String(yafu[0].seed),'1');assert.equal(String(yafu[0].effectiveParameters.seed),'1');
 const software=yafu[0].software.find(s=>s.external_backend==='yafu-siqs');
 assert.equal(software.requested_seed,'1');assert.equal(software.backend_seed_argument,'1');
 assert.deepEqual(yafu[0].upstreamLogObservation['upstream/session.log'].randomSeeds,['1']);
 assert.ok(yafu[0].upstreamLogObservation['upstream/factor.log'].randomSeeds.length,'Preserve the observed, derived SIQS RNG state');
 assert.ok(yafu[0].rawLogEvidence.some(e=>e.file==='upstream/session.log'));
});

test('所有分区精确相乘，证素、概率素数和未解块的统计保持独立口径',()=>{
 const n=BigInt(original.n);
 for(const r of comparison.runs){
  const blocks=new Map();let blockProduct=1n;
  assert.ok(Array.isArray(r.verified_blocks)&&r.verified_blocks.length,r.label);
  for(const b of r.verified_blocks){
   assert.match(b.value,decimal);assert.ok(BigInt(b.value)>=2n&&BigInt(b.value)<=n);
   assert.ok(Number.isSafeInteger(b.exponent)&&b.exponent>0&&b.exponent<=1434);
   assert.ok(['prime','probable','composite','unknown'].includes(b.primality));
   assert.ok(!blocks.has(b.value),`${r.label}: duplicate aggregated block`);blocks.set(b.value,b);
   blockProduct*=BigInt(b.value)**BigInt(b.exponent);
   if(b.primality==='prime'){
    assert.ok(b.classification_method&&b.classification_observed_seconds!==null,`${r.label}: proved status needs independent classification evidence`);
    if(BigInt(b.value)>=2n**64n)assert.doesNotMatch(b.classification_method,/^Miller.?Rabin/i,'Finite MR above 64 bits must remain probable');
   }
  }
  assert.equal(blockProduct,n,`${r.label}: independently classified blocks`);
  const terminal=r.verified_blocks.filter(b=>['prime','probable'].includes(b.primality));
  assert.deepEqual(r.factors,terminal,`${r.label}: no composite advertised as a factor of proved/probable status`);
  const remaining=r.verified_blocks.filter(b=>['composite','unknown'].includes(b.primality)).flatMap(b=>Array(b.exponent).fill(b.value));
  assert.deepEqual([...r.remaining].sort(),remaining.sort(),`${r.label}: every unresolved multiplicity retained`);
  for(const value of r.remaining)assert.match(value,decimal);
  assert.equal(product(r.factors.map(b=>BigInt(b.value)**BigInt(b.exponent)))*product(r.remaining),n,`${r.label}: published exact partition`);
  assert.equal(r.verified_product,true);
  const prime=r.factors.filter(b=>b.primality==='prime'),residual=product(r.remaining);
  assert.equal(r.proven_factor_count,prime.reduce((sum,b)=>sum+b.exponent,0));
  assert.equal(r.max_proven_factor_bits,Math.max(0,...prime.map(b=>bitLength(b.value))));
  assert.equal(r.unresolved_count,r.remaining.length);assert.equal(r.largest_unresolved_bits,Math.max(0,...r.remaining.map(bitLength)));
  assert.equal(r.residual_product,residual.toString());
  assert.equal(r.residual_bits,residual>1n?bitLength(residual):0);assert.equal(r.residual_digits,residual>1n?residual.toString().length:0);
  assert.equal(r.factorization_status,r.remaining.length?'partial':r.factors.some(b=>b.primality==='probable')?'probable':'complete');
 }
});

test('跨行进展是已证素因子的最大重数并集，精确合并没有伪装成组合实测',()=>{
 const combined=comparison.combinedProgress,union=new Map();
 assert.equal(combined.kind,'posthoc-union-of-independent-runs');assert.equal(combined.historyFactorsInjected,false);
 assert.equal(combined.total_wall_seconds,null);
 for(const row of comparison.runs)for(const f of row.factors.filter(f=>f.primality==='prime')){
  const entry=union.get(f.value)||{exponent:0,runIds:[]};
  entry.exponent=Math.max(entry.exponent,f.exponent);entry.runIds.push(row.run_id);union.set(f.value,entry);
 }
 assert.equal(combined.factors.length,union.size);
 assert.equal(new Set(combined.factors.map(f=>f.value)).size,union.size);
 for(const f of combined.factors){
  const expected=union.get(f.value);assert.ok(expected,'Only independently proved prime values enter the union');
  assert.equal(f.primality,'prime');assert.equal(f.exponent,expected.exponent);
  assert.deepEqual([...f.evidenceRunIds].sort(),expected.runIds.sort(),'Every evidence run actually contains this proved prime');
 }
 assert.match(combined.remaining,decimal);const remaining=BigInt(combined.remaining);
 assert.equal(product(combined.factors.map(f=>BigInt(f.value)**BigInt(f.exponent)))*remaining,BigInt(original.n));
 assert.equal(combined.residual_bits,bitLength(remaining));assert.equal(combined.residual_digits,combined.remaining.length);
 const witness=combined.fermatCompositeWitness,base=BigInt(witness.base);
 assert.ok(1n<base&&base<remaining);assert.equal(combined.remainingStatus,'composite');
 const residue=modPow(base,remaining-1n,remaining);
 assert.equal(residue.toString(),witness.residue);assert.notEqual(residue,1n,'A failed Fermat congruence certifies the remaining value is composite');
});

test('时钟、后验证素与资源成本可核算，不把未观察内部进展改成零耗时',()=>{
 for(const r of comparison.runs){
  for(const key of ['total_wall_seconds','backend_wall_seconds','algorithm_wall_seconds','backend_cpu_seconds','classification_wall_seconds','classification_cpu_seconds','controller_cpu_seconds','total_cpu_seconds','first_split_seconds','factor_set_observed_seconds','first_proven_prime_factor_seconds','max_rss_bytes','observed_compute_group_peak_rss_bytes'])finiteNonnegative(r[key],`${r.label}: ${key}`);
  assert.ok(r.total_wall_seconds>=r.backend_wall_seconds);
  const parts=[r.backend_cpu_seconds,r.classification_cpu_seconds,r.controller_cpu_seconds];
  if(parts.every(x=>x!==null))approximately(r.total_cpu_seconds,parts.reduce((a,b)=>a+b,0),`${r.label}: total CPU includes controller and classification`);
  else assert.equal(r.total_cpu_seconds,null,'Unknown CPU parts cannot become measured zero');
  const prime=r.factors.filter(b=>b.primality==='prime');
  const discovery=prime.map(b=>b.discovery_observed_seconds).filter(x=>x!==null);
  assert.equal(r.factor_set_observed_seconds,discovery.length?Math.max(...discovery):null);
  const proof=prime.map(b=>b.classification_observed_seconds).filter(x=>x!==null);
  assert.equal(r.first_proven_prime_factor_seconds,proof.length?Math.min(...proof):null);
  for(const b of r.verified_blocks){
   for(const key of ['discovery_observed_seconds','classification_wall_seconds','classification_observed_seconds'])finiteNonnegative(b[key],`${r.label}: ${key}`);
   for(const key of ['discovery_observed_seconds','classification_observed_seconds'])if(b[key]!==null)assert.ok(b[key]<=r.total_wall_seconds,`${r.label}: ${key} is inside the observed run`);
  }
  assert.equal(typeof r.resource_comparison_eligible,'boolean');assert.equal(r.shared_host,true);
  assert.equal(r.limits.workers,1);assert.equal(r.limits.cpu_is_exclusive,false);
  assert.ok(r.limits.search_seconds>0&&r.limits.proof_seconds>0&&r.limits.memory_bytes>0);
  assert.match(r.memoryObservationScope,/individual lifetime RSS/);assert.match(r.memoryObservationScope,/sampled simultaneous/);
 }
});

test('CADO默认配置拒绝保留预检开销，算法未启动且没有可比较的算法耗时',()=>{
 const rows=comparison.runs.filter(r=>r.algorithmId==='gnfs');assert.equal(rows.length,1);const [r]=rows;
 assert.equal(r.implementation,'cado-nfs');assert.equal(r.status,'unsupported_input_size');
 assert.equal(r.algorithmStarted,false);assert.equal(r.measurementKind,'preflight-only');assert.equal(r.algorithm_wall_seconds,null);
 assert.equal(r.effectiveParameters.algorithm_started,false);
 assert.ok(r.effectiveParameters.max_installed_default_digits<r.input_digits);
 assert.equal(r.first_split_seconds,null);assert.equal(r.factor_set_observed_seconds,null);assert.equal(r.first_proven_prime_factor_seconds,null);
 assert.equal(r.proven_factor_count,0);assert.deepEqual(r.factors,[]);assert.deepEqual(r.remaining,[original.n]);
 const c=csv.rows.find(x=>x.run_id===r.run_id);assert.equal(c.algorithm_wall_seconds,'');assert.equal(c.algorithmStarted.toLowerCase(),'false');
 // backend/controller times are genuine preflight observations; they are not
 // forced to zero and are never asserted to be an algorithm performance score.
 assert.match(markdown,/预检|前置检查/);assert.match(markdown,/未启动|算法未启动/);
});

test('版本、实际参数、原始日志指纹与逐行源码版本齐全，公开数据不带私密目录',()=>{
 for(const text of [jsonText,csvText,markdown])assert.doesNotMatch(text,/\/Users\/|\/home\/|file:\/\/|BEGIN [A-Z ]*PRIVATE KEY/);
 assert.match(comparison.solverRevision,revision);
 for(const r of comparison.runs){
  assert.match(r.codeRevision,revision);assert.match(r.evidenceSha256,sha256);
  assert.equal(r.evidenceFile,path.basename(r.evidenceFile));
  assert.ok(r.parameters&&typeof r.parameters==='object'&&!Array.isArray(r.parameters));
  assert.ok(r.effectiveParameters&&Object.keys(r.effectiveParameters).length);
  for(const [key,value]of Object.entries(r.parameters))assert.deepEqual(r.effectiveParameters[key],value,`${r.label}: preserve explicit parameter ${key}`);
  assert.ok(r.parameterScope&&Array.isArray(r.software)&&r.software.length);
  const runtime=r.software.find(s=>s.python);assert.ok(runtime?.python_flint&&runtime.flint);
  assert.ok(Object.keys(runtime.sources||{}).length,'Frozen owned source fingerprints');
  for(const [file,hash]of Object.entries(runtime.sources)){assert.ok(!path.isAbsolute(file)&&!file.split(/[\\/]/).includes('..'));assert.match(hash,sha256);}
  if(r.method.startsWith('gmp:')||r.method==='native:ecm'||r.method==='command'){
   const backend=r.software.find(s=>s.id&&s.reported_version&&s.binary_sha256);
   assert.ok(backend,`${r.label}: actual backend version and executable fingerprint`);assert.match(backend.commit,revision);assert.match(backend.binary_sha256,sha256);
   assert.ok(['http:','https:'].includes(new URL(backend.source_url).protocol));
  }
  assert.ok(r.rawLogEvidence.length);const seen=new Set();
  for(const log of r.rawLogEvidence){
   assert.ok(['search','proof','upstream'].includes(log.phase));assert.ok(log.file&&!path.isAbsolute(log.file)&&!log.file.split(/[\\/]/).includes('..'));
   assert.ok(Number.isSafeInteger(log.bytes)&&log.bytes>=0);assert.match(log.sha256,sha256);
   const key=`${log.phase}/${log.file}`;assert.ok(!seen.has(key));seen.add(key);
  }
  assert.ok(seen.has('search/stdout.ndjson')&&seen.has('proof/stdout.ndjson'));
 }
});

test('CSV完整保留JSON审计字段和十进制大整数，不依赖某个方法快慢',()=>{
 assert.equal(csv.rows.length,14);assert.equal(new Set(csv.rows.map(r=>r.run_id)).size,14);
 for(const key of ['n','inputDecimalSha256','start_mode','history_factors_injected','effectiveParameters','parameters','software','codeRevision','rawLogEvidence','upstreamLogObservation','factors','remaining','verified_blocks','algorithmStarted','algorithm_wall_seconds'])assert.ok(csv.headers.includes(key),key);
 for(const c of csv.rows){
  const r=comparison.runs.find(r=>r.run_id===c.run_id);assert.ok(r);
  for(const key of csv.headers){
   const value=r[key];
   if(value===null||value===undefined)assert.equal(c[key],'',`${r.label}: CSV ${key}`);
   else if(typeof value==='object')assert.deepEqual(JSON.parse(c[key]),value,`${r.label}: CSV ${key}`);
   else if(typeof value==='boolean')assert.equal(c[key].toLowerCase(),String(value),`${r.label}: CSV ${key}`);
   else assert.equal(c[key],String(value),`${r.label}: CSV ${key}`);
  }
 }
});

test('对照数据、例子一章的图与实验页互相连通，阅读不发起计算',async()=>{
 // npm run check builds once before tests; never rebuild dist concurrently.
 const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
 const app=(await fs.readFile(path.join(root,'web/app.js'),'utf8')).replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));
 const errors=[],calls=[];const console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(await fs.readFile(path.join(root,'web/index.html'),'utf8'),{url:'https://example.invalid/#/read/benchmark-2018-comparison',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const {window}=dom;window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,records,problems,bookModule,i18n,{e:lib.escapeHTML});
 window.Worker=class{constructor(){throw Error('Reading results must not start computation');}};
 const fetch=async input=>{const u=new URL(String(input),window.document.baseURI);calls.push(u.pathname);assert.equal(u.pathname,'/data.json');return new Response(JSON.stringify(data));};
 window.fetch=fetch;const previous=new Map();
 for(const [key,value]of Object.entries({document:window.document,location:window.location,FormData:window.FormData,fetch})){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 }
 try{
  await vm.runInContext(`(async()=>{${app}\n globalThis.__disposeApp=()=>{activeNativeView?.dispose();stopWorker();};})()`,dom.getInternalVMContext(),{filename:'web/app.js'});
  await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(errors,[]);
  const {runs,...summary}=data.benchmarkComparison;
  assert.deepEqual(summary,{id:comparison.id,observedAt:comparison.observedAt,combinedProgress:comparison.combinedProgress});
  assert.deepEqual(runs.map(run=>[run.label,run.residualBits,run.provenFactorCount]),comparison.runs.map(run=>[run.label,run.residual_bits,run.proven_factor_count]));
  assert.ok(window.document.querySelector('.book-toc a.current[href="#/read/benchmark-2018-comparison"]'));
  const links=[...window.document.querySelectorAll('.prose a')].map(a=>a.getAttribute('href'));
  for(const ext of ['json','csv']){
   const href=`resources/${resource}.${ext}`;assert.ok(links.includes(href),href);
   assert.equal(await fs.readFile(path.join(root,'dist',href),'utf8'),ext==='json'?jsonText:csvText);
  }
  assert.ok(window.document.querySelector('.table-scroll'));
  window.location.hash='#/read/case-2018';await new Promise(resolve=>setTimeout(resolve,20));
  const chapter=window.document.querySelector('article.prose');
  const bits=chapter.querySelector('[data-figure="case-2018-bits"]');
  assert.ok(bits.textContent.includes(`${comparison.combinedProgress.factors.length} 个素因子`));
  assert.ok(bits.textContent.includes(`余下 ${comparison.combinedProgress.residual_digits} 位`));
  assert.equal(bits.querySelectorAll('.bits-bar span').length,comparison.combinedProgress.factors.length+1);
  const bars=chapter.querySelector('[data-figure="case-2018-methods"]');
  assert.equal(bars.querySelectorAll('dt').length,comparison.runs.length);
  assert.ok(chapter.textContent.includes(comparison.combinedProgress.remaining),'the open remainder is printed in full');
  assert.ok(chapter.querySelector('a[href="#/read/benchmark-2018-comparison"]'));
  window.location.hash='#/lab?execution=browser';await new Promise(resolve=>setTimeout(resolve,20));
  assert.match(window.document.querySelector('#lab-load-remainder').textContent,/327 位余数/);
  assert.ok(window.document.querySelector('.lab-challenge a[href="#/read/case-2018"]'));
  assert.deepEqual(errors,[]);assert.deepEqual(calls,['/data.json']);
 }finally{
  window.__disposeApp?.();dom.window.close();for(const [key,value]of previous){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}
 }
});
