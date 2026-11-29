import {lifecycleLabels,taskModelLabels,runLabels,problemInstances,filterProblemRecords,filterProblemInstances,renderLifecycleTag,renderCurrentEvents,renderCoverage,renderProblemInstances,renderProblemResources,renderLabProblemNotice,renderLabInstancePicker,renderProblemStatus} from './problem-library.js';
import {renderExperimentRecord,bindExperimentRecord} from './experiment-record.js';
import {bindNative,nativeEngineLabels,challenge2018} from './native.js';
import {escapeHTML as e,routeURL,parseRoute,searchMatch,relationship,relationshipLabels,evidenceTags,evidenceLabels,sourceState,sourceStateLabels,filterCompetitions,filterSources,verifiedSplit} from './lib.js';
const main=document.querySelector('#main');
let data,activeWorker,lastHash,pendingFilterTimer,labClock,labRunStarted,lastProgress,activeNativeView;
const url=routeURL;
const link=(href,label,cls='')=>`<a class="${cls}" href="${e(href)}">${label}</a>`;
const ext=(href,label)=>`<a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(label)} <span aria-hidden="true">↗</span></a>`;
const field=(label,value)=>`<div><dt>${e(label)}</dt><dd>${e(value||'未另行标注')}</dd></div>`;
function splitAnswer(n,divisor){
 const split=verifiedSplit(n,divisor);
 if(!split)return '<p class="note">因子未通过精确整除与乘积校验，未展示分解式。</p>';
 const large=Math.max(split.factor.length,split.cofactor.length)>32;
 return `<div class="factor-answer${large?' long':''}"><strong>${e(split.factor)}</strong><span>×</span><strong>${e(split.cofactor)}</strong><span>=</span><b>${e(split.n)}</b></div><p class="verified">✓ 精确乘积校验通过</p><p>本次完成一次拆分，未宣称两个因子都是素数。</p>`;
}
const tag=(label,kind='')=>`<span class="tag ${kind}">${e(label)}</span>`;
const algTags=a=>evidenceTags(a).map(x=>tag(evidenceLabels[x],x)).join('');
const unique=values=>[...new Set(values.filter(x=>x!==null&&x!==undefined&&x!==''))].sort((a,b)=>String(a).localeCompare(String(b),'zh'));
const options=(values,selected,first='全部')=>`<option value="">${e(first)}</option>`+values.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${e(v)}" ${String(v)===String(selected)?'selected':''}>${e(t)}</option>`;}).join('');
function heading(kicker,title,desc=''){return `<div class="page-heading"><p class="eyebrow">${e(kicker)}</p><h1>${e(title)}</h1>${desc?`<p class="lead">${e(desc)}</p>`:''}</div>`;}
function sourceLinks(item){return `<div class="source-links">${(item.sources||[]).map((s,i)=>ext(s,`原始来源 ${i+1}`)).join(' ')} ${item.sourceIds?.length?link(url('/sources',{q:item.sourceIds[0]}),'来源核验状态','text-link'):''}</div>`;}
function coverageFor(id){return data.implementationCoverage?.rows?.find(x=>x.id===id);}
function comparisonArticle(){return data.articles?.find(x=>x.id==='benchmark-2018-comparison');}
function comparisonLink(cls='text-link'){return comparisonArticle()?link('#/read/benchmark-2018-comparison','2018原题统一对比 →',cls):'';}
function comparisonFeature(){const combined=data.benchmarkComparison?.combinedProgress;return comparisonArticle()?`<section class="callout"><p class="eyebrow">同一个输入，分开记账</p><h2>2018原题统一对比</h2><p>查看各方法的实际后端、输入条件、预算、分解进展和耗时。未运行、缺少条件与预算内未完成分别记录。</p>${combined?`<p>新一轮跨方法事后合并可确认 ${e(combined.factors.length)} 个不同素因子，剩余 ${e(combined.residual_digits)} 位合数。这是独立运行结束后的算术合并，没有组合实测耗时。</p>`:''}${comparisonLink('button secondary')}</section>`:'';}
function practiceArticle(){return data.practiceCatalog&&data.articles?.find(article=>article.id==='algorithm-practices');}
function practiceFor(id){return practiceArticle()&&data.practiceCatalog.methods.find(method=>method.id===id);}
function practiceLink(id,cls='text-link'){
 const method=practiceFor(id);return method?link(url('/read/algorithm-practices',{section:`s-${id}`}),method.status==='scoped-practice-verified'?'查看代码、样例与实际结果 →':'查看未复现原因与来源 →',cls):'';
}
function practiceFeature(){
 if(!practiceArticle())return '';
 const methods=data.practiceCatalog.methods,verified=methods.filter(method=>method.status==='scoped-practice-verified').length;
 return `<section class="callout" data-practice-catalog><p class="eyebrow">代码、条件、实际效果</p><h2>每种方法的实践，做到哪一步？</h2><p>${e(methods.length)} 种方法逐项登记；${e(verified)} 种已有范围明确的验证实践，${e(methods.length-verified)} 种仍保留未复现原因。查看实际源码、样例输入、精确输出、验证与复跑命令。</p><p class="quiet">小数格恢复、量子经典模拟和成熟后端小例各有边界，不表示已经完成2018原题或复现论文的全部能力。</p>${link('#/read/algorithm-practices','阅读逐方法实践与缺口 →','button secondary')}</section>`;
}
function practiceSection(a){
 const method=practiceFor(a.id);if(!method)return '';
 const verified=method.status==='scoped-practice-verified';
 return `<section class="detail-section" data-algorithm-practice="${e(a.id)}"><h2>实际实践与效果</h2><div class="tag-row">${tag(verified?'已有范围明确的验证实践':'尚未复现',verified?'measured':'unavailable')}</div><p>${e(method.scope)}</p><dl class="facts">${field('通过独立验证的案例',String(method.completedCaseCount))}${field('对2018原题的适用性',coverageFor(a.id)?.applicabilityLabel||method.originalInputApplicability)}</dl>${method.gap?`<h3>尚待补充</h3><p class="note">${e(method.gap)}</p>`:''}<div class="actions">${practiceLink(a.id,'button secondary')}</div><p class="quiet">实践核查 ${e(data.practiceCatalog.observedAt)}；文献快照 ${e(data.manifest.checkedAt)}。阅读结果和复跑说明不会启动计算。</p></section>`;
}
function browserMethodLink(a){const method={'pollard-rho':'rho','fermat':'fermat','pollard-p-minus-1':'pminus1','trial-division':'trial'}[a.id];return method?link(url('/lab',{method}),'在浏览器中试一次','text-link'):'';}
function implementationSection(a){
 const coverage=coverageFor(a.id);
 if(!coverage)return `<section class="detail-section"><h2>实现与继续阅读</h2><p>${e(a.implementationScope)}</p><div class="actions">${a.implementation?link(url('/code',{path:a.implementation}),'阅读并下载教学源码 →','button'):link('#/read/mature-tools','成熟工具入口 →','button')}${browserMethodLink(a)}</div></section>`;
 const routes=coverage.routes.map(route=>{
  const title=route.path&&data.code.includes(route.path)?link(url('/code',{path:route.path}),e(route.label),'text-link'):route.url?ext(route.url,route.label):e(route.label);
  return `<li>${title}${route.path?` <code>${e(route.path)}</code>`:''}<p class="quiet">${e(route.state)}</p></li>`;
 }).join('');
 const tests=(coverage.validationFiles||[]).filter(file=>data.code.includes(file)).map(file=>link(url('/code',{path:file}),`查看测试 ${e(file)}`,'text-link')).join(' ');
 return `<section class="detail-section" data-implementation-coverage="${e(a.id)}"><h2>实际实现与原题适用性</h2><div class="tag-row">${tag(coverage.implementationLabel)}${tag(coverage.applicabilityLabel)}</div><h3>实现与来源入口</h3><ul>${routes}</ul>${coverage.integrationNote?`<p class="note">${e(coverage.integrationNote)}</p>`:''}<h3>必需的输入</h3><ul>${coverage.requiredInputs.map(value=>`<li>${e(value)}</li>`).join('')}</ul><p class="note">${e(coverage.reason)}</p><h3>小例与验证范围</h3><p>${e(coverage.validationCase.description)}</p>${tests?`<div class="source-links">${tests}</div>`:''}<p class="quiet">实现盘点 ${e(data.implementationCoverage.reviewedAt)}；科学文献快照 ${e(data.implementationCoverage.researchCheckedAt)}。源码存在、工具已构建、小例通过与原题实测是不同状态。</p><div class="actions">${link('#/read/implementation-coverage','31种方法覆盖总表 →','button secondary')}${comparisonLink()}${link('#/read/mature-tools','成熟工具说明','text-link')}${link('#/read/mechanisms','机制与成本','text-link')}${browserMethodLink(a)}</div></section>`;
}
function empty(route){return `<div class="empty"><h2>没有匹配的记录</h2><p>试试更短的关键词，或清除部分筛选条件。</p>${link(url(route),'清空筛选','button secondary')}</div>`;}
function pager(total,p,size,route){const pages=Math.ceil(total/size);if(pages<2)return '';return `<nav class="pager" aria-label="分页"><span>第 ${p} / ${pages} 页</span>${p>1?link(url(route,{...Object.fromEntries(parseRoute(location.hash).params),page:p-1}),'上一页','button secondary'):''}${p<pages?link(url(route,{...Object.fromEntries(parseRoute(location.hash).params),page:p+1}),'下一页','button secondary'):''}</nav>`;}
function articleList(items=data.manifest.reports){return `<div class="reading-list">${items.map((r,i)=>link(url(`/read/${r.id}`),`<span class="row-number">${String(i+1).padStart(2,'0')}</span><span><b>${e(r.title)}</b><small>${e(r.summary)}</small></span><span aria-hidden="true">↗</span>`,'reading-row')).join('')}</div>`;}
function workedExample(){return data.workedExamples?.find(x=>x.id==='cmsecc-2018-02');}
function exampleActions(x){return `<div class="actions example-actions">${link(url('/lab',{example:x.id,part:'original',execution:'recall',method:'ecm'}),'载入432位原数','button secondary')}${link(url('/lab',{example:x.id,part:'remaining',execution:'recall',method:'ecm'}),'载入历史327位余数','button secondary')}<a class="text-link" href="resources/content/data/cmsecc-2018-02.json" download>下载历史实测数据 JSON ↓</a>${comparisonLink()}</div><p class="quiet example-hint">载入后可在同一实验页切换算法和设置；点击运行才开始计算。327位余数来自历史单路线记录；实测记录不代表下一次运行耗时。</p>`;}
function exampleFeature(){const x=workedExample();return x?`<section class="callout worked-example"><p class="eyebrow">历史单路线记录 · 2018 problem-02</p><h2>432位整数，一条分解路径的完整过程</h2><p>这份历史记录严格证明7个素因子，留下327位合数。查看该次完整操作过程、每轮算法与参数、用时账目，以及ρ、ECM和离线SIQS的实际结果。</p>${link('#/read/cmsecc-2018-02','查看历史实测与时间 →','button secondary')}${comparisonLink()}</section>`:'';}
function home(){return `<section class="hero"><div><p class="eyebrow">OmniCAS / Research handbook 01</p><h1>从一个整数，<br>走进算法的内部。</h1><p class="hero-lead">为什么有些大数很容易分解，另一些很难？沿着输入结构、计算机制与证据，读懂整数分解，也亲手运行一个小实验。</p><div class="actions">${link('#/algorithms','选择一种方法 →','button')}${link('#/lab','打开整数实验','button secondary')}</div><p class="quiet">成熟算法、特殊条件与新理论分开比较。</p></div><figure class="number-figure"><figcaption><span>一条可复算的路径</span><b>1649</b></figcaption><div class="relation-pair"><span>41² − N = 32</span><span>43² − N = 200</span></div><div class="diagram-arrow">相乘，指数奇偶相消 ↓</div><div class="relation-result">114² ≡ 80² <small>(mod 1649)</small></div><div class="diagram-arrow">求最大公因数 ↓</div><div class="split-result"><span>gcd(114 − 80, 1649) =</span><strong>17</strong><small>1649 = 17 × 97</small></div><p>关系 → GF(2) 依赖 → 平方同余 → 因子</p></figure></section>
${handbookFeature()}
<section class="section"><div class="section-title"><div><p class="eyebrow">从原理走向证据</p><h2>实现与实验，各有入口</h2></div></div><div class="evidence-hub">${exampleFeature()}${comparisonFeature()}${practiceFeature()}</div></section>
<section class="section"><div class="section-title"><div><p class="eyebrow">从问题出发</p><h2>先看结构，再选算法</h2></div>${link('#/read/mechanisms','读机制与成本 →','text-link')}</div><div class="method-map">${[
['01','有小因子','ρ / p±1 / ECM','代价主要随未知因子增长。','pollard-rho'],
['02','一般大合数','QS / GNFS','关系收集、过滤、矩阵与平方根。','gnfs'],
['03','带结构与泄露','Fermat / 小根 / gcd','额外条件是能力的一部分。','fermat'],
['04','研究边界','新理论 / 量子 / AI','分清证明、估计与实际实验。','cogentic-randomized']
].map(([n,t,a,d,id])=>link(url(`/algorithm/${id}`),`<span class="row-number">${n}</span><h3>${t}</h3><b>${a}</b><p>${d}</p><span class="map-arrow">查看条件 ↗</span>`,'map-cell')).join('')}</div></section>
<section class="section home-reading"><div><p class="eyebrow">按主题组织的研究手册</p><h2>不只记住名字，<br>也看清结论的边界。</h2><p>独立原理页解释每种方法，专题文章连接复杂度、竞赛、AI与研究路线。每篇保留出处、核查时间及尚未完成的验证。</p><div class="count-strip"><span><b>${guides().length}</b>原理页面</span><span><b>${data.competitions.length}</b>题源记录</span><span><b>${data.sources.length}</b>来源登记</span></div><div class="actions">${link('#/read','选择一个阅读主题 →','text-link')}</div></div>${articleList(data.manifest.reports.slice(0,6))}</section>
<section class="callout"><p class="eyebrow">从可验证的地方开始</p><h2>找到因子容易核对，证明算法更快则需要另一套证据。</h2><p>浏览历年题目与当前挑战，载入已核整数比较算法。原题、完整输入、特殊条件和实测进度分开标注。</p><div class="actions">${link('#/competitions','浏览竞赛与挑战 →','button secondary')}${link('#/read/polynomial-entrypoints','探索研究入口 →','text-link')}</div></section>`;}
const guideKinds={decision:'素性判定',factoring:'整数分解',structured:'条件分解／密钥恢复',message:'消息恢复',theory:'理论与研究',quantum:'量子算法'};
function guides(){return data.guides||[];}
function chapterFor(id){return data.handbook?.chapters.find(c=>c.id===id);}
function guideFor(id){return guides().find(g=>g.id===id);}
function workbookLink(cls='button secondary'){return `<a class="${cls}" href="resources/algorithm-handbook.xlsx" download="整数算法原理手册.xlsx">下载 Excel · 每算法一张表 ↓</a>`;}
function chapterCards(){return `<div class="chapter-grid">${(data.handbook?.chapters||[]).map(chapter=>{
 const items=guides().filter(g=>g.chapter===chapter.id);
 return link(url('/algorithms',{chapter:chapter.id}),`<span class="chapter-number">${e(chapter.number)}</span><span class="chapter-count">${items.length} 篇</span><h3>${e(chapter.title)}</h3><p>${e(chapter.question)}</p><small>${e(chapter.description)}</small>`,'chapter-card');
 }).join('')}</div>`;}
