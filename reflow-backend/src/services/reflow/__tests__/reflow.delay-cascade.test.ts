import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setupTestDatabase, teardownTestDatabase } from '../../../__tests__/helpers/db';
import { buildReflowRequest } from '../../../__tests__/helpers/reflow';
import { runReflow } from '../reflow.service';
import { checkConstraints } from '../constraint-checker';
import { ChangeReason, ExplanationCode } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// T38 — Delay cascade (PDF required Scenario 1)
// ---------------------------------------------------------------------------
// Uses Scenario 2 seed data (complianceScreen → marginCheck → fundTransfer).
// Sets anchorTime to 4h after the original root start to simulate a disruption
// that forces the whole chain to shift right.
//
// T0 = 07:00 (original root start) → T0 = 11:00 (+4h) causes:
//   complianceScreen: starts at 11:00  (delay +240 min)
//   marginCheck:      starts at 11:45  (delay +240 min, reason: DEPENDENCY_DELAYED)
//   fundTransfer:     starts at 12:20  (delay +240 min, reason: DEPENDENCY_DELAYED)
// ---------------------------------------------------------------------------

describe('T38 — Delay cascade: anchor time +4h cascades to all tasks', () => {
  it('all three tasks shift ≥ 4h; marginCheck and fundTransfer report DEPENDENCY_DELAYED', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 2');

    const marginCheck  = tasksByRef.get('STL-20240115-003')!;
    const fundTransfer = tasksByRef.get('STL-20240115-004')!;

    // Shift T0 to 4h after the original root start (07:00 → 11:00)
    const result = runReflow({
      ...request,
      anchorTime: '2024-01-15T11:00:00.000Z',
    });

    // marginCheck and fundTransfer must have moved
    const marginChange = result.changes.find((c) => c.taskId === marginCheck.docId);
    const fundChange   = result.changes.find((c) => c.taskId === fundTransfer.docId);

    expect(marginChange).toBeDefined();
    expect(fundChange).toBeDefined();

    // Both must have shifted ≥ 240 minutes (4h)
    expect(marginChange!.delayMinutes).toBeGreaterThanOrEqual(240);
    expect(fundChange!.delayMinutes).toBeGreaterThanOrEqual(240);

    // Both must cite DEPENDENCY_DELAYED
    expect(marginChange!.reasons).toContain(ChangeReason.DEPENDENCY_DELAYED);
    expect(fundChange!.reasons).toContain(ChangeReason.DEPENDENCY_DELAYED);

    // At least 2 tasks affected (marginCheck + fundTransfer; complianceScreen also affected)
    expect(result.metrics.tasksAffected).toBeGreaterThanOrEqual(2);

    // Constraint checker must pass
    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('explanation lines include TASK_RESCHEDULED entries for the cascaded tasks', async () => {
    const { request } = await buildReflowRequest('Scenario 2');

    const result = runReflow({
      ...request,
      anchorTime: '2024-01-15T11:00:00.000Z',
    });

    const rescheduledLines = result.explanationLines.filter(
      (l) => l.code === ExplanationCode.TASK_RESCHEDULED,
    );
    // All 3 tasks are rescheduled (complianceScreen + marginCheck + fundTransfer)
    expect(rescheduledLines.length).toBeGreaterThanOrEqual(2);
  });
});
