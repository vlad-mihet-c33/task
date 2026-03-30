// Standard API response wrapper used by all endpoints.
// No Prisma imports allowed in this file or anywhere in shared/.

export interface ApiResponse<T = null> {
  data: T | null;
  success: boolean;
  error: string | null;
}
