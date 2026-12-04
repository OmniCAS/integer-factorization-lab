import {escapeHTML as e} from './lib.js';
import {tr,isEn} from './i18n.js';

const API='/api/native';
const engineLabels={flint:'FLINT原生自动分解',rho:'Pollard ρ · 多进程',ecm:'GMP-ECM · 多曲线',aks:'AKS · FLINT多进程',primality:'Miller–Rabin · 原生',pocklington:'Pocklington · 证书证明'};
const engineLabelsEn={flint:'FLINT Native Auto-Factor',rho:'Pollard ρ · Multi-Process',ecm:'GMP-ECM · Multi-Curve',aks:'AKS · FLINT Multi-Process',primality:'Miller–Rabin · Native',pocklington:'Pocklington · Certificate Proof'};
export const nativeEngineLabel=id=>isEn()?(engineLabelsEn[id]||engineLabels[id]||id):(engineLabels[id]||id);
const stateLabels={queued:'排队中',running:'计算中',interrupted:'运行已中断',complete:'已完成',partial:'部分完成',cancelled:'已停止',error:'运行失败'};
const stateLabelsEn={queued:'Queued',running:'Running',interrupted:'Interrupted',complete:'Complete',partial:'Partial',cancelled:'Stopped',error:'Failed'};
const stateLabel=s=>isEn()?(stateLabelsEn[s]||s):(stateLabels[s]||s);
const phaseLabels={starting:'准备计算',trial:'试除',rho:'Pollard ρ搜索',ecm:'ECM曲线搜索',factorization:'原生分解',flint:'FLINT原生分解','flint-factor':'FLINT原生分解','perfect-power':'完全幂检查',order:'寻找阶参数',gcd:'gcd检查',polynomial:'多项式同余',primality:'素性检验',certificate:'验证证书','factor-n-minus-one':'分解N−1','factor-search':'搜索未分解因子',restored:'保留因子与余数','curve-budget-exhausted':'本轮曲线尝试结束','factor-discovered':'发现因子，待素性验证','primality-test':'正在验证因子素性','factor-primality-result':'因子素性验证完成',done:'已完成'};
const reasonLabels={'time-budget':'达到本轮时间预算，已保留可验证进度','operation-budget':'达到本轮操作预算，已保留可验证进度','operations-budget':'达到本轮操作预算，已保留可验证进度','user-cancel':'手动停止',cancelled:'手动停止'};
const number=s=>Number(s||0).toLocaleString(isEn()?'en-US':'zh-CN');
const active=job=>job&&['queued','running'].includes(job.status);
const incomplete=job=>job&&['interrupted','partial','cancelled','error'].includes(job.status)&&(job.result?.remaining?.length||job.result?.factors?.some(f=>f.primality!=='prime'));
const seconds=value=>value!==null&&value!==undefined&&Number.isFinite(Number(value))&&Number(value)>=0?`${Number(value)<.001?Number(value).toPrecision(3):Number(value).toFixed(3)} ${tr('秒','s')}`:tr('尚未记录','Not recorded');
const proofLabels={prime:'✓ 素性验证通过',probable:'可能素数，尚未严格证明',composite:'已确认合数，需继续拆分',unknown:'等待素性验证'};

