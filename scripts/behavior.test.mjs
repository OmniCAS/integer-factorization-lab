import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {routeURL,parseRoute,filterCompetitions,relationship,filterSources,verifiedSplit} from '../web/lib.js';
import {runFactor} from '../web/factor-worker.js';
test('组合筛选可经URL往返，典型直接分解任务分类正确',async()=>{
 const competitions=JSON.parse(await fs.readFile(new URL('../content/competitions.json',import.meta.url),'utf8'));
 const hash=routeURL('/competitions',{q:'Factoring 2019',series:'NSUCRYPTO',year:2019,relation:'direct'});
 const route=parseRoute(hash);assert.equal(route.path,'/competitions');assert.equal(route.params.get('q'),'Factoring 2019');
 assert.deepEqual(filterCompetitions(competitions,route.params).map(x=>x.id),['nsucrypto-2019-factoring-in-2019']);
 for(const id of ['enigma-breaking-rsa','rsa-challenge','spoj-fact0','codeforces-1091g'])assert.equal(relationship(competitions.find(x=>x.id===id)),'direct');
 const sources=JSON.parse(await fs.readFile(new URL('../content/sources.json',import.meta.url),'utf8'));
 const first=sources[0];const state=parseRoute(routeURL('/sources',{q:first.id,category:first.category}));
 assert.ok(filterSources(sources,state.params).some(x=>x.id===first.id));
 assert.equal(filterCompetitions(competitions,new URLSearchParams('q=unfindable-record-849237')).length,0);
});
test('Worker使用精确大整数，验证拆分且预算停止不伪报因子',()=>{
 const large=runFactor({n:'9007199254740993',method:'trial',seed:'0',budget:100});
 assert.equal(large.n,'9007199254740993');assert.equal(large.status,'found');assert.equal(large.verified,true);
 assert.equal(BigInt(large.factor)*BigInt(large.cofactor),9007199254740993n);
 for(const [n,method] of [['10403','fermat'],['8051','rho'],['1649','pminus1']]){
  const r=runFactor({n,method,seed:'0',budget:50000});assert.equal(r.status,'found');assert.equal(BigInt(r.factor)*BigInt(r.cofactor),BigInt(n));
 }
 const stopped=runFactor({n:'9007199254740993',method:'fermat',seed:'0',budget:1});assert.equal(stopped.status,'budget');assert.equal(stopped.steps,1);assert.equal(stopped.factor,undefined);
 assert.throws(()=>runFactor({n:'1e20',method:'rho',seed:'0',budget:100}));
 const long=runFactor({n:'9'.repeat(41),method:'primality',seed:'0',budget:100});
 assert.equal(long.status,'composite');assert.equal(long.n,'9'.repeat(41));
});

