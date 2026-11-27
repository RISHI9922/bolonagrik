/**
 * Visual audit of every screen across phone sizes, languages and text sizes.
 * Saves a screenshot and layout measurements for each. This is BROWSER evidence:
 * it does not show how Android draws the app.
 *
 *   node e2e/visual.mjs <label>      (build the web app first)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { id, launch, root, startApp } from './support.mjs';

const label = process.argv[2] || 'current';
const out = join(root, 'test-results', 'visual', label);
mkdirSync(out, { recursive: true });

const WORDS = {
  en: 'There is a big pothole near City Hospital and it is dangerous for two-wheelers.',
  hi: 'सरकारी स्कूल के पास तीन दिन से कचरे का बहुत बड़ा ढेर पड़ा है, बदबू आ रही है।',
  bn: 'রেল স্টেশনের কাছে দুটো স্ট্রিট লাইট এক সপ্তাহ ধরে জ্বলছে না, রাতে খুব অন্ধকার থাকে।',
};

const config = (width, height, lang = 'en', scale = 1) => ({
  name: `${width}x${height}-${lang}${scale > 1 ? `-text${scale * 100}` : ''}`,
  width,
  height,
  lang,
  scale,
});

export const CONFIGS = [
  config(320, 568),
  config(360, 740),
  config(393, 852),
  config(412, 915),
  config(480, 960),
  config(600, 960),
  config(840, 1180),
  config(800, 360),
  config(320, 640, 'hi'),
  config(360, 740, 'hi'),
  config(320, 640, 'bn'),
  config(360, 740, 'bn'),
  config(360, 740, 'en', 2),
  config(360, 740, 'bn', 2),
  // A short viewport stands in for an open keyboard.
  config(360, 380),
];

/** Browser stand-in for Android's system text size: text grows, boxes do not. */
async function scaleText(page, factor) {
  if (factor === 1) return;
  await page.evaluate((scale) => {
    const targets = [...document.querySelectorAll('body *')].filter(
      (el) =>
        !el.dataset.scaled &&
        (el.matches('input,textarea') ||
          [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) &&
        !/material/i.test(getComputedStyle(el).fontFamily),
    );
    const sizes = targets.map((el) => {
      const style = getComputedStyle(el);
      return [parseFloat(style.fontSize), parseFloat(style.lineHeight)];
    });
    targets.forEach((el, index) => {
      const [font, line] = sizes[index];
      // React Native caps navigation labels separately; mirror that here.
      const limit = el.closest('[role="tablist"]') ? Math.min(scale, 1.3) : scale;
      el.style.fontSize = `${font * limit}px`;
      if (line) el.style.lineHeight = `${line * limit}px`;
      el.dataset.scaled = '1';
    });
  }, factor);
}

/** Measurable layout defects on the visible screen. */
function inspect() {
  const width = window.innerWidth;
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return false;
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      if (node.getAttribute('aria-hidden') === 'true' && node !== el) return false;
    }
    return true;
  };
  const describe = (el) =>
    (el.dataset.testid || el.getAttribute('aria-label') || el.textContent || el.tagName)
      .trim()
      .slice(0, 40);
  const all = [...document.querySelectorAll('#root *')].filter(visible);

  const overflow = all
    .filter((el) => {
      const box = el.getBoundingClientRect();
      return box.right > width + 0.5 || box.left < -0.5;
    })
    .map(describe);

  const clipped = all
    .filter((el) => {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      const style = getComputedStyle(el);
      if (style.webkitLineClamp !== 'none') return false; // Deliberate ellipsis.
      const box = el.getBoundingClientRect();
      // Text taller or wider than a parent that cuts it off.
      for (let node = el.parentElement; node && node.id !== 'root'; node = node.parentElement) {
        const parent = getComputedStyle(node);
        if (/auto|scroll/.test(parent.overflowY + parent.overflowX)) return false;
        if (parent.overflow === 'hidden') {
          const frame = node.getBoundingClientRect();
          return box.bottom > frame.bottom + 1 || box.right > frame.right + 1;
        }
      }
      return el.scrollWidth > el.clientWidth + 1 && style.overflowX === 'hidden';
    })
    .map(describe);

  const smallTargets = all
    .filter((el) =>
      el.matches('[role="button"],[role="radio"],[role="checkbox"],[role="tab"],[role="link"],button'),
    )
    .filter((el) => {
      const box = el.getBoundingClientRect();
      return box.width < 47.5 || box.height < 47.5;
    })
    .map((el) => {
      const box = el.getBoundingClientRect();
      return `${describe(el)} ${Math.round(box.width)}x${Math.round(box.height)}`;
    });

  // Left edges of the blocks that make up the scrolling content.
  const scroller = all.find(
    (el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.firstElementChild,
  );
  const blocks = scroller ? [...scroller.firstElementChild.children].filter(visible) : [];
  const leftEdges = [...new Set(blocks.map((el) => Math.round(el.getBoundingClientRect().left)))];
  const heading = all.find((el) => el.getAttribute('role') === 'heading' || /^H[1-6]$/.test(el.tagName));

  const overlaps = [];
  for (let i = 1; i < blocks.length; i += 1) {
    const previous = blocks[i - 1].getBoundingClientRect();
    const current = blocks[i].getBoundingClientRect();
    if (current.top < previous.bottom - 1 && current.left < previous.right - 1) {
      overlaps.push(`${describe(blocks[i - 1])} / ${describe(blocks[i])}`);
    }
  }

  return {
    pageScrollsSideways: document.documentElement.scrollWidth > width,
    overflow: [...new Set(overflow)].slice(0, 8),
    clipped: [...new Set(clipped)].slice(0, 8),
    smallTargets: [...new Set(smallTargets)],
    leftEdges,
    headingLeft: heading ? Math.round(heading.getBoundingClientRect().left) : null,
    overlaps,
  };
}

