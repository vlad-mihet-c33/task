import { ApiResponse } from '@shared/types';

// Builds a successful API response. All route handlers must use this.
export const successResponse = <T>(data: T): ApiResponse<T> => ({
  data,
  success: true,
  error: null,
});

// Builds a failed API response. Used by the error middleware.
export const errorResponse = (error: string): ApiResponse<null> => ({
  data: null,
  success: false,
  error,
});
