/** Contract between the recording screen and a platform's audio and speech engines. */
import type { SpeechLocale } from '@shared/complaint';

export const MAX_RECORDING_SECONDS = 90;
export const LEVEL_BARS = 24;

export type CaptureStatus = 'idle' | 'requesting' | 'recording' | 'finishing' | 'done' | 'error';
/** Failures that prevent any recording. */
export type CaptureError = 'permission' | 'no-microphone' | 'unsupported' | 'audio';
/** Failures of speech-to-text only; audio recording may still be working. */
export type RecognitionError = 'network' | 'language' | 'service' | 'other';

export interface CaptureResult {
  /** Words returned by the recogniser. Empty when it returned nothing. */
  transcript: string;
  locale: SpeechLocale;
  /** Local object URL for playback, or null when audio was not kept. */
  audioUrl: string | null;
}

export interface CaptureState {
  status: CaptureStatus;
  elapsedSeconds: number;
  /** Recent measured input levels (0-1), oldest first. Empty if not measurable. */
  levels: number[];
  finalText: string;
  interimText: string;
  error: CaptureError | null;
  recognitionError: RecognitionError | null;
  result: CaptureResult | null;
}

export interface VoiceCapture extends CaptureState {
  recognitionSupported: boolean;
  /** False where audio capture is skipped to leave the microphone to recognition. */
  keepsAudio: boolean;
  /** `hints` are words to favour, where the platform's recogniser accepts them. */
  start: (locale: SpeechLocale, hints?: string[]) => void;
  stop: () => void;
  cancel: () => void;
}

export const INITIAL_CAPTURE: CaptureState = {
  status: 'idle',
  elapsedSeconds: 0,
  levels: [],
  finalText: '',
  interimText: '',
  error: null,
  recognitionError: null,
  result: null,
};