const primality=(n,overrides={})=>runFactor({n:String(n),method:'primality',seed:'0',budget:50000,...overrides});
test('Miller–Rabin覆盖小数定义、跳过退化基和64位确定边界',()=>{
 const trialPrime=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;};
 for(let n=0;n<=2000;n++){
  const r=primality(n);
  assert.equal(r.status,n<2?'not-prime':trialPrime(n)?'prime':'composite',String(n));
  assert.equal(r.deterministic,true,String(n));
 }
 for(const n of ['73','193','18446744073709551557']){
  const r=primality(n);assert.equal(r.status,'prime');assert.equal(r.deterministic,true);
  assert.equal(r.n,n);assert.equal(r.limit,'18446744073709551616');
 }
 assert.equal(primality('18446744073709551616').status,'composite');
 assert.throws(()=>runFactor({n:'0',method:'rho',seed:'0',budget:100}));
 assert.throws(()=>runFactor({n:'1',method:'trial',seed:'0',budget:100}));
});
test('Miller–Rabin拒绝Carmichael数、强伪素数和大数平方，见证与因子分开',()=>{
 for(const n of ['561','1105','1729','3215031751','341550071728321','3825123056546413051',(18446744073709551557n**2n).toString()]){
  const r=primality(n);assert.equal(r.status,'composite',n);assert.equal(r.deterministic,true,n);
  assert.equal(r.factor,undefined,n);
  if(r.divisor){assert.equal(BigInt(n)%BigInt(r.divisor),0n);}
  else{assert.ok(r.witness,n);assert.ok(r.bases.includes(r.witness),n);assert.ok(r.rounds>0,n);}
 }
});
test('大于64位通过只能报告可能素数，种子复算覆盖输入位宽',()=>{
 const n='170141183460469231731687303715884105727';
 const a=primality(n),b=primality(n),c=primality(n,{seed:'1'});
 assert.equal(a.status,'probable');assert.equal(a.deterministic,false);assert.equal(a.rounds,16);assert.equal(a.targetRounds,16);
 assert.equal(a.n,n);assert.equal(a.factor,undefined);
 assert.deepEqual(a.bases,b.bases);assert.notDeepEqual(a.bases,c.bases);
 assert.equal(a.bases.length,16);assert.ok(a.bases.some(x=>BigInt(x)>(1n<<64n)));
 assert.ok(a.bases.every(x=>BigInt(x)>=2n&&BigInt(x)<=BigInt(n)-2n));
});
test('素性测试预算或时间用尽不返回素数结论',async()=>{
 for(const budget of [1,20,100]){
  const r=primality('170141183460469231731687303715884105727',{budget});
  assert.equal(r.status,'budget');assert.equal(r.steps,budget);assert.equal(r.deterministic,false);
  assert.equal(r.factor,undefined);assert.equal(r.witness,undefined);
 }
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 let reads=0;
 const timedRun=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>reads++===0?0:7001}
 });
 const timed=timedRun({n:'170141183460469231731687303715884105727',method:'primality',seed:'0',budget:50000,seconds:6});
 assert.equal(timed.status,'time');assert.equal(timed.deterministic,false);assert.ok(timed.rounds<timed.targetRounds);
 assert.equal(timed.factor,undefined);assert.equal(timed.witness,undefined);
});

