// Routing and the interactive pages: the lab, the problem library, sources, code and search.
// The book itself (contents, home, chapter pages, figures) is in book.js.
import {lifecycleLabels,taskModelLabels,runLabels,problemInstances,filterProblemRecords,filterProblemInstances,renderLifecycleTag,renderCurrentEvents,renderCoverage,renderProblemInstances,renderProblemResources,renderLabProblemNotice,renderLabInstancePicker,renderProblemStatus,randomProblemsHTML,bindRandomProblems} from './problem-library.js';
import {renderExperimentRecord,bindExperimentRecord} from './experiment-record.js';
import {bindNative,nativeEngineLabels,nativeEngineLabel,challenge2018,loginHTML,bindLogin,accountLinkHTML,rememberAccount,recalledAccount} from './native.js';
import {escapeHTML as e,routeURL,parseRoute,searchMatch,relationship,relationshipLabels,evidenceTags,evidenceLabels,sourceState,sourceStateLabels,filterCompetitions,filterSources,verifiedSplit} from './lib.js';
import {bookModel,frame,homeHTML,contentsHTML,partHTML,guideHTML,articleHTML,renderFigures,bindAnimations,guideKinds,guideKindLabel,evidenceLabel,renumberLinks} from './book.js';
import {isEn,tr,applyLang,setLang,localizedData} from './i18n.js';
const main=document.querySelector('#main');
let rawData,data,book,showComments=()=>{},activeWorker,lastHash,pendingFilterTimer,labClock,labRunStarted,lastProgress,activeNativeView;
const siteName=()=>tr('整数分解','Integer Factorization');
// The account entry sits on the lab page, the only page that needs an account; it leads to #/login.
// Reading pages never asks the server; the login page and the lab report the real session.
let accountState={available:false,authenticated:false};
function paintAccount(){
 const link=document.querySelector('#account');if(!link)return;
 const onLogin=parseRoute(location.hash).path==='/login',view=accountLinkHTML(accountState,onLogin?'':location.hash);
 link.innerHTML=view.html;link.setAttribute('href',onLogin?location.hash:view.href);link.title=view.title;link.setAttribute('aria-label',view.title);link.classList.toggle('is-signed',view.signed);
 if(onLogin)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
}
function setAccount(session){accountState=session||{available:false,authenticated:false};rememberAccount(accountState);paintAccount();}
function applyChrome(){
 applyLang();
 const brandTitle=document.querySelector('.brand-text strong'),brandSub=document.querySelector('.brand-text small');
 if(brandTitle)brandTitle.textContent=siteName();
 if(brandSub)brandSub.textContent=tr('算法原理、图示、伪代码与实验库','Algorithms, Diagrams, Pseudocode & Lab');
 const skip=document.querySelector('.skip-link');if(skip)skip.textContent=tr('跳至正文','Skip to content');
 const menu=document.querySelector('#menu-toggle');if(menu)menu.textContent=tr('导航','Menu');
 const nav=document.querySelector('#primary-nav');
 if(nav){
  nav.setAttribute('aria-label',tr('主要导航','Main navigation'));
  const labels={contents:tr('知识地图','Knowledge Map'),algorithms:tr('算法库','Algorithms'),lab:tr('在线实验','Lab'),problems:tr('题库实战','Challenges')};
  nav.querySelectorAll('a[data-nav]').forEach(a=>{if(labels[a.dataset.nav])a.textContent=labels[a.dataset.nav];});
 }
 const s=document.querySelector('#site-search');
 if(s){s.placeholder=tr('搜索算法、原理、源码…','Search algorithms, theory, code…');s.setAttribute('aria-label',tr('全站搜索','Search site'));}
 const gh=document.querySelector('#github');if(gh){const l=tr('GitHub 仓库','GitHub repository');gh.title=l;gh.setAttribute('aria-label',l);}
 const lb=document.querySelector('#lang');
 if(lb){lb.textContent=isEn()?'中文':'EN';lb.title=isEn()?'切换到中文':'Switch to English';lb.setAttribute('lang',isEn()?'zh-CN':'en');lb.setAttribute('aria-label',lb.title);}
 const tb=document.querySelector('#theme');if(tb)tb.title=tr('切换明暗','Toggle light / dark theme');
 paintAccount();
 const fb=document.querySelector('#footer-brand');if(fb)fb.textContent=tr('OmniCAS · 整数分解知识库','OmniCAS · Integer Factorization Lab');
 const fs=document.querySelector('#footer-sources');if(fs)fs.textContent=tr('文献出处','References');
 const fp=document.querySelector('#footer-policy');if(fp)fp.textContent=tr('收录规则','Source Policy');
 const fc=document.querySelector('#footer-code');if(fc)fc.textContent=tr('GitHub 源码 ↗','GitHub Source ↗');
 const fcr=document.querySelector('#footer-crypto');if(fcr)fcr.textContent=tr('姊妹站：密码学 ↗','Sister site: Cryptography ↗');
}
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
const algTags=a=>evidenceTags(a).map(x=>tag(evidenceLabel(x),x)).join('');
const unique=values=>[...new Set(values.filter(x=>x!==null&&x!==undefined&&x!==''))].sort((a,b)=>String(a).localeCompare(String(b),'zh'));
const options=(values,selected,first=tr('全部','All'))=>`<option value="">${e(first)}</option>`+values.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${e(v)}" ${String(v)===String(selected)?'selected':''}>${e(t)}</option>`;}).join('');
function heading(kicker,title,desc=''){return `<div class="page-heading">${kicker?`<p class="eyebrow">${e(kicker)}</p>`:''}<h1>${e(title)}</h1>${desc?`<p class="lead">${e(desc)}</p>`:''}</div>`;}
function sourceLinks(item){return `<div class="source-links">${(item.sources||[]).map((s,i)=>ext(s,`原始地址 ${i+1}`)).join(' ')} ${item.sourceIds?.length?link(url('/sources',{q:item.sourceIds[0]}),'在出处表里查看','text-link'):''}</div>`;}
function coverageFor(id){return data.implementationCoverage?.rows?.find(x=>x.id===id);}
function comparisonArticle(){return data.articles?.find(x=>x.id==='benchmark-2018-comparison');}
function comparisonLink(cls='text-link'){return comparisonArticle()?link('#/read/benchmark-2018-comparison','各方法 60 秒对照的数据 →',cls):'';}
function practiceArticle(){return data.practiceCatalog&&data.articles?.find(article=>article.id==='algorithm-practices');}
function practiceFor(id){return practiceArticle()&&data.practiceCatalog.methods.find(method=>method.id===id);}
function practiceLink(id,cls='text-link'){
 const method=practiceFor(id);return method?link(url('/read/algorithm-practices',{section:`s-${id}`}),method.status==='scoped-practice-verified'?'可以重跑的小例 →':'没有实现的原因 →',cls):'';
}
function empty(route){return `<div class="empty"><h2>没有匹配的记录</h2><p>试试更短的关键词，或清除部分筛选条件。</p>${link(url(route),'清空筛选','button secondary')}</div>`;}
function pager(total,p,size,route){const pages=Math.ceil(total/size);if(pages<2)return '';return `<nav class="pager" aria-label="分页"><span>第 ${p} / ${pages} 页</span>${p>1?link(url(route,{...Object.fromEntries(parseRoute(location.hash).params),page:p-1}),'上一页','button secondary'):''}${p<pages?link(url(route,{...Object.fromEntries(parseRoute(location.hash).params),page:p+1}),'下一页','button secondary'):''}</nav>`;}
function workedExample(){return data.workedExamples?.find(x=>x.id==='cmsecc-2018-02');}
function exampleActions(x){return `<div class="actions example-actions">${link(url('/lab',{example:x.id,part:'original',execution:'recall',method:'ecm'}),'载入432位原数','button secondary')}${link(url('/lab',{example:x.id,part:'remaining',execution:'recall',method:'ecm'}),'载入 327 位余数','button secondary')}<a class="text-link" href="resources/content/data/cmsecc-2018-02.json" download>下载这份记录的数据 JSON ↓</a>${comparisonLink()}</div><p class="quiet example-hint">载入只填入整数，点击运行才开始计算。327 位余数是这份记录结束时的状态；后来又找到一个因子，见${link('#/read/case-2018','第 46 章')}。</p>`;}
function guides(){return data.guides||[];}
function chapterFor(id){return data.handbook?.chapters.find(c=>c.id===id);}
function guideFor(id){return guides().find(g=>g.id===id);}
function workbookLink(cls='button secondary'){return `<a class="${cls}" href="resources/algorithm-handbook.xlsx" download="整数算法原理手册.xlsx">${e(tr('下载 Excel（每种方法一张表）↓','Download Excel (one sheet per method) ↓'))}</a>`;}
// Appendix A: every method, filtered by the question it answers and by how established it is.
function algorithms(p){
 const group=p.get('chapter'),family=p.get('family'),ev=p.get('evidence'),kind=p.get('kind');
 const items=guides().filter(g=>{
  const a=data.algorithms.find(a=>a.id===g.id);
  return searchMatch({guide:g,method:a},p.get('q'))&&(!group||g.chapter===group)&&(!kind||g.kind===kind)&&(!family||a?.family===family)&&(!ev||(a?evidenceTags(a).includes(ev):ev==='decision'));
 });
 const groups=(data.handbook?.chapters||[]).filter(c=>items.some(g=>g.chapter===c.id));
 return heading(book.chapter('index','algorithms').label,tr('算法库','Algorithm Library'),isEn()?`All ${guides().length} primality & factoring algorithms. Filter by task or maturity, download the Excel handbook, or open any standalone algorithm page.`:`收录全部 ${guides().length} 种素性判定与整数分解算法。可按问题类型与成熟度筛选，下载 Excel 手册，或进入任意算法独立讲解页。`)+
 `<nav class="chapter-tabs" aria-label="${e(tr('方法分组','Method groups'))}">${link('#/algorithms',e(tr('全部','All')),!group?'current':'')}${(data.handbook?.chapters||[]).map(c=>link(url('/algorithms',{chapter:c.id}),e(c.title),group===c.id?'current':'')).join('')}</nav>`+
 `<form class="filters" data-filter="/algorithms">${group?`<input type="hidden" name="chapter" value="${e(group)}">`:''}<label class="search-field">${e(tr('搜索','Search'))}<input name="q" type="search" value="${e(p.get('q')||'')}" placeholder="${e(tr('如 光滑、合数见证、平方同余、小根','e.g. smooth, witness, square congruence, small roots'))}"></label><label>${e(tr('解决的问题','Task'))}<select name="kind">${options(Object.keys(guideKinds).map(k=>[k,guideKindLabel(k)]),kind)}</select></label><label>${e(tr('成熟程度','Maturity'))}<select name="evidence">${options([['decision',tr('素性检验与证书','Primality & Certificates')],...Object.keys(evidenceLabels).map(k=>[k,evidenceLabel(k)])],ev)}</select></label>${family?`<input type="hidden" name="family" value="${e(family)}">`:''}<button class="button" type="submit">${e(tr('筛选','Filter'))}</button>${link('#/algorithms',e(tr('清空','Reset')),'text-link')}${workbookLink('text-link')}</form><p class="result-count" role="status">${e(isEn()?`${items.length} methods`:`${items.length} 种方法`)}</p>`+
 (items.length?groups.map(c=>`<section class="catalog-chapter" id="chapter-${e(c.id)}"><div class="chapter-heading"><div><h2>${e(c.title)}</h2><p>${e(c.question)}</p></div></div><div class="guide-card-grid">${items.filter(g=>g.chapter===c.id).map(g=>{
  const a=data.algorithms.find(a=>a.id===g.id),chapter=book.chapter('guide',g.id);
  return link(url(`/algorithm/${g.id}`),`<div class="tag-row">${tag(guideKindLabel(g.kind))}${a?algTags(a):tag(tr('判定与证书','Primality & Cert'))}</div><h3>${e(chapter?.title||g.title)}</h3><p>${e(g.intuition)}</p><div class="guide-card-foot"><span>${e(chapter?.label||'')}</span><span>${e(tr('阅读 →','Read →'))}</span></div>`,'guide-card');
 }).join('')}</div></section>`).join(''):empty('/algorithms'));
}
function competitionList(p){
 const library=data.problemLibrary,view=['inputs','random'].includes(p.get('view'))?p.get('view'):'catalog';
 const matches=filterProblemRecords(data.competitions,p,library),instances=filterProblemInstances(data.competitions,p,library),entries=view==='inputs'?instances:[...matches];

 const params=view==='random'?{}:Object.fromEntries(p);delete params.page;
 const tabs=`<nav class="problem-views" aria-label="题库视图">${link(url('/competitions',{...params,view:'catalog'}),e(tr(`题目与竞赛（${data.competitions.length} 条）`,`Problems and competitions (${data.competitions.length})`)),view==='catalog'?'selected':'')}${link(url('/competitions',{...params,view:'inputs'}),e(tr(`可以载入的整数（${library?.instances?.length||0} 个）`,`Integers ready to load (${library?.instances?.length||0})`)),view==='inputs'?'selected':'')}${link(url('/competitions',{view:'random'}),e(tr('随机出题','Random problems')),view==='random'?'selected':'')}</nav>`;
 if(view==='random')return heading(book.chapter('problems','competitions').label,tr('随机出题','Random Problems'),tr('按设置即时生成练习题：定下素因子的个数和每个素因子的大小范围，或者直接取一个完全随机的整数。每道题都可以载入实验页。','Practice problems made on the spot: fix the number of prime factors and the size range of each one, or take a fully random integer. Every problem can be opened in the lab.'))+tabs+randomProblemsHTML(p);
 const rank={direct:0,related:1,pending:2,'not-direct':3};if(view==='catalog'&&!p.get('relation'))entries.sort((a,b)=>rank[relationship(a)]-rank[relationship(b)]);
 const size=12,pages=Math.max(1,Math.ceil(entries.length/size)),page=Math.min(pages,Math.max(1,Number(p.get('page'))||1)),items=entries.slice((page-1)*size,page*size);
 return heading(book.chapter('problems','competitions').label,'题库与竞赛','公开的整数分解题目与竞赛。直接要求分解的题排在前面；核对过的整数可以载入实验页。')+tabs+`<form class="filters" data-filter="/competitions"><input type="hidden" name="view" value="${view}"><label class="search-field">关键词<input name="q" type="search" value="${e(p.get('q')||'')}" placeholder="题名、年份、RSA、完整整数…"></label><label>赛事／系列<select name="series">${options(unique(data.competitions.map(x=>x.series)),p.get('series'))}</select></label><label>年份<select name="year">${options([...unique(data.competitions.map(x=>x.year)).reverse(),['none','常设／未限定年份']],p.get('year'))}</select></label><label>相关程度<select name="relation">${options(Object.entries(relationshipLabels),p.get('relation'))}</select></label><label>当前状态<select name="state">${options(Object.entries(lifecycleLabels),p.get('state'))}</select></label><label>输入条件<select name="model">${options(Object.entries(taskModelLabels),p.get('model'))}</select></label><label>数据就绪<select name="ready">${options([['yes','仅有可载入整数']],p.get('ready'),'全部题目与缺口')}</select></label><label>本站实测<select name="run">${options(Object.entries(runLabels),p.get('run'))}</select></label><button type="submit" class="button">筛选题目</button>${link(url('/competitions',{view}),'清空','text-link')}</form><p class="result-count" role="status">${view==='inputs'?`${instances.length} 个整数实例`:`${matches.length} 条题目／题源记录，匹配 ${instances.length} 个整数实例`} · 筛选可通过地址分享</p>`+(items.length?(view==='inputs'?renderProblemInstances(items,{title:'选择一个数学输入'}):`<div class="competition-list">${items.map(x=>{const samples=problemInstances(library,x.id);return `<article class="competition-card"><div class="record-meta"><span>${e(x.year||'常设／平台')}</span>${tag(relationshipLabels[relationship(x)],relationship(x))}</div><div class="tag-row">${renderLifecycleTag(x,library)}</div><p class="quiet">${e(x.series)}</p><h2>${link(url(`/competition/${x.id}`),e(x.title))}</h2><p>${e(x.relationship)}</p><p class="quiet">${samples.length?`可以载入 ${samples.length} 个整数`:'没有可以直接载入的整数'} · ${e(x.readiness)}</p>${link(url(`/competition/${x.id}`),'原题与可载入的整数 →','text-link')}</article>`;}).join('')}</div>`)+pager(entries.length,page,size,'/competitions'):empty('/competitions'))+(view==='catalog'?`<section class="section" id="current-events">${renderCurrentEvents(library)}</section><section class="section">${renderCoverage(library)}</section>`:'');
}
function competition(id){
 const x=data.competitions.find(x=>x.id===id);if(!x)return notFound();const library=data.problemLibrary,samples=problemInstances(library,id),stateCheckedAt=library?.currentEvents?.find(event=>event.competitionIds?.includes(id))?.checkedAt;
 return `<div class="breadcrumb">${link('#/competitions','← 题库与竞赛')}</div>`+heading(`${x.series} · ${x.year||'常设／未限定年份'}`,x.title,x.relationship)+`<div class="tag-row">${tag(relationshipLabels[relationship(x)],relationship(x))}${renderLifecycleTag(x,library)}<span class="quiet">查到 ${e(stateCheckedAt||x.checkedAt)}</span></div><div class="detail-grid"><article>${renderProblemStatus(library,id)}${renderProblemInstances(samples)}${renderProblemResources(library,id)}<section class="detail-section"><h2>这道题</h2><p>${e(x.summary)}</p><div class="note"><b>${e(x.readiness)}</b></div></section><section class="detail-section"><h2>题面、解答与运行情况</h2><dl class="facts status-facts">${field('题面与数据',x.problemStatus||x.sourceStatus)}${field('赛事与信息核验',x.informationStatus)}${field('解答状态',x.answerStatus)}${field('运行／复现状态',x.runStatus)}</dl>${x.exampleId?link(url(`/read/${x.exampleId}`),'这道题的逐步记录 →','button secondary'):''}</section>${x.missing?`<section class="detail-section"><h2>还缺什么</h2><p>${e(x.missing)}</p></section>`:''}<section class="detail-section"><h2>出处</h2>${sourceLinks(x)}<p class="quiet">原题与数据不随本书提供，请从原始地址取得。</p></section></article><aside class="side-note"><h2>动手之前</h2><p>先确认题目是单纯分解一个数，还是给了别的信息：已知结构、泄露的比特、多个模数、可以交互。位数相同不代表难度相同；实验页只载入 N，不会用到题目里的其他信息。</p><p>公布的参考答案不会传给算法。</p>${link('#/read/case-2018','一个 432 位整数的完整例子 →','text-link')}${link('#/read/competitions','竞赛与挑战的调查 →','text-link')}</aside></div>`;
}
const fileLike=/\.(?:pdf|html?|md|txt|json|csv)$/i;
// A source registered under a file name is shown by its address instead.
function sourceTitle(x){
 if(!fileLike.test(x.title)&&x.title!==x.id)return x.title;
 try{const u=new URL(x.url);return decodeURIComponent(u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/$/,''));}catch{return x.title;}
}
function sources(p){
 const matches=filterSources(data.sources,p),size=30,pages=Math.max(1,Math.ceil(matches.length/size)),page=Math.min(pages,Math.max(1,Number(p.get('page'))||1));
 return heading(book.chapter('sources','sources').label,'出处',`全书引用的论文、文档、题目与数据，共 ${data.sources.length} 条；同一份原文可能因不同章节的引用出现多次。原文不随本书提供，请从给出的地址取得。`)+
 `<form class="filters" data-filter="/sources"><label class="search-field">搜索<input type="search" name="q" value="${e(p.get('q')||'')}" placeholder="标题、作者、编号或网址"></label><label>主题<select name="category">${options(unique(data.sources.map(x=>x.category)),p.get('category'))}</select></label><label>取得情况<select name="status">${options(Object.entries(sourceStateLabels),p.get('status'))}</select></label><button class="button" type="submit">筛选</button>${link('#/sources','清空','text-link')}</form><p class="result-count" role="status">${matches.length} 条 · 查到 ${e(data.manifest.checkedAt)}</p>`+
 (matches.length?`<div class="source-list">${matches.slice((page-1)*size,page*size).map(x=>`<article class="source-row"><div class="source-id">${e(x.id)}<span>${e(x.category)}</span></div><div><h2>${ext(x.url,sourceTitle(x))}</h2><p>${e(x.status)}</p>${x['缺口']||x.missing?`<p class="gap">尚缺：${e(x['缺口']||x.missing)}</p>`:''}<div class="source-url">${e(x.url)}</div><details><summary>记录的字段</summary><dl class="facts">${field('类型',x['来源类型']||x.recordType)}${field('查阅日期',x.checkedAt)}${field('存档的 SHA-256',x.SHA256||x.sha256||'没有存档')}</dl></details></div></article>`).join('')}</div>${pager(matches.length,page,size,'/sources')}`:empty('/sources'))+`<p class="note">${link('#/read/source-policy','出处是按什么规则记录的 →')}</p>`;
}
function code(p){
 const file=data.code.includes(p.get('path'))?p.get('path'):'algorithms/rho.py';
 return heading(book.chapter('code','code').label,'源码','本书的算法实现、测试，以及调用外部工具的适配代码。选一个文件阅读或下载。')+
 `<div class="code-tools"><label>文件<select id="code-select">${options(data.code,file,'选择文件')}</select></label><div class="actions"><a class="button" href="code/${e(file)}" download="${e(file.split('/').at(-1))}">下载此文件</a><button class="button secondary" id="copy-code">复制</button>${link('#/read/implementations','各实现的范围 →','text-link')}</div></div><p class="quiet">${ext('https://github.com/OmniCAS/integer-factorization-lab','完整的源码仓库（需要访问权限）')}</p><div class="code-caption"><code>${e(file)}</code><span id="code-info" role="status">正在读取…</span></div><pre class="source-code" tabindex="0"><code id="source-code"></code></pre>`;
}
const primalityMethods=['aks','trial-prime','primality','pocklington'];
const primalityName=id=>isEn()?({aks:'AKS','trial-prime':'Trial-Division Primality',primality:'Miller–Rabin',pocklington:'Pocklington'}[id]||id):({aks:'AKS','trial-prime':'试除素性判断',primality:'Miller–Rabin',pocklington:'Pocklington'}[id]||id);
const browserAlgorithmOptions=method=>`<optgroup label="${e(tr('素性检验','Primality Testing'))}">${data.primality.map(c=>`<option value="${e(c.id)}" ${method===c.id?'selected':''}>${e(c.name)} · ${e(c.guarantee)}</option>`).join('')}</optgroup><optgroup label="${e(tr('整数分解','Integer Factoring'))}">${[['rho',tr('Pollard ρ · 寻找因子','Pollard ρ · Find a factor')],['fermat',tr('Fermat · 平方差分解','Fermat · Difference of squares')],['pminus1',tr('p−1 · 寻找因子','Pollard p−1 · Find a factor')],['trial',tr('试除 · 寻找因子','Trial Division · Find a factor')]].map(([v,t])=>`<option value="${v}" ${method===v?'selected':''}>${e(t)}</option>`).join('')}</optgroup>`;
const nativeAlgorithmOptions=(method,ids=Object.keys(nativeEngineLabels))=>`<optgroup label="${e(tr('服务器端原生引擎','Server Native Engines'))}">${ids.map(id=>`<option value="${e(id)}" ${method===id?'selected':''}>${e(nativeEngineLabel(id))}</option>`).join('')}</optgroup>`;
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
 return `<div class="lab-head">`+heading(book.chapter('lab','lab').label,tr('在线实验','Online Lab'),tr('输入一个整数，选一种方法运行：在本机浏览器里跑，或者交给服务器上的原生引擎。','Enter an integer and pick a method: run it in your own browser, or hand it to the native engines on the server.'))+`<a id="account" class="icon-button account-link" href="#/login"></a></div><div id="lab-problem-context">${renderLabProblemNotice(selectedContext)}</div><div class="lab-grid"><section class="lab-input lab-composer"><form id="lab-form"><div class="lab-number">
 <label>${e(tr('整数 N','Integer N'))}<textarea id="lab-n" name="n" inputmode="numeric" rows="2" wrap="soft" spellcheck="false" required aria-describedby="lab-limit">${e(n)}</textarea></label><div class="lab-number-meta"><small id="lab-limit"></small><span class="lab-size" id="lab-size" aria-live="polite"></span></div><div class="lab-load">${renderLabInstancePicker(data.problemLibrary,selectedContext?.id)}<div class="lab-challenge"><button class="chip" type="button" id="lab-load-challenge">${e(tr('2018 题目 · 432 位','2018 challenge · 432 digits'))}</button><button class="chip" type="button" id="lab-load-remainder">${e(tr('327 位余数','327-digit cofactor'))}</button><a class="chip" href="#/competitions?view=random">${e(tr('随机出题','Random problem'))}</a><a class="text-link" href="#/read/case-2018">${e(tr('这个数的分解过程','How this number was factored'))}${isEn()?` (${e(book.chapter('article','case-2018')?.label??'')})`:`（${e(book.chapter('article','case-2018')?.label??'')}）`} →</a></div></div></div>
 <div class="lab-run">
 <div class="lab-field lab-exec"><span id="lab-exec-label">${e(tr('执行位置','Run on'))}</span><div class="segmented" role="group" aria-labelledby="lab-exec-label" data-segmented="lab-execution"><button type="button" data-value="browser">${e(tr('本机浏览器','This browser'))}</button><button type="button" data-value="recall">${e(tr('服务器','Server'))}</button></div><select name="execution" id="lab-execution" class="lab-exec-select" tabindex="-1" aria-hidden="true"><option value="browser" ${execution==='browser'?'selected':''}>${e(tr('本机浏览器','This browser'))}</option><option value="recall" ${execution==='recall'?'selected':''}>${e(tr('服务器端原生引擎','Server · native engines'))}</option></select></div>
 <label class="lab-field lab-method">${e(tr('算法','Algorithm'))}<select name="method" id="lab-method">${execution==='recall'?nativeAlgorithmOptions(method):browserAlgorithmOptions(method)}</select></label>
 <div class="actions lab-actions"><button class="button" id="run-factor" type="submit">${e(tr('运行实验 →','Run →'))}</button><button class="button secondary" id="stop-factor" type="button" disabled>${e(tr('停止','Stop'))}</button></div></div>
 <div class="lab-hints"><p id="lab-method-note"></p><p id="lab-running-policy"></p></div>
 <details class="lab-settings"><summary>${e(tr('计算设置','Computation Settings'))}</summary><div class="lab-settings-body"><label id="lab-mode-label">${e(tr('运行方式','Run mode'))}<select name="mode" id="lab-mode"><option value="continuous" ${continuous?'selected':''}>${e(tr('持续计算 · 不设自动上限','Continuous · No auto cap'))}</option><option value="bounded" ${!continuous?'selected':''}>${e(tr('自行设置停止条件','Custom stop limits'))}</option></select></label><div class="lab-limit-fields" id="lab-limit-fields"><label>${e(tr('步数上限','Step limit'))}<input type="number" name="budget" min="0" max="9007199254740991" step="1" value="${e(p.get('budget')||'100000000')}" required><small id="lab-operations-note">${e(tr('0表示不设上限，计数不是位运算复杂度。','0 means unlimited; counts steps, not bit ops.'))}</small></label><label>${e(tr('自动停止（秒）','Auto-stop (sec)'))}<input type="number" name="seconds" min="0" step="any" value="${e(p.get('seconds')||'60')}" required><small>${e(tr('0表示不自动计时停止。','0 disables the timer.'))}</small></label><label>${e(tr('AKS阶参数上限','AKS max r'))}<input type="number" name="maxR" min="0" max="9007199254740991" step="1" value="${e(p.get('maxR')||'16384')}" required><small>${e(tr('0表示不设人为上限，仅用于AKS。','0 means unlimited; AKS only.'))}</small></label></div><label id="lab-seed-label">${e(tr('随机种子','Random seed'))}<input name="seed" inputmode="numeric" pattern="-?[0-9]{1,20}" value="${e(p.get('seed')||'0')}" required><small id="lab-seed-note"></small></label></div></details>
</form><div id="native-panel" hidden></div>
</section>
 <section class="lab-output" aria-labelledby="lab-result-title"><p class="eyebrow" id="lab-algorithm-title">${e(execution==='recall'?nativeEngineLabel(method):isPrime?primalityName(method):tr('整数分解实验','Factoring Lab'))}</p><h2 id="lab-result-title">${e(tr('等待一个输入','Waiting for input'))}</h2><div id="lab-result" role="status" aria-live="polite"><p>${e(tr('运行后查看所选算法、精确整数、判定依据与工作量。','Run a method to see exact results, witnesses, and step counts.'))}</p></div></section></div>
 <details class="lab-reading"><summary>${e(tr('怎样读结果：三种说法','How to read the output'))}</summary><div class="explain-grid"><div><b>${e(tr('严格判定与可能素数','Proven Prime vs. Probable Prime'))}</b><p>${e(tr('AKS与完整试除在必要步骤完成后给出确定性结论；Pocklington在证明条件成立后给出严格证书。Miller–Rabin在N小于2⁶⁴时也能确定判定；超过该范围时，本实验只报告有限轮通过，不能当作素数证明。','AKS and complete trial division give deterministic verdicts; Pocklington outputs a verifiable certificate. Miller–Rabin is deterministic below 2⁶⁴ and reports probable primality above it.'))}</p></div><div><b>${e(tr('合数证据与分解','Compositeness Witness vs. Factorization'))}</b><p>${e(tr('完全幂、非平凡因子、失败的多项式同余或Miller–Rabin见证都可给出合数证据。见证不一定是因子；分解结果也需要另查素性。','A perfect power, nontrivial divisor, failed polynomial congruence, or Miller–Rabin witness proves compositeness. A witness need not yield a factor, and returned factors still need primality verification.'))}</p></div><div><b>${e(tr('未完成就是未完成','Incomplete Means Inconclusive'))}</b><p>${e(tr('默认不设步数、时间或AKS阶参数的人为上限；也可在计算设置中自行指定。手动停止、自设上限或真实平台资源不足时不提供完成结论。0与1既不是素数，也不是合数。','No artificial step or time cap is imposed by default unless configured. Manual stops, budget limits, or platform constraints never claim primality. 0 and 1 are neither prime nor composite.'))}</p></div></div>${link('#/read/implementations',isEn()?`Implementation scope (${e(book.chapter('article','implementations')?.label??'')}) →`:`各实现的范围（${e(book.chapter('article','implementations')?.label??'')}）→`,'text-link')}</details>`;
}
function search(p){
 const q=p.get('q')||'';
 const methods=guides().filter(g=>searchMatch(g,q)).map(g=>({href:url(`/algorithm/${g.id}`),title:`${book.chapter('guide',g.id)?.label||''} ${book.chapter('guide',g.id)?.title||g.title}`,text:g.intuition}));
 const articles=data.articles.filter(x=>searchMatch({title:x.title,text:x.text},q)).map(x=>{const chapter=book.chapter('article',x.id);return {href:url(`/read/${x.id}`),title:chapter?`${chapter.label} ${chapter.title}`:x.title,text:x.summary};});
 const problems=filterProblemRecords(data.competitions,new URLSearchParams({q}),data.problemLibrary).map(x=>({href:url(`/competition/${x.id}`),title:x.title,text:x.relationship}));
 const refs=data.sources.filter(x=>searchMatch(x,q)).map(x=>({href:url('/sources',{q:x.id}),title:sourceTitle(x),text:x.status}));
 const groups=[[tr('方法','Methods'),methods,'/algorithms'],[tr('章节','Chapters'),articles,null],[tr('题目','Problems'),problems,'/competitions'],[tr('出处','Sources'),refs,'/sources']];
 return heading('',tr('搜索','Search'),'')+`<form class="filters" data-filter="/search"><label class="search-field">${e(tr('搜索全书','Search site'))}<input autofocus type="search" name="q" value="${e(q)}" placeholder="${e(tr('如 平方同余、Coppersmith、量子模拟','e.g. smooth, Coppersmith, GNFS, quantum'))}"></label><button class="button" type="submit">${e(tr('搜索','Search'))}</button></form>`+
 (!q?`<div class="suggestions">${(isEn()?['smooth','Coppersmith','GNFS','ECM','RSA']:['平方同余','光滑','Coppersmith','数域筛','RSA']).map(x=>link(url('/search',{q:x}),e(x),'tag')).join('')}</div>`
 :`<p class="result-count" role="status">${groups.map(([title,items])=>`${title} ${items.length}`).join(' · ')}</p><div class="search-groups">${groups.map(([title,items,more])=>`<section><h2>${title} <small>${items.length}</small></h2>${items.length?items.slice(0,more?10:items.length).map(x=>link(x.href,`<b>${e(x.title)}</b><small>${e(x.text)}</small>`,'search-result')).join(''):`<p class="quiet">${e(tr('没有匹配','No matches'))}</p>`}${more&&items.length>10?link(url(more,{q}),e(tr('全部结果 →','View all →')),'text-link'):''}</section>`).join('')}</div>`);
}
function notFound(){return heading('',tr('没有这一页','Page Not Found'),tr('地址可能已经改了。','The route may have changed.'))+`<div class="actions">${link('#/contents',e(tr('目录','Contents')),'button primary')}${link('#/search',e(tr('搜索','Search')),'button')}</div>`;}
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
 const native=bindNative({form,result:document.querySelector('#lab-result'),title:document.querySelector('#lab-result-title'),runButton:document.querySelector('#run-factor'),stopButton:document.querySelector('#stop-factor'),onSession:setAccount,onEngines:engines=>{
  nativeRegistry=engines;const ids=engines.filter(x=>typeof x==='string'||x.available!==false).map(x=>typeof x==='string'?x:x.id);
  if(ids.length)nativeIds=ids;
  if(executionSelect.value==='recall'){const selected=methodSelect.value;methodSelect.innerHTML=nativeAlgorithmOptions(nativeIds.includes(selected)?selected:'flint',nativeIds);updateMethod();}
 },onPrimeCandidate:value=>{numberInput.value=value;if(!primalityMethods.includes(methodSelect.value))methodSelect.value='pocklington';numberInput.dispatchEvent(new Event('input',{bubbles:true}));updateMethod();},onJobSelected:job=>{
  numberInput.value=job.n;methodSelect.value=job.algorithm;form.elements.seed.value=job.seed||'0';const limits=job.limits||{};modeSelect.value=limits.seconds||limits.operations?'bounded':'continuous';form.elements.seconds.value=limits.seconds||0;form.elements.budget.value=limits.operations||0;nativeChoice=job.algorithm;updateMethod();numberInput.dispatchEvent(new Event('input',{bubbles:true}));
 }});activeNativeView=native;
 // The two-way switch drives the execution select; the select remains the single source of truth.
 const segments=[...form.querySelectorAll('[data-segmented="lab-execution"] button')],paintSegments=()=>segments.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===executionSelect.value)));
 segments.forEach(b=>b.addEventListener('click',()=>{if(executionSelect.value===b.dataset.value)return;executionSelect.value=b.dataset.value;executionSelect.dispatchEvent(new Event('change',{bubbles:true}));}));executionSelect.addEventListener('change',paintSegments);paintSegments();
 const sizeNote=form.querySelector('#lab-size'),paintSize=()=>{const v=numberInput.value.trim();if(!sizeNote)return;if(!/^\d+$/.test(v)){sizeNote.textContent='';return;}const digits=v.replace(/^0+(?=\d)/,'').length,bits=BigInt(v).toString(2).length;sizeNote.textContent=tr(`${digits} 位 · ${bits} 比特`,`${digits} digits · ${bits} bits`);};
 numberInput.addEventListener('input',paintSize);paintSize();
 numberInput.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&(ev.metaKey||ev.ctrlKey)){ev.preventDefault();form.requestSubmit?.();}});
 form.querySelector('#lab-problem-instance')?.addEventListener('change',ev=>{if(ev.target.value)form.querySelector('#lab-load-instance').click();});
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
  document.querySelector('#lab-operations-note').textContent=remote&&!supported?tr('此原生引擎不提供内部操作计数；可设置时间预算并中断阻塞计算。','This native engine does not report internal step counts; use the time budget instead.'):tr('0表示不设上限；操作定义取决于算法，多进程ρ合计实际递推次数。','0 means unlimited; step definition depends on the algorithm.');
  document.querySelector('#lab-running-policy').textContent=remote?(continuous?tr('原生任务持续运行，不设自动上限。发现因子后分别验证，关闭网页不会停止服务器作业。','Native job runs continuously without an automatic cap. Closing the tab will not stop the server job.'):tr('按本轮预算运行；中断保留已发现因子，可切算法和预算后继续。更改设置后点击结果区的继续按钮生效。','Runs within this round’s budget; found factors are preserved so you can switch methods and resume.')):continuous?tr('持续计算：不设步数、时间或AKS阶参数上限。点击停止或关闭页面结束。','Continuous mode: no step, time, or AKS r cap. Click Stop or close the page to halt.'):tr('仅在达到你设置的停止条件时中止；上限设为0表示不设该项上限。','Halts only when your configured stop limits are reached; 0 disables a limit.');
 };
 modeSelect.addEventListener('change',()=>{if(activeWorker)stopWorker(tr('运行方式已改变；请重新运行。','Run mode changed; please run again.'));updateLimits();});
 const updateMethod=()=>{
  const primality=primalityMethods.includes(methodSelect.value);
  document.querySelector('#lab-limit').textContent=primality?tr('完整读取十进制非负整数，不截断位数；0与1不是素数。','Reads the full decimal non-negative integer without truncation; 0 and 1 are not prime.'):tr('完整读取十进制整数，不截断位数；分解要求N至少为2。','Reads the full decimal integer without truncation; factoring requires N ≥ 2.');
  document.querySelector('#lab-method-note').textContent=({
   aks:tr('AKS：完整执行确定性步骤；默认不设阶参数上限，多项式阶段可能耗时很长。','AKS: runs full deterministic checks; polynomial congruences can be slow on larger inputs.'),
   'trial-prime':tr('完整试除：检查至平方根，完成后严格判定素数或合数。','Complete trial division up to √N; gives a deterministic prime/composite verdict.'),
   primality:tr('Miller–Rabin：N < 2⁶⁴时为确定性检验；大数通过16轮仅为可能素数。','Miller–Rabin: deterministic for N < 2⁶⁴; 16 passing rounds on larger N indicate a probable prime.'),
   pocklington:tr('Pocklington：完整分解N−1、证明因子素性并验证证书；全部条件成立才严格确认素数。','Pocklington: factors N−1, verifies factor primality, and checks a deterministic primality certificate.')
  })[methodSelect.value]||tr('只寻找一对非平凡因子，不承诺完成全部素因数分解。','Finds one nontrivial split; does not guarantee full prime factorization.');
  const remote=executionSelect.value==='recall';
  if(remote)document.querySelector('#lab-method-note').textContent=({
   rho:tr('不同种子多进程并发搜索。每找到一个因子立即输出，再分别验证素性并处理余数。','Multi-process search across distinct seeds; streams each discovered factor and verifies its primality.'),
   ecm:tr('不同曲线多进程并发搜索，发现因子后立即输出并验证素性。','Multi-process search across random elliptic curves; outputs and verifies factors as found.'),
   flint:tr('FLINT内部没有逐因子回调；批量分解返回后逐项验证。需要边搜索边看因子时，可选择ρ或ECM。','FLINT returns factors in a batch and verifies each; choose ρ or ECM for streaming discovery.'),
   aks:tr('原生AKS并行验证多项式同余，完整执行确定性步骤；不以概率检验替代。','Native parallel AKS polynomial congruence check; strictly deterministic.'),
   primality:tr('小于2⁶⁴使用确定性底数；更大的数通过有限轮检验仍只标可能素数。','Deterministic bases below 2⁶⁴; probable prime above.'),
   pocklington:tr('分解N−1并验证Pocklington证书；全部严格条件通过才确认素数。','Factors N−1 and checks a full Pocklington primality certificate.')
  })[methodSelect.value];
  document.querySelector('#lab-algorithm-title').textContent=remote?nativeEngineLabel(methodSelect.value):primalityMethods.includes(methodSelect.value)?primalityName(methodSelect.value):(methodSelect.selectedOptions?.[0]?.textContent||tr('整数分解实验','Factoring Lab')).split(' · ')[0];
  const usesSeed=['primality','rho','ecm'].includes(methodSelect.value);form.elements.seed.disabled=!usesSeed;
  document.querySelector('#lab-seed-note').textContent=usesSeed?tr('用于ρ、ECM与大数Miller–Rabin的可复现实验。','Used for reproducible ρ, ECM, and large Miller–Rabin runs.'):tr('所选算法不使用随机种子。','The selected algorithm does not use a random seed.');
  document.querySelector('#lab-seed-label').hidden=!usesSeed;form.querySelector('.lab-settings').hidden=false;native.methodChanged(methodSelect.value);updateLimits();
 };
 methodSelect.addEventListener('change',()=>{
  updateMethod();if(executionSelect.value==='recall')return;stopWorker();document.querySelector('#lab-result-title').textContent=tr('等待运行','Ready');
  document.querySelector('#lab-result').textContent=tr('方法已切换，请运行后查看本次结果。','Method switched; click Run to start.');
 });
 executionSelect.addEventListener('change',()=>{
  stopWorker();
  if(displayedExecution==='browser')browserChoice=methodSelect.value;else nativeChoice=methodSelect.value;
  displayedExecution=executionSelect.value;
  methodSelect.innerHTML=displayedExecution==='recall'?nativeAlgorithmOptions(nativeChoice,nativeIds):browserAlgorithmOptions(browserChoice);
  if(displayedExecution==='recall')native.activate();else native.deactivate();
  updateMethod();document.querySelector('#lab-result-title').textContent=tr('等待运行','Ready');document.querySelector('#lab-result').textContent=tr('输入和设置已保留，选择运行开始计算。','Input and settings preserved; click Run to start.');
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
    result.innerHTML=`<p class="quiet">${e(tr('所选算法：','Algorithm: '))}${e(primalityName(r.method))}</p><p><code>${e(r.n)}</code></p><p>${explanation}</p>`;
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
// The chapter of the book a route belongs to, for the table of contents and the top bar.
const special={'/lab':['lab','lab'],'/competitions':['problems','competitions'],'/algorithms':['index','algorithms'],'/sources':['sources','sources'],'/code':['code','code']};
function decorateArticle(id){
 const example=workedExample();
 if(example?.id!==id)return html=>html;
 return html=>exampleActions(example)+html.replace('<h2 id="s-这一次实验的完整过程">这一次实验的完整过程</h2>',`<h2 id="s-这一次实验的完整过程">这一次实验的完整过程</h2>${renderExperimentRecord(example)}`);
}
function page(path,params){
 if(path==='/'||path==='')return {html:homeHTML(book,data),title:'',home:true};
 if(path==='/contents')return {html:contentsHTML(book),title:tr('知识地图','Knowledge Map'),current:'contents',wide:true,noToc:true};
 if(path.startsWith('/part/')){const part=book.part(path.split('/')[2]);return part?{html:partHTML(book,data,part),title:[part.label,part.title].filter(Boolean).join(' '),current:part}:null;}
 if(path.startsWith('/algorithm/')){const view=guideHTML(book,data,path.split('/')[2]);return view&&{...view,current:view.chapter};}
 if(path.startsWith('/read/')){const id=path.split('/')[2],view=articleHTML(book,data,id,params,decorateArticle(id));return view&&{...view,current:view.chapter,cls:workedExample()?.id===id?'experiment-example':''};}
 if(path.startsWith('/competition/')){const id=path.split('/')[2];return data.competitions.some(x=>x.id===id)?{html:competition(id),title:data.competitions.find(x=>x.id===id).title,current:book.chapter('problems','competitions'),wide:true,noToc:true}:null;}
 if(special[path]){const chapter=book.chapter(...special[path]);const html={'/lab':lab,'/competitions':competitionList,'/algorithms':algorithms,'/sources':sources,'/code':code}[path](params);return {html,title:`${chapter.label} ${chapter.title}`,current:chapter,wide:true,noToc:true};}
 if(path==='/search')return {html:search(params),title:tr('搜索','Search'),wide:true,noToc:true};
 if(path==='/login')return {html:loginHTML(params),title:tr('登录','Sign in'),wide:true,noToc:true};
 return null;
}
function navKey(path,view){
 if(path==='/algorithms')return 'algorithms';
 if(path==='/lab')return 'lab';
 if(path==='/competitions'||path.startsWith('/competition/'))return 'problems';
 if(path==='/code')return 'code';
 if(path==='/login')return 'lab';
 return view.home||path==='/search'||path==='/sources'?'':'contents';
}
function bindAlgorithmEnhancements(){
 main.querySelectorAll('[data-copy-pseudo]').forEach(btn=>{
  btn.addEventListener('click',async()=>{
   const code=btn.closest('.pseudocode-card')?.querySelector('code')?.textContent||'';
   try{await navigator.clipboard.writeText(code);btn.textContent=tr('已复制','Copied');setTimeout(()=>{btn.textContent=tr('复制伪代码','Copy');},1400);}catch{btn.textContent=tr('请手动复制','Copy manually');}
  });
 });
 main.querySelectorAll('details[data-inline-code]').forEach(box=>{
  box.addEventListener('toggle',async()=>{
   if(!box.open||box.dataset.loaded)return;
   box.dataset.loaded='1';
   const file=box.dataset.inlineCode,pre=box.querySelector('code');
   if(!pre)return;
   pre.textContent=tr('正在加载源码…','Loading source…');
   try{
    const res=await fetch(new URL(`code/${file}`,document.baseURI));
    if(!res.ok)throw Error();
    pre.textContent=await res.text();
   }catch{pre.textContent=tr('源码暂不可读，请先构建站点后重试。','Source unavailable.');}
  });
 });
 main.querySelectorAll('[data-stepper]').forEach(box=>{
  const items=[...box.querySelectorAll('[data-step-item]')];
  if(!items.length)return;
  const status=box.querySelector('[data-step-status]'),playBtn=box.querySelector('[data-step-play]');
  let idx=-1,timer=null;
  const stop=()=>{if(timer){clearInterval(timer);timer=null;}if(playBtn)playBtn.textContent=`▶ ${tr('自动演示','Auto-play')}`;};
  const paint=()=>{
   items.forEach((li,i)=>{
    li.classList.toggle('stepper-active',idx>=0&&i===idx);
    li.classList.toggle('stepper-done',idx>=0&&i<idx);
    li.classList.toggle('stepper-pending',idx>=0&&i>idx);
   });
   if(status)status.textContent=idx<0?(isEn()?`${items.length} steps`:`共 ${items.length} 步`):(isEn()?`Step ${idx+1} / ${items.length}`:`第 ${idx+1} / ${items.length} 步`);
  };
  box.querySelector('[data-step-prev]')?.addEventListener('click',()=>{stop();idx=idx<=0?0:idx-1;paint();});
  box.querySelector('[data-step-next]')?.addEventListener('click',()=>{stop();idx=idx<0?0:Math.min(items.length-1,idx+1);paint();});
  box.querySelector('[data-step-all]')?.addEventListener('click',()=>{stop();idx=-1;paint();});
  playBtn?.addEventListener('click',()=>{
   if(timer){stop();return;}
   if(idx<0||idx>=items.length-1)idx=0;
   paint();playBtn.textContent=`⏸ ${tr('暂停','Pause')}`;
   timer=setInterval(()=>{if(!box.isConnected||idx>=items.length-1){stop();return;}idx++;paint();},1200);
  });
 });
}
async function render({preserveScroll=false}={}){
 applyChrome();
 data=localizedData(rawData);
 book=bookModel(data);
 activeNativeView?.dispose();activeNativeView=null;
 const focused=document.activeElement?.closest('form[data-filter]')?{name:document.activeElement.name,start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;
 stopWorker();const {path,params}=parseRoute(location.hash);
 if(path==='/read'){navigate('/contents',{},true);return;}
 const view=page(path,params)||{html:notFound(),title:tr('没有这一页','Page Not Found'),wide:true,noToc:true};
 main.innerHTML=renumberLinks(book,view.home?view.html:frame(book,view.current??null,view.html,{aside:view.aside,wide:view.wide,noToc:view.noToc}));
 if(view.cls)main.querySelector('article.prose')?.classList.add(view.cls);
 document.title=view.title?`${view.title} · ${siteName()}`:siteName();
 const key=navKey(path,view);
 document.querySelectorAll('#primary-nav a').forEach(a=>{if(a.dataset.nav===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.querySelector('#primary-nav').classList.remove('is-open');document.querySelector('#menu-toggle').setAttribute('aria-expanded','false');
 const box=document.querySelector('#site-search');if(box&&document.activeElement!==box)box.value=path==='/search'?params.get('q')||'':'';
 renderFigures(main,data);
 bindAnimations(main);
 bindAlgorithmEnhancements();
 void showComments(location.hash,main);
 bindFilters();bindLab();bindCode(params);bindRandomProblems(main,{navigate,remember:(path,query)=>{history.replaceState(null,'',url(path,query));lastHash=location.hash;}});bindLogin(main,{navigate,onChange:setAccount});paintAccount();bindExperimentRecord(main,workedExample());
 main.querySelector('.book-left .current')?.scrollIntoView({block:'nearest'});
 if(preserveScroll)return;
 if(focused){const input=main.querySelector(`form[data-filter] [name="${focused.name}"]`);input?.focus({preventScroll:true});if(input?.setSelectionRange&&focused.start!==null)input.setSelectionRange(focused.start,focused.end);}
 else if(params.get('section'))requestAnimationFrame(()=>document.getElementById(params.get('section'))?.scrollIntoView({block:'start'}));
 else window.scrollTo({top:0,behavior:'auto'});
}
function routeChange(){clearTimeout(pendingFilterTimer);if(lastHash===location.hash)return;lastHash=location.hash;if(rawData)render();}
accountState=recalledAccount();
applyChrome();
window.addEventListener('resize',()=>{const area=document.querySelector('#lab-n');if(area){area.style.height='auto';area.style.height=(area.scrollHeight+area.offsetHeight-area.clientHeight)+'px';}});
window.addEventListener('hashchange',routeChange);window.addEventListener('popstate',routeChange);
document.addEventListener('site-lang-change',()=>{if(rawData)render({preserveScroll:true});else applyChrome();});
document.querySelector('#lang')?.addEventListener('click',()=>setLang(isEn()?'zh':'en'));
document.querySelector('#menu-toggle').addEventListener('click',ev=>{const open=ev.currentTarget.getAttribute('aria-expanded')!=='true';ev.currentTarget.setAttribute('aria-expanded',String(open));document.querySelector('#primary-nav').classList.toggle('is-open',open);});
document.querySelector('.skip-link').addEventListener('click',ev=>{ev.preventDefault();main.focus();main.scrollIntoView();});
document.querySelector('#site-search-form')?.addEventListener('submit',ev=>{ev.preventDefault();navigate('/search',{q:new FormData(ev.currentTarget).get('q')});});
document.querySelector('#theme')?.addEventListener('click',()=>{
 const root=document.documentElement,dark=root.dataset.theme?root.dataset.theme==='dark':window.matchMedia?.('(prefers-color-scheme: dark)').matches;
 root.dataset.theme=dark?'light':'dark';try{localStorage.setItem('site-theme',root.dataset.theme);}catch{}
});
// The table of contents as a drawer on narrow screens.
main.addEventListener('click',ev=>{
 const layout=main.querySelector('.book-layout');if(!layout)return;
 const button=ev.target.closest('[data-book-toc]');
 if(button){const open=layout.classList.toggle('toc-open');button.setAttribute('aria-expanded',String(open));}
 else if(layout.classList.contains('toc-open')&&!ev.target.closest('.book-left summary'))layout.classList.remove('toc-open');
});
try{const response=await fetch(new URL('./data.json',document.baseURI));if(!response.ok)throw Error(tr('读取内容失败','Failed to load data'));rawData=await response.json();data=localizedData(rawData);book=bookModel(data);if(rawData.comments)try{showComments=(await import('./comments.js')).setupComments(book,rawData.comments);}catch{}lastHash=location.hash;render();}catch(err){main.innerHTML=`<div class="page"><div class="empty"><h1>${e(tr('页面没有打开','Could not open page'))}</h1><p>${e(err.message)}${e(tr('。请通过本地预览或静态 HTTP 服务访问构建目录。','. Serve the dist/ directory over HTTP.'))}</p></div></div>`;}
