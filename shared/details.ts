/**
 * House numbers, ward numbers, durations and counts that were actually said, so the person can be
 * asked to check them. Each result is an exact quote of the transcript. Nothing is converted,
 * stored separately or changed.
 */

export type DetailKind = 'house' | 'ward' | 'duration' | 'quantity';

export interface SpokenDetail {
  kind: DetailKind;
  /** The words exactly as they appear in the transcript. */
  text: string;
  /** Where the quote starts. */
  at: number;
}

/** Nukta marks are ignored for matching ("हफ़्ते" = "हफ्ते"), never in the quote. */
const plain = (text: string) => text.normalize('NFD').replace(/[़়]/g, '').normalize('NFC');

const ONES =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen';
const TENS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
const NUMBER = [
  '\\p{Nd}+(?:\\s?/\\s?\\p{Nd}+)?',
  `(?:${TENS})(?:[ -](?:${ONES}))?`,
  ONES,
  'एक|दो|तीन|चार|पाँच|पांच|छह|छः|सात|आठ|नौ|दस|ग्यारह|बारह|पंद्रह|बीस|तीस|पचास|सौ',
  'এক|দুই|দু|তিন|চার|পাঁচ|ছয়|ছ|সাত|আট|নয়|দশ|এগারো|বারো|পনেরো|সতেরো|বিশ|কুড়ি|তিরিশ|পঞ্চাশ',
].join('|');
/** A Bengali counter may follow: দুটো, তিনটে, ৫টা. */
const N = `(?:${NUMBER})(?:টে|টো|টা|টি)?`;
/** Ends a match on a whole word. */
const END = '(?![\\p{L}\\p{M}\\p{N}])';
const NO_EN = '(?:\\s(?:number|no\\.?))?';
const NO_HI = '(?:\\s(?:नंबर|नम्बर|न\\.|नं\\.?|संख्या))?';
const NO_BN = '(?:\\s(?:নম্বর|নং\\.?))';

const PERIOD_EN = '(?:days?|weeks?|months?|years?|hours?|nights?)';
const PERIOD_HI = '(?:दिनों|दिन|हफ्तों|हफ्ते|हफ़्ते|हफ्ता|सप्ताह|महीनों|महीने|महीना|साल|घंटे|घंटों|रात)';
const PERIOD_BN = '(?:দিন|সপ্তাহ|মাস|বছর|ঘণ্টা|ঘন্টা|রাত)';
const DAY_EN = '(?:yesterday|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|last (?:week|night|month|year)|morning|evening|noon|diwali|holi|puja)';
const DAY_HI = '(?:कल|आज|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|पिछले (?:हफ्ते|महीने|साल)|सुबह|शाम)';
const DAY_BN = '(?:কাল|গতকাল|আজ|পরশু|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার|রবিবার|গত (?:সপ্তাহ|মাস|বছর)|সকাল|বিকেল|সন্ধ্যা)';
const PART_HI = '(?:\\s(?:सुबह|शाम|रात|दोपहर))?';
const PART_BN = '(?:\\s(?:সকাল|বিকেল|সন্ধ্যা|রাত|দুপুর))?';

const THING_EN = '(?:potholes?|street ?lights?|street ?lamps?|lamp ?posts?|lights?|poles?|bins?|dustbins?|drains?|manholes?|pipes?|taps?|houses|families|people|children|trees?|swings?)';
const THING_HI = '(?:गड्ढे|गड्ढों|गड्ढा|स्ट्रीट लाइटें|स्ट्रीट लाइट|बत्तियां|लाइटें|लाइट|खंभे|कूड़ेदान|नालियां|नाली|मैनहोल|पाइप|नल|घर|परिवार|लोग|बच्चे|पेड़)';
const THING_BN = '(?:গর্ত|রাস্তার আলো|রাস্তার বাতি|স্ট্রিট লাইট|বাতি|আলো|খুঁটি|ডাস্টবিন|নর্দমা|ড্রেন|ম্যানহোল|পাইপ|কল|বাড়ি|পরিবার|লোক|বাচ্চা|গাছ)';

const PATTERNS: [DetailKind, string][] = [
  ['house', `(?:house|flat|plot|building|quarter)${NO_EN}\\s${N}${END}`],
  ['house', `(?:मकान|घर|फ्लैट|प्लॉट|क्वार्टर)${NO_HI}\\s${N}${END}`],
  ['house', `(?:বাড়ি|ফ্ল্যাট|প্লট|কোয়ার্টার)${NO_BN}?\\s${N}${END}`],
  ['house', `${N}${NO_BN}\\s(?:বাড়ি|ফ্ল্যাট|প্লট)(?:ে|র|তে)?`],
  ['ward', `ward${NO_EN}\\s${N}${END}`],
  ['ward', `वार्ड${NO_HI}\\s${N}${END}`],
  ['ward', `ওয়ার্ড${NO_BN}?\\s${N}${END}`],
  ['ward', `${N}${NO_BN}\\sওয়ার্ড`],
  ['duration', `(?:for\\s|since\\s|last\\s|past\\s)?(?:a|an|${N})\\s${PERIOD_EN}${END}`],
  ['duration', `since\\s${DAY_EN}(?:\\s(?:morning|evening|night|afternoon))?${END}`],
  ['duration', `${N}\\s${PERIOD_HI}(?:\\sसे)?${END}`],
  ['duration', `${DAY_HI}${PART_HI}\\sसे${END}`],
  ['duration', `${N}\\s${PERIOD_BN}(?:\\s(?:ধরে|থেকে))?`],
  ['duration', `${DAY_BN}${PART_BN}\\s(?:থেকে|ধরে)${END}`],
  ['quantity', `${N}\\s(?:big\\s|large\\s|small\\s|of the\\s)?${THING_EN}${END}`],
  ['quantity', `${N}\\s(?:बड़े\\s|छोटे\\s)?${THING_HI}${END}`],
  ['quantity', `${N}\\s(?:বড়\\s|ছোট\\s)?${THING_BN}`],
];

const COMPILED = PATTERNS.map(
  ([kind, source]) =>
    [kind, new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${plain(source)})`, 'giu')] as const,
);
const MAX_LENGTH = 2000;

export function spokenDetails(transcript: string): SpokenDetail[] {
  // Match on a simplified copy and remember where each of its characters came from.
  const original = transcript.slice(0, MAX_LENGTH);
  let simple = '';
  const from: number[] = [];
  for (let i = 0; i < original.length; i += 1) {
    const part = plain(original[i]!);
    for (let k = 0; k < part.length; k += 1) from.push(i);
    simple += part;
  }
  const found: { kind: DetailKind; start: number; end: number }[] = [];
  for (const [kind, pattern] of COMPILED) {
    for (const match of simple.matchAll(pattern)) {
      const start = from[match.index]!;
      let end = from[match.index + match[0].length - 1]! + 1;
      while (end < original.length && /[़়]/.test(original[end]!)) end += 1;
      // A house or ward number is not also a count.
      const taken = found.some((other) => start < other.end && other.start < end && (other.kind === kind || kind === 'quantity'));
      if (!taken) found.push({ kind, start, end });
    }
  }
  return found
    .sort((a, b) => a.start - b.start)
    .map(({ kind, start, end }) => ({ kind, text: original.slice(start, end), at: start }));
}
