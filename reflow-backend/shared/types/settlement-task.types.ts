import { TaskType } from './enums';

export interface SettlementTaskDto {
  docId: string;
  docType: 'settlementTask';
  data: {
    taskReference: string;       // e.g. "STL-20240115-001"
    tradeOrderId: string;
    settlementChannelId: string;
    startDate: string;           // ISO 8601 UTC — when task (incl. prep) begins
    endDate: string;             // ISO 8601 UTC — when task fully completes
    durationMinutes: number;     // processing time only (excludes prepTimeMinutes)
    prepTimeMinutes: number;     // setup time before processing; always present, defaults to 0
    isRegulatoryHold: boolean;   // if true, task cannot be rescheduled
    dependsOnTaskIds: string[];  // all must complete before this task starts
    taskType: TaskType;          // camelCase value matching PDF spec
  };
}
