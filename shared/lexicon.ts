import type { Category } from './complaint.ts';

/**
 * Keyword lists for the rule-based suggester, covering English, Hindi
 * (Devanagari and romanised) and Bengali (Bengali script and romanised).
 *
 * Terms match complete words only, so every plural or inflected form that should
 * count is listed. (Bengali case endings are the one exception, see below.)
 *
 * weight 3 or 4 = names the problem itself, 1 = only hints at it.
 * problem: true = the word describes a fault, so "no <word>" means all is well.
 * Without it the word names a service or object, and "no street light" or
 * "no water" is itself a complaint.
 */
export type WeightedTerms = { weight: number; problem?: boolean; terms: string[] }[];

export const CATEGORY_TERMS: Record<Exclude<Category, 'other'>, WeightedTerms> = {
  roads: [
    {
      weight: 3,
      problem: true,
      terms: [
        'pothole', 'potholes', 'pot hole', 'pot holes', 'broken road', 'broken roads',
        'damaged road', 'damaged roads', 'road is broken', 'road damaged', 'road is damaged',
        'gaddha', 'gaddhe', 'gadda', 'gadde', 'sadak tooti', 'tooti sadak', 'gorto', 'bhanga rasta',
        'गड्ढा', 'गड्ढे', 'गड्ढों', 'गड्डा', 'गड्डे', 'गड्डों', 'पॉटहोल', 'पॉटहोल्स', 'पोटहोल',
        'टूटी सड़क', 'सड़क टूटी', 'सड़कें टूटी',
        'গর্ত', 'পটহোল', 'ভাঙা রাস্তা', 'রাস্তা ভাঙা', 'রাস্তা ভেঙে',
      ],
    },
    {
      weight: 1,
      terms: [
        'road', 'roads', 'footpath', 'footpaths', 'pavement', 'pavements', 'sadak', 'rasta',
        'सड़क', 'सड़कें', 'सड़कों', 'रास्ता', 'रास्ते', 'रास्तों', 'फुटपाथ',
        'রাস্তা', 'ফুটপাত',
      ],
    },
  ],
  garbage: [
    {
      weight: 3,
      problem: true,
      terms: [
        'garbage', 'trash', 'rubbish', 'litter', 'waste pile', 'waste piles',
        'kachra', 'kachre', 'kooda', 'koode', 'kuda', 'kude', 'gandagi', 'moyla', 'abarjana',
        'कचरा', 'कचरे', 'कूड़ा', 'कूड़े', 'गंदगी', 'আবর্জনা', 'ময়লা', 'জঞ্জাল',
      ],
    },
    { weight: 3, terms: ['dustbin', 'dustbins', 'कूड़ेदान', 'ডাস্টবিন'] },
    {
      weight: 1,
      problem: true,
      terms: [
        'smell', 'smells', 'stink', 'stinks', 'stinking', 'badbu', 'durgandha',
        'बदबू', 'দুর্গন্ধ',
      ],
    },
  ],
  streetlights: [
    {
      weight: 3,
      terms: [
        'streetlight', 'streetlights', 'street light', 'street lights', 'street lamp',
        'street lamps', 'streetlamp', 'streetlamps', 'lamp post', 'lamp posts',
        'batti band', 'light band', 'light kharap',
        'स्ट्रीट लाइट', 'स्ट्रीट लाइटें', 'स्ट्रीट लाइटों', 'स्ट्रीटलाइट', 'स्ट्रीटलाइटें',
        'बत्ती बंद', 'खंभे की लाइट',
        'রাস্তার আলো', 'রাস্তার বাতি', 'স্ট্রিট লাইট', 'ল্যাম্প পোস্ট', 'বাতি জ্বলছে না',
      ],
    },
    {
      weight: 1,
      problem: true,
      terms: ['dark', 'andhera', 'andhokar', 'अंधेरा', 'अंधेरे', 'অন্ধকার'],
    },
  ],
  water: [
    {
      weight: 3,
      problem: true,
      terms: [
        'water leak', 'water leaks', 'water leakage', 'leaking pipe', 'leaking pipes',
        'pipe leak', 'pipe leaks', 'pipe burst', 'burst pipe', 'burst pipes', 'paani leak',
        'jol porche', 'पाइप लीक', 'पाइप फट', 'पाइप फटा', 'पाइप फटी', 'पाइप टूटा',
        'জল পড়ছে', 'পাইপ ফেটে', 'পাইপ ফেটেছে', 'পাইপ ফাটা',
      ],
    },
    {
      weight: 3,
      terms: [
        'pipeline', 'pipelines', 'no water', 'water supply', 'drinking water',
        'paani nahi', 'pani nahi', 'पानी नहीं', 'पाइपलाइन', 'पानी की सप्लाई', 'नल', 'नलों',
        'জল নেই', 'পাইপলাইন', 'জল সরবরাহ', 'জলের কল', 'নলকূপ',
      ],
    },
    { weight: 1, problem: true, terms: ['leak', 'leaks', 'leaking', 'leakage'] },
    { weight: 1, terms: ['water', 'paani', 'pani', 'पानी', 'জল', 'পানি'] },
  ],
  drainage: [
    {
      weight: 4,
      problem: true,
      terms: [
        'waterlogging', 'water logging', 'waterlogged', 'water logged', 'water is logging',
        'pani bhar gaya', 'paani bhar gaya',
        'जलभराव', 'जल भराव', 'पानी भर गया', 'पानी भर जाता', 'पानी भरा है', 'पानी भरा हुआ',
        'पानी जमा',
        'জল জমে', 'জল জমেছে', 'জল জমছে', 'জল জমা', 'পানি জমে', 'পানি জমেছে', 'জলাবদ্ধতা',
      ],
    },
    {
      weight: 4,
      terms: [
        'drain', 'drains', 'drainage', 'sewer', 'sewers', 'sewage', 'gutter', 'gutters',
        'manhole', 'manholes', 'naali', 'nali', 'naala', 'nala', 'nardama',
        'नाली', 'नालियाँ', 'नालियां', 'नालियों', 'नाला', 'नाले', 'नालों', 'सीवर', 'गटर',
        'मैनहोल', 'নর্দমা', 'ড্রেন', 'ম্যানহোল',
      ],
    },
    {
      weight: 1,
      problem: true,
      terms: ['overflow', 'overflows', 'overflowing', 'blocked', 'choked', 'clogged', 'जाम', 'উপচে'],
    },
  ],
};

