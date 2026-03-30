/**
 * Shared database helpers for integration tests.
 *
 * Usage in any integration test file:
 *
 *   import { setupTestDatabase, teardownTestDatabase } from '../helpers/db';
 *
 *   beforeAll(setupTestDatabase);
 *   afterAll(teardownTestDatabase);
 */

import { PrismaClient } from '@prisma/client';
import { resetDatabase, seed } from '../../../prisma/seed';

const prisma = new PrismaClient();

/**
 * Resets the database and runs the full seed before a test suite.
 * Call this in `beforeAll`.
 */
export async function setupTestDatabase(): Promise<void> {
  await seed();
}

/**
 * Resets the database after a test suite to leave a clean state.
 * Call this in `afterAll`.
 */
export async function teardownTestDatabase(): Promise<void> {
  await resetDatabase();
  await prisma.$disconnect();
}
