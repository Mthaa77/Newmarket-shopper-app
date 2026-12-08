const {spawn}=require('child_process');
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
const root=require('node:path').resolve(__dirname, '..'),origin='http://127.0.0.1:31783';
const env={PROMOTIONS_PREVIEW_FIXTURES:'1',NODE_ENV:'production',PORT:'31783',HOST:'127.0.0.1'};
for(const k of ['PATH','SystemRoot','WINDIR','TEMP','TMP','PATHEXT','COMSPEC'])if(process.env[k])env[k]=process.env[k];
const server=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
let context;const checks=[];
async function test(name,fn){try{const detail=await fn();checks.push({name,result:'PASS',detail:detail||''});console.log('PASS '+name+(detail?' — '+detail:''));}catch(e){checks.push({name,result:'FAIL',detail:e.message});console.log('FAIL '+name+' — '+e.message);}}
async function start(){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Local server startup timeout')),25000);server.stdout.on('data',chunk=>{if(String(chunk).includes('server listening')){clearTimeout(timer);resolve();}});server.on('exit',()=>{clearTimeout(timer);reject(Error('Local fixture server failed to start'));});server.on('error',reject);});}
async function network(page, expected) {
 try { await page.waitForFunction(value => navigator.onLine === value, expected, {timeout:12000}); }
 catch { const actual=await page.evaluate(()=>({online:navigator.onLine,hash:location.hash})); throw Error(`Expected browser online=${expected}; observed ${JSON.stringify(actual)}`); }
 assert.equal(await page.evaluate(() => navigator.onLine), expected);
}
async function hashRoute(page, route) { await page.evaluate(value => { location.hash = value; }, '#/' + route); await page.waitForURL('**/#/' + route); }
async function dismissTour(page){const tour=page.locator('#shopper-tour[open]');if(await tour.count())await tour.locator('[data-tour-action="skip"]').click();}
(async()=>{
 await start();
 for(const config of [{name:'Desktop',viewport:{width:1280,height:800}},{name:'Mobile emulation',viewport:{width:390,height:844},isMobile:true,hasTouch:true}]){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'newmarket-chrome-qa-'));
  context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,env,viewport:config.viewport,isMobile:!!config.isMobile,hasTouch:!!config.hasTouch,args:['--disable-background-networking','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  let offline=false,variant='QA Fresh Store';const page=context.pages()[0]||await context.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  async function isolatedPage(run) {
   const isolated=await context.newPage();
   isolated.on('pageerror',e=>pageErrors.push(e.message));
   try { return await run(isolated); }
   finally { await isolated.close(); }
  }
  async function setNetwork(value) {
   await context.setOffline(!value);
   await network(page,value);
  }
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();if(url.pathname==='/api/directory'&&!offline)return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({source:'live',records:{'checkers-hyper':{name:variant,unit:'200',phone:'011 000 0000',description:'Synthetic QA listing',hours:['09:00–18:00','09:00–18:00','09:00–18:00'],revision:'synthetic-revision'}}})});return route.continue();});
  console.log('Testing '+config.name+' using '+await page.evaluate(()=>navigator.userAgent));
  try{
   await page.goto(origin+'/#/directory/shop',{waitUntil:'domcontentloaded',timeout:30000});
   const ready=await test(config.name+' — worker and synthetic directory',async()=>{await page.waitForFunction(()=>JSON.parse(localStorage.getItem('newmarket.public-directory.v1')||'null')?.records?.['checkers-hyper']?.name==='QA Fresh Store',null,{timeout:30000});await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker readiness timed out')),45000))]));await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:30000});await page.getByText('QA Fresh Store',{exact:true}).first().waitFor({timeout:20000});});
   await test(config.name+' — installability',async()=>{const cdp=await context.newCDPSession(page);try {const manifest=await cdp.send('Page.getAppManifest');const result=await cdp.send('Page.getInstallabilityErrors');assert.ok(manifest.data);const m=JSON.parse(manifest.data);assert.equal(m.display,'standalone');assert.ok(m.icons.some(i=>i.sizes==='192x192'));assert.ok(m.icons.some(i=>i.sizes==='512x512'));assert.deepEqual(manifest.errors,[]);assert.deepEqual(result.installabilityErrors,[]);return 'Chromium criteria only; no device install';} finally {await cdp.detach();}});
   await test(config.name+' — dock navigation and history',()=>isolatedPage(async page=>{await page.goto(origin+'/#/home');await page.locator('#main.page-home').waitFor({timeout:30000});await dismissTour(page);for(const route of ['explore','navigate','wander','home']){await dismissTour(page);await page.locator(`.bottom-nav a[href="#/${route}"]`).click({timeout:30000});await page.waitForURL('**/#/'+route,{timeout:30000});await page.locator('#main.page-'+route).waitFor({timeout:30000});}await dismissTour(page);await page.locator('.bottom-nav [data-action="open-menu"]').click();await page.locator('#mall-menu[open]').waitFor();await page.keyboard.press('Escape');await page.locator('#mall-menu[open]').waitFor({state:'hidden'});await page.goBack();await page.waitForURL('**/#/wander',{timeout:30000});await page.locator('#main.page-wander').waitFor({timeout:30000});await page.goForward();await page.waitForURL('**/#/home',{timeout:30000});await page.locator('#main.page-home').waitFor({timeout:30000});}));
   await test(config.name+' — gallery and direct link',()=>isolatedPage(async page=>{await page.goto(origin+'/#/home');await page.locator('#main.page-home').waitFor({timeout:30000});await dismissTour(page);await page.locator('.page-home .photo-stage').waitFor({timeout:30000});const stage=page.locator('.page-home .photo-stage');await stage.scrollIntoViewIfNeeded({timeout:30000});await stage.focus();const before=await page.locator('.photo-position').innerText();await page.keyboard.press('ArrowRight');await page.waitForFunction(v=>document.querySelector('.photo-position')?.textContent!==v,before);await page.goto(origin+'/#/navigate/from/b/sign');await page.locator('#main.page-navigate').waitFor({timeout:30000});assert.match(page.url(),/#\/navigate\/from\/b\/sign/);}));
   await test(config.name+' — save a visit and parking note',async()=>{
     await hashRoute(page,'place/checkers-hyper');
     await page.getByRole('button',{name:'Pin to My Visit',exact:true}).click();
     await hashRoute(page,'transport/find-my-car');
     const form=page.locator('#parking-form');
     await form.locator('[name="garage"]').selectOption('heidelberg');
     await form.locator('[name="bay"]').fill('Synthetic bay A3');
     await form.getByRole('button',{name:'Save parking location'}).click();
     await page.locator('.car-saved-bay').getByText('Synthetic bay A3').waitFor();
   });
   await hashRoute(page,'directory/shop');
   await page.getByText('QA Fresh Store',{exact:true}).first().waitFor();
   offline=true;
   await setNetwork(false);
   await test(config.name+' — offline reload and cached directory',async()=>{await page.reload({waitUntil:'domcontentloaded',timeout:30000});await network(page,false);await page.getByText(/Directory offline/).first().waitFor({timeout:20000});await page.getByText('QA Fresh Store',{exact:true}).first().waitFor({timeout:12000});return 'saved synthetic listing and stale label visible';});
   await test(config.name+' — offline 2D map fallback',async()=>{await hashRoute(page,'navigate');await network(page,false);await page.locator('#main.page-navigate').waitFor({timeout:20000});await page.locator('[data-mode-choice="2d"][aria-pressed="true"]').waitFor({timeout:20000});const state=await page.evaluate(()=>({online:navigator.onLine,hash:location.hash,buttons:[...document.querySelectorAll('[data-mode-choice]')].map(x=>({mode:x.dataset.modeChoice,pressed:x.getAttribute('aria-pressed')})),board:document.querySelector('.map-board')?.closest('[hidden]')?.outerHTML.slice(0,160)}));await page.locator('.map-board').waitFor({timeout:12000});assert.equal(await page.locator('[data-mode-choice="2d"]').getAttribute('aria-pressed'),'true');await page.waitForFunction(()=>{const img=document.querySelector('.map-board img');return img?.complete&&img.naturalWidth>0;},null,{timeout:20000});return JSON.stringify(state);});
   await test(config.name+' — offline search, saved visit and parking',async()=>{
     await hashRoute(page,'search');
     await page.locator('#global-search').fill('QA Fresh Store');
     await page.locator('#search-results').getByRole('link',{name:/QA Fresh Store/}).waitFor();
     await hashRoute(page,'wander');
     await page.getByRole('link',{name:/QA Fresh Store/}).first().waitFor();
     await hashRoute(page,'transport/find-my-car');
     await page.locator('.car-saved-bay').getByText('Synthetic bay A3').waitFor();
   });
   await test(config.name+' — staff offline guard',async()=>{await hashRoute(page,'studio');await network(page,false);await page.getByRole('heading',{name:'Staff access unavailable offline'}).waitFor({timeout:20000});
     await hashRoute(page,'redeem-pass/checkers-hyper');
     await page.getByRole('heading',{name:'Redemption unavailable offline'}).waitFor();
     await hashRoute(page,'submit-promotion/checkers-hyper');
     await page.getByRole('heading',{name:'Submission unavailable offline'}).waitFor();
   });
   variant='QA Reconnected Store';offline=false;await setNetwork(true);
   await test(config.name+' — automatic reconnect refresh',async()=>{await page.waitForFunction(()=>JSON.parse(localStorage.getItem('newmarket.public-directory.v1')||'null')?.records?.['checkers-hyper']?.name==='QA Reconnected Store',null,{timeout:20000});await hashRoute(page,'directory/shop');await network(page,true);await page.locator('#main.page-directory').waitFor({timeout:20000});await page.getByText('QA Reconnected Store',{exact:true}).first().waitFor({timeout:15000});});
   await test(config.name+' — manual reload after reconnect',async()=>{await page.reload({waitUntil:'domcontentloaded'});await network(page,true);await page.getByText('QA Reconnected Store',{exact:true}).first().waitFor({timeout:15000});});
   await test(config.name+' — cache privacy and page errors',async()=>{const paths=await page.evaluate(async()=>{let out=[];for(const key of await caches.keys())for(const req of await(await caches.open(key)).keys())out.push(new URL(req.url).pathname);return out});assert.ok(paths.length);assert.equal(paths.some(p=>/^\/(api|p|map)(\/|$)/.test(p)),false);assert.deepEqual(pageErrors,[]);return paths.length+' cached public paths';});
  }finally{await context.close();context=null;fs.rmSync(profile,{recursive:true,force:true});}
 }
})().catch(e=>{checks.push({name:'Setup',result:'FAIL',detail:e.message});console.log('FAIL Setup — '+e.message);}).finally(async()=>{if(context)await context.close();server.kill();console.log('RESULT '+JSON.stringify(checks));process.exitCode=checks.some(c=>c.result==='FAIL')?1:0;});
