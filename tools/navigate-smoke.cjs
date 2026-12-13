const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    for (const [width, height, mode] of [
      [1440, 900, 'standard'],
      [390, 844, 'standard'],
      [390, 844, 'reduce'],
      [1280, 800, 'fallback'],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: width === 390,
        hasTouch: width === 390,
        reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference',
      });
      p.setDefaultTimeout(45000);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      if (mode === 'fallback')
        await p.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type.startsWith('webgl') ? null : get.call(this, type, ...args);
          };
        });
      await p.goto((process.env.BASE || 'http://localhost:8111') + '/public/navigate/');
      await p.evaluate(() => document.fonts.ready);
      const l = (s) => p.locator(s),
        click = (s) => l(s).click(),
        visible = (s) => l(s).isVisible();
      async function snap(name) {
        if (process.env.CAPTURE) {
          fs.mkdirSync('evidence', { recursive: true });
          await p.screenshot({ path: 'evidence/' + name + '.jpg', quality: 94 });
        }
      }
      const find = async (q, name) => {
        await l('#query').fill(q);
        await p.keyboard.press('ArrowDown');
        assert(await p.evaluate(() => document.activeElement.matches('.result')));
        await p.keyboard.press('Enter');
        assert.equal(await l('h1').innerText(), name);
        assert(await p.evaluate(() => ['info', 'play'].includes(document.activeElement.id)));
      };
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      if (mode === 'standard') {
        await p.waitForSelector('#scene:visible');
        assert(!(await visible('#plan')));
        assert.equal(await l('#name').innerText(), 'Food Lover’s Market');
        await snap(width === 390 ? 'phone' : 'desktop');
        if (width === 390) {
          const small = await p.evaluate(() =>
            Array.from(document.querySelectorAll('button,input,select'))
              .filter((b) => b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44))
              .map((b) => b.id),
          );
          assert.deepEqual(small, []);
        }
        await click('#play');
        await p.waitForFunction(
          () => parseFloat(document.querySelector('#progress div').style.width) > 10,
        );
        await p.keyboard.press('Space');
        const pos = () => l('#progress div').getAttribute('style');
        const x = await pos();
        assert.equal(await l('#play').innerText(), 'Resume');
        await click('#flat');
        await p.waitForTimeout(200);
        assert.equal(await pos(), x);
        assert(await visible('#track'));
        await click('#three');
        assert.equal(await pos(), x);
        await click('#play');
        await p.waitForSelector('#play:has-text("Replay")');
        assert.equal(await l('#sign').innerText(), 'Demo stop · Shop 8');
        await snap('arrival-' + width);
        await click('#play');
        await p.waitForSelector('#play:has-text("Pause")');
        await l('#start').selectOption({ label: 'Court 3' });
        await click('#flat');
        assert((await l('#track').getAttribute('points')).split(' ').length >= 5);
        await snap('plan-' + width);
        await click('#play');
        await p.waitForFunction(() =>
          document.querySelector('#status').textContent.includes('Segment 3'),
        );
        await p.keyboard.press('Space');
        await click('#three');
        assert.equal(await l('#start').inputValue(), 'Court 3');
      } else {
        assert(await visible('#plan'));
        await click('#play');
        if (mode === 'reduce') {
          assert.equal(await l('#play').innerText(), 'Reset');
          await click('#play');
          assert.equal(await l('#play').innerText(), 'Preview route');
        } else {
          assert(await l('#three').isDisabled());
          await click('#play');
        }
      }
      await find('Builders', 'Builders Warehouse');
      assert(!(await visible('#track')) && !(await visible('#play')) && (await visible('#plan')));
      assert((await l('#status').innerText()).includes('Map pin only'));
      await find('Virgin Active', 'Virgin Active');
      assert(!(await visible('#track')));
      await find('59', 'Mr Price Home');
      assert((await l('#status').innerText()).includes('Decathlon'));
      await find('shop 9', 'Dis-Chem');
      assert((await l('#status').innerText()).includes('10'));
      await l('#query').fill('unknown store');
      assert(await visible('text=No stores found'));
      await p.keyboard.press('Escape');
      assert(!(await visible('#directory')));
      await click('#query');
      assert.equal(await l('.result').count(), 72);
      await click('#filters button:has-text("Dining")');
      assert((await l('.result').count()) > 5);
      await click('#dismiss');
      await find('food lovers market', 'Food Lover’s Market');
      await l('#start').selectOption({ label: 'Court 1' });
      await find('Checkers Hyper', 'Checkers Hyper');
      await click('#flat');
      assert(await visible('#track'));
      await click('#info');
      assert(await visible('dialog'));
      await p.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      console.log('PASS', width, height, mode);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
