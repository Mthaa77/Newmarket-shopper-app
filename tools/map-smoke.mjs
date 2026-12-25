// Check the real parent/iframe handshake and store selection under the deployed CSP.
// The only allowed network destination is the temporary Express instance.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import app from '../server.js';

const server = app.listen(0, '127.0.0.1');
let browser;
try {
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'], // Local software WebGL for this isolated test only.
  });
  const page = await browser.newPage({
    viewport:{ width:390, height:844 }, isMobile:true, hasTouch:true,
    serviceWorkers:'block', reducedMotion:'reduce',
  });
  await page.route('**/*', route => new URL(route.request().url()).origin === base
    ? route.continue() : route.abort());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(new URL(response.url()).pathname);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      console.error('Blocked directive ' + event.effectiveDirective);
    });
    if (location.pathname === '/') {
      localStorage.setItem('newmarket-guide.tour.v1', 'done');
      localStorage.setItem('newmarket-guide.v1', JSON.stringify({
        wander:['mugg-and-bean','checkers-hyper','dis-chem'], visited:['mugg-and-bean'],
      }));
    }
  });
  page.on('console', message => {
    if (/^Blocked directive |THREE.*NaN/.test(message.text())) errors.push(message.text());
  });
  await page.goto(base + '/#/navigate/visit');
  await page.locator('#map-model iframe.is-ready').waitFor();
  assert.equal(await page.locator('.map-viewer').getAttribute('data-view'),'3d');
  const frame = page.frameLocator('#map-model iframe');
  await frame.locator('#viewSeg [data-view="top"]').click();
  assert.equal(await frame.locator('#visitMarkers button').count(),3);
  await frame.locator('#viewSeg [data-view="3d"]').click();
  await frame.locator('#visitMarkers button').nth(1).click();
  await page.locator('.nm-map-distance').waitFor();
  await frame.locator('#routeSel').selectOption('A');
  await page.locator('.entrance-start-pill[data-id="a"][aria-pressed=true]').waitFor();
  await frame.locator('#zoomIn').click();
  await frame.locator('#recenter').click();
  assert.equal(await frame.locator('#routeSel').inputValue(),'A');
  await frame.locator('#toolToggle').click();
  await frame.locator('#tbNight').click();
  await frame.locator('body.night').waitFor();
  await frame.locator('#closetools').click();
  await frame.locator('#tourBtn').click();
  await frame.locator('#tNext').click();
  assert.match(await frame.locator('#tourT').textContent(),/Dis-Chem/);
  await frame.locator('#tourBtn').click();
  await page.locator('.locator-selected h2').filter({hasText:'Dis-Chem'}).waitFor();
  await page.locator('#map-search').fill('Woolworths');
  await page.locator('#map-results [data-action="marker"][data-id="woolworths"]').click();
  await frame.locator('#cardName').filter({hasText:'Woolworths'}).waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{value:async payload=>{window.shared=payload;}});
    Object.defineProperty(navigator,'canShare',{value:()=>true});
  });
  await page.locator('[data-action="share-map"]').click();
  assert.equal(await page.evaluate(()=>window.shared?.url),base+'/#/navigate/from/a/woolworths');
  await page.locator('#map-search').fill('Medirite');
  await page.locator('#map-results [data-id="checkers-medirite"]').click();
  await frame.locator('#cardName').filter({hasText:'Checkers Medirite'}).waitFor();
  await page.locator('#map-search').fill('Checkers Hyper');
  await page.locator('#map-results [data-action="marker"][data-id="checkers-hyper"]').click();
  await frame.locator('#cardName').filter({hasText:'Checkers Hyper'}).waitFor();
  await page.locator('.map-modes [data-mode-choice="2d"]').first().click();
  await page.locator('#map-canvas .map-route-line').waitFor({ state:'attached' });
  // Simulate a device with WebGL disabled without breaking the 2D art.
  await page.addInitScript(() => {
    if (!location.pathname.endsWith('mall-newmarket-3d.html')) return;
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return type.includes('webgl') ? null : original.call(this,type,...args);
    };
  });
  await page.locator('.map-modes [data-mode-choice="3d"]').first().click();
  await page.locator('.map-viewer[data-view="2d"] .map-board').waitFor();
  await page.locator('#map-canvas .map-route-line').waitFor({state:'attached'});
  await page.goto(base + '/public/navigate/');
  await page.locator('#name').waitFor();
  assert.deepEqual(errors, []);
  console.log('Chromium: G1 search, visit pins, gate sync, night mode, tour, 2D route, WebGL fallback and court walkthrough passed');
} finally {
  await browser?.close();
  server.close();
}
