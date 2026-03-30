import type { TradeOrder } from '@prisma/client';
import { TradeOrderDto } from '@shared/types';

export function toTradeOrderDto(order: TradeOrder): TradeOrderDto {
  return {
    docId: order.id,
    docType: 'tradeOrder',
    data: {
      tradeOrderNumber: order.tradeOrderNumber,
      instrumentId: order.instrumentId,
      quantity: order.quantity,
      settlementDate: order.settlementDate.toISOString(),
    },
  };
}

export function toTradeOrderDtoList(orders: TradeOrder[]): TradeOrderDto[] {
  return orders.map(toTradeOrderDto);
}
