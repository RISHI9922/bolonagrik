/**
 * Prewritten demonstration complaints. They are only ever used when the citizen
 * picks one, and the resulting ticket is stored with inputMethod "sample".
 */
import type { Category, Language } from './complaint.ts';

export const SAMPLES: { id: string; language: Language; category: Category; text: string }[] = [
  {
    id: 'en-roads',
    language: 'en',
    category: 'roads',
    text: 'There is a big pothole near City Hospital and it is dangerous for two-wheelers.',
  },
  {
    id: 'hi-garbage',
    language: 'hi',
    category: 'garbage',
    text: 'सरकारी स्कूल के पास तीन दिन से कचरे का ढेर पड़ा है, बहुत बदबू आ रही है।',
  },
  {
    id: 'bn-lights',
    language: 'bn',
    category: 'streetlights',
    text: 'রেল স্টেশনের কাছে দুটো স্ট্রিট লাইট এক সপ্তাহ ধরে জ্বলছে না।',
  },
];
