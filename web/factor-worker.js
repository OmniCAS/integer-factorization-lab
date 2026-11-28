export function runFactor(input,onProgress=()=>{}){
  const text=String(input.n??'').trim();
  if(!/^\d{1,40}$/.test(text))throw Error('请输入1–40位十进制非负整数，不使用科学计数法。');
  const method=input.method;
  const n=BigInt(text);if(n<2n&&!['primality','aks','trial-prime','pocklington'].includes(method))throw Error('分解实验请输入大于或等于2的整数。');
  const budget=Number(input.budget);if(!Number.isSafeInteger(budget)||budget<1||budget>1000000)throw Error('搜索预算须为1至1,000,000的整数。');
  if(!/^-?\d{1,20}$/.test(String(input.seed??0)))throw Error('随机种子须为最多20位的整数。');
  if(!['trial','fermat','rho','pminus1','primality','aks','trial-prime','pocklington'].includes(method))throw Error('未知算法。');
  let steps=0;const started=performance.now();let stopped='budget';
  const tick=()=>{
    if(steps>=budget)return false;steps++;
    if(steps%64===0&&performance.now()-started>6000){stopped='time';return false;}
    if(steps%2048===0)onProgress({steps,elapsed:performance.now()-started});return true;
  };
  const gcd=(a,b)=>{while(b){[a,b]=[b,a%b];}return a<0n?-a:a;};
  const sqrt=a=>{if(a<2n)return a;let x=1n<<BigInt(Math.ceil(a.toString(2).length/2));for(;;){const y=(x+a/x)>>1n;if(y>=x)return x;x=y;}};
  const finish=p=>({status:p?'found':stopped,n:n.toString(),method,steps,elapsed:performance.now()-started,...p?{factor:p.toString(),cofactor:(n/p).toString(),verified:p>1n&&p<n&&p*(n/p)===n}:{}});
  if(method==='pocklington'){
    // Full-factorization special case of Pocklington (HAC, Fact 4.40).
    // Every factor of n-1 is proved prime by complete increasing trial
    // division; no probable-prime result is promoted to a certificate.
    let phase='factor-n-minus-one',remaining=n>1n?n-1n:0n;
    let factoredPart=1n,factorizationComplete=false,checkedBases=0;
    const primeFactors=[];
    const result=(status,extra={})=>({status,n:n.toString(),method,algorithm:'Pocklington',phase,steps,elapsed:performance.now()-started,deterministic:['prime','composite','not-prime'].includes(status),primeFactors:primeFactors.map(x=>({...x})),remaining:remaining.toString(),factorizationComplete,checkedBases,...extra});
    const incomplete=()=>result(stopped);
    if(n<2n)return result('not-prime');
    if(n===2n){factorizationComplete=true;return result('prime',{phase:'done',proof:'small-prime'});}
    for(let d=2n;d*d<=remaining;d=d===2n?3n:d+2n){
      if(!tick())return incomplete();
      if(remaining%d!==0n)continue;
      let factor=null;
      while(remaining%d===0n){
        if(!tick())return incomplete();
        if(factor===null){factor={prime:d.toString(),exponent:0};primeFactors.push(factor);}
        remaining/=d;factoredPart*=d;factor.exponent++;
      }
    }
    if(remaining>1n){
      if(!tick())return incomplete();
      primeFactors.push({prime:remaining.toString(),exponent:1});factoredPart*=remaining;remaining=1n;
    }
    factorizationComplete=remaining===1n&&factoredPart===n-1n;
    if(!factorizationComplete||factoredPart*factoredPart<=n)return result('inconclusive',{reason:'factorization-incomplete'});
    phase='certificate';
    const boundedGcd=(a,b)=>{if(a<0n)a=-a;while(b){if(!tick())return null;[a,b]=[b,a%b];}return a;};
    const modpow=(a,e)=>{
      let value=1n;a%=n;
      while(e){if(!tick())return null;if(e&1n)value=value*a%n;a=a*a%n;e>>=1n;}
      return value;
    };
    for(let a=2n;a<=64n&&a<n;a++){
      if(!tick())return incomplete();checkedBases++;
      const common=boundedGcd(a,n);if(common===null)return incomplete();
      if(common>1n){if(common<n)return result('composite',{divisor:common.toString()});continue;}
      const fermatResidue=modpow(a,n-1n);if(fermatResidue===null)return incomplete();
      if(fermatResidue!==1n)return result('composite',{witness:a.toString(),witnessType:'fermat',fermatResidue:fermatResidue.toString()});
      const checks=[];let valid=true;
      for(const factor of primeFactors){
        if(!tick())return incomplete();const q=BigInt(factor.prime);
        const residue=modpow(a,(n-1n)/q);if(residue===null)return incomplete();
        const g=boundedGcd(residue-1n,n);if(g===null)return incomplete();
        if(g>1n){
          if(g<n)return result('composite',{divisor:g.toString()});
          valid=false;break;
        }
        checks.push({q:q.toString(),gcd:'1'});
      }
      if(valid)return result('prime',{phase:'done',proof:'pocklington',certificate:{a:a.toString(),fermatResidue:'1',checks,factoredPart:factoredPart.toString()}});
    }
    return result('inconclusive',{reason:'no-common-witness',witnessLimit:64});
  }
  if(method==='trial-prime'){
    let checkedDivisors=0;
    const result=(status,extra={})=>({status,n:n.toString(),method,algorithm:'Trial division',phase:'trial',steps,elapsed:performance.now()-started,checkedDivisors,deterministic:['prime','composite','not-prime'].includes(status),...extra});
    if(n<2n)return result('not-prime');
    if(n===2n)return result('prime');
    if(!tick())return result(stopped);checkedDivisors++;
    if(n%2n===0n)return result('composite',{divisor:'2'});
    for(let d=3n;d*d<=n;d+=2n){
      if(!tick())return result(stopped);checkedDivisors++;
      if(n%d===0n)return result('composite',{divisor:d.toString()});
    }
    return result('prime');
  }
  if(method==='aks'){
    // Canonical AKS with conservative integer bounds (Agrawal--Kayal--Saxena,
    // v6, section 4). Resource/operation limits stop the computation; they
    // never replace any AKS step with a probable-prime test.
    const maxR=2048;
    const logBound=n>1n?(n-1n).toString(2).length:0;
    let phase='perfect-power',r=null,checkedA=0,targetA=0;
    const result=(status,extra={})=>({status,n:n.toString(),method,algorithm:'AKS',phase,steps,elapsed:performance.now()-started,deterministic:['prime','composite','not-prime'].includes(status),logBound,maxR,r,checkedA,targetA,...extra});
    const incomplete=()=>result(stopped);
    if(n<2n)return result('not-prime');
    const boundedGcd=(a,b)=>{while(b){if(!tick())return null;[a,b]=[b,a%b];}return a;};
    const comparePower=(a,b)=>{
      let value=1n;
      for(let i=0;i<b;i++){if(!tick())return null;value*=a;if(value>n)return 1;}
      return value===n?0:-1;
    };
    // Exact integer roots: the upper bound is 2^ceil(logBound/b), and every
    // candidate power is compared with n without floating point arithmetic.
    for(let b=2;b<=logBound;b++){
      if(!tick())return incomplete();
      let low=2n,high=1n<<BigInt(Math.ceil(logBound/b));
      while(low<=high){
        if(!tick())return incomplete();const a=(low+high)>>1n;
        const comparison=comparePower(a,b);if(comparison===null)return incomplete();
        if(comparison===0)return result('composite',{perfectPower:{base:a.toString(),exponent:b},divisor:a.toString()});
        if(comparison<0)low=a+1n;else high=a-1n;
      }
    }
    phase='order';const orderBound=logBound*logBound;
    // ord_r(n) <= phi(r) <= r-1. If even maxR cannot exceed the required
    // order, the configured polynomial-degree limit makes completion impossible.
    if(orderBound>=maxR-1)return result('resource',{resource:'polynomial-degree'});
    for(let candidate=2;candidate<=maxR;candidate++){
      if(!tick())return incomplete();
      if(candidate-1<=orderBound)continue;
      const modulus=BigInt(candidate),g=boundedGcd(n,modulus);if(g===null)return incomplete();
      if(g>1n){if(g<n)return result('composite',{divisor:g.toString()});continue;}
      const residue=n%modulus;let power=1n,largeOrder=true;
      for(let k=1;k<=orderBound;k++){
        if(!tick())return incomplete();power=power*residue%modulus;
        if(power===1n){largeOrder=false;break;}
      }
      if(largeOrder){r=candidate;break;}
    }
    if(r===null)return result('resource',{resource:'polynomial-degree'});
    phase='gcd';
    for(let a=2;a<=r;a++){
      if(!tick())return incomplete();const g=boundedGcd(n,BigInt(a));if(g===null)return incomplete();
      if(g>1n&&g<n)return result('composite',{divisor:g.toString()});
    }
    if(n<=BigInt(r))return result('prime',{phase:'done',proof:'n<=r'});
    // r is a bounded safe integer. Factor it exactly to compute phi(r).
    let phi=r,remaining=r;
    for(let p=2;p*p<=remaining;p++){
      if(!tick())return incomplete();
      if(remaining%p===0){
        phi-=phi/p;
        while(remaining%p===0){if(!tick())return incomplete();remaining/=p;}
      }
    }
    if(remaining>1)phi-=phi/remaining;
    let sqrtPhi=0;while(sqrtPhi*sqrtPhi<phi){if(!tick())return incomplete();sqrtPhi++;}
    targetA=sqrtPhi*logBound;phase='polynomial';
    const multiply=(left,right)=>{
      const nonzeroLeft=[],nonzeroRight=[];
      for(let i=0;i<r;i++){
        if(!tick())return null;
        if(left[i]!==0n)nonzeroLeft.push([i,left[i]]);
        if(right[i]!==0n)nonzeroRight.push([i,right[i]]);
      }
      const out=Array(r).fill(0n);
      for(const [i,x] of nonzeroLeft)for(const [j,y] of nonzeroRight){
        if(!tick())return null;const index=(i+j)%r;out[index]=(out[index]+x*y)%n;
      }
      return out;
    };
    const powerPolynomial=a=>{
      let out=Array(r).fill(0n);out[0]=1n;
      let base=Array(r).fill(0n);base[0]=a%n;base[1]=1n;
      let exponent=n;
      while(exponent){
        if(!tick())return null;
        if(exponent&1n){out=multiply(out,base);if(out===null)return null;}
        exponent>>=1n;
        if(exponent){base=multiply(base,base);if(base===null)return null;}
      }
      return out;
    };
    for(let a=1;a<=targetA;a++){
      if(!tick())return incomplete();const actual=powerPolynomial(BigInt(a));if(actual===null)return incomplete();
      const expected=Array(r).fill(0n);expected[0]=BigInt(a)%n;
      const index=Number(n%BigInt(r));expected[index]=(expected[index]+1n)%n;
      for(let i=0;i<r;i++){
        if(!tick())return incomplete();
        if(actual[i]!==expected[i])return result('composite',{checkedA:a,polynomialWitness:{a:String(a),coefficient:i,actual:actual[i].toString(),expected:expected[i].toString()}});
      }
      checkedA=a;
    }
    return result('prime',{phase:'done',proof:'polynomial'});
  }
  if(method==='primality'){
    // The seven bases are sufficient for n < 2^64, matching primality.py.
    // Larger inputs use reproducible teaching bases, not independent random
    // sampling: a passed test is only a probable-prime result, without a
    // numerical random-error guarantee.
    const limit=1n<<64n,deterministicRange=n<limit;
    const fixedBases=[2n,325n,9375n,28178n,450775n,9780504n,1795265022n];
    const smallPrimes=[2n,3n,5n,7n,11n,13n,17n,19n,23n,29n,31n,37n];
    let rounds=0,targetRounds=0;const bases=[];
    const result=(status,extra={})=>({status,n:n.toString(),method,steps,elapsed:performance.now()-started,rounds,targetRounds,bases:[...bases],deterministic:['prime','composite','not-prime'].includes(status),limit:limit.toString(),...extra});
    const incomplete=()=>result(stopped);
    if(n<2n)return result('not-prime');
    for(const p of smallPrimes){
      if(n===p)return result('prime');
      if(!tick())return incomplete();
      if(n%p===0n)return result('composite',{divisor:p.toString()});
    }
    targetRounds=deterministicRange?fixedBases.length:16;
    let d=n-1n,s=0;
    while((d&1n)===0n){if(!tick())return incomplete();d>>=1n;s++;}
    let state=BigInt(input.seed??0)&((1n<<64n)-1n);
    const word=()=>{state=(6364136223846793005n*state+1442695040888963407n)&((1n<<64n)-1n);return state;};
    const chunks=Math.ceil(n.toString(2).length/64);
    const nextBase=()=>{let a=0n;for(let i=0;i<chunks;i++)a=(a<<64n)|word();return 2n+a%(n-3n);};
    const modpow=(a,e)=>{
      let value=1n;
      while(e){if(!tick())return null;if(e&1n)value=value*a%n;a=a*a%n;e>>=1n;}
      return value;
    };
    for(let i=0;i<targetRounds;i++){
      const a=deterministicRange?fixedBases[i]%n:nextBase();
      if(a<2n)continue;
      let x=modpow(a,d);if(x===null)return incomplete();
      if(x===1n||x===n-1n){rounds++;bases.push(a.toString());continue;}
      let passed=false;
      for(let r=1;r<s;r++){
        if(!tick())return incomplete();x=x*x%n;
        if(x===n-1n){passed=true;break;}
        if(x===1n)break;
      }
      rounds++;bases.push(a.toString());
      if(!passed)return result('composite',{witness:a.toString()});
    }
    return result(deterministicRange?'prime':'probable');
  }
  if(n>2n&&n%2n===0n)return finish(2n);
  if(method==='trial'){
    let d=3n;while(d*d<=n&&tick()){if(n%d===0n)return finish(d);d+=2n;}
    if(d*d>n)stopped='exhausted';return finish();
  }
  if(method==='fermat'){
    let a=sqrt(n);if(a*a<n)a++;
    while(tick()){
      const b2=a*a-n,b=sqrt(b2);if(b*b===b2){const p=a-b;if(p>1n&&p<n)return finish(p);stopped='exhausted';return finish();}a++;
    }
    return finish();
  }
  let seed=BigInt(input.seed??0)&((1n<<64n)-1n);
  const random=()=>{seed=(6364136223846793005n*seed+1442695040888963407n)&((1n<<64n)-1n);return seed;};
  if(method==='rho'){
    while(steps<budget){
      const c=random()%(n-1n)+1n;let x=random()%(n-1n)+1n,y=x,d=1n;
      const f=v=>(v*v+c)%n;
      while(d===1n&&tick()){x=f(x);y=f(f(y));d=gcd(x>y?x-y:y-x,n);}
      if(d>1n&&d<n)return finish(d);
      if(stopped==='time'||steps>=budget)return finish();
    }
  }else{
    let a=2n;
    const modpow=(b,e)=>{let r=1n;while(e){if(!tick())return null;if(e&1n)r=r*b%n;b=b*b%n;e>>=1n;}return r;};
    for(let k=2n;steps<budget;k++){
      const next=modpow(a,k);if(next===null)return finish();a=next;
      const d=gcd(a-1n,n);if(d>1n&&d<n)return finish(d);
      if(d===n){stopped='degenerate';return finish();}
    }
  }
  return finish();
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function'){
 self.onmessage=e=>{try{self.postMessage({type:'result',result:runFactor(e.data,p=>self.postMessage({type:'progress',...p}))});}catch(err){self.postMessage({type:'error',message:err.message});}};
}
