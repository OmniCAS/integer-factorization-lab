import {escapeHTML as e} from './lib.js';

const API='/api/native';
const engineLabels={flint:'FLINT原生自动分解',rho:'Pollard ρ · 多进程',ecm:'GMP-ECM · 多曲线',aks:'AKS · FLINT多进程',primality:'Miller–Rabin · 原生',pocklington:'Pocklington · 证书证明'};
const stateLabels={queued:'排队中',running:'计算中',interrupted:'运行已中断',complete:'已完成',partial:'部分完成',cancelled:'已停止',error:'运行失败'};
const phaseLabels={starting:'准备计算',trial:'试除',rho:'Pollard ρ搜索',ecm:'ECM曲线搜索',factorization:'原生分解',flint:'FLINT原生分解','perfect-power':'完全幂检查',order:'寻找阶参数',gcd:'gcd检查',polynomial:'多项式同余',primality:'素性检验',certificate:'验证证书','factor-n-minus-one':'分解N−1',done:'已完成'};
const number=s=>Number(s||0).toLocaleString('zh-CN');
function productDisplay(r){
 const n=String(r.n??'');
 const factors=Array.isArray(r.factors)?r.factors:[],remaining=Array.isArray(r.remaining)?r.remaining:[];
 let verified=false;
 try{let p=1n;for(const f of factors){const value=BigInt(f.value);const exponent=Number(f.exponent);if(value<2n||!Number.isSafeInteger(exponent)||exponent<1)throw Error();p*=value**BigInt(exponent);}for(const x of remaining){if(BigInt(x)<1n)throw Error();p*=BigInt(x);}verified=p===BigInt(n);}catch{}
 const terms=[...factors.map(f=>`<span class="native-factor"><code>${e(f.value)}${Number(f.exponent)>1?`^${e(f.exponent)}`:''}</code><small>${e(({prime:'已证明素数',probable:'可能素数',unknown:'素性未确认'})[f.primality]||'素性未确认')}</small></span>`),...remaining.map(x=>`<span class="native-factor"><code>${e(x)}</code><small>未分解余数</small></span>`)];
 return `${terms.length?`<div class="native-product">${terms.join('<span class="math-operator">×</span>')}<span class="math-operator">=</span><code class="native-product-n">${e(n)}</code></div>`:`<p><code>${e(n)}</code></p>`}<p class="${verified?'verified':'note'}">${verified?'✓ 独立BigInt乘积校验通过':'尚无完整乘积关系可供核对'}</p>`;
}
function primalityDisplay(r){
 const labels={prime:'已确定为素数',composite:'已确定为合数',probable:'可能素数','probable-prime':'可能素数','not-prime':'不是素数',unknown:'检验未完成',inconclusive:'检验未完成'};
 const decision=r.decision||r.primality||'unknown',evidence=r.certificate||r.evidence,witness=r.witness||r.evidence?.witness;
 const guarantees={'deterministic-aks':'完整通过AKS确定性步骤。','deterministic-pocklington':'Pocklington证书全部条件通过，结论确定。','deterministic-below-2^64':'小于2⁶⁴，固定底数覆盖该范围，结论确定。','seeded-probable-only':'只通过固定种子产生的有限轮Miller–Rabin检验；不是素数证明。',exact:'有严格的素性或合数依据。'};
 return `<h3>${e(labels[decision]||decision)}</h3><p><code>${e(r.n)}</code></p><p>${e(guarantees[r.guarantee]||r.guarantee||'按结果证据判断素性。')}</p>${evidence?`<details><summary>查看完整判定依据与证书</summary><pre>${e(JSON.stringify(evidence,null,2))}</pre></details>`:''}${witness?`<p>合数见证：<code>${e(witness)}</code></p>`:''}`;
}
export function bindNative({form,result,title,runButton,stopButton,onEngines}){
 const panel=document.querySelector('#native-panel');
 panel.innerHTML=`<div class="native-status" role="status">Recall原生计算</div><div id="native-login-box" hidden><p>原生长任务使用现有网站账号登录，作业仅本人可见。</p><form id="native-login-form"><label>账号<input name="username" type="text" autocomplete="username" required></label><label>密码<input name="password" type="password" autocomplete="current-password" required></label><button class="button" type="submit">登录原生计算</button></form></div><div id="native-authorized" hidden><div class="native-controls"><label>计算核数<select id="native-workers"><option value="auto">自动使用可用逻辑核</option></select></label><button class="text-button" type="button" id="native-refresh">刷新任务</button><button class="text-button" type="button" id="native-logout">退出计算账号</button></div><div id="native-ecm-parameters" hidden><label>ECM B1<input id="native-ecm-b1" type="text" inputmode="numeric" value="50000"></label><label>曲线数<input id="native-ecm-curves" type="number" min="0" step="1" value="0"><small>0表示持续尝试不同曲线，直到找到因子或停止。</small></label></div><p class="quiet" id="native-capacity"></p><div id="native-jobs"></div></div><p class="note" id="native-message" hidden></p>`;
 const status=panel.querySelector('.native-status'),loginBox=panel.querySelector('#native-login-box'),authorized=panel.querySelector('#native-authorized'),message=panel.querySelector('#native-message');
 const state={active:false,disposed:false,authenticated:false,csrf:null,currentJob:null,timer:null,cursor:0,events:[],pending:null,status:null,method:null,revision:0,submitting:false,logDrained:false,renderKey:null};
 form.addEventListener('input',()=>{state.pending=null;});
 const showMessage=text=>{message.textContent=text;message.hidden=!text;};
 async function request(path,options={}){
  const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.method&&options.method!=='GET'&&state.csrf?{'X-CSRF-Token':state.csrf}:{}),...(options.headers||{})};
  const response=await fetch(API+path,{credentials:'same-origin',...options,headers,cache:'no-store'});
  let body;try{body=await response.json();}catch{body={detail:`HTTP ${response.status}`};}
  if(!response.ok){const error=Error(typeof body.detail==='string'?body.detail:body.error||`请求未完成（HTTP ${response.status}）`);error.status=response.status;throw error;}
  return body;
 }
 const current=()=>state.active&&!state.disposed&&panel.isConnected;
 function schedule(){clearTimeout(state.timer);if(current()&&state.authenticated&&(!state.currentJob||['queued','running'].includes(state.currentJob.status)||!state.logDrained))state.timer=setTimeout(poll,1000);}
 function stopPolling(){clearTimeout(state.timer);state.timer=null;}
 function renderJob(job){
  if(!current()||!job)return;const key=JSON.stringify([job,state.events.at(-1)?.cursor]);state.currentJob=job;if(key===state.renderKey)return;state.renderKey=key;const opened=new Set([...result.querySelectorAll('details[open]')].map(x=>x.querySelector('summary')?.textContent));title.textContent=`${stateLabels[job.status]||job.status} · ${engineLabels[job.algorithm]||job.algorithm}`;
  stopButton.disabled=!['queued','running'].includes(job.status);runButton.disabled=false;
  const r=job.result||{},progress=job.progress||state.events.at(-1)||{};
  let body=`<p class="quiet">Recall原生引擎 · ${e(engineLabels[job.algorithm]||job.algorithm)} · 请求 ${e(job.workers)} 核</p>`;
  if(r.kind==='primality'||r.decision){body+=primalityDisplay({...r,n:r.n||job.n});if(r.factors?.length)body+=productDisplay({...r,n:r.n||job.n});}
  else if(r.kind==='factorization'||Array.isArray(r.factors))body+=productDisplay({...r,n:r.n||job.n});
  else body+=`<p><code>${e(job.n)}</code></p>`;
  if(['queued','running'].includes(job.status))body+=`<p>${e(phaseLabels[progress.phase]||progress.phase||stateLabels[job.status])}${progress.r||progress.candidateR?` · r=${e(progress.r||progress.candidateR)}`:''}${progress.targetA?` · ${number(progress.checkedA||progress.completed)}/${number(progress.targetA)}`:''}</p><p class="quiet">不设算法步数或时间上限；可以停止，关闭网页不会终止服务器作业。</p>`;
  if(r.stop_reason)body+=`<p class="note">${e(r.stop_reason)}</p>`;
  if(job.error)body+=`<p class="note">${e(typeof job.error==='string'?job.error:JSON.stringify(job.error))}</p>`;
  const wall=r.wall_seconds??r.wallSeconds??progress.wallSeconds??progress.elapsed??progress.elapsedSeconds;
  if(wall!==undefined)body+=`<p class="quiet">运行时间 ${e(Number(wall).toFixed(3))} 秒${r.cpu_seconds!==undefined?` · CPU ${e(Number(r.cpu_seconds).toFixed(3))} 秒`:''}</p>`;
  if(r.engine||r.versions)body+=`<details><summary>引擎、参数与复现信息</summary><pre>${e(JSON.stringify({engine:r.engine,versions:r.versions,workers:r.workers??r.workerCount,seed:job.seed,guarantee:r.guarantee,factorization_complete:r.factorization_complete,metrics:r.metrics,parameters:r.parameters||job.algorithm_params,parallelism:r.parallelism},null,2))}</pre></details>`;
  body+=`<div class="actions"><a class="button secondary" href="${API}/jobs/${encodeURIComponent(job.id)}/download?format=json">下载完整结果</a><a class="text-link" href="${API}/jobs/${encodeURIComponent(job.id)}/download?format=ndjson">完整计算日志</a>${['interrupted','partial','cancelled','error'].includes(job.status)&&(r.remaining?.length||r.factors?.some(f=>f.primality!=='prime'))?'<button class="button secondary" type="button" id="native-resume">继续未完成部分</button>':''}</div>`;
  if(state.events.length)body+=`<details><summary>最近进度记录（完整记录可下载）</summary><pre>${e(state.events.slice(-20).map(x=>JSON.stringify(x)).join('\n'))}</pre></details>`;
  result.innerHTML=body;result.querySelectorAll('details').forEach(x=>{if(opened.has(x.querySelector('summary')?.textContent))x.open=true;});
  result.querySelector('#native-resume')?.addEventListener('click',async()=>{const revision=++state.revision;stopPolling();try{const next=await request(`/jobs/${encodeURIComponent(job.id)}/resume`,{method:'POST',body:'{}'});if(!current()||revision!==state.revision)return;state.cursor=0;state.events=[];state.logDrained=false;state.renderKey=null;renderJob(next.job);schedule();await refreshJobs();}catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{if(current()&&revision===state.revision)schedule();}});
 }
 async function refreshJobs(){
  const revision=state.revision,data=await request('/jobs');if(!current()||revision!==state.revision)return;
  const jobs=data.jobs||[];
  panel.querySelector('#native-jobs').innerHTML=`<h3>原生计算任务</h3>${jobs.length?`<ul class="native-job-list">${jobs.map(j=>`<li><button class="text-button" type="button" data-job="${e(j.id)}">${e(engineLabels[j.algorithm]||j.algorithm)} · ${e(String(j.n||'').length)}位十进制 · ${e(stateLabels[j.status]||j.status)} · ${e(j.created_at||'')}</button></li>`).join('')}</ul>`:'<p class="quiet">尚无原生任务。</p>'}`;
  panel.querySelectorAll('[data-job]').forEach(button=>button.addEventListener('click',async()=>{const revision=++state.revision;stopPolling();state.currentJob=null;try{const data=await request(`/jobs/${encodeURIComponent(button.dataset.job)}`);if(!current()||revision!==state.revision)return;state.cursor=0;state.events=[];state.logDrained=false;state.renderKey=null;renderJob(data.job);schedule();}catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{if(current()&&revision===state.revision)schedule();}}));
 }
 async function poll(){
  if(!current()||!state.authenticated)return;const revision=state.revision;
  try{if(state.currentJob){const id=encodeURIComponent(state.currentJob.id),[detail,events]=await Promise.all([request(`/jobs/${id}`),request(`/jobs/${id}/events?after=${state.cursor}`)]);if(!current()||revision!==state.revision||encodeURIComponent(state.currentJob?.id)!==id)return;state.logDrained=(events.events||[]).length<200;state.cursor=events.next_cursor??state.cursor;state.events.push(...(events.events||[]));if(state.events.length>100)state.events=state.events.slice(-100);renderJob(detail.job);if(!['queued','running'].includes(detail.job.status))await refreshJobs();}else await refreshJobs();}catch(error){if(current()&&revision===state.revision){if(error.status===401){state.authenticated=false;state.csrf=null;loginBox.hidden=false;authorized.hidden=true;}showMessage(error.message);}}finally{schedule();}
 }
 async function session(){
  if(location.hostname!=='int-fac.lookeng.cn'){status.textContent='原生计算使用正式域名 int-fac.lookeng.cn；当前别名仍可运行浏览器算法。';showMessage('请在正式域名的同一实验页使用原生计算。');return;}
  const revision=state.revision;status.textContent='正在连接Recall原生计算…';
  try{const data=await request('/auth/session');if(!current()||revision!==state.revision)return;state.authenticated=Boolean(data.authenticated);state.csrf=data.csrf_token||null;loginBox.hidden=state.authenticated;authorized.hidden=!state.authenticated;
   if(!state.authenticated){status.textContent='登录后可使用Recall原生引擎与持久长任务。';return;}
   const info=await request('/status');if(!current()||revision!==state.revision)return;state.status=info;
   status.textContent=`原生计算已连接 · ${info.cpu_count}个逻辑核`;
   const select=panel.querySelector('#native-workers'),selected=select.value;
   select.innerHTML='<option value="auto">自动使用可用逻辑核</option>'+Array.from({length:info.cpu_count},(_,i)=>`<option value="${i+1}">${i+1} 核</option>`).join('');if([...select.options].some(x=>x.value===selected))select.value=selected;
   panel.querySelector('#native-capacity').textContent='一次运行一个原生任务，其余任务排队。不设算法步数与时间上限；不同引擎按自身并行能力使用所选核数，实测CPU时间与墙钟时间保存在结果中。';
   onEngines?.(info.supported_engines||[]);await refreshJobs();schedule();
  }catch(error){status.textContent='原生计算未能连接';showMessage(error.message);}
 }
 panel.querySelector('#native-login-form').addEventListener('submit',async event=>{event.preventDefault();const login=event.currentTarget;showMessage('');try{await request('/auth/login',{method:'POST',body:JSON.stringify({username:login.elements.username.value,password:login.elements.password.value,next:'/'})});login.elements.password.value='';await session();if(state.authenticated&&state.pending){const input=state.pending;state.pending=null;await submit(input);}}catch(error){login.elements.password.value='';showMessage(error.message);}});
 panel.querySelector('#native-refresh').addEventListener('click',()=>refreshJobs().catch(error=>showMessage(error.message)));
 panel.querySelector('#native-logout').addEventListener('click',async()=>{try{await request('/auth/logout',{method:'POST',body:'{}'});state.authenticated=false;state.csrf=null;state.currentJob=null;stopPolling();await session();}catch(error){showMessage(error.message);}});
 async function submit(input){
  if(!current()||state.submitting)return;showMessage('');
  if(!state.authenticated){state.pending=input;await session();if(!state.authenticated){loginBox.hidden=false;title.textContent='登录后开始原生计算';result.textContent='输入全文已保留，登录后提交原生长任务。';showMessage('请先登录，随后开始这次原生计算。');return;}}
  if(state.submitting)return;state.pending=null;const params={};if(input.method==='ecm'){params.b1=Number(panel.querySelector('#native-ecm-b1').value);params.curves=Number(panel.querySelector('#native-ecm-curves').value);if(!Number.isSafeInteger(params.b1)||params.b1<2||!Number.isSafeInteger(params.curves)||params.curves<0){showMessage('ECM B1需为至少2的安全整数，曲线数需为非负安全整数；参数未被舍入或提交。');return;}}
  const revision=++state.revision;stopPolling();state.submitting=true;runButton.disabled=true;
  try{const response=await request('/jobs',{method:'POST',body:JSON.stringify({n:input.n,algorithm:input.method,workers:panel.querySelector('#native-workers').value==='auto'?'auto':Number(panel.querySelector('#native-workers').value),seed:input.seed||'0',algorithm_params:params})});if(!current()||revision!==state.revision)return;state.cursor=0;state.events=[];state.logDrained=false;state.renderKey=null;renderJob(response.job);await refreshJobs();schedule();}catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{state.submitting=false;if(current()&&revision===state.revision)runButton.disabled=false;}
 }
 return {
  activate(){state.revision++;state.active=true;panel.hidden=false;session();},
  deactivate(){state.revision++;state.pending=null;state.active=false;panel.hidden=true;stopPolling();},
  methodChanged(method){if(state.method!==method)state.pending=null;state.method=method;panel.querySelector('#native-ecm-parameters').hidden=method!=='ecm';},
  submit,
  async cancel(){if(!state.currentJob)return;const revision=++state.revision;stopPolling();try{const response=await request(`/jobs/${encodeURIComponent(state.currentJob.id)}/cancel`,{method:'POST',body:'{}'});if(!current()||revision!==state.revision)return;renderJob(response.job);await refreshJobs();schedule();}catch(error){if(current()&&revision===state.revision)showMessage(error.message);}finally{if(current()&&revision===state.revision)schedule();}},
  dispose(){state.revision++;state.disposed=true;state.active=false;stopPolling();}
 };
}
export const nativeEngineLabels=engineLabels;
