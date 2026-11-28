import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {recordDuration,renderExperimentRecord,bindExperimentRecord,selectCurves} from '../web/experiment-record.js';

const example=JSON.parse(await fs.readFile(new URL('../content/data/cmsecc-2018-02.json',import.meta.url),'utf8'));
const process=example.process,curves=example.ecm.curveObservations;
const closeTo=(actual,expected)=>assert.ok(typeof actual==='number'&&Math.abs(actual-expected)<1e-8,`${actual} differs from measured ${expected}`);
const requiredSteps=['input-check','rho-exploratory','flint-original-20','rho-frozen',
 'web-attempt-0','web-attempt-1','web-attempt-2','ecm-setup','ecm-fresh-original',
 'ecm-r405-b1-50000','ecm-r405-b1-250000','qs-abi-preparation','qs-abi-99',
 'ecm-extension351','ecm-independent-audit','qs-case-192','qs-case-224',
 'qs-case-original-432','qs-case-r405','qs-case-r327','final-validation'];
function fixture(){
 const dom=new JSDOM(`<article>${renderExperimentRecord(example)}</article>`);
 bindExperimentRecord(dom.window.document,example);
 return {dom,document:dom.window.document,close:()=>dom.window.close()};
}
function change(f,selector,value){
 const element=f.document.querySelector(selector);element.value=value;
 element.dispatchEvent(new f.dom.window.Event('change',{bubbles:true}));
}
function renderedCurves(f){return [...f.document.querySelectorAll('[data-curve-rows] tr')];}

