// Compare two locally served production builds of the shopper home page.
// Usage: node tools/shopper-timing.mjs <baseline-port> <candidate-port>
import { chromium } from 'playwright';

const ports = process.argv.slice(2);
if (ports.length !== 2 || ports[0] === ports[1] ||
    !ports.every(port => /^\d+$/.test(port) && Number(port) > 0 && Number(port) < 65536)) {
  throw new Error('Supply two distinct local ports, baseline first.');
}

const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const samples = [];
try {
  for (let round = 0; round < 5; ++round) {
    for (const port of (round % 2 ? [...ports].reverse() : ports)) {
      const context = await browser.newContext({
        viewport: {width:390, height:844}, hasTouch:true, isMobile:true,
        serviceWorkers:'block', reducedMotion:'reduce',
      });
      await context.addInitScript(() => {
        localStorage.setItem('newmarket-guide.tour.v1', 'done');
        let shiftSum = 0, largestContentfulPaint = 0, searchVisible = 0;
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) shiftSum += entry.value;
        }).observe({type:'layout-shift', buffered:true});
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) largestContentfulPaint = entry.startTime;
        }).observe({type:'largest-contentful-paint', buffered:true});
        function observeSearch() {
          if (document.querySelector('#overview-search input')?.offsetWidth > 0) searchVisible = performance.now();
          else requestAnimationFrame(observeSearch);
        }
        requestAnimationFrame(observeSearch);
        window.homeMetrics = () => ({shiftSum, largestContentfulPaint, searchVisible});
      });
      const page = await context.newPage();
      const client = await context.newCDPSession(page);
      await client.send('Network.enable');
      await client.send('Network.setCacheDisabled',{cacheDisabled:true});
      await client.send('Network.emulateNetworkConditions',{
        offline:false, latency:70, downloadThroughput:10*1024*1024/8, uploadThroughput:2*1024*1024/8,
      });
      await page.goto(`http://127.0.0.1:${port}/#/home`);
      await page.waitForFunction(() => window.homeMetrics().searchVisible > 0, undefined, {timeout:7000});
      // Sample both builds at the same interval after load and search layout.
      await page.waitForTimeout(750);
      const metrics = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource');
        const files = resources.filter(entry => /\.(?:css|js)$/.test(entry.name));
        return {
          ...window.homeMetrics(),
          firstContentfulPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          resources: resources.length, cssAndJs:files.length,
          decodedStyleAndScriptBytes:files.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
          decodedImageBytes:resources.filter(entry => entry.initiatorType === 'img')
            .reduce((sum, entry) => sum + entry.decodedBodySize, 0),
        };
      });
      samples.push({port, ...metrics});
      await context.close();
    }
  }
  const medians = ports.map(port => {
    const runs = samples.filter(run => run.port === port);
    const keys = Object.keys(runs[0]).filter(key => key !== 'port');
    const median = key => runs.map(run => run[key]).sort((a,b) => a-b)[2];
    return {port, ...Object.fromEntries(keys.map(key => [key, median(key)]))};
  });
  console.log(JSON.stringify({chromium:browser.version(), medians, samples}, null, 2));
} finally {
  await browser.close();
}
