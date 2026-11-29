/**
 * One spoken complaint on Android, driven by the phone's speech recogniser.
 * This file has no React Native imports so it can be tested with a fake engine.
 */
import type { SpeechLocale } from '@shared/complaint';

import type { CaptureError, CaptureState, RecognitionError } from './types.ts';
import { LEVEL_BARS, MAX_RECORDING_SECONDS } from './types.ts';

export interface EngineEvents {
  /** The recogniser is ready and the microphone is open. */
  start: null;
  result: { isFinal: boolean; results: { transcript: string }[] };
  /** A segment ended and the recogniser had nothing to report for it. */
  nomatch: null;
  error: { error: string };
  end: null;
  /** Input loudness, roughly -2 (silent) to 10. */
  volumechange: { value: number };
}

export interface EngineOptions {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  volumeChangeEventOptions: { enabled: boolean; intervalMillis: number };
  /** Words to favour (Android 13 and newer; the phone's service may ignore them). */
  contextualStrings?: string[];
}

export interface SpeechEngine {
  isAvailable(): boolean;
  /** Resolves true when the microphone may be used. */
  requestPermission(): Promise<boolean>;
  start(options: EngineOptions): void;
  stop(): void;
  abort(): void;
  /** Returns a function that removes the listener. */
  on<K extends keyof EngineEvents>(name: K, listener: (event: EngineEvents[K]) => void): () => void;
}

/** Silence and our own abort are normal; the session restarts or ends. */
const QUIET_ERRORS = new Set(['no-speech', 'speech-timeout', 'aborted']);
/** Momentary service states: worth another attempt, within the restart limit. */
const TRANSIENT_ERRORS = new Set(['busy', 'client']);
const DEVICE_ERRORS: Record<string, CaptureError> = {
  'not-allowed': 'permission',
  'audio-capture': 'audio',
};
const SPEECH_ERRORS: Record<string, RecognitionError> = {
  network: 'network',
  'language-not-supported': 'language',
  'service-not-allowed': 'service',
};

/** After Stop: how long to wait for the recogniser when every word heard is already final. */
const FINISH_TIMEOUT_MS = 3000;
/** The longer limit used while words may still be on their way. */
const PENDING_FINISH_TIMEOUT_MS = 6000;
/** A speech service that says nothing at all for this long is not coming. */
const START_TIMEOUT_MS = 10_000;

const join = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(' ');

