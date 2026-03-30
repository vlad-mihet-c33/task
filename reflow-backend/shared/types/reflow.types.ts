import { ChangeReason } from './enums';
import { ExplanationLine } from './explanation.types';
import { SettlementTaskDto } from './settlement-task.types';
import { SettlementChannelDto } from './settlement-channel.types';
import { TradeOrderDto } from './trade-order.types';

export interface ReflowRequestDto {
  settlementTasks: SettlementTaskDto[];
  settlementChannels: SettlementChannelDto[];
  tradeOrders: TradeOrderDto[];
  // anchorTime is an extension beyond the PDF spec.
  // If omitted, T0 defaults to min(all task startDates).
  anchorTime?: string; // ISO 8601 UTC — earliest any task may start
}

export interface TaskChangeDto {
  taskId: string;
  taskReference: string;
  originalStartDate: string; // ISO 8601 UTC
  originalEndDate: string;   // ISO 8601 UTC
  newStartDate: string;      // ISO 8601 UTC
  newEndDate: string;        // ISO 8601 UTC
  delayMinutes: number;      // positive = pushed later, negative = pulled earlier
  reasons: ChangeReason[];   // one or more reasons for the move
}

export interface SlaBreachDto {
  taskId: string;
  taskReference: string;
  tradeOrderId: string;
  targetSettlementDate: string; // ISO 8601 UTC — from TradeOrderDto.data.settlementDate
  newEndDate: string;           // ISO 8601 UTC
  breachMinutes: number;        // newEndDate − targetSettlementDate in minutes
}

export interface ReflowMetricsDto {
  totalDelayMinutes: number;           // Σ positive delayMinutes across all changed tasks
  tasksAffected: number;               // count of tasks that moved
  // (total processing minutes) / (total available operating minutes) per channel.
  // Schedule window = [T0, max(all newEndDates)]. Value is 0–100 (percent).
  channelUtilization: Record<string, number>; // channelId → utilisation %
  slaBreaches: SlaBreachDto[];         // tasks whose newEndDate > trade order settlementDate
}

export interface ReflowResultDto {
  updatedTasks: SettlementTaskDto[];
  changes: TaskChangeDto[];
  metrics: ReflowMetricsDto;
  explanationLines: ExplanationLine[];
}