function handbookFeature(){return `<section class="section handbook-feature"><div class="section-title"><div><p class="eyebrow">按主题进入 · 逐算法理解</p><h2>一本可以跳着读的算法目录册</h2></div>${link('#/contents','打开全站目录 →','text-link')}</div><p class="section-intro">${guides().length} 个独立原理页：先看它解决什么问题，再进入数学关系、执行步骤、小例和实现。素性判定与整数分解分别成章。</p>${chapterCards()}<div class="actions">${link('#/algorithms','浏览所有算法原理 →','button')}${workbookLink()}</div></section>`;}
function readingGroups(){return (data.handbook?.readingGroups||[]).map(group=>({ ...group,articles:group.articleIds.map(id=>data.articles.find(a=>a.id===id)).filter(Boolean)}));}
function contents(p=new URLSearchParams()){
 return heading('全站目录册','从问题进入，从目录返回','算法原理、实际代码、实验数据、题源与研究报告各有入口；不需要从第一篇一直往后读。')+
 `<nav class="directory-jumps" aria-label="目录分区">${[['methods','算法原理'],['reading','专题阅读'],['tools','实验与资料']].map(([id,label])=>link(url('/contents',{section:id}),label)).join('')}</nav>`+
 `<section id="methods" class="section"><div class="section-title"><h2>算法原理 · ${guides().length} 个独立页面</h2>${workbookLink('text-link')}</div><div class="definition-panel"><div><h3>素性判定</h3><p>回答N是不是素数。合数见证可能不包含因子；概率检验通过也未必是素数证明。</p></div><div><h3>一次拆分</h3><p>找到1 &lt; d &lt; N且d整除N。d或N/d仍可能是合数，需要继续分解和证素。</p></div><div><h3>完整素因数与指数</h3><p>写成N = ∏ pᵢ^eᵢ，精确核对乘积，并证明每个pᵢ为素数。完全幂检查N=aᵏ只是预处理。</p></div></div>${chapterCards()}<div class="chapter-register">${(data.handbook?.chapters||[]).map(c=>`<section><h3>${e(c.number)} / ${e(c.title)}</h3><ul>${guides().filter(g=>g.chapter===c.id).map(g=>`<li>${link(url(`/algorithm/${g.id}`),e(g.title))}<small>${e(guideKinds[g.kind])}</small></li>`).join('')}</ul></section>`).join('')}</div></section>`+
 `<section id="reading" class="section"><h2>专题阅读 · ${data.articles.length} 篇</h2><div class="reading-topic-grid">${readingGroups().map(g=>`<section class="reading-topic"><h3>${e(g.title)}</h3><p>${e(g.description)}</p>${articleList(g.articles)}</section>`).join('')}</div></section>`+
 `<section id="tools" class="section"><h2>实验与资料入口</h2><div class="task-grid">${[['#/lab','整数实验','输入整数，明确选择算法、执行位置和预算。'],['#/read/algorithm-practices','逐算法实践','查看已验证的实际案例、复跑命令和未复现缺口。'],['#/read/benchmark-2018-comparison','2018原题对照','同一原数的独立运行、素性验证和真实时间账目。'],['#/competitions','竞赛题库','按年份、赛事、输入条件与题源就绪状态寻找问题。'],['#/sources','来源登记','追溯原始出处与核查状态。'],['#/code','源码阅读器','阅读和下载本站自有算法、验证及适配代码。']].map(([href,title,desc])=>link(href,`<h3>${title}</h3><p>${desc}</p>`,'task-card')).join('')}</div></section>`;
}
function algorithms(p){
 const chapter=p.get('chapter'),family=p.get('family'),ev=p.get('evidence'),kind=p.get('kind');
 const items=guides().filter(g=>{
  const a=data.algorithms.find(a=>a.id===g.id);
  return searchMatch({guide:g,method:a},p.get('q'))&&(!chapter||g.chapter===chapter)&&(!kind||g.kind===kind)&&(!family||a?.family===family)&&(!ev||(a?evidenceTags(a).includes(ev):ev==='decision'));
 });
 const chapters=(data.handbook?.chapters||[]).filter(c=>items.some(g=>g.chapter===c.id));
 return heading('算法原理目录','先找到问题，再选择方法','每个算法独立讲解直觉、公式、步骤、小例、正确性和边界。输入长度统一按 log₂ N 理解。')+
 `<div class="handbook-toolbar">${link('#/contents','← 全站目录册','text-link')}${workbookLink('text-link')}</div><nav class="chapter-tabs" aria-label="算法章节">${link('#/algorithms','全部章节',!chapter?'current':'')}${(data.handbook?.chapters||[]).map(c=>link(url('/algorithms',{chapter:c.id}),`${e(c.number)} ${e(c.title)}`,chapter===c.id?'current':'')).join('')}</nav>`+
 `<form class="filters" data-filter="/algorithms">${chapter?`<input type="hidden" name="chapter" value="${e(chapter)}">`:''}<label class="search-field">搜索原理与方法<input name="q" type="search" value="${e(p.get('q')||'')}" placeholder="如 光滑、合数见证、平方同余、小根"></label><label>解决的问题<select name="kind">${options(Object.entries(guideKinds),kind)}</select></label><label>证据类型<select name="evidence">${options([['decision','素性检验与证书'],...Object.entries(evidenceLabels)],ev)}</select></label>${family?`<input type="hidden" name="family" value="${e(family)}">`:''}<button class="button" type="submit">检索</button>${link('#/algorithms','清空','text-link')}</form><p class="result-count" role="status">${items.length} 个原理页 · ${chapters.length} 个章节</p>`+
 (items.length?chapters.map(c=>`<section class="catalog-chapter" id="chapter-${e(c.id)}"><div class="chapter-heading"><span>${e(c.number)}</span><div><h2>${e(c.title)}</h2><p>${e(c.question)}</p></div></div><div class="guide-card-grid">${items.filter(g=>g.chapter===c.id).map(g=>{
  const a=data.algorithms.find(a=>a.id===g.id),practice=practiceFor(g.id);
  return link(url(`/algorithm/${g.id}`),`<div class="tag-row">${tag(guideKinds[g.kind])}${a?algTags(a):tag('判定与证书')}</div><h3>${e(g.title)}</h3><p>${e(g.intuition)}</p><div class="guide-card-foot"><span>${e(practice?practice.status==='scoped-practice-verified'?'有实际验证案例':'尚未复现':g.kind==='decision'?'有教学实现':'原理与来源')}</span><span>阅读原理 ↗</span></div>`,'guide-card');
 }).join('')}</div></section>`).join(''):empty('/algorithms'));
}
function algorithm(id,p=new URLSearchParams()){
 const g=guideFor(id),a=data.algorithms.find(x=>x.id===id),prime=data.primality.find(x=>x.id===id);if(!g)return notFound();
 const chapter=chapterFor(g.chapter),siblings=guides().filter(x=>x.chapter===g.chapter),index=siblings.findIndex(x=>x.id===id);
 const section=(id,title,body)=>`<section id="${id}" class="detail-section guide-section"><h2>${title}</h2>${body}</section>`;
 const sections=[['intuition','核心直觉'],['conditions','输入与输出'],['mathematics','数学关系'],['steps','算法步骤'],['example','逐步小例'],['correctness','正确性与复杂度'],['limits','限制与误区'],['implementation','实现与代码'],...(practiceFor(id)?[['practice','实际实践与效果']]:[]),['sources','来源与相关方法']];
 const input=a?.input||'非负整数 N；素性定义从 N ≥ 2 开始';
 const output=a?.output||(id==='primality'?'素数（确定底数覆盖范围内）／可能素数（大数仅通过有限轮）／合数／小于2／未完成':'素数／合数／小于2／未完成；严格结论需要完成相应步骤或通过证书验证');
 const implementation=a?implementationSection(a).replace('<section class="detail-section"','<section id="implementation" class="detail-section"'):section('implementation','实现与代码',`<p>${e(prime?.mechanism)}</p><p class="note">${e(prime?.limit)}</p><div class="actions">${link(url('/code',{path:'web/factor-worker.js'}),'阅读浏览器算法实现','button secondary')}${id==='primality'?link(url('/code',{path:'algorithms/primality.py'}),'Python Miller–Rabin','text-link'):''}${['aks','primality','pocklington'].includes(id)?link(url('/code',{path:'server/engines.py'}),'原生实现与证书验证','text-link'):''}${link(url('/lab',{execution:'browser',method:id,n:prime?.n||'31'}),'载入浏览器实验 →','text-link')}</div><p class="quiet">载入仅填写方法和整数，点击运行才计算。证书成功、可能素数与中断分别记录。</p>`);
 const sources=[...new Set([...(g.sourceUrls||[]),...(a?.sources||[])])];
 return `<nav class="breadcrumb" aria-label="面包屑">${link('#/contents','全站目录')} <span>/</span> ${link(url('/algorithms',{chapter:g.chapter}),e(chapter?.title||'算法原理'))} <span>/</span> <span>${e(g.title)}</span></nav>`+
 heading(`${chapter?.number||''} / ${chapter?.title||'算法原理'}`,g.title,a?.summary||prime?.guarantee||'')+
 `<div class="guide-meta"><div class="tag-row">${tag(guideKinds[g.kind])}${a?algTags(a):tag(prime?.guarantee||'素性判定')}</div><span>教学校对 ${e(g.reviewedAt)} · 文献快照 ${e(data.manifest.checkedAt)}</span></div>`+
 `<div class="reader-grid guide-layout"><aside class="reader-sidebar"><details class="toc guide-toc" open><summary>本算法目录</summary><nav aria-label="算法页内目录">${sections.map(([s,t])=>link(url(`/algorithm/${id}`,{section:s}),e(t),p.get('section')===s?'current':'')).join('')}</nav><div class="toc-back">${link(url('/algorithms',{chapter:g.chapter}),'← 返回本章目录')}${link('#/contents','打开全站目录册')}${workbookLink('text-link')}</div></details></aside><article class="guide-article">`+
 section('intuition','核心直觉',`<p class="body-lead">${e(g.intuition)}</p>${a?`<p>${e(a.mechanism)}</p>`:''}`)+
 section('conditions','输入与输出',`<dl class="facts">${field('输入',input)}${field('输出',output)}${field('适用条件',a?.inputConditions||prime?.limit)}</dl>`)+
 section('mathematics','数学关系',`<div class="math-relations">${g.math.map(m=>`<div class="math-relation"><h3>${e(m.label)}</h3><pre class="math-formula" tabindex="0">${e(m.formula)}</pre><p>${e(m.explanation)}</p></div>`).join('')}</div>`)+
 section('steps','算法步骤',`<ol class="algorithm-steps">${g.steps.map((step,i)=>`<li><span aria-hidden="true">${String(i+1).padStart(2,'0')}</span><div><h3>${e(step.title)}</h3><p>${e(step.body)}</p></div></li>`).join('')}</ol>`)+
 section('example','逐步小例',`<div class="worked-math"><p class="eyebrow">本页教学例子</p><dl class="facts">${field('给定输入',g.example.input)}</dl><ol>${g.example.walkthrough.map(s=>`<li>${e(s)}</li>`).join('')}</ol><div class="example-result"><b>得到什么</b><p>${e(g.example.result)}</p></div><p class="note">${e(g.example.verification)}</p><p class="quiet">手算关系用于解释机制；程序运行与测时以“实际实践与效果”中的记录为准。理论条目的示例不表示实现了论文算法。</p></div>`)+
 section('correctness','正确性与复杂度',`<h3>为什么这个出口成立</h3><p>${e(g.correctness)}</p><h3>怎样理解成本</h3><p>${e(g.complexityNote)}</p>${a?`<dl class="facts">${field('原登记复杂度',a.complexity)}</dl>`:''}`)+
 section('limits','限制与误区',`<ul class="pitfalls">${g.pitfalls.map(s=>`<li>${e(s)}</li>`).join('')}</ul>${a?`<p class="note">${e(a.caveat)}</p><p>${e(a.maturity)}</p>`:''}`)+implementation+
 (practiceFor(id)?practiceSection(a).replace('<section class="detail-section"','<section id="practice" class="detail-section"'):'')+
 section('sources','来源与相关方法',`<ul class="guide-sources">${sources.map((href,i)=>`<li>${ext(href,`[${i+1}] ${href}`)}</li>`).join('')}</ul>${a?.sourceIds?.length?link(url('/sources',{q:a.sourceIds[0]}),'查看原来源核查状态 →','text-link'):''}<h3>对照阅读</h3><div class="related-guides">${g.relatedIds.map(id=>guideFor(id)).filter(Boolean).map(x=>link(url(`/algorithm/${x.id}`),`<b>${e(x.title)}</b><small>${e(chapterFor(x.chapter)?.title||'算法原理')}</small>`)).join('')}</div>`)+
 `<nav class="guide-neighbors" aria-label="本章相邻算法">${index>0?link(url(`/algorithm/${siblings[index-1].id}`),`<small>本章上一篇</small>${e(siblings[index-1].title)}`):link(url('/algorithms',{chapter:g.chapter}),'← 本章目录')}${index+1<siblings.length?link(url(`/algorithm/${siblings[index+1].id}`),`<small>本章下一篇</small>${e(siblings[index+1].title)}`):link('#/contents','全站目录 →')}</nav></article></div>`;
}
function readings(){return heading('专题阅读','按主题展开，按需要深入','算法原理独立成页，长篇研究按主题归档。先选择你要解决的问题。')+`<div class="handbook-toolbar">${link('#/contents','打开全站目录册 →','text-link')}${link('#/algorithms','逐算法原理目录 →','text-link')}</div><div class="reading-topic-grid">${readingGroups().map(g=>`<section class="reading-topic"><h2>${e(g.title)}</h2><p>${e(g.description)}</p>${articleList(g.articles)}</section>`).join('')}</div>`;}
function readArticle(id,p){
 const r=data.articles.find(x=>x.id===id);if(!r)return notFound();
 const toc=r.toc.filter(x=>x.level>1&&x.level<4);
 const example=workedExample(),isExample=example?.id===id;
 const html=isExample?r.html.replace('</h1>','</h1>'+exampleActions(example)).replace('<h2 id="s-这一次实验的完整过程">这一次实验的完整过程</h2>',`<h2 id="s-这一次实验的完整过程">这一次实验的完整过程</h2>${renderExperimentRecord(example)}`):r.html;
 const dateLabel=['benchmark-2018-comparison','algorithm-practices'].includes(id)?`实测 ${e(r.observedAt)} · 文献快照 ${e(data.manifest.checkedAt)}`:r.reviewedAt?`实现盘点 ${e(r.reviewedAt)} · 文献快照 ${e(data.manifest.checkedAt)}`:r.observedAt?`实测记录 ${e(r.observedAt)}`:`研究核查 ${e(data.manifest.checkedAt)}`;
 return `<div class="reader-bar">${link('#/read','← 研究手册')}<span>${dateLabel}</span><button class="text-button" data-print>打印文章</button></div><div class="reader-grid"><aside class="reader-sidebar"><details class="toc" open><summary>本篇目录</summary><nav aria-label="文章目录">${toc.map(t=>link(url(`/read/${id}`,{section:t.id}),e(t.title),`toc-level-${t.level} ${p.get('section')===t.id?'current':''}`)).join('')}</nav></details></aside><article class="prose${isExample?' experiment-example':''}">${html}</article></div>`;
}
function competitionList(p){
 const library=data.problemLibrary,view=p.get('view')==='inputs'?'inputs':'catalog';
 const matches=filterProblemRecords(data.competitions,p,library),instances=filterProblemInstances(data.competitions,p,library),entries=view==='inputs'?instances:matches;
 const size=12,pages=Math.max(1,Math.ceil(entries.length/size)),page=Math.min(pages,Math.max(1,Number(p.get('page'))||1)),items=entries.slice((page-1)*size,page*size);
 const params=Object.fromEntries(p);delete params.page;
 const tabs=`<nav class="problem-views" aria-label="题库视图">${link(url('/competitions',{...params,view:'catalog'}),`历年题目与题源（${data.competitions.length}条）`,view==='catalog'?'selected':'')}${link(url('/competitions',{...params,view:'inputs'}),`可载入整数（${library?.instances?.length||0}个）`,view==='inputs'?'selected':'')}</nav>`;
 return heading('竞赛与实验题库','挑一道题，对照不同算法','按年份和输入条件选择公开赛题，查看原题及附件，或把已核整数载入同一实验页。题目可读、数字可载入与算法已实测分别记录。')+renderCurrentEvents(library)+renderCoverage(library)+tabs+`<form class="filters" data-filter="/competitions"><input type="hidden" name="view" value="${view}"><label class="search-field">关键词<input name="q" type="search" value="${e(p.get('q')||'')}" placeholder="题名、年份、RSA、完整整数…"></label><label>赛事／系列<select name="series">${options(unique(data.competitions.map(x=>x.series)),p.get('series'))}</select></label><label>年份<select name="year">${options([...unique(data.competitions.map(x=>x.year)).reverse(),['none','常设／未限定年份']],p.get('year'))}</select></label><label>相关程度<select name="relation">${options(Object.entries(relationshipLabels),p.get('relation'))}</select></label><label>当前状态<select name="state">${options(Object.entries(lifecycleLabels),p.get('state'))}</select></label><label>输入条件<select name="model">${options(Object.entries(taskModelLabels),p.get('model'))}</select></label><label>数据就绪<select name="ready">${options([['yes','仅有可载入整数']],p.get('ready'),'全部题目与缺口')}</select></label><label>本站实测<select name="run">${options(Object.entries(runLabels),p.get('run'))}</select></label><button type="submit" class="button">筛选题目</button>${link(url('/competitions',{view}),'清空','text-link')}</form><p class="result-count" role="status">${view==='inputs'?`${instances.length} 个整数实例`:`${matches.length} 条题目／题源记录，匹配 ${instances.length} 个整数实例`} · 筛选可通过地址分享</p>`+(items.length?(view==='inputs'?renderProblemInstances(items,{title:'选择一个数学输入'}):`<div class="competition-list">${items.map(x=>{const samples=problemInstances(library,x.id);return `<article class="competition-card"><div class="record-meta"><span>${e(x.year||'常设／平台')}</span>${tag(relationshipLabels[relationship(x)],relationship(x))}</div><div class="tag-row">${renderLifecycleTag(x,library)}</div><p class="quiet">${e(x.series)}</p><h2>${link(url(`/competition/${x.id}`),e(x.title))}</h2><p>${e(x.relationship)}</p><div class="readiness"><b>研究准备</b><span>${e(x.readiness)}</span></div><p class="quiet">${samples.length?`已核对 ${samples.length} 个可载入整数`:'尚无已核对的直接载入整数；保留原题入口与缺口'}</p>${link(url(`/competition/${x.id}`),'查看原题、附件与实验输入 →','text-link')}</article>`;}).join('')}</div>`)+pager(entries.length,page,size,'/competitions'):empty('/competitions'));
}
function competition(id){
 const x=data.competitions.find(x=>x.id===id);if(!x)return notFound();const library=data.problemLibrary,samples=problemInstances(library,id),stateCheckedAt=library?.currentEvents?.find(event=>event.competitionIds?.includes(id))?.checkedAt;
 return `<div class="breadcrumb">${link('#/competitions','← 竞赛与实验题库')}</div>`+heading(`${x.series} · ${x.year||'常设／未限定年份'}`,x.title,x.relationship)+`<div class="tag-row">${tag(relationshipLabels[relationship(x)],relationship(x))}${renderLifecycleTag(x,library)}<span class="quiet">题源核查 ${e(x.checkedAt)} · ${stateCheckedAt?`状态核查 ${e(stateCheckedAt)}`:'当前受理状态未另核'}</span></div><div class="detail-grid"><article>${renderProblemStatus(library,id)}${renderProblemInstances(samples)}${renderProblemResources(library,id)}<section class="detail-section"><h2>题目与原研究登记</h2><p class="quiet">以下摘要与四项状态保留原核查日期 ${e(x.checkedAt)}；本次更新的赛事状态、原题链接和数值实例见上方。</p><p>${e(x.summary)}</p><div class="note"><b>${e(x.readiness)}</b></div></section><section class="detail-section"><h2>四项状态，分别查看</h2><dl class="facts status-facts">${field('题面与数据',x.problemStatus||x.sourceStatus)}${field('赛事与信息核验',x.informationStatus)}${field('解答状态',x.answerStatus)}${field('运行／复现状态',x.runStatus)}</dl>${x.exampleId?link(url(`/read/${x.exampleId}`),'查看本题逐因子实测与时间 →','button secondary'):''}</section><section class="detail-section"><h2>尚待补充</h2><p>${e(x.missing||'未另行标注；不代表已经完成运行复现。')}</p></section><section class="detail-section"><h2>公开出处</h2>${sourceLinks(x)}<p class="quiet">原研究档案的“已保存”不表示本站附带第三方原题或数据，请通过原始链接取得。</p></section></article><aside class="side-note"><h2>怎样比较算法效果</h2><p>先确认是普通单数分解，还是已知结构、额外泄漏、多实例或交互题。模数相同位数不代表相同难度；本站仅载入N时，不会自动使用题目其他信息。</p><p>记录每轮算法、版本、输入、预算、核数、搜索和严格证明耗时。已有参考答案不传入搜索，不把核对答案的时间当作分解时间。</p>${link('#/read/cmsecc-2018-02','查看432位实例的完整实测过程 →','text-link')}${link('#/read/competitions','历年调查与来源范围 →','text-link')}</aside></div>`;
}
function sources(p){const matches=filterSources(data.sources,p),size=30,pages=Math.max(1,Math.ceil(matches.length/size)),page=Math.min(pages,Math.max(1,Number(p.get('page'))||1));return heading('出处与证据','每条结论，都有来处',`${data.sources.length}条是保留上下文的来源登记，可能重复引用同一原文；“已保存”指独立研究档案，不表示本站提供原文下载。`)+`<form class="filters" data-filter="/sources"><label class="search-field">搜索来源<input type="search" name="q" value="${e(p.get('q')||'')}" placeholder="标题、作者、来源ID或URL"></label><label>分支<select name="category">${options(unique(data.sources.map(x=>x.category)),p.get('category'))}</select></label><label>取得状态<select name="status">${options(Object.entries(sourceStateLabels),p.get('status'))}</select></label><button class="button" type="submit">检索</button>${link('#/sources','清空','text-link')}</form><p class="result-count" role="status">${matches.length} 条来源登记 · 核查截至 ${e(data.manifest.checkedAt)}</p>`+(matches.length?`<div class="source-list">${matches.slice((page-1)*size,page*size).map(x=>`<article class="source-row"><div class="source-id">${e(x.id)}<span>${e(x.category)}</span></div><div><h2>${ext(x.url,x.title)}</h2><p>${e(x.status)}</p>${x['缺口']||x.missing?`<p class="gap">缺口：${e(x['缺口']||x.missing)}</p>`:''}<div class="source-url">${e(x.url)}</div><details><summary>登记字段</summary><dl class="facts">${field('来源类型',x['来源类型']||x.recordType)}${field('核查日期',x.checkedAt)}${field('研究档案SHA-256',x.SHA256||x.sha256||'未登记；不暗示全文已保存')}${field('原文随站点提供','否')}</dl></details></div></article>`).join('')}</div>${pager(matches.length,page,size,'/sources')}`:empty('/sources'))+`<p class="note">${link('#/read/source-policy','了解来源等级、时间和公开范围 →')}</p>`;}
function code(p){const file=data.code.includes(p.get('path'))?p.get('path'):'algorithms/rho.py';return heading('阅读自有实现与验证','算法、适配与测试源码','分别查看教学算法、原生引擎、执行适配与验证。源码存在不等于工具已安装；具体输入条件和运行状态见实现覆盖表。')+`<div class="code-tools"><label>选择文件<select id="code-select">${options(data.code,file,'选择源码')}</select></label><div class="actions"><a class="button" href="code/${e(file)}" download="${e(file.split('/').at(-1))}">下载此文件</a><button class="button secondary" id="copy-code">复制源码</button>${link('#/read/implementations','接口与运行说明 →','text-link')}${link('#/read/implementation-coverage','实现覆盖与输入条件 →','text-link')}</div></div><p class="quiet">${ext('https://github.com/OmniCAS/integer-factorization-lab','完整源码仓库（需访问权限）')}</p><div class="code-caption"><code>${e(file)}</code><span id="code-info" role="status">正在读取…</span></div><pre class="source-code" tabindex="0"><code id="source-code"></code></pre><p class="note">${link('#/read/mature-tools','较大实例请对照成熟分解工具。')} 下载单文件不等于完整Python包；包结构与CLI见使用说明。</p>`;}
const primalityMethods=['aks','trial-prime','primality','pocklington'];
const primalityNames={aks:'AKS', 'trial-prime':'试除素性判断',primality:'Miller–Rabin',pocklington:'Pocklington'};
const browserAlgorithmOptions=method=>`<optgroup label="素性检验">${data.primality.map(c=>`<option value="${e(c.id)}" ${method===c.id?'selected':''}>${e(c.name)} · ${e(c.guarantee)}</option>`).join('')}</optgroup><optgroup label="整数分解">${[['rho','Pollard ρ · 寻找因子'],['fermat','Fermat · 平方差分解'],['pminus1','p−1 · 寻找因子'],['trial','试除 · 寻找因子']].map(([v,t])=>`<option value="${v}" ${method===v?'selected':''}>${t}</option>`).join('')}</optgroup>`;
const nativeAlgorithmOptions=(method,ids=Object.keys(nativeEngineLabels))=>`<optgroup label="Recall原生引擎">${ids.map(id=>`<option value="${e(id)}" ${method===id?'selected':''}>${e(nativeEngineLabels[id]||id)}</option>`).join('')}</optgroup>`;
function lab(p){
 const execution=p.get('execution')==='recall'||(!p.has('execution')&&!p.has('method'))?'recall':'browser';
 const choices=execution==='recall'?Object.keys(nativeEngineLabels):['trial','rho','fermat','pminus1',...primalityMethods];
 const method=choices.includes(p.get('method'))?p.get('method'):execution==='recall'?'flint':'rho';
 const selectedInstance=data.problemLibrary?.instances?.find(x=>x.id===p.get('instance'));
 const selectedContext=selectedInstance&&(!p.has('n')||p.get('n')===selectedInstance.n)?selectedInstance:null;
 const preset=p.get('example')===workedExample()?.id?workedExample():null;
 const presetN=preset?(p.get('part')==='remaining'?preset.factorization.remaining.value:preset.input.n):null;
 const isPrime=primalityMethods.includes(method),n=p.get('n')||selectedInstance?.n||presetN||(method==='aks'?'31':method==='pocklington'?'2497142311551545653175809':isPrime?'91214411111':'8051');
 const continuous=p.get('mode')!=='bounded';
 return heading('整数实验','选择算法，检验完整的大整数','在同一页选择浏览器算法或Recall原生引擎。完整读取大整数，支持持续计算、原生多核和可复核的结果。')+`<h2 id="lab-algorithm-title">${e(execution==='recall'?nativeEngineLabels[method]:primalityNames[method]||'整数分解实验')}</h2><div id="lab-problem-context">${renderLabProblemNotice(selectedContext)}</div><div class="lab-grid"><section class="lab-input"><form id="lab-form">${renderLabInstancePicker(data.problemLibrary,selectedContext?.id)}
 <label>整数 N<textarea id="lab-n" name="n" inputmode="numeric" rows="2" wrap="soft" spellcheck="false" required aria-describedby="lab-limit">${e(n)}</textarea><small id="lab-limit"></small></label><div class="lab-challenge"><button class="text-button" type="button" id="lab-load-challenge">载入2018题目数据</button><a class="text-link" href="https://github.com/ismdeep/cmsecc-problems/blob/main/2018/problem-02/%E6%95%B0%E6%8D%AE%E6%96%87%E4%BB%B6.txt" target="_blank" rel="noopener noreferrer">查看数据来源 ↗</a><a class="text-link" href="#/read/cmsecc-2018-02">查看历史逐因子实测与时间 →</a><button class="text-button" type="button" id="lab-load-remainder">载入历史327位余数</button>${comparisonLink()}<small>历史单路线记录已找到7个素因子，留下327位合数；新一轮跨方法结果见统一对比。载入只更新整数，不自动运行。</small></div>
 <label>执行位置<select name="execution" id="lab-execution"><option value="browser" ${execution==='browser'?'selected':''}>本机浏览器 · 教学与机制验证</option><option value="recall" ${execution==='recall'?'selected':''}>Recall原生 · 多核与真实分解验证</option></select></label>
 <label>算法<select name="method" id="lab-method">${execution==='recall'?nativeAlgorithmOptions(method):browserAlgorithmOptions(method)}</select></label>
 <p class="quiet" id="lab-method-note"></p>
 <p class="quiet" id="lab-running-policy"></p>
 <details class="lab-settings"><summary>计算设置</summary><label id="lab-mode-label">运行方式<select name="mode" id="lab-mode"><option value="continuous" ${continuous?'selected':''}>持续计算 · 不设自动上限</option><option value="bounded" ${!continuous?'selected':''}>自行设置停止条件</option></select></label><div class="lab-limit-fields" id="lab-limit-fields"><label>步数上限<input type="number" name="budget" min="0" max="9007199254740991" step="1" value="${e(p.get('budget')||'100000000')}" required><small id="lab-operations-note">0表示不设上限，计数不是位运算复杂度。</small></label><label>自动停止（秒）<input type="number" name="seconds" min="0" step="any" value="${e(p.get('seconds')||'60')}" required><small>0表示不自动计时停止。</small></label><label>AKS阶参数上限<input type="number" name="maxR" min="0" max="9007199254740991" step="1" value="${e(p.get('maxR')||'16384')}" required><small>0表示不设人为上限，仅用于AKS。</small></label></div><label id="lab-seed-label">随机种子<input name="seed" inputmode="numeric" pattern="-?[0-9]{1,20}" value="${e(p.get('seed')||'0')}" required><small id="lab-seed-note"></small></label></details>
 <div class="actions"><button class="button" id="run-factor" type="submit">运行实验 →</button><button class="button secondary" id="stop-factor" type="button" disabled>停止</button></div></form><div id="native-panel" hidden></div>
</section>
 <section class="lab-output" aria-labelledby="lab-result-title"><p class="eyebrow">计算记录</p><h2 id="lab-result-title">等待一个输入</h2><div id="lab-result" role="status" aria-live="polite"><p>运行后查看所选算法、精确整数、判定依据与工作量。</p></div></section></div>
 <section class="section"><h2>怎样理解判定保证</h2><div class="explain-grid"><div><b>严格判定与可能素数</b><p>AKS与完整试除在必要步骤完成后给出确定性结论；Pocklington在证明条件成立后给出严格证书。Miller–Rabin在N小于2⁶⁴时也能确定判定；超过该范围时，本实验只报告有限轮通过，不能当作素数证明。</p></div><div><b>合数证据与分解</b><p>完全幂、非平凡因子、失败的多项式同余或Miller–Rabin见证都可给出合数证据。见证不一定是因子；分解结果也需要另查素性。</p></div><div><b>未完成就是未完成</b><p>默认不设步数、时间或AKS阶参数的人为上限；也可在计算设置中自行指定。手动停止、自设上限或真实平台资源不足时不提供完成结论。0与1既不是素数，也不是合数。</p></div></div>${link('#/read/implementations','阅读算法步骤、原始来源与运行限制 →','text-link')}</section>`;
}
function search(p){const q=p.get('q')||'',a=guides().map(x=>({...x,mechanism:x.intuition})).filter(x=>searchMatch(x,q)),r=data.articles.filter(x=>searchMatch({title:x.title,text:x.text},q)),c=filterProblemRecords(data.competitions,new URLSearchParams({q}),data.problemLibrary),s=data.sources.filter(x=>searchMatch(x,q));return heading('全站检索','找一个方法、问题或出处')+`<form class="filters" data-filter="/search"><label class="search-field">搜索内容<input autofocus type="search" name="q" value="${e(q)}" placeholder="如 平方同余、Coppersmith、量子模拟"></label><button class="button" type="submit">搜索</button></form>`+(!q?`<div class="suggestions">${['平方同余','GNFS','Cogentic','量子模拟','RSA'].map(x=>link(url('/search',{q:x}),e(x),'tag')).join('')}</div><p class="quiet">搜索覆盖文章正文、算法条目、题源与来源登记。</p>`:`<p class="result-count" role="status">方法 ${a.length} · 文章 ${r.length} · 题源 ${c.length} · 来源 ${s.length}</p><div class="search-groups">${[['算法',a,x=>url(`/algorithm/${x.id}`),x=>x.mechanism],['文章',r,x=>url(`/read/${x.id}`),x=>x.summary],['题源',c,x=>url(`/competition/${x.id}`),x=>x.relationship],['来源',s,x=>url('/sources',{q:x.id}),x=>x.status]].map(([title,items,href,desc])=>`<section><h2>${title} <small>${items.length}</small></h2>${items.length?items.slice(0,title==='文章'?data.articles.length:10).map(x=>link(href(x),`<b>${e(x.title)}</b><small>${e(desc(x))}</small>`,'search-result')).join(''):'<p class="quiet">没有匹配</p>'}${items.length>10&&title!=='文章'?link(url(title==='来源'?'/sources':title==='题源'?'/competitions':'/algorithms',{q}),'查看此类全部结果 →','text-link'):''}</section>`).join('')}</div>`);}
function notFound(){return heading('未找到这个入口','地址可能已改变')+`<p>可以回到目录，或在全站搜索中寻找相关内容。</p><div class="actions">${link('#/read','阅读目录','button')}${link('#/search','搜索本站','button secondary')}</div>`;}
function navigate(path,params={},replace=false){clearTimeout(pendingFilterTimer);const hash=url(path,params);history[replace?'replaceState':'pushState'](null,'',hash);routeChange();}
function bindFilters(){
 document.querySelectorAll('form[data-filter]').forEach(form=>{
  const values=()=>Object.fromEntries([...new FormData(form)].filter(([,v])=>v!==''));
  form.addEventListener('submit',ev=>{ev.preventDefault();navigate(form.dataset.filter,values());});
  form.querySelectorAll('select').forEach(select=>select.addEventListener('change',()=>navigate(form.dataset.filter,values())));
  form.querySelector('input[type=search]')?.addEventListener('input',()=>{clearTimeout(pendingFilterTimer);pendingFilterTimer=setTimeout(()=>{if(form.isConnected)navigate(form.dataset.filter,values(),true);},180);});
 });
}
const labPhaseNames={primality:'Miller–Rabin素性检验',rho:'Pollard ρ',fermat:'Fermat分解',pminus1:'p−1分解',starting:'准备计算',search:'寻找因子',trial:'完整试除','perfect-power':'完美幂检查',order:'寻找阶参数',gcd:'gcd检查',polynomial:'多项式同余','factor-n-minus-one':'分解并证明N−1的因子',certificate:'验证证明证书','miller-rabin':'Miller–Rabin',done:'检查完成'};
const labPhaseText=p=>`${labPhaseNames[p.phase]||p.phase||'计算中'}${p.r||p.candidateR?` · r=${p.r||p.candidateR}`:''}${p.targetA?` · 已完成 ${p.checkedA||0} / ${p.targetA} 个多项式同余`:''}`;
function stopWorker(message){
 if(labClock){clearInterval(labClock);labClock=null;}
 if(activeWorker){activeWorker.terminate();activeWorker=null;}
 const stop=document.querySelector('#stop-factor');if(stop)stop.disabled=true;
 const run=document.querySelector('#run-factor');if(run)run.disabled=false;
 if(message){document.querySelector('#lab-result-title').textContent='已停止';document.querySelector('#lab-result').innerHTML=`<p>${e(message)}</p>${lastProgress?`<p class="quiet">${e(labPhaseText(lastProgress))} · 操作计数 ${e(lastProgress.steps.toLocaleString('zh-CN'))} · ${((performance.now()-labRunStarted)/1000).toFixed(2)} 秒</p>`:''}`;}
}
function bindLab(){
 const form=document.querySelector('#lab-form');if(!form)return;
 const methodSelect=form.querySelector('#lab-method'),modeSelect=form.querySelector('#lab-mode'),numberInput=form.querySelector('#lab-n'),executionSelect=form.querySelector('#lab-execution');
 let displayedExecution=executionSelect.value,browserChoice=displayedExecution==='browser'?methodSelect.value:'rho',nativeChoice=displayedExecution==='recall'?methodSelect.value:'flint',nativeIds=Object.keys(nativeEngineLabels),nativeRegistry=[];
 const native=bindNative({form,result:document.querySelector('#lab-result'),title:document.querySelector('#lab-result-title'),runButton:document.querySelector('#run-factor'),stopButton:document.querySelector('#stop-factor'),onEngines:engines=>{
  nativeRegistry=engines;const ids=engines.filter(x=>typeof x==='string'||x.available!==false).map(x=>typeof x==='string'?x:x.id);
  if(ids.length)nativeIds=ids;
  if(executionSelect.value==='recall'){const selected=methodSelect.value;methodSelect.innerHTML=nativeAlgorithmOptions(nativeIds.includes(selected)?selected:'flint',nativeIds);updateMethod();}
 },onPrimeCandidate:value=>{numberInput.value=value;if(!primalityMethods.includes(methodSelect.value))methodSelect.value='pocklington';numberInput.dispatchEvent(new Event('input',{bubbles:true}));updateMethod();},onJobSelected:job=>{
  numberInput.value=job.n;methodSelect.value=job.algorithm;form.elements.seed.value=job.seed||'0';const limits=job.limits||{};modeSelect.value=limits.seconds||limits.operations?'bounded':'continuous';form.elements.seconds.value=limits.seconds||0;form.elements.budget.value=limits.operations||0;nativeChoice=job.algorithm;updateMethod();numberInput.dispatchEvent(new Event('input',{bubbles:true}));
 }});activeNativeView=native;
 const resizeNumber=()=>{numberInput.style.height='auto';numberInput.style.height=(numberInput.scrollHeight+numberInput.offsetHeight-numberInput.clientHeight)+'px';};
 numberInput.addEventListener('input',()=>{resizeNumber();const id=document.querySelector('#lab-problem-instance').value,sample=data.problemLibrary?.instances?.find(x=>x.id===id),context=document.querySelector('#lab-problem-context');context.innerHTML=sample?(numberInput.value===sample.n?renderLabProblemNotice(sample):'<aside class="lab-problem-notice"><p>当前整数已修改，不再是所选题库实例的原数。可重新载入原整数，或按自定义输入运行。</p></aside>'):'';});requestAnimationFrame(resizeNumber);document.querySelector('#lab-load-challenge').addEventListener('click',()=>{numberInput.value=challenge2018.n;numberInput.dispatchEvent(new Event('input',{bubbles:true}));});
 document.querySelector('#lab-load-remainder').addEventListener('click',()=>{const x=workedExample();if(!x)return;numberInput.value=x.factorization.remaining.value;numberInput.dispatchEvent(new Event('input',{bubbles:true}));});
 document.querySelector('#lab-load-instance').addEventListener('click',()=>{const id=document.querySelector('#lab-problem-instance').value,sample=data.problemLibrary?.instances?.find(x=>x.id===id);if(!sample)return;numberInput.value=sample.n;document.querySelector('#lab-problem-context').innerHTML=renderLabProblemNotice(sample);numberInput.dispatchEvent(new Event('input',{bubbles:true}));});
 const updateLimits=()=>{
  const remote=executionSelect.value==='recall',continuous=modeSelect.value==='continuous';
  const entry=nativeRegistry.find(x=>x.id===methodSelect.value),supported=entry?.operationBudgetSupported??entry?.operations_supported??['rho','aks','primality'].includes(methodSelect.value);
  form.elements.mode.disabled=false;document.querySelector('#lab-mode-label').hidden=false;
  form.elements.budget.disabled=continuous||(remote&&!supported);form.elements.seconds.disabled=continuous;form.elements.maxR.disabled=remote||continuous||methodSelect.value!=='aks';
  form.elements.maxR.closest('label').hidden=remote||methodSelect.value!=='aks';
  document.querySelector('#lab-limit-fields').hidden=continuous;
  document.querySelector('#lab-operations-note').textContent=remote&&!supported?'此原生引擎不提供内部操作计数；可设置时间预算并中断阻塞计算。':'0表示不设上限；操作定义取决于算法，多进程ρ合计实际递推次数。';
  document.querySelector('#lab-running-policy').textContent=remote?(continuous?'原生任务持续运行，不设自动上限。发现因子后分别验证，关闭网页不会停止服务器作业。':'按本轮预算运行；中断保留已发现因子，可切算法和预算后继续。更改设置后点击结果区的继续按钮生效。'):continuous?'持续计算：不设步数、时间或AKS阶参数上限。点击停止或关闭页面结束。':'仅在达到你设置的停止条件时中止；上限设为0表示不设该项上限。';
 };
 modeSelect.addEventListener('change',()=>{if(activeWorker)stopWorker('运行方式已改变；请重新运行。');updateLimits();});
 const updateMethod=()=>{
  const primality=primalityMethods.includes(methodSelect.value);
  document.querySelector('#lab-limit').textContent=primality?'完整读取十进制非负整数，不截断位数；0与1不是素数。':'完整读取十进制整数，不截断位数；分解要求N至少为2。';
  document.querySelector('#lab-method-note').textContent=({aks:'AKS：完整执行确定性步骤；默认不设阶参数上限，多项式阶段可能耗时很长。','trial-prime':'完整试除：检查至平方根，完成后严格判定素数或合数。',primality:'Miller–Rabin：N < 2⁶⁴时为确定性检验；大数通过16轮仅为可能素数。',pocklington:'Pocklington：完整分解N−1、证明因子素性并验证证书；全部条件成立才严格确认素数。'})[methodSelect.value]||'只寻找一对非平凡因子，不承诺完成全部素因数分解。';
  const remote=executionSelect.value==='recall';
  if(remote)document.querySelector('#lab-method-note').textContent=({rho:'不同种子多进程并发搜索。每找到一个因子立即输出，再分别验证素性并处理余数。',ecm:'不同曲线多进程并发搜索，发现因子后立即输出并验证素性。',flint:'FLINT内部没有逐因子回调；批量分解返回后逐项验证。需要边搜索边看因子时，可选择ρ或ECM。',aks:'原生AKS并行验证多项式同余，完整执行确定性步骤；不以概率检验替代。',primality:'小于2⁶⁴使用确定性底数；更大的数通过有限轮检验仍只标可能素数。',pocklington:'分解N−1并验证Pocklington证书；全部严格条件通过才确认素数。'})[methodSelect.value];
  document.querySelector('#lab-algorithm-title').textContent=remote?nativeEngineLabels[methodSelect.value]||methodSelect.value:primalityNames[methodSelect.value]||'整数分解实验';
  const usesSeed=['primality','rho','ecm'].includes(methodSelect.value);form.elements.seed.disabled=!usesSeed;
  document.querySelector('#lab-seed-note').textContent=usesSeed?'用于ρ、ECM与大数Miller–Rabin的可复现实验。':'所选算法不使用随机种子。';
  document.querySelector('#lab-seed-label').hidden=!usesSeed;form.querySelector('.lab-settings').hidden=false;native.methodChanged(methodSelect.value);updateLimits();
 };
 methodSelect.addEventListener('change',()=>{
  updateMethod();if(executionSelect.value==='recall')return;stopWorker();document.querySelector('#lab-result-title').textContent='等待运行';
  document.querySelector('#lab-result').textContent='方法已切换，请运行后查看本次结果。';
 });
 executionSelect.addEventListener('change',()=>{
  stopWorker();
  if(displayedExecution==='browser')browserChoice=methodSelect.value;else nativeChoice=methodSelect.value;
  displayedExecution=executionSelect.value;
  methodSelect.innerHTML=displayedExecution==='recall'?nativeAlgorithmOptions(nativeChoice,nativeIds):browserAlgorithmOptions(browserChoice);
  if(displayedExecution==='recall')native.activate();else native.deactivate();
  updateMethod();document.querySelector('#lab-result-title').textContent='等待运行';document.querySelector('#lab-result').textContent='输入和设置已保留，选择运行开始计算。';
 });updateMethod();if(executionSelect.value==='recall')native.activate();else native.deactivate();
 form.addEventListener('submit' ,ev=>{
  ev.preventDefault();if(!form.reportValidity())return;
  stopWorker();lastProgress=null;const input=Object.fromEntries(new FormData(form));let shareNotice='';
  try{history.replaceState(null,'',url('/lab',input));lastHash=location.hash;}catch{shareNotice='输入全文仍用于计算；当前浏览器未能生成这么长的分享地址。';}
  const result=document.querySelector('#lab-result'),title=document.querySelector('#lab-result-title');
  if(executionSelect.value==='recall'){title.textContent='正在准备原生计算';native.submit(input);return;}
  title.textContent=primalityMethods.includes(input.method)?'正在检验素性…':'正在搜索…';result.innerHTML='<p>运算在独立工作线程执行，可以随时停止。</p>';
  document.querySelector('#run-factor').disabled=true;document.querySelector('#stop-factor').disabled=false;
  const worker=new Worker(new URL('./factor-worker.js',import.meta.url),{type:'module'});activeWorker=worker;labRunStarted=performance.now();
  const showProgress=p=>{
   const elapsed=Math.max(p.elapsed||0,performance.now()-labRunStarted);
   result.innerHTML=`<p>${e(labPhaseText(p))}</p><p>操作计数 ${e((p.steps||0).toLocaleString('zh-CN'))} · 已运行 ${(elapsed/1000).toFixed(2)} 秒</p><p class="quiet">${p.limits?.mode==='continuous'||input.mode==='continuous'?'持续计算中，不设自动上限；可随时停止。':'按你设置的停止条件计算。'}</p>${shareNotice?`<p>${e(shareNotice)}</p>`:''}`;
  };
  labClock=setInterval(()=>{if(activeWorker===worker&&lastProgress)showProgress(lastProgress);},250);
  worker.onmessage=ev=>{if(activeWorker!==worker)return;const x=ev.data;
   if(x.type==='progress'){lastProgress=x;showProgress(x);return;}
   stopWorker();if(x.type==='error'){title.textContent='请检查输入';result.textContent=x.message;return;}
   const r=x.result;
   if(primalityMethods.includes(r.method)){
    title.textContent=({'not-prime':'不是素数',composite:'已确定为合数',prime:'已确定为素数',probable:'可能素数',budget:'检验未完成：预算已耗尽',time:'检验未完成：时间上限已到',resource:'检验未完成：规模上限已到',inconclusive:'检验未完成：未找到证明见证'})[r.status]||'检验未完成';
    let explanation;
    if(r.status==='not-prime')explanation='0与1既不是素数，也不是合数。';
    else if(r.status==='prime')explanation=r.method==='pocklington'&&r.n==='2'?'2是最小的素数，无需构造Pocklington证书。':r.method==='pocklington'?'已证明N−1的完整素因数分解并验证Pocklington证书。这是确定性证明，不是概率推测。':r.method==='aks'?'已完成AKS所需的确定性检查，结论为素数；本实验不生成独立素数证书。':r.method==='trial-prime'?'已完整检查不超过平方根的候选因子，没有约数，这是确定性结论。':r.rounds===0?'N命中已知小素数表，已确定为素数，无需概率检验。':'N小于2⁶⁴，已通过覆盖该范围的固定底数检查，这是确定性结论，不是概率推测。';
    else if(r.status==='probable')explanation='通过16轮Miller–Rabin检验，但尚未证明为素数。固定种子用于复现，不能据此承诺独立均匀随机检验的误差上界。';
    else if(r.status==='composite')explanation='已找到确定的合数证据。';
    else explanation=r.status==='resource'?(r.resource==='polynomial-degree'&&r.maxR>0?`AKS达到你设置的阶参数上限${r.maxR}；检验未完成。`:`当前浏览器的平台资源不足或达到语言能力边界（${r.reason||r.resource||'可用资源'}）；没有完成检验，不能给出素性结论。`):'本次检验尚未完成，不能给出素数或可能素数结论。';
    result.innerHTML=`<p class="quiet">所选算法：${e(primalityNames[r.method])}</p><p><code>${e(r.n)}</code></p><p>${explanation}</p>`;
    if(r.divisor)result.innerHTML+=splitAnswer(r.n,r.divisor);
    if(r.perfectPower)result.innerHTML+=`<p>完全幂证据：${e(r.n)} = ${e(r.perfectPower.base)}<sup>${e(r.perfectPower.exponent)}</sup></p>`;
    if(r.witness)result.innerHTML+=`<p>${r.witnessType==='fermat'?'Fermat合数见证':'Miller–Rabin合数见证'}（底数）：<code>${e(r.witness)}</code>。该底数不一定是因子。</p>`;
    if(r.polynomialWitness)result.innerHTML+=`<p>多项式同余不成立：a=${e(r.polynomialWitness.a)}，系数编号${e(r.polynomialWitness.coefficient)}。</p>`;
    if(r.method==='primality')result.innerHTML+=`<p class="quiet">已完成 ${r.rounds} 轮底数检验${r.status==='probable'?' / 16':''}；小素数预检查单独计入预算。</p>`;
    if(r.method==='pocklington'&&r.n!=='2'&&r.status!=='not-prime'){
     if(r.certificate)result.innerHTML+=`<details open><summary>Pocklington验证证书</summary><p>N−1 = ${r.primeFactors.map(f=>`${e(f.prime)}${f.exponent>1?`<sup>${e(f.exponent)}</sup>`:''}`).join(' × ')}</p><p>共同底数a = <code>${e(r.certificate.a)}</code>；a<sup>N−1</sup> mod N = 1。</p><p>所有素因子q均满足 gcd(a<sup>(N−1)/q</sup>−1, N) = 1。已分解部分F=N−1，大于√N，满足定理条件。</p></details>`;
     else result.innerHTML+=`<p class="quiet">当前阶段：${r.phase==='factor-n-minus-one'?'分解并证明N−1的素因子':r.phase==='certificate'?'寻找并验证证明见证':'检查完成'}；${r.factorizationComplete?'N−1已完整分解':'N−1尚未完整分解'}。</p>`;
    }
    if(r.method==='trial-prime')result.innerHTML+=`<p class="quiet">已检查 ${e(r.checkedDivisors)} 个候选因子。</p>`;
    if(r.method==='aks')result.innerHTML+=`<p class="quiet">当前阶段：${e(({'perfect-power':'完美幂检查',order:'寻找阶参数',gcd:'gcd检查',polynomial:'多项式同余',done:'检查完成'})[r.phase]||r.phase)}${r.r?` · r=${e(r.r)}`:''}${r.targetA?` · 已检查 ${e(r.checkedA)} / ${e(r.targetA)} 个多项式同余`:''}</p>`;
   }else{
    title.textContent=r.status==='found'?'找到一对非平凡因子':r.status==='time'?'本次时间上限已到':r.status==='exhausted'?'本次扫描结束':r.status==='degenerate'?'这次参数发生退化':'搜索预算已耗尽';
    result.innerHTML=r.status==='found'?splitAnswer(r.n,r.factor):'<p>没有返回非平凡因子。此结果不等于素性结论；可以调整预算或更换方法。</p>';
   }
   result.innerHTML+=`<p class="quiet">操作计数 ${r.steps.toLocaleString('zh-CN')} · ${(r.elapsed/1000).toFixed(3)} 秒${r.limits?.mode==='continuous'?' · 未设自动上限':''}</p>${shareNotice?`<p>${e(shareNotice)}</p>`:''}`;
  };
  worker.onerror=()=>{if(activeWorker!==worker)return;stopWorker();title.textContent='实验未能完成';result.textContent='工作线程执行失败，请检查运行环境或重新尝试。';};try{worker.postMessage(input);}catch{stopWorker();title.textContent='计算未能启动';result.textContent='当前浏览器无法为这个输入启动工作线程；输入全文仍保留在框内。';}
 });
 document.querySelector('#stop-factor').addEventListener('click',()=>{if(executionSelect.value==='recall')native.cancel();else stopWorker('已手动停止；本次实验未完成，不能据此判定素性。');});
}
async function bindCode(p){const select=document.querySelector('#code-select');if(!select)return;select.addEventListener('change',()=>navigate('/code',{path:select.value}));let text='';try{text=await fetch(new URL(`code/${select.value}`,document.baseURI)).then(r=>{if(!r.ok)throw Error();return r.text();});if(select!==document.querySelector('#code-select'))return;const code=document.querySelector('#source-code');if(!code)return;code.textContent=text;document.querySelector('#code-info').textContent=`${text.split('\n').length} 行 · 可下载原文件`;}catch{if(select!==document.querySelector('#code-select'))return;const code=document.querySelector('#source-code');if(code)code.textContent='此文件尚不可读取，请重新构建后检查。';}document.querySelector('#copy-code')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);document.querySelector('#code-info').textContent='已复制源码';}catch{document.querySelector('#code-info').textContent='自动复制不可用，请手动选取源码。';}});}
async function render(){
 activeNativeView?.dispose();activeNativeView=null;
 const focused=document.activeElement?.closest('form[data-filter]')?{name:document.activeElement.name,start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;
 stopWorker();const {path,params}=parseRoute(location.hash);let html,title;
 if(path==='/'||path===''){html=home();title='整数分解研究室';}
 else if(path==='/contents'){html=contents(params);title='全站目录册';}
 else if(path==='/algorithms'){html=algorithms(params);title='算法原理目录';}
 else if(path.startsWith('/algorithm/')){const id=path.split('/')[2];html=algorithm(id,params);title=guideFor(id)?.title;}
 else if(path==='/read'){html=readings();title='研究手册';}
 else if(path.startsWith('/read/')){const id=path.split('/')[2];html=readArticle(id,params);title=data.articles.find(x=>x.id===id)?.title;}
 else if(path==='/competitions'){html=competitionList(params);title='竞赛与题源';}
 else if(path.startsWith('/competition/')){const id=path.split('/')[2];html=competition(id);title=data.competitions.find(x=>x.id===id)?.title;}
 else if(path==='/sources'){html=sources(params);title='来源登记';}
 else if(path==='/code'){html=code(params);title='自有实现源码';}
 else if(path==='/lab'){html=lab(params);title='整数实验';}
 else if(path==='/search'){html=search(params);title='全站搜索';}
 else{html=notFound();title='未找到';}
 main.innerHTML=html;document.title=`${title||'研究手册'} · OmniCAS`;
 document.querySelectorAll('#primary-nav a').forEach(a=>{const active=a.hash.split('?')[0]===`#${path}`||(a.hash==='#/algorithms'&&path.startsWith('/algorithm/'))||(a.hash==='#/competitions'&&path.startsWith('/competition/'))||(a.hash==='#/read'&&path.startsWith('/read/'));if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.querySelector('#primary-nav').classList.remove('is-open');document.querySelector('#menu-toggle').setAttribute('aria-expanded','false');
 bindFilters();bindLab();bindCode(params);bindExperimentRecord(main,workedExample());document.querySelector('[data-print]')?.addEventListener('click',()=>window.print());
 if(focused){const input=main.querySelector(`form[data-filter] [name="${focused.name}"]`);input?.focus({preventScroll:true});if(input?.setSelectionRange&&focused.start!==null)input.setSelectionRange(focused.start,focused.end);}
 else if(params.get('section'))requestAnimationFrame(()=>document.getElementById(params.get('section'))?.scrollIntoView({block:'start'}));
 else window.scrollTo({top:0,behavior:'auto'});
}
function routeChange(){clearTimeout(pendingFilterTimer);if(lastHash===location.hash)return;lastHash=location.hash;if(data)render();}
window.addEventListener('resize',()=>{const area=document.querySelector('#lab-n');if(area){area.style.height='auto';area.style.height=(area.scrollHeight+area.offsetHeight-area.clientHeight)+'px';}});
window.addEventListener('hashchange',routeChange);window.addEventListener('popstate',routeChange);
document.querySelector('#menu-toggle').addEventListener('click',ev=>{const open=ev.currentTarget.getAttribute('aria-expanded')!=='true';ev.currentTarget.setAttribute('aria-expanded',String(open));document.querySelector('#primary-nav').classList.toggle('is-open',open);});
document.querySelector('.skip-link').addEventListener('click',ev=>{ev.preventDefault();main.focus();main.scrollIntoView();});
try{const response=await fetch(new URL('./data.json',document.baseURI));if(!response.ok)throw Error('读取内容失败');data=await response.json();lastHash=location.hash;render();}catch(err){main.innerHTML=`<div class="empty"><h1>研究手册未能打开</h1><p>${e(err.message)}。请通过本地预览或静态HTTP服务访问构建目录。</p></div>`;}
