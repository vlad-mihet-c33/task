import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T40 — Scenario 2: Linear Dependency Chain
// complianceScreen → marginCheck → fundTransfer on TARGET2.
describe('T40 — Scenario 2: Linear Dependency Chain', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 2');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('fundTransfer starts after marginCheck ends', async () => {
    const { request } = await buildReflowRequest('Scenario 2');
    const result = runReflow(request);

    const byRef = new Map(result.updatedTasks.map((t) => [t.data.taskReference, t]));
    const marginCheck  = byRef.get('STL-20240115-003')!;
    const fundTransfer = byRef.get('STL-20240115-004')!;

    const marginEnd   = DateTime.fromISO(marginCheck.data.endDate, { zone: 'utc' });
    const fundStart   = DateTime.fromISO(fundTransfer.data.startDate, { zone: 'utc' });
    expect(fundStart >= marginEnd).toBe(true);
  });

  it('marginCheck starts after complianceScreen ends', async () => {
    const { request } = await buildReflowRequest('Scenario 2');
    const result = runReflow(request);

    const byRef = new Map(result.updatedTasks.map((t) => [t.data.taskReference, t]));
    const complianceScreen = byRef.get('STL-20240115-002')!;
    const marginCheck      = byRef.get('STL-20240115-003')!;

    const compEnd    = DateTime.fromISO(complianceScreen.data.endDate, { zone: 'utc' });
    const marginStart = DateTime.fromISO(marginCheck.data.startDate, { zone: 'utc' });
    expect(marginStart >= compEnd).toBe(true);
  });

  it('returns 3 updated tasks', async () => {
    const { request } = await buildReflowRequest('Scenario 2');
    const result = runReflow(request);

    expect(result.updatedTasks).toHaveLength(3);
  });
});
