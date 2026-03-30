import { describe, it, expect } from 'vitest';
import type { SettlementTask } from '@prisma/client';
import { TaskType } from '@shared/types';
import { AppError } from '../../errors';
import { toSettlementTaskDto, toSettlementTaskDtoList } from '../settlement-task.mapper';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeTask(overrides: Partial<SettlementTask> = {}): SettlementTask {
  return {
    id: 'task-1',
    taskReference: 'STL-20240115-001',
    taskType: TaskType.MARGIN_CHECK,
    startDate: new Date('2024-01-15T08:00:00.000Z'),
    endDate: new Date('2024-01-15T08:35:00.000Z'),
    durationMinutes: 30,
    prepTimeMinutes: 5,
    isRegulatoryHold: false,
    dependsOnTaskIds: '[]',
    tradeOrderId: 'trade-1',
    settlementChannelId: 'channel-1',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// toSettlementTaskDto — happy path
// ---------------------------------------------------------------------------

describe('toSettlementTaskDto', () => {
  it('maps all scalar fields correctly', () => {
    const task = makeTask();
    const dto = toSettlementTaskDto(task);

    expect(dto.docId).toBe('task-1');
    expect(dto.docType).toBe('settlementTask');
    expect(dto.data.taskReference).toBe('STL-20240115-001');
    expect(dto.data.tradeOrderId).toBe('trade-1');
    expect(dto.data.settlementChannelId).toBe('channel-1');
    expect(dto.data.durationMinutes).toBe(30);
    expect(dto.data.prepTimeMinutes).toBe(5);
    expect(dto.data.isRegulatoryHold).toBe(false);
  });

  it('converts startDate and endDate to ISO 8601 strings', () => {
    const task = makeTask();
    const dto = toSettlementTaskDto(task);

    expect(dto.data.startDate).toBe('2024-01-15T08:00:00.000Z');
    expect(dto.data.endDate).toBe('2024-01-15T08:35:00.000Z');
  });

  it('maps taskType string to TaskType enum value', () => {
    const task = makeTask({ taskType: TaskType.FUND_TRANSFER });
    const dto = toSettlementTaskDto(task);

    expect(dto.data.taskType).toBe(TaskType.FUND_TRANSFER);
  });

  it('maps all TaskType values without error', () => {
    const types = Object.values(TaskType);
    for (const type of types) {
      const dto = toSettlementTaskDto(makeTask({ taskType: type }));
      expect(dto.data.taskType).toBe(type);
    }
  });

  it('parses an empty dependsOnTaskIds JSON array to []', () => {
    const task = makeTask({ dependsOnTaskIds: '[]' });
    const dto = toSettlementTaskDto(task);

    expect(dto.data.dependsOnTaskIds).toEqual([]);
  });

  it('parses a populated dependsOnTaskIds JSON array', () => {
    const task = makeTask({ dependsOnTaskIds: '["id-a","id-b"]' });
    const dto = toSettlementTaskDto(task);

    expect(dto.data.dependsOnTaskIds).toEqual(['id-a', 'id-b']);
  });

  it('maps isRegulatoryHold=true correctly', () => {
    const task = makeTask({
      taskType: TaskType.REGULATORY_HOLD,
      isRegulatoryHold: true,
    });
    const dto = toSettlementTaskDto(task);

    expect(dto.data.isRegulatoryHold).toBe(true);
    expect(dto.data.taskType).toBe(TaskType.REGULATORY_HOLD);
  });

  it('maps prepTimeMinutes=0 correctly', () => {
    const task = makeTask({ prepTimeMinutes: 0 });
    const dto = toSettlementTaskDto(task);

    expect(dto.data.prepTimeMinutes).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// toSettlementTaskDto — taskType validation errors
// ---------------------------------------------------------------------------

describe('toSettlementTaskDto — invalid taskType', () => {
  it('throws AppError VALIDATION_ERROR for an unrecognised taskType', () => {
    const task = makeTask({ taskType: 'unknownType' });

    expect(() => toSettlementTaskDto(task)).toThrowError(AppError);
  });

  it('throws with status 400 for an unrecognised taskType', () => {
    const task = makeTask({ taskType: 'MARGIN_CHECK' }); // UPPER_SNAKE — wrong format

    expect(() => toSettlementTaskDto(task)).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('includes the bad value in the error message', () => {
    const task = makeTask({ taskType: 'badValue' });

    expect(() => toSettlementTaskDto(task)).toThrow(/badValue/);
  });
});

// ---------------------------------------------------------------------------
// toSettlementTaskDto — dependsOnTaskIds validation errors
// ---------------------------------------------------------------------------

describe('toSettlementTaskDto — invalid dependsOnTaskIds', () => {
  it('throws AppError for non-JSON string', () => {
    const task = makeTask({ dependsOnTaskIds: 'not-json' });

    expect(() => toSettlementTaskDto(task)).toThrowError(AppError);
  });

  it('throws AppError when dependsOnTaskIds is a JSON object instead of array', () => {
    const task = makeTask({ dependsOnTaskIds: '{"a":1}' });

    expect(() => toSettlementTaskDto(task)).toThrow(/JSON array/);
  });

  it('throws AppError when an array element is not a string', () => {
    const task = makeTask({ dependsOnTaskIds: '["id-1", 42]' });

    expect(() => toSettlementTaskDto(task)).toThrow(/elements must be strings/);
  });

  it('throws AppError when an array element is null', () => {
    const task = makeTask({ dependsOnTaskIds: '[null]' });

    expect(() => toSettlementTaskDto(task)).toThrow(/elements must be strings/);
  });

  it('throws AppError when dependsOnTaskIds is a JSON number', () => {
    const task = makeTask({ dependsOnTaskIds: '123' });

    expect(() => toSettlementTaskDto(task)).toThrow(/JSON array/);
  });
});

// ---------------------------------------------------------------------------
// toSettlementTaskDtoList
// ---------------------------------------------------------------------------

describe('toSettlementTaskDtoList', () => {
  it('returns an empty array for an empty input', () => {
    expect(toSettlementTaskDtoList([])).toEqual([]);
  });

  it('maps multiple tasks preserving order', () => {
    const tasks = [
      makeTask({ id: 'task-1', taskReference: 'STL-001' }),
      makeTask({ id: 'task-2', taskReference: 'STL-002' }),
      makeTask({ id: 'task-3', taskReference: 'STL-003' }),
    ];
    const dtos = toSettlementTaskDtoList(tasks);

    expect(dtos).toHaveLength(3);
    expect(dtos[0].docId).toBe('task-1');
    expect(dtos[1].docId).toBe('task-2');
    expect(dtos[2].docId).toBe('task-3');
  });

  it('propagates a validation error thrown by a single task', () => {
    const tasks = [
      makeTask({ id: 'task-1' }),
      makeTask({ id: 'task-2', taskType: 'INVALID' }),
    ];

    expect(() => toSettlementTaskDtoList(tasks)).toThrowError(AppError);
  });
});
