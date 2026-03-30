import { useState, useCallback } from 'react';
import { ReflowResultDto } from '@shared/types';
import { runReflowScenario } from '../api/reflow.api';

interface UseReflow {
  result: ReflowResultDto | null;
  loading: boolean;
  error: string | null;
  run: (scenarioId: string) => void;
  reset: () => void;
}

export function useReflow(): UseReflow {
  const [result, setResult] = useState<ReflowResultDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback((scenarioId: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    runReflowScenario(scenarioId)
      .then(setResult)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { result, loading, error, run, reset };
}
