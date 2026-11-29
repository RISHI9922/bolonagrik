/**
 * Transcript lifecycle regression suite: no segment lost, none repeated. A scripted engine sends the
 * event orders that Android documents or the speech library can produce. This is NOT evidence of what
 * any particular phone sends.
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { createAndroidSession } from '../../src/voice/android-session.ts';
import type { SpeechEngine } from '../../src/voice/android-session.ts';
import { INITIAL_CAPTURE } from '../../src/voice/types.ts';

function setup() {
  const listeners = new Map<string, (event: unknown) => void>();
  let starts = 0;
  const engine: SpeechEngine = {
    isAvailable: () => true,
    requestPermission: async () => true,
    start: () => void (starts += 1),
    stop: () => undefined,
    abort: () => undefined,
    on(name, listener) {
      listeners.set(name, listener as (event: unknown) => void);
      return () => void listeners.delete(name);
    },
  };
  let state = INITIAL_CAPTURE;
  let published = 0;
  const session = createAndroidSession(engine, { locale: 'en-IN', continuous: true }, (changes) => {
    if (changes.result) published += 1;
    state = { ...state, ...changes };
  });
  const send = (name: string, event: unknown = null) => listeners.get(name)?.(event);
  const partial = (transcript: string) => send('result', { isFinal: false, results: [{ transcript }] });
  const final = (transcript: string) => send('result', { isFinal: true, results: [{ transcript }] });
  const wait = (ms: number) => mock.timers.tick(ms);
  const begin = async () => {
    await session.start();
    send('start');
    wait(1500);
  };
  const transcript = () => state.result?.transcript;
  return { session, begin, send, partial, final, wait, transcript, state: () => state, published: () => published, starts: () => starts };
}

describe('transcript lifecycle', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  it('keeps several finished segments once each, in order', async () => {
    const t = await setupAndBegin();
    t.partial('one');
    t.final('one two');
    t.partial('three');
    t.final('three four');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'one two three four');
  });

  for (const delay of [1000, 2900, 3500, 5500]) {
    it(`keeps final words that arrive ${delay} ms after Stop`, async () => {
      const t = await setupAndBegin();
      t.partial('the road near gate');
      t.session.stop();
      t.wait(delay);
      t.final('the road near gate number two is broken');
      t.send('end');
      assert.equal(t.transcript(), 'the road near gate number two is broken');
    });
  }

  it('keeps a result that only arrives after Stop, with no partial words before it', async () => {
    const t = await setupAndBegin();
    t.session.stop();
    t.wait(4000);
    t.final('there is no water since morning');
    t.send('end');
    assert.equal(t.transcript(), 'there is no water since morning');
  });

  it('keeps later segments that follow an earlier final after Stop', async () => {
    const t = await setupAndBegin();
    t.final('first part');
    t.partial('second');
    t.session.stop();
    t.wait(4000);
    t.final('second part');
    t.send('end');
    assert.equal(t.transcript(), 'first part second part');
  });

  it('finishes within 3 s when every word is already final and nothing answers', async () => {
    const t = await setupAndBegin();
    t.final('all done');
    t.session.stop();
    t.wait(3000);
    assert.equal(t.transcript(), 'all done');
  });

  it('finishes within 6 s with the partial words when nothing ever answers', async () => {
    const t = await setupAndBegin();
    t.partial('half a sentence');
    t.session.stop();
    t.wait(6000);
    assert.equal(t.transcript(), 'half a sentence');
    assert.equal(t.published(), 1);
  });

  it('keeps partial words when their segment ends with no match', async () => {
    const t = await setupAndBegin();
    t.partial('the drain is blocked');
    t.send('nomatch');
    t.partial('near the school');
    t.final('near the school');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'the drain is blocked near the school');
  });

  it('keeps partial words when their segment ends with an empty final', async () => {
    const t = await setupAndBegin();
    t.partial('the drain is blocked');
    t.final('');
    t.final('near the school');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'the drain is blocked near the school');
  });

  it('does not repeat words when "no match" is followed by an error and an end', async () => {
    const t = await setupAndBegin();
    t.partial('house number fifteen');
    t.send('nomatch');
    t.send('error', { error: 'no-speech' });
    t.send('end');
    t.send('start');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'house number fifteen');
  });

  it('adds nothing for a "no match" with no words waiting', async () => {
    const t = await setupAndBegin();
    t.final('ward number twelve');
    t.send('nomatch');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'ward number twelve');
  });

  it('commits unfinished words once across a restart', async () => {
    const t = await setupAndBegin();
    t.partial('no light');
    t.send('end');
    assert.equal(t.starts(), 2);
    t.send('start');
    t.partial('since monday');
    t.final('since monday');
    t.session.stop();
    t.send('end');
    assert.equal(t.transcript(), 'no light since monday');
  });

  it('keeps final words that arrive 4 s after the time limit stops the recording', async () => {
    const t = await setupAndBegin();
    t.partial('a long complaint');
    t.wait(89_000);
    assert.equal(t.state().status, 'finishing');
    t.wait(3800);
    t.final('a long complaint about the road');
    t.send('end');
    assert.equal(t.transcript(), 'a long complaint about the road');
  });

  it('gives up on a speech service that never answers, instead of waiting for ever', async () => {
    const t = setup();
    await t.session.start();
    t.wait(9900);
    assert.equal(t.state().status, 'requesting');
    t.wait(100);
    assert.equal(t.state().status, 'done');
    assert.equal(t.state().recognitionError, 'service');
    assert.equal(t.transcript(), '');
  });

  it('keeps the words heard when a restarted service never answers', async () => {
    const t = await setupAndBegin();
    t.final('no water since morning');
    t.send('end');
    t.wait(10_000);
    assert.equal(t.transcript(), 'no water since morning');
  });

  it('does not time out a service that is slow but listening', async () => {
    const t = await setupAndBegin();
    t.wait(30_000);
    assert.equal(t.state().status, 'recording');
  });

  it('publishes one result only, and nothing after cancel', async () => {
    const t = await setupAndBegin();
    t.partial('something');
    t.session.stop();
    t.session.cancel();
    t.wait(10_000);
    assert.equal(t.published(), 0);
  });

  async function setupAndBegin() {
    const t = setup();
    await t.begin();
    return t;
  }
});
