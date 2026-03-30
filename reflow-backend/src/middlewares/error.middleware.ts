import { ErrorRequestHandler } from 'express';
import { handleError } from '../utils/handle-error';
import { errorResponse } from '../utils/response.utils';

// Global error middleware — must be registered last in Express.
// Catches anything passed to next(err) and returns a standardised JSON response.
export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  const { statusCode, message } = handleError(err);
  res.status(statusCode).json(errorResponse(message));
};
