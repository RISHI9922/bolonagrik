/** Counts clearly coloured pixels in saved screenshots. node e2e/monochrome.mjs <folder>... */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || 'chrome' });
const page = await browser.newPage();
let checked = 0;
const coloured = [];
for (const folder of process.argv.slice(2)) {
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.png'))) {
    const url = `data:image/png;base64,${readFileSync(join(folder, file)).toString('base64')}`;
    const count = await page.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, image.width, image.height).data;
      let n = 0;
      // A spread of more than 40 between channels is visibly a colour, not a grey.
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        if (Math.max(r, g, b) - Math.min(r, g, b) > 40) n += 1;
      }
      return n;
    }, url);
    checked += 1;
    if (count > 0) coloured.push(`${file}: ${count}`);
  }
}
await browser.close();
console.log(`${checked} screenshots; with coloured pixels: ${coloured.length}`);
for (const line of coloured.slice(0, 25)) console.log(' ', line);
