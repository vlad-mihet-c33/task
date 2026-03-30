import { DateTime } from 'luxon';
import { SettlementTaskDto, SettlementChannelDto } from '@shared/types';
import { AppError, ErrorCode } from '../../errors';
import { ChannelSchedule, isOutsideOperatingHours, isInBlackout } from '../../utils/date-utils';

// ---------------------------------------------------------------------------
// Post-reflow constraint checker
// ---------------------------------------------------------------------------
// Called by reflow.service.ts after scheduling, and importable in tests as
// an assertion helper. Throws AppError on the first violation found.
//
// C1  No two tasks on the same channel have overlapping [startDate, endDate)
// C2  Every task's startDate falls within an operating window of its channel
// C3  No task's startDate falls inside a blackout window of its channel
// C4  Every dependency newEndDate <= task.startDate
// C5  Regulatory hold tasks have the same startDate/endDate as the originals
// ---------------------------------------------------------------------------

export function checkConstraints(
  updatedTasks: SettlementTaskDto[],
  channels: SettlementChannelDto[],
  originalTasks: SettlementTaskDto[],
): void {
  const channelMap = new Map(channels.map((ch) => [ch.docId, ch.data]));
  const taskMap = new Map(updatedTasks.map((t) => [t.docId, t.data]));
  const originalMap = new Map(originalTasks.map((t) => [t.docId, t.data]));

  // ------------------------------------------------------------------
  // C1 — No channel overlap
  // ------------------------------------------------------------------
  const channelTaskGroups = new Map<string, SettlementTaskDto[]>();
  for (const task of updatedTasks) {
    const list = channelTaskGroups.get(task.data.settlementChannelId) ?? [];
    list.push(task);
    channelTaskGroups.set(task.data.settlementChannelId, list);
  }

  for (const [, tasksOnChannel] of channelTaskGroups) {
    const sorted = [...tasksOnChannel].sort(
      (a, b) =>
        DateTime.fromISO(a.data.startDate).valueOf() -
        DateTime.fromISO(b.data.startDate).valueOf(),
    );

    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const aEnd = DateTime.fromISO(a.data.endDate, { zone: 'utc' });
      const bStart = DateTime.fromISO(b.data.startDate, { zone: 'utc' });

      if (aEnd > bStart) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          422,
          `C1 violation: channel overlap between ${a.data.taskReference} and ${b.data.taskReference}`,
        );
      }
    }
  }

  // ------------------------------------------------------------------
  // C2 — Task starts within operating hours, C3 — Not in blackout
  // ------------------------------------------------------------------
  for (const task of updatedTasks) {
    const chData = channelMap.get(task.data.settlementChannelId);
    if (!chData) {
      throw new AppError(
        ErrorCode.CHANNEL_NOT_FOUND,
        404,
        `Channel not found for task ${task.data.taskReference}`,
      );
    }

    const channelSched: ChannelSchedule = {
      id: task.data.settlementChannelId,
      operatingHours: chData.operatingHours,
      blackoutWindows: chData.blackoutWindows,
    };

    const start = DateTime.fromISO(task.data.startDate, { zone: 'utc' });

    if (isOutsideOperatingHours(start, channelSched)) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        422,
        `C2 violation: ${task.data.taskReference} starts outside operating hours (${task.data.startDate})`,
      );
    }

    if (isInBlackout(start, channelSched)) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        422,
        `C3 violation: ${task.data.taskReference} starts during a blackout window (${task.data.startDate})`,
      );
    }
  }

  // ------------------------------------------------------------------
  // C4 — Dependencies satisfied
  // ------------------------------------------------------------------
  for (const task of updatedTasks) {
    const td = task.data;
    const start = DateTime.fromISO(td.startDate, { zone: 'utc' });

    for (const depId of td.dependsOnTaskIds) {
      const dep = taskMap.get(depId);
      if (!dep) continue; // dep is outside the reflowed set — skip

      const depEnd = DateTime.fromISO(dep.endDate, { zone: 'utc' });
      if (depEnd > start) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          422,
          `C4 violation: dependency ${dep.taskReference} ends at ${dep.endDate}, after ${td.taskReference} starts at ${td.startDate}`,
        );
      }
    }
  }

  // ------------------------------------------------------------------
  // C5 — Regulatory hold tasks are unchanged
  // ------------------------------------------------------------------
  for (const task of updatedTasks) {
    if (!task.data.isRegulatoryHold) continue;

    const original = originalMap.get(task.docId);
    if (!original) continue; // not in the original set — nothing to compare

    if (
      task.data.startDate !== original.startDate ||
      task.data.endDate !== original.endDate
    ) {
      throw new AppError(
        ErrorCode.REGULATORY_HOLD_VIOLATION,
        422,
        `C5 violation: regulatory hold ${task.data.taskReference} dates were modified`,
      );
    }
  }
}
