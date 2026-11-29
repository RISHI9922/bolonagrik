/** Spoken numbers and durations are quoted exactly, never converted or invented. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { spokenDetails } from '../../shared/details.ts';

const pairs = (text: string) => spokenDetails(text).map((d) => `${d.kind}:${d.text}`);

describe('spoken details', () => {
  it('keeps 15 and 50 apart', () => {
    assert.deepEqual(pairs('House number 15 has no water'), ['house:House number 15']);
    assert.deepEqual(pairs('House number 50 has no water'), ['house:House number 50']);
  });

  it('quotes the transcript in its own script and spelling', () => {
    for (const text of ['वार्ड नंबर ९ में दो हफ़्ते से कचरा है', '৯ নম্বর ওয়ার্ডে তিন দিন ধরে জল নেই', 'Ward No. 9, since Monday morning']) {
      const found = spokenDetails(text);
      assert.ok(found.length >= 2, `${text}: ${pairs(text)}`);
      for (const d of found) assert.equal(text.slice(d.at, d.at + d.text.length), d.text);
    }
  });

  it('handles letters typed as one character or two', () => {
    const text = 'বাড়ি নম্বর ১২'.normalize('NFD');
    assert.equal(spokenDetails(text)[0]?.text, text);
  });

  it('does not report a house number as a count, or words without numbers', () => {
    assert.deepEqual(pairs('Flat number 302 drain is blocked'), ['house:Flat number 302']);
    assert.deepEqual(pairs('The drain near the house is blocked and the ward office is closed'), []);
    assert.deepEqual(pairs('नौकरी वाले घर के पास नाली बंद है'), []);
  });

  it('is bounded on very long input', () => {
    const began = performance.now();
    spokenDetails('house 1 '.repeat(5000));
    assert.ok(performance.now() - began < 1500);
  });
});
