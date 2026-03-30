import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../../../app';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';

const prisma = new PrismaClient();

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// GET /api/trade-orders
// ---------------------------------------------------------------------------

describe('GET /api/trade-orders', () => {
  it('returns 200 with success=true', async () => {
    const res = await request(app).get('/api/trade-orders');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns an array of 10 trade orders', async () => {
    const res = await request(app).get('/api/trade-orders');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(10);
  });

  it('each trade order has the correct DTO shape', async () => {
    const res = await request(app).get('/api/trade-orders');
    for (const order of res.body.data) {
      expect(order).toHaveProperty('docId');
      expect(order).toHaveProperty('docType', 'tradeOrder');
      expect(order).toHaveProperty('data.tradeOrderNumber');
      expect(order).toHaveProperty('data.instrumentId');
      expect(typeof order.data.quantity).toBe('number');
      expect(order).toHaveProperty('data.settlementDate');
    }
  });

  it('settlementDate is an ISO 8601 string', async () => {
    const res = await request(app).get('/api/trade-orders');
    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
    for (const order of res.body.data) {
      expect(order.data.settlementDate).toMatch(isoRegex);
    }
  });

  it('contains TRD-20240115-001 through TRD-20240115-010', async () => {
    const res = await request(app).get('/api/trade-orders');
    const refs: string[] = res.body.data.map(
      (o: { data: { tradeOrderNumber: string } }) => o.data.tradeOrderNumber,
    );
    for (let i = 1; i <= 10; i++) {
      const num = String(i).padStart(3, '0');
      expect(refs).toContain(`TRD-20240115-${num}`);
    }
  });
});

// ---------------------------------------------------------------------------
// GET /api/trade-orders/:id
// ---------------------------------------------------------------------------

describe('GET /api/trade-orders/:id', () => {
  it('returns 200 with the correct order for a valid ID', async () => {
    const order = await prisma.tradeOrder.findFirstOrThrow({
      where: { tradeOrderNumber: 'TRD-20240115-001' },
    });
    const res = await request(app).get(`/api/trade-orders/${order.id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.docId).toBe(order.id);
    expect(res.body.data.data.tradeOrderNumber).toBe('TRD-20240115-001');
    expect(res.body.data.data.instrumentId).toBe('AAPL');
    expect(res.body.data.data.quantity).toBe(1000);
  });

  it('returns 404 for a non-existent ID', async () => {
    const res = await request(app).get('/api/trade-orders/non-existent-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/TRADE_ORDER_NOT_FOUND|not found/i);
  });

  it('returns the standard ApiResponse shape on 404', async () => {
    const res = await request(app).get('/api/trade-orders/bad-id');
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('data', null);
    expect(typeof res.body.error).toBe('string');
  });
});
