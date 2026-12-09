// The compute account: the login page (#/login) and the header entry. web/account.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {safeNext,loginURL,loginHTML,bindLogin,accountSession,accountLinkHTML} from '../web/account.js';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate){for(let i=0;i<400;i++){if(predicate())return;await sleep(5);}throw Error('The login page did not settle');}
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});

function page(t,{origin='https://int-fac.lookeng.cn',query='',authenticated=false,password='right-test-password',name=null}={}){
 const dom=new JSDOM(`<main>${loginHTML(new URLSearchParams(query))}</main>`,{url:`${origin}/#/login${query?`?${query}`:''}`});
 const previous=new Map(),calls=[],moves=[],sessions=[];let signedIn=authenticated;
 const fetch=async(url,options={})=>{
  const path=String(url),method=options.method||'GET',body=options.body?JSON.parse(options.body):undefined;calls.push({path,method,body,headers:options.headers||{}});
  if(path==='/api/native/auth/session')return json({authenticated:signedIn,csrf_token:signedIn?'test-csrf':null,...(signedIn&&name?{username:name}:{})});
  if(path==='/api/native/auth/login'){if(body.password!==password)return json({detail:'Invalid credentials'},401);signedIn=true;return json({authenticated:true});}
  if(path==='/api/native/auth/logout'){signedIn=false;return json({authenticated:false});}
  throw Error(`Unexpected request ${method} ${path}`);
 };
 for(const [key,value] of Object.entries({document:dom.window.document,location:dom.window.location,fetch})){previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});}
 t.after(()=>{dom.window.close();for(const [key,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
 const root=dom.window.document.querySelector('main');
 bindLogin(root,{navigate:(path,params)=>moves.push([path,params]),onChange:session=>sessions.push(session)});
 const submit=(username,secret)=>{const form=root.querySelector('[data-auth-form]');form.elements.username.value=username;form.elements.password.value=secret;form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));};
 return {dom,root,calls,moves,sessions,submit,form:()=>root.querySelector('[data-auth-form]'),signed:()=>root.querySelector('[data-auth-signed]')};
}

test('登录后只回到本站页面，不回到登录页自身，也不接受站外地址',()=>{
 for(const good of ['#/lab','#/lab?n=8051&method=rho','#/competitions?view=random','#/algorithm/ecm','#/'])assert.equal(safeNext(good),good);
 for(const bad of [null,undefined,'','/lab','lab','https://example.org/#/lab','//example.org','javascript:alert(1)','#/login','#/login?next=%23%2Flab','#/login/again',' #/lab'])assert.equal(safeNext(bad),'#/lab');
 assert.equal(safeNext('#/login-help'),'#/login-help');
 assert.equal(loginURL(''),'#/login');assert.equal(loginURL('#/lab'),'#/login');assert.equal(loginURL('#/login?next=x'),'#/login');
 assert.equal(new URLSearchParams(loginURL('#/lab?n=8051&method=rho').split('?')[1]).get('next'),'#/lab?n=8051&method=rho');
 const html=loginHTML(new URLSearchParams({next:'https://example.org/"><script>'}));assert.match(html,/data-next="#\/lab"/);assert.doesNotMatch(html,/example\.org/);
});

test('密码不对时留在登录页并清空密码；登录成功后回到来处，页面上不留密码',async t=>{
 const f=page(t,{query:new URLSearchParams({next:'#/lab?n=8051&method=rho'}).toString()});
 await until(()=>!f.form().hidden);assert.ok(f.signed().hidden);assert.deepEqual(f.sessions.at(-1),{available:true,authenticated:false,csrf:null,name:null});
 assert.equal(f.form().elements.password.type,'password');assert.equal(f.form().elements.password.autocomplete,'current-password');
 f.submit('test-account','wrong-test-password');
 await until(()=>!f.root.querySelector('[data-auth-error]').hidden);
 assert.equal(f.root.querySelector('[data-auth-error]').textContent,'账号或密码不对。');assert.equal(f.form().elements.password.value,'');assert.equal(f.form().elements.username.value,'test-account');assert.deepEqual(f.moves,[]);
 f.submit('test-account','right-test-password');
 await until(()=>f.moves.length===1);
 assert.deepEqual(f.moves[0],['/lab',{n:'8051',method:'rho'}]);assert.equal(f.sessions.at(-1).authenticated,true);
 const logins=f.calls.filter(x=>x.path==='/api/native/auth/login');assert.equal(logins.length,2);assert.deepEqual(logins[1].body,{username:'test-account',password:'right-test-password',next:'/'});
 assert.equal(f.form().elements.password.value,'');assert.ok(f.root.querySelector('[data-auth-error]').hidden);assert.doesNotMatch(f.root.innerHTML,/right-test-password/);
});

test('已登录时显示账号与退出；退出带CSRF令牌，之后回到登录表单',async t=>{
 const f=page(t,{authenticated:true,name:'test-account'});
 await until(()=>!f.signed().hidden);assert.ok(f.form().hidden);
 assert.equal(f.root.querySelector('[data-auth-title]').textContent,'已登录');assert.match(f.root.querySelector('[data-auth-status]').textContent,/test-account/);
 assert.equal(f.signed().querySelector('a').getAttribute('href'),'#/lab');
 f.root.querySelector('[data-auth-signout]').click();
 await until(()=>!f.form().hidden);
 const logout=f.calls.find(x=>x.path==='/api/native/auth/logout');assert.equal(logout.method,'POST');assert.equal(logout.headers['X-CSRF-Token'],'test-csrf');
 assert.ok(f.signed().hidden);assert.equal(f.sessions.at(-1).authenticated,false);assert.equal(f.root.querySelector('[data-auth-title]').textContent,'登录');
});

test('本地预览没有账号服务：不发请求，表单停用并说明原因',async t=>{
 const f=page(t,{origin:'http://localhost:10371'});
 await until(()=>f.sessions.length===1);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.sessions[0],{available:false,authenticated:false});
 assert.ok([...f.form().elements].every(x=>x.disabled));assert.match(f.root.querySelector('[data-auth-status]').textContent,/本地预览/);
 assert.deepEqual(await accountSession(),{available:false,authenticated:false});
});

