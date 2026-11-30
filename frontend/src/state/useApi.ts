import { useCallback, useEffect, useState } from 'react';

interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

const FALLBACK_MESSAGE = 'Could not load this right now.';

// Owns one request per window: aborts on unmount so a slow response cannot land
// on a dead component, and hands back a retry the error state can call.
export function useApi<T>(fetcher: (signal: AbortSignal) => Promise<T>): ApiState<T> & {
  retry: () => void;
} {
  const [state, setState] = useState<ApiState<T>>({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetcher(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: null, loading: false });
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message = cause instanceof Error ? cause.message : FALLBACK_MESSAGE;
        setState({ data: null, error: message, loading: false });
      });

    return () => controller.abort();
  }, [fetcher, attempt]);

  const retry = useCallback(() => {
    setState({ data: null, error: null, loading: true });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
