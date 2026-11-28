export function runFactor(input,onProgress=()=>{}){
  const text=String(input.n??'').trim();
  if(!/^\d{1,40}$/.test(text))throw Error('请输入1–40位十进制非负整数，不使用科学计数法。');
  const method=input.method;
  const n=BigInt(text);if(n<2n&&method!=='primality')throw Error('分解实验请输入大于或等于2的整数。');
  const budget=Number(input.budget);if(!Number.isSafeInteger(budget)||budget<1||budget>1000000)throw Error('搜索预算须为1至1,000,000的整数。');
  if(!/^-?\d{1,20}$/.test(String(input.seed??0)))throw Error('随机种子须为最多20位的整数。');
  if(!['trial','fermat','rho','pminus1','primality'].includes(method))throw Error('未知算法。');
  let steps=0;const started=performance.now();let stopped='budget';
  const tick=()=>{
    if(steps>=budget)return false;steps++;
    if(steps%64===0&&performance.now()-started>6000){stopped='time';return false;}
    if(steps%2048===0)onProgress({steps,elapsed:performance.now()-started});return true;
  };
  const gcd=(a,b)=>{while(b){[a,b]=[b,a%b];}return a<0n?-a:a;};
  const sqrt=a=>{if(a<2n)return a;let x=1n<<BigInt(Math.ceil(a.toString(2).length/2));for(;;){const y=(x+a/x)>>1n;if(y>=x)return x;x=y;}};
  const finish=p=>({status:p?'found':stopped,n:n.toString(),method,steps,elapsed:performance.now()-started,...p?{factor:p.toString(),cofactor:(n/p).toString(),verified:p>1n&&p<n&&p*(n/p)===n}:{}});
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
