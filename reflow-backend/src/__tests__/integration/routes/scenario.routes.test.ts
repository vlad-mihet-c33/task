import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// GET /api/scenarios
// ---------------------------------------------------------------------------

describe('GET /api/scenarios', () => {
  it('returns 200 with success=true', async () => {
    const res = await request(app).get('/api/scenarios');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns an array of 8 scenarios', async () => {
    const res = await request(app).get('/api/scenarios');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(8);
  });

  it('each scenario has id, name, description, and tradeOrderIds', async () => {
    const res = await request(app).get('/api/scenarios');
    for (const sc of res.body.data) {
      expect(typeof sc.id).toBe('string');
      expect(typeof sc.name).toBe('string');
      expect(typeof sc.description).toBe('string');
      expect(Array.isArray(sc.tradeOrderIds)).toBe(true);
    }
  });

  it('Scenario 1 has exactly one tradeOrderId', async () => {
    const res = await request(app).get('/api/scenarios');
    const sc = res.body.data.find((s: { name: string }) => s.name.includes('Scenario 1'));
    expect(sc).toBeDefined();
    expect(sc.tradeOrderIds).toHaveLength(1);
  });

  it('Scenario 7 has exactly two tradeOrderIds (channel conflict)', async () => {
    const res = await request(app).get('/api/scenarios');
    const sc = res.body.data.find((s: { name: string }) => s.name.includes('Scenario 7'));
    expect(sc).toBeDefined();
    expect(sc.tradeOrderIds).toHaveLength(2);
  });

  it('Scenario 8 has exactly two tradeOrderIds (cross-channel pipeline)', async () => {
    const res = await request(app).get('/api/scenarios');
    const sc = res.body.data.find((s: { name: string }) => s.name.includes('Scenario 8'));
    expect(sc).toBeDefined();
    expect(sc.tradeOrderIds).toHaveLength(2);
  });

  it('every tradeOrderId in every scenario references a real trade order', async () => {
    const ordersRes = await request(app).get('/api/trade-orders');
    const allOrderIds = new Set<string>(
      ordersRes.body.data.map((o: { docId: string }) => o.docId),
    );

    const scenariosRes = await request(app).get('/api/scenarios');
    for (const sc of scenariosRes.body.data) {
      for (const id of sc.tradeOrderIds as string[]) {
        expect(allOrderIds.has(id)).toBe(true);
      }
    }
  });

  it('no two scenarios share the same id', async () => {
    const res = await request(app).get('/api/scenarios');
    const ids: string[] = res.body.data.map((s: { id: string }) => s.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});
