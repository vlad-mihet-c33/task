import { ErrorCode, ErrorMessages } from './error-codes';

// The single error class used throughout the application for known errors.
// Services throw AppError; the error middleware catches it and formats the response.
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;

  constructor(code: ErrorCode, statusCode: number = 400, message?: string) {
    super(message ?? ErrorMessages[code]);
    this.code = code;
    this.statusCode = statusCode;
    this.name = 'AppError';

    // Ensures instanceof checks work correctly after transpilation
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
