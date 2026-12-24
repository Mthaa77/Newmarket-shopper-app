import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash, webcrypto} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {saveDirectorySnapshot, loadDirectorySnapshot, directoryNotice} from '../src/offline.js';
import {setHoursVerified, tradingStatus, isOpenNow} from '../src/data.js';
import {directoryResults, searchResults} from '../src/views.js';

test('offline directory snapshot contains public validated fields and marks hours unavailable', t => {
  const store=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)}});
  t.after(()=>old ? Object.defineProperty(globalThis,'localStorage',old) : delete globalThis.localStorage);
  saveDirectorySnapshot({'checkers-hyper':{name:'Checkers',phone:'011 000 0000',unit:'200',description:'Food',hours:['09:00–18:00','Closed',''],secret:'discard'}},new Date('2026-12-06T10:00:00Z'));
  const value=loadDirectorySnapshot();
  assert.equal(value.records['checkers-hyper'].name,'Checkers');
  assert.equal(value.records['checkers-hyper'].secret,undefined);
  assert.match(directoryNotice({unavailable:true,fetchedAt:value.fetchedAt}),/retrieved/);
  setHoursVerified(false);
  assert.equal(tradingStatus().state,'unknown');
  assert.equal(isOpenNow(),false);
  assert.match(directoryResults('shop','','',true),/Open now unavailable/);
  assert.match(searchResults('coffee',{openOnly:true}),/Open now unavailable/);
  setHoursVerified(true);
});

test('worker precaches only declared public assets and bypasses APIs and mutations', async () => {
  const html='<meta name="newmarket-build" content="test-version">';
  const sha256=createHash('sha256').update(html).digest('hex');
  const source=(await readFile(new URL('../sw.js',import.meta.url),'utf8')).replace('__PUBLIC_SHELL__',JSON.stringify({version:'test-version',assets:[{url:'/index.html',sha256}]}));
  const handlers={}, data=new Map(), deleted=[];
  const cache={put:async (key,value)=>data.set(key,value),match:async key=>data.get(key)?.clone()};
  const caches={open:async()=>cache,keys:async()=>['newmarket-shell-old','another-app'],delete:async name=>deleted.push(name)};
  let network=async()=>new Response(html);
  const scope={location:{origin:'https://example.test'},registration:{active:null},addEventListener:(name,fn)=>handlers[name]=fn,clients:{matchAll:async()=>[]}};
  runInNewContext(source,{self:scope,caches,fetch:(...a)=>network(...a),crypto:webcrypto,URL,Response,Uint8Array});
  let pending; handlers.install({waitUntil:p=>pending=p}); await pending;
  handlers.activate({waitUntil:p=>pending=p}); await pending;
  assert.deepEqual(deleted,['newmarket-shell-old']);
  let handled=false;
  handlers.fetch({request:{method:'GET',url:'https://example.test/api/studio',mode:'cors'},respondWith(){handled=true;}});
  handlers.fetch({request:{method:'POST',url:'https://example.test/api/passes',mode:'cors'},respondWith(){handled=true;}});
  assert.equal(handled,false);
  network=async()=>new Response('<html>different release</html>');
  handlers.fetch({request:{method:'GET',url:'https://example.test/',mode:'navigate'},respondWith:p=>pending=p});
  assert.equal(await (await pending).text(),html);
});

test('worker only activates an update when the requesting tab is the sole open client', async () => {
  const source=(await readFile(new URL('../sw.js',import.meta.url),'utf8')).replace('__PUBLIC_SHELL__',JSON.stringify({version:'test',assets:[]}));
  const handlers={}; let clients=[{id:'first'},{id:'second'}], activations=0, reply;
  const scope={location:{origin:'https://example.test'},addEventListener:(name,fn)=>handlers[name]=fn,
    clients:{matchAll:async()=>clients},skipWaiting:async()=>{activations++;}};
  runInNewContext(source,{self:scope,caches:{},URL});
  const sourceClient={id:'first',postMessage:message=>{reply=message;}};
  let pending;
  handlers.message({data:{type:'ACTIVATE_UPDATE'},source:sourceClient,waitUntil:p=>pending=p});
  await pending;
  assert.equal(activations,0);
  assert.equal(reply.type,'UPDATE_BLOCKED');
  clients=[{id:'first'}];
  handlers.message({data:{type:'ACTIVATE_UPDATE'},source:sourceClient,waitUntil:p=>pending=p});
  await pending;
  assert.equal(activations,1);
});

