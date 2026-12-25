// npm run test:shopper builds a local preview before running this file.
// All requests stay local. No mall credentials are required.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

assert.match(await readFile('dist/index.html','utf8'), /data-directory="published"/,
  'Build a preview without campaign storage before running the shopper checks.');
const port='31788';
const origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['server.js'],{
  env:{NODE_ENV:'production',VERCEL_ENV:'preview',HOST:'127.0.0.1',PORT:port,PATH:process.env.PATH},
  stdio:['ignore','pipe','inherit'],
});

// Exercise the same interactions with motion on and off. Observe insertion
// instead of sampling midway through an animation on a busy test runner.
async function motionChecks(engine,browser) {
  const page = await browser.newPage({
    viewport:{width:320,height:740},isMobile:true,hasTouch:true,
    reducedMotion:'no-preference',serviceWorkers:'block',
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7000);
  await page.addInitScript(()=>localStorage.setItem('newmarket-guide.preferences.v1',
    JSON.stringify({appearance:'dark',textSize:'large'})));
  await page.goto(origin+'/#/home');
  await page.locator('.nm-finder').waitFor();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    window.effects=[];
    new MutationObserver(records=>{
      for (const record of records) for(const node of record.addedNodes){
        if(node.matches?.('.visit-flight,.story-outgoing'))window.effects.push(node.className);
      }
    }).observe(document.body,{childList:true,subtree:true});
  });
  const byline=page.locator('.nm-brand span');
  assert.match(await byline.textContent(),/Carter Digitals/);
  assert.ok(await byline.evaluate(el=>el.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(el).lineHeight))
    && el.offsetWidth<=el.parentElement.clientWidth+1),'Publisher credit must fit on a single line at 320px');
  await page.locator('.provenance .publisher-signature').click();
  await page.locator('.publisher-card').waitFor();
  assert.equal(await page.locator('#publisher-name').textContent(),'Carter Digitals');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('.nm-back [data-action=back]').click();
  await page.locator('.nm-finder').waitFor();
  for(const mode of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion:mode});
    await page.locator('html[data-motion="'+(mode==='reduce'?'reduced':'full')+'"]').waitFor();
    await page.evaluate(()=>window.effects=[]);
    const top=()=>page.locator('.nm-finder').evaluate(el=>el.offsetTop);
    const initial=await top();
    for(const n of [1,2,0]){
      await page.locator('[data-slide="'+n+'"]').click();
      assert.ok(Math.abs(await top()-initial)<2,'Search must stay put when switching stories');
    }
    await page.locator('.story-outgoing').waitFor({state:'detached'});
    await page.locator('.nm-stores').click();
    const pin=page.locator('.directory-pin-btn').first();
    await pin.click();
    await page.locator('.visit-flight').waitFor({state:'detached'});
    assert.equal(await page.locator('.dock-count').innerText(),'1');
    const effects=await page.evaluate(()=>window.effects);
    assert.equal(effects.filter(c=>c.includes('story-outgoing')).length,mode==='reduce'?0:3);
    assert.equal(effects.filter(c=>c.includes('visit-flight')).length,mode==='reduce'?0:1);
    await pin.click();
    await page.goBack();
    await page.locator('.nm-finder').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);
  console.log(engine+': full and reduced motion, stable carousel, pin feedback and back navigation passed');
  await page.close();
}

