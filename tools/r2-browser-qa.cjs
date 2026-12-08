// Run against a built app with Playwright, axe-core, jsqr and pngjs installed locally.
const { spawn } = require('node:child_process');
const { resolve } = require('node:path');
const { mkdirSync } = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const axe = require('axe-core');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');

const origin = 'http://127.0.0.1:31784';
const root = resolve(__dirname, '..');
const env = { PROMOTIONS_PREVIEW_FIXTURES:'1', NODE_ENV:'production', HOST:'127.0.0.1', PORT:'31784' };
for (const key of ['PATH','SystemRoot','WINDIR','TEMP','TMP','PATHEXT','COMSPEC']) {
  if (process.env[key]) env[key] = process.env[key];
}
const campaign = {
  id:'qa-coffee', store:'checkers-hyper', title:'Synthetic coffee offer', terms:'Browser test fixture',
  start:'2026-01-01', end:'2027-01-01', status:'approved', cover:'coffee', period:'Weekly', passLimit:1,
};
const code = 'A12BC34DE567';
const original = {
  name:'Checkers Hyper', unit:'1', phone:'011 000 0000', description:'Synthetic listing',
  hours:['00:00–23:59','00:00–23:59','00:00–23:59'], revision:'original',
};

async function fixtureContext(browser, options) {
  const context = await browser.newContext(options);
  let directory = original;
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/directory') return route.fulfill({json:{source:'live',records:{'checkers-hyper':directory}}});
    if (url.pathname === '/api/campaigns') return route.fulfill({json:{mode:'live',items:[
      campaign,
      {...campaign,id:'qa-expired',title:'Synthetic expired',end:'2026-01-02'},
      {...campaign,id:'qa-draft',title:'Synthetic draft',status:'draft'},
    ]}});
    return route.continue();
  });
  await context.addInitScript(({ code, campaign }) => {
    localStorage.setItem('newmarket-guide.tour.v1','done');
    sessionStorage.setItem('newmarket.staff.checkers-hyper','synthetic-browser-fixture');
    localStorage.setItem('newmarket.pass.' + campaign, JSON.stringify({
      campaign, code, store:'checkers-hyper', expiresAt:Date.now()+600000,
    }));
  }, {code,campaign:campaign.id});
  return {context, setDirectory: value => { directory = value; }};
}

