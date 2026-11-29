/**
 * Words a recogniser may be asked to favour: the app's own civic terms in one language, and places
 * this person has confirmed. Hints change what is heard, so they are off unless a caller turns them
 * on, and they stay few.
 */
import type { SpeechLocale } from './complaint.ts';
import { CATEGORY_TERMS } from './lexicon.ts';

export const MAX_CIVIC_HINTS = 40;
export const MAX_PLACE_HINTS = 50;
const MAX_HINT_LENGTH = 40;

const SCRIPT: Record<SpeechLocale, RegExp> = {
  'en-IN': /^[A-Za-z .'-]+$/,
  'hi-IN': /^[ऀ-ॿ‌‍ .'-]+$/,
  'bn-IN': /^[ঀ-৿‌‍ .'-]+$/,
};

/** Romanised Hindi and Bengali in the keyword lists is for typed text, not for an English recogniser. */
const ROMANISED = new Set(
  ('gaddha gaddhe gadda gadde sadak tooti gorto bhanga rasta kachra kachre kooda koode kuda kude gandagi moyla abarjana ' +
    'badbu durgandha batti kharap andhera andhokar paani pani nahi jol porche bhar gaya naali nali naala nala nardama').split(' '),
);

const clean = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

function unique(list: string[], limit: number): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const item of list.map(clean)) {
    const key = item.toLowerCase();
    if (!item || item.length > MAX_HINT_LENGTH || seen.has(key)) continue;
    seen.add(key);
    kept.push(item);
    if (kept.length === limit) break;
  }
  return kept;
}

/** The names of problems (not weak words such as "road" or "water") in the recording's language. */
export function civicHints(locale: SpeechLocale): string[] {
  const terms = Object.values(CATEGORY_TERMS)
    .flat()
    .filter((group) => group.weight >= 3)
    .flatMap((group) => group.terms)
    .filter((term) => SCRIPT[locale].test(term))
    .filter((term) => locale !== 'en-IN' || !term.split(' ').some((word) => ROMANISED.has(word)));
  return unique(terms, MAX_CIVIC_HINTS);
}

/**
 * `places` are landmarks or localities the person typed or confirmed, newest first. Anything with a
 * number is left out: a hint must never pull a house or ward number towards an earlier one.
 */
export function speechHints(locale: SpeechLocale, places: string[] = []): string[] {
  const names = unique(places.filter((place) => !/\p{N}/u.test(place)), MAX_PLACE_HINTS);
  return unique([...names, ...civicHints(locale)], MAX_PLACE_HINTS + MAX_CIVIC_HINTS);
}
