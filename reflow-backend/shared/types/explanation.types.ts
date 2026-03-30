import { ChangeReason, ExplanationCode } from './enums';

// Human-readable template for each explanation code.
// Used as fallback when no dynamic detail is available.
export const ExplanationMessages: Record<ExplanationCode, string> = {
  [ExplanationCode.TASK_RESCHEDULED]:
    'Task was rescheduled.',
  [ExplanationCode.TASK_UNCHANGED]:
    'Task required no rescheduling.',
  [ExplanationCode.REGULATORY_HOLD_PRESERVED]:
    'Regulatory hold task dates preserved; task cannot be rescheduled.',
};

// A single structured line in the reflow explanation output.
// Mirrors AppError: code + human message + optional context.
export interface ExplanationLine {
  code: ExplanationCode;
  taskId: string;
  taskReference: string;
  message: string;            // human-readable description of what happened
  reasons?: ChangeReason[];   // present on TASK_RESCHEDULED lines only
}
