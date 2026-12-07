// The random problem generator of the problem bank: web/problem-gen.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {GEN_LIMITS,PROVEN_BELOW,stream,isProbablePrime,parseSettings,generateProblem,difficulty,randomProblemsHTML,bindRandomProblems} from '../web/problem-gen.js';

const product=factors=>factors.reduce((a,b)=>a*b,1n);
const digits=n=>n.toString().length,bits=n=>n.toString(2).length;
const settings=values=>parseSettings(new URLSearchParams(values));
// An independent check for small numbers: trial division.
function primeByTrial(n){if(n<2n)return false;for(let d=2n;d*d<=n;d++)if(n%d===0n)return false;return true;}

test('Miller–Rabin agrees with trial division and with known large cases',()=>{
 for(let n=0n;n<6000n;n++)assert.equal(isProbablePrime(n),primeByTrial(n),`n=${n}`);
 for(let n=4003990n;n<4004120n;n++)assert.equal(isProbablePrime(n),primeByTrial(n),`n=${n}`);
 // Strong pseudoprimes to the first few bases, Carmichael numbers, and a product of two primes above the trial bound.
 for(const n of [2047n,1373653n,25326001n,3215031751n,3825123056546413051n,561n,41041n,825265n,2003n*2011n,(2n**61n-1n)*(2n**31n-1n)])assert.equal(isProbablePrime(n),false,`n=${n}`);
 for(const n of [2n**61n-1n,2n**89n-1n,2n**127n-1n,2n**521n-1n,10n**24n+7n])assert.equal(isProbablePrime(n),true,`n=${n}`);
 assert.equal(isProbablePrime(2n**127n+1n),false);
 assert.equal(PROVEN_BELOW,3317044064679887385961981n);
});

test('the stream is fixed by its seed and draws inside the requested interval',()=>{
 const a=stream('seed'),b=stream('seed'),c=stream('seee');
 const first=[a.next(),a.next(),a.next()];
 assert.deepEqual([b.next(),b.next(),b.next()],first);assert.notDeepEqual([c.next(),c.next(),c.next()],first);
 const r=stream('range'),seen=new Set();
 for(let i=0;i<2000;i++){const x=r.between(10n,17n);assert.ok(x>=10n&&x<=17n);seen.add(x);}
 assert.equal(seen.size,8);
 assert.equal(r.between(5n,5n),5n);
 assert.ok(r.bits(200)<2n**200n);
});

test('settings are clamped to the limits and survive a round trip',()=>{
 assert.deepEqual(settings(''),{mode:'primes',unit:'digits',min:12,max:16,k:2,count:5,seed:''});
 assert.deepEqual(settings('unit=bits'),{mode:'primes',unit:'bits',min:40,max:53,k:2,count:5,seed:''});
 const wild=settings('mode=integer&unit=digits&min=9999&max=-4&k=77&count=0&seed='+'x'.repeat(80));
 assert.equal(wild.mode,'integer');assert.equal(wild.k,0);assert.equal(wild.min,GEN_LIMITS.digits[0]);assert.equal(wild.max,GEN_LIMITS.digits[1]);
 assert.equal(wild.count,GEN_LIMITS.count[0]);assert.equal(wild.seed.length,40);
 assert.equal(settings('k=99').k,GEN_LIMITS.factors[1]);assert.equal(settings('unit=bits&min=1').min,GEN_LIMITS.bits[0]);
 assert.deepEqual([settings('min=30&max=20').min,settings('min=30&max=20').max],[20,30]);
 assert.equal(settings('mode=nonsense&unit=nibbles&min=abc').mode,'primes');
});