test('实验页的账号入口：未登录是“登录”并带回程地址，已登录显示账号',()=>{
 const out=accountLinkHTML({available:true,authenticated:false},'#/competitions?view=random');
 assert.equal(out.signed,false);assert.match(out.html,/>登录</);assert.equal(new URLSearchParams(out.href.split('?')[1]).get('next'),'#/competitions?view=random');
 const signed=accountLinkHTML({available:true,authenticated:true,name:'<b>x</b>'},'#/lab');
 assert.equal(signed.signed,true);assert.equal(signed.href,'#/login');assert.match(signed.html,/&lt;b&gt;x&lt;\/b&gt;/);assert.match(signed.html,/account-dot/);
 assert.match(accountLinkHTML({available:true,authenticated:true},'').html,/>账号</);
});

test('账号入口的登录提示只记一个标记和显示名，不记凭据；没有存储时当作未登录',async()=>{
 const {rememberAccount,recalledAccount}=await import('../web/account.js');
 assert.deepEqual(recalledAccount(),{available:false,authenticated:false});
 const saved=new Map(),previous=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,writable:true,value:{localStorage:{getItem:k=>saved.has(k)?saved.get(k):null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)}}});
 try{
  rememberAccount({available:true,authenticated:true,name:'test-account',csrf:'test-csrf'});
  assert.deepEqual([...saved],[['account-hint','{"name":"test-account"}']]);
  assert.deepEqual(recalledAccount(),{available:true,authenticated:true,name:'test-account'});
  rememberAccount({available:false,authenticated:false}); // an unreachable service says nothing about the session
  assert.equal(saved.size,1);
  rememberAccount({available:true,authenticated:false});assert.equal(saved.size,0);assert.deepEqual(recalledAccount(),{available:false,authenticated:false});
 }finally{if(previous)Object.defineProperty(globalThis,'window',previous);else delete globalThis.window;}
});
