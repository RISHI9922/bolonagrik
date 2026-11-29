/** Recogniser hints: few, in the recording's language, never numbers, and off by default. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAX_CIVIC_HINTS, MAX_PLACE_HINTS, civicHints, speechHints } from '../../shared/hints.ts';
import { createAndroidSession } from '../../src/voice/android-session.ts';
import type { EngineOptions, SpeechEngine } from '../../src/voice/android-session.ts';

describe('speech hints', () => {
  it('uses only the script of the recording language', () => {
    assert.ok(civicHints('bn-IN').includes('ম্যানহোল'));
    assert.ok(civicHints('hi-IN').includes('गड्ढा'));
    assert.ok(civicHints('en-IN').includes('pothole'));
    assert.ok(civicHints('bn-IN').every((hint) => !/[A-Za-zऀ-ॿ]/.test(hint)));
    assert.ok(civicHints('en-IN').every((hint) => !['gaddha', 'kachra', 'naali', 'paani leak'].includes(hint)));
  });

  it('leaves out weak everyday words', () => {
    for (const word of ['road', 'water', 'सड़क', 'পানি']) {
      assert.ok(!['en-IN', 'hi-IN', 'bn-IN'].some((l) => civicHints(l as 'en-IN').includes(word)), word);
    }
  });

  it('stays within its limits and puts the person\'s places first', () => {
    const places = Array.from({ length: 80 }, (_, i) => `Locality ${'abcdefgh'[i % 8]}${'ijklmnopqrst'[Math.floor(i / 8)]}`);
    const hints = speechHints('en-IN', places);
    assert.ok(hints.length <= MAX_PLACE_HINTS + MAX_CIVIC_HINTS);
    assert.equal(hints[0], places[0]);
    assert.equal(hints.filter((hint) => hint.startsWith('Locality')).length, MAX_PLACE_HINTS);
  });

  it('never includes numbers, duplicates, blanks or very long text', () => {
    const hints = speechHints('bn-IN', ['বিবেক নগর', ' বিবেক  নগর ', 'ওয়ার্ড ১৫', 'House 15', '', 'ক'.repeat(100)]);
    assert.equal(hints.filter((hint) => hint === 'বিবেক নগর').length, 1);
    assert.ok(hints.every((hint) => hint && hint.length <= 40 && !/\p{N}/u.test(hint)));
  });

  it('reaches the recogniser only when a caller supplies them', async () => {
    for (const hints of [undefined, [], ['বিবেক নগর']]) {
      const starts: EngineOptions[] = [];
      const engine: SpeechEngine = {
        isAvailable: () => true, requestPermission: async () => true, start: (o) => void starts.push(o),
        stop: () => undefined, abort: () => undefined, on: () => () => undefined,
      };
      const session = createAndroidSession(engine, { locale: 'bn-IN', continuous: true, hints }, () => undefined);
      await session.start();
      assert.deepEqual(starts[0]!.contextualStrings, hints?.length ? hints : undefined);
      assert.equal('contextualStrings' in starts[0]!, Boolean(hints?.length));
      session.cancel();
    }
  });
});
