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
function signedModPow(a,k,n){
 if(k<0n){
  let r=n,s=((a%n)+n)%n,x=0n,y=1n;
  while(s){const q=r/s;[r,s,x,y]=[s,r-q*s,y,x-q*y];}
  assert.equal(r,1n,'Negative exponent requires a modular unit');a=(x%n+n)%n;k=-k;
 }
 return modPow(a,k,n);
}
function finiteNonnegative(value,label){assert.ok(value===null||typeof value==='number'&&Number.isFinite(value)&&value>=0,label);}
function approximately(a,b,label){assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)),label);}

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
 for(const c of catalog.cases.filter(c=>c.algorithmIds.includes('shor')&&c.outputs?.quantumCircuit)){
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

test('HH有限核心的完整乘积多项式与批量求值证书可独立复算，保留完整算法缺口',()=>{
 const c=catalog.cases.find(c=>c.id==='harvey-hittmeir-finite-core');assert.ok(c);
 const method=catalog.methods.find(m=>m.id==='harvey-hittmeir');assert.ok(method);
 assert.equal(c.status,'completed');assert.equal(c.validation.passed,true);
 assert.equal(typeof method.remainingImplementationGap,'string');assert.ok(method.remainingImplementationGap.trim());
 assert.match(method.remainingImplementationGap,/Algorithm\s*4\.6.*unimplemented|未.*实现.*4\.6/i);
 assert.match(c.scope,/Not the complete Algorithm\s*4\.6|非完整.*4\.6/i);
 assert.match(method.scope,/Not the complete Algorithm\s*4\.6|非完整.*4\.6/i);
 const n=BigInt(c.inputs.n),m=BigInt(c.parameters.m),m0=BigInt(c.parameters.m0),beta=BigInt(c.parameters.beta);
 const s=c.outputs.statistics,batch=s.batch,lambda=BigInt(s.lambda),alpha=BigInt(s.alpha);
 assert.ok(m>0n&&m0>0n&&lambda>0n);assert.equal(gcd(m,n),1n);assert.equal(gcd(beta,n),1n);
 assert.equal(alpha,modPow(beta,m*m,n));assert.equal(s.kappa,2*s.lambda+1);
 assert.ok(lambda*lambda*(m*m0)**3n>=16n*n);
 assert.ok((lambda-1n)**2n*(m*m0)**3n<16n*n);
 const babies=s.baby_values.map(BigInt);
 assert.equal(babies.length,s.kappa);assert.equal(new Set(babies.map(String)).size,babies.length,'Baby steps must be distinct');
 assert.deepEqual(babies,babies.map((_,i)=>modPow(alpha,BigInt(i),n)));
 assert.equal(s.order_lower_bound_publicly_verified,true);
 assert.ok(s.short_vectors>0);assert.equal(s.short_vector_checks_passed,true);assert.ok(s.lattice_samples.length>0);
 for(const sample of s.lattice_samples){
  const sigma=BigInt(sample.sigma),start=BigInt(sample.sigma0),a=BigInt(sample.a),b=BigInt(sample.b),first=BigInt(sample.c),second=BigInt(sample.d);
  assert.ok(1n<=sigma&&sigma<=m&&start>0n);assert.equal(gcd(sigma,m),1n);assert.ok(a!==0n||b!==0n);
  assert.equal(first,n*a);assert.equal(second,-n*m0*a+m0*start*start*b);
  assert.equal((b-n*signedModPow(sigma*sigma,-1n,m)*a)%m,0n);
  const bound=4n*n*m*m0*start*start;assert.equal(BigInt(sample.coordinate_bound_squared),bound);
  assert.ok(first*first<=bound&&second*second<=bound);
 }
 const starts=s.interval_starts.map(BigInt),next=start=>((m0+1n)*start+m0-1n)/m0;
 assert.ok(starts.length);assert.equal(starts[0],1n);
 for(let i=1;i<starts.length;i++)assert.equal(starts[i],next(starts[i-1]));
 assert.ok(starts.at(-1)**2n<n&&next(starts.at(-1))**2n>=n);
 assert.equal(batch.called,true);assert.ok(batch.bluestein_convolutions>0);
 const giants=batch.giant_values.map(BigInt);assert.ok(giants.length>0);
 assert.equal(s.giant_count-s.full_modulus_matches,batch.product_tree_degree);
 assert.equal(giants.length,batch.product_tree_degree);
 assert.ok(giants.every(value=>0n<=value&&value<n&&!babies.includes(value)),'Full-modulus matches must be excluded before batch evaluation');
 // Deliberately use quadratic sequential multiplication, independent of the
 // solver's balanced product tree and FLINT multiplication implementation.
 const mod=value=>(value%n+n)%n;let coefficients=[1n];
 for(const giant of giants){
  const after=Array(coefficients.length+1).fill(0n);
  for(let i=0;i<coefficients.length;i++){
   after[i]=mod(after[i]-giant*coefficients[i]);after[i+1]=mod(after[i+1]+coefficients[i]);
  }
  coefficients=after;
 }
 assert.equal(coefficients.length-1,batch.product_tree_degree);assert.equal(coefficients.at(-1),1n);
 assert.deepEqual(coefficients.map(String),batch.product_coefficients);
 assert.deepEqual(batch.evaluation_points,babies.map(String));
 // Horner evaluation checks every recorded Bluestein output rather than only
 // the first successful gcd or the final factor multiplication.
 const values=babies.map(point=>coefficients.reduceRight((value,coefficient)=>mod(value*point+coefficient),0n));
 assert.deepEqual(values.map(String),batch.evaluations);
 const divisors=values.map(value=>gcd(n,value));assert.deepEqual(divisors.map(String),batch.gcds);
 const factor=BigInt(c.outputs.factor);assert.equal(String(factor),batch.factor);assert.equal(String(factor),s.factor);
 assert.ok(Number.isSafeInteger(batch.collision_index)&&0<=batch.collision_index&&batch.collision_index<babies.length);
 if(batch.whole_modulus_fallback){
  assert.ok(divisors.includes(n));assert.ok(giants.some(value=>gcd(n,value-babies[batch.collision_index])===factor));
 }else assert.equal(divisors[batch.collision_index],factor);
 assert.ok(1n<factor&&factor<n);assert.equal(factor*BigInt(c.outputs.cofactor),n);
 assert.match(s.path,/lattice.*product-tree.*Bluestein.*batch gcd/);
});

test('Regev实际量子样本后的格向量独立产生平方根与因子，CPU小例不冒充GPU或硬件',()=>{
 const c=catalog.cases.find(c=>c.id==='regev-researcher-cpu-gaussian-N15');assert.ok(c);
 assert.ok(c.algorithmIds.includes('regev'));assert.equal(c.status,'completed');assert.equal(c.validation.passed,true);
 const n=BigInt(c.inputs.n),b=c.inputs.observed_b_i.map(BigInt),a=c.inputs.observed_a_i.map(BigInt),vector=c.outputs.latticeVector.map(BigInt);
 assert.deepEqual(c.inputs.observed_b_i,['2','7']);assert.equal(a.length,b.length);assert.equal(vector.length,b.length);
 assert.ok(vector.some(x=>x!==0n),'A nonzero lattice relation is required');
 for(let i=0;i<b.length;i++){
  assert.equal(a[i],b[i]**2n,'The implementation uses squares of its observed legal bases');
  assert.equal(String(a[i]%n),c.inputs.observed_a_i_mod_n[i]);
  assert.equal(gcd(b[i],n),1n,'Base selection itself did not return a factor');assert.equal(gcd(a[i],n),1n);
 }
 assert.deepEqual(c.validation.basisB,c.inputs.observed_b_i);assert.deepEqual(c.validation.basisA,c.inputs.observed_a_i);
 assert.deepEqual(c.validation.baseGcds,b.map(value=>String(gcd(value,n))));
 assert.deepEqual(c.validation.squaredBaseGcds,a.map(value=>String(gcd(value,n))));
 assert.deepEqual(c.validation.latticeVector,c.outputs.latticeVector);
 const relation=a.reduce((value,base,i)=>value*signedModPow(base,vector[i],n)%n,1n);
 const witness=b.reduce((value,base,i)=>value*signedModPow(base,vector[i],n)%n,1n);
 assert.equal(relation,1n);assert.equal(witness,BigInt(c.outputs.nontrivialSquareRootOfOne));
 assert.equal(witness*witness%n,1n);assert.ok(witness!==1n&&witness!==n-1n);
 const minus=gcd(witness-1n,n),plus=gcd(witness+1n,n);
 assert.ok(1n<minus&&minus<n&&1n<plus&&plus<n);assert.equal(minus*plus,n);
 assert.equal(String(minus),c.validation.gcdMinus);assert.equal(String(plus),c.validation.gcdPlus);
 assert.equal(c.validation.squareRootSquaredModN,'1');assert.equal(c.validation.nontrivialSquareRootOfOne,String(witness));
 assert.deepEqual([String(minus),String(plus)].sort(),[...c.outputs.factors].sort());
 const p=c.parameters,q=c.outputs.quantumCircuit;
 assert.equal(p.classical_test_type,1);assert.equal(c.validation.quantumType1Samples,true);assert.equal(p.shots,32);
 assert.equal(p.gaussian_initialization,true);assert.equal(p.grover_rudolph_gate,true);
 assert.equal(q.qubits,17);assert.ok(q.original_gate_count>0&&q.transpiled_gate_count>0&&q.transpiled_depth>0);
 // Qiskit QuantumCircuit.size() excludes the barrier directives that remain
 // visible in count_ops(); they are not elementary gates or extra work shots.
 assert.equal(Object.entries(q.transpiled_operations).filter(([name])=>name!=='barrier').reduce((sum,[,count])=>sum+count,0),q.transpiled_gate_count);
 assert.equal(q.simulator_success,true);assert.equal(q.backend_metadata.device,'CPU');assert.equal(q.backend_metadata.method,'statevector');
 assert.equal(p.backendOverrides.device,'CPU');assert.equal(p.backendOverrides.method,'statevector');assert.equal(p.backendOverrides.blocking_enable,false);
 for(const key of ['max_parallel_threads','max_parallel_experiments','max_parallel_shots'])assert.equal(p.backendOverrides[key],1);
 assert.equal(q.backend_metadata.parallel_state_update,1);assert.equal(q.backend_metadata.parallel_shots,1);assert.equal(c.resources.threadsRequested,1);
 assert.equal(c.validation.simulatorDevice,'CPU');assert.equal(c.validation.simulatorMethod,'statevector');
 const measurements=c.outputs.quantumMeasuredVectors;
 assert.equal(c.outputs.quantumDistinctMeasurements,measurements.length);
 assert.equal(new Set(measurements.map(([coordinates])=>JSON.stringify(coordinates))).size,measurements.length);
 for(const [coordinates,,frequency]of measurements){assert.equal(coordinates.length,b.length);assert.ok(Number.isSafeInteger(frequency)&&frequency>0);}
 assert.equal(measurements.reduce((sum,[,,frequency])=>sum+frequency,0),p.shots,'The record contains the actual 32-shot histogram');
});

test('Regev保留冷启动超时和暖运行，两次成本求和不冒充单次连续时钟',()=>{
 const c=catalog.cases.find(c=>c.id==='regev-researcher-cpu-gaussian-N15');assert.ok(c);
 const attempts=c.attempts;assert.ok(attempts.length>=2);assert.equal(new Set(attempts.map(a=>a.id)).size,attempts.length);
 assert.ok(attempts.some(a=>a.status==='timeout'));assert.ok(attempts.some(a=>a.status==='completed'));
 assert.equal(attempts[0].status,'timeout');const successful=attempts.filter(a=>a.status==='completed').at(-1);
 for(const a of attempts){
  finiteNonnegative(a.wallSeconds,a.id);finiteNonnegative(a.cpuSeconds,a.id);assert.ok(a.wallSeconds>0&&a.wallLimitSeconds>0);
  assert.equal(a.sourceArchiveSha256,c.software.sourceArchiveSha256);assert.match(a.driverSha256,sha256);
  for(const digest of Object.values(a.logSha256))assert.match(digest,sha256);
  if(a.status==='timeout'){assert.notEqual(a.exitCode,0);assert.match(a.cpuScope,/reaped|回收/);}
  if(a.status==='completed')assert.equal(a.exitCode,0);
 }
 approximately(c.totalAttemptWallSeconds,attempts.reduce((sum,a)=>sum+a.wallSeconds,0),'All observed invocation wall costs retained');
 approximately(c.totalAttemptCpuSeconds,attempts.reduce((sum,a)=>sum+a.cpuSeconds,0),'All reaped child CPU costs retained');
 approximately(c.timing.wallSeconds,successful.wallSeconds,'The displayed warm-run wall clock belongs to that invocation');
 approximately(c.timing.cpuSeconds,successful.cpuSeconds,'The displayed warm CPU belongs to that invocation');
 assert.ok(c.totalAttemptWallSeconds>c.timing.wallSeconds);assert.match(c.attemptTotalScope,/not one continuous|not.*single|不是.*连续/);
 assert.match(c.timing.scope,/earlier.*cold|earlier failed|之前.*冷/);
 assert.equal(successful.driverSha256,c.sourceEvidence.find(source=>source.path==='integrations/regev_cpu_driver.py').sha256);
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
