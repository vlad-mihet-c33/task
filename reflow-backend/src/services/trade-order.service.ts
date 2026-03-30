import { TradeOrderDto } from '@shared/types';
import { AppError, ErrorCode } from '../errors';
import { findAllTradeOrders, findTradeOrderById } from '../repositories/trade-order.repository';
import { toTradeOrderDto, toTradeOrderDtoList } from '../mappers/trade-order.mapper';

export async function getAllTradeOrders(): Promise<TradeOrderDto[]> {
  const orders = await findAllTradeOrders();
  return toTradeOrderDtoList(orders);
}

export async function getTradeOrderById(id: string): Promise<TradeOrderDto> {
  const order = await findTradeOrderById(id);
  if (!order) {
    throw new AppError(
      ErrorCode.TRADE_ORDER_NOT_FOUND,
      404,
      `Trade order not found: ${id}`,
    );
  }
  return toTradeOrderDto(order);
}
