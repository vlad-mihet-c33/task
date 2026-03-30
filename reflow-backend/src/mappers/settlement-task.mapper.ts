import type { SettlementTask } from '@prisma/client';
import { SettlementTaskDto, TaskType } from '@shared/types';
import { AppError, ErrorCode } from '../errors';

// All valid TaskType values as a readonly array for type-guard use.
const VALID_TASK_TYPES: readonly TaskType[] = [
  TaskType.MARGIN_CHECK,
  TaskType.FUND_TRANSFER,
  TaskType.DISBURSEMENT,
  TaskType.COMPLIANCE_SCREEN,
  TaskType.RECONCILIATION,
  TaskType.REGULATORY_HOLD,
];

// Type guard: narrows string to TaskType without a cast.
function isTaskType(value: string): value is TaskType {
  return (VALID_TASK_TYPES as readonly string[]).includes(value);
}

// Parses the raw taskType string from the DB, throwing if unrecognised.
function parseTaskType(raw: string): TaskType {
  if (!isTaskType(raw)) {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      400,
      `Invalid taskType in DB: "${raw}". Expected one of: ${VALID_TASK_TYPES.join(', ')}`,
    );
  }
  return raw;
}

// Parses the dependsOnTaskIds JSON string from the DB into string[].
// Throws VALIDATION_ERROR if the value is not valid JSON or not a string array.
function parseDependsOnTaskIds(raw: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      400,
      `dependsOnTaskIds is not valid JSON: "${raw}"`,
    );
  }

  if (!Array.isArray(parsed)) {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      400,
      'dependsOnTaskIds must be a JSON array',
    );
  }

  const result: string[] = [];
  for (const item of parsed) {
    if (typeof item !== 'string') {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        400,
        `dependsOnTaskIds elements must be strings, got: ${typeof item}`,
      );
    }
    result.push(item);
  }
  return result;
}

export function toSettlementTaskDto(task: SettlementTask): SettlementTaskDto {
  return {
    docId: task.id,
    docType: 'settlementTask',
    data: {
      taskReference: task.taskReference,
      tradeOrderId: task.tradeOrderId,
      settlementChannelId: task.settlementChannelId,
      startDate: task.startDate.toISOString(),
      endDate: task.endDate.toISOString(),
      durationMinutes: task.durationMinutes,
      prepTimeMinutes: task.prepTimeMinutes,
      isRegulatoryHold: task.isRegulatoryHold,
      dependsOnTaskIds: parseDependsOnTaskIds(task.dependsOnTaskIds),
      taskType: parseTaskType(task.taskType),
    },
  };
}

export function toSettlementTaskDtoList(tasks: SettlementTask[]): SettlementTaskDto[] {
  return tasks.map(toSettlementTaskDto);
}
