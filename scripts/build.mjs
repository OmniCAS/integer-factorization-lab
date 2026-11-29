import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import MarkdownIt from 'markdown-it';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'dist');
export async function build(){
  const read=async p=>JSON.parse(await fs.readFile(path.join(root,p),'utf8'));
  const manifest=await read('content/manifest.json');
  const reports=[...manifest.reports];
  for(const [id,title,p] of [
    ['implementations','算法实现与原生执行','docs/implementations.md'],
    ['mature-tools','成熟分解工具','docs/mature-tools.md'],
    ['experiment-protocol','实验与验证约定','docs/experiment-protocol.md'],
    ['source-policy','来源与证据状态','docs/source-policy.md']]){
    await fs.access(path.join(root,p));reports.push({id,title,path:p,summary:''});
  }
  const reportMap=new Map(reports.map(r=>[r.path,r.id]));
  const files=(await fs.readdir(path.join(root,'algorithms'))).filter(f=>f.endsWith('.py')).map(f=>`algorithms/${f}`);
  // Only owned, explicitly selected implementation/validation sources are
  // published. Never traverse external tool prefixes or private job folders.
  for(const name of (await fs.readdir(path.join(root,'benchmarks'))).filter(f=>f.endsWith('.py')))files.push(`benchmarks/${name}`);
  for(const name of (await fs.readdir(path.join(root,'practices'))).filter(f=>f.endsWith('.py')))files.push(`practices/${name}`);
  for(const name of ['algorithms/coppersmith-requirements.txt','server/engines.py','integrations/adapter.py','integrations/hs09.py','integrations/build_hs09.py','integrations/snfs_example.py','integrations/regev_example.py','integrations/regev_cpu_driver.py','integrations/regev-source.json','integrations/regev-requirements.txt','integrations/test_regev_example.py','integrations/test_snfs_example.py','tests/test_structured.py','tests/test_coppersmith.py','tests/test_boneh_durfee.py','tests/test_roca_toy.py','tests/test_practices.py','tests/test_quantum_toy.py','tests/test_harvey_hittmeir.py']){
    try{await fs.access(path.join(root,name));files.push(name);}catch(error){if(error.code!=='ENOENT')throw error;}
  }
  files.push('README.md','LICENSE','scripts/export-algorithm-workbook.py','web/factor-worker.js');
  const codeSet=new Set(files);
  const warnings=[];
  const articles=[];
  for(const report of reports){
    const toc=[]; const slugs=new Map();
    const md=new MarkdownIt({html:false,linkify:true,typographer:false,breaks:false});
    const esc=md.utils.escapeHtml;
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
        const target=decoded?path.posix.normalize(path.posix.join(path.posix.dirname(report.path),decoded)):report.path;
        if(reportMap.has(target)){
          const section=anchor?`?section=${encodeURIComponent(anchor.startsWith('s-')?anchor:`s-${anchor}`)}`:'';
          token.attrSet('href',`#/read/${reportMap.get(target)}${section}`);
        }else if(['content/implementation-coverage.json','content/algorithm-practices.json'].includes(target))token.attrSet('href',`resources/${target}`);
        else if({'content/sources.json':'/sources','content/algorithms.json':'/algorithms','content/competitions.json':'/competitions','content/manifest.json':'/read'}[target])token.attrSet('href',`#${{'content/sources.json':'/sources','content/algorithms.json':'/algorithms','content/competitions.json':'/competitions','content/manifest.json':'/read'}[target]}`);
        else if(codeSet.has(target))token.attrSet('href',`#/code?path=${encodeURIComponent(target)}`);
        else if(target.startsWith('content/data/')&&/\.(csv|json)$/.test(target))token.attrSet('href',`resources/${target}`);
        else if(raw)throw Error(`${report.path}: unresolved relative link ${href}`);
      }
      return linkDefault(tokens,i,options,env,self);
    };
    md.renderer.rules.table_open=()=>'<div class="table-scroll" tabindex="0"><table>';
    md.renderer.rules.table_close=()=>'</table></div>';
    const text=await fs.readFile(path.join(root,report.path),'utf8');
    articles.push({...report,html:md.render(text),toc,text});
  }
  for(const article of articles){
    for(const match of article.html.matchAll(/href="#\/read\/([^?"]+)\?section=([^"]+)"/g)){
      const target=articles.find(x=>x.id===match[1]);
      const section=decodeURIComponent(match[2].replace(/&amp;.*/,''));
      if(!target?.toc.some(t=>t.id===section))throw Error(`${article.path}: unknown heading fragment ${match[1]} / ${section}`);
    }
  }
  const implementationCoverage=await read('content/implementation-coverage.json');
  let benchmarkComparison=null;
  if(articles.some(article=>article.id==='benchmark-2018-comparison')){
    const comparison=await read('content/data/cmsecc-2018-02-comparison.json');
    benchmarkComparison={id:comparison.id,observedAt:comparison.observedAt,combinedProgress:comparison.combinedProgress};
  }
  let practiceCatalog=null;
  if(articles.some(article=>article.id==='algorithm-practices')){
    const practices=await read('content/algorithm-practices.json');
    practiceCatalog={id:practices.id,observedAt:practices.observedAt,summary:practices.summary,methods:practices.methods};
  }
  const handbook=await read('content/handbook.json');
  const guides=[...await read('content/primality-guides.json'),...await read('content/algorithm-guides.json')];
  const data={manifest,handbook,guides,implementationCoverage,benchmarkComparison,practiceCatalog,problemLibrary:await read('content/problem-library.json'),workedExamples:[await read('content/data/cmsecc-2018-02.json')],primality:await read('content/primality.json'),algorithms:await read('content/algorithms.json'),competitions:await read('content/competitions.json'),sources:await read('content/sources.json'),articles,code:files};
  await fs.rm(out,{recursive:true,force:true});
  await fs.mkdir(out,{recursive:true});
  for(const name of await fs.readdir(path.join(root,'web'))){
    if(name==='index.html')continue;
    await fs.cp(path.join(root,'web',name),path.join(out,name),{recursive:true});
  }
  await fs.copyFile(path.join(root,'web/index.html'),path.join(out,'index.html'));
  await fs.writeFile(path.join(out,'data.json'),JSON.stringify(data));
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
