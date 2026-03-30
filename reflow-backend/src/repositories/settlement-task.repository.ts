import prisma from '../prisma/client';
import type { SettlementTask } from '@prisma/client';

export async function findAllTasks(): Promise<SettlementTask[]> {
  return prisma.settlementTask.findMany();
}

export async function findTaskById(id: string): Promise<SettlementTask | null> {
  return prisma.settlementTask.findUnique({ where: { id } });
}