async function shoppingTrip(engine,browser) {
  const context=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-ZA',
    timezoneId:'Africa/Johannesburg',reducedMotion:'reduce',serviceWorkers:'allow',
  });
  const errors=[],requests=[];
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  // Test the lite layout on both engines. A separate case loads real WebGL.
  await context.addInitScript(()=>{
    if (!localStorage.getItem('newmarket-guide.preferences.v1'))
      localStorage.setItem('newmarket-guide.preferences.v1',JSON.stringify({mapMode:'2d'}));
  });
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api/'))requests.push(request.url());});
  page.on('response',response=>{if(response.status()>=400)errors.push([response.status(),response.url()]);});
  const main=route=>page.locator('#main.page-'+route).waitFor();
  const loc=selector=>page.locator(selector);
  const click=selector=>loc(selector).click();
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('newmarket-guide.v1')));
  const visit=()=>click('.bottom-nav [data-visit-dock]');
  const home=()=>click('.bottom-nav [href="#/home"]');
  const go=async route=>{
    await page.evaluate(value=>{location.hash='#/'+value;},route);
    await main(route.split('/')[0]);
  };

  await page.goto(origin+'/');
  await main('home');
  assert.equal(await loc('.welcome').count(),0);
  assert.equal(await loc('link[rel="manifest"]').getAttribute('crossorigin'),'use-credentials');
  await page.waitForFunction(async()=>Boolean(await navigator.serviceWorker.getRegistration()),null,{timeout:20000});
  await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready.then(()=>true),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker failed to install')),20000))]));
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller &&
    document.querySelector('link[rel="manifest"]')?.getAttribute('href')==='/manifest.webmanifest');
  await page.reload();
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  if(engine==='chromium'){
    const cdp=await context.newCDPSession(page);
    for (const [type,x] of [['touchStart',310],['touchMove',230],['touchMove',120],['touchEnd',0]]) {
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:180}]:[]});
    }
    // Leaving a second protocol session attached resets Chromium's emulated
    // offline status in navigator.onLine after a reload.
    await cdp.detach();
  } else await click('[data-slide="1"]');
  await loc('[data-slide="1"][aria-pressed="true"]').waitFor();
  await click('[data-slide="0"]');
  const finder=loc('#overview-search input');
  await finder.fill('Woolies');
  await finder.press('ArrowDown');
  assert.equal(await loc('#day-results a:focus').getAttribute('href'),'#/place/woolworths');
  await page.keyboard.press('Escape');
  assert.ok(await loc('#day-results').isHidden());
  await finder.fill('coffee + pharmacy + groceries');
  await finder.press('Enter');
  await main('plan-trip');
  assert.equal(await loc('.vb-entry').count(),3);
  await loc('[data-choice="2"]').selectOption('food-lovers-market');
  await click('[data-action="draft-review"]');
  await click('[data-minutes="30"]');
  assert.match(await loc('.vb-fit').innerText(),/min over/);
  await click('[data-minutes="90"]');
  assert.doesNotMatch(await loc('.vb-fit').innerText(),/min over/);
  await click('[data-action="draft-save"]');
  await main('wander');
  assert.deepEqual((await stored()).wander,['mugg-and-bean','dis-chem','food-lovers-market']);
  assert.equal(await loc('.dock-count').innerText(),'3');
  await click('.visit-next-done');
  assert.equal(await loc('.visit-next-place h2').innerText(),'Dis-Chem');
  await click('.visit-tools a[href="#/navigate/visit"]');
  await main('navigate');
  await loc('#map-canvas .map-route-line').waitFor({state:'attached'});
  assert.equal(await loc('[data-visit-order]').count(),3);
  await click('.entrance-start-pill[data-id="b"]');
  assert.equal(await loc('.entrance-start-pill[data-id="b"]').getAttribute('aria-pressed'),'true');
  await page.goBack();
  await main('wander');
  await click('.visit-tools [href="#/transport/find-my-car"]');
  await loc('#parking-form [name="garage"]').selectOption('ascot');
  await loc('#parking-form [name="entrance"]').selectOption('c');
  await loc('#parking-form [name="bay"]').fill('Row F & 4');
  await click('#parking-form button[type="submit"]');
  await loc('.car-saved-bay').waitFor();
  await page.reload();
  assert.equal(await loc('.car-saved-bay').innerText(),'Row F & 4');
  await home();
  assert.match(await loc('.nm-story:visible').innerText(),/Dis-Chem/);
  await visit();
  assert.equal(await loc('[role="progressbar"]').getAttribute('aria-valuenow'),'1');
  await click('.visit-next-done');
  await click('.visit-next-done');
  assert.match(await loc('.visit-next').innerText(),/Row F & 4/);
  assert.ok(!(await loc('a[href^="https://wa.me"]').first().getAttribute('href')).includes('Row'));
  await click('.visit-next-open');
  assert.equal(await loc('.car-saved-bay').innerText(),'Row F & 4');
  console.log(engine+': search, swap, trip, progress, private parking and return passed');

  await go('directory/all');
  assert.equal(await loc('.directory-cell').count(),72);
  await click('[data-layout="list"]');
  assert.equal(await loc('.directory-compact-item').count(),72);
  await click('.directory-scopes [href="#/directory/dine"]');
  await loc('.directory-scope[href="#/directory/dine"][aria-current]').waitFor();
  assert.equal(await loc('.directory-cell').count(),14);
  await loc('#directory-search').fill('Woolies');
  await click('#directory-results a[href="#/directory/all"]');
  await loc('.directory-scope[href="#/directory/all"][aria-current]').waitFor();
  assert.equal(await loc('#directory-search').inputValue(),'Woolies');
  assert.equal(await loc('.directory-cell').count(),1);
  await loc('#directory-search').fill('Shop 11');
  await loc('.directory-cell:nth-child(2)').waitFor();
  assert.equal(await loc('.directory-cell').count(),2);
  await loc('.directory-cell a[href="#/place/checkers-hyper"]').first().click();
  await main('place');
  await click('.nm-tools [data-action="favourite"]');
  assert.deepEqual((await stored()).favourites,['checkers-hyper']);
  assert.ok(await loc('main a[href^="tel:"]').count());
  await go('promotions');
  assert.equal(await loc('.retailer-card .nm-outbound').count(),5);
  await go('plan-trip');
  await loc('#errands input').fill('Woolies + UnknownBrandXYZ');
  await click('#errands button');
  assert.ok(await loc('.vb-save').isDisabled());
  await click('.vb-unmatched [data-action="draft-remove"]');
  assert.match(await loc('.vb-estimate').innerText(),/stops mapped/);
  await click('.vb-detail');
  await main('place');
  await page.goBack();
  await main('plan-trip');
  assert.match(await loc('.vb-entry').innerText(),/Woolworths/);
  console.log(engine+': directory, contact, favourites, specials, draft recovery passed');

  await go('site-plan/stores');
  assert.equal(await loc('.site-matches button').count(),52);
  const drawing=loc('.site-drawing');
  const startBox=await drawing.getAttribute('viewBox');
  await click('.site-controls [data-zoom="in"]');
  assert.notEqual(await drawing.getAttribute('viewBox'),startBox);
  await click('[data-zoom="centre"]');
  await loc('.site-plot:has(.checkers-hyper) polygon').tap();
  assert.match(await loc('.site-store-title h2').innerText(),/Checkers Hyper/);
  await click('.site-selected [data-site-store="checkers-medirite"]');
  assert.match(await loc('.site-store-title').innerText(),/Checkers Medirite/);
  await click('.site-scopes [data-scope="saved"]');
  assert.equal(await loc('.site-matches button').count(),3);
  await loc('#site-search').fill('Woolies');
  await loc('#site-search').press('Enter');
  assert.match(await loc('.site-store-title').innerText(),/Shop 63/);
  assert.equal(new URL(page.url()).hash,'#/site-plan/stores/woolworths');
  await click('.site-links [data-action="wander"]');
  assert.equal((await stored()).wander.at(-1),'woolworths');
  await click('.site-links [data-action="wander"]');
  assert.equal((await stored()).wander.length,3);
  console.log(engine+': store plan, zoom, tap, shared shop, saved filter and search passed');
  await context.setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await page.reload();
  await page.waitForFunction(()=>!navigator.onLine);
  await loc('[data-directory-unavailable]').waitFor();
  // The manifest must remain accessible on a protected host and on an offline reload.
  const manifest = await page.evaluate(async()=> {
    const link = document.querySelector('link[rel="manifest"]');
    const response = await fetch(link.href, {credentials:'include'});
    return response.json();
  });
  assert.equal(manifest.start_url,'/#/home');
  assert.match(await loc('.site-store-title').innerText(),/Woolworths/);
  await visit();
  assert.match(await loc('.visit-next').innerText(),/Row F & 4/);
  await go('navigate/visit');
  await loc('#map-canvas .map-route-line').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.querySelector('.map-board img')?.naturalWidth>0);
  await go('home/gallery');
  await page.waitForFunction(()=>{
    const bounds=document.querySelector('.photo-stage')?.getBoundingClientRect();
    return bounds && bounds.top>=0 && bounds.bottom<=innerHeight;
  });
  assert.ok(await loc('.photo-stage').isVisible());
  const photos=loc('.photo-stage img');
  assert.equal(await photos.count(),7);
  await photos.evaluateAll(images=>Promise.all(images.map(img=>{img.loading='eager';return img.decode();})));
  await loc('.photo-controls [data-step="1"]').click();
  assert.match(await loc('.photo-caption').innerText(),/Inside Newmarket/);
  await loc('.photo-details [data-jump="2"]').click();
  assert.match(await loc('.photo-action').getAttribute('href'),/mugg-and-bean/);
  await loc('.photo-stage').click();
  await loc('.photo-dialog[open]').waitFor();
  await loc('.photo-dialog [data-step="-1"]').click();
  assert.match(await loc('.photo-dialog figcaption').innerText(),/Inside Newmarket/);
  assert.equal(await loc('.photo-dialog-count').innerText(),'02 / 07');
  await loc('.photo-dialog [data-jump="6"]').click();
  assert.match(await loc('.photo-dialog figcaption').innerText(),/Newmarket from above/);
  await page.keyboard.press('ArrowRight');
  assert.equal(await loc('.photo-dialog-count').innerText(),'01 / 07');
  await loc('.photo-close').click();
  assert.equal(await loc('.photo-details [data-jump="0"]').getAttribute('aria-pressed'),'true');
  await loc('.photo-dialog[open]').waitFor({state:'hidden'});
  await loc('.day-more > summary').click();
  assert.equal(await loc('.home-arrival-gates a').count(),5);
  await context.setOffline(false);
  await loc('[data-directory-unavailable]').waitFor({state:'detached'});
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
  console.log(engine+': offline reload, parking, map, gallery, reconnect and no API calls passed');
  await context.close();
}

try {
  await new Promise((resolve,reject)=>{
    server.stdout.on('data',chunk=>{if(String(chunk).includes('server listening'))resolve();});
    server.once('exit',()=>reject(Error('Local server exited before starting')));
  });
  for(const [name,engine] of Object.entries({chromium,webkit})){
    if(process.env.BROWSER_ENGINE && process.env.BROWSER_ENGINE!==name)continue;
    const browser=await engine.launch(engine===chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
    try {await motionChecks(name,browser);await shoppingTrip(name,browser);} finally {await browser.close();}
  }
} finally { server.kill(); }
