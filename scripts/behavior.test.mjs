import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {routeURL,parseRoute,filterCompetitions,relationship,filterSources} from '../web/lib.js';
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
 assert.throws(()=>runFactor({n:'9'.repeat(41),method:'rho',seed:'0',budget:100}));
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
 const timed=timedRun({n:'170141183460469231731687303715884105727',method:'primality',seed:'0',budget:50000});
 assert.equal(timed.status,'time');assert.equal(timed.deterministic,false);assert.equal(timed.rounds,0);
 assert.equal(timed.factor,undefined);assert.equal(timed.witness,undefined);
});
