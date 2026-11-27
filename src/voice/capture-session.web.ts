/**
 * One recording attempt in the browser: microphone audio (MediaRecorder), a real
 * input level meter, and the browser's own speech recognition. Audio and speech
 * are independent, so one can fail while the other keeps working.
 */
import type { SpeechLocale } from '@shared/complaint';

import { loudness } from './level';
import { speechRecognizerClass } from './speech-api.web';
import type { SpeechRecognizer } from './speech-api.web';
import { LEVEL_BARS, MAX_RECORDING_SECONDS } from './types';
import type { CaptureError, CaptureState, RecognitionError } from './types';

const RECOGNITION_ERRORS: Record<string, RecognitionError> = {
  network: 'network',
  'language-not-supported': 'language',
  'not-allowed': 'service',
  'service-not-allowed': 'service',
  'audio-capture': 'other',
};

const isAndroid = () => /android/i.test(navigator.userAgent);

/** Android gives the microphone to only one consumer, so recognition gets it. */
export const keepsAudio = () => !(isAndroid() && speechRecognizerClass());

function microphoneError(error: unknown): CaptureError {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone';
  return 'audio';
}

const join = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(' ');

export function createCaptureSession(
  locale: SpeechLocale,
  publish: (changes: Partial<CaptureState>) => void,
) {
  let closed = false;
  let stopping = false;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let audioContext: AudioContext | null = null;
  let recognition: SpeechRecognizer | null = null;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let recognitionEnded: () => void = () => {};
  let startedAt = 0;
  let quickEnds = 0;
  let committed = '';
  let current = '';
  let interim = '';
  let levels: number[] = [];
  const chunks: Blob[] = [];

  const emit = (changes: Partial<CaptureState>) => {
    if (!closed) publish(changes);
  };

  function release() {
    clearInterval(ticker);
    stream?.getTracks().forEach((track) => track.stop());
    void audioContext?.close().catch(() => {});
    stream = null;
    audioContext = null;
  }

  function fail(error: CaptureError) {
    emit({ status: 'error', error });
    cancel();
  }

  function beginClock(analyser: AnalyserNode | null) {
    if (startedAt) return;
    startedAt = Date.now();
    emit({ status: 'recording' });
    const samples = analyser ? new Uint8Array(analyser.fftSize) : null;
    ticker = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      if (analyser && samples) {
        analyser.getByteTimeDomainData(samples);
        const energy = samples.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0);
        const level = loudness(Math.sqrt(energy / samples.length));
        levels = [...levels, level].slice(-LEVEL_BARS);
      }
      emit({ elapsedSeconds, levels });
      if (elapsedSeconds >= MAX_RECORDING_SECONDS) void stop();
    }, 120);
  }

  function listen() {
    const Recognizer = speechRecognizerClass();
    if (!Recognizer || closed || stopping) return;
    const instance = new Recognizer();
    const began = Date.now();
    let fatal = false;
    instance.lang = locale;
    // Android Chrome repeats text in continuous mode; restarting avoids that.
    instance.continuous = !isAndroid();
    instance.interimResults = true;
    instance.onaudiostart = () => {
      if (!recorder) beginClock(null);
    };
    instance.onresult = ({ results }) => {
      const all = Array.from(results);
      current = join(...all.filter((r) => r.isFinal).map((r) => r[0]!.transcript));
      interim = join(...all.filter((r) => !r.isFinal).map((r) => r[0]!.transcript));
      quickEnds = 0;
      emit({ finalText: join(committed, current), interimText: interim });
    };
    instance.onerror = ({ error }) => {
      // Silence and our own abort are normal; the session simply restarts or ends.
      if (error === 'no-speech' || error === 'aborted') return;
      fatal = true;
      if (!recorder) return fail(error === 'not-allowed' ? 'permission' : 'audio');
      emit({ recognitionError: RECOGNITION_ERRORS[error] ?? 'other' });
    };
    instance.onend = () => {
      // Interim words were genuinely recognised, so they are kept, not dropped.
      committed = join(committed, current, interim);
      current = interim = '';
      emit({ finalText: committed, interimText: '' });
      // An ended recogniser never calls back again, so stop() must not wait for it.
      recognition = null;
      recognitionEnded();
      if (stopping || closed || fatal) return;
      // Browsers end recognition after a pause. Restart, but never in a tight loop.
      quickEnds = Date.now() - began < 1000 ? quickEnds + 1 : 0;
      if (quickEnds >= 3) emit({ recognitionError: 'other' });
      else listen();
    };
    try {
      recognition = instance;
      instance.start();
    } catch {
      recognition = null;
      emit({ recognitionError: 'service' });
    }
  }

  async function start() {
    const canRecord = Boolean(navigator.mediaDevices?.getUserMedia) && 'MediaRecorder' in window;
    if (!window.isSecureContext || !canRecord) return fail('unsupported');
    emit({ status: 'requesting' });
    if (!keepsAudio()) return listen();

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      return fail(microphoneError(error));
    }
    // The citizen may have left while the permission prompt was open.
    if (closed) return release();

    let analyser: AnalyserNode | null = null;
    try {
      audioContext = new AudioContext();
      void audioContext.resume().catch(() => {});
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      audioContext.createMediaStreamSource(stream).connect(analyser);
    } catch {
      analyser = null; // The meter is optional.
    }

    try {
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
      recorder.start(250);
    } catch {
      return fail('audio');
    }
    stream.getAudioTracks()[0]?.addEventListener('ended', () => void stop());
    beginClock(analyser);
    listen();
  }

  async function stop() {
    if (closed || stopping) return;
    stopping = true;
    clearInterval(ticker);
    emit({ status: 'finishing' });

    // Give the recogniser a moment to return its last words.
    if (recognition) {
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 3000);
        recognitionEnded = () => {
          clearTimeout(timeout);
          resolve();
        };
        recognition?.stop();
      });
    }

    let audioUrl: string | null = null;
    if (recorder && recorder.state !== 'inactive') {
      const active = recorder;
      await new Promise<void>((resolve) => {
        active.onstop = () => resolve();
        active.stop();
      });
    }
    if (chunks.length) {
      audioUrl = URL.createObjectURL(new Blob(chunks, { type: chunks[0]!.type }));
    }
    const transcript = join(committed, current, interim);
    emit({ status: 'done', result: { transcript, locale, audioUrl } });
    cancel();
  }

  function cancel() {
    if (closed) return;
    closed = true;
    recognition?.abort();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    release();
  }

  return { start, stop, cancel };
}
