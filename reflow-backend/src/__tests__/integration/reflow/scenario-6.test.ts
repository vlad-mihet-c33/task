import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';
import { ChangeReason } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T44 — Scenario 6: Blackout Window Avoidance (PDF required Scenario 2 variant)
// SWIFT blackout: Jan 19 00:00 – Jan 20 23:59:59.999 (Fri–Sat).
//
// To guarantee task14 (fundTransfer) encounters the blackout during scheduling
// we modify task13 to fill the entire Thursday operating day (ending Jan 18 18:00).
// This forces task14's earliestStart to snap to Jan 19 08:00 (Friday open), which
// falls inside the blackout → skipAllBlackouts pushes it to Jan 22 08:00 (Mon).
//
// Modified inputs:
//   task13: durationMinutes=600 (fills Thu 08:00–18:00), originalStart stays Jan 18
//   task14: originalStart set to '2024-01-19T08:00:00Z' (inside blackout)
// ---------------------------------------------------------------------------

describe('T44 — Scenario 6: Blackout Window Avoidance', () => {
  function makeModifiedTasks(tasksByRef: Map<string, import('@shared/types').SettlementTaskDto>) {
    const task13 = tasksByRef.get('STL-20240115-013')!;
    const task14 = tasksByRef.get('STL-20240115-014')!;

    // task13 fills Thursday: ends exactly at SWIFT close (18:00), forcing task14's
    // dep end to Jan 18 18:00 → snap to Jan 19 08:00 → inside blackout.
    const modifiedTask13 = {
      ...task13,
      data: {
        ...task13.data,
        durationMinutes: 600,
        prepTimeMinutes: 0,
        startDate: '2024-01-18T08:00:00.000Z',
        endDate:   '2024-01-18T18:00:00.000Z',
      },
    };

    // task14's originalStart is inside the blackout for a meaningful delay assertion.
    const modifiedTask14 = {
      ...task14,
      data: {
        ...task14.data,
        startDate: '2024-01-19T08:00:00.000Z',
        endDate:   '2024-01-19T09:30:00.000Z',
      },
    };

    return { modifiedTask13, modifiedTask14, task13, task14 };
  }

  it('fundTransfer is pushed to Jan 22 or later (past blackout + weekend)', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 6');
    const { modifiedTask13, modifiedTask14, task13, task14 } = makeModifiedTasks(tasksByRef);

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) => {
        if (t.docId === task13.docId) return modifiedTask13;
        if (t.docId === task14.docId) return modifiedTask14;
        return t;
      }),
    });

    const updatedTask14 = result.updatedTasks.find((t) => t.docId === task14.docId)!;
    const newStart = DateTime.fromISO(updatedTask14.data.startDate, { zone: 'utc' });

    expect(newStart.toISO()! >= '2024-01-22T08:00:00.000Z').toBe(true);
  });

  it('fundTransfer change reasons include BLACKOUT_WINDOW', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 6');
    const { modifiedTask13, modifiedTask14, task13, task14 } = makeModifiedTasks(tasksByRef);

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) => {
        if (t.docId === task13.docId) return modifiedTask13;
        if (t.docId === task14.docId) return modifiedTask14;
        return t;
      }),
    });

    const change = result.changes.find((c) => c.taskId === task14.docId);
    expect(change).toBeDefined();
    expect(change!.reasons).toContain(ChangeReason.BLACKOUT_WINDOW);
  });

  it('constraint checker passes for the reflowed schedule', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 6');
    const { modifiedTask13, modifiedTask14, task13, task14 } = makeModifiedTasks(tasksByRef);

    const modifiedTasks = request.settlementTasks.map((t) => {
      if (t.docId === task13.docId) return modifiedTask13;
      if (t.docId === task14.docId) return modifiedTask14;
      return t;
    });

    const result = runReflow({ ...request, settlementTasks: modifiedTasks });

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, modifiedTasks),
    ).not.toThrow();
  });
});