test('a product of chosen primes has the requested number of factors, each of a requested size',()=>{
 for(const [query,unit] of [['k=2&min=12&max=16','digits'],['k=5&min=3&max=9','digits'],['k=3&unit=bits&min=17&max=64','bits'],['k=1&min=30&max=30','digits'],['k=2&unit=bits&min=256&max=256','bits'],['k=2&min=100&max=101','digits']]){
  const s=settings(`${query}&seed=t`);
  for(let index=0;index<6;index++){
   const p=generateProblem(s,index);
   assert.equal(p.factors.length,s.k);assert.equal(product(p.factors),p.n);assert.equal(new Set(p.factors).size,s.k,'the primes are distinct');
   assert.deepEqual(p.factors,[...p.factors].sort((a,b)=>a<b?-1:1));
   for(const f of p.factors){const size=unit==='bits'?bits(f):digits(f);assert.ok(size>=s.min&&size<=s.max,`${size} outside ${s.min}–${s.max}`);assert.ok(isProbablePrime(f));if(f<10n**12n)assert.ok(primeByTrial(f));}
   assert.equal(p.digits,digits(p.n));assert.equal(p.bits,bits(p.n));
  }
 }
});

test('a problem depends only on the seed, the settings and its index',()=>{
 const s=settings('k=3&min=8&max=12&seed=alpha&count=4'),again=settings('k=3&min=8&max=12&seed=alpha&count=20');
 for(let i=0;i<4;i++)assert.equal(generateProblem(s,i).n,generateProblem(again,i).n);
 const all=new Set([0,1,2,3].map(i=>generateProblem(s,i).n));assert.equal(all.size,4);
 assert.notEqual(generateProblem(settings('k=3&min=8&max=12&seed=beta'),0).n,generateProblem(s,0).n);
 assert.notEqual(generateProblem(settings('k=3&min=8&max=13&seed=alpha'),0).n,generateProblem(s,0).n);
});

test('tiny ranges still answer: every one-digit prime turns up, and repeats appear only when unavoidable',()=>{
 const one=settings('k=1&min=1&max=1&seed=tiny'),seen=new Map();
 for(let i=0;i<800;i++){const [p]=generateProblem(one,i).factors;seen.set(p,(seen.get(p)||0)+1);}
 assert.deepEqual([...seen.keys()].sort(),[2n,3n,5n,7n]);
 for(const count of seen.values())assert.ok(count>140&&count<260,`one-digit primes should be about equally likely: ${[...seen]}`);
 assert.deepEqual(generateProblem(settings('k=4&min=1&max=1&seed=tiny'),0).factors,[2n,3n,5n,7n]);
 const forced=generateProblem(settings('k=6&min=1&max=1&seed=tiny'),0);
 assert.equal(forced.factors.length,6);assert.ok(forced.factors.every(p=>[2n,3n,5n,7n].includes(p)));assert.equal(product(forced.factors),forced.n);
 assert.deepEqual(generateProblem(settings('k=2&unit=bits&min=2&max=2&seed=tiny'),0).factors,[2n,3n]);
});

test('a fully random integer has the requested size and no stated answer',()=>{
 const s=settings('mode=integer&min=20&max=24&seed=free'),lengths=new Set();let even=0;
 for(let i=0;i<200;i++){const p=generateProblem(s,i);assert.equal(p.factors,null);assert.equal(difficulty(p),null);assert.ok(p.digits>=20&&p.digits<=24);lengths.add(p.digits);if(!(p.n&1n))even++;}
 assert.equal(lengths.size,5);assert.ok(even>70&&even<130,`about half of random integers are even: ${even}`);
 const b=settings('mode=integer&unit=bits&min=64&max=64&seed=free');
 for(let i=0;i<50;i++)assert.equal(generateProblem(b,i).bits,64);
});

