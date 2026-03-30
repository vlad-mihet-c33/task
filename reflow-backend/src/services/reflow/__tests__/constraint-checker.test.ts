import { describe, it, expect } from 'vitest';
import { checkConstraints } from '../constraint-checker';
import { SettlementTaskDto, SettlementChannelDto, TaskType, DayOfWeek } from '@shared/types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeChannel(id: string, overrides: Partial<SettlementChannelDto['data']> = {}): SettlementChannelDto {
  return {
    docId: id,
    docType: 'settlementChannel',
    data: {
      name: id,
      operatingHours: [
        // Mon-Fri 08:00-18:00
        { id: '1', dayOfWeek: DayOfWeek.MONDAY,    startHour: 8, endHour: 18 },
        { id: '2', dayOfWeek: DayOfWeek.TUESDAY,   startHour: 8, endHour: 18 },
        { id: '3', dayOfWeek: DayOfWeek.WEDNESDAY, startHour: 8, endHour: 18 },
        { id: '4', dayOfWeek: DayOfWeek.THURSDAY,  startHour: 8, endHour: 18 },
        { id: '5', dayOfWeek: DayOfWeek.FRIDAY,    startHour: 8, endHour: 18 },
      ],
      blackoutWindows: [],
      ...overrides,
    },
  };
}

function makeTask(
  id: string,
  channelId: string,
  startDate: string,
  endDate: string,
  deps: string[] = [],
  isRegulatoryHold = false,
): SettlementTaskDto {
  return {
    docId: id,
    docType: 'settlementTask',
    data: {
      taskReference: `REF-${id}`,
      tradeOrderId: 'trd-1',
      settlementChannelId: channelId,
      startDate,
      endDate,
      durationMinutes: 60,
      prepTimeMinutes: 0,
      isRegulatoryHold,
      dependsOnTaskIds: deps,
      taskType: TaskType.MARGIN_CHECK,
    },
  };
}

const ch1 = makeChannel('ch-1');
const channels = [ch1];

// ---------------------------------------------------------------------------
// T28–T29: C1 channel overlap
// ---------------------------------------------------------------------------

describe('C1 — channel overlap', () => {
  it('T28: sequential tasks on same channel — passes', () => {
    const A = makeTask('A', 'ch-1', '2024-01-15T08:00:00.000Z', '2024-01-15T09:00:00.000Z');
    const B = makeTask('B', 'ch-1', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z');
    expect(() => checkConstraints([A, B], channels, [A, B])).not.toThrow();
  });

  it('T29: overlapping tasks on same channel — throws VALIDATION_ERROR', () => {
    const A = makeTask('A', 'ch-1', '2024-01-15T08:00:00.000Z', '2024-01-15T09:30:00.000Z');
    const B = makeTask('B', 'ch-1', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z');
    expect(() => checkConstraints([A, B], channels, [A, B])).toThrow(/overlap/i);
  });
});

// ---------------------------------------------------------------------------
// T30–T31: C2 operating hours
// ---------------------------------------------------------------------------

describe('C2 — operating hours', () => {
  it('T30: task starts within operating window — passes', () => {
    const A = makeTask('A', 'ch-1', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z');
    expect(() => checkConstraints([A], channels, [A])).not.toThrow();
  });

  it('T31: task starts on Saturday — throws VALIDATION_ERROR', () => {
    const A = makeTask('A', 'ch-1', '2024-01-20T10:00:00.000Z', '2024-01-20T11:00:00.000Z');
    expect(() => checkConstraints([A], channels, [A])).toThrow(/outside operating hours/i);
  });
});

// ---------------------------------------------------------------------------
// T32–T33: C3 blackout
// ---------------------------------------------------------------------------

describe('C3 — blackout windows', () => {
  it('T32: task outside blackout — passes', () => {
    const chWithBo = makeChannel('ch-bo', {
      blackoutWindows: [{ id: 'bw1', startDate: '2024-01-19T00:00:00.000Z', endDate: '2024-01-20T23:59:59.999Z' }],
    });
    const A = makeTask('A', 'ch-bo', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z');
    expect(() => checkConstraints([A], [chWithBo], [A])).not.toThrow();
  });

  it('T33: task starts inside blackout — throws VALIDATION_ERROR', () => {
    const chWithBo = makeChannel('ch-bo', {
      blackoutWindows: [{ id: 'bw1', startDate: '2024-01-19T00:00:00.000Z', endDate: '2024-01-20T23:59:59.999Z' }],
    });
    // Jan 19 is Friday; ch-bo has Mon-Fri operating hours, so Fri is open — but blacked out
    const A = makeTask('A', 'ch-bo', '2024-01-19T08:00:00.000Z', '2024-01-19T09:00:00.000Z');
    expect(() => checkConstraints([A], [chWithBo], [A])).toThrow(/blackout/i);
  });
});

// ---------------------------------------------------------------------------
// T34–T35: C4 dependency order
// ---------------------------------------------------------------------------

describe('C4 — dependency order', () => {
  it('T34: dep ends before task starts — passes', () => {
    const A = makeTask('A', 'ch-1', '2024-01-15T08:00:00.000Z', '2024-01-15T09:00:00.000Z');
    const B = makeTask('B', 'ch-1', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z', ['A']);
    expect(() => checkConstraints([A, B], channels, [A, B])).not.toThrow();
  });

  it('T35: dep ends after task starts — throws VALIDATION_ERROR', () => {
    // Place A and B on separate channels to avoid triggering C1 before C4
    const ch2 = makeChannel('ch-2');
    const A = makeTask('A', 'ch-1', '2024-01-15T08:00:00.000Z', '2024-01-15T09:30:00.000Z');
    const B = makeTask('B', 'ch-2', '2024-01-15T09:00:00.000Z', '2024-01-15T10:00:00.000Z', ['A']);
    expect(() => checkConstraints([A, B], [ch1, ch2], [A, B])).toThrow(/C4 violation/i);
  });
});

// ---------------------------------------------------------------------------
// T36–T37: C5 regulatory hold unchanged
// ---------------------------------------------------------------------------

describe('C5 — regulatory hold unchanged', () => {
  it('T36: regulatory hold with same dates as original — passes', () => {
    const hold = makeTask(
      'H',
      'ch-1',
      '2024-01-15T09:00:00.000Z',
      '2024-01-15T11:00:00.000Z',
      [],
      true,
    );
    expect(() => checkConstraints([hold], channels, [hold])).not.toThrow();
  });

  it('T37: regulatory hold with modified endDate — throws REGULATORY_HOLD_VIOLATION', () => {
    const original = makeTask(
      'H',
      'ch-1',
      '2024-01-15T09:00:00.000Z',
      '2024-01-15T11:00:00.000Z',
      [],
      true,
    );
    const modified: SettlementTaskDto = {
      ...original,
      data: { ...original.data, endDate: '2024-01-15T12:00:00.000Z' },
    };
    expect(() => checkConstraints([modified], channels, [original])).toThrow(
      /regulatory hold.*modified/i,
    );
  });
});
