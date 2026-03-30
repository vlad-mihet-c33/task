import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';
import { ExplanationCode } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T39 — Scenario 1: Simple Baseline
// Single marginCheck on SWIFT; seed data is already a valid schedule.
describe('T39 — Scenario 1: Simple Baseline', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 1');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('task requires no rescheduling — no changes', async () => {
    const { request } = await buildReflowRequest('Scenario 1');
    const result = runReflow(request);

    expect(result.changes).toHaveLength(0);
    expect(result.metrics.tasksAffected).toBe(0);
  });

  it('no SLA breaches', async () => {
    const { request } = await buildReflowRequest('Scenario 1');
    const result = runReflow(request);

    expect(result.metrics.slaBreaches).toHaveLength(0);
  });

  it('explanation line is TASK_UNCHANGED', async () => {
    const { request } = await buildReflowRequest('Scenario 1');
    const result = runReflow(request);

    expect(result.explanationLines).toHaveLength(1);
    expect(result.explanationLines[0].code).toBe(ExplanationCode.TASK_UNCHANGED);
  });
});
