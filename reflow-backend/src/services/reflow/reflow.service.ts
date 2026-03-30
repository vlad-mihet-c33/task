import { DateTime } from 'luxon';
import {
  ReflowRequestDto,
  ReflowResultDto,
  TaskChangeDto,
  SlaBreachDto,
  ReflowMetricsDto,
  SettlementTaskDto,
  ChangeReason,
  ExplanationCode,
  ExplanationMessages,
  ExplanationLine,
} from '@shared/types';
import { AppError, ErrorCode } from '../../errors';
import {
  ChannelSchedule,
  snapToNextOperatingWindow,
  skipAllBlackouts,
  advanceWithinOperatingHours,
  calculateEndWithOperatingHours,
  computeAvailableMinutes,
} from '../../utils/date-utils';
import { topologicalSort } from './dag.service';
import { checkConstraints } from './constraint-checker';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isoToUtc(iso: string): DateTime {
  return DateTime.fromISO(iso, { zone: 'utc' });
}

function buildRescheduledMessage(
  taskRef: string,
  reasons: ChangeReason[],
  delayMinutes: number,
): string {
  const direction = delayMinutes >= 0 ? 'pushed later' : 'pulled earlier';
  const absDelay = Math.abs(Math.round(delayMinutes));
  const reasonStr = reasons
    .map((r) => r.toLowerCase().replace(/_/g, ' '))
    .join(', ');
  return `${taskRef} ${direction} by ${absDelay} min (${reasonStr}).`;
}

function emptyResult(): ReflowResultDto {
  return {
    updatedTasks: [],
    changes: [],
    metrics: {
      totalDelayMinutes: 0,
      tasksAffected: 0,
      channelUtilization: {},
      slaBreaches: [],
    },
    explanationLines: [],
  };
}

// ---------------------------------------------------------------------------
// runReflow
// ---------------------------------------------------------------------------