export function createAndroidSession(
  engine: SpeechEngine,
  { locale, continuous, hints }: { locale: SpeechLocale; continuous: boolean; hints?: string[] },
  publish: (changes: Partial<CaptureState>) => void,
) {
  let closed = false;
  let stopping = false;
  let committed = '';
  let interim = '';
  let levels: number[] = [];
  let startedAt = 0;
  let beganAt = 0;
  let quickEnds = 0;
  /** True once this attempt has sent an event of its own. */
  let live = false;
  let listened = false;
  let deviceError: CaptureError | null = null;
  let speechError: RecognitionError | null = null;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let finishTimer: ReturnType<typeof setTimeout> | undefined;
  let lastTimer: ReturnType<typeof setTimeout> | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  const removers: (() => void)[] = [];

  const emit = (changes: Partial<CaptureState>) => {
    if (!closed) publish(changes);
  };

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(ticker);
    clearTimeout(finishTimer);
    clearTimeout(lastTimer);
    clearTimeout(startTimer);
    removers.splice(0).forEach((remove) => remove());
    if (listened) engine.abort();
  }

  function fail(error: CaptureError) {
    emit({ status: 'error', error });
    close();
  }

  /** Moves unfinished words into the transcript, once. */
  function keepInterim() {
    committed = join(committed, interim);
    interim = '';
  }

  /** Ends the session, keeping every word that was recognised. */
  function finish() {
    const transcript = join(committed, interim);
    // With no words, a microphone failure is an error rather than an empty result.
    if (!transcript && deviceError) return fail(deviceError);
    emit({
      status: 'done',
      recognitionError: speechError,
      finalText: transcript,
      interimText: '',
      result: { transcript, locale, audioUrl: null },
    });
    close();
  }

  function beginClock() {
    emit({ status: 'recording' });
    if (startedAt) return;
    startedAt = Date.now();
    ticker = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      emit({ elapsedSeconds });
      if (elapsedSeconds >= MAX_RECORDING_SECONDS) stop();
    }, 200);
  }

  function listen() {
    beganAt = Date.now();
    live = false;
    listened = true;
    clearTimeout(startTimer);
    startTimer = setTimeout(() => {
      // Without this the screen would wait for ever. Words already heard are kept.
      if (live || stopping) return;
      speechError = 'service';
      finish();
    }, START_TIMEOUT_MS);
    try {
      engine.start({
        lang: locale,
        continuous,
        interimResults: true,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
        ...(hints?.length ? { contextualStrings: hints } : {}),
      });
    } catch {
      speechError = 'service';
      finish();
    }
  }

  function subscribe() {
    removers.push(
      engine.on('start', () => {
        live = true;
        if (!stopping) beginClock();
      }),
      engine.on('result', ({ isFinal, results }) => {
        live = true;
        const words = results[0]?.transcript ?? '';
        if (!isFinal) interim = words;
        else if (words.trim()) {
          committed = join(committed, words);
          interim = '';
        } // An empty final must not erase what was already heard.
        else keepInterim();
        quickEnds = 0;
        emit({ finalText: committed, interimText: interim });
      }),
      engine.on('nomatch', () => {
        live = true;
        // The next partial result belongs to a new segment and would overwrite these words.
        keepInterim();
        emit({ finalText: committed, interimText: interim });
      }),
      engine.on('volumechange', ({ value }) => {
        levels = [...levels, Math.min(1, Math.max(0, value / 10))].slice(-LEVEL_BARS);
        emit({ levels });
      }),
      engine.on('error', ({ error }) => {
        // Aborting an earlier session can report late; that is not this attempt.
        if (error !== 'aborted') live = true;
        // After a stop request, errors must not discard words already heard.
        if (stopping || QUIET_ERRORS.has(error) || TRANSIENT_ERRORS.has(error)) return;
        deviceError = DEVICE_ERRORS[error] ?? null;
        if (!deviceError) speechError = SPEECH_ERRORS[error] ?? 'other';
      }),
      engine.on('end', () => {
        // An "end" with nothing before it belongs to a session already aborted.
        if (!live && !stopping) return;
        // Words heard but never marked final were still spoken, so they are kept.
        keepInterim();
        if (stopping || deviceError || speechError) return finish();
        emit({ finalText: committed, interimText: '' });
        // Recognition ends after a pause. Restart, but never in a tight loop.
        quickEnds = Date.now() - beganAt < 1000 ? quickEnds + 1 : 0;
        if (quickEnds >= 3) {
          speechError = 'other';
          return finish();
        }
        listen();
      }),
    );
  }

  async function start() {
    if (!engine.isAvailable()) return fail('unsupported');
    emit({ status: 'requesting' });
    let granted = false;
    try {
      granted = await engine.requestPermission();
    } catch {
      return fail('audio');
    }
    // The citizen may have left while the permission prompt was open.
    if (closed || stopping) return;
    if (!granted) return fail('permission');
    subscribe();
    listen();
  }

  function stop() {
    if (closed || stopping) return;
    stopping = true;
    clearInterval(ticker);
    emit({ status: 'finishing' });
    // The recogniser normally answers with its last words and then "end".
    finishTimer = setTimeout(() => {
      // Nothing final yet, or words still unfinished: a slow recogniser may still answer.
      if (committed && !interim) finish();
    }, FINISH_TIMEOUT_MS);
    lastTimer = setTimeout(finish, PENDING_FINISH_TIMEOUT_MS);
    engine.stop();
  }

  return { start, stop, cancel: close };
}
