// taskType enum values match the PDF spec exactly (camelCase).
// Enum keys follow TypeScript UPPER_SNAKE_CASE convention.
export enum TaskType {
  MARGIN_CHECK      = 'marginCheck',
  FUND_TRANSFER     = 'fundTransfer',
  DISBURSEMENT      = 'disbursement',
  COMPLIANCE_SCREEN = 'complianceScreen',
  RECONCILIATION    = 'reconciliation',
  REGULATORY_HOLD   = 'regulatoryHold',
}

// dayOfWeek mirrors JS Date.getDay(): 0 = Sunday … 6 = Saturday.
export enum DayOfWeek {
  SUNDAY    = 0,
  MONDAY    = 1,
  TUESDAY   = 2,
  WEDNESDAY = 3,
  THURSDAY  = 4,
  FRIDAY    = 5,
  SATURDAY  = 6,
}

// Why a task was rescheduled. Multiple reasons may apply to a single task.
export enum ChangeReason {
  DEPENDENCY_DELAYED      = 'DEPENDENCY_DELAYED',      // a predecessor task was delayed
  CHANNEL_CONFLICT        = 'CHANNEL_CONFLICT',        // channel was already occupied
  OUTSIDE_OPERATING_HOURS = 'OUTSIDE_OPERATING_HOURS', // snapped to next operating window
  BLACKOUT_WINDOW         = 'BLACKOUT_WINDOW',         // skipped over a blackout window
  PREP_TIME               = 'PREP_TIME',               // prepTimeMinutes consumed before processing
}

// Classification of each line in the explanation output.
export enum ExplanationCode {
  TASK_RESCHEDULED          = 'TASK_RESCHEDULED',          // task was moved
  TASK_UNCHANGED            = 'TASK_UNCHANGED',            // task needed no change
  REGULATORY_HOLD_PRESERVED = 'REGULATORY_HOLD_PRESERVED', // isRegulatoryHold=true, dates frozen
}
