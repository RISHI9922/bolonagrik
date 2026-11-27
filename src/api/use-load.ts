import { useCallback, useEffect, useState } from 'react';

type State<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: T };

/** Loads a value, with an explicit retry. `load` must be stable (useCallback). */
export function useLoad<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: unknown; attempt: number; state: State<T> }>();

  useEffect(() => {
    let active = true;
    const settle = (state: State<T>) => active && setResult({ key: load, attempt, state });
    load().then(
      (data) => settle({ status: 'ready', data }),
      (error: unknown) => settle({ status: 'error', error }),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const current = result && result.key === load && result.attempt === attempt;
  const state: State<T> = current ? result.state : { status: 'loading' };
  return { ...state, retry };
}
