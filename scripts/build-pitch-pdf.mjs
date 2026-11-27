/** Prints docs/pitch-deck.html to PDF with the locally installed Google Chrome. */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const docs = resolve(import.meta.dirname, '..', 'docs');
const output = resolve(docs, 'BoloNagrik_Pitch_Deck.pdf');

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(resolve(docs, 'pitch-deck.html')).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);

  // Fail loudly rather than ship a deck with missing images or clipped slides.
  const problems = await page.evaluate(() => [
    ...Array.from(document.images)
      .filter((image) => !image.naturalWidth)
      .map((image) => `missing image ${image.getAttribute('src')}`),
    ...Array.from(document.querySelectorAll('section'))
      .map((slide, index) => (slide.scrollHeight > slide.clientHeight ? `slide ${index + 1} overflows` : ''))
      .filter(Boolean),
    // Content must end above the source notes and footer rather than run underneath them.
    ...Array.from(document.querySelectorAll('section')).flatMap((slide, index) => {
      const limit = Math.min(
        ...Array.from(slide.querySelectorAll('.sources, footer'), (el) => el.getBoundingClientRect().top),
      );
      const body = Array.from(slide.children).filter((el) => !el.matches('.sources, footer'));
      const bottom = Math.max(...body.map((el) => el.getBoundingClientRect().bottom));
      return bottom > limit - 4 ? [`slide ${index + 1} content reaches the footer by ${Math.round(bottom - limit + 4)}px`] : [];
    }),
  ]);
  const slides = await page.locator('section').count();
  if (slides > 9) problems.push(`${slides} slides; the limit is nine`);
  if (problems.length) throw new Error(problems.join(', '));

  await page.pdf({ path: output, printBackground: true, preferCSSPageSize: true, tagged: true });
  console.log(`Wrote ${output}`);
} finally {
  await browser.close();
}
