/**
 * Android speech-to-text through expo-speech-recognition, which wraps the
 * phone's SpeechRecognizer. Audio is not saved. The phone's speech service may
 * send it to that provider's servers.
 */
import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { SpeechLocale } from '@shared/complaint';

import { createAndroidSession } from './android-session';
import type { SpeechEngine } from './android-session';
import { INITIAL_CAPTURE } from './types';
import type { CaptureState, VoiceCapture } from './types';

type NativeRecognizer = typeof ExpoSpeechRecognitionModule;

/** Null in a build without the native module, such as Expo Go. */
const native = requireOptionalNativeModule<NativeRecognizer>('ExpoSpeechRecognition');

/** Continuous (segmented) recognition needs Android 13 (API 33). */
const CONTINUOUS = Number(Platform.Version) >= 33;

const engine: SpeechEngine = {
  isAvailable: () => native?.isRecognitionAvailable() ?? false,
  requestPermission: async () => (await native!.requestPermissionsAsync()).granted,
  start: (options) => native!.start(options),
  stop: () => native?.stop(),
  abort: () => native?.abort(),
  on: (name, listener) => {
    const subscription = native!.addListener(name, listener as never);
    return () => subscription.remove();
  },
};

/** Development builds print what this phone supports, for device testing. */
function reportSupport(locale: SpeechLocale) {
  if (!__DEV__ || !native) return;
  console.log('[speech] requested', locale, 'services', native.getSpeechRecognitionServices());
  native.getSupportedLocales({}).then(
    (support) => console.log('[speech] supported locales', JSON.stringify(support)),
    (error) => console.log('[speech] locale list unavailable', String(error)),
  );
}

export function useVoiceCapture(): VoiceCapture {
  const [state, setState] = useState<CaptureState>(INITIAL_CAPTURE);
  const session = useRef<ReturnType<typeof createAndroidSession> | null>(null);
  const status = useRef(state.status);

  useEffect(() => {
    status.current = state.status;
  }, [state.status]);

  const start = useCallback((locale: SpeechLocale, hints?: string[]) => {
    session.current?.cancel();
    setState(INITIAL_CAPTURE);
    reportSupport(locale);
    session.current = createAndroidSession(
      engine,
      { locale, continuous: CONTINUOUS, hints },
      (changes) => setState((previous) => ({ ...previous, ...changes })),
    );
    void session.current.start();
  }, []);

  const stop = useCallback(() => session.current?.stop(), []);

  const cancel = useCallback(() => {
    session.current?.cancel();
    session.current = null;
    setState(INITIAL_CAPTURE);
  }, []);

  useEffect(() => {
    // Never listen while the app is out of sight. A permission dialog also
    // pauses the app, so only an active recording is stopped.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background' && status.current === 'recording') session.current?.stop();
    });
    return () => {
      subscription.remove();
      session.current?.cancel();
    };
  }, []);

  return {
    ...state,
    recognitionSupported: engine.isAvailable(),
    keepsAudio: false,
    start,
    stop,
    cancel,
  };
}
