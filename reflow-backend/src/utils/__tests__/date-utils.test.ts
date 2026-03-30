import { describe, it, expect } from 'vitest';
import { DateTime } from 'luxon';
import {
  snapToNextOperatingWindow,
  isOutsideOperatingHours,
  isInBlackout,
  operatingWindowEnd,
  skipAllBlackouts,
  advanceWithinOperatingHours,
  calculateEndWithOperatingHours,
  ChannelSchedule,
} from '../date-utils';
import { DayOfWeek } from '@shared/types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function utc(iso: string): DateTime {
  return DateTime.fromISO(iso, { zone: 'utc' });
}

// Mon-Fri 08:00-18:00, no blackouts
const weekdayChannel: ChannelSchedule = {
  id: 'ch-wide',
  operatingHours: [
    { id: '1', dayOfWeek: DayOfWeek.MONDAY,    startHour: 8, endHour: 18 },
    { id: '2', dayOfWeek: DayOfWeek.TUESDAY,   startHour: 8, endHour: 18 },
    { id: '3', dayOfWeek: DayOfWeek.WEDNESDAY, startHour: 8, endHour: 18 },
    { id: '4', dayOfWeek: DayOfWeek.THURSDAY,  startHour: 8, endHour: 18 },
    { id: '5', dayOfWeek: DayOfWeek.FRIDAY,    startHour: 8, endHour: 18 },
  ],
  blackoutWindows: [],
};

// Mon-Fri 08:00-16:00 — narrow window used in AC-01
const narrowChannel: ChannelSchedule = {
  id: 'ch-narrow',
  operatingHours: [
    { id: '1', dayOfWeek: DayOfWeek.MONDAY,    startHour: 8, endHour: 16 },
    { id: '2', dayOfWeek: DayOfWeek.TUESDAY,   startHour: 8, endHour: 16 },
    { id: '3', dayOfWeek: DayOfWeek.WEDNESDAY, startHour: 8, endHour: 16 },
    { id: '4', dayOfWeek: DayOfWeek.THURSDAY,  startHour: 8, endHour: 16 },
    { id: '5', dayOfWeek: DayOfWeek.FRIDAY,    startHour: 8, endHour: 16 },
  ],
  blackoutWindows: [],
};

// Mon-Fri 08:00-18:00 with blackout Jan 19 00:00 – Jan 20 23:59:59.999
const channelWithBlackout: ChannelSchedule = {
  id: 'ch-bo',
  operatingHours: weekdayChannel.operatingHours,
  blackoutWindows: [
    {
      id: 'bw1',
      startDate: '2024-01-19T00:00:00.000Z',
      endDate:   '2024-01-20T23:59:59.999Z',
    },
  ],
};

// Mon-Fri 08:00-18:00 with TWO consecutive blackouts:
//   A: Jan 19 00:00 – Jan 20 23:59:59.999
//   B: Jan 21 00:00 – Jan 22 23:59:59.999
const channelWithConsecutiveBlackouts: ChannelSchedule = {
  id: 'ch-dbo',
  operatingHours: weekdayChannel.operatingHours,
  blackoutWindows: [
    {
      id: 'bw1',
      startDate: '2024-01-19T00:00:00.000Z',
      endDate:   '2024-01-20T23:59:59.999Z',
    },
    {
      id: 'bw2',
      startDate: '2024-01-21T00:00:00.000Z',
      endDate:   '2024-01-22T23:59:59.999Z',
    },
  ],
};

// Jan 15 2024 = Monday
// Jan 19 2024 = Friday
// Jan 22 2024 = Monday

// ---------------------------------------------------------------------------
// T09–T15 snapToNextOperatingWindow
// ---------------------------------------------------------------------------

