/**
 * The complaint being written. It survives a page refresh (session storage) so a
 * citizen does not lose their words. The audio recording stays in memory only.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';

import { PHOTO_LIMITS } from '@shared/attachment';
import type { Attachment } from '@shared/attachment';

import type {
  Category,
  ComplaintLocation,
  Evidence,
  InputMethod,
  Severity,
  SpeechLocale,
  Coordinates,
} from '@shared/complaint';
import { understandComplaint } from '@shared/understanding';
import type { Suggestion } from '@shared/understanding';

import { savedPhotoNames } from '@/api/saved-photos';
import { deletePhotos, recoverPhoto, storedPhotos } from '@/platform/attachments';
import { storage } from '@/platform/storage';
import { createId } from '@/platform/id';

import { applyDetectedLocation } from './location-draft';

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
  /** Photos kept privately on the phone. */
  photos: Attachment[];
  /** The address last filled in from GPS, so that the person's own words are never overwritten. */
  detectedAddress: string | null;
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
  | { type: 'addPhoto'; photo: Attachment; replaces?: string }
  | { type: 'removePhoto'; id: string }
  | { type: 'position'; coordinates: Coordinates; address: string | null }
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
    photos: [],
    detectedAddress: null,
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
      // New words never discard photos already attached to the unsent report.
      return { ...startDraft(action.options), photos: draft?.photos ?? [] };
    case 'addPhoto': {
      // A photo may come first, before anything has been said or typed.
      const current = draft ?? startDraft({ inputMethod: 'typed' });
      const index = current.photos.findIndex((p) => p.id === action.replaces);
      const photos =
        index >= 0
          ? current.photos.map((p, i) => (i === index ? action.photo : p))
          : [...current.photos, action.photo].slice(0, PHOTO_LIMITS.count);
      return { ...current, photos };
    }
    case 'removePhoto':
      return draft && { ...draft, photos: draft.photos.filter((p) => p.id !== action.id) };
    case 'position':
      return draft && applyDetectedLocation(draft, action.coordinates, action.address);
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
    if (!saved) return null;
    const draft = JSON.parse(saved) as Draft;
    // A report left by the earlier app has no photos or detected address.
    return {
      ...draft,
      audioUrl: null,
      photos: draft.photos ?? [],
      detectedAddress: draft.detectedAddress ?? null,
    };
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
  addPhoto: (photo: Attachment, replaces?: string) => void;
  removePhoto: (id: string) => void;
  /** A position read from the phone. Safe to call after the person has typed meanwhile. */
  setPosition: (coordinates: Coordinates, address: string | null) => void;
  /** Throws the unsent report away, including its photos. */
  discard: () => void;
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

  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  /** Removes private files that neither a saved complaint nor the unsent report refers to. */
  const tidy = useCallback(async (names: string[], keep: Attachment[]) => {
    try {
      const saved = await savedPhotoNames();
      deletePhotos(names, saved, keep.map((p) => p.fileName));
    } catch (error) {
      // When in doubt, nothing is deleted.
      console.warn('Photo files were left in place.', error);
    }
  }, []);

  // Once at start-up: take back a photo that a restart interrupted, then clear away abandoned ones.
  useEffect(() => {
    void (async () => {
      const recovered = await recoverPhoto();
      const extra = recovered?.status === 'added' ? [recovered.attachment] : [];
      extra.forEach((photo) => dispatch({ type: 'addPhoto', photo }));
      await tidy(storedPhotos(), [...(latest.current?.photos ?? []), ...extra]);
    })().catch((error) => console.warn('Photo start-up check failed.', error));
  }, [tidy]);

  const addPhoto = useCallback(
    (photo: Attachment, replaces?: string) => {
      const old = latest.current?.photos.find((p) => p.id === replaces);
      dispatch({ type: 'addPhoto', photo, replaces });
      if (old) void tidy([old.fileName], [photo]);
    },
    [tidy],
  );
  const removePhoto = useCallback(
    (id: string) => {
      const photos = latest.current?.photos ?? [];
      const old = photos.find((p) => p.id === id);
      dispatch({ type: 'removePhoto', id });
      if (old) void tidy([old.fileName], photos.filter((p) => p.id !== id));
    },
    [tidy],
  );
  const setPosition = useCallback(
    (coordinates: Coordinates, address: string | null) =>
      dispatch({ type: 'position', coordinates, address }),
    [],
  );
  const discard = useCallback(() => {
    const names = latest.current?.photos.map((p) => p.fileName) ?? [];
    dispatch({ type: 'clear' });
    if (names.length) void tidy(names, []);
  }, [tidy]);

  const value = useMemo(
    () => ({ draft, start, confirm, update, clear, addPhoto, removePhoto, setPosition, discard }),
    [draft, start, confirm, update, clear, addPhoto, removePhoto, setPosition, discard],
  );
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft(): DraftApi {
  const value = useContext(DraftContext);
  if (!value) throw new Error('useDraft needs DraftProvider.');
  return value;
}
