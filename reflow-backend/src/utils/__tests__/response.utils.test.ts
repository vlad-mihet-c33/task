import { describe, it, expect } from 'vitest';
import { successResponse, errorResponse } from '../response.utils';

describe('successResponse', () => {
  it('returns data, success true, and error null', () => {
    const result = successResponse({ id: '1', name: 'test' });

    expect(result).toEqual({
      data: { id: '1', name: 'test' },
      success: true,
      error: null,
    });
  });

  it('works with null data', () => {
    const result = successResponse(null);

    expect(result.success).toBe(true);
    expect(result.data).toBeNull();
    expect(result.error).toBeNull();
  });

  it('works with array data', () => {
    const result = successResponse([1, 2, 3]);

    expect(result.data).toEqual([1, 2, 3]);
  });
});

describe('errorResponse', () => {
  it('returns data null, success false, and the error message', () => {
    const result = errorResponse('Something went wrong');

    expect(result).toEqual({
      data: null,
      success: false,
      error: 'Something went wrong',
    });
  });

  it('never has data set', () => {
    const result = errorResponse('any error');

    expect(result.data).toBeNull();
    expect(result.success).toBe(false);
  });
});