async function checks(page, width, motion) {
  const search = page.locator('#global-search');
  const results = page.locator('#search-results');
  await page.goto(origin+'/#/search');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('newmarket.public-directory.v1'))?.records?.['checkers-hyper']);
  for (const [query,id] of [['checkrs','checkers-hyper'],['chemist','dis-chem'],['specs','icare-optometrist'],['coffee','seattle-coffee-company'],['1','checkers-hyper'],['Checkers open now','checkers-hyper']]) {
    await search.fill(query);
    await results.locator(`a[href="#/place/${id}"]`).first().waitFor();
    assert.equal(await search.evaluate(input => document.activeElement === input),true);
  }
  await search.fill('coffee near Checkers Hyper');
  await results.getByText(/ordered by approximate|distance unavailable/).waitFor();
  await search.fill('Reception');
  await results.locator('a[href="#/navigate/amenity/desk"]').waitFor();
  await search.fill('Entrance B');
  await results.locator('a[href="#/navigate/from/b"]').waitFor();
  await search.fill('zxyquux');
  await results.getByText('No results',{exact:true}).waitFor();
  await search.fill('synthetic');
  await results.getByRole('link',{name:campaign.title}).waitFor();
  assert.doesNotMatch(await results.innerText(), /Synthetic expired|Synthetic draft/);
  await search.fill('checkrs');
  await results.locator('a[href="#/place/checkers-hyper"]').first().click();
  await page.locator('.detail-visual img').waitFor();
  await page.getByText('Store hours',{exact:false}).first().waitFor();
  await page.getByRole('link',{name:'Call store',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Current promotions'}).waitFor();
  await page.getByRole('button',{name:'Pin to My Visit',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Pinned to My Visit',exact:true}).getAttribute('aria-pressed'),'true');
  await page.goto(origin+'/#/place/makro');
  await page.getByText(/External precinct/).waitFor();
  await page.getByRole('link',{name:'Get directions',exact:true}).first().waitFor();
  console.log(`PASS ${width}px ${motion}: search terms, intent, focus, offer filtering and profile actions`);
}

async function inspectContrast(page, path) {
  await page.addScriptTag({content:axe.source});
  const violations = await page.evaluate(async () => (await axe.run({runOnly:['color-contrast']})).violations
    .flatMap(rule => rule.nodes.map(node => ({target:node.target, summary:node.failureSummary}))));
  for (const violation of violations) console.log('CONTRAST',path,JSON.stringify(violation));
  return violations.length;
}

async function localRoute(page,path) {
  const hash = '#/'+path;
  await page.evaluate(value => { location.hash = value; },hash);
  await page.waitForURL(origin+'/'+hash);
  const marker = path === 'studio' ? '#main.hub-main' : '#main.page-'+path.split('/')[0];
  await page.locator(marker+' h1').first().waitFor();
}

async function matrix(page) {
  let violations = 0;
  const screenshots = process.env.QA_CAPTURES;
  if (screenshots) mkdirSync(screenshots,{recursive:true});
  for (const appearance of ['light','dark','system']) {
    for (const navigation of ['midnight','light']) {
      for (const textSize of ['standard','large']) {
        await localRoute(page,'settings');
        for (const [key,value] of Object.entries({appearance,navigationColour:navigation,textSize})) {
          await page.locator(`[data-preference="${key}"]`).selectOption(value);
        }
        const themed = appearance === 'system' ? 'dark' : appearance;
        assert.equal(await page.locator('html').getAttribute('data-appearance'),themed);
        assert.equal(await page.locator('html').getAttribute('data-navigation-colour'),navigation);
        assert.equal(await page.locator('html').getAttribute('data-text-size'),textSize);
        for (const path of ['home','search','place/checkers-hyper','navigate','studio','promotion/qa-coffee','settings']) {
          await localRoute(page,path);
          if(path.startsWith('promotion/')) await page.locator('.pass-voucher').waitFor();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth);
          assert.ok(overflow <= 1, `Horizontal overflow: ${appearance}/${navigation}/${textSize} ${path} (+${overflow}px)`);
          if (screenshots && (path === 'home' || (textSize === 'large' && navigation === 'light'))) {
            const name = [appearance,navigation,textSize,path.replaceAll('/','-')].join('-');
            await page.locator('.detail-visual img,.pass-voucher img').evaluateAll(images =>
              Promise.all(images.map(image => image.decode().catch(() => {}))));
            await page.screenshot({path:resolve(screenshots,name+'.png'),animations:'disabled'});
            if (path.startsWith('promotion/')) {
              await page.locator('.pass-voucher img').screenshot({path:resolve(screenshots,name+'-qr.png')});
            }
          }
          if (appearance !== 'system' && textSize==='large' && navigation==='light') {
            violations += await inspectContrast(page,path);
          }
        }
      }
    }
  }
  assert.equal(violations,0);
  console.log('PASS 12 settings combinations across 7 routes; 14 axe contrast scans');
}

async function qr(page) {
  for (const appearance of ['light','dark']) {
    await page.goto(origin+'/#/settings');
    await page.locator('[data-preference="appearance"]').selectOption(appearance);
    await page.goto(origin+'/#/promotion/qa-coffee');
    const image = page.locator('.pass-voucher img');
    await image.waitFor();
    await image.evaluate(node => node.decode());
    const pixels = PNG.sync.read(await image.screenshot({animations:'disabled'}));
    const value = jsQR(new Uint8ClampedArray(pixels.data),pixels.width,pixels.height);
    assert.equal(value?.data,origin+'/#/redeem-pass/checkers-hyper/'+code);
    await page.goto(value.data);
    const manualCode = page.locator('input[name="code"]');
    await manualCode.waitFor();
    assert.equal((await manualCode.inputValue()).replaceAll('-',''),code);
    await page.goto(origin+'/map/b');
    await page.waitForURL('**/#/navigate/from/b/sign');
    assert.equal((await page.request.get(origin+'/map/invalid')).status(),404);
    console.log('PASS '+appearance+': decoded rendered pass QR and checked valid/invalid entrance links');
  }
}

(async () => {
  const server = spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    await new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error('Fixture server timeout')),12000);
      server.stdout.on('data', chunk => {
        if(String(chunk).includes('server listening')) {clearTimeout(timer);resolve();}
      });
      server.once('exit',() => {clearTimeout(timer);reject(Error('Fixture server exited'));});
    });
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    });
    for (const width of [1280,320]) for (const motion of ['reduce','no-preference']) {
      const {context,setDirectory} = await fixtureContext(browser,{viewport:{width,height:820},reducedMotion:motion,colorScheme:'dark'});
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror',error => errors.push(error.message));
      await page.goto(origin+'/');
      await page.locator('.welcome-wordmark').evaluate(image => image.decode());
      await page.getByRole('button',{name:'Enter the app'}).click();
      if (motion === 'no-preference') await page.locator('.welcome-transition').waitFor();
      await page.locator('.welcome-transition').waitFor({state:'detached'});
      await page.locator('#main.page-home').waitFor();
      const returnPage = await context.newPage();
      await returnPage.goto(origin+'/');
      await returnPage.locator('#main.page-home').waitFor();
      await returnPage.close();
      await page.locator('#main.page-home').waitFor();
      assert.equal(await page.locator('html').getAttribute('data-motion'),motion==='reduce'?'reduced':'full');
      const playback = page.locator('[data-gallery-play]');
      await playback.waitFor();
      assert.equal(await playback.isDisabled(),motion==='reduce');
      if (motion !== 'reduce') {
        await playback.click();
        assert.equal(await playback.getAttribute('aria-label'),'Play gallery autoplay');
        await playback.click();
        assert.equal(await playback.getAttribute('aria-label'),'Pause gallery autoplay');
      }
      await checks(page,width,motion);
      setDirectory({...original,name:'QA Relocated Store',unit:'',phone:'',hours:['','',''],revision:'moved'});
      await page.goto(origin+'/#/search');
      const search = page.locator('#global-search');
      await context.setOffline(true);
      await context.setOffline(false);
      await search.fill('relocated store');
      await page.locator('#search-results a[href="#/place/checkers-hyper"]').first().click();
      await page.locator('.place-status-row').getByText('Retailer hours unconfirmed').waitFor();
      assert.equal(await page.locator('.page-place a[href^="tel:"]').count(),0);
      assert.equal(await page.getByText('View shop location',{exact:true}).count(),0);
      await page.locator('.page-place').getByText('Shop number unavailable',{exact:true}).first().waitFor();
      if (width===320 && motion==='reduce') {
        await matrix(page);
        await qr(page);
        await localRoute(page,'settings');
        const override = page.locator('[data-preference="motion"]');
        await override.selectOption('full');
        assert.equal(await page.locator('html').getAttribute('data-motion'),'full');
        await override.selectOption('reduced');
        assert.equal(await page.locator('html').getAttribute('data-motion'),'reduced');
      }
      assert.deepEqual(errors,[]);
      await context.close();
    }
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
