// Disposable localhost-only service-worker update and rollback check.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname, '../dist');
const original=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const match=original.match(/const SHELL = (.*);/);
if(!match) throw Error('Built public shell manifest is missing');
const shell=JSON.parse(match[1]), next={...shell,version:shell.version+'-local-qa'};
const updated=original.replace(match[0],'const SHELL = '+JSON.stringify(next)+';');
let version='original',browser;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname.startsWith('/api/')) {res.writeHead(503,{'Content-Type':'application/json'});return res.end('{}');}
 if(url.pathname==='/sw.js'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});return res.end(version==='original'?original:updated);}
 const relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 const file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 fs.readFile(file,(error,data)=>{if(error){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);});
});
const env={};for(const key of ['PATH','SystemRoot','WINDIR','TEMP','TMP','PATHEXT','COMSPEC'])if(process.env[key])env[key]=process.env[key];
async function waitFor(page, predicate, label) {
 const deadline=Date.now()+30000;
 while(Date.now()<deadline) {if(await predicate())return;await page.waitForTimeout(250);}
 throw Error('Timed out waiting for '+label);
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,env,args:['--disable-background-networking','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const context=await browser.newContext();await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();page.on('dialog',dialog=>dialog.dismiss());
 await page.goto(origin+'/#/settings');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();
 await page.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:30000});
 const second=await context.newPage();second.on('dialog',dialog=>dialog.dismiss());await second.goto(origin+'/#/settings');
 version='updated';await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update();});
 await waitFor(page,()=>page.evaluate(async()=>Boolean((await navigator.serviceWorker.ready).waiting)),'waiting update');
 console.log('Update is waiting with two tabs open');
 await page.evaluate(()=>{window.__updateBlocked=false;navigator.serviceWorker.addEventListener('message',event=>{if(event.data?.type==='UPDATE_BLOCKED')window.__updateBlocked=true;});});
 await page.evaluate(async()=>{(await navigator.serviceWorker.ready).waiting.postMessage({type:'ACTIVATE_UPDATE'});});
 await page.waitForFunction(()=>window.__updateBlocked,null,{timeout:15000});
 console.log('Update blocked with two tabs open');
 assert.equal(await page.evaluate(async()=>Boolean((await navigator.serviceWorker.ready).waiting)),true);
 await second.close();
 await page.evaluate(async()=>{(await navigator.serviceWorker.ready).waiting.postMessage({type:'ACTIVATE_UPDATE'});});
 await waitFor(page,()=>page.evaluate(async(version)=>(await caches.keys()).includes('newmarket-shell-'+version),next.version),'new cache');
 await waitFor(page,()=>page.evaluate(async(version)=>!(await caches.keys()).includes('newmarket-shell-'+version),shell.version),'old cache removal');
 console.log('Update activated and previous cache removed');
 // Activation does not claim existing clients; reload to make the new worker
 // control this page before asking it to wait for the rollback.
 await page.reload();await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:30000});
 version='original';await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update();});
 await waitFor(page,()=>page.evaluate(async()=>Boolean((await navigator.serviceWorker.ready).waiting)),'waiting rollback');
 console.log('Rollback is waiting');
 await page.evaluate(async()=>{(await navigator.serviceWorker.ready).waiting.postMessage({type:'ACTIVATE_UPDATE'});});
 await waitFor(page,()=>page.evaluate(async(version)=>(await caches.keys()).includes('newmarket-shell-'+version),shell.version),'rollback cache');
 await waitFor(page,()=>page.evaluate(async(version)=>!(await caches.keys()).includes('newmarket-shell-'+version),next.version),'updated cache removal');
 console.log('PASS local Chromium worker update, multi-tab block, old-cache removal and rollback');
 await context.close();
})().catch(error=>{console.error('FAIL worker update QA:',error.message);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));});
