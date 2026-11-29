import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { SPEECH_LOCALES } from '@shared/complaint';
import type { Language, SpeechLocale } from '@shared/complaint';
import { isAvailable } from '@shared/languages';

import { STRINGS } from '@/i18n/strings';
import type { StringKey } from '@/i18n/strings';
import { storage } from '@/platform/storage';

export type Translate = (key: StringKey, values?: Record<string, string | number>) => string;

interface Preferences {
  /** Language of the interface. */
  language: Language;
  setLanguage: (language: Language) => void;
  /**
   * Language speech is recognised in. Kept apart from the interface language so
   * it can get its own setting; until then it follows it, and screens say so.
   */
  speechLocale: SpeechLocale;
  /** False until the citizen has passed the first-launch language choice. */
  welcomed: boolean;
  finishWelcome: () => void;
  /** Test setting: ask the phone's recogniser to favour civic words. */
  speechHints: boolean;
  toggleSpeechHints: () => void;
  t: Translate;
}

const PreferencesContext = createContext<Preferences | null>(null);
const LANGUAGE_KEY = 'bolonagrik.language';
const WELCOMED_KEY = 'bolonagrik.welcomed';
const HINTS_KEY = 'bolonagrik.speechHints';

function storedLanguage(): Language {
  const saved = storage.persistent.get(LANGUAGE_KEY) ?? '';
  return isAvailable(saved) ? saved : 'en';
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(storedLanguage);
  const [welcomed, setWelcomed] = useState(() => storage.persistent.get(WELCOMED_KEY) === '1');

  useEffect(() => {
    storage.persistent.set(LANGUAGE_KEY, language);
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  }, [language]);

  // Off unless switched on: hints change what a recogniser hears.
  const [speechHints, setSpeechHints] = useState(() => storage.persistent.get(HINTS_KEY) === '1');
  const toggleSpeechHints = useCallback(() => {
    setSpeechHints((on) => {
      storage.persistent.set(HINTS_KEY, on ? '0' : '1');
      return !on;
    });
  }, []);

  const finishWelcome = useCallback(() => {
    storage.persistent.set(WELCOMED_KEY, '1');
    setWelcomed(true);
  }, []);

  const t = useCallback<Translate>(
    (key, values) =>
      STRINGS[language][key].replace(/\{(\w+)\}/g, (_, name) => String(values?.[name] ?? '')),
    [language],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      speechLocale: SPEECH_LOCALES[language],
      welcomed,
      finishWelcome,
      speechHints,
      toggleSpeechHints,
      t,
    }),
    [language, welcomed, finishWelcome, speechHints, toggleSpeechHints, t],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): Preferences {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences needs PreferencesProvider.');
  return value;
}
