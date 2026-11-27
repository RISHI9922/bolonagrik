import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SAMPLES } from '../../shared/samples.ts';
import { detectScript, extractLandmark, understandComplaint } from '../../shared/understanding.ts';

describe('category suggestions', () => {
  const cases: [string, string][] = [
    ['There is a huge pothole on the main road', 'roads'],
    ['Nehru Road signal ke paas bada gaddha hai', 'roads'],
    ['हमारी गली की सड़क टूटी हुई है', 'roads'],
    ['সামনের রাস্তায় বড় গর্ত হয়েছে', 'roads'],
    ['Garbage has not been collected for a week', 'garbage'],
    ['यहाँ कूड़े का ढेर लगा है', 'garbage'],
    ['বাজারের পাশে আবর্জনা জমে আছে', 'garbage'],
    ['Two street lights are not working', 'streetlights'],
    ['स्ट्रीट लाइट तीन दिन से बंद है', 'streetlights'],
    ['রাস্তার আলো জ্বলছে না', 'streetlights'],
    ['A pipe burst and drinking water is leaking', 'water'],
    ['तीन दिन से पानी नहीं आ रहा', 'water'],
    ['পাইপ ফেটে জল পড়ছে', 'water'],
    ['The drain is blocked and water is overflowing', 'drainage'],
    ['नाली जाम है और पानी सड़क पर आ रहा है', 'drainage'],
    ['ম্যানহোল খোলা আছে, নর্দমা বন্ধ', 'drainage'],
    ['The park bench is missing', 'other'],
  ];
  for (const [text, expected] of cases) {
    it(`${expected}: ${text}`, () => {
      assert.equal(understandComplaint(text).category, expected);
    });
  }

  it('matches Latin keywords only as whole words', () => {
    // "drainpipe" and "broadway" must not count as "drain" or "road".
    assert.equal(understandComplaint('Meet me at the broadway drainpipes').category, 'other');
  });

  it('treats text with and without nukta alike', () => {
    assert.equal(understandComplaint('सडक पर गड्ढा').category, 'roads');
  });

  it('reports the matched words and runner-up categories', () => {
    const result = understandComplaint('Big pothole and the drain is overflowing');
    assert.ok(result.categoryMatches.length > 0);
    assert.ok([result.category, ...result.alternatives].includes('roads'));
    assert.ok([result.category, ...result.alternatives].includes('drainage'));
  });

  it('classifies every demo sample', () => {
    assert.deepEqual(
      SAMPLES.map((sample) => understandComplaint(sample.text).category),
      ['roads', 'garbage', 'streetlights'],
    );
  });
});

describe('severity suggestions', () => {
  it('raises hazards', () => {
    assert.equal(understandComplaint('खुला मैनहोल बहुत खतरनाक है').severity, 'high');
    assert.equal(understandComplaint('There was an accident here').severity, 'high');
  });
  it('lowers explicitly small problems', () => {
    assert.equal(understandComplaint('A small crack in the footpath').severity, 'low');
  });
  it('defaults to medium without evidence', () => {
    const result = understandComplaint('The streetlight is not working');
    assert.equal(result.severity, 'medium');
    assert.deepEqual(result.severityMatches, []);
  });
});

describe('landmark extraction', () => {
  const cases: [string, string][] = [
    ['There is a pothole near City Hospital and it is deep', 'near City Hospital'],
    ['Garbage opposite the SBI ATM, since Monday', 'opposite the SBI ATM'],
    ['Nehru Road signal ke paas bada gaddha hai', 'Nehru Road signal ke paas'],
    ['हमारी गली में हनुमान मंदिर के पास कचरा है', 'हनुमान मंदिर के पास'],
    ['রেল স্টেশনের কাছে আলো নেই', 'রেল স্টেশনের কাছে'],
    ['The streetlight is broken', ''],
  ];
  for (const [text, expected] of cases) {
    it(text, () => assert.equal(extractLandmark(text), expected));
  }

  it('returns text exactly as spoken, numbers included', () => {
    const text = 'Water leak behind Block 12/B Salt Lake, please check';
    const landmark = extractLandmark(text);
    assert.equal(landmark, 'behind Block 12/B Salt Lake');
    assert.ok(text.includes(landmark));
  });
});

describe('script detection', () => {
  it('names the dominant script', () => {
    assert.equal(detectScript('broken road'), 'latin');
    assert.equal(detectScript('टूटी सड़क'), 'devanagari');
    assert.equal(detectScript('ভাঙা রাস্তা'), 'bengali');
    assert.equal(detectScript('सड़क pothole'), 'mixed');
    assert.equal(detectScript('123 !!'), 'unknown');
  });
});
