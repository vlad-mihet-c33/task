import { ReflowResultDto } from '@shared/types';

export async function runReflowScenario(scenarioId: string): Promise<ReflowResultDto> {
  const res = await fetch(`/api/reflow/scenario/${scenarioId}`, { method: 'POST' });
  const body = await res.json();
  if (!res.ok || !body.success) {
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  return body.data as ReflowResultDto;
}
