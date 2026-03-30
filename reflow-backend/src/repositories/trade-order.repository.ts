import prisma from '../prisma/client';
import type { TradeOrder } from '@prisma/client';

export async function findAllTradeOrders(): Promise<TradeOrder[]> {
  return prisma.tradeOrder.findMany();
}

export async function findTradeOrderById(id: string): Promise<TradeOrder | null> {
  return prisma.tradeOrder.findUnique({ where: { id } });
}
