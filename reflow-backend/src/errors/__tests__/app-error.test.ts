import { describe, it, expect } from 'vitest';
import { AppError } from '../app-error';
import { ErrorCode, ErrorMessages } from '../error-codes';

describe('AppError', () => {
  it('uses the default message from ErrorMessages when no custom message is provided', () => {
    const error = new AppError(ErrorCode.TASK_NOT_FOUND, 404);

    expect(error.message).toBe(ErrorMessages[ErrorCode.TASK_NOT_FOUND]);
  });

  it('uses the custom message when one is provided', () => {
    const customMessage = 'Custom override message';
    const error = new AppError(ErrorCode.TASK_NOT_FOUND, 404, customMessage);

    expect(error.message).toBe(customMessage);
  });

  it('preserves the error code', () => {
    const error = new AppError(ErrorCode.CIRCULAR_DEPENDENCY, 400);

    expect(error.code).toBe(ErrorCode.CIRCULAR_DEPENDENCY);
  });

  it('preserves the status code', () => {
    const error = new AppError(ErrorCode.CHANNEL_NOT_FOUND, 404);

    expect(error.statusCode).toBe(404);
  });

  it('defaults statusCode to 400 when not provided', () => {
    const error = new AppError(ErrorCode.VALIDATION_ERROR);

    expect(error.statusCode).toBe(400);
  });

  it('has name set to AppError', () => {
    const error = new AppError(ErrorCode.INTERNAL_ERROR, 500);

    expect(error.name).toBe('AppError');
  });

  it('is an instance of Error', () => {
    const error = new AppError(ErrorCode.INTERNAL_ERROR, 500);

    expect(error).toBeInstanceOf(Error);
  });

  it('is an instance of AppError after transpilation (prototype check)', () => {
    const error = new AppError(ErrorCode.INTERNAL_ERROR, 500);

    expect(error).toBeInstanceOf(AppError);
  });
});
