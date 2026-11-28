import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeOptions,productDisplay,challenge2018} from '../web/native.js';

test('原生预算由用户显式选择，持续模式消除旧值而非保留隐藏上限',()=>{
 const input={n:challenge2018.n,method:'rho',budget:'9',seconds:'0.25',mode:'continuous'};
 const free=nativeOptions(input,{workers:'32'});assert.deepEqual(free.limits,{seconds:0,operations:0});assert.equal(free.workers,32);assert.equal(free.n,challenge2018.n);
 assert.deepEqual(nativeOptions({...input,mode:'bounded'},{workers:'1'}).limits,{seconds:.25,operations:9});
 assert.throws(()=>nativeOptions({...input,mode:'bounded',budget:'9007199254740993'}));
 assert.throws(()=>nativeOptions({...input,method:'flint',mode:'bounded'},{operationBudgetSupported:false}),/不支持操作预算/);
 const flint=nativeOptions({n:'8051',method:'flint',mode:'bounded',seconds:'2'},{operationBudgetSupported:false});assert.deepEqual(flint.limits,{seconds:2,operations:0});
});
test('新题目完整保留432位及1434bit，ECM参数拒绝静默舍入',()=>{
 assert.equal(challenge2018.n.length,432);assert.equal(BigInt(challenge2018.n).toString(2).length,1434);assert.equal(BigInt(challenge2018.n)%439883n,0n);
 const payload=nativeOptions({n:challenge2018.n,method:'ecm',mode:'continuous'},{b1:'50000',curves:'0'});assert.equal(payload.n,challenge2018.n);assert.deepEqual(payload.algorithm_params,{b1:50000,curves:0});
 assert.throws(()=>nativeOptions({n:'8051',method:'ecm'},{b1:'9007199254740993'}),/未被舍入/);
});
test('发现因子先显示待验证及真实搜索耗时，素性计时null不会伪造零秒通过',()=>{
 const q=(BigInt(challenge2018.n)/439883n).toString();
 const r={n:challenge2018.n,factors:[{value:'439883',exponent:1,primality:'unknown',discovery_wall_seconds:.0123,discovery_elapsed_seconds:.013,primality_wall_seconds:null}],remaining:[q]};
 const pending=productDisplay(r);assert.match(pending,/等待素性验证/);assert.match(pending,/尚未验证/);assert.match(pending,/搜索耗时：0.012 秒/);assert.ok(pending.includes(q));assert.ok(pending.includes(challenge2018.n));assert.match(pending,/独立BigInt乘积校验通过/);assert.doesNotMatch(pending,/素性验证通过/);
 r.factors[0].primality='prime';r.factors[0].primality_wall_seconds=.002;
 const proved=productDisplay(r);assert.match(proved,/素性验证通过/);assert.match(proved,/素性验证：0.002 秒/);
 assert.doesNotMatch(productDisplay({...r,n:(BigInt(r.n)+1n).toString()}),/独立BigInt乘积校验通过/);
});
test('FLINT共享批量时长明确标注，不冒充独立逐因子搜索时间',()=>{
 const r={n:'15',factors:[{value:'3',exponent:1,primality:'prime',discovery_wall_seconds:2,shared_discovery_timing:true,discovery_scope:'flint-batch-includes-internal-primality',primality_wall_seconds:.001},{value:'5',exponent:1,primality:'unknown'}],remaining:[]};
 assert.match(productDisplay(r),/批量返回耗时（共享）/);assert.match(productDisplay(r),/等待素性验证/);
});
