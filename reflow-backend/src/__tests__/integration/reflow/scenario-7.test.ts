import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';
import { ChangeReason } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T45 — Scenario 7: Channel Conflict Resolution
// Two independent marginChecks on SWIFT originally at overlapping times.
// After reflow they must be serialised.
describe('T45 — Scenario 7: Channel Conflict Resolution', () => {
  it('produces a valid schedule that passes the constraint checker (C1 no overlap)', async () => {
    const { request } = await buildReflowRequest('Scenario 7');

    // Simulate a conflict: move task16 back to the same start as task15
    const { tasksByRef } = await buildReflowRequest('Scenario 7');
    const task15 = tasksByRef.get('STL-20240115-015')!;
    const task16 = tasksByRef.get('STL-20240115-016')!;

    const conflictingTask16 = {
      ...task16,
      data: {
        ...task16.data,
        startDate: task15.data.startDate, // same start = conflict
        endDate:   task15.data.endDate,
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === task16.docId ? conflictingTask16 : t,
      ),
    });

    expect(() =>
      checkConstraints(
        result.updatedTasks,
        request.settlementChannels,
        request.settlementTasks,
      ),
    ).not.toThrow();
  });

  it('task16 newStartDate ≥ task15 newEndDate after conflict resolution', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 7');
    const task15 = tasksByRef.get('STL-20240115-015')!;
    const task16 = tasksByRef.get('STL-20240115-016')!;

    // Force a conflict
    const conflictingTask16 = {
      ...task16,
      data: {
        ...task16.data,
        startDate: task15.data.startDate,
        endDate:   task15.data.endDate,
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === task16.docId ? conflictingTask16 : t,
      ),
    });

    const updated15 = result.updatedTasks.find((t) => t.docId === task15.docId)!;
    const updated16 = result.updatedTasks.find((t) => t.docId === task16.docId)!;

    const end15   = DateTime.fromISO(updated15.data.endDate, { zone: 'utc' });
    const start16 = DateTime.fromISO(updated16.data.startDate, { zone: 'utc' });
    expect(start16 >= end15).toBe(true);
  });

  it('task16 change reasons include CHANNEL_CONFLICT', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 7');
    const task15 = tasksByRef.get('STL-20240115-015')!;
    const task16 = tasksByRef.get('STL-20240115-016')!;

    const conflictingTask16 = {
      ...task16,
      data: {
        ...task16.data,
        startDate: task15.data.startDate,
        endDate:   task15.data.endDate,
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === task16.docId ? conflictingTask16 : t,
      ),
    });

    const change16 = result.changes.find((c) => c.taskId === task16.docId);
    expect(change16).toBeDefined();
    expect(change16!.reasons).toContain(ChangeReason.CHANNEL_CONFLICT);
  });
});
