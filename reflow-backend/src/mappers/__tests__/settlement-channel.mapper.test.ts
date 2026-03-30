import { describe, it, expect } from 'vitest';
import type { SettlementChannel, OperatingHours, BlackoutWindow } from '@prisma/client';
import { DayOfWeek } from '@shared/types';
import { AppError } from '../../errors';
import {
  toSettlementChannelDto,
  toSettlementChannelDtoList,
  type ChannelWithRelations,
} from '../settlement-channel.mapper';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const NOW = new Date('2024-01-01T00:00:00.000Z');

function makeChannel(
  overrides: Partial<SettlementChannel> = {},
): SettlementChannel {
  return {
    id: 'channel-1',
    name: 'SWIFT',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeOperatingHours(
  overrides: Partial<OperatingHours> = {},
): OperatingHours {
  return {
    id: 'oh-1',
    dayOfWeek: DayOfWeek.MONDAY, // 1
    startHour: 8,
    endHour: 18,
    settlementChannelId: 'channel-1',
    ...overrides,
  };
}

function makeBlackoutWindow(
  overrides: Partial<BlackoutWindow> = {},
): BlackoutWindow {
  return {
    id: 'bw-1',
    startDate: new Date('2024-01-19T00:00:00.000Z'),
    endDate: new Date('2024-01-20T23:59:59.999Z'),
    reason: 'Maintenance',
    settlementChannelId: 'channel-1',
    ...overrides,
  };
}

function makeChannelWithRelations(
  channelOverrides: Partial<SettlementChannel> = {},
  operatingHours: OperatingHours[] = [makeOperatingHours()],
  blackoutWindows: BlackoutWindow[] = [makeBlackoutWindow()],
): ChannelWithRelations {
  return {
    ...makeChannel(channelOverrides),
    operatingHours,
    blackoutWindows,
  };
}

// ---------------------------------------------------------------------------
// toSettlementChannelDto — happy path
// ---------------------------------------------------------------------------

describe('toSettlementChannelDto', () => {
  it('maps docId and docType correctly', () => {
    const channel = makeChannelWithRelations({ id: 'channel-xyz' });
    const dto = toSettlementChannelDto(channel);

    expect(dto.docId).toBe('channel-xyz');
    expect(dto.docType).toBe('settlementChannel');
  });

  it('maps channel name', () => {
    const channel = makeChannelWithRelations({ name: 'TARGET2' });
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.name).toBe('TARGET2');
  });

  it('maps operating hours including id, dayOfWeek, startHour, endHour', () => {
    const oh = makeOperatingHours({
      id: 'oh-abc',
      dayOfWeek: DayOfWeek.FRIDAY,
      startHour: 7,
      endHour: 17,
    });
    const channel = makeChannelWithRelations({}, [oh], []);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.operatingHours).toHaveLength(1);
    const ohDto = dto.data.operatingHours[0];
    expect(ohDto.id).toBe('oh-abc');
    expect(ohDto.dayOfWeek).toBe(DayOfWeek.FRIDAY);
    expect(ohDto.startHour).toBe(7);
    expect(ohDto.endHour).toBe(17);
  });

  it('maps all DayOfWeek values without error', () => {
    const days = Object.values(DayOfWeek).filter(
      (v): v is number => typeof v === 'number',
    );
    for (const day of days) {
      const oh = makeOperatingHours({ dayOfWeek: day });
      const channel = makeChannelWithRelations({}, [oh], []);
      const dto = toSettlementChannelDto(channel);
      expect(dto.data.operatingHours[0].dayOfWeek).toBe(day);
    }
  });

  it('maps multiple operating-hours rows preserving order', () => {
    const hours = [
      makeOperatingHours({ id: 'oh-1', dayOfWeek: DayOfWeek.MONDAY }),
      makeOperatingHours({ id: 'oh-2', dayOfWeek: DayOfWeek.TUESDAY }),
      makeOperatingHours({ id: 'oh-3', dayOfWeek: DayOfWeek.WEDNESDAY }),
    ];
    const channel = makeChannelWithRelations({}, hours, []);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.operatingHours).toHaveLength(3);
    expect(dto.data.operatingHours[0].id).toBe('oh-1');
    expect(dto.data.operatingHours[1].id).toBe('oh-2');
    expect(dto.data.operatingHours[2].id).toBe('oh-3');
  });

  it('maps blackout window fields including optional reason', () => {
    const bw = makeBlackoutWindow({
      id: 'bw-abc',
      startDate: new Date('2024-01-19T00:00:00.000Z'),
      endDate: new Date('2024-01-20T23:59:59.999Z'),
      reason: 'SWIFT maintenance',
    });
    const channel = makeChannelWithRelations({}, [], [bw]);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.blackoutWindows).toHaveLength(1);
    const bwDto = dto.data.blackoutWindows[0];
    expect(bwDto.id).toBe('bw-abc');
    expect(bwDto.startDate).toBe('2024-01-19T00:00:00.000Z');
    expect(bwDto.endDate).toBe('2024-01-20T23:59:59.999Z');
    expect(bwDto.reason).toBe('SWIFT maintenance');
  });

  it('maps null reason to undefined in the DTO', () => {
    const bw = makeBlackoutWindow({ reason: null });
    const channel = makeChannelWithRelations({}, [], [bw]);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.blackoutWindows[0].reason).toBeUndefined();
  });

  it('maps a channel with no blackout windows', () => {
    const channel = makeChannelWithRelations({}, [makeOperatingHours()], []);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.blackoutWindows).toEqual([]);
  });

  it('maps a channel with no operating hours', () => {
    const channel = makeChannelWithRelations({}, [], []);
    const dto = toSettlementChannelDto(channel);

    expect(dto.data.operatingHours).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// toSettlementChannelDto — dayOfWeek validation errors
// ---------------------------------------------------------------------------

describe('toSettlementChannelDto — invalid dayOfWeek', () => {
  it('throws AppError VALIDATION_ERROR for dayOfWeek = 7', () => {
    const oh = makeOperatingHours({ dayOfWeek: 7 });
    const channel = makeChannelWithRelations({}, [oh], []);

    expect(() => toSettlementChannelDto(channel)).toThrowError(AppError);
  });

  it('throws AppError VALIDATION_ERROR for dayOfWeek = -1', () => {
    const oh = makeOperatingHours({ dayOfWeek: -1 });
    const channel = makeChannelWithRelations({}, [oh], []);

    expect(() => toSettlementChannelDto(channel)).toThrowError(AppError);
  });

  it('throws with status 400 for invalid dayOfWeek', () => {
    const oh = makeOperatingHours({ dayOfWeek: 99 });
    const channel = makeChannelWithRelations({}, [oh], []);

    expect(() => toSettlementChannelDto(channel)).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('includes the invalid value in the error message', () => {
    const oh = makeOperatingHours({ dayOfWeek: 8 });
    const channel = makeChannelWithRelations({}, [oh], []);

    expect(() => toSettlementChannelDto(channel)).toThrow(/8/);
  });
});

// ---------------------------------------------------------------------------
// toSettlementChannelDtoList
// ---------------------------------------------------------------------------

describe('toSettlementChannelDtoList', () => {
  it('returns an empty array for an empty input', () => {
    expect(toSettlementChannelDtoList([])).toEqual([]);
  });

  it('maps multiple channels preserving order', () => {
    const channels = [
      makeChannelWithRelations({ id: 'ch-1', name: 'SWIFT' }),
      makeChannelWithRelations({ id: 'ch-2', name: 'TARGET2' }),
      makeChannelWithRelations({ id: 'ch-3', name: 'FedWire' }),
    ];
    const dtos = toSettlementChannelDtoList(channels);

    expect(dtos).toHaveLength(3);
    expect(dtos[0].docId).toBe('ch-1');
    expect(dtos[1].docId).toBe('ch-2');
    expect(dtos[2].docId).toBe('ch-3');
  });

  it('propagates a validation error thrown by a single channel', () => {
    const badOh = makeOperatingHours({ dayOfWeek: 7 });
    const channels = [
      makeChannelWithRelations({ id: 'ch-1' }),
      makeChannelWithRelations({ id: 'ch-2' }, [badOh], []),
    ];

    expect(() => toSettlementChannelDtoList(channels)).toThrowError(AppError);
  });
});
