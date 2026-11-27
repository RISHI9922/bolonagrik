/**
 * English and the 22 languages in the Eighth Schedule of the Constitution of
 * India. One entry per language; screens read this list instead of naming
 * languages themselves. Native names still need review by native speakers.
 */
import { LANGUAGES } from './complaint.ts';
import type { Language } from './complaint.ts';

export type Script =
  | 'Latin' | 'Devanagari' | 'Bengali' | 'Gujarati' | 'Gurmukhi' | 'Odia' | 'Tamil' | 'Telugu'
  | 'Kannada' | 'Malayalam' | 'Arabic' | 'Ol Chiki' | 'Meetei Mayek';

export interface LanguageEntry {
  code: string;
  nativeName: string;
  englishName: string;
  script: Script;
  direction: 'ltr' | 'rtl';
  /** The tag a speech recogniser would be asked for. Support depends on the device. */
  speechTag: string;
}

const entry = (
  code: string,
  nativeName: string,
  englishName: string,
  script: Script,
  direction: 'ltr' | 'rtl' = 'ltr',
): LanguageEntry => ({ code, nativeName, englishName, script, direction, speechTag: `${code}-IN` });

export const LANGUAGE_REGISTRY: LanguageEntry[] = [
  entry('en', 'English', 'English', 'Latin'),
  entry('hi', 'हिन्दी', 'Hindi', 'Devanagari'),
  entry('bn', 'বাংলা', 'Bengali', 'Bengali'),
  entry('as', 'অসমীয়া', 'Assamese', 'Bengali'),
  entry('brx', 'बड़ो', 'Bodo', 'Devanagari'),
  entry('doi', 'डोगरी', 'Dogri', 'Devanagari'),
  entry('gu', 'ગુજરાતી', 'Gujarati', 'Gujarati'),
  entry('kn', 'ಕನ್ನಡ', 'Kannada', 'Kannada'),
  entry('ks', 'کٲشُر', 'Kashmiri', 'Arabic', 'rtl'),
  entry('kok', 'कोंकणी', 'Konkani', 'Devanagari'),
  entry('mai', 'मैथिली', 'Maithili', 'Devanagari'),
  entry('ml', 'മലയാളം', 'Malayalam', 'Malayalam'),
  entry('mni', 'ꯃꯩꯇꯩꯂꯣꯟ', 'Manipuri', 'Meetei Mayek'),
  entry('mr', 'मराठी', 'Marathi', 'Devanagari'),
  entry('ne', 'नेपाली', 'Nepali', 'Devanagari'),
  entry('or', 'ଓଡ଼ିଆ', 'Odia', 'Odia'),
  entry('pa', 'ਪੰਜਾਬੀ', 'Punjabi', 'Gurmukhi'),
  entry('sa', 'संस्कृतम्', 'Sanskrit', 'Devanagari'),
  entry('sat', 'ᱥᱟᱱᱛᱟᱲᱤ', 'Santali', 'Ol Chiki'),
  entry('sd', 'سنڌي', 'Sindhi', 'Arabic', 'rtl'),
  entry('ta', 'தமிழ்', 'Tamil', 'Tamil'),
  entry('te', 'తెలుగు', 'Telugu', 'Telugu'),
  entry('ur', 'اردو', 'Urdu', 'Arabic', 'rtl'),
];

/** A language is selectable only when the app ships its interface text. */
export const isAvailable = (code: string): code is Language =>
  (LANGUAGES as readonly string[]).includes(code);

export const AVAILABLE_LANGUAGES = LANGUAGE_REGISTRY.filter((item) => isAvailable(item.code));
export const PLANNED_LANGUAGES = LANGUAGE_REGISTRY.filter((item) => !isAvailable(item.code));

export const nativeName = (code: string): string =>
  LANGUAGE_REGISTRY.find((item) => item.code === code)?.nativeName ?? code;
