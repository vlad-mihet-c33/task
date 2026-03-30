import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T43 — Scenario 5: Operating Hours Boundary (PDF required Scenario 2 variant)
// fundTransfer starts at 17:00, runs 90 min on SWIFT (08:00-18:00).
// Consumes 55 min Mon 17:05–18:00, pauses, consumes 35 min Tue 08:00–08:35.
describe('T43 — Scenario 5: Operating Hours Boundary', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 5');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('fundTransfer endDate is on the next morning (overnight spanning)', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 5');
    const fundTransfer = tasksByRef.get('STL-20240115-011')!;
    const result = runReflow(request);

    const updated = result.updatedTasks.find((t) => t.docId === fundTransfer.docId)!;
    const endDate = DateTime.fromISO(updated.data.endDate, { zone: 'utc' });

    // endDate must be on 2024-01-16 (next day)
    expect(endDate.toISODate()).toBe('2024-01-16');
  });

  it('reconciliation starts at or after fundTransfer endDate', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 5');
    const fundTransfer  = tasksByRef.get('STL-20240115-011')!;
    const reconciliation = tasksByRef.get('STL-20240115-012')!;
    const result = runReflow(request);

    const updatedFund   = result.updatedTasks.find((t) => t.docId === fundTransfer.docId)!;
    const updatedRecon  = result.updatedTasks.find((t) => t.docId === reconciliation.docId)!;

    const fundEnd    = DateTime.fromISO(updatedFund.data.endDate, { zone: 'utc' });
    const reconStart = DateTime.fromISO(updatedRecon.data.startDate, { zone: 'utc' });
    expect(reconStart >= fundEnd).toBe(true);
  });

  it('C2 passes — no task starts outside operating hours', async () => {
    const { request } = await buildReflowRequest('Scenario 5');
    const result = runReflow(request);

    // constraint-checker C2 is included in checkConstraints
    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });
});
