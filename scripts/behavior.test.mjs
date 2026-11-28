import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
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
