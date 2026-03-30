import { useState, useEffect } from 'react';
import { ScenarioDto, SettlementTaskDto, SettlementChannelDto, TradeOrderDto } from '@shared/types';
import { fetchScenarioData } from '../api/scenario.api';

interface PreviewData {
  tasks: SettlementTaskDto[];
  channels: SettlementChannelDto[];
  tradeOrders: TradeOrderDto[];
}

interface UseScenarioPreview {
  preview: PreviewData | null;
  loading: boolean;
  error: string | null;
}

export function useScenarioPreview(scenario: ScenarioDto | null): UseScenarioPreview {
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scenario) {
      setPreview(null);
      return;
    }
    setLoading(true);
    setError(null);
    fetchScenarioData(scenario)
      .then(setPreview)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [scenario?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return { preview, loading, error };
}
