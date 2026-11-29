/**
 * Voice behaviour. Microphone recording uses Chrome's real media pipeline fed by
 * a synthetic input device. Speech-to-text results are supplied by a scripted
 * stand-in, so these tests check the app's handling, NOT recognition accuracy.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import {
  finishReport,
  id,
  launch,
  openPage,
  shot,
  startApp,
  startSpeaking,
  text,
} from './support.mjs';

/** Replaces the browser recogniser. window.__speech selects the behaviour. */
const scriptedRecogniser = () => {
  class Recogniser {
    start() {
      const mode = window.__speech ?? 'words';
      window.__starts = (window.__starts ?? 0) + 1;
      this.timers = [
        setTimeout(() => this.onaudiostart?.(), 30),
        setTimeout(() => {
          if (mode === 'network') {
            this.onerror?.({ error: 'network' });
            return this.onend?.();
          }
          if (mode !== 'words' || window.__starts > 1) return;
          const result = (transcript, isFinal) => Object.assign([{ transcript }], { isFinal });
          this.onresult?.({ results: [result('पुराने बाज़ार के पास', false)] });
          this.onresult?.({
            results: [result('पुराने बाज़ार के पास', true), result('कचरा पड़ा है', false)],
          });
        }, 300),
      ];
    }
    stop() {
      this.timers.forEach(clearTimeout);
      setTimeout(() => this.onend?.(), 20);
    }
    abort() {
      this.timers.forEach(clearTimeout);
    }
  }
  window.webkitSpeechRecognition = Recogniser;
  window.SpeechRecognition = Recogniser;
};

/** Records which microphone tracks are still live, to prove they are released. */
const trackSpy = () => {
  window.__tracks = [];
  const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await original(constraints);
    window.__tracks.push(...stream.getTracks());
    return stream;
  };
};

const liveTracks = (page) =>
  page.evaluate(() => window.__tracks.filter((track) => track.readyState === 'live').length);

