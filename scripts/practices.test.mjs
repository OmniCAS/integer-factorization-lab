import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as lib from '../web/lib.js';
import * as native from '../web/native.js';
import * as records from '../web/experiment-record.js';
import * as problems from '../web/problem-library.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const catalogText=await fs.readFile(path.join(root,'content/algorithm-practices.json'),'utf8');
const catalog=JSON.parse(catalogText);
// check.mjs builds once before the test suite; never rebuild concurrently.
const data=JSON.parse(await fs.readFile(path.join(root,'dist/data.json'),'utf8'));
const app=(await fs.readFile(path.join(root,'web/app.js'),'utf8')).replace(/^import[^\n]+\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../web/app.js',import.meta.url).href));
const markup=await fs.readFile(path.join(root,'web/index.html'),'utf8');
const positive=/^[1-9][0-9]*$/;
const sha256=/^[a-f0-9]{64}$/;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const product=values=>values.reduce((a,b)=>a*BigInt(b),1n);
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const evaluate=(coefficients,x)=>coefficients.reduceRight((value,c)=>value*x+BigInt(c),0n);
function modPow(a,k,n){let value=1n;for(a%=n;k>0n;k>>=1n,a=a*a%n)if(k&1n)value=value*a%n;return value;}
function finiteNonnegative(value,label){assert.ok(value===null||typeof value==='number'&&Number.isFinite(value)&&value>=0,label);}

async function browser(hashRoute,fixture=data){
 const calls=[],workers=[],errors=[];const console=new VirtualConsole();console.on('jsdomError',error=>errors.push(error));
 const dom=new JSDOM(markup,{url:`https://example.invalid/${hashRoute}`,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
 const {window}=dom;window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
 Object.assign(window,lib,native,records,problems,{e:lib.escapeHTML});
 window.Worker=class{constructor(...args){workers.push(args);throw Error('Reading practices must not start computation');}};
 const fetch=async(input,options={})=>{
  const u=new URL(String(input),window.document.baseURI);calls.push({path:u.pathname,method:options.method||'GET'});
  if(u.pathname==='/data.json')return new Response(JSON.stringify(fixture));
  if(u.pathname.startsWith('/code/')){
   const file=decodeURIComponent(u.pathname.slice('/code/'.length));assert.ok(fixture.code.includes(file));
   return new Response(await fs.readFile(path.join(root,'dist/code',file),'utf8'));
  }
  throw Error(`Unexpected request while reading a practice: ${u.pathname}`);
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
  return {document:window.document,calls,workers,errors,close};
 }catch(error){close();throw error;}
}
function idle(f){assert.deepEqual(f.errors,[]);assert.deepEqual(f.workers,[]);assert.ok(f.calls.every(x=>x.method==='GET'));assert.ok(!f.calls.some(x=>x.path.startsWith('/api/')));}

test('31方法逐项关联实际案例，汇总从状态重算，不把未复现条目算作实现',()=>{
 assert.equal(catalog.schemaVersion,1);assert.equal(catalog.methods.length,31);
 assert.equal(new Set(catalog.methods.map(m=>m.id)).size,31);
 assert.deepEqual(new Set(catalog.methods.map(m=>m.id)),new Set(data.algorithms.map(a=>a.id)));
 assert.equal(new Set(catalog.cases.map(c=>c.id)).size,catalog.cases.length);
 const cases=new Map(catalog.cases.map(c=>[c.id,c]));
 let verifiedMethods=0;const missing=[];
 for(const method of catalog.methods){
  assert.ok(method.name&&method.scope&&method.originalInputApplicability);
  assert.ok(['scoped-practice-verified','not-reproduced'].includes(method.status));
  assert.equal(new Set(method.caseIds).size,method.caseIds.length);
  for(const id of method.caseIds){assert.ok(cases.has(id),`${method.id}: unknown case ${id}`);assert.ok(cases.get(id).algorithmIds.includes(method.id));}
  const successful=method.caseIds.map(id=>cases.get(id)).filter(c=>c.status==='completed'&&c.validation.passed===true);
  assert.equal(method.completedCaseCount,successful.length);
  assert.ok(method.sources.length);for(const url of method.sources)assert.ok(['http:','https:'].includes(new URL(url).protocol));
  if(method.status==='scoped-practice-verified'){verifiedMethods++;assert.ok(successful.length>0);}
  else{missing.push(method.id);assert.equal(method.caseIds.length,0);assert.equal(method.completedCaseCount,0);assert.ok(method.gap,'A missing reproduction needs an explicit reason');}
 }
 for(const c of catalog.cases){
  assert.ok(c.algorithmIds.length);for(const id of c.algorithmIds){const method=catalog.methods.find(m=>m.id===id);assert.ok(method,`${c.id}: unknown method ${id}`);assert.ok(method.caseIds.includes(c.id));}
 }
 assert.equal(catalog.summary.methods,catalog.methods.length);
 assert.equal(catalog.summary.methodsWithVerifiedPractice,verifiedMethods);
 assert.equal(catalog.summary.verifiedCases,catalog.cases.filter(c=>c.status==='completed'&&c.validation.passed===true).length);
 assert.deepEqual([...catalog.summary.notReproduced].sort(),missing.sort());
 for(const id of ['cogentic-randomized','cogentic-deterministic','fan-factories'])assert.equal(catalog.methods.find(m=>m.id===id).status,'not-reproduced');
});

test('成功案例按输出类型独立复算，消息、小根和完全幂不冒充分解',()=>{
 for(const c of catalog.cases.filter(c=>c.status==='completed')){
  assert.equal(c.validation.passed,true,`${c.id}: success requires validation`);
  const input=c.inputs,output=c.outputs;let checked=false;
  assert.ok(output&&c.scope&&c.replayCommand&&c.parameters&&c.implementation.length);
  if(output.factor!==undefined){
   assert.match(input.n,positive);assert.match(output.factor,positive);assert.match(output.cofactor,positive);
   const n=BigInt(input.n),p=BigInt(output.factor);assert.ok(1n<p&&p<n);assert.equal(p*BigInt(output.cofactor),n,c.id);checked=true;
  }
  if(Array.isArray(output.factors)){
   assert.ok(output.factors.length);const terms=output.factors.map(f=>typeof f==='string'?BigInt(f):BigInt(f.value)**BigInt(f.exponent??1));
   const remaining=output.remaining||[];assert.equal(product(terms)*product(remaining),BigInt(input.n),c.id);checked=true;
  }
  if(c.outputType==='perfect-power'){
   assert.match(output.base,positive);assert.ok(Number.isSafeInteger(output.exponent)&&output.exponent>=2);
   assert.equal(BigInt(output.base)**BigInt(output.exponent),BigInt(input.n));checked=true;
  }
  if(c.outputType==='message'){
   assert.equal(output.outputIsFactorization,false);assert.equal(output.factor,undefined);assert.equal(output.factors,undefined);
   const message=BigInt(output.message);
   if(input.ciphertext!==undefined)assert.equal(message**BigInt(input.e),BigInt(input.ciphertext));
   else if(input.moduli)for(let i=0;i<input.moduli.length;i++)assert.equal(modPow(message,BigInt(input.e),BigInt(input.moduli[i])),BigInt(input.ciphertexts[i]));
   else for(const i of [1,2])assert.equal(modPow(message,BigInt(input[`e${i}`]),BigInt(input.n)),BigInt(input[`c${i}`]));
   checked=true;
  }
  if(c.outputType==='shared-factor-splits'){
   assert.equal(output.rows.length,input.moduli.length);
   for(let i=0;i<output.rows.length;i++){
    const row=output.rows[i],n=BigInt(input.moduli[i]);assert.equal(BigInt(row.modulus),n);
    const proper=input.moduli.filter((_,j)=>i!==j).map(v=>gcd(n,BigInt(v))).filter(d=>1n<d&&d<n);
    if(row.factor===null)assert.equal(proper.length,0);
    else{const p=BigInt(row.factor);assert.ok(proper.includes(p));assert.equal(p*BigInt(row.cofactor),n);}
   }
   checked=true;
  }
  if(Array.isArray(output.roots)){
   assert.ok(output.roots.length);const n=BigInt(input.n),X=BigInt(input.X),[num,den='1']=input.beta.split('/');
   for(let i=0;i<output.roots.length;i++){
    const r=BigInt(output.roots[i]),divisor=gcd(n,evaluate(input.coefficients,r));
    assert.ok(-X<r&&r<X);assert.equal(String(divisor),output.gcds[i]);assert.ok(divisor**BigInt(den)>=n**BigInt(num));
   }
   checked=true;
  }
  assert.ok(checked,`${c.id}: new output model needs an independent arithmetic check`);
 }
});

test('格、结构、SNFS与量子机制保留实际执行证据，不以其他算法替代',()=>{
 const roca=catalog.cases.find(c=>c.id==='roca-small-primorial');assert.ok(roca);
 const rs=roca.outputs.statistics;assert.ok(rs.actualLllCalls>0);assert.equal(rs.actualLllCalls,rs.attempts.length);
 assert.equal(rs.rootIntervalEnumerated,false);assert.equal(rs.expectedFactorSupplied,false);
 for(const attempt of rs.attempts)assert.equal(attempt.lattice.unimodular_transformation_verified,true);
 const recovered=BigInt(rs.recoveredQuotient),last=rs.attempts.at(-1);
 assert.equal(BigInt(roca.inputs.M)*recovered+BigInt(last.residue),BigInt(roca.outputs.factor));
 for(const c of catalog.cases.filter(c=>c.outputs?.quantumCircuit)){
  const q=c.outputs.quantumCircuit;assert.ok(q.gates.hadamard>0&&q.gates.controlled_modular_multiply>0);
  assert.equal(BigInt(q.amplitudes),1n<<BigInt(q.total_qubits));assert.ok(Math.abs(c.validation.stateNorm-1)<1e-9);
  assert.equal(modPow(BigInt(c.inputs.base),BigInt(c.outputs.verifiedPeriodMultiple),BigInt(c.inputs.n)),1n);
  assert.match(c.timing.scope,/classical|经典/);
 }
 const snfs=catalog.cases.find(c=>c.id==='snfs-mersenne101');assert.ok(snfs);
 const r=BigInt(snfs.outputs.polynomialRoot),n=BigInt(snfs.inputs.n);
 assert.equal(2n*r**5n-1n,n);assert.equal(snfs.validation.polynomialIdentityVerified,true);
 assert.equal(snfs.validation.commonRootVerified,true);assert.ok(snfs.implementation.includes('integrations/snfs_example.py'));
});

test('源码指纹、固定外部版本、复跑参数和时间缺口均可审计，安全JSON真实发布',async()=>{
 assert.doesNotMatch(catalogText,/\/Users\/|\/home\/|file:\/\/|BEGIN [A-Z ]*PRIVATE KEY/);
 assert.deepEqual(data.practiceCatalog,{id:catalog.id,observedAt:catalog.observedAt,summary:catalog.summary,methods:catalog.methods});
 assert.equal(data.practiceCatalog.cases,undefined,'Full cases are downloaded separately, not duplicated in every page payload');
 assert.equal(await fs.readFile(path.join(root,'dist/resources/content/algorithm-practices.json'),'utf8'),catalogText);
 for(const record of catalog.sourceReports){assert.equal(record.file,path.basename(record.file));assert.match(record.sha256,sha256);}
 for(const c of catalog.cases){
  for(const filename of c.implementation){assert.ok(data.code.includes(filename),`${c.id}: unpublished ${filename}`);await fs.access(path.join(root,'dist/code',filename));}
  if(c.sourceEvidence?.length){
   for(const source of c.sourceEvidence){
    assert.ok(!path.isAbsolute(source.path)&&!source.path.split(/[\\/]/).includes('..'));
    assert.ok(data.code.includes(source.path),`${c.id}: source evidence is not accessible`);assert.match(source.sha256,sha256);
    assert.equal(hash(await fs.readFile(path.join(root,source.path))),source.sha256,`${c.id}: current owned source fingerprint ${source.path}`);
   }
  }else{
   // These acceptance commands invoked the external binary directly. Do not
   // invent a wrapper-at-measurement SHA when only upstream commit/binary exist.
   assert.ok(c.software?.reported_version&&c.software?.commit,`${c.id}: pinned external software instead of missing code evidence`);
   assert.match(c.software.binary_sha256,sha256);assert.match(c.software.commit,/^[a-f0-9]{40}$/);
  }
  assert.ok(c.timing.scope);
  for(const [key,value]of Object.entries(c.timing))if(key.endsWith('Seconds'))finiteNonnegative(value,`${c.id}: ${key}`);
  if(c.timing.wallSeconds===null)assert.match(c.timing.scope,/missing|未记录/,'Unmeasured time stays null with an explicit reason');
  for(const value of [c.inputs,c.outputs]){
   const visit=x=>{if(typeof x==='number')assert.ok(Number.isFinite(x)&&(!Number.isInteger(x)||Number.isSafeInteger(x)),`${c.id}: lossy mathematical integer`);else if(x&&typeof x==='object')for(const child of Object.values(x))visit(child);};visit(value);
  }
 }
 for(const name of ['practices/runner.py','practices/_worker.py','practices/registry.py','integrations/hs09.py','integrations/build_hs09.py','integrations/snfs_example.py','tests/test_practices.py','tests/test_roca_toy.py','tests/test_coppersmith.py','tests/test_quantum_toy.py','integrations/test_snfs_example.py']){
  assert.ok(data.code.includes(name),name);await fs.access(path.join(root,'dist/code',name));
 }
 assert.ok(!data.code.includes('server/app.py'));assert.ok(!data.code.some(name=>/^(?:reference|playground|prefix)\//.test(name)));
});

test('首页和算法详情显示真实实践/缺口，直达对应小节且不自动计算',async()=>{
 const home=await browser('#/');
 try{
  const feature=home.document.querySelector('[data-practice-catalog]');assert.ok(feature);
  assert.ok(feature.textContent.includes(`${catalog.methods.length} 种方法`));assert.ok(feature.textContent.includes(`${catalog.summary.methodsWithVerifiedPractice} 种已有`));
  assert.ok(feature.querySelector('a[href="#/read/algorithm-practices"]'));idle(home);
 }finally{home.close();}
 for(const id of ['ecm','coppersmith','roca','shor','snfs','cogentic-randomized']){
  const f=await browser(`#/algorithm/${id}`);
  try{
   const method=catalog.methods.find(m=>m.id===id),section=f.document.querySelector(`[data-algorithm-practice="${id}"]`);assert.ok(section);
   assert.ok(section.textContent.includes(method.scope));assert.ok(section.textContent.includes(String(method.completedCaseCount)));
   const href=`#/read/algorithm-practices?section=s-${id}`;assert.ok(section.querySelector(`a[href="${href}"]`));
   if(method.status==='not-reproduced'){assert.match(section.textContent,/尚未复现/);assert.ok(section.textContent.includes(method.gap));assert.doesNotMatch(section.textContent,/已有范围明确的验证实践/);}
   else assert.match(section.textContent,/已有范围明确的验证实践/);
   idle(f);
  }finally{f.close();}
 }
 const article=data.articles.find(a=>a.id==='algorithm-practices');assert.ok(article);
 for(const method of catalog.methods)assert.ok(article.toc.some(heading=>heading.id===`s-${method.id}`));
 const reader=await browser('#/read/algorithm-practices?section=s-roca');
 try{
  assert.ok(reader.document.getElementById('s-roca'));
  assert.match(reader.document.querySelector('.reader-bar').textContent,/实测\s*2026-11-28.*文献快照\s*2026-11-26/);
  assert.ok(reader.document.querySelector('a[href="resources/content/algorithm-practices.json"]'));idle(reader);
 }finally{reader.close();}
});

test('案例入口依赖真实目录和文章，源码阅读仍仅GET且不安装第三方依赖',async()=>{
 const absent=structuredClone(data);absent.articles=absent.articles.filter(a=>a.id!=='algorithm-practices');
 for(const route of ['#/','#/algorithm/roca']){
  const f=await browser(route,absent);
  try{assert.equal(f.document.querySelector('[data-practice-catalog], [data-algorithm-practice]'),null);idle(f);}finally{f.close();}
 }
 const source=await browser('#/code?path=practices%2F_worker.py');
 try{
  for(let i=0;i<100&&!source.document.querySelector('#source-code').textContent;i++)await new Promise(resolve=>setTimeout(resolve,5));
  assert.match(source.document.querySelector('#source-code').textContent,/def execute/);assert.ok(source.document.querySelector('a[download][href="code/practices/_worker.py"]'));idle(source);
 }finally{source.close();}
});
