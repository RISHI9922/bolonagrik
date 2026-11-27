/**
 * Native fallback. This prototype implements recording and speech recognition in
 * the web build only, and says so instead of simulating them.
 */
import { useCallback, useState } from 'react';

import { INITIAL_CAPTURE } from './types';
import type { CaptureState, VoiceCapture } from './types';

export function useVoiceCapture(): VoiceCapture {
  const [state, setState] = useState<CaptureState>(INITIAL_CAPTURE);
  const start = useCallback(
    () => setState({ ...INITIAL_CAPTURE, status: 'error', error: 'unsupported' }),
    [],
  );
  const cancel = useCallback(() => setState(INITIAL_CAPTURE), []);

  return {
    ...state,
    recognitionSupported: false,
    keepsAudio: false,
    start,
    stop: cancel,
    cancel,
  };
}