export function nativeOptions(input,{workers='auto',b1='50000',curves='0',operationBudgetSupported=true}={}){
 if(typeof input.n!=='string'||!/^\d+$/.test(input.n))throw Error('整数N必须是完整的十进制数字。');
 if(!Object.hasOwn(engineLabels,input.method))throw Error('请选择支持的原生算法。');
 const selected=workers==='auto'?'auto':Number(workers);
 if(selected!=='auto'&&(!Number.isSafeInteger(selected)||selected<1))throw Error('核数必须是正整数或自动。');
 if(input.mode==='bounded'&&!operationBudgetSupported&&input.budget!=null&&Number(input.budget)!==0)throw Error('此引擎不支持操作预算，请使用时间预算。');
 const bounded=input.mode==='bounded',wall=bounded?Number(input.seconds||0):0,operations=bounded&&operationBudgetSupported?Number(input.budget||0):0;
 if(!Number.isFinite(wall)||wall<0||!Number.isSafeInteger(operations)||operations<0)throw Error('预算必须是非负数，操作数必须是安全整数；0表示不限。');
 const params={};
 if(input.method==='ecm'){
  params.b1=Number(b1);params.curves=Number(curves);
  if(!Number.isSafeInteger(params.b1)||params.b1<2||!Number.isSafeInteger(params.curves)||params.curves<0)throw Error('ECM B1需为至少2的安全整数，曲线数需为非负安全整数；参数未被舍入或提交。');
 }
 return {n:input.n,algorithm:input.method,workers:selected,seed:input.seed||'0',algorithm_params:params,limits:{seconds:wall,operations}};
}
function factorTiming(f,progress={}){
 const proving=f.primality==='unknown'&&progress.candidate===f.value&&['primality-test','prime-proof'].includes(progress.phase);
 const found=f.discovery_wall_seconds==null?'':`<small>${f.shared_discovery_timing?(f.discovery_scope?.startsWith('flint-batch')?'批量返回耗时（共享）':'本次拆分耗时（共享）'):'搜索耗时'}：${e(seconds(f.discovery_wall_seconds))}${f.discovery_elapsed_seconds!=null?` · 发现时点 ${e(seconds(f.discovery_elapsed_seconds))}`:''}</small>`;
 const proof=f.primality_cached?`复用已验证结果${f.cached_primality_wall_seconds!=null?`（原验证 ${seconds(f.cached_primality_wall_seconds)}）`:''}`:f.primality_wall_seconds==null?(proving?'验证中…':f.primality==='prime'?'已保留已证因子':'尚未验证'):`${seconds(f.primality_wall_seconds)}${f.primality_cached?'（复用本轮已验证结果）':''}`;
 return `${found}<small>素性验证：${e(proof)}${f.primality_attempt!=null?` · 第 ${e(Number(f.primality_attempt)+1)} 轮`:''}</small>${f.worker_verification_seconds!=null?`<small>独立复核：${e(seconds(f.worker_verification_seconds))}</small>`:''}`;
}
export function productDisplay(r,progress={}){
 const n=String(r.n??''),factors=Array.isArray(r.factors)?r.factors:[],remaining=Array.isArray(r.remaining)?r.remaining:[];
 let verified=false;
 try{let p=1n;for(const f of factors){const value=BigInt(f.value),exponent=Number(f.exponent);if(value<2n||!Number.isSafeInteger(exponent)||exponent<1)throw Error();p*=value**BigInt(exponent);}for(const x of remaining){if(BigInt(x)<1n)throw Error();p*=BigInt(x);}verified=p===BigInt(n);}catch{}
 const terms=[...factors.map(f=>`<span class="native-factor"><code>${e(f.value)}${Number(f.exponent)>1?`^${e(f.exponent)}`:''}</code><small class="factor-state ${e(f.primality)}">${e(proofLabels[f.primality]||proofLabels.unknown)}</small>${factorTiming(f,progress)}${f.primality!=='prime'&&f.value!==n?`<button class="text-button" type="button" data-test-factor="${e(f.value)}">填入N单独检验</button>`:''}</span>`),...remaining.map(x=>`<span class="native-factor"><code>${e(x)}</code><small>未分解余数</small></span>`)];
 return `${terms.length?`<div class="native-product">${terms.join('<span class="math-operator">×</span>')}<span class="math-operator">=</span><code class="native-product-n">${e(n)}</code></div>`:`<p><code>${e(n)}</code></p>`}<p class="${verified?'verified':'note'}">${verified?'✓ 独立BigInt乘积校验通过':'尚无完整乘积关系可供核对'}</p>`;
}
function primalityDisplay(r){
 const labels={prime:'已确定为素数',composite:'已确定为合数',probable:'可能素数','probable-prime':'可能素数','not-prime':'不是素数',unknown:'检验未完成',inconclusive:'检验未完成'};
 const decision=r.decision||r.primality||'unknown',evidence=r.certificate||r.evidence,witness=r.witness||r.evidence?.witness;
 const guarantees={'deterministic-aks':'完整通过AKS确定性步骤。','deterministic-pocklington':'Pocklington证书全部条件通过，结论确定。','deterministic-below-2^64':'小于2⁶⁴，固定底数覆盖该范围，结论确定。','seeded-probable-only':'只通过固定种子产生的有限轮Miller–Rabin检验；不是素数证明。',exact:'有严格的素性或合数依据。'};
 return `<h3>${e(labels[decision]||decision)}</h3><p><code>${e(r.n)}</code></p><p>${e(guarantees[r.guarantee]||r.guarantee||'按结果证据判断素性。')}</p>${evidence?`<details><summary>查看完整判定依据与证书</summary><pre>${e(JSON.stringify(evidence,null,2))}</pre></details>`:''}${witness?`<p>合数见证：<code>${e(witness)}</code></p>`:''}`;
}
function attemptsDisplay(job){
 if(!job.attempt_history?.length)return '';
 return `<details class="native-attempts"><summary>每轮算法、预算与计时（${job.attempt_history.length}轮）</summary><ol>${job.attempt_history.map(a=>{
  const config=a.configuration||{},limits=config.limits||{},timing=a.timing||{};
  return `<li><b>第 ${e(Number(a.attempt)+1)} 轮 · ${e(engineLabels[config.algorithm]||config.algorithm||job.algorithm)}</b><p>${e(config.workers??job.workers)} 核 · 时间预算 ${limits.seconds?e(seconds(limits.seconds)):'不限'} · 操作预算 ${limits.operations?number(limits.operations):'不限'} · ${e(stateLabels[a.status]||a.status||'')}</p><p>本轮耗时 ${e(seconds(timing.wall_seconds??a.wall_seconds))}${a.termination_reason?` · ${e(reasonLabels[a.termination_reason]||a.termination_reason)}`:''}</p>${timing.phase_times?`<pre>${e(JSON.stringify(timing.phase_times,null,2))}</pre>`:''}</li>`;
 }).join('')}</ol></details>`;
}
function historyDisplay(r){
 if(!r.factor_history?.length)return '';
 return `<details class="native-factor-history"><summary>逐因子发现与验证记录（${r.factor_history.length}条）</summary><ol>${r.factor_history.map(f=>`<li><code>${e(f.value??f.candidate??'')}</code><small>${e(proofLabels[f.primality||f.candidate_primality]||f.type||'发现记录')}</small>${factorTiming(f)}</li>`).join('')}</ol></details>`;
}
const GUEST_MAX_SECONDS=5,GUEST_MAX_OPERATIONS=500000;
export function bindNative({form,result,title,runButton,stopButton,onEngines,onJobSelected,onPrimeCandidate}){
 const panel=document.querySelector('#native-panel');
 panel.innerHTML=`<div class="native-status" role="status">${e(tr('服务器端原生计算','Server Native Engine'))}</div><div id="native-login-box"><p class="note">${e(isEn()?`Guests can click “Run” directly for a free small-budget native trial (up to ${GUEST_MAX_SECONDS}s, 1 core, ≤ 500 digits). Sign in below for multi-core and long-running jobs.`:`未登录访客可直接点击「运行实验」免费体验小预算原生计算（单次上限 ${GUEST_MAX_SECONDS} 秒、1 核、500 位以内）。如需多核与持续长任务，请点击下方登录。`)}</p><div class="actions"><button class="button secondary" type="button" id="native-toggle-login" aria-expanded="false">${e(tr('登录计算账号','Sign in to compute account'))}</button></div><form id="native-login-form" hidden><label>${e(tr('账号','Username'))}<input name="username" type="text" autocomplete="username" required></label><label>${e(tr('密码','Password'))}<input name="password" type="password" autocomplete="current-password" required></label><button class="button" type="submit">${e(tr('确认登录','Sign in'))}</button></form></div><div id="native-authorized" hidden><div class="native-controls"><label>${e(tr('计算核数','CPU Cores'))}<select id="native-workers"><option value="auto">${e(tr('自动使用可用逻辑核','Auto (available logical cores)'))}</option></select></label><button class="text-button" type="button" id="native-refresh">${e(tr('刷新任务','Refresh jobs'))}</button><button class="text-button" type="button" id="native-logout">${e(tr('退出计算账号','Sign out'))}</button></div><div id="native-ecm-parameters" hidden><label>ECM B1<input id="native-ecm-b1" type="text" inputmode="numeric" value="50000"></label><label>${e(tr('曲线数','Curves'))}<input id="native-ecm-curves" type="number" min="0" step="1" value="0"><small>${e(tr('0表示持续尝试不同曲线，直到找到因子或停止。','0 keeps trying curves until a factor is found or stopped.'))}</small></label></div><p class="quiet" id="native-capacity"></p><div id="native-jobs"></div></div><p class="note" id="native-message" hidden></p>`;
 const status=panel.querySelector('.native-status'),loginBox=panel.querySelector('#native-login-box'),authorized=panel.querySelector('#native-authorized'),message=panel.querySelector('#native-message');
 const state={active:false,disposed:false,authenticated:false,csrf:null,guestToken:null,currentJob:null,timer:null,cursor:0,events:[],pending:null,status:null,method:null,revision:0,busy:false,logDrained:false,renderKey:null,pollToken:null};
 const current=()=>state.active&&!state.disposed&&panel.isConnected;
 const showMessage=text=>{if(current()){message.textContent=text;message.hidden=!text;}};
 const invalidate=()=>{state.pending=null;};form.addEventListener('input',invalidate);panel.addEventListener('input',event=>{if(!event.target.closest('#native-login-form'))invalidate();});
 const inputs=()=>Object.fromEntries(new FormData(form));
 function options(input=inputs()){
  const registry=state.status?.supported_engines?.find(x=>x.id===input.method);
  return nativeOptions(input,{workers:panel.querySelector('#native-workers').value,b1:panel.querySelector('#native-ecm-b1').value,curves:panel.querySelector('#native-ecm-curves').value,operationBudgetSupported:registry?.operationBudgetSupported??registry?.operations_supported??['rho','aks','primality'].includes(input.method)});
 }
 async function request(path,opts={}){
  const headers={...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.method&&opts.method!=='GET'&&state.csrf?{'X-CSRF-Token':state.csrf}:{}),...(opts.headers||{})};
  const response=await fetch(API+path,{credentials:'same-origin',...opts,headers,cache:'no-store'});
  let body;try{body=await response.json();}catch{body={detail:`HTTP ${response.status}`};}
  if(!response.ok){const error=Error(typeof body.detail==='string'?body.detail:body.error||`请求未完成（HTTP ${response.status}）`);error.status=response.status;throw error;}
  return body;
 }
 function stopPolling(){clearTimeout(state.timer);state.timer=null;}
 function schedule(){stopPolling();if(current()&&(state.authenticated||state.guestToken)&&!state.busy&&(!state.currentJob||active(state.currentJob)||!state.logDrained))state.timer=setTimeout(poll,active(state.currentJob)?250:1000);}
 function buttons(){if(!current())return;runButton.disabled=state.busy;stopButton.disabled=state.busy||!active(state.currentJob);result.querySelector('#native-continue')?.toggleAttribute('disabled',state.busy);}
 function renderJob(job){
  if(!current()||!job)return;state.currentJob=job;buttons();
  const key=JSON.stringify([job,state.events.at(-1)?.cursor]);if(key===state.renderKey)return;state.renderKey=key;
  const opened=new Set([...result.querySelectorAll('details[open]')].map(x=>x.querySelector('summary')?.textContent));
  title.textContent=`${stateLabels[job.status]||job.status} · ${engineLabels[job.algorithm]||job.algorithm}`;
  const r=job.result||{},progress=job.progress||[...state.events].reverse().find(x=>x.phase)||{};
  let body=`<p class="quiet">${state.authenticated?'服务器端原生引擎':'访客小预算体验'} · ${e(engineLabels[job.algorithm]||job.algorithm)} · ${e(job.workers)} 核 · 第 ${e(Number(job.attempt||0)+1)} 轮</p>`;
  if(r.kind==='primality'||r.decision){body+=primalityDisplay({...r,n:r.n||job.n});if(r.factors?.length)body+=productDisplay({...r,n:r.n||job.n},progress);}
  else body+=productDisplay({...r,n:r.n||job.n},progress);
  if(active(job))body+=`<p>${e(phaseLabels[progress.phase]||progress.phase||stateLabels[job.status])}${progress.r||progress.candidateR?` · r=${e(progress.r||progress.candidateR)}`:''}${progress.targetA?` · ${number(progress.checkedA||progress.completed)}/${number(progress.targetA)}`:''}</p>`;
  const limits=job.limits||{};
  body+=`<p class="quiet">本轮时间预算：${limits.seconds?e(seconds(limits.seconds)):'不限'} · 操作预算：${limits.operations?number(limits.operations):'不限'}。关闭网页后服务器继续运行。</p>`;
  if(job.termination_reason)body+=`<p class="note">${e(reasonLabels[job.termination_reason]||job.termination_reason)}</p>`;
  if(r.stop_reason)body+=`<p class="note">${e(r.stop_reason)}</p>`;
  if(job.error)body+=`<p class="note">${e(typeof job.error==='string'?job.error:JSON.stringify(job.error))}</p>`;
  const wall=active(job)?progress.wall_seconds??progress.wallSeconds??r.wall_seconds:r.wall_seconds??r.wallSeconds;
  const used=active(job)?progress.operations_used??r.operations_used:r.operations_used;if(used!=null)body+=`<p class="quiet">已记录操作计数 ${number(used)}</p>`;
  if(wall!==undefined)body+=`<p class="quiet">本轮运行 ${e(seconds(wall))}${r.cpu_seconds!==undefined?` · CPU ${e(seconds(r.cpu_seconds))}`:''}</p>`;
  body+=historyDisplay(r)+attemptsDisplay(job);
  if(r.engine||r.versions)body+=`<details><summary>引擎、参数与复现信息</summary><pre>${e(JSON.stringify({engine:r.engine,versions:r.versions,workers:r.workers??r.workerCount,seed:job.seed,guarantee:r.guarantee,factorization_complete:r.factorization_complete,metrics:r.metrics,phase_times:r.phase_times,parameters:r.parameters||job.algorithm_params,parallelism:r.parallelism},null,2))}</pre></details>`;
  if(active(job)||incomplete(job))body+=`<div class="native-continue-controls"><button class="button secondary" type="button" id="native-continue">${active(job)?'停止并按当前设置继续':'按当前算法与预算继续'}</button><p class="quiet">保留已发现因子与原N；在左侧选择算法、核数、预算后继续。本轮搜索会重新开始。</p></div>`;
  body+=`<div class="actions"><a class="button secondary" href="${API}/jobs/${encodeURIComponent(job.id)}/download?format=json">下载完整结果</a><a class="text-link" href="${API}/jobs/${encodeURIComponent(job.id)}/download?format=ndjson">完整计算日志</a></div>`;
  if(state.events.length)body+=`<details><summary>最近进度记录（完整记录可下载）</summary><pre>${e(state.events.slice(-20).map(x=>JSON.stringify(x)).join('\n'))}</pre></details>`;
  result.innerHTML=body;result.querySelectorAll('details').forEach(x=>{if(opened.has(x.querySelector('summary')?.textContent))x.open=true;});
  result.querySelector('#native-continue')?.addEventListener('click',()=>continueJob());result.querySelectorAll('[data-test-factor]').forEach(button=>button.addEventListener('click',()=>{onPrimeCandidate?.(button.dataset.testFactor);showMessage('因子已填入整数N。运行实验可创建独立素性任务，原分解进度仍保留。');}));buttons();
 }
 function acceptJob(job){state.cursor=0;state.events=[];state.logDrained=false;state.renderKey=null;renderJob(job);}
 function selectConfiguration(job){
  onJobSelected?.(job);
  const workers=panel.querySelector('#native-workers');if([...workers.options].some(x=>x.value===String(job.workers)))workers.value=String(job.workers);
  if(job.algorithm==='ecm'){panel.querySelector('#native-ecm-b1').value=job.algorithm_params?.b1??50000;panel.querySelector('#native-ecm-curves').value=job.algorithm_params?.curves??0;}
 }
 async function refreshJobs(){
  const revision=state.revision,data=await request('/jobs');if(!current()||revision!==state.revision)return;
  const jobs=data.jobs||[];
  panel.querySelector('#native-jobs').innerHTML=`<h3>原生计算任务</h3>${jobs.length?`<ul class="native-job-list">${jobs.map(j=>`<li><button class="text-button" type="button" data-job="${e(j.id)}">${e(engineLabels[j.algorithm]||j.algorithm)} · ${e(String(j.n||'').length)}位十进制 · ${e(stateLabels[j.status]||j.status)} · ${e(j.created_at||'')}</button></li>`).join('')}</ul>`:'<p class="quiet">尚无原生任务。</p>'}`;
  panel.querySelectorAll('[data-job]').forEach(button=>button.addEventListener('click',async()=>{
   if(state.busy)return;const revision=++state.revision;stopPolling();state.currentJob=null;
   try{const data=await request(`/jobs/${encodeURIComponent(button.dataset.job)}`);if(!current()||revision!==state.revision)return;selectConfiguration(data.job);acceptJob(data.job);}
   catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{schedule();}
  }));
 }
 async function poll(){
  if(!current()||(!state.authenticated&&!state.guestToken)||state.busy)return;const revision=state.revision;if(state.pollToken?.revision===revision)return;const pollToken={revision};state.pollToken=pollToken;
  try{
   if(state.currentJob){
    const id=encodeURIComponent(state.currentJob.id),prefix=state.authenticated?'/jobs':'/guest/jobs',headers=state.authenticated?{}:{'X-Guest-Token':state.guestToken};
    const [detail,events]=await Promise.all([request(`${prefix}/${id}`,{headers}),request(`${prefix}/${id}/events?after=${state.cursor}`,{headers})]);
    if(!current()||revision!==state.revision||encodeURIComponent(state.currentJob?.id)!==id)return;
    state.logDrained=(events.events||[]).length<200;state.cursor=events.next_cursor??state.cursor;state.events.push(...(events.events||[]));if(state.events.length>100)state.events=state.events.slice(-100);renderJob(detail.job);if(!active(detail.job)&&state.authenticated)await refreshJobs();
   }else if(state.authenticated)await refreshJobs();
  }catch(error){if(current()&&revision===state.revision){if(error.status===401){state.authenticated=false;state.csrf=null;state.guestToken=null;loginBox.hidden=false;authorized.hidden=true;}showMessage(error.message);}}finally{if(state.pollToken===pollToken)state.pollToken=null;if(current()&&revision===state.revision)schedule();}
 }
 async function session(){
  if(location.hostname!=='int-fac.lookeng.cn'){loginBox.hidden=false;authorized.hidden=true;status.textContent=tr('服务器端原生计算部署在正式域名 int-fac.lookeng.cn；本地预览可直接切换「本机浏览器」运行。','Server native engines run on int-fac.lookeng.cn; in local preview, switch Execution to “Browser” to run locally.');return;}
  const revision=state.revision;status.textContent=tr('正在连接服务器端原生计算…','Connecting to server native engine…');
  try{
   const data=await request('/auth/session');if(!current()||revision!==state.revision)return;state.authenticated=Boolean(data.authenticated);state.csrf=data.csrf_token||null;loginBox.hidden=state.authenticated;authorized.hidden=!state.authenticated;
   if(!state.authenticated){status.textContent=isEn()?`Guest trial ready (≤ ${GUEST_MAX_SECONDS}s, 1 core); sign in for multi-core jobs.`:`访客小预算体验已就绪（单次 ≤ ${GUEST_MAX_SECONDS} 秒、1 核）；登录可解锁多核长任务。`;return;}
   const info=await request('/status');if(!current()||revision!==state.revision)return;state.status=info;status.textContent=isEn()?`Server native engine connected · ${info.cpu_count} logical cores`:`服务器端原生计算已连接 · ${info.cpu_count}个逻辑核`;
   const select=panel.querySelector('#native-workers'),selected=select.value;
   select.innerHTML=`<option value="auto">${e(tr('自动使用可用逻辑核','Auto (available logical cores)'))}</option>`+Array.from({length:info.cpu_count},(_,i)=>`<option value="${i+1}">${i+1} ${e(tr('核','cores'))}</option>`).join('');if([...select.options].some(x=>x.value===selected))select.value=selected;
   panel.querySelector('#native-capacity').textContent=tr('一次运行一个原生任务，其余任务排队。ρ以不同种子多进程搜索；实际CPU时间、搜索时间和素性验证时间分别记录。','One native job runs at a time; others queue. Pollard ρ runs multi-process with distinct seeds; CPU, search, and primality timings are recorded separately.');
   onEngines?.(info.supported_engines||[]);await refreshJobs();schedule();
  }catch(error){if(current()&&revision===state.revision){status.textContent=tr('原生计算未能连接','Could not connect to native engine');showMessage(error.message);}}
 }
 async function submit(input){
  if(!current()||state.busy)return;state.busy=true;buttons();showMessage('');let revision=state.revision;
  try{
   if(!state.authenticated){
    await session();if(!current()||revision!==state.revision)return;
    if(!state.authenticated){
     const raw=options({...input,mode:'bounded',seconds:String(Math.min(Number(input.seconds)||GUEST_MAX_SECONDS,GUEST_MAX_SECONDS)),budget:String(Math.min(Number(input.budget)||GUEST_MAX_OPERATIONS,GUEST_MAX_OPERATIONS))});
     raw.workers=1;raw.limits.seconds=Math.min(raw.limits.seconds||GUEST_MAX_SECONDS,GUEST_MAX_SECONDS);
     if(raw.limits.operations)raw.limits.operations=Math.min(raw.limits.operations,GUEST_MAX_OPERATIONS);
     revision=++state.revision;stopPolling();
     try{
      const response=await request('/guest/jobs',{method:'POST',body:JSON.stringify(raw)});
      if(!current()||revision!==state.revision)return;
      state.guestToken=response.guest_token||null;acceptJob(response.job);
      showMessage(`已按访客小预算（≤ ${GUEST_MAX_SECONDS} 秒、1 核）启动；登录后可解锁多核长任务。`);
      return;
     }catch(err){
      if(err.status===404){state.pending=input;const lf=panel.querySelector('#native-login-form');if(lf)lf.hidden=false;title.textContent='请登录或切换浏览器模式';result.textContent='服务器尚未启用访客接口；你可以在左侧点击「登录计算账号」登录，或将执行位置切到「本机浏览器」直接运行。';showMessage('请登录计算账号，或切换本机浏览器模式。');return;}
      throw err;
     }
    }
   }
   state.pending=null;state.guestToken=null;const payload=options(input);revision=++state.revision;stopPolling();
   const response=await request('/jobs',{method:'POST',body:JSON.stringify(payload)});if(!current()||revision!==state.revision)return;acceptJob(response.job);await refreshJobs();
  }catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{state.busy=false;buttons();schedule();}
 }
 async function cancel(){
  if(!state.currentJob||state.busy)return;state.busy=true;const revision=++state.revision;stopPolling();buttons();
  try{const prefix=state.authenticated?'/jobs':'/guest/jobs',headers=state.authenticated?{}:{'X-Guest-Token':state.guestToken};const response=await request(`${prefix}/${encodeURIComponent(state.currentJob.id)}/cancel`,{method:'POST',body:'{}',headers});if(!current()||revision!==state.revision)return;renderJob(response.job);if(state.authenticated)await refreshJobs();}
  catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{state.busy=false;buttons();schedule();}
 }
 async function continueJob(){
  if(!state.currentJob||state.busy)return;if(!form.reportValidity())return;const job=state.currentJob;let payload;
  try{payload=options();if(['aks','primality','pocklington'].includes(payload.algorithm)&&[...(job.result?.factors||[]).map(f=>f.value),...(job.result?.remaining||[])].some(v=>BigInt(v)<BigInt(job.n)))throw Error('已有因子分区。分解续算请选择ρ、ECM或FLINT；单个因子可填入N创建独立素性检验，原进度仍保留。');if(payload.n.replace(/^0+(?=\d)/,'')!==job.n.replace(/^0+(?=\d)/,''))throw Error('原N已经改动。继续仅处理当前任务的原数；请点击运行实验为新整数创建任务。');delete payload.n;}catch(error){showMessage(error.message);return;}
  state.busy=true;const revision=++state.revision;stopPolling();buttons();showMessage('');
  try{
   if(active(job)){
    const stopped=await request(`/jobs/${encodeURIComponent(job.id)}/cancel`,{method:'POST',body:'{}'});if(!current()||revision!==state.revision)return;renderJob(stopped.job);
    if(active(stopped.job))throw Error('任务仍在停止中，尚未启动下一轮。');
   }
   const response=await request(`/jobs/${encodeURIComponent(job.id)}/resume`,{method:'POST',body:JSON.stringify(payload)});if(!current()||revision!==state.revision)return;acceptJob(response.job);await refreshJobs();
  }catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{state.busy=false;buttons();schedule();}
 }
 panel.querySelector('#native-toggle-login')?.addEventListener('click',ev=>{const lf=panel.querySelector('#native-login-form');if(!lf)return;lf.hidden=!lf.hidden;ev.currentTarget.setAttribute('aria-expanded',String(!lf.hidden));if(!lf.hidden)lf.querySelector('input')?.focus();});
 panel.querySelector('#native-login-form').addEventListener('submit',async event=>{
  event.preventDefault();if(state.busy)return;const login=event.currentTarget;state.busy=true;buttons();showMessage('');const revision=state.revision;
  try{await request('/auth/login',{method:'POST',body:JSON.stringify({username:login.elements.username.value,password:login.elements.password.value,next:'/'})});login.elements.password.value='';if(!current()||revision!==state.revision)return;await session();}
  catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{login.elements.password.value='';state.busy=false;buttons();schedule();}
  if(current()&&revision===state.revision&&state.authenticated&&state.pending){const input=state.pending;state.pending=null;await submit(input);}
 });
 panel.querySelector('#native-refresh').addEventListener('click',()=>refreshJobs().catch(error=>showMessage(error.message)));
 panel.querySelector('#native-logout').addEventListener('click',async()=>{
  if(state.busy)return;state.busy=true;const revision=++state.revision;stopPolling();buttons();
  try{await request('/auth/logout',{method:'POST',body:'{}'});if(!current()||revision!==state.revision)return;state.authenticated=false;state.csrf=null;state.pending=null;state.currentJob=null;await session();}
  catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{state.busy=false;buttons();schedule();}
 });
 return {
  activate(){state.revision++;state.active=true;panel.hidden=false;session();},
  deactivate(){state.revision++;state.pending=null;state.active=false;panel.hidden=true;stopPolling();},
  methodChanged(method){if(state.method!==method)state.pending=null;state.method=method;panel.querySelector('#native-ecm-parameters').hidden=method!=='ecm';},
  submit,cancel,
  dispose(){state.revision++;state.disposed=true;state.active=false;stopPolling();}
 };
}
export const nativeEngineLabels=engineLabels;

export const challenge2018={"n": "298777079680636209728926753957151534560921684339894725163656346441015377896041311169310959917171700706622085676826928556518363105076218043402519861108884785655277921109447616047979259115290265284384151036883100749922693173993355808366922676333229835998998497712492287847117477480037575980851247778265980034106283555720558204023500207676048578837876927418180945214920194972851554780233917446851793705191199191708506603506807978474027", "source": "https://github.com/ismdeep/cmsecc-problems/blob/main/2018/problem-02/%E6%95%B0%E6%8D%AE%E6%96%87%E4%BB%B6.txt", "digits": 432, "bits": 1434, "sourceSha256": "3dbefc67822f91a49627ec80a4d84f641d3e8aff37d88548d656ec771682337e"};
