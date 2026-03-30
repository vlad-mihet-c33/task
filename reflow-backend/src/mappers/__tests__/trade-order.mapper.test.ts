import { describe, it, expect } from 'vitest';
import type { TradeOrder } from '@prisma/client';
import { toTradeOrderDto, toTradeOrderDtoList } from '../trade-order.mapper';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const NOW = new Date('2024-01-01T00:00:00.000Z');

function makeOrder(overrides: Partial<TradeOrder> = {}): TradeOrder {
  return {
    id: 'order-1',
    tradeOrderNumber: 'TRD-20240115-001',
    instrumentId: 'AAPL',
    quantity: 1000,
    settlementDate: new Date('2024-01-16T00:00:00.000Z'),
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// toTradeOrderDto — happy path
// ---------------------------------------------------------------------------

describe('toTradeOrderDto', () => {
  it('maps docId and docType correctly', () => {
    const dto = toTradeOrderDto(makeOrder({ id: 'order-xyz' }));
    expect(dto.docId).toBe('order-xyz');
    expect(dto.docType).toBe('tradeOrder');
  });

  it('maps tradeOrderNumber', () => {
    const dto = toTradeOrderDto(makeOrder({ tradeOrderNumber: 'TRD-20240115-042' }));
    expect(dto.data.tradeOrderNumber).toBe('TRD-20240115-042');
  });

  it('maps instrumentId', () => {
    const dto = toTradeOrderDto(makeOrder({ instrumentId: 'EUR/USD' }));
    expect(dto.data.instrumentId).toBe('EUR/USD');
  });

  it('maps quantity as a number', () => {
    const dto = toTradeOrderDto(makeOrder({ quantity: 500000 }));
    expect(dto.data.quantity).toBe(500000);
  });

  it('maps fractional quantity', () => {
    const dto = toTradeOrderDto(makeOrder({ quantity: 0.5 }));
    expect(dto.data.quantity).toBe(0.5);
  });

  it('converts settlementDate to ISO 8601 string', () => {
    const dto = toTradeOrderDto(makeOrder());
    expect(dto.data.settlementDate).toBe('2024-01-16T00:00:00.000Z');
  });

  it('maps all fields in a single assertion', () => {
    const dto = toTradeOrderDto(makeOrder());
    expect(dto).toEqual({
      docId: 'order-1',
      docType: 'tradeOrder',
      data: {
        tradeOrderNumber: 'TRD-20240115-001',
        instrumentId: 'AAPL',
        quantity: 1000,
        settlementDate: '2024-01-16T00:00:00.000Z',
      },
    });
  });
});

// ---------------------------------------------------------------------------
// toTradeOrderDtoList
// ---------------------------------------------------------------------------

describe('toTradeOrderDtoList', () => {
  it('returns an empty array for an empty input', () => {
    expect(toTradeOrderDtoList([])).toEqual([]);
  });

  it('maps multiple orders preserving order', () => {
    const orders = [
      makeOrder({ id: 'o-1', tradeOrderNumber: 'TRD-001' }),
      makeOrder({ id: 'o-2', tradeOrderNumber: 'TRD-002' }),
      makeOrder({ id: 'o-3', tradeOrderNumber: 'TRD-003' }),
    ];
    const dtos = toTradeOrderDtoList(orders);
    expect(dtos).toHaveLength(3);
    expect(dtos[0].docId).toBe('o-1');
    expect(dtos[1].docId).toBe('o-2');
    expect(dtos[2].docId).toBe('o-3');
  });
});
