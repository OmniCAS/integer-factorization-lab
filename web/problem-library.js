import {escapeHTML as e,routeURL,filterCompetitions,searchMatch} from './lib.js';
import {tr,isEn} from './i18n.js';
// The random view of the problem bank; passed on so that app.js has one door to the library.
export {randomProblemsHTML,bindRandomProblems} from './problem-gen.js';

export const lifecycleLabels={active:'官方标示进行中',upcoming:'尚未开始',ended:'本届已结束',standing:'常设练习／挑战',research:'科研协作',archived:'历史赛题',unverified:'状态待确认'};
export const taskModelLabels={general:'单个整数分解',structured:'结构／附加条件',primality:'素性验证'};
export const runLabels={'not-run':'尚未实测',partial:'已有部分实测',complete:'本站已完成实测'};
const methods={rho:'Pollard ρ',flint:'FLINT自动分解',ecm:'GMP-ECM',fermat:'Fermat',primality:'Miller–Rabin',aks:'AKS',pocklington:'Pocklington'};
export function instanceTitle(x){
 if(!isEn())return x.title;
 const m=String(x.title||'').match(/^2016题三：Frame(\d+(?:\/Frame\d+)?)的RSA模数$/);
 if(m)return `CMSECC 2016 Problem 3: Frame ${m[1]} RSA Modulus`;
 const map={
  'nsucrypto-2016-nsucoin-factor':'NSUCRYPTO 2016 — Nsucoin RSA Factoring Step',
  'rsa-100-historical':'RSA-100 · Historical Solved Benchmark',
  'rsa-129-predecessor':'RSA-129 · 1977 Predecessor (Informal RSA Challenge)',
  'cmsecc-2016-03-worked-example-1':'CMSECC 2016 Problem 3: Worked Positive Control 1',
  'cmsecc-2016-03-worked-example-2':'CMSECC 2016 Problem 3: Worked Positive Control 2',
  'cmsecc-2018-02-remainder327':'CMSECC 2018 Problem 2 · 327-Digit Cofactor (After 7 Factors)',
  'cmsecc-2018-02-original':'CMSECC 2018 Problem 2: Original 432-Digit Integer',
 };
 return map[x.id]||x.title;
}
const a=(href,label,cls='')=>`<a class="${cls}" href="${e(href)}">${label}</a>`;
const external=(url,label)=>`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ↗</a>`;
const tag=(text,kind='')=>`<span class="tag ${kind}">${e(text)}</span>`;
export const problemInstances=(library,id)=>(library?.instances||[]).filter(x=>x.competitionId===id);
export function lifecycleFor(record,library){
 const priorities=['active','upcoming','ended','standing','research','archived','unverified'];
 const events=(library?.currentEvents||[]).filter(x=>x.competitionIds?.includes(record.id));
 if(events.length)return [...events].sort((x,y)=>priorities.indexOf(x.state)-priorities.indexOf(y.state))[0];
 return {state:record.year&&record.year<Number(library?.checkedAt?.slice(0,4)||2026)?'archived':'unverified',checkedAt:null};
}
export function filterProblemRecords(records,p,library){
 const base=new URLSearchParams(p);base.delete('q');
 return filterCompetitions(records,base).filter(x=>{
  const instances=problemInstances(library,x.id);
  const matching=instances.filter(n=>(!p.get('model')||n.taskModel===p.get('model'))&&(!p.get('run')||n.runStatus===p.get('run')));
  return (searchMatch(x,p.get('q'))||matching.some(n=>searchMatch(n,p.get('q'))))&&(!p.get('state')||lifecycleStatesFor(x,library).includes(p.get('state')))&&(!p.get('ready')||instances.length>0)&&(!(p.get('model')||p.get('run'))||matching.length>0);
 });
}
export function filterProblemInstances(records,p,library){
 // Text and instance-specific conditions must apply to the same numeric instance.
 const base=new URLSearchParams(p);for(const key of ['q','model','run'])base.delete(key);
 const ids=new Set(filterProblemRecords(records,base,library).map(x=>x.id));
 const parents=new Map(records.map(x=>[x.id,{title:x.title,series:x.series,year:x.year}]));
 return (library?.instances||[]).filter(x=>ids.has(x.competitionId)&&searchMatch({instance:x,parent:parents.get(x.competitionId)},p.get('q'))&&(!p.get('model')||x.taskModel===p.get('model'))&&(!p.get('run')||x.runStatus===p.get('run')));
}
export function instanceRoute(instance){return routeURL('/lab',{instance:instance.id,execution:instance.labMethod==='fermat'?'browser':'recall',method:instance.labMethod||'flint'});}
export function lifecycleStatesFor(record,library){const states=(library?.currentEvents||[]).filter(x=>x.competitionIds?.includes(record.id)).map(x=>x.state);return [...new Set(states.length?states:[lifecycleFor(record,library).state])];}
export function renderLifecycleTag(record,library){return lifecycleStatesFor(record,library).map(state=>tag(lifecycleLabels[state]||'状态待确认',state)).join('');}
export function renderCurrentEvents(library){
 if(!library)return '';
 const events=library.currentEvents||[],featured=events.filter(x=>['active','upcoming'].includes(x.state)),other=events.filter(x=>!featured.includes(x));
 const cards=items=>`<div class="current-event-list">${items.map(x=>`<article class="current-event"><div class="tag-row">${tag(lifecycleLabels[x.state]||'状态待确认',x.state)}</div><h3>${e(x.title)}</h3><p>${e(x.summary)}</p>${x.schedule?`<p class="quiet">${e(x.schedule)}</p>`:''}${x.submissionNote?`<p class="quiet">${e(x.submissionNote)}</p>`:''}<div class="source-links">${(x.sources||[]).slice(0,3).map(s=>external(s.url,s.label||'官方出处')).join(' ')}</div></article>`).join('')}</div>`;
 return `<section class="problem-current"><div class="section-title"><div><p class="eyebrow">赛事与挑战动态</p><h2>哪些仍在进行？</h2></div><span class="quiet">核查 ${e(library.checkedAt)}</span></div><p>限时比赛、常设练习与科研目标分别标记。下面是核查时的官方公开状态；未登录测试的报名或提交入口会保留说明。</p>${cards(featured)}${other.length?`<details class="other-current-events"><summary>查看已结束赛事、常设挑战及其他已核入口（${other.length}项）</summary>${cards(other)}</details>`:''}</section>`;
}
export function renderCoverage(library){
 if(!library?.coverage?.length)return '';
 return `<details class="problem-coverage"><summary>历年题目覆盖与缺口</summary><p>数量是本站已经登记或核查的范围，不代表所有密码竞赛的完整题库。未拿到原题和附件的条目保留缺口。${a('resources/content/problem-library.json','下载题库索引与数学输入 JSON ↓','text-link')}</p><div class="table-scroll" tabindex="0"><table><thead><tr><th>系列／年份</th><th>本站登记</th><th>本次核查与缺口</th><th>原题入口</th></tr></thead><tbody>${library.coverage.map(x=>`<tr><td>${e(x.series)} ${e(x.year||'代表选题')}</td><td>${e(x.indexedProblems)} 条${x.verifiedProblems!=null?`<small>完整题面已核 ${e(x.verifiedProblems)} 条</small>`:''}</td><td>${e(x.summary)}</td><td>${(x.sources||[]).map(s=>external(s.url||s,s.label||'题目目录')).join(' ')}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function instanceCard(x){
 const goal={factorize:'验证数值分解', 'find-factor':'寻找非平凡因子',primality:'检验素性'}[x.goal]||'数值实验';
 return `<article class="problem-instance" id="instance-${e(x.id)}"><div class="tag-row">${tag(taskModelLabels[x.taskModel]||'条件待核')}${tag(runLabels[x.runStatus]||'尚未实测',x.runStatus)}</div><h3>${e(x.title)}</h3><p class="instance-size">${e(x.decimalDigits)}位十进制 · ${e(x.bitLength)}bit · ${e(goal)}</p><p>${e(x.structure)}</p><p class="quiet">本页验证范围：${e(x.labScope)}</p><p class="quiet">可选择对照：${(x.algorithms||[]).map(id=>e(methods[id]||id)).join(' / ')||'在实验页选择方法'}；载入不会自动运行。</p><details><summary>完整整数、输入校验与来源</summary><code class="problem-integer">${e(x.n)}</code><p>整数文本SHA-256：<code class="problem-hash">${e(x.inputSha256)}</code></p><p>${external(x.source.url,({'official':'官方公开数据','project-experiment':'本项目实测数据','third-party-mirror':'公开题目镜像','organizer-mail-mirror-derived-product':'管理员邮件镜像／因子乘积构造','organizer-mail-mirror':'管理员原邮件镜像'})[x.source.kind]||'公开数据来源')} · 核查 ${e(x.source.checkedAt)}</p>${x.source.documentSha256?`<p class="quiet">来源文件SHA-256：<code class="problem-hash">${e(x.source.documentSha256)}</code></p>`:''}</details>${x.extraParameters?`<details><summary>题目附加数学参数（当前实验不自动使用）</summary><pre class="problem-extra-parameters">${e(JSON.stringify(x.extraParameters,null,2))}</pre></details>`:''}${x.notes?.length?`<ul class="instance-notes">${x.notes.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`:''}${x.referenceFactors?.length?`<details><summary>参考分解（载入时不传给算法）</summary><p class="problem-reference">${x.referenceFactors.map(f=>e(f)).join(' × ')}</p><p class="quiet">参考答案核验与从头搜索是不同操作；不会据此把尚未实测的算法标成已完成。</p></details>`:''}<div class="actions">${a(instanceRoute(x),'载入实验，选择算法 →','button secondary')}${a(routeURL(`/competition/${x.competitionId}`),'题面与完整条件','text-link')}${x.exampleId?a(routeURL(`/read/${x.exampleId}`),'查看已有实测过程','text-link'):''}</div></article>`;
}
export function renderProblemInstances(instances,{title='可载入的整数实例'}={}){
 return `<section class="numeric-problems"><h2>${e(title)}</h2><p class="quiet">实例按实际位数排列，便于浏览；位数不是难度排序。只载入核对过的完整数学输入，不执行题目附件。原题涉及解密、签名、额外泄漏或交互时，数值分解只验证其中一个环节。</p>${instances.length?`<div class="numeric-problem-list">${instances.map(instanceCard).join('')}</div>`:'<p>本条尚无已核对且可直接载入的整数。可先查看原题与附件入口，按题目条件准备输入。</p>'}</section>`;
}
export function renderLabProblemNotice(instance){
 if(!instance)return '';
 return `<aside class="lab-problem-notice"><b>${e(instanceTitle(instance))}</b>${isEn()?'':`<p>${e(instance.structure)}</p>`}<p class="quiet">${isEn()?`Loaded verified ${instance.decimalDigits}-digit (${instance.bitLength}-bit) integer N only; reference factors are never passed to the solver. Adjust algorithm or budget below and click Run.`:`${e(instance.labScope)}。当前仅载入N；参考因子不会传给算法。可在下方更换算法与预算，点击运行才开始。`}</p>${a(routeURL(`/competition/${instance.competitionId}`),tr('返回题面与输入条件 →','Back to problem statement & conditions →'),'text-link')}</aside>`;
}

export function renderProblemResources(library,id){
 const entry=library?.problemResources?.find(x=>x.competitionId===id);if(!entry?.resources?.length)return '';
 return `<section class="problem-resources"><h2>原题与附件入口</h2>${entry.summary?`<p>${e(entry.summary)}</p>`:''}<ul>${entry.resources.map(r=>`<li>${external(r.url,r.label||({statement:'原题',data:'题目数据',solution:'公开解答',source:'生成器／源码'}[r.kind]||'公开资料'))}${r.checkedAt?`<small>核查 ${e(r.checkedAt)}</small>`:''}</li>`).join('')}</ul><p class="quiet">资料通过原来源读取；本站不执行附件，也未据此提交比赛答案。</p></section>`;
}

export function renderLabInstancePicker(library,selected=''){
 return `<div class="lab-instance-picker"><label>${e(tr('从题库选择实例','Select a problem instance'))}<select id="lab-problem-instance" aria-label="${e(tr('从题库选择实例','Select a problem instance'))}"><option value="">${e(tr('选择一个已核对的数学输入','Choose a verified integer input'))}</option>${(library?.instances||[]).map(x=>`<option value="${e(x.id)}"${x.id===selected?' selected':''}>${e(instanceTitle(x))} · ${e(x.decimalDigits)}${isEn()?' digits':'位'}</option>`).join('')}</select></label><button class="button secondary" type="button" id="lab-load-instance">${e(tr('载入所选整数','Load selected integer'))}</button><small>${e(tr('只更新整数与题目说明，保留当前算法和计算设置，不自动运行。','Updates N and notes only without auto-running.'))}${a('#/competitions?view=inputs',tr('浏览可载入题库 →','Browse problem library →'),'text-link')}</small></div>`;
}

export function renderProblemStatus(library,id){
 const events=(library?.currentEvents||[]).filter(x=>x.competitionIds?.includes(id));if(!events.length)return '';
 return `<section class="detail-section problem-status-note"><h2>本次状态核查 · ${e(library.checkedAt)}</h2>${events.map(x=>`<div>${tag(lifecycleLabels[x.state],x.state)}<p>${e(x.summary)}</p>${x.schedule?`<p>${e(x.schedule)}</p>`:''}${x.submissionNote?`<p class="quiet">${e(x.submissionNote)}</p>`:''}<div class="source-links">${x.sources.slice(0,2).map(s=>external(s.url,s.label||'原始出处')).join(' ')}</div></div>`).join('')}</section>`;
}
