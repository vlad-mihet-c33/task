import { DateTime } from 'luxon';
import { OperatingHoursDto, BlackoutWindowDto } from '@shared/types';
import { AppError, ErrorCode } from '../errors';

// ---------------------------------------------------------------------------
// ChannelSchedule — internal type used by all date helpers.
// Operating on DTOs rather than Prisma models keeps this layer DB-agnostic.
// ---------------------------------------------------------------------------

export interface ChannelSchedule {
  id: string;
  operatingHours: OperatingHoursDto[];
  blackoutWindows: BlackoutWindowDto[];
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

// Convert Luxon ISO weekday (1=Mon … 7=Sun) to DayOfWeek (0=Sun … 6=Sat).
function toDayOfWeek(luxonWeekday: number): number {
  return luxonWeekday % 7;
}

// Return the open/close DateTime for the operating window on the day of `time`.
// Returns null if the channel has no operating hours on that day.
function getOpenClose(
  time: DateTime,
  channel: ChannelSchedule,
): { open: DateTime; close: DateTime } | null {
  const dow = toDayOfWeek(time.weekday);
  const oh = channel.operatingHours.find((h) => h.dayOfWeek === dow);
  if (!oh) return null;
  const startOfDay = time.startOf('day');
  return {
    open: startOfDay.plus({ hours: oh.startHour }),
    close: startOfDay.plus({ hours: oh.endHour }),
  };
}

// ---------------------------------------------------------------------------
// Exported helpers
// ---------------------------------------------------------------------------

export function isOutsideOperatingHours(
  time: DateTime,
  channel: ChannelSchedule,
): boolean {
  const window = getOpenClose(time, channel);
  if (!window) return true;
  return time < window.open || time >= window.close;
}

// Returns the close DateTime for the operating window that contains `time`.
// Caller must ensure `time` is inside an operating window.
export function operatingWindowEnd(
  time: DateTime,
  channel: ChannelSchedule,
): DateTime {
  const window = getOpenClose(time, channel);
  if (!window || time < window.open || time >= window.close) {
    throw new AppError(
      ErrorCode.INTERNAL_ERROR,
      500,
      'operatingWindowEnd called while outside operating hours',
    );
  }
  return window.close;
}

// Advance `time` forward to the next open operating window.
// Returns `time` unchanged if it is already inside a window.
export function snapToNextOperatingWindow(
  time: DateTime,
  channel: ChannelSchedule,
): DateTime {
  const MAX_DAYS = 14;
  let candidate = time;

  for (let attempt = 0; attempt < MAX_DAYS; attempt++) {
    const window = getOpenClose(candidate, channel);
    if (window) {
      if (candidate >= window.open && candidate < window.close) {
        return candidate; // already inside
      }
      if (candidate < window.open) {
        return window.open; // snap to open on same day
      }
      // candidate >= window.close: fall through to next day
    }
    candidate = candidate.startOf('day').plus({ days: 1 });
  }

  throw new AppError(
    ErrorCode.NO_VALID_SCHEDULE,
    422,
    'No operating window found within 14 days',
  );
}

export function isInBlackout(time: DateTime, channel: ChannelSchedule): boolean {
  return channel.blackoutWindows.some((bw) => {
    const start = DateTime.fromISO(bw.startDate, { zone: 'utc' });
    const end = DateTime.fromISO(bw.endDate, { zone: 'utc' });
    return time >= start && time < end;
  });
}

// Skip over any blackout windows that overlap `time`, re-snapping to the next
// operating window after each skip. Loops until no blackout covers `time`.
export function skipAllBlackouts(
  time: DateTime,
  channel: ChannelSchedule,
): DateTime {
  let current = time;
  let changed = true;

  while (changed) {
    changed = false;
    for (const bw of channel.blackoutWindows) {
      const start = DateTime.fromISO(bw.startDate, { zone: 'utc' });
      const end = DateTime.fromISO(bw.endDate, { zone: 'utc' });
      if (current >= start && current < end) {
        current = snapToNextOperatingWindow(end, channel);
        changed = true;
        break; // restart the loop — another blackout may follow
      }
    }
  }

  return current;
}

// Advance `start` by `minutes` of channel time (pause at close, resume at open).
// Also handles blackout windows that begin mid-window.
// Returns `start` immediately if `minutes === 0`.
export function advanceWithinOperatingHours(
  start: DateTime,
  minutes: number,
  channel: ChannelSchedule,
): DateTime {
  if (minutes === 0) return start;

  const MAX_ITERATIONS = 365 * 24 * 60; // guard: one year of minutes
  let current = start;
  let remaining = minutes;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    // Snap to operating window if outside hours
    if (isOutsideOperatingHours(current, channel)) {
      current = snapToNextOperatingWindow(current, channel);
    }

    // Skip any blackout at current position (re-check hours after skip)
    if (isInBlackout(current, channel)) {
      current = skipAllBlackouts(current, channel);
      continue; // re-check operating hours
    }

    const windowClose = operatingWindowEnd(current, channel);

    // Find the earliest blackout start within [current, windowClose).
    // This handles blackouts that begin mid-window (T21).
    const nextBlackoutInWindow = channel.blackoutWindows
      .map((bw) => DateTime.fromISO(bw.startDate, { zone: 'utc' }))
      .filter((t) => t > current && t < windowClose)
      .reduce<DateTime | null>(
        (min, t) => (min === null || t < min ? t : min),
        null,
      );

    const boundary =
      nextBlackoutInWindow !== null && nextBlackoutInWindow < windowClose
        ? nextBlackoutInWindow
        : windowClose;

    const available = boundary.diff(current, 'minutes').minutes;

    if (available >= remaining) {
      return current.plus({ minutes: remaining });
    }

    remaining -= available;
    current = boundary;
    // If we hit a mid-window blackout boundary, the next iteration will skip it.
    // If we hit the window close, the next iteration will snap to the next window.
  }

