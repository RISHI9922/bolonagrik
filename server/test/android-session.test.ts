/**
 * The Android speech session against a scripted engine. These check the app's
 * handling of recogniser events, NOT recognition on a real phone.
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { createAndroidSession } from '../../src/voice/android-session.ts';
import type { EngineEvents, EngineOptions, SpeechEngine } from '../../src/voice/android-session.ts';
import { INITIAL_CAPTURE } from '../../src/voice/types.ts';

function setup({ available = true, granted = true, continuous = true } = {}) {
  const listeners = new Map<string, (event: unknown) => void>();
  const starts: EngineOptions[] = [];
  const calls = { stop: 0, abort: 0, permission: 0 };
  const engine: SpeechEngine = {
    isAvailable: () => available,
    requestPermission: async () => {
      calls.permission += 1;
      return granted;
    },
    start: (options) => void starts.push(options),
    stop: () => void (calls.stop += 1),
    abort: () => void (calls.abort += 1),
    on(name, listener) {
      listeners.set(name, listener as (event: unknown) => void);
      return () => void listeners.delete(name);
    },
  };
  let state = INITIAL_CAPTURE;
  const session = createAndroidSession(engine, { locale: 'bn-IN', continuous }, (changes) => {
    state = { ...state, ...changes };
  });
  const send = <K extends keyof EngineEvents>(name: K, event: EngineEvents[K]) =>
    listeners.get(name)?.(event);
  const say = (transcript: string, isFinal: boolean) =>
    send('result', { isFinal, results: [{ transcript }] });
  /** Lets a session run long enough that its end is not counted as "too quick". */
  const wait = (ms: number) => mock.timers.tick(ms);
  return { session, send, say, wait, starts, calls, listeners, state: () => state };
}

describe('android speech session', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  it('asks permission, then shows recording only when the recogniser is ready', async () => {
    const t = setup();
    await t.session.start();
    assert.equal(t.state().status, 'requesting');
    assert.equal(t.starts[0]!.lang, 'bn-IN');
    assert.equal(t.starts[0]!.continuous, true);
    t.send('start', null);
    assert.equal(t.state().status, 'recording');
    t.wait(2100);
    assert.equal(t.state().elapsedSeconds, 2);
  });

  it('joins segments, keeps unfinished words on stop and saves no audio', async () => {
    const t = setup();
    await t.session.start();
    t.send('start', null);
    t.say('বাজারের', false);
    t.say('বাজারের পাশে', true);
    t.say('আবর্জনা জমে', false);
    assert.deepEqual(
      [t.state().finalText, t.state().interimText],
      ['বাজারের পাশে', 'আবর্জনা জমে'],
    );
    t.session.stop();
    assert.equal(t.calls.stop, 1);
    assert.equal(t.state().status, 'finishing');
    t.say('আবর্জনা জমে আছে', true);
    t.send('end', null);
    assert.deepEqual(t.state().result, {
      transcript: 'বাজারের পাশে আবর্জনা জমে আছে',
      locale: 'bn-IN',
      audioUrl: null,
    });
    assert.equal(t.listeners.size, 0);
  });

  it('keeps words when stopping raises a client error and loses the final result', async () => {
    const t = setup();
    await t.session.start();
    t.say('गड्ढा है', false);
    t.session.stop();
    t.send('error', { error: 'client' });
    t.send('end', null);
    assert.equal(t.state().result!.transcript, 'गड्ढा है');
    assert.equal(t.state().recognitionError, null);
  });

  it('finishes even if the recogniser never answers a stop', async () => {
    const t = setup();
    await t.session.start();
    t.say('pothole', false);
    t.session.stop();
    // Words are still unfinished, so the longer limit applies.
    t.wait(3000);
    assert.equal(t.state().status, 'finishing');
    t.wait(3000);
    assert.equal(t.state().status, 'done');
    assert.equal(t.state().result!.transcript, 'pothole');
  });

  it('restarts after a pause without losing or repeating text', async () => {
    const t = setup({ continuous: false });
    await t.session.start();
    t.wait(4000);
    t.send('start', null);
    t.say('first part', true);
    t.send('end', null);
    t.wait(4000);
    t.send('error', { error: 'no-speech' });
    t.send('end', null);
    assert.equal(t.starts.length, 3);
    t.say('second part', true);
    t.session.stop();
    t.send('end', null);
    assert.equal(t.state().result!.transcript, 'first part second part');
  });

  it('ignores a late "end" left over from an aborted session', async () => {
    const t = setup();
    await t.session.start();
    t.send('error', { error: 'aborted' });
    t.send('end', null);
    assert.equal(t.starts.length, 1);
    assert.equal(t.state().status, 'requesting');
    t.send('start', null);
    assert.equal(t.state().status, 'recording');
  });

  it('gives up instead of restarting in a tight loop', async () => {
    const t = setup();
    await t.session.start();
    for (let i = 0; i < 5; i += 1) {
      t.send('start', null);
      t.send('end', null);
    }
    assert.equal(t.starts.length, 3);
    assert.equal(t.state().recognitionError, 'other');
    assert.equal(t.state().result!.transcript, '');
  });

  for (const [error, expected] of [
    ['network', 'network'],
    ['language-not-supported', 'language'],
    ['service-not-allowed', 'service'],
    ['unknown', 'other'],
  ] as const) {
    it(`reports "${error}" and invents no words`, async () => {
      const t = setup();
      await t.session.start();
      t.send('error', { error });
      t.send('end', null);
      assert.equal(t.state().recognitionError, expected);
      assert.equal(t.state().result!.transcript, '');
      assert.equal(t.starts.length, 1);
    });
  }

  it('keeps recognised words when the service fails midway', async () => {
    const t = setup();
    await t.session.start();
    t.say('water leaking', false);
    t.send('error', { error: 'network' });
    t.send('end', null);
    assert.equal(t.state().result!.transcript, 'water leaking');
  });

  it('shows a permission error and never starts when refused', async () => {
    const t = setup({ granted: false });
    await t.session.start();
    assert.deepEqual([t.state().status, t.state().error], ['error', 'permission']);
    assert.equal(t.starts.length, 0);
  });

  it('reports a microphone failure', async () => {
    const t = setup();
    await t.session.start();
    t.send('error', { error: 'audio-capture' });
    t.send('end', null);
    assert.deepEqual([t.state().status, t.state().error], ['error', 'audio']);
  });

  it('reports a phone without speech recognition without asking permission', async () => {
    const t = setup({ available: false });
    await t.session.start();
    assert.equal(t.state().error, 'unsupported');
    assert.equal(t.calls.permission, 0);
  });

  it('does not open the microphone if cancelled during the permission prompt', async () => {
    const t = setup();
    const pending = t.session.start();
    t.session.cancel();
    await pending;
    assert.equal(t.starts.length, 0);
  });

  it('releases the recogniser on cancel and publishes nothing afterwards', async () => {
    const t = setup();
    await t.session.start();
    t.send('start', null);
    t.session.cancel();
    assert.equal(t.calls.abort, 1);
    assert.equal(t.listeners.size, 0);
    t.wait(5000);
    assert.equal(t.state().elapsedSeconds, 0);
  });

  it('stops by itself at the time limit', async () => {
    const t = setup();
    await t.session.start();
    t.send('start', null);
    t.wait(90_200);
    assert.equal(t.calls.stop, 1);
  });

  it('shows only measured input levels, scaled to 0-1', async () => {
    const t = setup();
    await t.session.start();
    for (const value of [-2, 5, 14]) t.send('volumechange', { value });
    assert.deepEqual(t.state().levels, [0, 0.5, 1]);
  });
});
