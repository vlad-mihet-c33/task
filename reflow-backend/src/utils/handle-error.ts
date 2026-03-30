import { AppError, ErrorCode, ErrorMessages } from '../errors';

// Maps any thrown value to a safe { statusCode, message } pair.
// Used by the error middleware — keeps error formatting logic out of the middleware itself.
export function handleError(error: unknown): {
  statusCode: number;
  message: string;
} {
  if (error instanceof AppError) {
    return { statusCode: error.statusCode, message: error.message };
  }

  // Log unexpected errors for debugging without exposing internals to the client
  console.error('[Unhandled error]', error);

  return {
    statusCode: 500,
    message: ErrorMessages[ErrorCode.INTERNAL_ERROR],
  };
}
