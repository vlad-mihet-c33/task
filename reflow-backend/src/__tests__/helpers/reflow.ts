/**
 * Helper to build a ReflowRequestDto from a named seed scenario.
 * Loads tasks, channels, and trade orders from the seeded DB via services.
 */

import { ReflowRequestDto, SettlementTaskDto } from '@shared/types';
import { getAllTasks } from '../../services/settlement-task.service';
import { getAllChannels } from '../../services/settlement-channel.service';
import { getAllTradeOrders } from '../../services/trade-order.service';
import { getAllScenarios } from '../../services/scenario.service';

export interface ReflowTestContext {
  request: ReflowRequestDto;
  /** All tasks belonging to the scenario, keyed by taskReference */
  tasksByRef: Map<string, SettlementTaskDto>;
}

/**
 * Fetches all seed data and filters to the given scenario.
 * @param scenarioNameFragment  Part of the scenario name (e.g. 'Scenario 2')
 */
export async function buildReflowRequest(
  scenarioNameFragment: string,
): Promise<ReflowTestContext> {
  const [allTasks, allChannels, allOrders, scenarios] = await Promise.all([
    getAllTasks(),
    getAllChannels(),
    getAllTradeOrders(),
    getAllScenarios(),
  ]);

  const scenario = scenarios.find((s) =>
    s.name.includes(scenarioNameFragment),
  );
  if (!scenario) {
    throw new Error(`Scenario not found: ${scenarioNameFragment}`);
  }

  const tradeOrderIds = new Set(scenario.tradeOrderIds);
  const tradeOrders = allOrders.filter((o) => tradeOrderIds.has(o.docId));
  const scenarioTasks = allTasks.filter((t) =>
    tradeOrderIds.has(t.data.tradeOrderId),
  );
  const channelIds = new Set(scenarioTasks.map((t) => t.data.settlementChannelId));
  const channels = allChannels.filter((c) => channelIds.has(c.docId));

  const tasksByRef = new Map(
    scenarioTasks.map((t) => [t.data.taskReference, t]),
  );

  return {
    request: {
      settlementTasks: scenarioTasks,
      settlementChannels: channels,
      tradeOrders,
    },
    tasksByRef,
  };
}
