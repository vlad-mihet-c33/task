import type { Scenario, ScenarioOrder } from '@prisma/client';
import { ScenarioDto } from '@shared/types';

// Explicit type for a scenario queried with its related ScenarioOrder records.
export type ScenarioWithOrders = Scenario & {
  scenarioOrders: ScenarioOrder[];
};

export function toScenarioDto(scenario: ScenarioWithOrders): ScenarioDto {
  return {
    id: scenario.id,
    name: scenario.name,
    description: scenario.description,
    tradeOrderIds: scenario.scenarioOrders.map((so) => so.tradeOrderId),
  };
}

export function toScenarioDtoList(scenarios: ScenarioWithOrders[]): ScenarioDto[] {
  return scenarios.map(toScenarioDto);
}
