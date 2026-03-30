import { useState, useEffect } from 'react';
import { ScenarioDto } from '@shared/types';
import { fetchScenarios } from '../api/scenario.api';

interface UseScenarios {
  scenarios: ScenarioDto[];
  loading: boolean;
  error: string | null;
}

export function useScenarios(): UseScenarios {
  const [scenarios, setScenarios] = useState<ScenarioDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchScenarios()
      .then(setScenarios)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  return { scenarios, loading, error };
}
