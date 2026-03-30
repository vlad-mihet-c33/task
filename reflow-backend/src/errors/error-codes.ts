// Centralised error codes and their human-readable messages.
// Every known error in the system must have an entry here.
// Throw AppError with one of these codes — never throw raw strings.

export enum ErrorCode {
  // Resource not found
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  CHANNEL_NOT_FOUND = 'CHANNEL_NOT_FOUND',
  TRADE_ORDER_NOT_FOUND = 'TRADE_ORDER_NOT_FOUND',
  SCENARIO_NOT_FOUND = 'SCENARIO_NOT_FOUND',

  // Reflow algorithm errors
  CIRCULAR_DEPENDENCY = 'CIRCULAR_DEPENDENCY',
  REGULATORY_HOLD_VIOLATION = 'REGULATORY_HOLD_VIOLATION',
  NO_VALID_SCHEDULE = 'NO_VALID_SCHEDULE',

  // Request errors
  VALIDATION_ERROR = 'VALIDATION_ERROR',

  // Generic
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export const ErrorMessages: Record<ErrorCode, string> = {
  [ErrorCode.TASK_NOT_FOUND]: 'Settlement task not found.',
  [ErrorCode.CHANNEL_NOT_FOUND]: 'Settlement channel not found.',
  [ErrorCode.TRADE_ORDER_NOT_FOUND]: 'Trade order not found.',
  [ErrorCode.SCENARIO_NOT_FOUND]: 'Scenario not found.',

  [ErrorCode.CIRCULAR_DEPENDENCY]: 'Circular dependency detected in task graph.',
  [ErrorCode.REGULATORY_HOLD_VIOLATION]:
    'Cannot reschedule a regulatory hold task.',
  [ErrorCode.NO_VALID_SCHEDULE]:
    'No valid schedule can be produced given current constraints.',

  [ErrorCode.VALIDATION_ERROR]: 'Request validation failed.',

  [ErrorCode.INTERNAL_ERROR]: 'An unexpected error occurred.',
};
