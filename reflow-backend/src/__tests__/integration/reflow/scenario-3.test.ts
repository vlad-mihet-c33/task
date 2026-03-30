import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T41 — Scenario 3: Diamond Dependency
// marginCheck → (complianceScreen [SWIFT] + reconciliation [FedWire]) → disbursement [TARGET2]
describe('T41 — Scenario 3: Diamond Dependency', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 3');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('disbursement startDate ≥ max(complianceScreen.endDate, reconciliation.endDate)', async () => {
    const { request } = await buildReflowRequest('Scenario 3');
    const result = runReflow(request);

    const byRef = new Map(result.updatedTasks.map((t) => [t.data.taskReference, t]));
    const compliance    = byRef.get('STL-20240115-006')!;
    const reconcile     = byRef.get('STL-20240115-007')!;
    const disbursement  = byRef.get('STL-20240115-008')!;

    const compEnd   = DateTime.fromISO(compliance.data.endDate, { zone: 'utc' });
    const reconEnd  = DateTime.fromISO(reconcile.data.endDate, { zone: 'utc' });
    const disbStart = DateTime.fromISO(disbursement.data.startDate, { zone: 'utc' });
    const mergeEnd  = compEnd > reconEnd ? compEnd : reconEnd;

    expect(disbStart >= mergeEnd).toBe(true);
  });

  it('returns 4 updated tasks', async () => {
    const { request } = await buildReflowRequest('Scenario 3');
    const result = runReflow(request);

    expect(result.updatedTasks).toHaveLength(4);
  });
});
