/**
 * Browser preview and checks of the place suggestion on the transcript screen. Speech results are
 * scripted; this shows the app's handling, not recognition.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { id, launch, openPage, shots, startApp, startSpeaking } from './support.mjs';

const REPORTER = '11111111-2222-4333-8444-555555555555';
const SAID = 'বিবেগ নগরের তিন নম্বর গলিতে আলো জ্বলছে না';
const MEANT = 'বিবেক নগরের তিন নম্বর গলিতে আলো জ্বলছে না';

const init = `
  localStorage.setItem('bolonagrik.reporter', '${REPORTER}');
  localStorage.setItem('bolonagrik.language', 'LANG');
  class Recogniser {
    start() {
      this.timers = [setTimeout(() => this.onaudiostart?.(), 30), setTimeout(() => {
        if (window.__said) return;
        window.__said = true;
        this.onresult?.({ results: [Object.assign([{ transcript: '${SAID}' }], { isFinal: true })] });
      }, 300)];
    }
    stop() { this.timers.forEach(clearTimeout); setTimeout(() => this.onend?.(), 20); }
    abort() { this.timers.forEach(clearTimeout); }
  }
  window.webkitSpeechRecognition = window.SpeechRecognition = Recogniser;
`;

describe('place suggestion preview', () => {
  let app;
  let browser;
  before(async () => {
    app = await startApp();
    browser = await launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']);
    const saved = await fetch(`${app.url}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Reporter-Id': REPORTER },
      body: JSON.stringify({
        clientRequestId: '99999999-2222-4333-8444-555555555555', interfaceLanguage: 'bn', recognitionLocale: null,
        detectedLanguage: null, inputMethod: 'typed', originalTranscript: 'রাস্তায় গর্ত', confirmedTranscript: 'রাস্তায় গর্ত',
        description: 'রাস্তায় গর্ত', category: 'roads', severity: 'medium', suggestedCategory: 'roads', suggestedSeverity: 'medium',
        location: { addressText: 'শ্যামনগর', landmark: 'বিবেক নগর', coordinates: null }, evidence: null,
        consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
      }),
    });
    assert.equal(saved.status, 201);
  });
  after(async () => {
    await browser?.close();
    await app?.stop();
  });

  async function toTranscript(language, viewport) {
    const { page, errors, context } = await openPage(browser, app.url, {
      permissions: ['microphone'], initScript: init.replace('LANG', language),
    });
    if (viewport) await page.setViewportSize(viewport);
    await startSpeaking(page);
    await page.waitForTimeout(900);
    await id(page, 'stop-recording').click();
    await id(page, 'transcript-input').waitFor();
    await id(page, 'place-suggestion').waitFor();
    return { page, errors, context };
  }
  const value = (page) => id(page, 'transcript-input').inputValue();

  it('suggests, applies only on a tap, undoes, and keeps the original', async () => {
    const { page, errors, context } = await toTranscript('bn');
    assert.equal(await value(page), SAID, 'nothing changes by itself');
    await page.screenshot({ path: `${shots}/place-1-suggestion-bn.png` });
    for (const button of ['place-use', 'place-keep']) {
      const box = await id(page, button).boundingBox();
      assert.ok(box.height >= 48 && box.width >= 48, `${button} ${JSON.stringify(box)}`);
    }
    await id(page, 'place-use').click();
    assert.equal(await value(page), MEANT);
    await page.screenshot({ path: `${shots}/place-2-applied-bn.png` });
    await id(page, 'place-undo').click();
    assert.equal(await value(page), SAID);
    assert.equal(await id(page, 'place-suggestion').count(), 0, 'a refused name is not offered again');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps the original transcript in the saved report after accepting', async () => {
    const { page, context } = await toTranscript('en', { width: 360, height: 740 });
    await page.screenshot({ path: `${shots}/place-3-suggestion-en-360.png` });
    await id(page, 'place-use').click();
    await id(page, 'confirm-transcript').click();
    await id(page, 'confirm-details').click();
    await id(page, 'address-input').fill('Ward 3');
    await id(page, 'location-checkbox').click();
    await id(page, 'confirm-location').click();
    await id(page, 'consent-checkbox').click();
    await id(page, 'submit').click();
    const ticket = (await id(page, 'ticket-id').textContent()).trim();
    const saved = await (await fetch(`${app.url}/api/complaints/${ticket}`, { headers: { 'X-Reporter-Id': REPORTER } })).json();
    assert.equal(saved.originalTranscript, SAID);
    assert.equal(saved.confirmedTranscript, MEANT);
    await context.close();
  });

  it('can be refused, and fits in Hindi at 320 px', async () => {
    const { page, context } = await toTranscript('hi', { width: 320, height: 640 });
    await id(page, 'place-suggestion').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/place-4-suggestion-hi-320.png` });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(wide, false);
    await id(page, 'place-keep').click();
    assert.equal(await value(page), SAID);
    assert.equal(await id(page, 'place-suggestion').count(), 0);
    await context.close();
  });
});
