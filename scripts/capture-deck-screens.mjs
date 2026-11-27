/**
 * Screenshots for the pitch deck, taken from a running build of the app.
 *
 *   E2E_BASE_URL=http://127.0.0.1:8102 node scripts/capture-deck-screens.mjs
 *
 * Use a throwaway instance: the script saves one report. The words are typed, so no screenshot
 * shows a speech recognition result, and the recording screen is captured before recording.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { id, launch, openPage, root, startApp } from '../e2e/support.mjs';

if (!process.env.E2E_BASE_URL) throw new Error('Set E2E_BASE_URL to a throwaway instance.');

const out = join(root, 'docs', 'screenshots');
mkdirSync(out, { recursive: true });
process.env.E2E_SCALE = '2';

const WORDS = 'There is a big pothole near City Hospital and it is dangerous for two-wheelers.';

const app = await startApp();
const browser = await launch();
try {
  const { page, errors } = await openPage(browser, app.url);
  const save = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    await page.evaluate(() => document.activeElement?.blur());
    await page.screenshot({ path: join(out, `deck-${name}.png`), animations: 'disabled' });
    console.log(`deck-${name}.png`);
  };

  await id(page, 'home-mic').waitFor();
  await save('home');
  await id(page, 'home-mic').click();
  await id(page, 'record-mic').waitFor();
  await save('record');
  await id(page, 'type-instead').click();
  await id(page, 'transcript-input').fill(WORDS);
  await save('transcript');
  await id(page, 'confirm-transcript').click();
  await id(page, 'confirm-details').waitFor();
  await save('details');
  await id(page, 'confirm-details').click();
  await id(page, 'address-input').fill('Ward 12, Demo Nagar');
  await id(page, 'location-checkbox').click();
  await save('location');
  await id(page, 'confirm-location').click();
  await id(page, 'consent-checkbox').click();
  await save('review');
  await id(page, 'submit').click();
  await id(page, 'ticket-id').waitFor();
  await save('ticket');
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
