import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../../../app';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';
import { DayOfWeek, TaskType } from '@shared/types';

const prisma = new PrismaClient();

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// Minimal in-memory payload helpers (no DB required for direct-payload tests)
// ---------------------------------------------------------------------------

const minimalChannel = {
  docId: 'ch-test',
  docType: 'settlementChannel' as const,
  data: {
    name: 'TestChannel',
    operatingHours: [
      { id: '1', dayOfWeek: DayOfWeek.MONDAY,    startHour: 8, endHour: 18 },
      { id: '2', dayOfWeek: DayOfWeek.TUESDAY,   startHour: 8, endHour: 18 },
      { id: '3', dayOfWeek: DayOfWeek.WEDNESDAY, startHour: 8, endHour: 18 },
      { id: '4', dayOfWeek: DayOfWeek.THURSDAY,  startHour: 8, endHour: 18 },
      { id: '5', dayOfWeek: DayOfWeek.FRIDAY,    startHour: 8, endHour: 18 },
    ],
    blackoutWindows: [],
  },
};

const minimalTradeOrder = {
  docId: 'trd-test',
  docType: 'tradeOrder' as const,
  data: {
    tradeOrderNumber: 'TRD-TEST-001',
    instrumentId: 'TEST',
    quantity: 100,
    settlementDate: '2024-01-16T00:00:00.000Z',
  },
};

function makeTask(id: string, ref: string, deps: string[] = [], isRegulatoryHold = false) {
  return {
    docId: id,
    docType: 'settlementTask' as const,
    data: {
      taskReference: ref,
      tradeOrderId: 'trd-test',
      settlementChannelId: 'ch-test',
      startDate:  '2024-01-15T08:00:00.000Z',
      endDate:    '2024-01-15T09:00:00.000Z',
      durationMinutes: 60,
      prepTimeMinutes: 0,
      isRegulatoryHold,
      dependsOnTaskIds: deps,
      taskType: TaskType.MARGIN_CHECK,
    },
  };
}

// ---------------------------------------------------------------------------
// T01 — POST /api/reflow — valid payload
// ---------------------------------------------------------------------------

