import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import { errorMiddleware } from '../../middlewares/error.middleware';
import { AppError } from '../../errors/app-error';
import { ErrorCode, ErrorMessages } from '../../errors/error-codes';

// Build a minimal Express app with two test routes and the error middleware.
// This isolates the middleware test from the main app setup.
function buildTestApp() {
  const testApp = express();
  testApp.use(express.json());

  testApp.get('/test-app-error', (_req, _res, next) => {
    next(new AppError(ErrorCode.TASK_NOT_FOUND, 404));
  });

  testApp.get('/test-unhandled-error', (_req, _res, next) => {
    next(new Error('unexpected boom'));
  });

  testApp.use(errorMiddleware);
  return testApp;
}

describe('errorMiddleware', () => {
  const testApp = buildTestApp();

  it('returns the correct status code and message for an AppError', async () => {
    const res = await request(testApp).get('/test-app-error');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      data: null,
      success: false,
      error: ErrorMessages[ErrorCode.TASK_NOT_FOUND],
    });
  });

  it('returns 500 and the generic message for an unhandled error', async () => {
    const res = await request(testApp).get('/test-unhandled-error');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      data: null,
      success: false,
      error: ErrorMessages[ErrorCode.INTERNAL_ERROR],
    });
  });
});
