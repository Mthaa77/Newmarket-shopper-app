// Capture a real app timeline. Only Chromium time is controlled, not the route or renderer.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto((process.env.BASE || 'http://localhost:8111') + '/public/navigate/');
    await page.waitForSelector('#scene:visible');
    await page.evaluate(() => document.fonts.ready);
    await page.click('#flat');
    await page.screenshot({ path: 'overview.jpg', quality: 96 });
    await page.click('#three');
    await page.evaluate(() => {
      let timer = 0,
        fn;
      const native = requestAnimationFrame;
      window.requestAnimationFrame = (cb) => {
        if (cb.name !== 'step') return native(cb);
        fn = cb;
        return 123;
      };
      Object.defineProperty(performance, 'now', { value: () => timer });
      window.advance = (ms) => {
        timer = ms;
        fn(timer);
      };
      document.querySelector('#play').click();
    });
    fs.mkdirSync('frames', { recursive: true });
    for (let i = 0; i <= 162; i++) {
      await page.evaluate((t) => window.advance(t), (i * 1000) / 24);
      await page.screenshot({ path: 'frames/' + String(i).padStart(3, '0') + '.jpg', quality: 95 });
      if (i % 24 === 0) console.log(i);
    }
    assert.equal(await page.locator('#play').innerText(), 'Replay');
  } finally {
    await browser.close();
  }
})();