export function runReflow(request: ReflowRequestDto): ReflowResultDto {
  const { settlementTasks, settlementChannels, tradeOrders, anchorTime } =
    request;

  if (settlementTasks.length === 0) return emptyResult();

  // --- Build lookup maps ---
  const channelMap = new Map<string, ChannelSchedule>(
    settlementChannels.map((ch) => [
      ch.docId,
      {
        id: ch.docId,
        operatingHours: ch.data.operatingHours,
        blackoutWindows: ch.data.blackoutWindows,
      },
    ]),
  );

  const tradeOrderMap = new Map(tradeOrders.map((to) => [to.docId, to]));
  const originalTaskMap = new Map(settlementTasks.map((t) => [t.docId, t]));

  // --- Compute T0 ---
  const t0: DateTime = anchorTime
    ? isoToUtc(anchorTime)
    : settlementTasks.reduce<DateTime>((min, t) => {
        const dt = isoToUtc(t.data.startDate);
        return dt < min ? dt : min;
      }, isoToUtc(settlementTasks[0].data.startDate));

  // --- Step 1: Topological sort (throws CIRCULAR_DEPENDENCY if cyclic) ---
  const topoOrder = topologicalSort(settlementTasks);

  // --- Step 2: Initialise channel nextFreeAt ---
  const nextFreeAt = new Map<string, DateTime>();
  for (const [channelId, channel] of channelMap) {
    nextFreeAt.set(channelId, snapToNextOperatingWindow(t0, channel));
  }

  // --- Step 3: Schedule each task in topological order ---
  const newEndDates = new Map<string, DateTime>();   // taskId → scheduled endDate
  const newStartDates = new Map<string, DateTime>(); // taskId → scheduled startDate

  const changes: TaskChangeDto[] = [];
  const explanationLines: ExplanationLine[] = [];

  for (const taskDto of topoOrder) {
    const task = taskDto.data;
    const originalStart = isoToUtc(task.startDate);
    const originalEnd = isoToUtc(task.endDate);

    const channel = channelMap.get(task.settlementChannelId);
    if (!channel) {
      throw new AppError(
        ErrorCode.CHANNEL_NOT_FOUND,
        404,
        `Channel not found: ${task.settlementChannelId}`,
      );
    }

    // --- Regulatory hold: preserve original dates, check for violations ---
    if (task.isRegulatoryHold) {
      let depEnd = t0;
      for (const depId of task.dependsOnTaskIds) {
        const de = newEndDates.get(depId) ?? t0;
        if (de > depEnd) depEnd = de;
      }

      if (depEnd > originalStart) {
        throw new AppError(
          ErrorCode.REGULATORY_HOLD_VIOLATION,
          422,
          `Regulatory hold ${task.taskReference} cannot be rescheduled but its ` +
            `dependency completed at ${depEnd.toISO()}, after hold start ${task.startDate}`,
        );
      }

      newEndDates.set(taskDto.docId, originalEnd);
      newStartDates.set(taskDto.docId, originalStart);

      explanationLines.push({
        code: ExplanationCode.REGULATORY_HOLD_PRESERVED,
        taskId: taskDto.docId,
        taskReference: task.taskReference,
        message: ExplanationMessages[ExplanationCode.REGULATORY_HOLD_PRESERVED],
      });
      continue;
    }

    const reasons = new Set<ChangeReason>();

    // --- 1. Dependency constraint ---
    let depEnd = t0;
    for (const depId of task.dependsOnTaskIds) {
      const de = newEndDates.get(depId) ?? t0;
      if (de > depEnd) depEnd = de;
    }
    // Only attribute DEPENDENCY_DELAYED when actual deps exist and they caused the shift
    if (task.dependsOnTaskIds.length > 0 && depEnd > originalStart) {
      reasons.add(ChangeReason.DEPENDENCY_DELAYED);
    }

    // --- 2. Channel conflict constraint ---
    const channelFree = nextFreeAt.get(task.settlementChannelId) ?? t0;
    if (channelFree > depEnd && channelFree > originalStart) {
      reasons.add(ChangeReason.CHANNEL_CONFLICT);
    }

    let earliestStart: DateTime =
      depEnd > channelFree ? depEnd : channelFree;

    // --- 3. Snap to next operating window ---
    const preSnap = earliestStart;
    earliestStart = snapToNextOperatingWindow(earliestStart, channel);
    if (earliestStart > preSnap) {
      reasons.add(ChangeReason.OUTSIDE_OPERATING_HOURS);
    }

    // --- 4. Skip all blackout windows ---
    const preBlackout = earliestStart;
    earliestStart = skipAllBlackouts(earliestStart, channel);
    if (earliestStart > preBlackout) {
      reasons.add(ChangeReason.BLACKOUT_WINDOW);
    }

    // --- 5. Prep time (occupies channel before processing begins) ---
    const taskStartDate = earliestStart; // DTO.startDate = when prep begins
    let processingStart: DateTime;

    if (task.prepTimeMinutes > 0) {
      reasons.add(ChangeReason.PREP_TIME);
      processingStart = advanceWithinOperatingHours(
        earliestStart,
        task.prepTimeMinutes,
        channel,
      );
    } else {
      processingStart = earliestStart;
    }

    // --- 6. Compute end date ---
    const newEndDate = calculateEndWithOperatingHours(
      processingStart,
      task.durationMinutes,
      channel,
    );

    // --- 7. Register channel occupancy ---
    nextFreeAt.set(task.settlementChannelId, newEndDate);
    newEndDates.set(taskDto.docId, newEndDate);
    newStartDates.set(taskDto.docId, taskStartDate);

    // --- 8. Record change or unchanged ---
    const reasonsList = [...reasons];
    const startChanged =
      taskStartDate.valueOf() !== originalStart.valueOf();

    if (startChanged) {
      const delayMinutes = taskStartDate
        .diff(originalStart, 'minutes')
        .minutes;

      changes.push({
        taskId: taskDto.docId,
        taskReference: task.taskReference,
        originalStartDate: task.startDate,
        originalEndDate: task.endDate,
        newStartDate: taskStartDate.toISO()!,
        newEndDate: newEndDate.toISO()!,
        delayMinutes,
        reasons: reasonsList,
      });

      explanationLines.push({
        code: ExplanationCode.TASK_RESCHEDULED,
        taskId: taskDto.docId,
        taskReference: task.taskReference,
        message: buildRescheduledMessage(
          task.taskReference,
          reasonsList,
          delayMinutes,
        ),
        reasons: reasonsList,
      });
    } else {
      explanationLines.push({
        code: ExplanationCode.TASK_UNCHANGED,
        taskId: taskDto.docId,
        taskReference: task.taskReference,
        message: ExplanationMessages[ExplanationCode.TASK_UNCHANGED],
      });
    }
  }

  // --- Step 4: Build updatedTasks ---
  const updatedTasks: SettlementTaskDto[] = settlementTasks.map((taskDto) => {
    const newStart = newStartDates.get(taskDto.docId);
    const newEnd = newEndDates.get(taskDto.docId);
    if (!newStart || !newEnd) return taskDto; // should not happen
    return {
      ...taskDto,
      data: {
        ...taskDto.data,
        startDate: newStart.toISO()!,
        endDate: newEnd.toISO()!,
      },
    };
  });

  // --- Step 5: Post-reflow constraint check (safety net) ---
  checkConstraints(updatedTasks, settlementChannels, settlementTasks);

  // --- Step 6: Compute metrics ---
  const maxEndDate = [...newEndDates.values()].reduce<DateTime>(
    (max, dt) => (dt > max ? dt : max),
    t0,
  );

  const totalDelayMinutes = changes
    .filter((c) => c.delayMinutes > 0)
    .reduce((sum, c) => sum + c.delayMinutes, 0);

  // Channel utilisation: Σ(durationMinutes) / totalAvailableMinutes * 100
  const channelUtilization: Record<string, number> = {};
  for (const [channelId, channel] of channelMap) {
    const totalDuration = updatedTasks
      .filter((t) => t.data.settlementChannelId === channelId)
      .reduce((sum, t) => sum + t.data.durationMinutes, 0);

    const availableMinutes = computeAvailableMinutes(t0, maxEndDate, channel);
    channelUtilization[channelId] =
      availableMinutes > 0
        ? Math.round((totalDuration / availableMinutes) * 10000) / 100
        : 0;
  }

  // SLA breaches: tasks whose newEndDate > trade order settlementDate
  const slaBreaches: SlaBreachDto[] = [];
  for (const taskDto of updatedTasks) {
    const tradeOrder = tradeOrderMap.get(taskDto.data.tradeOrderId);
    if (!tradeOrder) continue;

    const newEnd = newEndDates.get(taskDto.docId);
    if (!newEnd) continue;

    const settlementDate = isoToUtc(tradeOrder.data.settlementDate);
    if (newEnd > settlementDate) {
      slaBreaches.push({
        taskId: taskDto.docId,
        taskReference: taskDto.data.taskReference,
        tradeOrderId: taskDto.data.tradeOrderId,
        targetSettlementDate: tradeOrder.data.settlementDate,
        newEndDate: newEnd.toISO()!,
        breachMinutes: newEnd.diff(settlementDate, 'minutes').minutes,
      });
    }
  }

  const metrics: ReflowMetricsDto = {
    totalDelayMinutes,
    tasksAffected: changes.length,
    channelUtilization,
    slaBreaches,
  };

  return { updatedTasks, changes, metrics, explanationLines };
}
