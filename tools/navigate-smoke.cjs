const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const [width, height, mode] of [
      [1380, 860, 'normal'],
      [390, 844, 'normal'],
      [360, 740, 'reduce'],
      [1280, 800, 'fallback'],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        hasTouch: width < 600,
        isMobile: width < 600,
        reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference',
      });
      p.setDefaultTimeout(3500);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      if (mode === 'fallback')
        await p.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type.startsWith('webgl') ? null : get.call(this, type, ...args);
          };
        });
      await p.goto((process.env.BASE || 'http://localhost:8040') + '/public/navigate/');
      await p.waitForSelector('#track');
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(300);
      const l = (s) => p.locator(s),
        click = (s) => l(s).click(),
        visible = (s) => l(s).isVisible();
      const find = async (q, name) => {
        await l('#query').fill(q);
        await p.keyboard.press('ArrowDown');
        await p.keyboard.press('Enter');
        assert.equal(await l('h3').innerText(), name);
      };
      console.log(width, height, mode, await l('.pin').allTextContents());
      assert.equal(await l(mode === 'normal' ? '#three' : '#flat').getAttribute('aria-pressed'), 'true');
      assert.equal(await visible('#play'), mode !== 'reduce');
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      if (mode === 'normal') {
        if (process.env.CAPTURE) await p.screenshot({ path: 'checked-' + width + '.png' });
        assert(await visible('.target'));
        await click('#play');
        await p.waitForTimeout(350);
        await click('#play');
        const pos = () => l('#walker').getAttribute('cx');
        const x = await pos();
        await p.waitForTimeout(150);
        assert.equal(await pos(), x);
        await click('#play');
        await p.waitForTimeout(250);
        assert.notEqual(await pos(), x);
        await click('#reset');
        assert.equal(await visible('#walker'), false);
        await click('.origin');
        await click('.store:has-text("Food Lover")');
        assert.equal(await l('h3').innerText(), 'Food Lover’s Market');
      }
      await find('Builders', 'Builders Warehouse');
      assert(!(await visible('#track')) && (await visible('.target')));
      await find('Virgin Active', 'Virgin Active');
      assert(!(await visible('#track')));
      await find('59', 'Mr Price Home');
      assert((await l('#detail').innerText()).includes('Decathlon'));
      await find('shop 9', 'Dis-Chem');
      assert((await l('#detail').innerText()).includes('10'));
      await l('#query').fill('unknown store');
      assert(await visible('text=No stores found'));
      await p.keyboard.press('Escape');
      await click('#list');
      assert.equal(await l('.result').count(), 72);
      await click('#filters button:has-text("Dining")');
      assert((await l('.result').count()) > 5);
      await click('#dismiss');
      await find('food lovers market', 'Food Lover’s Market');
      await l('#start').selectOption({ label: 'Court 3' });
      assert(await visible('#track'));
      await find('Checkers Hyper', 'Checkers Hyper');
      await click('#flat');
      await click('#fit');
      await click('#plus');
      await click('#minus');
      await click('#about');
      assert(await visible('dialog'));
      await click('#close');
      assert.deepEqual(errors, []);
      console.log('PASS', width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
