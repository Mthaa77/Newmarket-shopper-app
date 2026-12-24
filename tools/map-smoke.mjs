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
    if (message.text().startsWith('Blocked directive ')) errors.push(message.text());
  });
  await page.goto(base + '/#/navigate/visit');
  await page.locator('.map-modes [data-mode-choice="3d"]').first().click();
  await page.locator('#map-model iframe.is-ready').waitFor();
  const frame = page.frameLocator('#map-model iframe');
  await frame.locator('#visitMarkers button').nth(1).click();
  await page.locator('.nm-map-distance').waitFor();
  await page.locator('.map-modes [data-mode-choice="2d"]').first().click();
  await page.locator('#map-canvas .map-route-line').waitFor({ state:'attached' });
  await page.goto(base + '/public/navigate/');
  await page.locator('#name').waitFor();
  assert.deepEqual(errors, []);
  console.log('Chromium: 3D map, visit markers, 2D route and court walkthrough passed');
} finally {
  await browser?.close();
  server.close();
}
