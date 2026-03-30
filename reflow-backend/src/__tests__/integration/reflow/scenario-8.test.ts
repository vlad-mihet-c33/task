import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DateTime } from 'luxon';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { buildReflowRequest } from '../../helpers/reflow';
import { runReflow } from '../../../services/reflow/reflow.service';
import { checkConstraints } from '../../../services/reflow/constraint-checker';
import { ExplanationCode } from '@shared/types';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// T46 — Scenario 8: Cross-Channel Pipeline + Fan-In Regulatory Hold
// BTC-USD: marginCheck [SWIFT] → fundTransfer [FedWire] → reconciliation [TARGET2]
// SGD/USD: complianceScreen [TARGET2] + marginCheck [FedWire] → regulatoryHold [TARGET2] → disbursement [TARGET2]
describe('T46 — Scenario 8: Cross-Channel Pipeline + Fan-In Regulatory Hold', () => {
  it('produces a valid schedule that passes the constraint checker', async () => {
    const { request } = await buildReflowRequest('Scenario 8');
    const result = runReflow(request);

    expect(() =>
      checkConstraints(result.updatedTasks, request.settlementChannels, request.settlementTasks),
    ).not.toThrow();
  });

  it('BTC-USD chain: each task starts after its predecessor ends', async () => {
    const { request } = await buildReflowRequest('Scenario 8');
    const result = runReflow(request);

    const byRef = new Map(result.updatedTasks.map((t) => [t.data.taskReference, t]));
    const marginCheck    = byRef.get('STL-20240115-017')!;
    const fundTransfer   = byRef.get('STL-20240115-018')!;
    const reconciliation = byRef.get('STL-20240115-019')!;

    const marginEnd  = DateTime.fromISO(marginCheck.data.endDate, { zone: 'utc' });
    const fundStart  = DateTime.fromISO(fundTransfer.data.startDate, { zone: 'utc' });
    const fundEnd    = DateTime.fromISO(fundTransfer.data.endDate, { zone: 'utc' });
    const reconStart = DateTime.fromISO(reconciliation.data.startDate, { zone: 'utc' });

    expect(fundStart >= marginEnd).toBe(true);
    expect(reconStart >= fundEnd).toBe(true);
  });

  it('SGD/USD: regulatoryHold starts after both parallel tasks end', async () => {
    const { request } = await buildReflowRequest('Scenario 8');
    const result = runReflow(request);

    const byRef = new Map(result.updatedTasks.map((t) => [t.data.taskReference, t]));
    const compliance   = byRef.get('STL-20240115-020')!;
    const marginCheck  = byRef.get('STL-20240115-021')!;
    const hold         = byRef.get('STL-20240115-022')!;

    const compEnd    = DateTime.fromISO(compliance.data.endDate, { zone: 'utc' });
    const marginEnd  = DateTime.fromISO(marginCheck.data.endDate, { zone: 'utc' });
    const holdStart  = DateTime.fromISO(hold.data.startDate, { zone: 'utc' });
    const fanInEnd   = compEnd > marginEnd ? compEnd : marginEnd;

    expect(holdStart >= fanInEnd).toBe(true);
  });

  it('SGD/USD: regulatory hold dates are unchanged', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 8');
    const holdTask = tasksByRef.get('STL-20240115-022')!;
    const result = runReflow(request);

    const updatedHold = result.updatedTasks.find((t) => t.docId === holdTask.docId)!;
    expect(updatedHold.data.startDate).toBe(holdTask.data.startDate);
    expect(updatedHold.data.endDate).toBe(holdTask.data.endDate);
  });

  it('regulatory hold explanation line is REGULATORY_HOLD_PRESERVED', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 8');
    const holdTask = tasksByRef.get('STL-20240115-022')!;
    const result = runReflow(request);

    const holdLine = result.explanationLines.find(
      (l) => l.taskId === holdTask.docId,
    );
    expect(holdLine?.code).toBe(ExplanationCode.REGULATORY_HOLD_PRESERVED);
  });

  it('returns 7 updated tasks (5 for Scenario 8)', async () => {
    const { request } = await buildReflowRequest('Scenario 8');
    const result = runReflow(request);

    // Scenario 8 has TRD-009 (3 tasks) + TRD-010 (4 tasks) = 7 tasks
    expect(result.updatedTasks).toHaveLength(7);
  });
});

// ---------------------------------------------------------------------------
// T47–T50 — Metrics tests (using Scenario 8 as the test vehicle)
// ---------------------------------------------------------------------------

describe('T47–T50 — Metrics', () => {
  it('T47: SLA breach detected when task ends after settlement date', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 2');
    // Delay root task so chain cascades past the settlementDate (2024-01-16)
    const root = tasksByRef.get('STL-20240115-002')!;

    const lateRoot = {
      ...root,
      data: {
        ...root.data,
        startDate: '2024-01-16T14:00:00.000Z',
        endDate:   '2024-01-16T14:45:00.000Z',
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === root.docId ? lateRoot : t,
      ),
      anchorTime: '2024-01-16T14:00:00.000Z',
    });

    expect(result.metrics.slaBreaches.length).toBeGreaterThan(0);
    for (const breach of result.metrics.slaBreaches) {
      expect(breach.breachMinutes).toBeGreaterThan(0);
    }
  });

  it('T48: tasksAffected matches the actual count of moved tasks', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 2');
    const root = tasksByRef.get('STL-20240115-002')!;

    const lateRoot = {
      ...root,
      data: {
        ...root.data,
        startDate: '2024-01-15T11:00:00.000Z',
        endDate:   '2024-01-15T11:45:00.000Z',
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === root.docId ? lateRoot : t,
      ),
      anchorTime: '2024-01-15T07:00:00.000Z',
    });

    expect(result.metrics.tasksAffected).toBe(result.changes.length);
  });

  it('T49: totalDelayMinutes equals sum of positive delayMinutes', async () => {
    const { request, tasksByRef } = await buildReflowRequest('Scenario 2');
    const root = tasksByRef.get('STL-20240115-002')!;

    const lateRoot = {
      ...root,
      data: {
        ...root.data,
        startDate: '2024-01-15T11:00:00.000Z',
        endDate:   '2024-01-15T11:45:00.000Z',
      },
    };

    const result = runReflow({
      ...request,
      settlementTasks: request.settlementTasks.map((t) =>
        t.docId === root.docId ? lateRoot : t,
      ),
      anchorTime: '2024-01-15T07:00:00.000Z',
    });

    const expectedTotal = result.changes
      .filter((c) => c.delayMinutes > 0)
      .reduce((sum, c) => sum + c.delayMinutes, 0);

    expect(result.metrics.totalDelayMinutes).toBe(expectedTotal);
  });

  it('T50: channelUtilization values are numbers between 0 and 100', async () => {
    const { request } = await buildReflowRequest('Scenario 8');
    const result = runReflow(request);

    for (const [, util] of Object.entries(result.metrics.channelUtilization)) {
      expect(typeof util).toBe('number');
      expect(util).toBeGreaterThanOrEqual(0);
      expect(util).toBeLessThanOrEqual(100);
    }
  });
});
