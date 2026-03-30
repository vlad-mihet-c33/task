import { PrismaClient } from '@prisma/client';

// Singleton Prisma client — one instance shared across the entire process.
// Node.js module caching guarantees this file is evaluated once per process,
// so every import of this module gets the same PrismaClient instance.
// This prevents connection pool exhaustion, especially important for SQLite
// which allows only one concurrent write connection.
const prisma = new PrismaClient();

export default prisma;