test('过程覆盖全部已记录操作，保留相含账目且不编造连续总时间',()=>{
 assert.equal(process.schemaVersion,1);
 assert.equal(process.total.elapsedSeconds,null);
 assert.ok(Math.abs(process.total.recordedSpanSeconds-(Date.parse(process.total.recordedEnd)-Date.parse(process.total.recordedStart))/1000)<.002,'The recorded span follows its boundaries (Date.parse has millisecond resolution)');
 const steps=new Map(process.steps.map(s=>[s.id,s])),scopes=new Map(process.measuredScopes.map(s=>[s.id,s]));
 assert.equal(steps.size,process.steps.length);assert.equal(scopes.size,process.measuredScopes.length);
 for(const id of requiredSteps)assert.ok(steps.has(id),`Missing recorded operation ${id}`);
 const order=process.steps.map(s=>s.order);assert.deepEqual(order,[...order].sort((a,b)=>a-b));assert.equal(new Set(order).size,order.length);
 closeTo(steps.get('rho-exploratory').wallSeconds,78.48345048353076);
 closeTo(steps.get('rho-frozen').wallSeconds,32.86349743977189);
 closeTo(scopes.get('rho-group').wallSeconds,steps.get('rho-exploratory').wallSeconds+steps.get('rho-frozen').wallSeconds);
 closeTo(steps.get('flint-original-20').wallSeconds,21.550774885341525);
 assert.equal(steps.get('flint-original-20').includedIn,'rho-exploratory');
 assert.ok(!scopes.has('flint-original-20'),'The included FLINT observation must not be counted as another independent scope');
 closeTo(scopes.get('ecm-group').wallSeconds,29.686819288879633+45.36503232643008+1.0945816542953253);
 for(const [index,wall]of [8.5271021053195,3.2608675826340914,0.9954333864152431].entries()){
  closeTo(steps.get(`web-attempt-${index}`).wallSeconds,wall);closeTo(scopes.get(`web-attempt-${index}`).wallSeconds,wall);
 }
 const attemptClocks=[['2026-11-28T08:41:30.552847+00:00','2026-11-28T08:41:39.145498+00:00'],
  ['2026-11-28T08:41:40.174387+00:00','2026-11-28T08:41:43.509304+00:00'],
  ['2026-11-28T08:41:44.312003+00:00','2026-11-28T08:41:45.395790+00:00']];
 for(const [index,[started,ended]]of attemptClocks.entries()){
  const step=steps.get(`web-attempt-${index}`);
  assert.equal(Date.parse(step.startedAt),Date.parse(started));assert.equal(Date.parse(step.endedAt),Date.parse(ended));
  assert.ok((Date.parse(ended)-Date.parse(started))/1000>step.wallSeconds+.05,'UTC controller span and the later monitor wall timer are different scopes');
 }
 closeTo(scopes.get('web-attempt-0').wallSeconds,example.rho.liveFourWorker.wallSecondsIncludingStop);
 assert.ok(!scopes.has('liveFourWorker'),'The live-four-worker record is the existing first attempt, not a fourth job');
 for(const [id,wall]of Object.entries({'qs-abi-99':.14285201020538807,'qs-case-192':.8758818414062262,
  'qs-case-original-432':20.015973201021552,'qs-case-r405':20.009084479883313,'qs-case-r327':20.005849426612258,
  'ecm-independent-audit':.06530891545116901}))closeTo(scopes.get(id).wallSeconds,wall);
 const missing=steps.get('qs-case-224');
 for(const field of ['wallSeconds','cpuSeconds','startedAt','endedAt'])assert.equal(missing[field],null,`224-bit ${field} was not persisted`);
 assert.equal(steps.get('ecm-fresh-original').wallSeconds,null,'The configured 25-second window is not a measured full-step wall time');
 for(const step of process.steps){
  assert.ok(step.operations?.length&&step.timestampEvidence,`Missing operations or timing scope for ${step.id}`);
  for(const field of ['wallSeconds','cpuSeconds'])assert.ok(step[field]==null||(typeof step[field]==='number'&&Number.isFinite(step[field])&&step[field]>=0));
 }
 assert.doesNotMatch(JSON.stringify(process),/\/home\/|\/Users\/|file:\/\//);
 assert.ok(!process.steps.some(s=>/\bAKS\b/i.test(s.algorithm||'')),'The unrelated AKS run must not enter this case ledger');
 assert.ok(!process.steps.some(s=>s.input?.bitLength===82),'The unrelated 82-bit input must not enter this case ledger');
});

test('缺失时间明确为未记录，真实零值与微秒计时仍可区分',()=>{
 for(const value of [null,undefined,NaN,Infinity,-1,'0'])assert.equal(recordDuration(value),'未记录');
 assert.equal(recordDuration(0),'0 秒');assert.match(recordDuration(.000027513),/微秒/);
 const f=fixture();
 try{
  assert.equal(f.document.querySelectorAll('[data-process-step]').length,process.steps.length);
  assert.match(f.document.querySelector('.process-overview').textContent,/全程连续总用时\s*未完整记录/);
  const missing=f.document.querySelector('[data-process-step="qs-case-224"]');
  assert.ok(missing);assert.match(missing.querySelector('summary').textContent,/墙钟 未记录/);
  assert.doesNotMatch(missing.querySelector('summary').textContent,/墙钟 0 秒/);
  for(const step of process.steps){
   const input=step.input?.value||step.input?.n;
   if(input)assert.equal(f.document.querySelector(`[data-process-step="${step.id}"] .process-input code`).textContent,input);
  }
  assert.equal(f.document.querySelectorAll('.process-time-ledger tbody tr').length,process.measuredScopes.length);
 }finally{f.close();}
});

test('真实225条曲线可逐页完整访问，分页没有截断整数或制造计算请求',()=>{
 const f=fixture(),previous=Object.getOwnPropertyDescriptor(globalThis,'fetch');let requests=0;
 Object.defineProperty(globalThis,'fetch',{value:()=>{requests++;throw Error('Reading historical curves must not send a request');},configurable:true,writable:true});
 try{
  assert.equal(curves.length,225);
  for(let page=0;page<9;page++){
   const rows=renderedCurves(f);assert.equal(rows.length,25);
   for(const [index,row]of rows.entries()){
    const absolute=page*25+index,curve=curves[absolute];
    assert.equal(row.cells[0].textContent,String(absolute+1));
    assert.equal(row.querySelector('.curve-input').textContent,curve.input);
    assert.match(curve.input,/^[0-9]+$/);
    assert.ok(row.textContent.includes(String(curve.sigma)));
    assert.ok(row.textContent.includes(curve.rawObservationSha256));
   }
   assert.equal(f.document.querySelector('[data-curve-next]').disabled,page===8);
   if(page<8)f.document.querySelector('[data-curve-next]').click();
  }
  f.document.querySelector('[data-curve-prev]').click();
  assert.equal(renderedCurves(f)[0].cells[0].textContent,'176');
  assert.equal(requests,0);
 }finally{if(previous)Object.defineProperty(globalThis,'fetch',previous);else delete globalThis.fetch;f.close();}
});

test('筛选保留真实观察组、因子和取消的重叠状态，缺参数不补默认值',()=>{
 assert.equal(selectCurves(curves,{result:'found'}).length,13);
 assert.equal(selectCurves(curves,{result:'cancelled'}).length,36);
 assert.equal(selectCurves(curves,{result:'none'}).length,180);
 assert.equal(curves.filter(c=>c.verifiedProperDivisors.length&&c.cancelledReason).length,4);
 for(const curve of curves)for(const factor of curve.verifiedProperDivisors){
  const n=BigInt(curve.input),d=BigInt(factor);assert.ok(1n<d&&d<n&&n%d===0n);
 }
 assert.equal(selectCurves(curves,{scope:'freshOriginal'}).length,166);
 assert.equal(selectCurves(curves,{scope:'preprocessed405Comparison'}).length,8);
 assert.equal(selectCurves(curves,{scope:'preprocessed351Extension'}).length,51);
 const f=fixture();
 try{
  f.document.querySelector('[data-curve-next]').click();
  change(f,'[data-curve-scope]','preprocessed351Extension');change(f,'[data-curve-result]','found');
  let rows=renderedCurves(f);assert.equal(rows.length,1);assert.match(f.document.querySelector('[data-curve-count]').textContent,/共 1 条/);
  assert.equal(rows[0].cells[0].textContent,'1');assert.equal(rows[0].querySelector('.curve-input').textContent.length,351);
  assert.ok(rows[0].textContent.includes('1208925819614750508040051'));
  assert.equal(f.document.querySelector('[data-curve-prev]').disabled,true);
  change(f,'[data-curve-scope]','preprocessed405Comparison');change(f,'[data-curve-result]','none');
  rows=renderedCurves(f);assert.equal(rows.length,2);
  for(const row of rows)assert.equal(row.querySelector('.curve-input').textContent.length,405);
  change(f,'[data-curve-scope]','');change(f,'[data-curve-result]','cancelled');
  assert.equal(renderedCurves(f).length,25);assert.match(f.document.querySelector('[data-curve-count]').textContent,/共 36 条/);
  f.document.querySelector('[data-curve-next]').click();assert.equal(renderedCurves(f).length,11);
  const noBanner=curves.filter(c=>!c.actualParameters.length);assert.equal(noBanner.length,2);
  const dom=new JSDOM(renderExperimentRecord({...example,ecm:{...example.ecm,curveObservations:noBanner}}));
  try{for(const row of dom.window.document.querySelectorAll('[data-curve-rows] tr'))assert.match(row.textContent,/未输出完整参数，未补造默认值/);}finally{dom.window.close();}
  const both=curves.find(c=>c.verifiedProperDivisors.length&&c.cancelledReason);
  const bothMarkup=renderExperimentRecord({...example,ecm:{...example.ecm,curveObservations:[both]}});
  assert.match(bothMarkup,/有合法因子及取消记录/);assert.match(bothMarkup,/筛选计数不可直接相加/);
 }finally{f.close();}
});