  throw new AppError(
    ErrorCode.NO_VALID_SCHEDULE,
    422,
    'No valid schedule found within 365 days',
  );
}

// Alias used in the service layer to make intent clear.
export const calculateEndWithOperatingHours = advanceWithinOperatingHours;

// ---------------------------------------------------------------------------
// Channel utilisation helper
// ---------------------------------------------------------------------------

// Compute the total operating minutes for a channel in the window [start, end),
// excluding any blackout windows. Both `start` and `end` must be in UTC.
export function computeAvailableMinutes(
  start: DateTime,
  end: DateTime,
  channel: ChannelSchedule,
): number {
  let total = 0;
  let current = start.startOf('day');

  while (current < end) {
    const dow = toDayOfWeek(current.weekday);
    const oh = channel.operatingHours.find((h) => h.dayOfWeek === dow);

    if (oh) {
      const windowOpen = current.plus({ hours: oh.startHour });
      const windowClose = current.plus({ hours: oh.endHour });

      // Intersect with the schedule window [start, end)
      const effectiveOpen = start > windowOpen ? start : windowOpen;
      const effectiveClose = end < windowClose ? end : windowClose;

      if (effectiveOpen < effectiveClose) {
        let available = effectiveClose.diff(effectiveOpen, 'minutes').minutes;

        // Subtract blackout overlap
        for (const bw of channel.blackoutWindows) {
          const boStart = DateTime.fromISO(bw.startDate, { zone: 'utc' });
          const boEnd = DateTime.fromISO(bw.endDate, { zone: 'utc' });
          const boEffStart = boStart > effectiveOpen ? boStart : effectiveOpen;
          const boEffEnd = boEnd < effectiveClose ? boEnd : effectiveClose;
          if (boEffStart < boEffEnd) {
            available -= boEffEnd.diff(boEffStart, 'minutes').minutes;
          }
        }

        total += available;
      }
    }

    current = current.plus({ days: 1 });
  }

  return total;
}