test('the difficulty note follows the second largest prime, then the part left for sieving',()=>{
 const P=d=>10n**BigInt(d-1)+7n; // stand-ins with d digits: only sizes matter here
 const level=sizes=>difficulty({factors:sizes.map(P)}).id;
 assert.equal(level([30]),'prime');
 assert.equal(level([5,300]),'trial');assert.equal(level([7,7,7,200]),'trial');
 assert.equal(level([12,16]),'rho');assert.equal(level([15,15]),'rho');
 assert.equal(level([16,16]),'ecm');assert.equal(level([20,300]),'ecm');assert.equal(level([45,200]),'ecm');
 assert.equal(level([50,50]),'qs');assert.equal(level([10,46,55]),'qs');
 assert.equal(level([60,60]),'nfs');assert.equal(level([125,125]),'nfs');
 assert.equal(level([130,130]),'beyond');assert.equal(level([75,108,285]),'beyond');
});

test('the page lists the batch, keeps answers folded, and writes a seed into a bare address',async()=>{
 const pageFor=query=>{
  const dom=new JSDOM(`<main>${randomProblemsHTML(new URLSearchParams(query))}</main>`,{url:'https://int-fac.lookeng.cn/'});
  const previous=globalThis.FormData;globalThis.FormData=dom.window.FormData;
  const moves=[],root=dom.window.document.querySelector('main');
  bindRandomProblems(root,{navigate:(path,params)=>moves.push(['navigate',path,params]),remember:(path,params)=>moves.push(['remember',path,params])});
  return {dom,root,moves,close(){globalThis.FormData=previous;dom.window.close();}};
 };
 const settle=async page=>{for(let i=0;i<400&&page.root.querySelector('[data-gen-copy-all]').hidden;i++)await new Promise(resolve=>setTimeout(resolve,5));};
 const page=pageFor('view=random&k=3&min=6&max=8&count=4&seed=fixed');
 try{
  await settle(page);
  const cards=[...page.root.querySelectorAll('.gen-problem')];assert.equal(cards.length,4);assert.deepEqual(page.moves,[]);
  const expected=settings('k=3&min=6&max=8&count=4&seed=fixed');
  cards.forEach((card,index)=>{
   const problem=generateProblem(expected,index),n=problem.n.toString();
   assert.equal(card.dataset.n,n);assert.equal(card.querySelector('.gen-n code').textContent,n);
   assert.equal(card.querySelector('a[href^="#/lab"]').getAttribute('href'),`#/lab?n=${n}`);
   const answer=card.querySelector('details.gen-answer');assert.equal(answer.open,false);
   assert.deepEqual([...answer.querySelectorAll('li code')].map(x=>BigInt(x.textContent)),problem.factors);
  });
  assert.match(page.root.querySelector('[data-gen-status]').textContent,/4 道题 · 种子 fixed/);
  // "New batch" keeps the settings and asks for a fresh seed.
  page.root.querySelector('[data-gen-again]').click();
  const [kind,path,params]=page.moves.at(-1);assert.equal(kind,'navigate');assert.equal(path,'/competitions');
  assert.deepEqual({...params,seed:''},{view:'random',mode:'primes',unit:'digits',min:6,max:8,count:4,seed:'',k:3});
  assert.match(params.seed,/^[0-9a-z]{10}$/);assert.notEqual(params.seed,'fixed');
 }finally{page.close();}
 const bare=pageFor('view=random&mode=integer&min=9&max=9&count=2');
 try{
  await settle(bare);
  assert.equal(bare.moves.length,1);const [kind,path,params]=bare.moves[0];assert.equal(kind,'remember');assert.equal(path,'/competitions');
  assert.match(params.seed,/^[0-9a-z]{10}$/);assert.equal('k' in params,false);assert.equal(bare.root.querySelector('[name=seed]').value,params.seed);
  const cards=[...bare.root.querySelectorAll('.gen-problem')];assert.equal(cards.length,2);
  const expected=settings(`mode=integer&min=9&max=9&count=2&seed=${params.seed}`);
  cards.forEach((card,index)=>{assert.equal(card.dataset.n,generateProblem(expected,index).n.toString());assert.equal(card.querySelector('details'),null);assert.ok(card.querySelector('.gen-unknown'));});
 }finally{bare.close();}
});
