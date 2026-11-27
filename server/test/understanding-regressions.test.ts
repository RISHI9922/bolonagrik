/** Cases found wrong during source inspection, and the rules that guard them. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Category, Severity } from '../../shared/complaint.ts';
import { findTerm, toClauses } from '../../shared/matching.ts';
import { understandComplaint } from '../../shared/understanding.ts';

type Case = [text: string, category: Category, severity: Severity];

function table(name: string, cases: Case[]) {
  describe(name, () => {
    for (const [text, category, severity] of cases) {
      it(`${category}/${severity}: ${text}`, () => {
        const result = understandComplaint(text);
        assert.deepEqual([result.category, result.severity], [category, severity]);
      });
    }
  });
}

table('reported failures', [
  ['There is no pothole here, the road is fine', 'other', 'medium'],
  ['No danger, just a small crack in the road', 'roads', 'low'],
  ['The drains are choked', 'drainage', 'medium'],
  ['Sewers are open', 'drainage', 'medium'],
  ['The street lamps are off', 'streetlights', 'medium'],
  ['There is a fire near the electric pole', 'other', 'high'],
  ['Water is logging on the street', 'drainage', 'medium'],
  ['पॉटहोल बहुत बड़ा है', 'roads', 'medium'],
  ['सड़क पर पानी भर गया है', 'drainage', 'medium'],
  ['রাস্তা খুব শক্ত', 'roads', 'medium'],
  ['নলিনী পার্কের বেঞ্চ ভাঙা', 'other', 'medium'],
  ['नलिनी पार्क की बेंच टूटी है', 'other', 'medium'],
]);

table('negated road and safety reports', [
  ['There is no pothole here', 'other', 'medium'],
  ['There are no potholes or garbage here', 'other', 'medium'],
  ['The road is fine', 'other', 'medium'],
  ["There isn't any danger", 'other', 'medium'],
  ['This is not dangerous', 'other', 'medium'],
  ['No one was injured', 'other', 'medium'],
  ['There is no danger of accident', 'other', 'medium'],
  ['यहाँ कोई गड्ढा नहीं है', 'other', 'medium'],
  ['कोई खतरा नहीं है', 'other', 'medium'],
  ['सड़क ठीक है', 'other', 'medium'],
  ['yahan koi gaddha nahi hai', 'other', 'medium'],
  ['এখানে কোনো গর্ত নেই', 'other', 'medium'],
  ['কোনো বিপদ নেই', 'other', 'medium'],
  ['There is no water leak', 'other', 'medium'],
  ['No water logging today', 'other', 'medium'],
  ['The street light is working', 'other', 'medium'],
]);

table('negation stays within its scope', [
  ['No pothole, but there is a lot of garbage', 'garbage', 'medium'],
  ['no pothole but the drain is blocked', 'drainage', 'medium'],
  ['There was no accident but the road is dangerous', 'roads', 'high'],
  ['No danger now. Yesterday there was an accident', 'other', 'high'],
  ['The road is fine but the street light is broken', 'streetlights', 'medium'],
  ['गड्ढा नहीं है, लेकिन कचरा पड़ा है', 'garbage', 'medium'],
  ['কোনো গর্ত নেই কিন্তু আবর্জনা আছে', 'garbage', 'medium'],
]);

table('negative words that still report a problem', [
  ['There is no street light in our lane', 'streetlights', 'medium'],
  ['There is no water', 'water', 'medium'],
  ['There is no water supply since Monday', 'water', 'medium'],
  ['There is no drainage in our area', 'drainage', 'medium'],
  ['There is no garbage collection', 'garbage', 'medium'],
  ['No garbage has been collected for a week', 'garbage', 'medium'],
  ['Not one pothole has been repaired', 'roads', 'medium'],
  ['The street light is not working', 'streetlights', 'medium'],
  ['The road is not good', 'roads', 'medium'],
  ['पानी नहीं आ रहा', 'water', 'medium'],
  ['कचरा नहीं उठाया गया', 'garbage', 'medium'],
  ['कोई कचरा नहीं उठाता', 'garbage', 'medium'],
  ['सड़क ठीक नहीं है', 'roads', 'medium'],
  ['सड़क ठीक करो', 'roads', 'medium'],
  ['kachra nahi uthaya', 'garbage', 'medium'],
  ['আবর্জনা পরিষ্কার হয়নি', 'garbage', 'medium'],
  ['জল নেই', 'water', 'medium'],
]);

table('positive road and safety reports', [
  ['There is a pothole on the road', 'roads', 'medium'],
  ['The roads are damaged and there have been accidents', 'roads', 'high'],
  ['A live wire is hanging over the footpath', 'roads', 'high'],
  ['गड्ढों की वजह से दुर्घटना होती है', 'roads', 'high'],
  ['घर के पास आग लगी है', 'other', 'high'],
  ['রাস্তার গর্তের জন্য বিপদ', 'roads', 'high'],
  ['বিদ্যুতের শক লাগছে', 'other', 'high'],
  ['দোকানে আগুন লেগেছে', 'other', 'high'],
  ['The fire station road has a pothole', 'roads', 'medium'],
]);

table('Hindi and Bengali whole-word matching', [
  ['आगे चौक पर जामुन का पेड़ है', 'other', 'medium'],
  ['पेड़ की चोटी दिखती है', 'other', 'medium'],
  ['नालायक लोग', 'other', 'medium'],
  ['पानीपत से आया हूँ', 'other', 'medium'],
  ['শক্ত বেঞ্চ', 'other', 'medium'],
  ['শকুন বসে আছে', 'other', 'medium'],
  ['জলপাই গাছ', 'other', 'medium'],
  ['জলসা হবে', 'other', 'medium'],
  ['ছোটন এসেছে', 'other', 'medium'],
  ['পানিফল বিক্রি হয়', 'other', 'medium'],
]);

table('plural, inflected and phrase variations', [
  ['Two manholes are open', 'drainage', 'medium'],
  ['The gutters are clogged', 'drainage', 'medium'],
  ['The streetlamps have been dead for a week', 'streetlights', 'medium'],
  ['Both lamp posts fell down', 'streetlights', 'high'],
  ['The pipelines have leaks', 'water', 'medium'],
  ['The dustbins are missing', 'garbage', 'medium'],
  ['The area is waterlogged', 'drainage', 'medium'],
  ['नालियाँ जाम हैं', 'drainage', 'medium'],
  ['सड़कों पर गड्ढे हैं', 'roads', 'medium'],
  ['গলিতে পানি জমে আছে', 'drainage', 'medium'],
  ['রাস্তায় জল জমেছে', 'drainage', 'medium'],
  ['নর্দমাগুলো বন্ধ', 'drainage', 'medium'],
  ['আবর্জনার স্তূপ', 'garbage', 'medium'],
  ['নলকূপ খারাপ', 'water', 'medium'],
]);

describe('ambiguous and multiple issues', () => {
  it('chooses nothing when two problems score equally', () => {
    const result = understandComplaint('Pothole next to a garbage heap');
    assert.equal(result.category, 'other');
    assert.equal(result.ambiguous, true);
    assert.deepEqual(result.alternatives, ['roads', 'garbage']);
    assert.deepEqual(result.categoryMatches, ['pothole', 'garbage']);
    assert.equal(result.department, null);
  });

  it('keeps the higher score and reports the other issue', () => {
    const result = understandComplaint('Big pothole, and the drain is overflowing');
    assert.equal(result.category, 'drainage');
    assert.equal(result.ambiguous, false);
    assert.deepEqual(result.alternatives, ['roads']);
  });

  it('treats unknown text as other without calling it ambiguous', () => {
    const result = understandComplaint('Something is wrong over there');
    assert.deepEqual(
      [result.category, result.ambiguous, result.categoryMatches],
      ['other', false, []],
    );
  });

  it('never rewrites the words used for the landmark', () => {
    const text = "There isn't a pothole near City Hospital";
    assert.ok(text.includes(understandComplaint(text).landmark));
  });
});

describe('term matcher', () => {
  const count = (text: string, term: string) => findTerm(toClauses(text), term).length;

  it('requires complete words', () => {
    assert.equal(count('drainpipes', 'drain'), 0);
    assert.equal(count('नलिनी', 'नल'), 0);
    assert.equal(count('শক্ত', 'শক'), 0);
  });

  it('allows listed Bengali case endings only', () => {
    assert.equal(count('রাস্তায় রাস্তার রাস্তা', 'রাস্তা'), 3);
    assert.equal(count('শকে', 'শক'), 1);
  });

  it('does not join a phrase across punctuation', () => {
    assert.equal(count('There is no water. Supply the form', 'water supply'), 0);
  });
});