const deterministicPrime=(n,method='aks',overrides={})=>runFactor({n:String(n),method,seed:'0',budget:1000000,...overrides});
test('完整试除素性与独立小整数基线一致，预算停止不猜测',()=>{
 const oracle=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;};
 for(let n=0;n<=2000;n++){
  const r=deterministicPrime(n,'trial-prime');
  assert.equal(r.status,n<2?'not-prime':oracle(n)?'prime':'composite',String(n));
  assert.equal(r.deterministic,true);if(r.divisor)assert.equal(BigInt(n)%BigInt(r.divisor),0n);
 }
 // Full trial division through sqrt(n) independently agrees with the
 // deterministic 64-bit Miller--Rabin path for the user's concrete input.
 const exact=deterministicPrime('91214411111','trial-prime');
 const mr=primality('91214411111');
 assert.equal(exact.status,'prime');assert.equal(exact.deterministic,true);
 assert.equal(mr.status,'prime');assert.equal(mr.deterministic,true);
 assert.ok(exact.checkedDivisors>150000);assert.ok(exact.steps<1000000);
 const r=deterministicPrime('170141183460469231731687303715884105727','trial-prime',{budget:10});
 assert.equal(r.status,'budget');assert.equal(r.deterministic,false);assert.equal(r.divisor,undefined);
});
test('AKS精确完全幂、非素数与gcd合数证据',()=>{
 for(const n of [0n,1n])assert.equal(deterministicPrime(n).status,'not-prime');
 for(const [base,exponent] of [[2n,7],[13n,5],[9007199254740997n,2]]){
  const n=base**BigInt(exponent),r=deterministicPrime(n);
  assert.equal(r.status,'composite');assert.equal(r.phase,'perfect-power');
  assert.equal(BigInt(r.perfectPower.base)**BigInt(r.perfectPower.exponent),n);
  assert.equal(n%BigInt(r.divisor),0n);assert.equal(r.deterministic,true);
 }
 for(const n of ['6','15','561','3215031751']){
  const r=deterministicPrime(n);assert.equal(r.status,'composite',n);
  assert.ok(r.divisor,n);assert.equal(BigInt(n)%BigInt(r.divisor),0n);
  assert.equal(r.deterministic,true);assert.notEqual(r.status,'probable');
 }
 for(const n of ['2','3','5','7']){
  const r=deterministicPrime(n);assert.equal(r.status,'prime');assert.equal(r.proof,'n<=r');
 }
});
test('AKS真正完成循环多项式同余后给出确定素数',()=>{
 const r=deterministicPrime('31','aks',{budget:50000});
 assert.equal(r.status,'prime');assert.equal(r.algorithm,'AKS');assert.equal(r.deterministic,true);
 assert.equal(r.proof,'polynomial');assert.equal(r.logBound,5);assert.equal(r.r,29);
 assert.equal(r.checkedA,30);assert.equal(r.targetA,30);assert.ok(r.steps<=50000);
 // Independently check the strict order condition used to choose r.
 let power=1n;for(let k=1;k<=r.logBound**2;k++){power=power*31n%BigInt(r.r);assert.notEqual(power,1n);}
});
test('AKS多项式阶段发现合数，同余见证不是分解因子',()=>{
 // 99221 = 313 * 317; both factors exceed the selected r=293, so the
 // preliminary gcd scan cannot certify compositeness. This exercises the
 // cyclic polynomial check rather than a small-factor or n<=r shortcut.
 const r=deterministicPrime('99221');
 assert.equal(313n*317n,99221n);assert.equal(r.status,'composite');assert.equal(r.phase,'polynomial');
 assert.equal(r.r,293);assert.equal(r.checkedA,1);assert.ok(r.targetA>r.checkedA);
 assert.notEqual(r.polynomialWitness.actual,r.polynomialWitness.expected);
 assert.equal(r.divisor,undefined);assert.equal(r.factor,undefined);assert.equal(r.deterministic,true);
});
test('AKS预算、时限和r资源上限都只报告未完成',async()=>{
 const budget=deterministicPrime('31','aks',{budget:1000});
 assert.equal(budget.status,'budget');assert.equal(budget.phase,'polynomial');assert.equal(budget.deterministic,false);
 assert.ok(budget.checkedA<budget.targetA);assert.equal(budget.proof,undefined);
 const resource=deterministicPrime('170141183460469231731687303715884105727','aks',{maxR:2048});
 assert.equal(resource.status,'resource');assert.equal(resource.resource,'polynomial-degree');
 assert.equal(resource.deterministic,false);assert.equal(resource.r,null);assert.equal(resource.maxR,2048);
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 let reads=0;
 const timedRun=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>reads++===0?0:7001}
 });
 const timed=timedRun({n:'31',method:'aks',seed:'0',budget:1000000,seconds:6});
 assert.equal(timed.status,'time');assert.equal(timed.deterministic,false);assert.equal(timed.proof,undefined);
});

