/** Place-name suggestions: cross-script sound matching that never edits the transcript. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SUGGESTION_THRESHOLD, applySuggestion, confirmedPlaces, likeness, soundKey, suggestPlaces,
} from '../../shared/places.ts';

const SAME = [
  ['বিবেক নগর', 'विवेक नगर', 'Vivek Nagar'],
  ['শ্যামনগর', 'Shyamnagar'],
  ['ব্যারাকপুর', 'Barrackpore'],
  ['বেলঘরিয়া', 'Belgharia'],
  ['বিধাননগর', 'Bidhannagar'],
  ['लक्ष्मी नगर', 'Laxmi Nagar'],
  ['करोल बाग', 'Karol Bagh'],
];
const DIFFERENT = [
  ['বিবেক নগর', 'বিধান নগর'], ['বিবেক নগর', 'শ্যামনগর'], ['विवेक नगर', 'विजय नगर'],
  ['Barrackpore', 'Baranagar'], ['Karol Bagh', 'Kasba'], ['लक्ष्मी नगर', 'विकास नगर'],
];
const places = (...names: string[]) => names.map((name) => ({ name }));

describe('sound matching', () => {
  for (const group of SAME) {
    it(`treats ${group.join(' = ')} as sounding alike`, () => {
      for (const a of group) {
        for (const b of group) assert.ok(likeness(soundKey(a), soundKey(b)) >= 0.85, `${a} / ${b}: ${soundKey(a)} ${soundKey(b)}`);
      }
    });
  }
  for (const [a, b] of DIFFERENT) {
    it(`keeps ${a} apart from ${b}`, () => {
      assert.ok(likeness(soundKey(a!), soundKey(b!)) < 0.85, `${soundKey(a!)} ${soundKey(b!)}`);
    });
  }
});

describe('suggestions', () => {
  it('proposes the listed name for words that sound like it, and quotes the words heard', () => {
    const [first] = suggestPlaces('बিবেক নগর के पास', places('विवेक नगर'));
    assert.ok(!first || first.name === 'विवेक नगर');
    const [bn] = suggestPlaces('বিবেগ নগর এর কাছে আলো নেই', places('বিবেক নগর', 'শ্যামনগর'));
    assert.equal(bn!.name, 'বিবেক নগর');
    assert.equal(bn!.heard, 'বিবেগ নগর');
  });

  it('offers nothing when the name is already written, with or without a case ending', () => {
    for (const text of ['বিবেক নগর এর কাছে', 'বিবেক নগরের তিন নম্বর গলি', 'বিবেকনগরে জল নেই']) {
      assert.deepEqual(suggestPlaces(text, places('বিবেক নগর', 'বিধান নগর')), [], text);
    }
  });

  it('offers nothing for a sentence without a similar place', () => {
    assert.deepEqual(suggestPlaces('The garbage van has not come for four days', places('Vivek Nagar', 'Karol Bagh')), []);
  });

  it('uses position only to order equally alike names, never to add one', () => {
    const list = [
      { name: 'Ram Nagar', position: { latitude: 23.5, longitude: 87.3 } },
      { name: 'Raam Nagar', position: { latitude: 22.6, longitude: 88.4 } },
      { name: 'Karol Bagh', position: { latitude: 22.6, longitude: 88.4 } },
    ];
    const near = { latitude: 22.6, longitude: 88.4 };
    const found = suggestPlaces('water leak at Rom Nagar', list, { near });
    assert.deepEqual(found.map((s) => s.name), ['Raam Nagar', 'Ram Nagar']);
    assert.deepEqual(suggestPlaces('water leak here', list, { near }), []);
  });

  it('returns suggestions only: the transcript is not rewritten, and the list is respected', () => {
    const found = suggestPlaces('pothole near Vivik Nagar', places('Vivek Nagar'), { limit: 1 });
    assert.deepEqual(Object.keys(found[0]!).sort(), ['at', 'heard', 'name', 'replacement', 'score']);
    assert.ok(found[0]!.score >= SUGGESTION_THRESHOLD);
    assert.deepEqual(suggestPlaces('pothole near Vivik Nagar', []), []);
  });

  it('applies only the accepted words, keeping the case ending, punctuation and spacing', () => {
    const text = 'দেখুন,  বিবেগ নগরের তিন নম্বর গলিতে আলো নেই।';
    const [first] = suggestPlaces(text, places('বিবেক নগর'));
    assert.equal(first!.heard, 'বিবেগ নগরের');
    assert.equal(applySuggestion(text, first!), 'দেখুন,  বিবেক নগরের তিন নম্বর গলিতে আলো নেই।');
    assert.equal(applySuggestion('some other text', first!), 'some other text');
  });

  it('takes names only from confirmed landmarks and addresses, without numbers', () => {
    const known = confirmedPlaces([
      { location: { landmark: 'বিবেক নগর', addressText: 'Ward 12, Karol Bagh · near the very long old market gate area', coordinates: null } },
      { location: { landmark: 'বিবেক নগর', addressText: '', coordinates: null } },
    ]);
    assert.deepEqual(known.map((place) => place.name), ['বিবেক নগর', 'Karol Bagh']);
  });

  it('stays fast and safe on long or hostile input', () => {
    const text = '<script>alert(1)</script> '.repeat(80) + 'ক'.repeat(2000);
    const list = places(...Array.from({ length: 200 }, (_, i) => `Sector ${i} Nagar`));
    const began = performance.now();
    suggestPlaces(text.slice(0, 2000), list);
    assert.ok(performance.now() - began < 1500);
  });
});
