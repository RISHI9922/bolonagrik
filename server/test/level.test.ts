/** The microphone level that drives the orb. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loudness } from '../../src/voice/level.ts';

const fromDb = (db: number) => 10 ** (db / 20);

describe('microphone level', () => {
  it('is zero for silence and quiet room noise', () => {
    for (const rms of [0, -1, Number.NaN, fromDb(-90), fromDb(-55), fromDb(-50)]) {
      assert.equal(loudness(rms), 0);
    }
  });

  it('clearly shows an ordinary, even quiet, speaking voice', () => {
    // The first real recordings measured speech at about -41 to -32 dB.
    assert.ok(loudness(fromDb(-41)) > 0.2);
    assert.ok(loudness(fromDb(-32)) > 0.45);
  });

  it('rises with loudness and never passes one', () => {
    const values = [-48, -40, -30, -20, -15, -3, 0].map((db) => loudness(fromDb(db)));
    assert.deepEqual(values, [...values].sort((a, b) => a - b));
    assert.equal(values.at(-1), 1);
  });
});
