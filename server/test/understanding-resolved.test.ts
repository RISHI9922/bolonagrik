/** Statements that something works must not hide a real complaint said with them. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { understandComplaint } from '../../shared/understanding.ts';

const offered = (text: string) => {
  const got = understandComplaint(text);
  return [got.category, ...got.alternatives];
};

const STILL_A_COMPLAINT: [string, string][] = [
  ['The pothole has been fixed but the drain is blocked', 'drainage'],
  ['The road was repaired last month and now there are potholes again', 'roads'],
  ['The drain has been cleared and the water pipe is leaking', 'water'],
  ['The street light is working only sometimes', 'streetlights'],
  ['The pothole should be repaired', 'roads'],
  ['Please get the street light fixed, nobody is working on it', 'streetlights'],
  ['The road crew is working near the open manhole', 'drainage'],
  ['सड़क का काम कर रहे मज़दूरों ने बड़ा गड्ढा छोड़ दिया', 'roads'],
  ['नाली साफ़ कर दी जाए, कृपया', 'drainage'],
  ['स्ट्रीट लाइट दिन में जल रही है', 'streetlights'],
  ['গর্ত ভরাট করা হয়েছে কিন্তু নর্দমা বন্ধ', 'drainage'],
  ['রাস্তার আলো কাজ করছে না', 'streetlights'],
  ['দিনের বেলা রাস্তার আলো জ্বলছে', 'streetlights'],
  ['गड्ढा अभी भी भरा नहीं गया', 'roads'],
  // Something said to be fine has gone wrong again (found 29 November: all were dropped).
  ['Garbage was collected on time last week but not today', 'garbage'],
  ['The street light is working but it keeps flickering', 'streetlights'],
  ['The road was repaired but it is broken again', 'roads'],
  ['The water supply was restored and now it has stopped again', 'water'],
  ['स्ट्रीट लाइट ठीक से जल रही थी लेकिन आज बंद है', 'streetlights'],
  ['सड़क अच्छे से बन गई थी, दोबारा टूट गई', 'roads'],
  ['রাস্তার আলো কাজ করছে কিন্তু বারবার নিভে যাচ্ছে', 'streetlights'],
  ['আবর্জনা সরানো হয়েছে কিন্তু আবার জমেছে', 'garbage'],
];

describe('resolved and working statements', () => {
  for (const [text, category] of STILL_A_COMPLAINT) {
    it(`still reports: ${text}`, () => assert.ok(offered(text).includes(category as never), offered(text).join()));
  }

  it('does not change the words it reads', () => {
    const text = 'House number 15: the light is not working';
    understandComplaint(text);
    assert.equal(text, 'House number 15: the light is not working');
  });
});