test('Pocklington区分小数、Fermat见证和非平凡因子，gcd=N不误报合数',()=>{
 const oracle=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;};
 for(let n=0;n<=200;n++){
  const checked=deterministicPrime(n,'pocklington');
  assert.equal(checked.status,n<2?'not-prime':oracle(n)?'prime':'composite',String(n));
  assert.equal(checked.deterministic,true,String(n));
 }
 for(const n of ['0','1'])assert.equal(deterministicPrime(n,'pocklington').status,'not-prime');
 const two=deterministicPrime('2','pocklington');assert.equal(two.status,'prime');assert.equal(two.proof,'small-prime');
 assert.equal(two.deterministic,true);assert.equal(two.certificate,undefined);
 const three=deterministicPrime('3','pocklington');assert.equal(three.status,'prime');assert.equal(three.certificate.a,'2');
 const four=deterministicPrime('4','pocklington');assert.equal(four.status,'composite');assert.equal(four.divisor,'2');
 const nine=deterministicPrime('9','pocklington');assert.equal(nine.status,'composite');assert.equal(nine.witnessType,'fermat');
 assert.equal(nine.witness,'2');assert.equal(nine.fermatResidue,'4');
 // For n=17, a=2 passes Fermat but gives gcd(2^8-1,17)=17.
 // It is an unsuitable base, not a compositeness witness; a=3 certifies n.
 const seventeen=deterministicPrime('17','pocklington');
 assert.equal(seventeen.status,'prime');assert.equal(seventeen.certificate.a,'3');
 assert.equal(seventeen.checkedBases,2);assert.equal(seventeen.deterministic,true);
 const carmichael=deterministicPrime('561','pocklington');
 assert.equal(carmichael.status,'composite');assert.equal(carmichael.divisor,'3');
});
test('82位输入通过完整N−1分解及可独立复核的Pocklington证书',()=>{
 const n=2497142311551545653175809n,r=deterministicPrime(n,'pocklington');
 assert.equal(r.status,'prime');assert.equal(r.algorithm,'Pocklington');assert.equal(r.deterministic,true);
 assert.equal(r.n,n.toString());assert.equal(r.factorizationComplete,true);assert.equal(r.remaining,'1');
 assert.equal(r.proof,'pocklington');assert.equal(r.certificate.a,'11');
 const isPrime=q=>{if(q<2n)return false;if(q===2n)return true;if(q%2n===0n)return false;for(let d=3n;d*d<=q;d+=2n)if(q%d===0n)return false;return true;};
 const gcd=(a,b)=>{if(a<0n)a=-a;while(b)[a,b]=[b,a%b];return a;};
 const pow=(a,e)=>{let value=1n;while(e){if(e&1n)value=value*a%n;a=a*a%n;e>>=1n;}return value;};
 let product=1n;
 for(const factor of r.primeFactors){
  const q=BigInt(factor.prime);assert.ok(factor.exponent>=1);assert.ok(isPrime(q),factor.prime);
  product*=q**BigInt(factor.exponent);
 }
 assert.equal(product,n-1n);assert.equal(r.certificate.factoredPart,product.toString());assert.ok(product*product>n);
 const a=BigInt(r.certificate.a);assert.equal(pow(a,n-1n),1n);assert.equal(r.certificate.fermatResidue,'1');
 assert.deepEqual(r.certificate.checks.map(x=>x.q),r.primeFactors.map(x=>x.prime));
 for(const check of r.certificate.checks){
  const q=BigInt(check.q);assert.equal((n-1n)%q,0n);assert.equal(gcd(pow(a,(n-1n)/q)-1n,n),1n);assert.equal(check.gcd,'1');
 }
 assert.ok(r.steps<1000000);
});
test('Pocklington分解或证书核验中止时不返回素数结论',async()=>{
 const partial=deterministicPrime('2497142311551545653175809','pocklington',{budget:100});
 assert.equal(partial.status,'budget');assert.equal(partial.phase,'factor-n-minus-one');
 assert.equal(partial.factorizationComplete,false);assert.equal(partial.deterministic,false);assert.equal(partial.certificate,undefined);
 const product=partial.primeFactors.reduce((value,factor)=>value*BigInt(factor.prime)**BigInt(factor.exponent),1n);
 assert.ok(partial.primeFactors.every(x=>x.exponent>0));assert.equal(product*BigInt(partial.remaining),BigInt(partial.n)-1n);
 const unfinished=deterministicPrime('17','pocklington',{budget:8});
 assert.equal(unfinished.status,'budget');assert.equal(unfinished.phase,'certificate');
 assert.equal(unfinished.factorizationComplete,true);assert.equal(unfinished.deterministic,false);assert.equal(unfinished.certificate,undefined);
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 let reads=0;
 const timedRun=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>reads++===0?0:7001}
 });
 const timed=timedRun({n:'2497142311551545653175809',method:'pocklington',seed:'0',budget:1000000,seconds:6});
 assert.equal(timed.status,'time');assert.equal(timed.deterministic,false);assert.equal(timed.certificate,undefined);
});

