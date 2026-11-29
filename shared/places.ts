/**
 * "Did you mean …?" for place names, by comparing how names sound across Bengali, Devanagari and
 * Latin letters. It only proposes names from a list it is given. It never changes the transcript:
 * the caller shows a suggestion and the person decides.
 */

export interface KnownPlace {
  name: string;
  /** Where the person confirmed this place before, if they did. */
  position?: { latitude: number; longitude: number };
}

export interface PlaceSuggestion {
  name: string;
  /** The exact text of the transcript that sounds like the name, and where it starts. */
  heard: string;
  at: number;
  /** The name with any case ending the heard words carried ("…নগরের"). */
  replacement: string;
  /** 0-1; how alike the two sound. Not a probability. */
  score: number;
}

/** Consonant sound classes. Upper case marks consonants; lower case marks vowels. */
const INDIC: Record<string, string> = {};
const add = (sound: string, letters: string) => {
  for (const letter of letters) INDIC[letter] = sound;
};
// Devanagari
add('K', 'कख'); add('G', 'गघ'); add('N', 'ङञणनंँ'); add('C', 'चछ'); add('J', 'जझ'); add('T', 'टठतथ');
add('D', 'डढदध'); add('P', 'पफ'); add('B', 'बभव'); add('M', 'म'); add('Y', 'य'); add('R', 'रऋृ');
add('L', 'लळ'); add('S', 'शषस'); add('H', 'हः');
add('a', 'अआाॅऑॉ'); add('i', 'इईिी'); add('u', 'उऊुू'); add('e', 'एऐेैॆ'); add('o', 'ओऔोौ');
// Bengali
add('K', 'কখ'); add('G', 'গঘ'); add('N', 'ঙঞণনংঁ'); add('C', 'চছ'); add('J', 'জঝয'); add('T', 'টঠতথৎ');
add('D', 'ডঢদধ'); add('P', 'পফ'); add('B', 'বভ'); add('M', 'ম'); add('R', 'রৰঋৃ'); add('L', 'ল');
add('S', 'শষস'); add('H', 'হঃ');
add('a', 'অআা'); add('i', 'ইঈিী'); add('u', 'উঊুূ'); add('e', 'এঐেৈ'); add('o', 'ওঔোৌ');

const LATIN: [RegExp, string][] = [
  [/x/g, 'ks'], [/chh|ch/g, 'C'], [/sh/g, 'S'], [/ck/g, 'K'], [/kh|k|q|c/g, 'K'], [/gh|g/g, 'G'],
  [/jh|j|z/g, 'J'], [/th|t/g, 'T'], [/dh|d/g, 'D'], [/ph|p|f/g, 'P'], [/bh|b|v|w/g, 'B'],
  [/m/g, 'M'], [/n/g, 'N'], [/r/g, 'R'], [/l/g, 'L'], [/s/g, 'S'], [/h/g, 'H'], [/y/g, 'Y'],
  [/ee/g, 'i'], [/oo/g, 'u'],
];

export function soundKey(text: string): string {
  let rest = text.normalize('NFD').toLowerCase();
  // A dot below changes the sound: ড় ढ़ are r-like, য় is a glide.
  rest = rest.replace(/[ডঢ]়|[डढ]़/g, 'r').replace(/য়/g, 'y').replace(/[़়]/g, '');
  // Joined "ya" after a consonant colours the vowel only: শ্যাম, ব্যারাক.
  rest = rest.replace(/্য/g, '').normalize('NFC');
  let latin = '';
  let key = '';
  const flush = () => {
    let part = latin;
    // A silent final e: "pore" sounds like পুর.
    part = part.replace(/([^aeiou])e$/, '$1');
    for (const [pattern, sound] of LATIN) part = part.replace(pattern, sound);
    key += part.replace(/[^A-Za-z]/g, '');
    latin = '';
  };
  for (const letter of rest) {
    if (/[a-z]/.test(letter)) latin += letter;
    else {
      flush();
      key += INDIC[letter] ?? (letter === 'r' || letter === 'y' ? letter : '');
      if (/\p{N}/u.test(letter)) key += letter;
    }
  }
  flush();
  // Doubled sounds and glides are not reliable.
  return key.replace(/Y/g, '').replace(/(.)\1+/g, '$1');
}

const isVowel = (sound: string) => 'aeiou'.includes(sound);
/** Pairs that recognisers and speakers often exchange. */
const CLOSE = new Set(['KG', 'TD', 'PB', 'CJ', 'CS', 'JS', 'NM', 'RL', 'RD']);
const VOWEL_COST = 0.25;

function substitute(a: string, b: string): number {
  if (a === b) return 0;
  if (isVowel(a) && isVowel(b)) return VOWEL_COST;
  if (isVowel(a) || isVowel(b)) return 1;
  return CLOSE.has(a + b) || CLOSE.has(b + a) ? 0.5 : 1;
}
const drop = (sound: string) => (isVowel(sound) ? VOWEL_COST : 1);
const weight = (key: string) => {
  let sum = 0;
  for (const sound of key) sum += isVowel(sound) ? VOWEL_COST : 1;
  return sum;
};

/** 1 for the same sound, falling with each differing consonant; vowels weigh little. */
export function likeness(a: string, b: string): number {
  if (!a || !b) return 0;
  let row = [0];
  for (const y of b) row.push(row[row.length - 1]! + drop(y));
  for (const x of a) {
    const next = [row[0]! + drop(x)];
    [...b].forEach((y, j) => {
      next.push(Math.min(row[j + 1]! + drop(x), next[j]! + drop(y), row[j]! + substitute(x, y)));
    });
    row = next;
  }
  return Math.max(0, 1 - row[b.length]! / Math.max(weight(a), weight(b)));
}

