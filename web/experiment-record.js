import {escapeHTML as e} from './lib.js';

const finiteTime=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
export function recordDuration(value){
 if(!finiteTime(value))return '未记录';
 if(value>0&&value<.001)return `${Number((value*1e6).toPrecision(4))} 微秒`;
 const seconds=`${value.toLocaleString('zh-CN',{maximumFractionDigits:3})} 秒`;
 if(value<60)return seconds;
 const hours=Math.floor(value/3600),minutes=Math.floor(value%3600/60),rest=(value%60).toFixed(1);
 return `${hours?`${hours}小时 `:''}${minutes}分 ${rest}秒（${seconds}）`;
}
function date(value){
 if(!value||!Number.isFinite(Date.parse(value)))return '未记录';
 return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value));
}
const lines=(items,cls='')=>items?.length?`<ul class="${cls}">${items.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:'';
const row=(label,value)=>`<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`;
const json=value=>e(JSON.stringify(value,null,2));
const kindLabels={preparation:'准备与核对',benchmark:'对照实验',search:'因子搜索',validation:'独立核验',control:'正控与入口验证',integration:'网页交互验证',cleanup:'停止与清理',observation:'受控观察'};

function stepMarkup(step,index){
 const input=step.input||{},result=step.result||{},stop=step.stop||{},cleanup=step.cleanup||{};
 const inputValue=input.value||input.n;
 const inputDescription=[input.summary,input.decimalDigits?`${input.decimalDigits}位十进制`:'',input.bitLength?`${input.bitLength}bit`:''].filter(Boolean).join('；');
 const outputDetails=Object.fromEntries(Object.entries(result).filter(([key])=>!['summary','status'].includes(key)));
 return `<li class="process-step" data-process-step="${e(step.id)}"><details${index===0?' open':''}><summary><span class="process-order">${String(index+1).padStart(2,'0')}</span><span class="process-step-heading"><b>${e(step.title)}</b><small>${e(step.algorithm||kindLabels[step.kind]||'实验操作')} · 墙钟 ${e(recordDuration(step.wallSeconds))}</small><span>${e(result.summary||'详见本步操作记录')}</span></span></summary><div class="process-step-body">
 <dl class="process-facts">${row('输入与位数',inputDescription||'见操作说明')}${input.preprocessing?row('本步前处理',input.preprocessing):''}${row('起点（北京时间）',date(step.startedAt))}${row('终点（北京时间）',date(step.endedAt))}${row('本步墙钟',recordDuration(step.wallSeconds))}${row('本步CPU',recordDuration(step.cpuSeconds))}${step.timestampEvidence?row('计时依据',step.timestampEvidence):''}</dl>
 ${inputValue?`<details class="process-input"><summary>查看本步完整整数</summary><code>${e(inputValue)}</code></details>`:''}
 <h4>实际做了什么</h4>${lines(step.operations)}
 ${Object.keys(outputDetails).length?`<details><summary>本步结果详情（完整数值）</summary><pre>${json(outputDetails)}</pre></details>`:''}
 ${step.parameters&&Object.keys(step.parameters).length?`<details><summary>算法与运行参数</summary><pre>${json(step.parameters)}</pre></details>`:''}
 ${step.wallScope?`<p class="quiet">计时范围：${e(step.wallScope)}</p>`:''}
 ${step.stop?`<p><b>结束／中断：</b>${e(stop.summary||stop.reason||'见本步说明')}${stop.observationWindowSeconds!=null?`；设置的观察窗口 ${e(recordDuration(stop.observationWindowSeconds))}`:''}</p>`:''}
 ${step.cleanup?`<p><b>清理：</b>${e(cleanup.summary||(cleanup.verified===true?'已核验本组计算进程退出':cleanup.verified===false?'未核验':'没有单独记录'))}</p>`:''}
 ${lines(step.qualifications,'process-qualifications')}
 ${step.evidence?.length?`<details class="process-evidence"><summary>记录依据与校验摘要</summary><ul>${step.evidence.map(x=>`<li>${e(x.label||x.id||'测量记录')}${x.sha256?`<code>SHA-256 ${e(x.sha256)}</code>`:''}</li>`).join('')}</ul></details>`:''}
 </div></details></li>`;
}

const scopeLabels={freshOriginal:'从432位原数开始',preprocessed405Comparison:'405位余数独立对照',preprocessed351Extension:'351位余数追加观察'};
export function selectCurves(curves,{scope='',result='all'}={}){
 return curves.filter(c=>(!scope||c.scope===scope)&&(result==='all'||(result==='found'?c.verifiedProperDivisors?.length>0:result==='cancelled'?Boolean(c.cancelledReason):!c.verifiedProperDivisors?.length&&!c.cancelledReason)));
}
function curveStatus(c){return c.verifiedProperDivisors?.length?(c.cancelledReason?'有合法因子及取消记录':'发现合法因子'):c.cancelledReason?'有取消记录':'未返回合法因子';}
function curveGroup(c){
 const match=c.stage.match(/split-?(\d+)$/);
 return `${scopeLabels[c.scope]||'曲线观察'}${match?` · 第${Number(match[1])+1}段`:''}`;
}
function curveRows(curves,offset){return curves.map((c,i)=>`<tr><td>${offset+i+1}</td><td>${e(curveGroup(c))}<small>B1 ${e(c.requestedB1)} · sigma ${e(c.sigma)}</small></td><td>${e(recordDuration(c.wallSeconds))}<small>CPU ${e(recordDuration(c.cpuSeconds))}</small></td><td>${e(curveStatus(c))}${(c.verifiedProperDivisors||[]).map(f=>`<code>${e(f)}</code>`).join('')}<details><summary>本曲线的完整记录</summary><p>输入：${e(c.input?.length||'未记录')}位</p><code class="curve-input">${e(c.input||'未记录')}</code><p>实际参数：${c.actualParameters?.length?e(c.actualParameters.map(p=>`B1=${p.b1}, B2=${p.b2}, sigma=${p.sigma}, 多项式=${p.polynomial}`).join('；')):'未输出完整参数，未补造默认值'}</p><p>返回码 ${e(c.returnCode??'未记录')}${c.cancelledReason?`；取消原因 ${e(c.cancelledReason)}`:''}</p>${c.stepCpuMilliseconds?.length?`<p>阶段CPU：${e(c.stepCpuMilliseconds.map(p=>`阶段${p.step} ${p.milliseconds}毫秒`).join('；'))}</p>`:''}${c.rawObservationSha256?`<p>原始观察SHA-256：<code>${e(c.rawObservationSha256)}</code></p>`:''}</details></td></tr>`).join('');}

function curveSection(curves){
 if(!curves.length)return '';
 return `<details class="process-curves"><summary>逐条查看全部 ${curves.length} 条 ECM 曲线记录</summary><p>每条记录保留完整输入、实际参数、墙钟、CPU、因子、取消状态及原始观察校验摘要。分页仅用于阅读，全部记录均可查看或下载。同一曲线可同时有因子与取消记录，筛选计数不可直接相加。</p><div class="process-curve-filters"><label>观察组<select data-curve-scope><option value="">全部观察组</option>${Object.entries(scopeLabels).map(([v,label])=>`<option value="${v}">${e(label)}</option>`).join('')}</select></label><label>结果<select data-curve-result><option value="all">全部结果</option><option value="found">发现合法因子</option><option value="cancelled">含取消记录</option><option value="none">未发现且无取消记录</option></select></label></div><p data-curve-count role="status">共 ${curves.length} 条 · 第1–${Math.min(25,curves.length)}条</p><div class="table-scroll" tabindex="0"><table class="process-curve-table"><thead><tr><th>序号</th><th>观察组与参数</th><th>耗时</th><th>结果与详情</th></tr></thead><tbody data-curve-rows>${curveRows(curves.slice(0,25),0)}</tbody></table></div><div class="actions process-curve-pages"><button type="button" class="button secondary" data-curve-prev disabled>上一页</button><button type="button" class="button secondary" data-curve-next${curves.length<=25?' disabled':''}>下一页</button></div></details>`;
}

export function renderExperimentRecord(example){
 const process=example?.process;if(!process)return '';
 const total=process.total||{},steps=process.steps||[];
 const span=finiteTime(total.recordedSpanSeconds)?recordDuration(total.recordedSpanSeconds):'未记录完整边界';
 const scopes=process.measuredScopes||[];
 return `<div class="experiment-process" data-experiment-process><p class="process-intro">按保留下来的实验记录整理实际操作。展开每一步，可查看输入、算法参数、做法、结果、耗时以及停止原因。</p>
 <div class="process-overview"><div><small>全程连续总用时</small><b>${e(finiteTime(total.elapsedSeconds)?recordDuration(total.elapsedSeconds):'未完整记录')}</b><p>${e(total.summary||'准备、等待与并行阶段没有统一连续计时，不能把各组时间直接相加。')}</p></div><div><small>有据的记录时间跨度</small><b>${e(span)}</b><p>${e(date(total.recordedStart))} → ${e(date(total.recordedEnd))}<br>北京时间；跨度含间隔，不等于计算用时。</p></div><div><small>本次操作过程</small><b>${steps.length} 个步骤</b><p>探索、对照、搜索、证明、未完成尝试及回收按记录保留。</p></div></div>
 ${lines(process.clockPolicy,'process-clock-policy')}
 ${scopes.length?`<details class="process-time-ledger" open><summary>各组实际用时账目</summary><p>下列各组按原计时范围分别记录；组内子步骤已经包含在组时间中。没有据此计算一个覆盖全程的合计值。</p><div class="table-scroll" tabindex="0"><table><thead><tr><th>测量范围</th><th>墙钟</th><th>CPU</th><th>包含范围与关系</th></tr></thead><tbody>${scopes.map(x=>`<tr><td>${e(x.label)}</td><td>${e(recordDuration(x.wallSeconds))}</td><td>${e(recordDuration(x.cpuSeconds))}</td><td>${e(Array.isArray(x.includes)?x.includes.join('；'):x.includes||'')}${x.overlapNote?`<small>${e(x.overlapNote)}</small>`:''}</td></tr>`).join('')}</tbody></table></div></details>`:''}
 <ol class="process-steps">${steps.map(stepMarkup).join('')}</ol>
 ${lines(process.limitations,'process-qualifications')}
 ${curveSection(example.ecm?.curveObservations||[])}
 </div>`;
}

export function bindExperimentRecord(root,example){
 const container=root?.querySelector('[data-experiment-process]');if(!container)return;
 const scope=container.querySelector('[data-curve-scope]'),result=container.querySelector('[data-curve-result]');
 if(!scope||!result)return;
 let page=0;const size=25,curves=example.ecm?.curveObservations||[];
 const previous=container.querySelector('[data-curve-prev]'),next=container.querySelector('[data-curve-next]');
 function draw(){
  const items=selectCurves(curves,{scope:scope.value,result:result.value});
  page=Math.min(page,Math.max(0,Math.ceil(items.length/size)-1));const offset=page*size;
  container.querySelector('[data-curve-rows]').innerHTML=curveRows(items.slice(offset,offset+size),offset);
  container.querySelector('[data-curve-count]').textContent=`共 ${items.length} 条${items.length?` · 第${offset+1}–${Math.min(offset+size,items.length)}条`:''}`;
  previous.disabled=page===0;next.disabled=offset+size>=items.length;
 }
 for(const select of [scope,result])select.addEventListener('change',()=>{page=0;draw();});
 previous.addEventListener('click',()=>{if(page>0){page--;draw();}});
 next.addEventListener('click',()=>{page++;draw();});
}
