import { describe, it, expect } from 'vitest';
import type { Scenario, ScenarioOrder } from '@prisma/client';
import { toScenarioDto, toScenarioDtoList, type ScenarioWithOrders } from '../scenario.mapper';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const NOW = new Date('2024-01-01T00:00:00.000Z');

function makeScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: 'scenario-1',
    name: 'Test Scenario',
    description: 'A test scenario',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeScenarioOrder(tradeOrderId: string, scenarioId = 'scenario-1'): ScenarioOrder {
  return { scenarioId, tradeOrderId };
}

function makeScenarioWithOrders(
  scenarioOverrides: Partial<Scenario> = {},
  tradeOrderIds: string[] = [],
): ScenarioWithOrders {
  const scenario = makeScenario(scenarioOverrides);
  return {
    ...scenario,
    scenarioOrders: tradeOrderIds.map((id) => makeScenarioOrder(id, scenario.id)),
  };
}

// ---------------------------------------------------------------------------
// toScenarioDto — happy path
// ---------------------------------------------------------------------------

describe('toScenarioDto', () => {
  it('maps id, name, and description', () => {
    const sc = makeScenarioWithOrders(
      { id: 'sc-1', name: 'Linear Chain', description: 'Three tasks in sequence' },
      [],
    );
    const dto = toScenarioDto(sc);
    expect(dto.id).toBe('sc-1');
    expect(dto.name).toBe('Linear Chain');
    expect(dto.description).toBe('Three tasks in sequence');
  });

  it('maps an empty tradeOrderIds array', () => {
    const sc = makeScenarioWithOrders({}, []);
    const dto = toScenarioDto(sc);
    expect(dto.tradeOrderIds).toEqual([]);
  });

  it('maps a single tradeOrderId', () => {
    const sc = makeScenarioWithOrders({}, ['trade-1']);
    const dto = toScenarioDto(sc);
    expect(dto.tradeOrderIds).toEqual(['trade-1']);
  });

  it('maps multiple tradeOrderIds preserving order', () => {
    const sc = makeScenarioWithOrders({}, ['trade-a', 'trade-b', 'trade-c']);
    const dto = toScenarioDto(sc);
    expect(dto.tradeOrderIds).toEqual(['trade-a', 'trade-b', 'trade-c']);
  });

  it('maps all fields in a single assertion', () => {
    const sc = makeScenarioWithOrders(
      { id: 'sc-7', name: 'Channel Conflict', description: 'Two orders on the same slot' },
      ['order-x', 'order-y'],
    );
    const dto = toScenarioDto(sc);
    expect(dto).toEqual({
      id: 'sc-7',
      name: 'Channel Conflict',
      description: 'Two orders on the same slot',
      tradeOrderIds: ['order-x', 'order-y'],
    });
  });
});

// ---------------------------------------------------------------------------
// toScenarioDtoList
// ---------------------------------------------------------------------------

describe('toScenarioDtoList', () => {
  it('returns an empty array for an empty input', () => {
    expect(toScenarioDtoList([])).toEqual([]);
  });

  it('maps multiple scenarios preserving order', () => {
    const scenarios = [
      makeScenarioWithOrders({ id: 'sc-1', name: 'A' }),
      makeScenarioWithOrders({ id: 'sc-2', name: 'B' }),
      makeScenarioWithOrders({ id: 'sc-3', name: 'C' }),
    ];
    const dtos = toScenarioDtoList(scenarios);
    expect(dtos).toHaveLength(3);
    expect(dtos[0].id).toBe('sc-1');
    expect(dtos[1].id).toBe('sc-2');
    expect(dtos[2].id).toBe('sc-3');
  });
});
