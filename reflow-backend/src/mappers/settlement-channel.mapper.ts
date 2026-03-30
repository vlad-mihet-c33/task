import type { SettlementChannel, OperatingHours, BlackoutWindow } from '@prisma/client';
import {
  SettlementChannelDto,
  OperatingHoursDto,
  BlackoutWindowDto,
  DayOfWeek,
} from '@shared/types';
import { AppError, ErrorCode } from '../errors';

// Explicit type for a channel queried with its related records included.
export type ChannelWithRelations = SettlementChannel & {
  operatingHours: OperatingHours[];
  blackoutWindows: BlackoutWindow[];
};

// All valid DayOfWeek values for type-safe validation without a cast.
const VALID_DAYS: readonly DayOfWeek[] = [
  DayOfWeek.SUNDAY,
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
];

function parseDayOfWeek(raw: number): DayOfWeek {
  const found = VALID_DAYS.find((d) => d === raw);
  if (found === undefined) {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      400,
      `Invalid dayOfWeek in DB: ${raw}. Must be an integer between 0 (Sunday) and 6 (Saturday).`,
    );
  }
  return found;
}

function toOperatingHoursDto(oh: OperatingHours): OperatingHoursDto {
  return {
    id: oh.id,
    dayOfWeek: parseDayOfWeek(oh.dayOfWeek),
    startHour: oh.startHour,
    endHour: oh.endHour,
  };
}

function toBlackoutWindowDto(bw: BlackoutWindow): BlackoutWindowDto {
  return {
    id: bw.id,
    startDate: bw.startDate.toISOString(),
    endDate: bw.endDate.toISOString(),
    reason: bw.reason ?? undefined,
  };
}

export function toSettlementChannelDto(channel: ChannelWithRelations): SettlementChannelDto {
  return {
    docId: channel.id,
    docType: 'settlementChannel',
    data: {
      name: channel.name,
      operatingHours: channel.operatingHours.map(toOperatingHoursDto),
      blackoutWindows: channel.blackoutWindows.map(toBlackoutWindowDto),
    },
  };
}

export function toSettlementChannelDtoList(
  channels: ChannelWithRelations[],
): SettlementChannelDto[] {
  return channels.map(toSettlementChannelDto);
}
