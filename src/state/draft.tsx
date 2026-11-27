/**
 * The complaint being written. It survives a page refresh (session storage) so a
 * citizen does not lose their words. The audio recording stays in memory only.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';

import type {
  Category,
  ComplaintLocation,
  Evidence,
  InputMethod,
  Severity,
  SpeechLocale,
} from '@shared/complaint';
import { understandComplaint } from '@shared/understanding';
import type { Suggestion } from '@shared/understanding';

import { storage } from '@/platform/storage';
import { createId } from '@/platform/id';

export interface Draft {
  clientRequestId: string;
  inputMethod: InputMethod;
  recognitionLocale: SpeechLocale | null;
  /** Exactly what the recogniser (or sample) produced. Never edited. */
  originalTranscript: string | null;
  transcript: string;
  transcriptConfirmed: boolean;
  suggestion: Suggestion | null;
  /** The text the current suggestion was made from. */
  suggestedFrom: string | null;
  category: Category;
  severity: Severity;
  description: string;
  detailsConfirmed: boolean;
  location: ComplaintLocation;
  locationConfirmed: boolean;
  evidence: Evidence | null;
  audioUrl: string | null;
}

export interface StartOptions {
  inputMethod: InputMethod;
  originalTranscript?: string;
  recognitionLocale?: SpeechLocale | null;
  audioUrl?: string | null;
}

type Action =
  | { type: 'start'; options: StartOptions }
  | { type: 'confirmTranscript' }
  | { type: 'update'; changes: Partial<Draft> }
  | { type: 'clear' };

const emptyLocation: ComplaintLocation = { addressText: '', landmark: '', coordinates: null };

function startDraft({ inputMethod, originalTranscript, ...rest }: StartOptions): Draft {
  return {
    clientRequestId: createId(),
    inputMethod,
    originalTranscript: originalTranscript || null,
    recognitionLocale: rest.recognitionLocale ?? null,
    audioUrl: rest.audioUrl ?? null,
    transcript: originalTranscript ?? '',
    transcriptConfirmed: false,
    suggestion: null,
    suggestedFrom: null,
    category: 'other',
    severity: 'medium',
    description: '',
    detailsConfirmed: false,
    location: emptyLocation,
    locationConfirmed: false,
    evidence: null,
  };
}

/**
 * Applies suggestions when the citizen confirms new or edited text. Confirming
 * unchanged text keeps every correction they have already made.
 */
function confirmTranscript(draft: Draft): Draft {
  const transcript = draft.transcript.trim();
  if (draft.suggestedFrom === transcript) {
    return { ...draft, transcript, transcriptConfirmed: true };
  }
  const suggestion = understandComplaint(transcript);
  // A landmark the citizen typed themselves outranks a new suggestion.
  const typed = draft.location.landmark !== (draft.suggestion?.landmark ?? '');
  const landmark = typed ? draft.location.landmark : suggestion.landmark;
  return {
    ...draft,
    transcript,
    transcriptConfirmed: true,
    suggestion,
    suggestedFrom: transcript,
    category: suggestion.category,
    severity: suggestion.severity,
    description: transcript,
    detailsConfirmed: false,
    location: { ...draft.location, landmark },
    locationConfirmed: false,
  };
}

function reducer(draft: Draft | null, action: Action): Draft | null {
  switch (action.type) {
    case 'start':
      return startDraft(action.options);
    case 'clear':
      return null;
    case 'confirmTranscript':
      return draft && confirmTranscript(draft);
    case 'update':
      return draft && { ...draft, ...action.changes };
  }
}

const KEY = 'bolonagrik.draft';

function restore(): Draft | null {
  try {
    const saved = storage.session.get(KEY);
    return saved ? { ...(JSON.parse(saved) as Draft), audioUrl: null } : null;
  } catch {
    return null;
  }
}

interface DraftApi {
  draft: Draft | null;
  start: (options: StartOptions) => void;
  confirm: () => void;
  update: (changes: Partial<Draft>) => void;
  clear: () => void;
}

const DraftContext = createContext<DraftApi | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, dispatch] = useReducer(reducer, null, restore);

  useEffect(() => {
    if (!draft) return storage.session.remove(KEY);
    // A photo can exceed the storage quota, so it is not persisted either.
    storage.session.set(KEY, JSON.stringify({ ...draft, audioUrl: null, evidence: null }));
  }, [draft]);

  const start = useCallback((options: StartOptions) => dispatch({ type: 'start', options }), []);
  const confirm = useCallback(() => dispatch({ type: 'confirmTranscript' }), []);
  const update = useCallback((changes: Partial<Draft>) => dispatch({ type: 'update', changes }), []);
  const clear = useCallback(() => dispatch({ type: 'clear' }), []);

  const value = useMemo(
    () => ({ draft, start, confirm, update, clear }),
    [draft, start, confirm, update, clear],
  );
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft(): DraftApi {
  const value = useContext(DraftContext);
  if (!value) throw new Error('useDraft needs DraftProvider.');
  return value;
}