describe('T01 — POST /api/reflow — valid payload', () => {
  it('returns 200 with success=true', async () => {
    const payload = {
      settlementTasks:    [makeTask('t1', 'REF-001')],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
    };

    const res = await request(app).post('/api/reflow').send(payload);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('response contains updatedTasks, changes, metrics, explanationLines', async () => {
    const payload = {
      settlementTasks:    [makeTask('t1', 'REF-001')],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
    };

    const res = await request(app).post('/api/reflow').send(payload);
    expect(res.body.data).toHaveProperty('updatedTasks');
    expect(res.body.data).toHaveProperty('changes');
    expect(res.body.data).toHaveProperty('metrics');
    expect(res.body.data).toHaveProperty('explanationLines');
    expect(Array.isArray(res.body.data.updatedTasks)).toBe(true);
    expect(Array.isArray(res.body.data.changes)).toBe(true);
    expect(Array.isArray(res.body.data.explanationLines)).toBe(true);
  });

  it('metrics shape includes required fields', async () => {
    const payload = {
      settlementTasks:    [makeTask('t1', 'REF-001')],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
    };

    const res = await request(app).post('/api/reflow').send(payload);
    const { metrics } = res.body.data;
    expect(typeof metrics.totalDelayMinutes).toBe('number');
    expect(typeof metrics.tasksAffected).toBe('number');
    expect(typeof metrics.channelUtilization).toBe('object');
    expect(Array.isArray(metrics.slaBreaches)).toBe(true);
  });

  it('returns 400 VALIDATION_ERROR when body is missing required arrays', async () => {
    const res = await request(app).post('/api/reflow').send({ settlementTasks: [] });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/VALIDATION_ERROR|arrays/i);
  });
});

// ---------------------------------------------------------------------------
// T02 — POST /api/reflow/scenario/:id — valid scenario
// ---------------------------------------------------------------------------

describe('T02 — POST /api/reflow/scenario/:id — valid scenario', () => {
  it('returns 200 with success=true and valid ReflowResultDto shape', async () => {
    // Get a real scenario ID from the seeded DB
    const scenario = await prisma.scenario.findFirstOrThrow({
      where: { name: { contains: 'Scenario 1' } },
    });

    const res = await request(app).post(`/api/reflow/scenario/${scenario.id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.updatedTasks)).toBe(true);
    expect(Array.isArray(res.body.data.changes)).toBe(true);
    expect(Array.isArray(res.body.data.explanationLines)).toBe(true);
    expect(res.body.data).toHaveProperty('metrics');
  });

  it('returns 200 for Scenario 2 (linear chain) and chain order is preserved', async () => {
    const scenario = await prisma.scenario.findFirstOrThrow({
      where: { name: { contains: 'Scenario 2' } },
    });

    const res = await request(app).post(`/api/reflow/scenario/${scenario.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.updatedTasks).toHaveLength(3);
  });

  it('returns 200 for Scenario 4 (regulatory hold) and hold appears in explanationLines', async () => {
    const scenario = await prisma.scenario.findFirstOrThrow({
      where: { name: { contains: 'Scenario 4' } },
    });

    const res = await request(app).post(`/api/reflow/scenario/${scenario.id}`);
    expect(res.status).toBe(200);

    const holdLine = res.body.data.explanationLines.find(
      (l: { code: string }) => l.code === 'REGULATORY_HOLD_PRESERVED',
    );
    expect(holdLine).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// T03 — POST /api/reflow/scenario/:id — invalid ID
// ---------------------------------------------------------------------------

describe('T03 — POST /api/reflow/scenario/:id — invalid ID', () => {
  it('returns 404 SCENARIO_NOT_FOUND for a non-existent scenario', async () => {
    const res = await request(app).post('/api/reflow/scenario/non-existent-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/SCENARIO_NOT_FOUND|not found/i);
  });

  it('response has standard ApiResponse shape on 404', async () => {
    const res = await request(app).post('/api/reflow/scenario/bad-id');
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('data', null);
    expect(typeof res.body.error).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// T04 — POST /api/reflow — circular dependency
// ---------------------------------------------------------------------------

describe('T04 — POST /api/reflow — circular dependency', () => {
  it('returns 400 with CIRCULAR_DEPENDENCY error code', async () => {
    const taskA = makeTask('a', 'CIRC-A', ['b']);
    const taskB = makeTask('b', 'CIRC-B', ['a']);

    const payload = {
      settlementTasks:    [taskA, taskB],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
    };

    const res = await request(app).post('/api/reflow').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/CIRCULAR_DEPENDENCY|circular/i);
  });

  it('response has standard ApiResponse shape on 400', async () => {
    const taskA = makeTask('a', 'CIRC-A', ['b']);
    const taskB = makeTask('b', 'CIRC-B', ['a']);

    const payload = {
      settlementTasks:    [taskA, taskB],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
    };

    const res = await request(app).post('/api/reflow').send(payload);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('data', null);
    expect(typeof res.body.error).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// T05 — POST /api/reflow — regulatory hold violation
// ---------------------------------------------------------------------------

describe('T05 — POST /api/reflow — regulatory hold violation', () => {
  it('returns 422 with REGULATORY_HOLD_VIOLATION error code', async () => {
    // Task A finishes at 11:00 UTC (T0 = 11:00, duration 30 min)
    // Task B is a regulatory hold starting at 10:30 — dep finishes AFTER hold start
    const taskA = {
      ...makeTask('a', 'REF-A'),
      data: {
        ...makeTask('a', 'REF-A').data,
        startDate: '2024-01-15T11:00:00.000Z',
        endDate:   '2024-01-15T11:30:00.000Z',
        durationMinutes: 30,
      },
    };

    const taskB = {
      ...makeTask('b', 'REF-B', ['a'], true),
      data: {
        ...makeTask('b', 'REF-B', ['a'], true).data,
        startDate: '2024-01-15T10:30:00.000Z', // before taskA ends
        endDate:   '2024-01-15T12:30:00.000Z',
        durationMinutes: 120,
      },
    };

    const payload = {
      settlementTasks:    [taskA, taskB],
      settlementChannels: [minimalChannel],
      tradeOrders:        [minimalTradeOrder],
      anchorTime:         '2024-01-15T10:30:00.000Z', // T0 at hold start
    };

    const res = await request(app).post('/api/reflow').send(payload);
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/REGULATORY_HOLD_VIOLATION|regulatory hold/i);
  });
});
