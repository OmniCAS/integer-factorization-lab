import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import MarkdownIt from 'markdown-it';
import {mathHTML} from '../web/lib.js';
import {bookModel} from '../web/book.js';
import {commentConfig,commentPages} from '../web/comments.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'dist');
// Figures drawn in the browser from the site's own data (web/book.js).
const FIGURES=['difficulty-curves','case-2018-bits','case-2018-methods','rsa-records','crypto-map','factoring-math-map','cogentic-constant-breakdown','coppersmith-sublattice-curve','factorization-experiment-map','qft-interference-spectrum','quantum-factoring-tradeoffs'];
export async function build(){
  const read=async p=>JSON.parse(await fs.readFile(path.join(root,p),'utf8'));
  const manifest=await read('content/manifest.json');
  const reports=[...manifest.reports];
  for(const [id,title,p,summary] of [
    ['implementations','本书的实现','docs/implementations.md','Python 包、浏览器里的实现与服务器上的引擎各能做什么。'],
    ['mature-tools','成熟工具','docs/mature-tools.md','每一步用什么程序：GMP-ECM、YAFU、CADO-NFS 的用法。'],
    ['experiment-protocol','实验与验证约定','docs/experiment-protocol.md','实验怎样才算可以复算：输入、种子、预算与校验。'],
    ['source-policy','出处的记录规则','docs/source-policy.md','出处按什么规则记录，各种状态是什么意思。']]){
    await fs.access(path.join(root,p));reports.push({id,title,path:p,summary});
  }
  const reportMap=new Map(reports.map(r=>[r.path,r.id]));
  const files=(await fs.readdir(path.join(root,'algorithms'))).filter(f=>f.endsWith('.py')).map(f=>`algorithms/${f}`);
  // Only owned, explicitly selected implementation/validation sources are
  // published. Never traverse external tool prefixes or private job folders.
  for(const name of (await fs.readdir(path.join(root,'benchmarks'))).filter(f=>f.endsWith('.py')))files.push(`benchmarks/${name}`);
  for(const name of (await fs.readdir(path.join(root,'practices'))).filter(f=>f.endsWith('.py')))files.push(`practices/${name}`);
  for(const name of ['algorithms/coppersmith-requirements.txt','server/engines.py','integrations/adapter.py','integrations/hs09.py','integrations/build_hs09.py','integrations/snfs_example.py','integrations/regev_example.py','integrations/regev_cpu_driver.py','integrations/regev-source.json','integrations/regev-requirements.txt','integrations/test_regev_example.py','integrations/test_snfs_example.py','tests/test_structured.py','tests/test_coppersmith.py','tests/test_boneh_durfee.py','tests/test_roca_toy.py','tests/test_practices.py','tests/test_quantum_toy.py','tests/test_harvey_hittmeir.py','tests/test_extra_algorithms.py','tests/test_research_explorations.py']){
    try{await fs.access(path.join(root,name));files.push(name);}catch(error){if(error.code!=='ENOENT')throw error;}
  }
  files.push('README.md','LICENSE','scripts/export-algorithm-workbook.py','web/factor-worker.js','tests/test_quantum_postprocessing.py');
  const codeSet=new Set(files);
  const renderReports=async(reportList)=>{
    const reportMap=new Map(reportList.map(r=>[r.path,r.id]));
    const rendered=[];
    for(const report of reportList){
      const toc=[]; const slugs=new Map();
      const md=new MarkdownIt({html:false,linkify:true,typographer:false,breaks:false});
      md.core.ruler.push('heading_ids',state=>{
        state.tokens.forEach((token,i)=>{
          if(token.type!=='heading_open')return;
          const title=state.tokens[i+1]?.content||'';
          const base=title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'section';
          const count=(slugs.get(base)||0)+1;slugs.set(base,count);
          const id=`s-${base}${count>1?`-${count}`:''}`;
          token.attrSet('id',id);
          toc.push({level:Number(token.tag.slice(1)),title,id});
        });
      });
      const linkDefault=md.renderer.rules.link_open||((tokens,i,options,env,self)=>self.renderToken(tokens,i,options));
      md.renderer.rules.link_open=(tokens,i,options,env,self)=>{
        const token=tokens[i];let href=token.attrGet('href')||'';
        if(/^https?:/i.test(href)){token.attrSet('target','_blank');token.attrSet('rel','noreferrer noopener');}
        else if(href.startsWith('#/'))token.attrSet('href',href);
        else if(!/^[a-z][a-z0-9+.-]*:/i.test(href)){
          const [raw,anchor]=href.split('#');
          let decoded;try{decoded=decodeURIComponent(raw);}catch{decoded=raw;}
          const baseDir=report.path.startsWith('docs/book/en/')?'docs/book':path.posix.dirname(report.path);
          const target=decoded?path.posix.normalize(path.posix.join(baseDir,decoded)):report.path;
          const enTarget=decoded&&report.path.startsWith('docs/book/en/')?path.posix.normalize(path.posix.join(path.posix.dirname(report.path),decoded)):target;
          if(reportMap.has(enTarget)||reportMap.has(target)){
            const hit=reportMap.has(enTarget)?enTarget:target;
            const section=anchor?`?section=${encodeURIComponent(anchor.startsWith('s-')?anchor:`s-${anchor}`)}`:'';
            token.attrSet('href',`#/read/${reportMap.get(hit)}${section}`);
          }else if(['content/implementation-coverage.json','content/algorithm-practices.json'].includes(target))token.attrSet('href',`resources/${target}`);
          else if({'content/sources.json':'/sources','content/algorithms.json':'/algorithms','content/competitions.json':'/competitions','content/manifest.json':'/read'}[target])token.attrSet('href',`#${{'content/sources.json':'/sources','content/algorithms.json':'/algorithms','content/competitions.json':'/competitions','content/manifest.json':'/read'}[target]}`);
          else if(codeSet.has(target))token.attrSet('href',`#/code?path=${encodeURIComponent(target)}`);
          else if(target.startsWith('content/data/')&&/\.(csv|json)$/.test(target))token.attrSet('href',`resources/${target}`);
          else if(raw)throw Error(`${report.path}: unresolved relative link ${href}`);
        }
        return linkDefault(tokens,i,options,env,self);
      };
      if(report.path.startsWith('docs/book/')){
        md.inline.ruler.before('escape','math',(state,silent)=>{
          if(state.src[state.pos]!=='$')return false;
          const display=state.src.startsWith('$$',state.pos),open=display?2:1;
          const end=state.src.indexOf(display?'$$':'$',state.pos+open);
          if(end<=state.pos+open)return false;
          if(!silent){const token=state.push(display?'math_display':'math_inline','',0);token.content=state.src.slice(state.pos+open,end);}
          state.pos=end+open;return true;
        });
        md.renderer.rules.math_inline=(tokens,i)=>`<span class="math">${mathHTML(tokens[i].content)}</span>`;
        md.renderer.rules.math_display=(tokens,i)=>`<span class="math-display">${mathHTML(tokens[i].content)}</span>`;
        const fence=md.renderer.rules.fence;
        md.renderer.rules.fence=(tokens,i,options,env,self)=>{
          const figure=tokens[i].info.trim().match(/^figure ([a-z0-9-]+)$/);
          if(!figure)return fence(tokens,i,options,env,self);
          if(!FIGURES.includes(figure[1]))throw Error(`${report.path}: unknown figure ${figure[1]}`);
          return `<div class="figure" data-figure="${figure[1]}"></div>`;
        };
      }
      md.renderer.rules.table_open=()=>'<div class="table-scroll" tabindex="0"><table>';
      md.renderer.rules.table_close=()=>'</table></div>';
      const text=await fs.readFile(path.join(root,report.path),'utf8');
      rendered.push({...report,html:md.render(text),toc,text});
    }
    for(const article of rendered){
      for(const match of article.html.matchAll(/href="#\/read\/([^?"]+)\?section=([^"]+)"/g)){
        const target=rendered.find(x=>x.id===match[1]);
        const section=decodeURIComponent(match[2].replace(/&amp;.*/,''));
        if(!target?.toc.some(t=>t.id===section))throw Error(`${article.path}: unknown heading fragment ${match[1]} / ${section}`);
      }
    }
    return rendered;
  };
  const articles=await renderReports(reports);
  const enManifest=await read('content/en/manifest.json');
  const enExtraDocs=[
    ['implementations','Implementations in This Lab','docs/implementations.md','Capabilities of the Python package, browser worker, and native server engines (in Chinese).'],
    ['mature-tools','Mature Tools: GMP-ECM, YAFU, CADO-NFS','docs/mature-tools.md','How GMP-ECM, YAFU, and CADO-NFS are invoked at each stage (in Chinese).'],
    ['experiment-protocol','Experiment & Verification Protocol','docs/experiment-protocol.md','Inputs, seeds, budgets, and verification requirements for reproducible runs (in Chinese).'],
    ['source-policy','Source Recording Policy','docs/source-policy.md','How primary references and verification statuses are recorded (in Chinese).'],
  ];
  const enBookReports=enManifest.reports.filter(r=>r.path.startsWith('docs/book/en/'));
  const enRenderedBook=await renderReports(enBookReports);
  const enBookById=new Map(enRenderedBook.map(a=>[a.id,a]));
  const enMetaById=new Map([...enManifest.reports,...enExtraDocs.map(([id,title,p,summary])=>({id,title,path:p,summary}))].map(r=>[r.id,r]));
  const enArticles=articles.map(zhArticle=>{
    if(enBookById.has(zhArticle.id))return enBookById.get(zhArticle.id);
    const meta=enMetaById.get(zhArticle.id);
    return {...zhArticle,title:meta?.title||zhArticle.title,summary:meta?.summary||zhArticle.summary,untranslated:true};
  });
  const en={
    manifest:enManifest,
    book:await read('content/en/book.json'),
    home:await read('content/en/home.json'),
    handbook:await read('content/en/handbook.json'),
    primality:await read('content/en/primality.json'),
    guides:[...await read('content/en/primality-guides.json'),...await read('content/en/algorithm-guides.json')],
    articles:enArticles,
  };
  const implementationCoverage=await read('content/implementation-coverage.json');
  let benchmarkComparison=null;
  if(articles.some(article=>article.id==='benchmark-2018-comparison')){
    const comparison=await read('content/data/cmsecc-2018-02-comparison.json');
    benchmarkComparison={id:comparison.id,observedAt:comparison.observedAt,combinedProgress:comparison.combinedProgress,
      runs:comparison.runs.map(run=>({label:run.label,status:run.status,inputBits:run.input_bits,residualBits:run.residual_bits,provenFactorCount:run.proven_factor_count,maxProvenFactorBits:run.max_proven_factor_bits,algorithmStarted:run.algorithmStarted!==false,
        factors:(run.factors||[]).map(f=>({value:f.value,seconds:f.discovery_observed_seconds??null}))}))};
  }
  let practiceCatalog=null;
  if(articles.some(article=>article.id==='algorithm-practices')){
    const practices=await read('content/algorithm-practices.json');
    practiceCatalog={id:practices.id,observedAt:practices.observedAt,summary:practices.summary,methods:practices.methods};
  }
  const handbook=await read('content/handbook.json');
  const guides=[...await read('content/primality-guides.json'),...await read('content/algorithm-guides.json')];
  const book=await read('content/book.json'),home=await read('content/home.json'),factoringRecords=await read('content/data/factoring-records.json');
  // Comments (docs/comments.md): the two public values come from the environment; without them the
  // section is off. A value that is set but invalid stops the build.
  const {CHATCOMMENT_API:commentAPI,CHATCOMMENT_SITE:commentSite}=process.env;
  const comments=commentAPI||commentSite?commentConfig(commentAPI,commentSite):null;
  if((commentAPI||commentSite)&&!comments)throw Error('CHATCOMMENT_API must be an https origin and CHATCOMMENT_SITE a site id; set both or neither');
  const warnings=[];
  const data={comments,manifest,book,home,factoringRecords,handbook,guides,en,implementationCoverage,benchmarkComparison,practiceCatalog,problemLibrary:await read('content/problem-library.json'),workedExamples:[await read('content/data/cmsecc-2018-02.json')],primality:await read('content/primality.json'),algorithms:await read('content/algorithms.json'),competitions:await read('content/competitions.json'),sources:await read('content/sources.json'),articles,code:files};
  await fs.rm(out,{recursive:true,force:true});
  await fs.mkdir(out,{recursive:true});
  for(const name of await fs.readdir(path.join(root,'web'))){
    if(name==='index.html')continue;
    await fs.cp(path.join(root,'web',name),path.join(out,name),{recursive:true});
  }
  await fs.copyFile(path.join(root,'web/index.html'),path.join(out,'index.html'));
  await fs.writeFile(path.join(out,'data.json'),JSON.stringify(data));
  await fs.writeFile(path.join(out,'comment-pages.json'),JSON.stringify(commentPages(bookModel(data)),null,2)+'\n');
  for(const f of files){await fs.mkdir(path.dirname(path.join(out,'code',f)),{recursive:true});await fs.copyFile(path.join(root,f),path.join(out,'code',f));}
  await fs.mkdir(path.join(out,'resources/content'),{recursive:true});
  await fs.copyFile(path.join(root,'content/problem-library.json'),path.join(out,'resources/content/problem-library.json'));
  await fs.copyFile(path.join(root,'content/implementation-coverage.json'),path.join(out,'resources/content/implementation-coverage.json'));
  if(practiceCatalog)await fs.copyFile(path.join(root,'content/algorithm-practices.json'),path.join(out,'resources/content/algorithm-practices.json'));
  for(const name of ['handbook','algorithm-guides','primality-guides'])await fs.copyFile(path.join(root,`content/${name}.json`),path.join(out,`resources/content/${name}.json`));
  execFileSync('python3',[path.join(root,'scripts/export-algorithm-workbook.py'),'--output',path.join(out,'resources/algorithm-handbook.xlsx')],{cwd:root,stdio:'pipe'});
  for(const f of await fs.readdir(path.join(root,'content/data'))){
    if(!/\.(csv|json)$/.test(f))continue;
    await fs.mkdir(path.join(out,'resources/content/data'),{recursive:true});
    await fs.copyFile(path.join(root,'content/data',f),path.join(out,'resources/content/data',f));
  }
  if(warnings.length)console.warn(warnings.join('\n'));
  console.log(`Built ${data.algorithms.length} algorithms, ${data.competitions.length} competition records, ${data.sources.length} sources, ${articles.length} articles.`);
  return {data,warnings};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await build();
