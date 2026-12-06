export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function routeURL(route='/',params={}){
  const q=new URLSearchParams();
  for(const [k,v] of Object.entries(params))if(v!==''&&v!==null&&v!==undefined)q.set(k,String(v));
  return `#${route.startsWith('/')?route:`/${route}`}${q.size?`?${q}`:''}`;
}
export function parseRoute(hash){
  const raw=(hash||'#/').replace(/^#/,'');const i=raw.indexOf('?');
  return {path:i<0?raw:raw.slice(0,i),params:new URLSearchParams(i<0?'':raw.slice(i+1))};
}
export function searchMatch(item,q){return !q||q.trim().toLowerCase().split(/\s+/).every(word=>JSON.stringify(item).toLowerCase().includes(word));}
export function relationship(item){
  if(['direct','related','not-direct','pending'].includes(item.relationshipCategory))return item.relationshipCategory;
  const directIds=new Set(['china-2018-02','nsucrypto-2019-factoring-in-2019','nsucrypto-2020-hidden-rsa','nsucrypto-2024-rsa-signature','enigma-breaking-rsa','mysterytwister-rsa','rsa-challenge','cryptohack-rsa','cunningham-project','codeforces-1091g','spoj-fact0','spoj-fact1','spoj-fact2']);
  if(directIds.has(item.id))return 'direct';
  if(['china-2016-03','china-2024-01','nsucrypto-2016-nsucoin','nsucrypto-series'].includes(item.id))return 'related';
  if(item.id==='nsucrypto-2016-big-fermat-numbers')return 'not-direct';
  const text=item.relationship||'';
  if(/候选|待核|尚未确认|未全文|题名未显示/.test(text))return 'pending';
  if(/未见直接|不直接|不涉及|不是给定|无关/.test(text))return 'not-direct';
  if(/直接|纯整数分解|求其素因子/.test(text))return 'direct';
  if(/间接|RSA|相关|步骤|分解/.test(text))return 'related';
  return 'pending';
}
export const relationshipLabels={'direct':'直接分解','related':'相关／受限结构','not-direct':'非直接分解','pending':'尚待核查'};
export function evidenceTags(item){
  const text=`${item.title} ${item.maturity} ${item.caveat}`;
  if(/Cogentic/.test(text))return ['claim'];
  if(/Regev|Shor|容错/.test(text))return ['quantum'];
  if(/张量网络|神经|数值实验/.test(text))return ['numerical'];
  const tags=[];
  if(/成熟/.test(item.maturity||''))tags.push('mature');
  if(/启发式/.test(`${item.complexity} ${item.maturity}`))tags.push('heuristic');
  if(!tags.length)tags.push(/已发表|理论/.test(item.maturity||'')?'theorem':'other');
  return tags;
}
export const evidenceLabels={claim:'新理论声明',quantum:'量子算法／资源',numerical:'数值实验',mature:'成熟方法',heuristic:'启发式复杂度',theorem:'已发表理论',other:'条件与进展'};
export function sourceState(item){
  const text=item.status||'';
  if(/元数据|仅摘要/.test(text))return 'metadata';
  if(/失败|未成功|未获|缺失/.test(text))return 'missing';
  if(/已保存|已收|已核/.test(text))return 'saved';
  return 'reference';
}
export const sourceStateLabels={saved:'原研究已保存／核对',metadata:'仅摘要／元数据',missing:'全文未获／存在缺口',reference:'引用登记'};
export function filterCompetitions(items,p){
  return items.filter(x=>searchMatch(x,p.get('q'))&&(!p.get('series')||x.series===p.get('series'))&&(!p.get('year')||String(x.year??'none')===p.get('year'))&&(!p.get('relation')||relationship(x)===p.get('relation')));
}
export function filterSources(items,p){
  return items.filter(x=>searchMatch(x,p.get('q'))&&(!p.get('category')||x.category===p.get('category'))&&(!p.get('status')||sourceState(x)===p.get('status')));
}

// Build a checked split from exact integers; never accept a rounded Number.
export function verifiedSplit(value,divisor){
 if(!['string','bigint'].includes(typeof value)||!['string','bigint'].includes(typeof divisor))return null;
 const nText=String(value),dText=String(divisor);
 if(!/^[0-9]+$/.test(nText)||!/^[0-9]+$/.test(dText))return null;
 try{
  const n=BigInt(nText),factor=BigInt(dText);
  if(n<2n||factor<=1n||factor>=n||n%factor!==0n)return null;
  const cofactor=n/factor;if(factor*cofactor!==n)return null;
  return {n:n.toString(),factor:factor.toString(),cofactor:cofactor.toString(),verified:true};
 }catch{return null;}
}

// Formulas are written as plain text with ^{…} and _{…} (or ^x, _x for one character) and are set
// in the serif face; single Latin letters are italic. No TeX engine is involved.
// A fraction's numerator or denominator gets parentheses unless it is a single symbol or a root.
const wrap=part=>/^[\p{L}\p{N}.|]+$/u.test(part)||/^√(?:\([^()]*\)|[\p{L}\p{N}]+)$/u.test(part)?part:`(${part})`;
const MACROS=[[/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,(match,top,bottom)=>`${wrap(top)}/${wrap(bottom)}`],[/\\(?:quad|qquad)(?![A-Za-z])/g,'  '],[/\\(?:left|right|big|Big|bigg|Bigg)(?![A-Za-z])/g,''],[/\\bmod(?![A-Za-z])/g,' mod '],[/\\lfloor/g,'⌊'],[/\\rfloor/g,'⌋'],[/\\lceil/g,'⌈'],[/\\rceil/g,'⌉'],[/\\square/g,'□'],[/\\operatorname\s*\{([^{}]*)\}/g,'$1'],[/\\(?:mathrm|text)\s*\{([^{}]*)\}/g,'$1'],[/\\mathbb\s*Z/g,'ℤ'],[/\\mathbb\s*Q/g,'ℚ'],[/\\mathbb\s*R/g,'ℝ'],[/\\mathbb\s*C/g,'ℂ'],[/\\mathbb\s*F/g,'𝔽'],[/\\mathbb\s*N/g,'ℕ'],
 [/\s*\\pmod\s*\{([^{}]*)\}/g,' (mod $1)'],[/\s*\\pmod\s+(\S+)/g,' (mod $1)'],[/\\sqrt\s*\{([^{}]{2,})\}/g,'√($1)'],[/\\sqrt\s*\{([^{}])\}/g,'√$1'],[/\\sqrt\s*(\S)/g,'√$1'],
 [/\\tilde\s*O/g,'Õ'],[/\\sum/g,'∑'],[/\\prod/g,'∏'],[/\\(gcd|lcm|ln|log|exp|deg|ord|mod|sin|cos|arcsin)(?![A-Za-z])/g,'$1'],[/\\sim/g,'∼'],[/\\mid/g,'∣'],[/\\nmid/g,'∤'],
 [/\\le(?:q)?(?![A-Za-z])/g,'≤'],[/\\ge(?:q)?(?![A-Za-z])/g,'≥'],[/\\ne(?:q)?(?![A-Za-z])/g,'≠'],[/\\cdot/g,'·'],[/\\times/g,'×'],[/\\to(?![A-Za-z])/g,'→'],[/\\in(?![A-Za-z])/g,'∈'],[/\\infty/g,'∞'],
 [/\\equiv/g,'≡'],[/\\approx/g,'≈'],[/\\ll/g,'≪'],[/\\gg/g,'≫'],[/\\[,;! ]/g,' '],[/\\\{/g,'{'],[/\\\}/g,'}']];
const MATH_NAMES=new Set(['ln','log','exp','mod','gcd','lcm','deg','ord','sin','cos','tan','det','max','min','lim','sup','inf','poly','rank','pmod','and','or','if','for','sgn','tr','li','dim','ker','im','id','bit','bits']);
export function mathHTML(source){
 let s=String(source??'').trim();
 // Inner commands first: repeat until nothing changes (a \\frac may contain a \\sqrt{…}).
 for(let round=0,previous;round<4&&previous!==s;round++){previous=s;for(const [pattern,replacement] of MACROS)s=s.replace(pattern,replacement);}
 s=escapeHTML(s);
 for(let previous;previous!==s;){previous=s;s=s.replace(/\^\{([^{}]*)\}/g,'<sup>$1</sup>').replace(/_\{([^{}]*)\}/g,'<sub>$1</sub>');}
 s=s.replace(/\^([A-Za-z0-9α-ωΑ-Ω∞×*+−′])/g,'<sup>$1</sup>').replace(/_([A-Za-z0-9α-ωΑ-Ω])/g,'<sub>$1</sub>');
 // Variables are italic: a single letter, or a short lowercase product such as bxy; names of
 // functions (ln, gcd, mod, …) and upper-case abbreviations stay upright.
 return s.split(/(<[^>]+>)/).map(part=>part.startsWith('<')?part:part.replace(/(?<![A-Za-z&#])[A-Za-z]+(?![A-Za-z;])/g,run=>
  run.length===1||(/^[a-z]{2,4}$/.test(run)&&!MATH_NAMES.has(run))?[...run].map(c=>`<i>${c}</i>`).join(''):run)).join('');
}
// Short texts kept in JSON: $formula$, [text](#/route or https://…), **strong**; everything else is escaped.
export function inlineHTML(source){
 return String(source??'').split(/(\$\$[^$]+\$\$|\$[^$]+\$|\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*)/).map(part=>{
  if(part.startsWith('$$')&&part.endsWith('$$')&&part.length>4)return `<span class="math-display">${mathHTML(part.slice(2,-2))}</span>`;
  if(part.startsWith('$')&&part.endsWith('$')&&part.length>2)return `<span class="math">${mathHTML(part.slice(1,-1))}</span>`;
  const link=part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
  if(link&&/^(?:#\/|https?:\/\/)/.test(link[2]))return `<a href="${escapeHTML(link[2])}"${link[2].startsWith('http')?' target="_blank" rel="noopener noreferrer"':''}>${inlineHTML(link[1])}</a>`;
  if(part.startsWith('**')&&part.endsWith('**')&&part.length>4)return `<strong>${inlineHTML(part.slice(2,-2))}</strong>`;
  return escapeHTML(part);
 }).join('');
}