const app = await startApp();
const browser = await launch();
const report = [];

for (const setup of CONFIGS) {
  const context = await browser.newContext({
    viewport: { width: setup.width, height: setup.height },
    deviceScaleFactor: 2,
    locale: 'en-IN',
  });
  await context.addInitScript((lang) => {
    localStorage.setItem('bolonagrik.language', lang);
    localStorage.setItem('bolonagrik.welcomed', '1');
  }, setup.lang);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  await page.goto(app.url);
  await id(page, 'home-mic').waitFor();
  await page.evaluate(() => document.fonts.ready);

  async function capture(screen) {
    await page.waitForTimeout(250);
    await scaleText(page, setup.scale);
    await page.waitForTimeout(50);
    const result = await page.evaluate(inspect);
    // The microphone must be wholly in view and not covered by a bar.
    const mic = { home: 'home-mic', record: 'record-mic' }[screen];
    if (mic) {
      result.micVisible = await id(page, mic).evaluate((el) => {
        const box = el.getBoundingClientRect();
        const inView = (y) => el.contains(document.elementFromPoint(box.x + box.width / 2, y));
        return box.top >= 0 && inView(box.top + 4) && inView(box.bottom - 4);
      });
    }
    await page.screenshot({ path: join(out, `${setup.name}--${screen}.png`) });
    report.push({ config: setup.name, screen, ...result });
  }

  try {
    await capture('home');
    await page.goto(`${app.url}/record`);
    await id(page, 'record-mic').waitFor();
    await capture('record');
    await page.goto(app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill(WORDS[setup.lang]);
    await capture('transcript');
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').waitFor();
    await capture('details');
    await id(page, 'confirm-details').click();
    await id(page, 'address-input').fill('Ward 12, Station Road, Bardhaman');
    await id(page, 'location-checkbox').click();
    await capture('location');
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();
    await capture('review');
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    await capture('success');
    await id(page, 'view-complaint').click();
    await id(page, 'detail-ticket-id').waitFor();
    await capture('detail');
    await page.goto(app.url);
    await id(page, 'my-complaints').click();
    await page.locator('[data-testid^="complaint-BN-"]').first().waitFor();
    await capture('complaints');
    for (const extra of ['settings', 'language', 'welcome']) {
      await page.goto(`${app.url}/${extra}`);
      await page.waitForTimeout(500);
      if (!(await page.getByText('This page does not exist.').count())) await capture(extra);
    }
  } catch (error) {
    report.push({ config: setup.name, screen: 'FAILED', error: error.message.split('\n')[0] });
  }
  await context.close();
}

await browser.close();
await app.stop();
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));

const count = (key) => report.filter((row) => row[key]?.length).length;
console.log(`${label}: ${report.length} screen captures`);
console.log('failed walks:', report.filter((r) => r.screen === 'FAILED'));
console.log('screens with sideways page scroll:', report.filter((r) => r.pageScrollsSideways).length);
console.log('screens with off-screen elements:', count('overflow'));
console.log('screens with clipped text:', count('clipped'));
console.log('screens with targets under 48:', count('smallTargets'));
console.log('screens with overlapping blocks:', count('overlaps'));
console.log('screens with uneven left edges:', report.filter((r) => r.leftEdges?.length > 1).length);
console.log(
  'screens where the microphone is not fully in view:',
  report.filter((r) => r.micVisible === false).map((r) => `${r.config} ${r.screen}`),
);
