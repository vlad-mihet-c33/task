import { DayOfWeek } from './enums';

// Note: id fields on sub-entities are not in the PDF spec —
// they are internal DB identifiers exposed for frontend list keying.

export interface OperatingHoursDto {
  id: string;
  dayOfWeek: DayOfWeek; // stored as Int in DB, mapped via mapper
  startHour: number;    // 0–23 UTC
  endHour: number;      // 0–23 UTC
}

export interface BlackoutWindowDto {
  id: string;
  startDate: string;  // ISO 8601 UTC
  endDate: string;    // ISO 8601 UTC
  reason?: string;
}

export interface SettlementChannelDto {
  docId: string;
  docType: 'settlementChannel';
  data: {
    name: string;
    operatingHours: OperatingHoursDto[];
    blackoutWindows: BlackoutWindowDto[];
  };
}