export const HIGH_SEVERITY_TERMS = [
  'accident', 'accidents', 'dangerous', 'danger', 'injured', 'injury', 'injuries', 'fire', 'fires',
  'electric shock', 'live wire', 'live wires', 'exposed wire', 'exposed wires', 'open manhole',
  'open manholes', 'flooded', 'flooding', 'collapsed', 'emergency', 'fell down',
  'khatra', 'khatarnak', 'durghatna', 'chot', 'current lag', 'bipod', 'bipojjonok',
  'खतरा', 'खतरे', 'खतरनाक', 'दुर्घटना', 'दुर्घटनाएं', 'हादसा', 'हादसे', 'चोट', 'चोटें', 'करंट',
  'आग', 'खुला मैनहोल',
  'বিপদ', 'বিপজ্জনক', 'বিপদজনক', 'দুর্ঘটনা', 'আহত', 'শক', 'আগুন', 'খোলা ম্যানহোল',
];

/** "fire station" is a place, not a fire. */
export const HAZARD_EXCEPTIONS = [
  'fire station', 'fire brigade', 'fire department', 'fire service', 'fire engine',
  'fire hydrant', 'fire exit',
];

export const LOW_SEVERITY_TERMS = [
  'small', 'minor', 'slight', 'chhota', 'chota', 'thoda', 'choto',
  'छोटा', 'छोटी', 'छोटे', 'थोड़ा', 'थोड़ी', 'ছোট', 'ছোটো', 'সামান্য',
];