test('worker refreshes a single cached Home tab and waits when a staff screen is open', async () => {
  const source=(await readFile(new URL('../sw.js',import.meta.url),'utf8'))
    .replace('__PUBLIC_SHELL__',JSON.stringify({version:'test',assets:[]}));
  const handlers={}, navigations=[];
  const client={id:'shopper',url:'https://example.test/#/studio',navigate:async url=>navigations.push(url)};
  let activations=0, pending;
  const scope={
    registration:{active:{}},
    addEventListener:(name,fn)=>handlers[name]=fn,
    clients:{matchAll:async()=>[client],get:async()=>client},
    skipWaiting:async()=>{activations++;},
  };
  runInNewContext(source,{self:scope,caches:{open:async()=>({}),keys:async()=>[]},URL});
  const dispatch=async name=>{ handlers[name]({waitUntil:p=>pending=p}); await pending; };
  await dispatch('install');
  assert.equal(activations,0);
  client.url='https://example.test/#/home';
  await dispatch('install');
  assert.equal(activations,1);
  await dispatch('activate');
  assert.deepEqual(navigations,['https://example.test/#/home']);
});

test('protected preview caches only build-verified bytes and respects an online sign-in wall', async () => {
  const html='<meta name="newmarket-build" content="hash">';
  const hash=body=>createHash('sha256').update(body).digest('hex');
  const assets=[{url:'/index.html',sha256:hash(html)},{url:'/src/app.js',sha256:hash('42')}];
  const shell={version:'hash',assets,previewHtml:html,securityHeaders:{"X-Content-Type-Options":"nosniff"}};
  const source=(await readFile(new URL('../sw.js',import.meta.url),'utf8')).replace('__PUBLIC_SHELL__',JSON.stringify(shell));
  const data=new Map(), handlers={};
  const cache={put:async(key,value)=>data.set(key,value),match:async key=>data.get(key)?.clone()};
  let claims=0;
  const scope={
    location:{origin:'https://example.test'},registration:{active:null},addEventListener:(name,fn)=>handlers[name]=fn,
    clients:{claim:async()=>{claims++;},matchAll:async()=>[]},
  };
  const caches={open:async()=>cache,keys:async()=>[]};
  const calls=[];
  let network=async(url,opts)=>{
    calls.push(url);
    assert.equal(opts.credentials,'same-origin');
    assert.equal(opts.redirect,'error');
    return new Response('42',{headers:{'Content-Type':'text/javascript','X-Sensitive-Example':'do-not-cache'}});
  };
  runInNewContext(source,{self:scope,caches,fetch:(...a)=>network(...a),crypto:webcrypto,URL,Response,Uint8Array});
  let pending;
  const install=()=>{handlers.install({waitUntil:p=>pending=p});return pending;};
  await install();
  assert.deepEqual(calls,['/src/app.js']);
  const activate=()=>{handlers.activate({waitUntil:p=>pending=p});return pending;};
  await activate();
  assert.equal(claims,1,'the initial preview can use its cached assets immediately');
  scope.registration.active={};
  await install();
  await activate();
  assert.equal(claims,1,'an update leaves existing clients alone');
  assert.equal(await cache.match('/index.html').then(r=>r.text()),html);
  const script=await cache.match('/src/app.js');
  assert.equal(script.headers.has('X-Sensitive-Example'),false);
  assert.equal((await cache.match('/index.html')).headers.get('X-Content-Type-Options'),'nosniff');
  assert.equal(script.headers.get('Content-Type'),'text/javascript');
  const navigate=()=>{handlers.fetch({request:{method:'GET',url:'https://example.test/',mode:'navigate'},respondWith:p=>pending=p});return pending;};
  network=async()=>new Response('Sign in',{status:401});
  assert.equal((await navigate()).status,401);
  network=async()=>{throw Error('offline');};
  assert.equal(await (await navigate()).text(),html);
  network=async()=>new Response('a different asset');
  await assert.rejects(install(),/changed during installation/);
  assert.equal(await (await cache.match('/src/app.js')).text(),'42');
});