describe('snapToNextOperatingWindow', () => {
  it('T09: time inside hours — unchanged', () => {
    const t = utc('2024-01-15T10:00:00Z'); // Mon 10:00
    expect(snapToNextOperatingWindow(t, weekdayChannel).toISO()).toBe(t.toISO());
  });

  it('T10: time after close (Mon 18:01) — snaps to Tue 08:00', () => {
    const result = snapToNextOperatingWindow(
      utc('2024-01-15T18:01:00Z'),
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-16T08:00:00.000Z').toISO());
  });

  it('T11: time before open (Mon 07:59) — snaps to Mon 08:00', () => {
    const result = snapToNextOperatingWindow(
      utc('2024-01-15T07:59:00Z'),
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-15T08:00:00.000Z').toISO());
  });

  it('T12: Friday after close (18:30) — snaps to Mon 08:00', () => {
    const result = snapToNextOperatingWindow(
      utc('2024-01-19T18:30:00Z'),
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-22T08:00:00.000Z').toISO());
  });

  it('T13: Saturday — snaps to Mon 08:00', () => {
    const result = snapToNextOperatingWindow(
      utc('2024-01-20T10:00:00Z'),
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-22T08:00:00.000Z').toISO());
  });

  it('T14: exactly at open (Mon 08:00:00) — unchanged', () => {
    const t = utc('2024-01-15T08:00:00.000Z');
    expect(snapToNextOperatingWindow(t, weekdayChannel).toISO()).toBe(t.toISO());
  });

  it('T15: exactly at close (Mon 18:00:00) — snaps to Tue 08:00', () => {
    const result = snapToNextOperatingWindow(
      utc('2024-01-15T18:00:00.000Z'),
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-16T08:00:00.000Z').toISO());
  });
});

// ---------------------------------------------------------------------------
// T16–T21 calculateEndWithOperatingHours
// ---------------------------------------------------------------------------

describe('calculateEndWithOperatingHours', () => {
  it('T16: 60 min from Mon 09:00 fits in window — Mon 10:00', () => {
    const result = calculateEndWithOperatingHours(
      utc('2024-01-15T09:00:00Z'),
      60,
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-15T10:00:00.000Z').toISO());
  });

  it('T17: AC-01 — 120 min from Mon 15:00 on 08-16 channel — ends Tue 09:00', () => {
    // 60 min Mon 15:00–16:00, pause, 60 min Tue 08:00–09:00
    const result = calculateEndWithOperatingHours(
      utc('2024-01-15T15:00:00Z'),
      120,
      narrowChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-16T09:00:00.000Z').toISO());
  });

  it('T18: AC-02 — 180 min from Fri 16:30 on 08-18 channel — ends Mon 09:30', () => {
    // 90 min Fri 16:30–18:00, skip weekend, 90 min Mon 08:00–09:30
    const result = calculateEndWithOperatingHours(
      utc('2024-01-19T16:30:00Z'),
      180,
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-22T09:30:00.000Z').toISO());
  });

  it('T19: zero duration — returns start unchanged', () => {
    const t = utc('2024-01-15T10:00:00Z');
    expect(calculateEndWithOperatingHours(t, 0, weekdayChannel).toISO()).toBe(
      t.toISO(),
    );
  });

  it('T20: start inside blackout — skips to after blackout then consumes duration', () => {
    // Mon 09:00 inside blackout 00:00–11:00 → skip to 11:00, consume 60 min → 12:00
    const ch: ChannelSchedule = {
      id: 'ch-mid',
      operatingHours: weekdayChannel.operatingHours,
      blackoutWindows: [
        {
          id: 'bw',
          startDate: '2024-01-15T00:00:00.000Z',
          endDate:   '2024-01-15T11:00:00.000Z',
        },
      ],
    };
    const result = calculateEndWithOperatingHours(
      utc('2024-01-15T09:00:00Z'),
      60,
      ch,
    );
    expect(result.toISO()).toBe(utc('2024-01-15T12:00:00.000Z').toISO());
  });

  it('T21: blackout starts mid-window — consumes pre-blackout, skips, then consumes remainder', () => {
    // Start Mon 09:00, 180 min, blackout 10:00–12:00, 08-18
    // 60 min 09:00–10:00, skip blackout to 12:00, 120 min 12:00–14:00
    const ch: ChannelSchedule = {
      id: 'ch-mid2',
      operatingHours: weekdayChannel.operatingHours,
      blackoutWindows: [
        {
          id: 'bw',
          startDate: '2024-01-15T10:00:00.000Z',
          endDate:   '2024-01-15T12:00:00.000Z',
        },
      ],
    };
    const result = calculateEndWithOperatingHours(
      utc('2024-01-15T09:00:00Z'),
      180,
      ch,
    );
    expect(result.toISO()).toBe(utc('2024-01-15T14:00:00.000Z').toISO());
  });
});

// ---------------------------------------------------------------------------
// T22–T25 skipAllBlackouts
// ---------------------------------------------------------------------------

describe('skipAllBlackouts', () => {
  it('T22: no blackout — unchanged', () => {
    const t = utc('2024-01-15T10:00:00Z');
    expect(skipAllBlackouts(t, weekdayChannel).toISO()).toBe(t.toISO());
  });

  it('T23: inside single blackout — snaps past blackout and to next operating window', () => {
    // Mon Jan 22 is the first open day after Jan 19-20 blackout + weekend
    const result = skipAllBlackouts(
      utc('2024-01-19T10:00:00Z'),
      channelWithBlackout,
    );
    expect(result.toISO()).toBe(utc('2024-01-22T08:00:00.000Z').toISO());
  });

  it('T24: consecutive blackouts — skips all', () => {
    // Jan 19 inside blackout A → skipped to Jan 21 (still in blackout B) → skipped to Jan 23
    const result = skipAllBlackouts(
      utc('2024-01-19T10:00:00Z'),
      channelWithConsecutiveBlackouts,
    );
    // Jan 22 is inside blackout B (Jan 21–22); next open = Jan 23 Tue 08:00
    expect(result.toISO()).toBe(utc('2024-01-23T08:00:00.000Z').toISO());
  });

  it('T25: blackout ends outside operating hours — snaps to next operating window', () => {
    // Blackout ends Sun 23:59 → snap to Mon 08:00
    const ch: ChannelSchedule = {
      id: 'ch-sun',
      operatingHours: weekdayChannel.operatingHours,
      blackoutWindows: [
        {
          id: 'bw',
          startDate: '2024-01-19T00:00:00.000Z',
          endDate:   '2024-01-21T23:59:00.000Z', // ends Sunday 23:59
        },
      ],
    };
    const result = skipAllBlackouts(utc('2024-01-19T08:00:00Z'), ch);
    expect(result.toISO()).toBe(utc('2024-01-22T08:00:00.000Z').toISO());
  });
});

// ---------------------------------------------------------------------------
// T26–T27 advanceWithinOperatingHours (prep time)
// ---------------------------------------------------------------------------

describe('advanceWithinOperatingHours', () => {
  it('T26: 30 min from Mon 17:00 fits in window — Mon 17:30', () => {
    const result = advanceWithinOperatingHours(
      utc('2024-01-15T17:00:00Z'),
      30,
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-15T17:30:00.000Z').toISO());
  });

  it('T27: 20 min from Mon 17:50 spans boundary — Tue 08:10', () => {
    // 10 min 17:50–18:00, pause, 10 min Tue 08:00–08:10
    const result = advanceWithinOperatingHours(
      utc('2024-01-15T17:50:00Z'),
      20,
      weekdayChannel,
    );
    expect(result.toISO()).toBe(utc('2024-01-16T08:10:00.000Z').toISO());
  });
});

// ---------------------------------------------------------------------------
// Extra: isOutsideOperatingHours / isInBlackout
// ---------------------------------------------------------------------------

describe('isOutsideOperatingHours', () => {
  it('returns false when inside window', () => {
    expect(
      isOutsideOperatingHours(utc('2024-01-15T10:00:00Z'), weekdayChannel),
    ).toBe(false);
  });

  it('returns true on weekend', () => {
    expect(
      isOutsideOperatingHours(utc('2024-01-20T10:00:00Z'), weekdayChannel),
    ).toBe(true);
  });

  it('returns true exactly at close', () => {
    expect(
      isOutsideOperatingHours(utc('2024-01-15T18:00:00Z'), weekdayChannel),
    ).toBe(true);
  });
});

describe('isInBlackout', () => {
  it('returns false when not in any blackout', () => {
    expect(isInBlackout(utc('2024-01-15T10:00:00Z'), channelWithBlackout)).toBe(
      false,
    );
  });

  it('returns true when inside blackout', () => {
    expect(isInBlackout(utc('2024-01-19T10:00:00Z'), channelWithBlackout)).toBe(
      true,
    );
  });

  it('returns false at exact blackout end', () => {
    expect(
      isInBlackout(utc('2024-01-20T23:59:59.999Z'), channelWithBlackout),
    ).toBe(false);
  });
});