describe('voice reporting', () => {
  let app;
  let browser;
  before(async () => {
    app = await startApp();
    browser = await launch([
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ]);
  });
  after(async () => {
    await browser?.close();
    await app?.stop();
  });

  async function open(mode) {
    const session = await openPage(browser, app.url, {
      permissions: ['microphone'],
      initScript: scriptedRecogniser,
    });
    await session.page.evaluate(trackSpy);
    await session.page.evaluate((value) => (window.__speech = value), mode);
    return session;
  }

  it('records real audio, shows the words and keeps them as the original', async () => {
    const { page, context, errors } = await open('words');
    await id(page, 'choice-hi').click();
    await startSpeaking(page);
    await text(page, 'रिकॉर्डिंग चालू').waitFor();
    await text(page, /पुराने बाज़ार के पास/).waitFor();
    await id(page, 'level-meter').waitFor();
    // The orb grows with the synthetic microphone's beeps, so its scale changes.
    const scales = new Set();
    for (let sample = 0; sample < 20; sample += 1) {
      scales.add(await id(page, 'orb-swell').evaluate((el) => el.getBoundingClientRect().width.toFixed(0) + el.style.transform.replace(/rotate\([^)]*\)/, '')));
      await page.waitForTimeout(90);
    }
    assert.ok(scales.size > 3, `orb did not react: ${[...scales]}`);
    await page.waitForFunction(() => /0:0[1-9]/.test(document.body.innerText));
    assert.equal(await liveTracks(page), 1);
    await shot(page, '12-recording');
    await id(page, 'stop-recording').click();

    const input = id(page, 'transcript-input');
    assert.equal(await input.inputValue(), 'पुराने बाज़ार के पास कचरा पड़ा है');
    assert.equal(await liveTracks(page), 0, 'microphone released after stopping');
    const audio = page.locator('audio:visible');
    assert.match(await audio.getAttribute('src'), /^blob:/);
    // The recording must load and play under the server's security policy.
    await audio.evaluate(
      (el) =>
        new Promise((done, fail) => {
          el.muted = true;
          el.onerror = () => fail(new Error('recording cannot be played'));
          el.ontimeupdate = () => el.currentTime > 0.3 && done();
          el.play().catch(fail);
        }),
    );
    await shot(page, '13-spoken-transcript');

    await input.fill('पुराने बाज़ार के पास बहुत कचरा पड़ा है');
    await finishReport(page);
    await id(page, 'view-complaint').click();
    await text(page, 'पुराने बाज़ार के पास कचरा पड़ा है').waitFor();
    await text(page, 'पुराने बाज़ार के पास बहुत कचरा पड़ा है').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('releases the microphone on cancel', async () => {
    const { page, context, errors } = await open('silent');
    await startSpeaking(page);
    await text(page, 'Recording', { exact: true }).waitFor();
    await id(page, 'cancel-recording').click();
    await id(page, 'home-mic').waitFor();
    assert.equal(await liveTracks(page), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('invents nothing when no words are recognised, and can retry', async () => {
    const { page, context, errors } = await open('silent');
    await startSpeaking(page);
    await id(page, 'stop-recording').click();
    await id(page, 'no-words').waitFor();
    assert.equal(await id(page, 'transcript-input').count(), 0);
    await shot(page, '14-no-words');
    await id(page, 'record-mic').click();
    await id(page, 'stop-recording').waitFor();
    await id(page, 'type-instead').click();
    assert.equal(await id(page, 'transcript-input').inputValue(), '');
    assert.equal(await liveTracks(page), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('explains a speech service failure while audio keeps recording', async () => {
    const { page, context, errors } = await open('network');
    await startSpeaking(page);
    await id(page, 'recognition-error').waitFor();
    await id(page, 'stop-recording').waitFor();
    assert.equal(await liveTracks(page), 1);
    await shot(page, '15-speech-error');
    await id(page, 'stop-recording').click();
    await id(page, 'no-words').waitFor();
    await id(page, 'type-instead').click();
    await page.locator('audio:visible').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('opens the microphone only after an explicit tap on the recording screen', async () => {
    const { page, context, errors } = await open('words');
    await id(page, 'home-mic').click();
    await id(page, 'record-mic').waitFor();
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => window.__starts ?? 0), 0);
    assert.equal(await liveTracks(page), 0);
    await text(page, 'The microphone stays off until you tap it.').waitFor();
    await id(page, 'record-mic').click();
    await id(page, 'stop-recording').waitFor();
    assert.equal(await liveTracks(page), 1);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('asks before recording again over an edited transcript', async () => {
    const { page, context, errors } = await open('words');
    await startSpeaking(page);
    await text(page, /पुराने बाज़ार के पास/).waitFor();
    await id(page, 'stop-recording').click();
    await id(page, 'transcript-input').fill('My own corrected words');
    await id(page, 'record-again').click();
    await id(page, 'record-mic').click();
    await id(page, 'dialog-keep').waitFor();
    await page.waitForTimeout(500); // Let the dialog finish fading in.
    await shot(page, '21-replace-dialog');
    await id(page, 'dialog-keep').click();
    assert.equal(await id(page, 'transcript-input').inputValue(), 'My own corrected words');
    assert.equal(await page.evaluate(() => window.__starts), 1, 'keeping text records nothing');

    // Agreeing records again; the old text stays until new words actually arrive.
    await page.evaluate(() => (window.__speech = 'silent'));
    await id(page, 'record-again').click();
    await id(page, 'record-mic').click();
    await id(page, 'dialog-replace').click();
    await id(page, 'stop-recording').click();
    await id(page, 'no-words').waitFor();
    await id(page, 'type-instead').click();
    assert.equal(await id(page, 'transcript-input').inputValue(), 'My own corrected words');
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps words already heard when the citizen switches to typing', async () => {
    const { page, context, errors } = await open('words');
    await startSpeaking(page);
    await text(page, /कचरा पड़ा है/).waitFor();
    await id(page, 'type-instead').click();
    assert.equal(
      await id(page, 'transcript-input').inputValue(),
      'पुराने बाज़ार के पास कचरा पड़ा है',
    );
    assert.equal(await liveTracks(page), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('turns the orb without jumping when recording starts and stops', async () => {
    const { page, context } = await open('words');
    await id(page, 'home-mic').click();
    await id(page, 'record-mic').waitFor();
    await page.waitForTimeout(3000);
    // The largest turn between two painted frames, across both changes of state.
    const watch = page.evaluate(
      () =>
        new Promise((done) => {
          let last = null;
          let worst = 0;
          const start = performance.now();
          const frame = () => {
            const orb = [...document.querySelectorAll('[data-testid="orb-swell"]')].find((e) => e.checkVisibility());
            if (orb) {
              const m = new DOMMatrix(getComputedStyle(orb).transform);
              const angle = (Math.atan2(m.b, m.a) * 180) / Math.PI;
              if (last !== null) {
                const step = Math.abs(((angle - last + 540) % 360) - 180);
                worst = Math.max(worst, step);
              }
              last = angle;
            }
            if (performance.now() - start < 1600) requestAnimationFrame(frame);
            else done(worst);
          };
          requestAnimationFrame(frame);
        }),
    );
    await page.waitForTimeout(250);
    await id(page, 'record-mic').click();
    const worst = await watch;
    assert.ok(worst < 30, `the orb jumped ${worst.toFixed(0)} degrees in one frame`);
    await context.close();
  });

  it('does not open the microphone when the recording page is loaded directly', async () => {
    const { page, context } = await open('words');
    await page.goto(`${app.url}/record`);
    await text(page, 'The microphone stays off until you tap it.').waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.__starts ?? 0), 0);
    await context.close();
  });

  it('records without speech recognition and says so', async () => {
    const { page, context, errors } = await openPage(browser, app.url, {
      permissions: ['microphone'],
      initScript: () => {
        delete window.SpeechRecognition;
        delete window.webkitSpeechRecognition;
        Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined });
      },
    });
    await startSpeaking(page);
    await text(page, /cannot turn speech into text/).waitFor();
    await page.waitForTimeout(800);
    await id(page, 'stop-recording').click();
    // With nothing to transcribe, the app moves on to typing and keeps the audio.
    await id(page, 'transcript-input').waitFor();
    assert.equal(await id(page, 'transcript-input').inputValue(), '');
    await page.locator('audio:visible').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('reports a blocked microphone without showing a recording indicator', async (t) => {
    const blocked = await launch([
      '--use-fake-device-for-media-stream',
      '--deny-permission-prompts',
    ]);
    t.after(() => blocked.close());
    const { page, errors } = await openPage(blocked, app.url, { initScript: scriptedRecogniser });
    await startSpeaking(page);
    await id(page, 'capture-error').waitFor();
    await text(page, /Microphone access is blocked/).waitFor();
    assert.equal(await id(page, 'stop-recording').count(), 0);
    assert.equal(await id(page, 'level-steps').count(), 0);
    assert.equal(await id(page, 'level-meter').count(), 0);
    await shot(page, '16-mic-blocked');
    assert.deepEqual(errors, []);
  });
});