/** Endings a Bengali noun may carry and still count as the listed term. */
export const BENGALI_SUFFIXES = [
  'ে', 'য়', 'র', 'ের', 'এর', 'তে', 'েতে', 'টা', 'টি', 'টার', 'টির', 'টায়', 'টাতে', 'টিতে',
  'গুলো', 'গুলি', 'গুলোর', 'গুলির', 'গুলোতে', 'ও', 'ই', 'েও', 'েই', 'রও', 'রই',
];

/* --- Negation ------------------------------------------------------------- */

/**
 * "no pothole", "without any accident". "कोई" and "কোনো" mean "any", not "no":
 * "कोई कचरा नहीं उठाता" is a complaint. They are fillers, never negators.
 */
export const NEGATORS_BEFORE = ['no', 'not', 'never', 'without', 'बिना'];

/** "गड्ढा नहीं है", "বিপদ নেই". */
export const NEGATORS_AFTER = ['नहीं', 'नही', 'nahi', 'nahin', 'নেই', 'নাই', 'nei', 'nai'];

/** Words allowed between a negator and the problem it negates. */
export const NEGATION_FILLERS = [
  'a', 'an', 'any', 'the', 'such', 'more', 'big', 'large', 'major', 'serious', 'real', 'visible',
  'single', 'sign', 'signs', 'of', 'kind', 'risk', 'chance', 'danger', 'at', 'all', 'one', 'was', 'were',
  'got', 'भी', 'किसी', 'कोई', 'koi', 'কোনো',
];

/** Words that may close a sentence after a trailing negator. */
export const NEGATION_TAIL_WORDS = [
  'है', 'हैं', 'था', 'थी', 'थे', 'यहाँ', 'यहां', 'hai', 'hain', 'tha', 'yahan', 'এখানে', 'আর',
];

/** A negated word followed by one of these still describes a missing service. */
export const SERVICE_WORDS = [
  'collection', 'collector', 'pickup', 'pick', 'van', 'truck', 'bin', 'bins', 'disposal',
  'repair', 'repairs', 'गाड़ी', 'গাড়ি',
];

/** Negation and "all clear" never reach past these. */
export const CLAUSE_BREAK_WORDS = [
  'but', 'however', 'although', 'though', 'lekin', 'magar', 'kintu',
  'लेकिन', 'मगर', 'किंतु', 'परंतु', 'কিন্তু', 'তবে',
];

/** "no garbage has been collected" reports a problem that nobody dealt with. */
export const UNRESOLVED_WORDS = [
  'fixed', 'repaired', 'cleared', 'cleaned', 'removed', 'filled', 'collected', 'picked', 'lifted',
  'resolved', 'addressed',
];

/** "the road is fine": such a mention is not a complaint about the road. */
export const ALL_CLEAR_WORDS = [
  'fine', 'ok', 'okay', 'good', 'working', 'clean', 'normal', 'ठीक', 'सही', 'theek', 'thik',
  'ঠিক', 'ভালো',
];
export const ALL_CLEAR_COPULAS = ['is', 'are', 'looks', 'seems', 'बिल्कुल', 'বেশ'];
export const ALL_CLEAR_ENDINGS = [
  'here', 'now', 'today', 'है', 'हैं', 'hai', 'hain', 'আছে', 'এখানে',
];

/* --- Landmarks ------------------------------------------------------------ */

/** Words that follow a landmark name, e.g. "mandir ke paas", "স্কুলের কাছে". */
export const LANDMARK_POSTPOSITIONS = [
  'ke paas', 'ke pass', 'ke saamne', 'ke samne', 'ke peeche', 'ke piche', 'ke bagal mein',
  'er kache', 'er samne', 'er pashe',
  'के पास', 'के सामने', 'के पीछे', 'के बगल में', 'के नज़दीक',
  'কাছে', 'সামনে', 'পাশে', 'পিছনে', 'পেছনে',
];

/** Walking backwards from a postposition stops at these words. */
export const LANDMARK_STOPWORDS = [
  'hai', 'hain', 'mein', 'me', 'aur', 'par', 'pe', 'ek', 'bada', 'there', 'is',
  'है', 'हैं', 'में', 'और', 'पर', 'पे', 'एक', 'बहुत',
  'আছে', 'এবং', 'আর', 'একটা', 'খুব',
];