/** Case endings a Bengali or Hindi sentence adds after a name. */
const ENDINGS = /(?<=[ঀ-৿]{3})(?:ের|এর|ে|তে|য়)$/;

const metres = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const x = (b.longitude - a.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return 111_320 * Math.hypot(x, b.latitude - a.latitude);
};

/** Chosen on development names for no wrong offers, at some cost in names found. */
export const SUGGESTION_THRESHOLD = 0.8;
/** Work is bounded however long the text or the list is. */
const MAX_WORDS = 250;
const MAX_PLACES = 100;

/**
 * Listed names that sound like some words of the transcript but are not written there. Position only
 * orders names that sound about equally alike; it never makes a name appear.
 */
export function suggestPlaces(
  transcript: string,
  places: KnownPlace[],
  {
    threshold = SUGGESTION_THRESHOLD,
    limit = 3,
    near,
  }: { threshold?: number; limit?: number; near?: { latitude: number; longitude: number } } = {},
): PlaceSuggestion[] {
  const spoken = [...transcript.matchAll(/[^\s,.;:!?()।॥]+/g)].slice(0, MAX_WORDS);
  const words = spoken.map((match) => match[0]);
  const keys = new Map<string, { key: string; weight: number }>();
  const heardAs = (text: string) => {
    let entry = keys.get(text);
    if (!entry) {
      const key = soundKey(text.slice(0, 80));
      keys.set(text, (entry = { key, weight: weight(key) }));
    }
    return entry;
  };
  const written = ` ${words.map((word) => word.toLowerCase().replace(ENDINGS, '')).join(' ')} `;
  const found: (PlaceSuggestion & { distance: number; span: [number, number] })[] = [];
  const present: [number, number][] = [];

  for (const place of places.slice(0, MAX_PLACES)) {
    const target = soundKey(place.name);
    const targetWeight = weight(target);
    if (target.replace(/[aeiou]/g, '').length < 3) continue;
    const size = place.name.trim().split(/\s+/).length;
    const own = place.name.toLowerCase();
    let best: { score: number; start: number; end: number } | null = null;
    for (let length = Math.max(1, size - 1); length <= size + 1; length += 1) {
      for (let start = 0; start + length <= words.length; start += 1) {
        const span = words.slice(start, start + length);
        span[span.length - 1] = span[span.length - 1]!.replace(ENDINGS, '');
        const text = span.join(' ').toLowerCase();
        // The name is already there: nothing to suggest for these words.
        if (text === own || text.replace(/ /g, '') === own.replace(/ /g, '')) {
          present.push([start, start + length]);
          best = null;
          start = words.length;
          length = size + 2;
          break;
        }
        const said = heardAs(text);
        // Two sounds this different in length cannot reach the threshold.
        const gap = Math.abs(said.weight - targetWeight);
        if (gap > (1 - threshold) * Math.max(said.weight, targetWeight)) continue;
        const score = likeness(said.key, target);
        if (score >= threshold && (!best || score > best.score)) best = { score, start, end: start + length };
      }
    }
    if (best && !written.includes(` ${own} `)) {
      const first = spoken[best.start]!.index;
      const last = spoken[best.end - 1]!;
      const ending = last[0].match(ENDINGS)?.[0] ?? '';
      found.push({
        name: place.name,
        heard: transcript.slice(first, last.index + last[0].length),
        at: first,
        replacement: place.name + ending,
        score: Math.round(best.score * 100) / 100,
        distance: near && place.position ? metres(near, place.position) : Number.POSITIVE_INFINITY,
        span: [best.start, best.end],
      });
    }
  }
  return found
    .filter((item) => !present.some(([start, end]) => item.span[0] < end && start < item.span[1]))
    .sort((a, b) => (Math.abs(a.score - b.score) > 0.05 ? b.score - a.score : a.distance - b.distance || b.score - a.score))
    .slice(0, limit)
    .map(({ name, heard, at, replacement, score }) => ({ name, heard, at, replacement, score }));
}

/** The transcript with one accepted suggestion applied. Nothing else changes. */
export function applySuggestion(transcript: string, { at, heard, replacement }: PlaceSuggestion): string {
  if (transcript.slice(at, at + heard.length) !== heard) return transcript;
  return transcript.slice(0, at) + replacement + transcript.slice(at + heard.length);
}

/** Names the person confirmed before: short parts of landmarks and addresses, without numbers. */
export function confirmedPlaces(
  reports: { location: { landmark: string; addressText: string; coordinates: { latitude: number; longitude: number } | null } }[],
): KnownPlace[] {
  const known = new Map<string, KnownPlace>();
  for (const { location } of reports) {
    for (const part of `${location.landmark}, ${location.addressText}`.split(/[,;·।|()\n]+/)) {
      const name = part.trim().replace(/\s+/g, ' ');
      if (!name || /\p{N}/u.test(name) || name.length > 40 || name.split(' ').length > 3) continue;
      if (!known.has(name.toLowerCase())) {
        known.set(name.toLowerCase(), { name, position: location.coordinates ?? undefined });
      }
    }
  }
  return [...known.values()].slice(0, MAX_PLACES);
}
