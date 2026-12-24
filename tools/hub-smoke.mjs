// Rehearse a full workflow with a real, disposable local Redis. No external
// deployments, retail accounts, Vercel credentials or real promotions needed.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { chromium, webkit } from 'playwright';

// WebKit correctly rejects Secure cookies on a plain HTTP development host.
// Use a fresh, in-memory certificate and the same Express handlers on HTTPS.
if (process.argv[2]==='--serve-test') {
  assert.equal(process.env.HOST,'127.0.0.1');
  assert.equal(process.env.VERCEL_ENV,'preview');
  const {createServer}=await import('node:https');
  const {default:app}=await import('../server.js');
  const pem=execFileSync('openssl',['req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:P-256',
    '-nodes','-days','1','-keyout','-','-out','-','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],
    {stdio:['ignore','pipe','pipe']});
  createServer({key:pem,cert:pem},app).listen(Number(process.env.PORT),process.env.HOST,()=>console.log('ready'));
} else {
const redis=process.env.TEST_REDIS_REST_URL;
assert.match(redis||'',/^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/,'Use a disposable, loopback TEST_REDIS_REST_URL');
const secret=randomBytes(20).toString('hex');
const config={
  PATH:process.env.PATH, VERCEL_ENV:'preview', HOST:'127.0.0.1', NODE_ENV:'production',
  PROMOTION_NAMED_ACCOUNTS:'1', PROMOTION_ADMIN_KEY:randomBytes(32).toString('hex'),
  NEWMARKET_PRESENTER_HASH:createHash('sha256').update(secret).digest('hex'),
  UPSTASH_REDIS_REST_URL:redis, UPSTASH_REDIS_REST_TOKEN:'local',
};
const namespace=()=>'showcase-'+randomBytes(12).toString('hex');
execFileSync(process.execPath,['build.mjs'],{env:{...config,PROMOTIONS_PREVIEW_NAMESPACE:namespace()},stdio:'inherit'});

async function run(engine) {
  const gateway=createServer().listen(0,config.HOST);
  await once(gateway,'listening');
  const port=String(gateway.address().port);
  await new Promise(resolve=>gateway.close(resolve));
  const origin='https://127.0.0.1:'+port;
  const server=spawn(process.execPath,['tools/hub-smoke.mjs','--serve-test'],{
    env:{...config,PORT:port,PROMOTIONS_PREVIEW_NAMESPACE:namespace()},stdio:['ignore','pipe','inherit'],
  });
  let browser,page;
  const errors=[];
  try {
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Local server failed');})]);
    browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    const newPage=async()=>{
      const page=await browser.newPage({ignoreHTTPSErrors:true,serviceWorkers:'block',viewport:{width:390,height:844},hasTouch:true,isMobile:true,
        timezoneId:'Africa/Johannesburg',reducedMotion:engine===webkit?'reduce':'no-preference'});
      page.setDefaultTimeout(20000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(() => document.addEventListener('securitypolicyviolation', event => {
        console.error('Blocked directive ' + event.effectiveDirective);
      }));
      page.on('console', message => {
        if (message.text().startsWith('Blocked directive ')) errors.push(message.text());
      });
      page.on('response',r=>{if(r.status()>=500)errors.push(r.status()+' '+new URL(r.url()).pathname);});
      return page;
    };
    page=await newPage();
    const go=path=>page.goto(origin+'/#/'+path);
    const get=selector=>page.locator(selector).first();
    const tap=selector=>get(selector).click();
    const see=async selector=>{
      await get(selector).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Overflow at '+selector);
    };
    const switchRole=async role=>{
      await tap('[data-role="'+role+'"]');
      await see(role==='retailer'?'.retailer-hero':'.hub-insights');
    };
    await go('home');
    await tap('.nm-tools [data-action=open-menu]');
    await tap('.menu-studio');
    await see('#demo-login');
    assert.equal(await get('.hub-welcome .publisher-signature').getAttribute('href'),'#/reference');
    await page.fill('#demo-login-code','incorrect');
    await tap('#demo-login button[type=submit]');
    await see('[data-form-error]:visible');
    await page.fill('#demo-login-code',secret);
    await tap('#demo-login button[type=submit]');
    await see('.hub-insights');
    await page.reload();
    await see('.hub-insights');
    const session=(await page.context().cookies()).find(c=>c.name==='__Host-newmarket_studio');
    assert.ok(session?.httpOnly && session.secure && session.sameSite==='Strict');
    assert.equal(await page.evaluate(s=>JSON.stringify([localStorage,sessionStorage]).includes(s),secret),false);
    console.log(engine.name(),'session restored');
    // Hold the older marketing dashboard until a new retailer session is
    // already loading. A late response must not sign out or repaint either role.
    await tap('.hub-exit');
    await see('.nm-hub-return');
    let delayed;
    const first=new Promise(resolve=>{ delayed=resolve; });
    let release;
    const gate=new Promise(resolve=>{ release=resolve; });
    await page.route('**/api/studio?workspace=1',async route=>{
      const response=await route.fetch();
      delayed();
      await gate;
      await route.fulfill({response});
    },{times:1});
    await tap('.nm-hub-return');
    await Promise.race([first,page.waitForTimeout(20000).then(()=>{throw Error('No dashboard read');})]);
    const next=page.waitForRequest(r=>r.url().endsWith('/api/studio?workspace=1'));
    await tap('[data-role=retailer]');
    await next;
    release();
    await see('.retailer-hero');
    await page.fill('#listing-proposal textarea','Test Friday hours until 21:00.');
    await tap('#listing-proposal button');
    await see('.hub-store-details:has-text("Change awaiting marketing review")');
    await tap('[href*="submit-promotion"]');
    await see('#campaign-submit');
    await tap('[data-kind=lunch]');
    assert.equal(await page.locator('.hub-checks .complete').count(),3);
    await tap('#campaign-submit button');
    await see('.retailer-offer:has-text("Lunch with a friend")');
    await switchRole('marketing');
    const campaign='.hub-campaign-row:has-text("Lunch with a friend")';
    await tap(campaign+' a');
    await see('.hub-changes summary');
    await tap('.hub-changes summary');
    await page.fill('.hub-changes textarea','Clarify the lunch hours.');
    await tap('.hub-changes button');
    await see('.hub-feedback');
    await switchRole('retailer');
    await tap('.retailer-offer:has-text("Lunch with a friend") a');
    await see('#campaign-submit');
    await page.fill('textarea[name=terms]','Demonstration only. Available 12–2 pm.');
    await tap('#campaign-submit button');
    await see('.retailer-offer:has-text("Lunch with a friend"):has-text("Awaiting review")');
    await switchRole('marketing');
    await tap(campaign+' a');
    await see('.hub-terms:has-text("12–2")');
    await tap('[data-promo=approve]');
    await tap('[data-promo=feature]');
    await see('.hub-featured');
    await tap('.hub-exit');
    await see('.offer-feature:has-text("Lunch with a friend")');
    await tap('.offer-feature [data-promo=bookmark]');
    await see('.offers-wallet');
    await tap('.offer-feature [data-promo=stop]');
    await see('.offer-feature [data-promo=stop][aria-pressed=true]');
    await page.selectOption('#offer-period','Weekly');
    await see('.promo-editorial-card:has-text("Lunch with a friend")');
    assert.equal(await page.locator('.promo-editorial-card:has-text("Coffee for two")').count(),0);
    await page.selectOption('#offer-period','All');
    await see('.offer-feature');
    await page.fill('#offer-search','coffee for');
    await see('.promo-editorial-card:has-text("Coffee for two")');
    await tap('.promo-editorial-card .promo-card-open');
    await see('#pass-claim');
    console.log(engine.name(),'retailer → feedback → resubmit → feature → shopper');
    await tap('#pass-claim button');
    await see('.pass-voucher');
    assert.ok((await get('.pass-voucher img').getAttribute('src')).startsWith('data:image/svg+xml'));
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
      .some(entry => entry.name.includes('/api/passes?'))), false);
    await page.waitForFunction(()=>document.querySelector('.pass-voucher img')?.naturalWidth>0);
    const code=await get('.pass-code').textContent();
    assert.match(code,/^[A-Z0-9]{4}[- ][A-Z0-9]{4}[- ][A-Z0-9]{4}$/);
    await see('.pass-time:has-text("left")');
    await tap('[data-action=open-demo-till]');
    await see('#pass-redeem');
    assert.equal(await get('#pass-redeem input').inputValue(),code);
    assert.equal(page.url().includes(code.replaceAll('-','')),false);
    assert.equal(await page.locator('.pass-receipt').count(),0);
    await tap('#pass-redeem button');
    await see('.pass-receipt:has-text("Redemption confirmed")');
    await tap('.pass-receipt a');
    await see('#pass-status');
    await tap('#pass-status button');
    await see('.pass-panel:has-text("Redeemed at")');
    await tap('.pass-panel [data-results]');
    await see('.results-board[data-state=live]');
    await see('[data-total=redeem]:has-text("1")');
    // Choose a metric before the background refresh resolves. Verify the
    // replacement chart, not the transient old DOM.
    let finishReport;
    const pendingReport=new Promise(resolve=>{finishReport=resolve;});
    await page.route('**/api/studio?workspace=1',async route=>{
      const response=await route.fetch();
      await pendingReport;
      await route.fulfill({response});
    },{times:1});
    await tap('.hub-nav a[href="#/studio"]');
    await see('.hub-stat:has-text("Redemptions") strong:has-text("1")');
    const oldChart=await get('[data-series]').elementHandle();
    await page.selectOption('[data-series]','redeem');
    finishReport();
    await page.waitForFunction(element=>!element.isConnected,oldChart);
    assert.equal(await get('[data-series]').inputValue(),'redeem');
    await see('[data-graph=redeem] strong:has-text("1")');
    assert.equal(await page.locator('[data-graph=redeem] li').count(),7);
    await tap('.hub-insights a');
    await see('[data-action=download-campaign-report]');
    const [file]=await Promise.all([page.waitForEvent('download'),tap('[data-action=download-campaign-report]')]);
    assert.match(file.suggestedFilename(),/newmarket-campaign-report-.+\.csv/);
    console.log(engine.name(),'QR claim → till receipt → shopper status → report export');
    await page.setViewportSize({width:1280,height:860});
    await tap('.hub-nav a[href="#/studio/live"]');
    await see('.results-board[data-state=live]');
    await see('[data-total=redeem]:has-text("1")');
    await tap('[data-watch]');
    await see('.results-board[data-state=paused]');
    const coffee='5ef83cd7-6f4f-4aba-a8df-dce690540001';
    await page.selectOption('[data-offer-choice]',coffee);
    await see('[data-board-cover] h2:has-text("Coffee for two")');
    await tap('[data-present]');
    await see('.results-board.is-presenting');
    assert.equal(await get('.hub-nav').isVisible(),false);
    // A new shopper, with no staff session, drives a fresh server count.
    const visits=Number(await get('[data-total=view]').textContent());
    const visitor=await newPage();
    const recorded=visitor.waitForResponse(r=>r.url().includes('/api/campaigns') && r.request().method()==='POST');
    // Exercise the public metadata page and its CSP-compatible navigation.
    await visitor.goto(origin+'/p/'+coffee, { waitUntil:'commit' });
    await visitor.waitForURL(origin+'/#/promotion/'+coffee);
    await visitor.locator('#pass-claim').waitFor();
    assert.ok((await recorded).ok());
    await visitor.close();
    assert.equal(Number(await get('[data-total=view]').textContent()),visits);
    await tap('[data-now]');
    await see('[data-total=view]:has-text("'+(visits+1)+'")');
    await see('.results-board[data-state=paused]');
    await page.keyboard.press('Escape');
    await see('.hub-nav');
    await tap('[data-watch]');
    await see('.results-board[data-state=live]');
    console.log(engine.name(),'share link → independent shopper → live results → refresh → resume');
    await tap('.hub-nav a[href="#/studio/exhibitions"]');
    await tap('#exhibition-showcase button');
    await see('[data-exhibition-review]');
    const form=page.locator('[data-exhibition-review]');
    await form.locator('[name=status]').selectOption('confirmed');
    for (const field of ['contract','paid','published']) await form.locator('[name='+field+']').check();
    await tap('[data-exhibition-review] button');
    await tap('[data-exhibition-review] a[href*="exhibition-event"]');
    await see('[data-exhibition-events] h1:has-text("Meet the makers")');
    await see('[data-exhibition-events] p:has-text("Sample event")');
    const [eventFile]=await Promise.all([page.waitForEvent('download'),tap('[data-calendar]')]);
    assert.match(eventFile.suggestedFilename(),/^Newmarket-demo-[0-9-]+\.ics$/);
    await tap('.nm-event-body a[href="#/events"]');
    await see('[data-exhibition-events] a:has-text("Meet the makers")');
    await tap('[data-exhibition-events] a:has-text("Meet the makers")');
    await tap('.nm-exhibition a[href*="site-plan/courts"]');
    await see('h2:has-text("Dis-Chem Court")');
    console.log(engine.name(),'sample enquiry → confirm → publish to What’s On → calendar → mapped court');
    await go('studio');
    await tap('.hub-nav a[href="#/studio/directory"]');
    await tap('.hub-panel a:has-text("Edit listing")');
    await see('.hub-request');
    assert.equal(await get('#directory-update [name=friday]').inputValue(),'07:00–20:00');
    assert.equal(await get('#directory-update [name=holiday]').inputValue(),'');
    await page.fill('#directory-update [name=friday]','07:00-21:00');
    await tap('#directory-update button');
    await page.locator('.hub-request').waitFor({state:'detached'});
    const shop=await newPage();
    await shop.goto(origin+'/#/place/mugg-and-bean');
    await shop.locator('.store-hours div:has-text("Friday"):has-text("07:00–21:00")').waitFor();
    await shop.close();
    console.log(engine.name(),'retailer listing → publish Friday hours → independent shopper');
    await tap('.hub-nav a[href="#/studio/access"]');
    await see('#staff-issue');
    await page.fill('#staff-issue [name=name]','Test counter');
    await page.fill('#staff-issue [name=id]','counter');
    await page.selectOption('#staff-issue [name=store]','mugg-and-bean');
    await tap('#staff-issue button');
    await see('[data-issued-code] input[type=password]');
    assert.equal((await get('[data-issued-code] input').inputValue()).length,43);
    await tap('[data-action=hide-issued]');
    await tap('[data-studio-form=staff-pair] button');
    await see('[data-issued-code]');
    const pair=await get('[data-issued-code] input').inputValue();
    assert.match(pair,/^\d{8}$/);
    await tap('[data-action=hide-issued]');
    const other=await newPage();
    await other.goto(origin+'/#/studio/signin');
    await other.fill('#studio-login input[name=id]','counter');
    await other.fill('#studio-login input[name=code]',pair);
    await other.click('#studio-login button[type=submit]');
    await other.locator('.retailer-hero').waitFor();
    assert.equal(await other.locator('[data-action=switch-role],.hub-nav').count(),0);
    page.once('dialog',d=>d.accept());
    await tap('[data-studio-form=staff-disable] button');
    await see('.studio-admin-list li:has-text("Disabled")');
    await other.reload();
    await other.locator('.hub-login').waitFor();
    await other.close();
    await tap('.hub-lock');
    await see('.hub-login');
    await page.reload();
    await see('.hub-login');
    assert.equal(await page.locator('[data-issued-code],.hub-identity').count(),0);
    await page.setViewportSize({width:320,height:700});
    await see('.hub-login');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'account issue → one-time sign-in → disable → sign out');
  } catch(error) {
    console.error(engine.name(),page?.url()?.split('#')[1],errors,await page?.locator('[data-form-error]:visible,#notice').allTextContents().catch(()=>[]));
    throw error;
  } finally {
    await browser?.close();
    server.kill();
  }
}
const engines=[chromium,webkit].filter(engine=>!process.env.BROWSER_ENGINE || process.env.BROWSER_ENGINE===engine.name());
assert.ok(engines.length,'BROWSER_ENGINE must be chromium or webkit');
for (const engine of engines) await run(engine);
}
