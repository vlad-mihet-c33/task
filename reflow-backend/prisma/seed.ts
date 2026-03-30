import { PrismaClient } from '@prisma/client';
import { TaskType } from '../shared/types';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function d(iso: string): Date {
  return new Date(iso);
}

function deps(...ids: string[]): string {
  return JSON.stringify(ids);
}

// ---------------------------------------------------------------------------
// Reset — deletes all rows in FK-safe order
// ---------------------------------------------------------------------------

export async function resetDatabase(): Promise<void> {
  await prisma.scenarioOrder.deleteMany();
  await prisma.settlementTask.deleteMany();
  await prisma.operatingHours.deleteMany();
  await prisma.blackoutWindow.deleteMany();
  await prisma.scenario.deleteMany();
  await prisma.tradeOrder.deleteMany();
  await prisma.settlementChannel.deleteMany();
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

export async function seed(): Promise<void> {
  await resetDatabase();

  // -------------------------------------------------------------------------
  // Channels
  // -------------------------------------------------------------------------

  // SWIFT: Mon-Fri 08:00-18:00 UTC.  Blackout: Jan 19-20 (Fri–Sat).
  const swift = await prisma.settlementChannel.create({
    data: {
      name: 'SWIFT',
      operatingHours: {
        create: [
          { dayOfWeek: 1, startHour: 8, endHour: 18 }, // Monday
          { dayOfWeek: 2, startHour: 8, endHour: 18 }, // Tuesday
          { dayOfWeek: 3, startHour: 8, endHour: 18 }, // Wednesday
          { dayOfWeek: 4, startHour: 8, endHour: 18 }, // Thursday
          { dayOfWeek: 5, startHour: 8, endHour: 18 }, // Friday
        ],
      },
      blackoutWindows: {
        create: [
          {
            startDate: d('2024-01-19T00:00:00.000Z'), // Friday
            endDate: d('2024-01-20T23:59:59.999Z'),   // Saturday
            reason: 'SWIFT end-of-week maintenance window',
          },
        ],
      },
    },
  });

  // TARGET2: Mon-Fri 07:00-17:00 UTC.  Blackout: Jan 23-24 (Tue–Wed).
  const target2 = await prisma.settlementChannel.create({
    data: {
      name: 'TARGET2',
      operatingHours: {
        create: [
          { dayOfWeek: 1, startHour: 7, endHour: 17 },
          { dayOfWeek: 2, startHour: 7, endHour: 17 },
          { dayOfWeek: 3, startHour: 7, endHour: 17 },
          { dayOfWeek: 4, startHour: 7, endHour: 17 },
          { dayOfWeek: 5, startHour: 7, endHour: 17 },
        ],
      },
      blackoutWindows: {
        create: [
          {
            startDate: d('2024-01-23T00:00:00.000Z'), // Tuesday
            endDate: d('2024-01-24T23:59:59.999Z'),   // Wednesday
            reason: 'TARGET2 quarterly infrastructure maintenance',
          },
        ],
      },
    },
  });

  // FedWire: Mon-Fri 09:00-18:00 UTC.  No blackout windows.
  const fedwire = await prisma.settlementChannel.create({
    data: {
      name: 'FedWire',
      operatingHours: {
        create: [
          { dayOfWeek: 1, startHour: 9, endHour: 18 },
          { dayOfWeek: 2, startHour: 9, endHour: 18 },
          { dayOfWeek: 3, startHour: 9, endHour: 18 },
          { dayOfWeek: 4, startHour: 9, endHour: 18 },
          { dayOfWeek: 5, startHour: 9, endHour: 18 },
        ],
      },
    },
  });

  // -------------------------------------------------------------------------
  // Trade Orders
  // -------------------------------------------------------------------------

  const trd001 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-001',
      instrumentId: 'AAPL',
      quantity: 1000,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd002 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-002',
      instrumentId: 'EUR/USD',
      quantity: 500000,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd003 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-003',
      instrumentId: 'TSLA',
      quantity: 200,
      settlementDate: d('2024-01-17T00:00:00.000Z'),
    },
  });

  const trd004 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-004',
      instrumentId: 'GBP/JPY',
      quantity: 250000,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd005 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-005',
      instrumentId: 'MSFT',
      quantity: 1500,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd006 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-006',
      instrumentId: 'DAX',
      quantity: 800,
      settlementDate: d('2024-01-22T00:00:00.000Z'),
    },
  });

  const trd007 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-007',
      instrumentId: 'AMZN',
      quantity: 300,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd008 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-008',
      instrumentId: 'GOOGL',
      quantity: 150,
      settlementDate: d('2024-01-16T00:00:00.000Z'),
    },
  });

  const trd009 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-009',
      instrumentId: 'BTC-USD',
      quantity: 50,
      settlementDate: d('2024-01-17T00:00:00.000Z'),
    },
  });

  const trd010 = await prisma.tradeOrder.create({
    data: {
      tradeOrderNumber: 'TRD-20240115-010',
      instrumentId: 'SGD/USD',
      quantity: 300000,
      settlementDate: d('2024-01-17T00:00:00.000Z'),
    },
  });

  // -------------------------------------------------------------------------
  // Settlement Tasks
  // -------------------------------------------------------------------------

  // --- Scenario 1: Simple single-task baseline (TRD-001, SWIFT) ---
  // One marginCheck, no dependencies, comfortably within SWIFT hours.
  const task01 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-001',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd001.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T08:00:00.000Z'),
      endDate: d('2024-01-15T08:35:00.000Z'), // 5 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // --- Scenario 2: Linear chain A→B→C (TRD-002, TARGET2) ---
  // complianceScreen → marginCheck → fundTransfer
  const task02 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-002',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd002.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T07:00:00.000Z'),
      endDate: d('2024-01-15T07:45:00.000Z'), // 0 prep + 45 processing
      durationMinutes: 45,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task03 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-003',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd002.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T07:45:00.000Z'),
      endDate: d('2024-01-15T08:20:00.000Z'), // 5 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task02.id),
    },
  });

  const task04 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-004',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd002.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T08:20:00.000Z'),
      endDate: d('2024-01-15T09:30:00.000Z'), // 10 prep + 60 processing
      durationMinutes: 60,
      prepTimeMinutes: 10,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task03.id),
    },
  });

  // --- Scenario 3: Diamond dependency (TRD-003, multi-channel) ---
  // marginCheck → (complianceScreen [SWIFT] + reconciliation [FedWire]) → disbursement [TARGET2]
  // Branches run in parallel on different channels; disbursement waits for both.
  const task05 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-005',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd003.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T09:00:00.000Z'),
      endDate: d('2024-01-15T09:20:00.000Z'), // 0 prep + 20 processing
      durationMinutes: 20,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Branch A — complianceScreen on SWIFT (40 min + 5 prep)
  const task06 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-006',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd003.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T09:20:00.000Z'),
      endDate: d('2024-01-15T10:05:00.000Z'), // 5 prep + 40 processing
      durationMinutes: 40,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task05.id),
    },
  });

  // Branch B — reconciliation on FedWire (30 min, 0 prep) — parallel with task06
  const task07 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-007',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd003.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-15T09:20:00.000Z'),
      endDate: d('2024-01-15T09:50:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task05.id),
    },
  });

  // Merge — disbursement on TARGET2, waits for both branches (10 prep + 60 processing)
  const task08 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-008',
      taskType: TaskType.DISBURSEMENT,
      tradeOrderId: trd003.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T10:05:00.000Z'), // starts after the slower branch (task06)
      endDate: d('2024-01-15T11:15:00.000Z'),   // 10 prep + 60 processing
      durationMinutes: 60,
      prepTimeMinutes: 10,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task06.id, task07.id),
    },
  });

  // --- Scenario 4: Regulatory hold chain (TRD-004, SWIFT) ---
  // complianceScreen → regulatoryHold (isRegulatoryHold=true, cannot be rescheduled)
  const task09 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-009',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd004.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T10:00:00.000Z'),
      endDate: d('2024-01-15T10:30:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Regulatory hold — 120 min duration, must not be rescheduled
  const task10 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-010',
      taskType: TaskType.REGULATORY_HOLD,
      tradeOrderId: trd004.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T10:30:00.000Z'),
      endDate: d('2024-01-15T12:30:00.000Z'), // 0 prep + 120 processing
      durationMinutes: 120,
      prepTimeMinutes: 0,
      isRegulatoryHold: true,
      dependsOnTaskIds: deps(task09.id),
    },
  });

  // --- Scenario 5: Operating hours boundary crossing (TRD-005, SWIFT) ---
  // Task starts at 17:00, prep=5, duration=90.  SWIFT closes at 18:00.
  // 5 min prep:  17:00–17:05
  // Processing:  17:05–18:00  (55 min completed, 35 min remaining)
  //              pauses at channel close, resumes next day at 08:00
  //              08:00–08:35  (35 min to complete)
  // endDate = 2024-01-16T08:35:00Z
  const task11 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-011',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd005.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T17:00:00.000Z'),
      endDate: d('2024-01-16T08:35:00.000Z'), // spans overnight operating-hours gap
      durationMinutes: 90,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // A reconciliation that must wait for the overnight fund transfer to complete.
  const task12 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-012',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd005.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-16T08:35:00.000Z'),
      endDate: d('2024-01-16T09:05:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task11.id),
    },
  });

  // --- Scenario 6: Blackout window avoidance (TRD-006, SWIFT) ---
  // SWIFT blackout: Jan 19-20.  task13 runs Jan 18 (Thu), task14 originally
  // targeted Jan 19 but the blackout forces it to Jan 22 (Mon).
  const task13 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-013',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd006.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-18T08:00:00.000Z'),
      endDate: d('2024-01-18T08:35:00.000Z'), // 5 prep + 30 processing (Thu, before blackout)
      durationMinutes: 30,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Already placed post-blackout (reflowed to 2024-01-22 Mon) — long duration to stress-test.
  const task14 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-014',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd006.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-22T08:00:00.000Z'), // Monday after blackout weekend
      endDate: d('2024-01-22T09:30:00.000Z'),   // 0 prep + 90 processing
      durationMinutes: 90,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task13.id),
    },
  });

  // --- Scenario 7: Channel conflict resolution (TRD-007 + TRD-008, SWIFT) ---
  // Both trades originally target the same SWIFT slot; conflict resolved by serialising.
  const task15 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-015',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd007.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T10:00:00.000Z'),
      endDate: d('2024-01-15T10:50:00.000Z'), // 5 prep + 45 processing
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // task16 bumped to start immediately after task15 ends (conflict resolved).
  const task16 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-016',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd008.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T10:50:00.000Z'),
      endDate: d('2024-01-15T11:40:00.000Z'), // 5 prep + 45 processing
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // --- Scenario 8: Cross-channel pipeline + parallel tasks (TRD-009 + TRD-010) ---
  // TRD-009: marginCheck [SWIFT] → fundTransfer [FedWire] → reconciliation [TARGET2]
  const task17 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-017',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd009.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T11:00:00.000Z'),
      endDate: d('2024-01-15T11:20:00.000Z'), // 0 prep + 20 processing
      durationMinutes: 20,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task18 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-018',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd009.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-15T11:20:00.000Z'),
      endDate: d('2024-01-15T12:30:00.000Z'), // 10 prep + 60 processing
      durationMinutes: 60,
      prepTimeMinutes: 10,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task17.id),
    },
  });

  const task19 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-019',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd009.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T12:30:00.000Z'),
      endDate: d('2024-01-15T13:20:00.000Z'), // 5 prep + 45 processing
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task18.id),
    },
  });

  // TRD-010: two parallel tasks (complianceScreen + marginCheck) then regulatoryHold then disbursement.
  // Demonstrates fan-in with regulatory hold that itself cannot be rescheduled.
  const task20 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-020',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd010.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-16T07:00:00.000Z'),
      endDate: d('2024-01-16T07:30:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Runs in parallel with task20 on a different channel (FedWire).
  const task21 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-021',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd010.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T09:00:00.000Z'),
      endDate: d('2024-01-16T09:20:00.000Z'), // 0 prep + 20 processing
      durationMinutes: 20,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Regulatory hold on TARGET2, waits for both parallel tasks to complete.
  const task22 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-022',
      taskType: TaskType.REGULATORY_HOLD,
      tradeOrderId: trd010.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-16T09:20:00.000Z'), // after slower parallel branch
      endDate: d('2024-01-16T13:35:00.000Z'),   // 15 prep + 240 processing
      durationMinutes: 240,
      prepTimeMinutes: 15,
      isRegulatoryHold: true,
      dependsOnTaskIds: deps(task20.id, task21.id),
    },
  });

  // Final disbursement — depends on the regulatory hold completing.
  const task23 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-023',
      taskType: TaskType.DISBURSEMENT,
      tradeOrderId: trd010.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-16T13:35:00.000Z'),
      endDate: d('2024-01-16T14:05:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task22.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenarios
  // -------------------------------------------------------------------------

  await prisma.scenario.create({
    data: {
      name: 'Scenario 1 — Simple Baseline',
      description:
        'A single marginCheck task with no dependencies. ' +
        'Validates the happy path: task runs within SWIFT operating hours and settles on T+1.',
      scenarioOrders: { create: [{ tradeOrderId: trd001.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 2 — Linear Dependency Chain',
      description:
        'Three tasks in strict sequence on TARGET2: complianceScreen → marginCheck → fundTransfer. ' +
        'Each task must complete before the next may begin.',
      scenarioOrders: { create: [{ tradeOrderId: trd002.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 3 — Diamond Dependency',
      description:
        'marginCheck fans out to two parallel branches (complianceScreen on SWIFT, reconciliation on FedWire) ' +
        'then fans back in to a disbursement on TARGET2. Tests parallel scheduling and merge-node handling.',
      scenarioOrders: { create: [{ tradeOrderId: trd003.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 4 — Regulatory Hold',
      description:
        'complianceScreen followed by a regulatoryHold task (isRegulatoryHold=true). ' +
        'The hold must not be rescheduled by the reflow algorithm under any circumstances.',
      scenarioOrders: { create: [{ tradeOrderId: trd004.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 5 — Operating Hours Boundary',
      description:
        'A fundTransfer starts at 17:00 UTC and requires 90 minutes of SWIFT processing time. ' +
        'SWIFT closes at 18:00, so processing pauses overnight and resumes at 08:00 the next day. ' +
        'A reconciliation task then waits for the overnight transfer to complete.',
      scenarioOrders: { create: [{ tradeOrderId: trd005.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 6 — Blackout Window Avoidance',
      description:
        'A marginCheck runs on Thursday Jan 18. The dependent fundTransfer was originally targeted ' +
        'at Jan 19 (Friday) but SWIFT is blacked out Jan 19-20. After reflow it lands on Jan 22 (Monday).',
      scenarioOrders: { create: [{ tradeOrderId: trd006.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 7 — Channel Conflict Resolution',
      description:
        'Two independent trade orders (AMZN and GOOGL) both schedule a marginCheck on SWIFT ' +
        'at the same time. Conflict resolution serialises them back-to-back.',
      scenarioOrders: {
        create: [{ tradeOrderId: trd007.id }, { tradeOrderId: trd008.id }],
      },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 8 — Cross-Channel Pipeline + Fan-In Regulatory Hold',
      description:
        'BTC-USD flows through three channels in sequence (SWIFT → FedWire → TARGET2). ' +
        'SGD/USD runs two parallel pre-checks (TARGET2 + FedWire) that fan into a ' +
        'regulatory hold, followed by a disbursement. Tests cross-channel dependencies ' +
        'and the interaction between parallelism and regulatory constraints.',
      scenarioOrders: {
        create: [{ tradeOrderId: trd009.id }, { tradeOrderId: trd010.id }],
      },
    },
  });

  // -------------------------------------------------------------------------
  // Additional Trade Orders (Scenarios 9–16)
  // -------------------------------------------------------------------------

  const trd011 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-011', instrumentId: 'NVDA', quantity: 400,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd012 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240122-012', instrumentId: 'SAP', quantity: 600,
            settlementDate: d('2024-01-29T00:00:00.000Z') },
  });
  const trd013 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-013', instrumentId: 'IBM', quantity: 200,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd014 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-014', instrumentId: 'AMD', quantity: 900,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd015 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-015', instrumentId: 'INTC', quantity: 750,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd016 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-016', instrumentId: 'ORCL', quantity: 500,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd017 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240116-017', instrumentId: 'NFLX', quantity: 100,
            settlementDate: d('2024-01-17T00:00:00.000Z') },
  });
  const trd018 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240116-018', instrumentId: 'META', quantity: 250,
            settlementDate: d('2024-01-17T00:00:00.000Z') },
  });
  const trd019 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-019', instrumentId: 'PYPL', quantity: 1200,
            settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd020 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240118-020', instrumentId: 'COIN', quantity: 80,
            settlementDate: d('2024-01-24T00:00:00.000Z') },
  });

  // -------------------------------------------------------------------------
  // Scenario 9 — SLA Breach
  // NVDA trade starts its pipeline late (14:00 Jan 15).
  // The fund transfer spans overnight; the final step ends Jan 16 at ~11:00 —
  // well past the T+1 settlement deadline of Jan 16 00:00Z → SLA breach.
  // -------------------------------------------------------------------------

  const task24 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-024',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd011.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T14:00:00.000Z'),
      endDate:   d('2024-01-15T18:00:00.000Z'), // 0 prep + 240 processing (fills SWIFT day)
      durationMinutes: 240,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task25 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-025',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd011.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-16T08:00:00.000Z'),
      endDate:   d('2024-01-16T09:00:00.000Z'), // 0 prep + 60 processing
      durationMinutes: 60,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task24.id),
    },
  });

  const task26 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-026',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd011.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-16T09:00:00.000Z'),
      endDate:   d('2024-01-16T11:00:00.000Z'), // 0 prep + 120 processing — ends AFTER settlement deadline
      durationMinutes: 120,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task25.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 10 — TARGET2 Blackout Cascade
  // SAP trade: long compliance screen fills Monday Jan 22.
  // The dependent fund transfer is originally seeded for Tue Jan 23 —
  // inside the TARGET2 blackout (Jan 23–24) → reflow pushes it to Thu Jan 25.
  // -------------------------------------------------------------------------

  const task27 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240122-027',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd012.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-22T07:00:00.000Z'),
      endDate:   d('2024-01-22T17:00:00.000Z'), // 0 prep + 600 processing (fills TARGET2 Mon)
      durationMinutes: 600,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task28 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240122-028',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd012.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-23T07:00:00.000Z'), // inside TARGET2 blackout → reflow → Jan 25
      endDate:   d('2024-01-23T09:00:00.000Z'),
      durationMinutes: 120,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task27.id),
    },
  });

  const task29 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240122-029',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd012.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-23T09:00:00.000Z'), // also inside blackout → moves to Jan 25 after task28
      endDate:   d('2024-01-23T09:30:00.000Z'),
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task28.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 11 — FedWire Snap-to-Open
  // IBM tasks are seeded with a 07:00 start — before FedWire opens at 09:00.
  // Reflow snaps them forward; the dependent task follows.
  // -------------------------------------------------------------------------

  const task30 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-030',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd013.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-15T07:00:00.000Z'), // before FedWire opens (09:00) → snaps to 09:00
      endDate:   d('2024-01-15T07:30:00.000Z'),
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task31 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-031',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd013.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-15T07:30:00.000Z'), // dep on task30 → also pushed forward
      endDate:   d('2024-01-15T08:30:00.000Z'),
      durationMinutes: 60,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task30.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 12 — Three-Way Channel Contention
  // AMD, INTC, ORCL all schedule a marginCheck on SWIFT at 13:00 Jan 15.
  // Conflict resolution serialises them back-to-back (50-min slots each).
  // -------------------------------------------------------------------------

  const task32 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-032',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd014.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T13:00:00.000Z'),
      endDate:   d('2024-01-15T13:50:00.000Z'), // 5 prep + 45 processing
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task33 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-033',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd015.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T13:00:00.000Z'), // conflicts with task32
      endDate:   d('2024-01-15T13:50:00.000Z'),
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task34 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-034',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd016.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T13:00:00.000Z'), // conflicts with both above
      endDate:   d('2024-01-15T13:50:00.000Z'),
      durationMinutes: 45,
      prepTimeMinutes: 5,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 13 — Heavy Prep Time Chain
  // NFLX: 5-task chain on FedWire, each with 20-min prep + 20-min processing.
  // Demonstrates how prep time accumulates through the dependency chain.
  // -------------------------------------------------------------------------

  const task35 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-035',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd017.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T09:00:00.000Z'),
      endDate:   d('2024-01-16T09:40:00.000Z'), // 20 prep + 20 processing
      durationMinutes: 20,
      prepTimeMinutes: 20,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task36 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-036',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd017.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T09:40:00.000Z'),
      endDate:   d('2024-01-16T10:20:00.000Z'), // 20 prep + 20 processing
      durationMinutes: 20,
      prepTimeMinutes: 20,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task35.id),
    },
  });

  const task37 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-037',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd017.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T10:20:00.000Z'),
      endDate:   d('2024-01-16T11:00:00.000Z'),
      durationMinutes: 20,
      prepTimeMinutes: 20,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task36.id),
    },
  });

  const task38 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-038',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd017.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T11:00:00.000Z'),
      endDate:   d('2024-01-16T11:40:00.000Z'),
      durationMinutes: 20,
      prepTimeMinutes: 20,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task37.id),
    },
  });

  const task39 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-039',
      taskType: TaskType.DISBURSEMENT,
      tradeOrderId: trd017.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-16T11:40:00.000Z'),
      endDate:   d('2024-01-16T12:20:00.000Z'),
      durationMinutes: 20,
      prepTimeMinutes: 20,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task38.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 14 — TARGET2 Evening Pause
  // META fund transfer starts at 15:00 and needs 150 min on TARGET2 (closes 17:00).
  // 120 min consumed by 17:00; remaining 30 min resume at 07:00 Jan 17.
  // -------------------------------------------------------------------------

  const task40 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-040',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd018.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-16T15:00:00.000Z'),
      endDate:   d('2024-01-17T07:30:00.000Z'), // pauses at 17:00, resumes 07:00 next day
      durationMinutes: 150,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task41 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240116-041',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd018.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-17T07:30:00.000Z'),
      endDate:   d('2024-01-17T08:00:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task40.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 15 — Four-Hop Cross-Channel Pipeline
  // PYPL: SWIFT → TARGET2 → FedWire → SWIFT.
  // Each hop uses a different channel with its own opening time and rules.
  // -------------------------------------------------------------------------

  const task42 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-042',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd019.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T08:00:00.000Z'),
      endDate:   d('2024-01-15T08:30:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  const task43 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-043',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd019.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-15T08:30:00.000Z'), // TARGET2 open 07:00 ✓
      endDate:   d('2024-01-15T09:00:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task42.id),
    },
  });

  const task44 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-044',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd019.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-15T09:00:00.000Z'), // FedWire opens exactly at 09:00 ✓
      endDate:   d('2024-01-15T10:10:00.000Z'), // 10 prep + 60 processing
      durationMinutes: 60,
      prepTimeMinutes: 10,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task43.id),
    },
  });

  const task45 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-045',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd019.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T10:10:00.000Z'),
      endDate:   d('2024-01-15T10:40:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task44.id),
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 16 — Blackout Splits a Diamond
  // COIN: marginCheck fans out to two branches.
  //   Branch A (FedWire): fast — completes Jan 18 morning.
  //   Branch B (SWIFT):   slow — SWIFT blackout Jan 19-20 blocks it until Jan 22.
  // Merge node (disbursement) must wait for both → lands Jan 22 after blackout.
  // -------------------------------------------------------------------------

  const task46 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240118-046',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd020.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-18T08:00:00.000Z'), // Thursday
      endDate:   d('2024-01-18T08:30:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(),
    },
  });

  // Branch A — FedWire (fast, no blackout)
  const task47 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240118-047',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd020.id,
      settlementChannelId: fedwire.id,
      startDate: d('2024-01-18T09:00:00.000Z'), // FedWire opens 09:00
      endDate:   d('2024-01-18T10:30:00.000Z'), // 0 prep + 90 processing
      durationMinutes: 90,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task46.id),
    },
  });

  // Branch B — SWIFT, long task that bleeds into the blackout window
  const task48 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240118-048',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd020.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-18T08:30:00.000Z'),
      endDate:   d('2024-01-22T08:00:00.000Z'), // 570 min Thu + 30 min Mon after blackout weekend
      durationMinutes: 600,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task46.id),
    },
  });

  // Merge — waits for both branches (slow branch = task48, ends Jan 22)
  const task49 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240122-049',
      taskType: TaskType.DISBURSEMENT,
      tradeOrderId: trd020.id,
      settlementChannelId: target2.id,
      startDate: d('2024-01-22T08:00:00.000Z'),
      endDate:   d('2024-01-22T08:30:00.000Z'), // 0 prep + 30 processing
      durationMinutes: 30,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps(task47.id, task48.id),
    },
  });

  // -------------------------------------------------------------------------
  // New Scenarios 9–16
  // -------------------------------------------------------------------------

  await prisma.scenario.create({
    data: {
      name: 'Scenario 9 — SLA Breach',
      description:
        'NVDA pipeline starts late (14:00 Jan 15). The compliance screen fills the rest of the SWIFT day; ' +
        'margin check and fund transfer run Jan 16 — finishing at 11:00, well past the T+1 settlement ' +
        'deadline of Jan 16 00:00Z. The metrics panel will show an SLA breach.',
      scenarioOrders: { create: [{ tradeOrderId: trd011.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 10 — TARGET2 Blackout Cascade',
      description:
        'SAP trade: a 600-min compliance screen fills all of Monday Jan 22 on TARGET2. ' +
        'The dependent fund transfer + reconciliation are seeded for Tuesday Jan 23 — ' +
        'inside the TARGET2 maintenance blackout (Jan 23–24). Reflow pushes them to Thursday Jan 25.',
      scenarioOrders: { create: [{ tradeOrderId: trd012.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 11 — FedWire Snap-to-Open',
      description:
        'IBM tasks are seeded with a 07:00 start — two hours before FedWire opens at 09:00. ' +
        'Reflow snaps the first task forward to 09:00 (OUTSIDE_OPERATING_HOURS), ' +
        'and the dependent fund transfer follows.',
      scenarioOrders: { create: [{ tradeOrderId: trd013.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 12 — Three-Way Channel Contention',
      description:
        'AMD, INTC, and ORCL each schedule a 50-min marginCheck on SWIFT at exactly 13:00 Jan 15. ' +
        'All three overlap. Reflow serialises them into back-to-back 50-min slots: 13:00, 13:50, 14:40.',
      scenarioOrders: {
        create: [
          { tradeOrderId: trd014.id },
          { tradeOrderId: trd015.id },
          { tradeOrderId: trd016.id },
        ],
      },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 13 — Heavy Prep Time Chain',
      description:
        'NFLX: five-task chain on FedWire, each with 20-min prep + 20-min processing. ' +
        'Prep time is consumed before each task starts, so the 200-min chain actually ' +
        'takes 200 minutes of wall-clock time. Illustrates how prep accumulates.',
      scenarioOrders: { create: [{ tradeOrderId: trd017.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 14 — TARGET2 Evening Pause',
      description:
        'META fund transfer starts at 15:00 on TARGET2 (closes 17:00) and needs 150 minutes. ' +
        '120 minutes are consumed by close; the remaining 30 minutes resume at 07:00 Jan 17. ' +
        'The dependent reconciliation follows after the overnight pause.',
      scenarioOrders: { create: [{ tradeOrderId: trd018.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 15 — Four-Hop Cross-Channel Pipeline',
      description:
        'PYPL hops through all three channels in sequence: SWIFT → TARGET2 → FedWire → SWIFT. ' +
        'Each channel has different opening hours; the FedWire hop has prep time. ' +
        'Tests cross-channel dependency scheduling in a single linear pipeline.',
      scenarioOrders: { create: [{ tradeOrderId: trd019.id }] },
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 16 — Blackout Splits a Diamond',
      description:
        'COIN marginCheck fans out to two branches: Branch A (FedWire, 90 min) completes ' +
        'Thursday Jan 18. Branch B (SWIFT, 600 min) bleeds into the SWIFT blackout Jan 19–20 ' +
        'and only completes Monday Jan 22. The disbursement merge node must wait for the slow branch, ' +
        'demonstrating how a blackout in one leg delays the entire diamond.',
      scenarioOrders: { create: [{ tradeOrderId: trd020.id }] },
    },
  });

  // -------------------------------------------------------------------------
  // Scenario 17 — End-of-Day Rush: 4 trades, 8 tasks, all targeting SWIFT at 16:00
  //
  // Four banks submit their settlement pipelines simultaneously at market close.
  // All 8 tasks are seeded starting at 16:00 Jan 15 on SWIFT — pure chaos.
  // SWIFT closes at 18:00: only 2 tasks fit before close.
  // The rest spill to Jan 16, cascading their dependents throughout the morning.
  // TRD-021 and TRD-022 have T+1 deadline Jan 16 → SLA breach.
  // TRD-023 and TRD-024 have T+2 deadline Jan 17 → no breach.
  // -------------------------------------------------------------------------

  const trd021 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-021', instrumentId: 'TSMC',
            quantity: 10000, settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd022 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-022', instrumentId: 'ASML',
            quantity: 500,   settlementDate: d('2024-01-16T00:00:00.000Z') },
  });
  const trd023 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-023', instrumentId: 'LVMH',
            quantity: 2000,  settlementDate: d('2024-01-17T00:00:00.000Z') },
  });
  const trd024 = await prisma.tradeOrder.create({
    data: { tradeOrderNumber: 'TRD-20240115-024', instrumentId: 'BMW',
            quantity: 1500,  settlementDate: d('2024-01-17T00:00:00.000Z') },
  });

  // ── Layer 1: four independent tasks, all seeded at 16:00 ──

  const task50 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-050',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd021.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T16:00:00.000Z'),
      endDate:   d('2024-01-15T17:00:00.000Z'), // 60 min — fits before SWIFT close
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(),
    },
  });

  const task51 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-051',
      taskType: TaskType.COMPLIANCE_SCREEN,
      tradeOrderId: trd022.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T16:00:00.000Z'), // conflict with task50
      endDate:   d('2024-01-15T17:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(),
    },
  });

  const task52 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-052',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd023.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T16:00:00.000Z'), // conflict — spills to Jan 16
      endDate:   d('2024-01-15T17:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(),
    },
  });

  const task53 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-053',
      taskType: TaskType.MARGIN_CHECK,
      tradeOrderId: trd024.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T16:00:00.000Z'), // conflict — spills to Jan 16
      endDate:   d('2024-01-15T17:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(),
    },
  });

  // ── Layer 2: dependent tasks, all seeded at 17:00 — same chaos ──

  const task54 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-054',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd021.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T17:00:00.000Z'), // dep on task50 — ends up Jan 16 10:00
      endDate:   d('2024-01-15T18:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(task50.id),
    },
  });

  const task55 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-055',
      taskType: TaskType.FUND_TRANSFER,
      tradeOrderId: trd022.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T17:00:00.000Z'), // dep on task51 — ends up Jan 16 11:00
      endDate:   d('2024-01-15T18:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(task51.id),
    },
  });

  const task56 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-056',
      taskType: TaskType.DISBURSEMENT,
      tradeOrderId: trd023.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T17:00:00.000Z'), // dep on task52 — ends up Jan 16 12:00
      endDate:   d('2024-01-15T18:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(task52.id),
    },
  });

  const task57 = await prisma.settlementTask.create({
    data: {
      taskReference: 'STL-20240115-057',
      taskType: TaskType.RECONCILIATION,
      tradeOrderId: trd024.id,
      settlementChannelId: swift.id,
      startDate: d('2024-01-15T17:00:00.000Z'), // dep on task53 — ends up Jan 16 13:00
      endDate:   d('2024-01-15T18:00:00.000Z'),
      durationMinutes: 60, prepTimeMinutes: 0,
      isRegulatoryHold: false, dependsOnTaskIds: deps(task53.id),
    },
  });

  await prisma.scenario.create({
    data: {
      name: 'Scenario 17 — End-of-Day Rush',
      description:
        'Four banks (TSMC, ASML, LVMH, BMW) all submit their settlement pipelines at 16:00 — ' +
        'market close. All 8 tasks are seeded simultaneously on SWIFT, which closes at 18:00. ' +
        'Only 2 tasks fit before close; the rest spill to Jan 16. ' +
        'TSMC and ASML miss their T+1 settlement deadline → SLA breach. ' +
        'LVMH and BMW have T+2 deadlines and are unaffected.',
      scenarioOrders: {
        create: [
          { tradeOrderId: trd021.id },
          { tradeOrderId: trd022.id },
          { tradeOrderId: trd023.id },
          { tradeOrderId: trd024.id },
        ],
      },
    },
  });

  // Suppress unused variable warnings — IDs are captured for dependsOnTaskIds above.
  void [task01, task12, task23, task26, task29, task31, task39, task41, task45, task49, task57];

  console.log('Seed complete.');
  console.log(
    `  Channels: 3 (SWIFT, TARGET2, FedWire)\n` +
    `  Trade orders: 20\n` +
    `  Settlement tasks: 49\n` +
    `  Scenarios: 16`,
  );
}

// ---------------------------------------------------------------------------
// Entry point (direct execution only — not triggered when imported in tests)
// ---------------------------------------------------------------------------

if (require.main === module) {
  seed()
    .catch((e: unknown) => {
      console.error('Seed failed:', e);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect().catch(() => undefined);
    });
}
