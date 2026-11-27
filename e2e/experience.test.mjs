/** First launch, language choice, drafts and the tab navigation. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { id, launch, openPage, shot, startApp, text } from './support.mjs';

describe('app experience', () => {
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

  it('asks for a language on first launch, remembers it and never asks again', async () => {
    const { page, context, errors } = await openPage(browser, app.url, { firstLaunch: true });
    await text(page, 'Choose your language').waitFor();
    await text(page, 'আপনার ভাষা বেছে নিন').waitFor();
    assert.equal(await page.locator('[data-testid^="lang-"]').count(), 3);
    const planned = await id(page, 'planned-languages').innerText();
    for (const name of ['தமிழ்', 'اردو', 'অসমীয়া', 'ᱥᱟᱱᱛᱟᱲᱤ']) assert.ok(planned.includes(name));
    await id(page, 'lang-bn').click();
    await shot(page, '20-welcome');
    await id(page, 'welcome-continue').click();
    await id(page, 'home-mic').waitFor();
    await text(page, 'বলে জানান').waitFor();
    await page.reload();
    await text(page, 'বলে জানান').waitFor();
    assert.equal(await id(page, 'welcome-continue').count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps the report while the language is changed on any step', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Garbage near the bus stand');
    for (const [step, next, code] of [
      ['confirm-transcript', 'confirm-details', 'hi'],
      ['confirm-details', 'confirm-location', 'bn'],
    ]) {
      await id(page, step).click();
      await id(page, next).waitFor();
      await id(page, 'language-button').click();
      await id(page, `lang-${code}`).click();
      await id(page, 'language-done').click();
      await id(page, next).waitFor();
    }
    await text(page, 'সমস্যাটি কোথায়?').waitFor();
    assert.equal(await id(page, 'landmark-input').inputValue(), 'near the bus stand');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('offers to continue an unsent report and asks before discarding it', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Broken drain cover by the temple');
    await id(page, 'back').click();
    await id(page, 'draft-banner').waitFor();
    await id(page, 'type-instead').click();
    await id(page, 'dialog-keep').click();
    await id(page, 'draft-continue').click();
    assert.equal(
      await id(page, 'transcript-input').inputValue(),
      'Broken drain cover by the temple',
    );
    await id(page, 'back').click();
    await id(page, 'draft-discard').click();
    await id(page, 'dialog-replace').click();
    assert.equal(await id(page, 'draft-banner').count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('moves between the three tabs and returns home after saving', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'settings-tab').click();
    await text(page, /Speech uses the app language/).waitFor();
    await id(page, 'my-complaints').click();
    await id(page, 'empty-list').waitFor();
    await id(page, 'home-tab').click();
    await id(page, 'try-sample').click();
    await id(page, 'sample-en-roads').click();
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').click();
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    await id(page, 'report-another').click();
    await id(page, 'home-mic').waitFor();
    assert.equal(await id(page, 'draft-banner').count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('ticks boxes and choices with the Space key', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'type-instead').click();
    await id(page, 'transcript-input').fill('Big pothole near City Hospital');
    await id(page, 'confirm-transcript').click();
    await id(page, 'choice-garbage').focus();
    await page.keyboard.press('Space');
    assert.equal(await id(page, 'choice-garbage').getAttribute('aria-checked'), 'true');
    await id(page, 'confirm-details').click();
    await id(page, 'address-input').fill('Ward 12');
    const box = id(page, 'location-checkbox');
    await box.focus();
    await page.keyboard.press('Space');
    assert.equal(await box.getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Space');
    assert.equal(await box.getAttribute('aria-checked'), 'false');
    await page.keyboard.press('Enter');
    assert.equal(await box.getAttribute('aria-checked'), 'true');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps the orb still when reduced motion is asked for', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    const swell = () => id(page, 'orb-swell').evaluate((el) => getComputedStyle(el).transform);
    await id(page, 'orb-swell').waitFor();
    const first = await swell();
    await page.waitForTimeout(700);
    assert.notEqual(await swell(), first, 'the idle orb turns');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await id(page, 'orb-swell').waitFor();
    await page.waitForTimeout(300);
    const still = await swell();
    await page.waitForTimeout(700);
    assert.equal(await swell(), still);
    assert.deepEqual(errors, []);
    await context.close();
  });
});
