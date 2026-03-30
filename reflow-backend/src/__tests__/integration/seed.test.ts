/**
 * Integration tests for the seed data.
 *
 * Verifies that the seed produces the expected record counts and that
 * data invariants (valid JSON arrays, valid enum values, etc.) hold
 * for every seeded row.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TaskType } from '@shared/types';
import { setupTestDatabase, teardownTestDatabase } from '../helpers/db';

const prisma = new PrismaClient();

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// Record counts
// ---------------------------------------------------------------------------

describe('Seed — record counts', () => {
  it('creates 3 settlement channels', async () => {
    const count = await prisma.settlementChannel.count();
    expect(count).toBe(3);
  });

  it('creates operating hours for all channels (Mon–Fri = 5 rows each, 15 total)', async () => {
    const count = await prisma.operatingHours.count();
    expect(count).toBe(15);
  });

  it('creates 2 blackout windows (SWIFT and TARGET2)', async () => {
    const count = await prisma.blackoutWindow.count();
    expect(count).toBe(2);
  });

  it('creates 10 trade orders', async () => {
    const count = await prisma.tradeOrder.count();
    expect(count).toBe(10);
  });

  it('creates 23 settlement tasks', async () => {
    const count = await prisma.settlementTask.count();
    expect(count).toBe(23);
  });

  it('creates 8 scenarios', async () => {
    const count = await prisma.scenario.count();
    expect(count).toBe(8);
  });

  it('creates the correct number of scenario-order links', async () => {
    // 6 scenarios with 1 order + 2 scenarios with 2 orders = 10 links
    const count = await prisma.scenarioOrder.count();
    expect(count).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// Channel data integrity
// ---------------------------------------------------------------------------

describe('Seed — channel data integrity', () => {
  it('FedWire has no blackout windows', async () => {
    const fedwire = await prisma.settlementChannel.findFirstOrThrow({
      where: { name: 'FedWire' },
      include: { blackoutWindows: true },
    });
    expect(fedwire.blackoutWindows).toHaveLength(0);
  });

  it('SWIFT blackout is on Jan 19–20 2024', async () => {
    const swift = await prisma.settlementChannel.findFirstOrThrow({
      where: { name: 'SWIFT' },
      include: { blackoutWindows: true },
    });
    const bw = swift.blackoutWindows[0];
    expect(bw).toBeDefined();
    expect(bw.startDate.toISOString()).toBe('2024-01-19T00:00:00.000Z');
    expect(bw.endDate.toISOString()).toBe('2024-01-20T23:59:59.999Z');
  });

  it('TARGET2 operating hours are 07:00–17:00 UTC', async () => {
    const target2 = await prisma.settlementChannel.findFirstOrThrow({
      where: { name: 'TARGET2' },
      include: { operatingHours: true },
    });
    for (const oh of target2.operatingHours) {
      expect(oh.startHour).toBe(7);
      expect(oh.endHour).toBe(17);
    }
  });

  it('all channels have exactly 5 operating-hours rows (Mon–Fri)', async () => {
    const channels = await prisma.settlementChannel.findMany({
      include: { operatingHours: true },
    });
    for (const ch of channels) {
      expect(ch.operatingHours).toHaveLength(5);
    }
  });
});

// ---------------------------------------------------------------------------
// Task data integrity
// ---------------------------------------------------------------------------

describe('Seed — task data integrity', () => {
  it('every task has a valid JSON array in dependsOnTaskIds', async () => {
    const tasks = await prisma.settlementTask.findMany();
    for (const task of tasks) {
      const parsed: unknown = JSON.parse(task.dependsOnTaskIds);
      expect(Array.isArray(parsed)).toBe(true);
      for (const item of parsed as unknown[]) {
        expect(typeof item).toBe('string');
      }
    }
  });

  it('every taskType value is a recognised TaskType enum member', async () => {
    const validValues = new Set<string>(Object.values(TaskType));
    const tasks = await prisma.settlementTask.findMany();
    for (const task of tasks) {
      expect(validValues.has(task.taskType)).toBe(true);
    }
  });

  it('all tasks marked isRegulatoryHold have taskType regulatoryHold', async () => {
    const holdTasks = await prisma.settlementTask.findMany({
      where: { isRegulatoryHold: true },
    });
    for (const task of holdTasks) {
      expect(task.taskType).toBe(TaskType.REGULATORY_HOLD);
    }
  });

  it('creates exactly 2 regulatory-hold tasks', async () => {
    const count = await prisma.settlementTask.count({
      where: { isRegulatoryHold: true },
    });
    expect(count).toBe(2);
  });

  it('every task endDate is after startDate', async () => {
    const tasks = await prisma.settlementTask.findMany();
    for (const task of tasks) {
      expect(task.endDate.getTime()).toBeGreaterThan(task.startDate.getTime());
    }
  });

  it('every task references an existing trade order and channel', async () => {
    const tasks = await prisma.settlementTask.findMany({
      include: { tradeOrder: true, settlementChannel: true },
    });
    for (const task of tasks) {
      expect(task.tradeOrder).toBeDefined();
      expect(task.settlementChannel).toBeDefined();
    }
  });

  it('dependsOnTaskIds references only existing task IDs', async () => {
    const tasks = await prisma.settlementTask.findMany();
    const allIds = new Set(tasks.map((t) => t.id));
    for (const task of tasks) {
      const ids = JSON.parse(task.dependsOnTaskIds) as string[];
      for (const depId of ids) {
        expect(allIds.has(depId)).toBe(true);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Scenario integrity
// ---------------------------------------------------------------------------

describe('Seed — scenario integrity', () => {
  it('every scenario has a non-empty name and description', async () => {
    const scenarios = await prisma.scenario.findMany();
    for (const sc of scenarios) {
      expect(sc.name.trim().length).toBeGreaterThan(0);
      expect(sc.description.trim().length).toBeGreaterThan(0);
    }
  });

  it('Scenario 8 links two trade orders', async () => {
    const sc = await prisma.scenario.findFirstOrThrow({
      where: { name: { contains: 'Scenario 8' } },
      include: { scenarioOrders: true },
    });
    expect(sc.scenarioOrders).toHaveLength(2);
  });

  it('Scenario 7 links two trade orders', async () => {
    const sc = await prisma.scenario.findFirstOrThrow({
      where: { name: { contains: 'Scenario 7' } },
      include: { scenarioOrders: true },
    });
    expect(sc.scenarioOrders).toHaveLength(2);
  });

  it('all other scenarios link exactly one trade order', async () => {
    const scenarios = await prisma.scenario.findMany({
      where: {
        name: { notIn: ['Scenario 7 — Channel Conflict Resolution', 'Scenario 8 — Cross-Channel Pipeline + Fan-In Regulatory Hold'] },
      },
      include: { scenarioOrders: true },
    });
    for (const sc of scenarios) {
      expect(sc.scenarioOrders).toHaveLength(1);
    }
  });
});
