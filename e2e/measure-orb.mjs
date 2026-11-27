/** Processor cost of a screen, desktop Chrome slowed 4x. Relative web figures, not phone figures.
 *  node e2e/measure-orb.mjs name=url ... */
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || 'chrome' });
const targets = process.argv.slice(2).map((arg) => arg.split(/=(.*)/s).slice(0, 2));
const results = {};
for (let run = 0; run < 3; run += 1) {
  for (const [name, url] of targets) {
    for (const [screen, motion] of [['home', 'no-preference'], ['home', 'reduce'], ['settings', 'no-preference']]) {
      const context = await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: motion });
      await context.addInitScript(() => localStorage.setItem('bolonagrik.welcomed', '1'));
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await page.goto(screen === 'home' ? url : `${url}/settings`);
      await page.waitForTimeout(1500);
      await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await session.send('Performance.enable');
      const read = async () => Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
      await page.waitForTimeout(500);
      const a = await read();
      const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const s = performance.now(); const f = () => { n += 1; if (performance.now() - s < 6000) requestAnimationFrame(f); else done((n * 1000) / (performance.now() - s)); }; requestAnimationFrame(f); }));
      const b = await read();
      const key = `${name} | ${screen}${motion === 'reduce' ? ' (reduced motion)' : ''}`;
      (results[key] ??= []).push({ busy: (100 * (b.TaskDuration - a.TaskDuration)) / (b.Timestamp - a.Timestamp), fps, heap: b.JSHeapUsedSize / 1048576 });
      await context.close();
    }
  }
}
await browser.close();
const median = (rows, k) => rows.map((r) => r[k]).sort((x, y) => x - y)[1];
console.table(Object.fromEntries(Object.entries(results).map(([k, r]) => [k, { 'main thread busy %': +median(r, 'busy').toFixed(1), fps: Math.round(median(r, 'fps')), 'heap MB': +median(r, 'heap').toFixed(1) }])));
