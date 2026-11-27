import { useCallback, useEffect, useRef, useState } from 'react';

import type { SpeechLocale } from '@shared/complaint';

import { createCaptureSession, keepsAudio } from './capture-session.web';
import { speechRecognizerClass } from './speech-api.web';
import { INITIAL_CAPTURE } from './types';
import type { CaptureState, VoiceCapture } from './types';

export function useVoiceCapture(): VoiceCapture {
  const [state, setState] = useState<CaptureState>(INITIAL_CAPTURE);
  const session = useRef<ReturnType<typeof createCaptureSession> | null>(null);

  const start = useCallback((locale: SpeechLocale) => {
    session.current?.cancel();
    setState(INITIAL_CAPTURE);
    session.current = createCaptureSession(locale, (changes) =>
      setState((previous) => ({ ...previous, ...changes })),
    );
    void session.current.start();
  }, []);

  const stop = useCallback(() => void session.current?.stop(), []);

  const cancel = useCallback(() => {
    session.current?.cancel();
    session.current = null;
    setState(INITIAL_CAPTURE);
  }, []);

  // Never leave the microphone open after the screen goes away.
  useEffect(() => () => session.current?.cancel(), []);

  return {
    ...state,
    recognitionSupported: speechRecognizerClass() !== null,
    keepsAudio: keepsAudio(),
    start,
    stop,
    cancel,
  };
}
