/** The complete citizen journey and its failure paths, in a real browser. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { finishReport, id, launch, openPage, shot, startApp, text } from './support.mjs';

const PHOTO = {
  name: 'pothole.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

describe('citizen flow', () => {
  let app;
  let browser;
  before(async () => {
    app = await startApp();
    browser = await launch();
  });
  after(async () => {
    await browser?.close();
    await app?.stop();
  });

  it('shows the home screen without any credentials', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await text(page, 'Your Voice. Your City.').waitFor();
    await text(page, 'आपकी आवाज़, आपका शहर').waitFor();
    await text(page, /not sent to any government office/).waitFor();
    const mic = await id(page, 'home-mic').boundingBox();
    // The pressable centre of the orb: well above the 48 point minimum.
    assert.ok(mic.width >= 72 && mic.y + mic.height < 844, 'microphone is visible without scrolling');
    await page.evaluate(() => document.fonts.ready);
    await shot(page, '01-home');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('switches the interface to Hindi and Bengali and remembers it', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'choice-hi').click();
    await text(page, 'शिकायतें', { exact: true }).waitFor();
    await shot(page, '02-home-hindi');
    await id(page, 'choice-bn').click();
    await text(page, 'আপনার কণ্ঠ, আপনার শহর').waitFor();
    await page.reload();
    await text(page, 'অভিযোগ', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'bn');
    await shot(page, '03-home-bengali');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('takes a report from text to a stored ticket with GPS and a photo', async () => {
    const { page, context, errors } = await openPage(browser, app.url, {
      permissions: ['geolocation'],
      geolocation: { latitude: 25.5941, longitude: 85.1376, accuracy: 18 },
    });
    await id(page, 'my-complaints').click();
    await id(page, 'empty-list').waitFor();
    await id(page, 'home-tab').click();

    await id(page, 'type-instead').click();
    await id(page, 'confirm-transcript').click();
    await text(page, 'Enter at least 5 characters.').waitFor();
    const words = 'Nehru Road signal ke paas bada gaddha hai, accident ho sakta hai';
    await id(page, 'transcript-input').fill(words);
    await shot(page, '04-transcript');
    await id(page, 'confirm-transcript').click();

    await text(page, /Suggested because you said: .*gaddha/).waitFor();
    assert.equal(await id(page, 'choice-roads').getAttribute('aria-checked'), 'true');
    assert.equal(await id(page, 'choice-high').getAttribute('aria-checked'), 'true');
    assert.equal(await id(page, 'landmark-input').inputValue(), 'Nehru Road signal ke paas');
    await shot(page, '05-details');
    // Corrections survive going back and confirming the same words again.
    await id(page, 'choice-drainage').click();
    await id(page, 'description-input').fill('Deep pothole at the signal');
    await id(page, 'back').click();
    await id(page, 'confirm-transcript').click();
    assert.equal(await id(page, 'choice-drainage').getAttribute('aria-checked'), 'true');
    assert.equal(await id(page, 'description-input').inputValue(), 'Deep pothole at the signal');
    await id(page, 'choice-roads').click();
    await id(page, 'description-input').fill(words);
    await id(page, 'confirm-details').click();

    assert.equal(await id(page, 'confirm-location').getAttribute('aria-disabled'), 'true');
    await id(page, 'use-gps').click();
    await text(page, '25.594100').waitFor();
    await text(page, '85.137600').waitFor();
    await text(page, 'Within about 18 metres').waitFor();
    await id(page, 'address-input').fill('Boring Road, Patna');
    await id(page, 'location-checkbox').click();
    await shot(page, '06-location');
    await id(page, 'confirm-location').click();

    const chooser = page.waitForEvent('filechooser');
    await id(page, 'add-photo').click();
    await (await chooser).setFiles(PHOTO);
    await id(page, 'photo-preview').waitFor();
    assert.equal(await id(page, 'submit').getAttribute('aria-disabled'), 'true');
    await id(page, 'consent-checkbox').click();
    await shot(page, '07-review');
    await id(page, 'submit').click();

    const ticket = (await id(page, 'ticket-id').textContent()).trim();
    assert.match(ticket, /^BN-\d{8}-[0-9A-Z]{6}$/);
    await text(page, /No authority has received/).waitFor();
    await shot(page, '08-success');

    await id(page, 'view-complaint').click();
    assert.equal((await id(page, 'detail-ticket-id').textContent()).trim(), ticket);
    await id(page, 'saved-photo').waitFor();
    await text(page, words).waitFor();
    await shot(page, '09-detail');

    await page.goto(app.url);
    await id(page, 'my-complaints').click();
    await id(page, `complaint-${ticket}`).waitFor();
    await shot(page, '10-my-complaints');
    await page.reload();
    await id(page, `complaint-${ticket}`).click();
    await id(page, 'detail-ticket-id').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('suggests nothing for absent or mixed problems, and lets the citizen choose', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('There is no pothole here, the road is fine');
    await id(page, 'confirm-transcript').click();
    assert.equal(await id(page, 'choice-other').getAttribute('aria-checked'), 'true');
    await text(page, 'No known keywords found. Please choose.').waitFor();

    await id(page, 'back').click();
    await id(page, 'transcript-input').fill('Pothole next to a garbage heap');
    await id(page, 'confirm-transcript').click();
    await text(page, /fit more than one category \(pothole, garbage\)/).waitFor();
    assert.equal(await id(page, 'choice-other').getAttribute('aria-checked'), 'true');
    await shot(page, '17-mixed-categories');
    await id(page, 'choice-roads').click();
    await id(page, 'confirm-details').click();
    await id(page, 'address-input').fill('Ward 3');
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();
    await id(page, 'submit').click();
    await id(page, 'view-complaint').click();
    await text(page, 'Roads / public works').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps sample reports clearly labelled', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'try-sample').click();
    await text(page, /prewritten sentences, not your voice/).waitFor();
    await id(page, 'sample-hi-garbage').click();
    await id(page, 'sample-label').waitFor();
    await finishReport(page);
    await id(page, 'view-complaint').click();
    await text(page, 'Demo sample').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('survives a refresh mid-report and lets the citizen edit from review', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Garbage near the bus stand');
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').waitFor();
    await page.reload();
    await id(page, 'confirm-details').click();
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();

    await text(page, 'Edit').waitFor();
    await page.getByRole('button', { name: 'Edit' }).filter({ visible: true }).first().click();
    await id(page, 'transcript-input').fill('Broken streetlight near the bus stand');
    await id(page, 'confirm-transcript').click();
    assert.equal(await id(page, 'choice-streetlights').getAttribute('aria-checked'), 'true');
    await id(page, 'confirm-details').click();
    // The place must be confirmed again after the report changed.
    assert.equal(await id(page, 'confirm-location').getAttribute('aria-disabled'), 'true');
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('never claims success when saving fails, and retries without duplicates', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    let attempts = 0;
    await page.route('**/api/complaints', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      attempts += 1;
      if (attempts === 1) return route.abort('connectionfailed');
      if (attempts === 2) {
        await route.fetch(); // Saved on the server, but the reply is lost.
        return route.abort('connectionreset');
      }
      return route.continue();
    });
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Water pipe burst behind the market');
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').click();
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();

    for (const attempt of [1, 2]) {
      await id(page, 'submit').click();
      await text(page, /was not saved|could not be reached/).waitFor();
      await page.waitForFunction(
        () => !document.querySelector('[data-testid="submit"][aria-disabled="true"]'),
      );
      assert.equal(attempts, attempt);
      assert.equal(await id(page, 'ticket-id').count(), 0);
    }
    await shot(page, '11-submit-error');
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    await page.goto(app.url);
    await id(page, 'my-complaints').click();
    await page.locator('[data-testid^="complaint-BN-"]').first().waitFor();
    assert.equal(await page.locator('[data-testid^="complaint-BN-"]').count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('falls back to manual location when GPS permission is refused', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Blocked drain outside the clinic');
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').click();
    await id(page, 'use-gps').click();
    await id(page, 'gps-error').waitFor();
    assert.equal(await page.getByText(/Accurate to about/).count(), 0);
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('redirects deep links that skip steps', async () => {
    const { page, context, errors } = await openPage(browser, `${app.url}/review`);
    await id(page, 'home-mic').waitFor();
    await page.goto(`${app.url}/success/BN-20260101-ABCDEF`);
    await text(page, /No such complaint/).waitFor();
    assert.equal(await id(page, 'ticket-id').count(), 0);
    await page.goto(`${app.url}/nothing-here`);
    await text(page, 'This page does not exist.').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });
});
