// Requires a locally installed Playwright package and browser binaries; no downloads are performed.
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
let playwright;
try { playwright = await import('playwright'); }
catch { console.error('Browser smoke unavailable: install the approved Playwright package and Chromium/WebKit binaries locally.'); process.exit(2); }
const port = process.env.BROWSER_ENGINE === 'webkit' ? '31787' : '31786';
const env={PROMOTIONS_PREVIEW_FIXTURES:'1',NODE_ENV:'production',PORT:port,HOST:'127.0.0.1'};
for (const name of ['PATH','SystemRoot','WINDIR','TEMP','TMP','PATHEXT','COMSPEC']) if (process.env[name]) env[name]=process.env[name];
const server=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','pipe']});
const origin='http://127.0.0.1:'+port;
try {
  await new Promise((resolve,reject) => {
    const timeout=setTimeout(() => reject(Error('Local fixture server did not start')),15000);
    server.stdout.on('data',chunk => { if (String(chunk).includes('server listening')) { clearTimeout(timeout); resolve(); } });
    server.on('exit',() => { clearTimeout(timeout); reject(Error('Local fixture server exited before starting')); });
  });
  const engines = process.env.BROWSER_ENGINE ? [process.env.BROWSER_ENGINE] : ['chromium','webkit'];
  for (const engine of engines) {
    const browser=await playwright[engine].launch({headless:true, executablePath:engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined});
    try {
      const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow',reducedMotion:'reduce'});
      await context.route('**/*',route=>{ const url=new URL(route.request().url()); return url.origin===origin ? route.continue() : route.abort(); });
      await context.addInitScript(() => localStorage.setItem('newmarket-guide.tour.v1','done'));
      const page=await context.newPage(), errors=[];
      page.setDefaultTimeout(15000);
      console.log(engine+' '+browser.version());
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin+'/#/home');
      await page.waitForSelector('#main');
      await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker readiness timeout')),20000))]));
      await page.reload();
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
      console.log(engine+': service worker controls the fixture shell');
      for (const route of ['explore','navigate','wander','home']) {
        await page.locator(`.bottom-nav a[href="#/${route}"]`).evaluate(el=>el.click());
        await page.waitForURL('**/#/'+route);
        await page.locator('#main.page-'+route).waitFor();
      }
      await page.locator('.bottom-nav [data-action="open-menu"]').evaluate(el=>el.click());
      await page.locator('#mall-menu[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#mall-menu[open]').waitFor({state:'hidden'});
      await page.goBack(); await page.waitForURL('**/#/wander');
      await page.goForward(); await page.waitForURL('**/#/home');
      await page.locator('#main.page-home').waitFor();
      console.log(engine+': dock navigation and history passed');
      const gallery=page.locator('.photo-stage');
      if (!await gallery.isVisible()) await page.locator('details:has(.photo-stage)>summary').click();
      await gallery.focus();
      const position = page.locator('.photo-position');
      const previous = await position.textContent();
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(value=>document.querySelector('.photo-position')?.textContent!==value,previous);
      await page.goto(origin+'/#/navigate/from/b/sign');
      await page.waitForSelector('#main');
      for (let i=0;i<50;i++) await page.evaluate(i=>{location.hash=i%2?'#/explore':'#/home';},i);
      await page.waitForTimeout(600);
      assert.ok(await page.locator('#main').count());
      await context.setOffline(true);
      await page.waitForFunction(()=>!navigator.onLine);
      await page.reload();
      await page.waitForFunction(()=>!navigator.onLine);
      await page.evaluate(()=>{location.hash='#/navigate';});
      await page.waitForSelector('.map-board');
      assert.equal(await page.locator('[data-mode-choice="2d"]').getAttribute('aria-pressed'),'true');
      await page.evaluate(()=>{location.hash='#/studio';});
      await page.getByRole('heading',{name:'Staff access unavailable offline'}).waitFor();
      assert.deepEqual(errors,[]);
      console.log(engine+': navigation, history, gallery, direct link and offline 2D smoke passed');
      await context.close();
    } finally { await browser.close(); }
  }
} finally { server.kill(); }
