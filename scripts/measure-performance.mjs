/**
 * Repeatable size and startup measurements. Startup is measured in desktop
 * Chrome with the processor slowed four times: a relative figure for the web
 * build, NOT Android startup time.
 *
 *   node scripts/measure-performance.mjs <label>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { id, launch, root, startApp } from '../e2e/support.mjs';

const label = process.argv[2] || 'current';
const files = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
const total = (list) => list.reduce((sum, file) => sum + statSync(file).size, 0);
const kb = (bytes) => Math.round(bytes / 1024);
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const build = (platform) => {
  const dir = mkdtempSync(join(tmpdir(), `bn-${platform}-`));
  execFileSync(
    'npx',
    ['expo', 'export', '--platform', platform, '--clear', '--output-dir', dir],
    { cwd: root, stdio: 'ignore', env: { ...process.env, CI: '1' } },
  );
  return files(dir);
};

const android = build('android');
const web = files(join(root, 'dist'));
const script = web.find((file) => /entry-.*\.js$/.test(file));
const androidCode = android.filter((file) => file.endsWith('.hbc'));
const androidFonts = android.filter((file) => !file.endsWith('.hbc') && statSync(file).size > 50_000);
// Exported Android assets have no extensions, so fonts are recognised by their header.
const isFont = (file) => readFileSync(file).subarray(0, 4).toString('hex') === '00010000';
const fonts = android.filter((file) => !file.endsWith('.hbc') && isFont(file));

const app = await startApp();
const browser = await launch();
const runs = [];
for (let run = 0; run < 7; run += 1) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  await context.addInitScript(() => localStorage.setItem('bolonagrik.welcomed', '1'));
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const started = Date.now();
  await page.goto(app.url);
  await id(page, 'home-mic').waitFor();
  const ready = Date.now() - started;
  const requests = await page.evaluate(() =>
    performance.getEntriesByType('resource').reduce(
      (sum, r) => ({ count: sum.count + 1, bytes: sum.bytes + r.decodedBodySize }),
      { count: 0, bytes: 0 },
    ),
  );
  const tapped = Date.now();
  await id(page, 'type-instead').click();
  await id(page, 'transcript-input').waitFor();
  runs.push({ ready, open: Date.now() - tapped, ...requests });
  await context.close();
}
await browser.close();
await app.stop();

const result = {
  label,
  androidBytecodeKB: kb(total(androidCode)),
  androidFontFiles: fonts.length,
  androidFontKB: kb(total(fonts)),
  androidLargeAssetKB: kb(total(androidFonts)),
  androidExportKB: kb(total(android)),
  webScriptKB: kb(statSync(script).size),
  webScriptGzipKB: kb(gzipSync(readFileSync(script)).length),
  webStartupRequests: median(runs.map((r) => r.count)),
  webStartupKB: kb(median(runs.map((r) => r.bytes))),
  webHomeReadyMs: median(runs.map((r) => r.ready)),
  webOpenScreenMs: median(runs.map((r) => r.open)),
};
mkdirSync(join(root, 'test-results', 'performance'), { recursive: true });
writeFileSync(
  join(root, 'test-results', 'performance', `${label}.json`),
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