test('默认持续运行及显式零限额均不保留隐含上限',()=>{
 const defaultRun=runFactor({n:'31',method:'aks',seed:'0'});
 assert.equal(defaultRun.status,'prime');assert.deepEqual(defaultRun.limits,{mode:'continuous',budget:0,seconds:0,maxR:0});
 const continuous=runFactor({n:'31',method:'aks',seed:'0',mode:'continuous',budget:1,seconds:1,maxR:1});
 assert.equal(continuous.status,'prime');assert.equal(continuous.r,29);assert.ok(continuous.steps>1);
 assert.deepEqual(continuous.limits,{mode:'continuous',budget:0,seconds:0,maxR:0});
 for(const [n,method] of [['31','aks'],['8051','rho'],['1649','pminus1']]){
  const zero=runFactor({n,method,seed:'0',budget:'0'});
  assert.ok(['prime','found'].includes(zero.status));assert.deepEqual(zero.limits,{mode:'bounded',budget:0,seconds:0,maxR:0});
 }
 const largeBudget=runFactor({n:'31',method:'aks',seed:'0',budget:'2000001'});
 assert.equal(largeBudget.status,'prime');assert.equal(largeBudget.limits.budget,2000001);
 assert.throws(()=>runFactor({n:'31',method:'aks',budget:'9007199254740992'}));
 assert.throws(()=>runFactor({n:'31',method:'aks',maxR:1}));
 assert.throws(()=>runFactor({n:'31',method:'aks',seconds:Infinity}));
});
test('长整数完整接收、回传及判定，不按40位截断',()=>{
 const text='1'+'0'.repeat(100);
 const mr=runFactor({n:text,method:'primality',seed:'0',budget:100});
 assert.equal(mr.n,text);assert.equal(mr.status,'composite');assert.equal(mr.divisor,'2');
 const aks=runFactor({n:text,method:'aks',seed:'0',budget:10000});
 assert.equal(aks.n,text);assert.equal(aks.status,'composite');
 assert.equal(BigInt(aks.perfectPower.base)**BigInt(aks.perfectPower.exponent),BigInt(text));
 assert.throws(()=>runFactor({n:'1e100',method:'aks'}));
 assert.throws(()=>runFactor({n:'12 34',method:'aks'}));
});
test('取消自动时间限制后越过旧6秒与60秒仍可完成小例',async()=>{
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 for(const settings of [{mode:'continuous',budget:1,seconds:1,maxR:1},{budget:50000,seconds:0,maxR:0}]){
  let now=0;
  const run=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
   performance:{now:()=>{const value=now;now+=3000;return value;}}
  });
  const r=run({n:'31',method:'aks',seed:'0',...settings});
  assert.equal(r.status,'prime');assert.equal(r.proof,'polynomial');assert.ok(r.elapsed>60000);
  assert.equal(r.limits.seconds,0);assert.equal(r.limits.maxR,0);
  assert.doesNotThrow(()=>JSON.stringify(r));
 }
});
test('82位AKS按所选r限制继续运行，旧2048只在显式设置时生效',()=>{
 const n='2497142311551545653175809';
 const old=runFactor({n,method:'aks',budget:30000,seconds:0,maxR:2048});
 assert.equal(old.status,'resource');assert.equal(old.maxR,2048);assert.equal(old.r,null);
 for(const maxR of [0,16384]){
  const r=runFactor({n,method:'aks',budget:30000,seconds:0,maxR});
  assert.equal(r.status,'budget');assert.equal(r.steps,30000);assert.equal(r.deterministic,false);
  assert.ok(r.candidateR>2048);assert.ok(r.r===null||r.r>2048);assert.equal(r.limits.maxR,maxR);
  assert.equal(r.proof,undefined);
 }
});
test('进度立即发阶段、周期消息按墙钟节流且只初始带完整N',async()=>{
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 const frozen=[];
 const runFrozen=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>0}
 });
 const r=runFrozen({n:'31',method:'aks',budget:50000,seconds:0,maxR:0},p=>frozen.push(p));
 assert.equal(r.status,'prime');assert.equal(r.operationSteps,r.steps);
 assert.deepEqual(frozen.map(p=>p.phase),['initial','perfect-power','order','gcd','polynomial','done']);
 assert.equal(frozen.filter(p=>'n' in p).length,1);assert.equal(frozen[0].n,'31');
 const poly=frozen.find(p=>p.phase==='polynomial');assert.equal(poly.r,29);assert.equal(poly.targetA,30);assert.equal(poly.checkedA,0);
 assert.ok(frozen.every(p=>p.operationSteps===p.steps&&p.limits.maxR===0));
 let now=0;const periodic=[];
 const runPeriodic=vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>{const value=now;now+=50;return value;}}
 });
 assert.equal(runPeriodic({n:'31',method:'aks',budget:50000,seconds:0,maxR:0},p=>periodic.push(p)).status,'prime');
 assert.ok(periodic.length>frozen.length);
 for(let i=1;i<periodic.length;i++)if(periodic[i].phase===periodic[i-1].phase)assert.ok(periodic[i].elapsed-periodic[i-1].elapsed>=100);
 assert.doesNotThrow(()=>JSON.stringify(periodic));
});
test('语言计数或真实分配失败返回资源未完成而非素数',async()=>{
 const source=await fs.readFile(new URL('../web/factor-worker.js',import.meta.url),'utf8');
 const evaluate=context=>vm.runInNewContext(source.replace('export function runFactor','function runFactor')+'\nrunFactor;',{
  performance:{now:()=>0},RangeError,...context
 });
 const parseFailure=evaluate({BigInt:()=>{throw new RangeError('integer allocation test');}})({n:'1'+'0'.repeat(100),method:'aks'});
 assert.equal(parseFailure.status,'resource');assert.equal(parseFailure.phase,'parse');assert.equal(parseFailure.n,'1'+'0'.repeat(100));
 assert.equal(parseFailure.deterministic,false);assert.equal(parseFailure.resource,'integer-size');
 const arrayFailure=evaluate({Array:length=>{if(length>=29)throw new RangeError('array allocation test');return Array(length);}})({n:'31',method:'aks'});
 assert.equal(arrayFailure.status,'resource');assert.equal(arrayFailure.phase,'polynomial');assert.equal(arrayFailure.resource,'platform-allocation');
 assert.equal(arrayFailure.deterministic,false);assert.equal(arrayFailure.proof,undefined);
 const smallNumber=Object.assign(value=>Number(value),{MAX_SAFE_INTEGER:16,isSafeInteger:Number.isSafeInteger,isFinite:Number.isFinite});
 const counter=evaluate({Number:smallNumber})({n:'8051',method:'rho',budget:0});
 assert.equal(counter.status,'resource');assert.equal(counter.resource,'operation-counter');assert.equal(counter.steps,16);
});

test('素性检验找到因子时保留超长余因子、完整乘积和独立BigInt校验',()=>{
 const cofactor=(1n<<521n)-1n,n=439883n*cofactor;
 const result=runFactor({n:n.toString(),method:'trial-prime',budget:500000,seconds:0});
 assert.equal(result.status,'composite');assert.equal(result.divisor,'439883');
 const split=verifiedSplit(result.n,result.divisor);
 assert.deepEqual(split,{n:n.toString(),factor:'439883',cofactor:cofactor.toString(),verified:true});
 assert.equal(BigInt(split.factor)*BigInt(split.cofactor),n);
 assert.equal(verifiedSplit(result.n,'1'),null);assert.equal(verifiedSplit(result.n,result.n),null);
 assert.equal(verifiedSplit(result.n,'439884'),null);assert.equal(verifiedSplit(Number(n),'439883'),null);
 assert.equal(verifiedSplit('1e200','2'),null);
});
