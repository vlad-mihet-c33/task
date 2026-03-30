import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';
import { ExplanationCode } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T42 — Scenario 4: Regulatory Hold
// complianceScreen → regulatoryHold (isRegulatoryHold=true)
describe('T42 — Scenario 4: Regulatory Hold', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 4');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('regulatory hold task dates are unchanged', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 4');
    const holdTask = tasksByRef.get('STL-20240115-010')!;
    const result = runReflow(request);

    const updatedHold = result.updatedTasks.find((t) => t.docId === holdTask.docId)!;
    expect(updatedHold.data.startDate).toBe(holdTask.data.startDate);
    expect(updatedHold.data.endDate).toBe(holdTask.data.endDate);
  });

  it('regulatory hold task does not appear in changes', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 4');
    const holdTask = tasksByRef.get('STL-20240115-010')!;
    const result = runReflow(request);

    const holdChange = result.changes.find((c) => c.taskId === holdTask.docId);
    expect(holdChange).toBeUndefined();
  });

  it('explanation line for hold is REGULATORY_HOLD_PRESERVED', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 4');
    const holdTask = tasksByRef.get('STL-20240115-010')!;
    const result = runReflow(request);

    const holdLine = result.explanationLines.find(
      (l) => l.taskId === holdTask.docId,
    );
    expect(holdLine?.code).toBe(ExplanationCode.REGULATORY_HOLD_PRESERVED);
  });

  it('AC-08: delayed dependency that would violate hold throws REGULATORY_HOLD_VIOLATION', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 4');
    const complianceTask = tasksByRef.get('STL-20240115-009')!;
    const holdTask = tasksByRef.get('STL-20240115-010')!;

    // Delay complianceScreen so it would finish AFTER hold's startDate
    const delayedCompliance = {
      ...complianceTask,
      data: {
        ...complianceTask.data,
        startDate: '2024-01-15T11:00:00.000Z',
        endDate:   '2024-01-15T11:30:00.000Z',
      },
    };

    expect(() =>
      runReflow({
        ...request,
        settlementTasks: request.settlementTasks.map((t) =>
          t.docId === complianceTask.docId ? delayedCompliance : t,
        ),
        anchorTime: holdTask.data.startDate, // T0 = hold's start to force violation
      }),
    ).toThrow(/regulatory hold.*cannot be rescheduled/i);
  });
});
