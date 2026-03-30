import { describe, it, expect } from 'vitest';
import { handleError } from '../handle-error';
import { AppError } from '../../errors/app-error';
import { ErrorCode, ErrorMessages } from '../../errors/error-codes';

describe('handleError', () => {
  it('returns the AppError statusCode and message when given an AppError', () => {
    const error = new AppError(ErrorCode.TASK_NOT_FOUND, 404);

    const result = handleError(error);

    expect(result).toEqual({
      statusCode: 404,
      message: ErrorMessages[ErrorCode.TASK_NOT_FOUND],
    });
  });

  it('returns 500 and the generic message for a plain Error', () => {
    const error = new Error('something broke');

    const result = handleError(error);

    expect(result).toEqual({
      statusCode: 500,
      message: ErrorMessages[ErrorCode.INTERNAL_ERROR],
    });
  });

  it('returns 500 and the generic message for a thrown string', () => {
    const result = handleError('a raw string was thrown');

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe(ErrorMessages[ErrorCode.INTERNAL_ERROR]);
  });

  it('returns 500 and the generic message for null', () => {
    const result = handleError(null);

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe(ErrorMessages[ErrorCode.INTERNAL_ERROR]);
  });

  it('preserves custom AppError messages', () => {
    const error = new AppError(ErrorCode.NO_VALID_SCHEDULE, 422, 'Custom reason');

    const result = handleError(error);

    expect(result.message).toBe('Custom reason');
    expect(result.statusCode).toBe(422);
  });
});
