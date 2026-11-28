export function runFactor(input,onProgress=()=>{}){
  const text=String(input.n??'').trim();
  if(!/^\d{1,40}$/.test(text))throw Error('请输入1–40位十进制正整数，不使用科学计数法。');
  const n=BigInt(text);if(n<2n)throw Error('请输入大于或等于2的整数。');
  const budget=Number(input.budget);if(!Number.isSafeInteger(budget)||budget<1||budget>1000000)throw Error('搜索预算须为1至1,000,000的整数。');
  if(!/^-?\d{1,20}$/.test(String(input.seed??0)))throw Error('随机种子须为最多20位的整数。');
  const method=input.method;
  if(!['trial','fermat','rho','pminus1'].includes(method))throw Error('未知算法。');
  let steps=0;const started=performance.now();let stopped='budget';
  const tick=()=>{
    if(steps>=budget)return false;steps++;
    if(steps%64===0&&performance.now()-started>6000){stopped='time';return false;}
    if(steps%2048===0)onProgress({steps,elapsed:performance.now()-started});return true;
  };
  const gcd=(a,b)=>{while(b){[a,b]=[b,a%b];}return a<0n?-a:a;};
  const sqrt=a=>{if(a<2n)return a;let x=1n<<BigInt(Math.ceil(a.toString(2).length/2));for(;;){const y=(x+a/x)>>1n;if(y>=x)return x;x=y;}};
  const finish=p=>({status:p?'found':stopped,n:n.toString(),method,steps,elapsed:performance.now()-started,...p?{factor:p.toString(),cofactor:(n/p).toString(),verified:p>1n&&p<n&&p*(n/p)===n}:{}});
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
