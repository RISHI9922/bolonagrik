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
        'রাস্তার লাইট', 'রাস্তার বাল্ব', 'লাইট পোস্ট',
        'सड़क की लाइट', 'सड़क की बत्ती', 'रास्ते की लाइट', 'लाइट पोस्ट', 'खंभे का बल्ब', 'खंभे की बत्ती',
        'road light', 'road lights', 'light post', 'light pole', 'pole light',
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
        'water leak', 'water leaks', 'water leakage', 'leaking pipe', 'leaking pipes', 'পাইপ লিক', 'পাইপ ফুটো',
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
        'मैनहोल', 'নর্দমা', 'নালা', 'ড্রেন', 'ম্যানহোল',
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
  // An uncovered manhole, and warnings that someone can be hurt.
  'manhole has no cover', 'manhole cover is missing', 'manhole without a cover', 'can fall',
  'may fall', 'get a shock', 'मैनहोल का ढक्कन नहीं', 'मैनहोल पर ढक्कन नहीं', 'गिर सकता', 'गिर सकती',
  'गिर सकते', 'करंट लग', 'ম্যানহোলের ঢাকনা নেই', 'পড়ে যেতে পারে', 'শক লাগতে',
];

/**
 * Electricity faults other than street lighting have no category of their own. A passing mention
 * of a road or of water must not claim such a report.
 */
export const ELECTRICITY_TERMS = [
  'electric wire', 'electric wires', 'electricity', 'power cut', 'no power', 'transformer',
  'bijli', 'बिजली का तार', 'बिजली के तार', 'बिजली नहीं', 'ट्रांसफार्मर', 'ট্রান্সফর্মার',
  'বিদ্যুৎ', 'বিদ্যুতের তার', 'ইলেকট্রিকের তার', 'কারেন্টের তার', 'কারেন্ট নেই',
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
  'fine', 'ok', 'okay', 'good', 'working', 'clean', 'normal', 'properly', 'ठीक', 'सही', 'theek',
  'thik', 'ঠিক', 'ঠিকমতো', 'ভালো',
];
export const ALL_CLEAR_COPULAS = [
  'is', 'are', 'looks', 'seems', 'coming', 'अब', 'बिल्कुल', 'এখন', 'বেশ',
];
export const ALL_CLEAR_ENDINGS = [
  'here', 'now', 'today', 'है', 'हैं', 'hai', 'hain', 'আছে', 'এখানে',
  // "ठीक से आ रहा है", "ঠিক জ্বলছে": working as it should.
  'से', 'आ', 'रहा', 'रही', 'जल', 'আসছে', 'জ্বলছে',
];

/* --- Resolved or working -------------------------------------------------- */

/** Saying that something works or has been dealt with: not a complaint about it. */
export const RESOLVED_PHRASES = [
  'has been fixed', 'have been fixed', 'is fixed', 'was fixed', 'been repaired', 'was repaired',
  'is repaired', 'been cleared', 'was cleared', 'been cleaned', 'was cleaned', 'been removed',
  'was removed', 'been restored', 'is restored', 'been filled', 'collected on time',
  'is working', 'are working', 'working fine', 'working well', 'working properly', 'working now',
  'working nicely', 'working normally', 'works fine', 'works well', 'works properly',
  'coming normally', 'coming properly',
  'काम कर रही', 'काम कर रहा', 'काम कर रहे', 'साफ कर दी', 'साफ कर दिया', 'साफ हो गई',
  'साफ हो गया', 'हटा दिया', 'हटा दी', 'भर दिए', 'भर दिया गया', 'अच्छे से बन', 'चालू हो गई',
  'चालू हो गया', 'ठीक हो गया', 'ठीक हो गई', 'ठीक कर दिया', 'ठीक कर दी', 'सामान्य रूप से आ',
  'ठीक से आ', 'ठीक से जल', 'अच्छी तरह जल', 'सही चल', 'समय पर उठाया', 'जल रही है', 'जल रहे हैं',
  'পরিষ্কার করা হয়েছে', 'সরানো হয়েছে', 'সারানো হয়েছে', 'ভরাট করা হয়েছে', 'মেরামত করা হয়েছে',
  'চালু হয়েছে', 'ঠিক হয়ে গেছে', 'কাজ করছে', 'ঠিকঠাক জ্বলছে', 'ভালোভাবে জ্বলছে', 'আলো জ্বলছে',
  'স্বাভাবিকভাবে আসছে', 'ঠিকমতো আসছে', 'ঠিকঠাক চলছে', 'তোলা হচ্ছে',
];

/** With any of these in the same part of the sentence, it is still a complaint or a request. */
export const RESOLVED_BLOCKERS = [
  'not', 'no', 'never', 'nothing', 'still', 'please', 'should', 'need', 'needs', 'must', 'when',
  'if', 'until', 'nahi', 'nahin', 'only', 'sometimes', 'rarely', 'during the day', 'all day',
  'सिर्फ', 'कभी', 'दिन में', 'जाए', 'जाएं', 'जाये', 'दें', 'दीजिए', 'হোক', 'যাক', 'শুধু', 'মাঝে মাঝে', 'দিনের বেলা', 'সারাদিন',
  'नहीं', 'नही', 'कृपया', 'चाहिए', 'करो', 'करें', 'कीजिए', 'कब', 'अब भी', 'अभी भी', 'तक',
  'না', 'নেই', 'নাই', 'হয়নি', 'করেনি', 'আসেনি', 'করুন', 'দয়া', 'কবে', 'এখনো', 'এখনও', 'যদি',
];

/** The problem has come back: nothing in the report counts as dealt with. */
export const RELAPSE_WORDS = [
  'again', 'dobara', 'phir', 'दोबारा', 'दुबारा', 'फिर', 'বারবার', 'আবার', 'ফের',
];

/** A new statement may begin here even without punctuation. */
export const JOINING_WORDS = ['and', 'so', 'और', 'আর', 'এবং'];

/**
 * "it is not the drain, it is the garbage": the first thing named is ruled out. English words come
 * before the term; Hindi and Bengali words end the clause after it.
 */
export const RULED_OUT_BEFORE = ['not the', 'not about', 'not a'];
export const RULED_OUT_AFTER = ['की नहीं', 'का नहीं', 'की बात नहीं', 'নয়'];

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
