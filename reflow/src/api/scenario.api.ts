import { ScenarioDto, SettlementTaskDto, SettlementChannelDto, TradeOrderDto } from '@shared/types';

export async function fetchScenarios(): Promise<ScenarioDto[]> {
  const res = await fetch('/api/scenarios');
  if (!res.ok) throw new Error(`Failed to fetch scenarios: ${res.status}`);
  const body = await res.json();
  return body.data as ScenarioDto[];
}

export async function fetchScenarioData(scenario: ScenarioDto): Promise<{
  tasks: SettlementTaskDto[];
  channels: SettlementChannelDto[];
  tradeOrders: TradeOrderDto[];
}> {
  const [tasksRes, channelsRes, ordersRes] = await Promise.all([
    fetch('/api/settlement-tasks'),
    fetch('/api/settlement-channels'),
    fetch('/api/trade-orders'),
  ]);
  if (!tasksRes.ok)   throw new Error(`Failed to fetch tasks: ${tasksRes.status}`);
  if (!channelsRes.ok) throw new Error(`Failed to fetch channels: ${channelsRes.status}`);
  if (!ordersRes.ok)  throw new Error(`Failed to fetch trade orders: ${ordersRes.status}`);

  const allTasks: SettlementTaskDto[]    = (await tasksRes.json()).data;
  const allChannels: SettlementChannelDto[] = (await channelsRes.json()).data;
  const allOrders: TradeOrderDto[]       = (await ordersRes.json()).data;

  const tradeOrderIds = new Set(scenario.tradeOrderIds);
  const tasks       = allTasks.filter((t) => tradeOrderIds.has(t.data.tradeOrderId));
  const channelIds  = new Set(tasks.map((t) => t.data.settlementChannelId));
  const channels    = allChannels.filter((c) => channelIds.has(c.docId));
  const tradeOrders = allOrders.filter((o) => tradeOrderIds.has(o.docId));

  return { tasks, channels, tradeOrders };
}
