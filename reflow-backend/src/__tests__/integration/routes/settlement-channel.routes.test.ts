import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../../../app';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';

const prisma = new PrismaClient();

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// GET /api/settlement-channels
// ---------------------------------------------------------------------------

describe('GET /api/settlement-channels', () => {
  it('returns 200 with success=true', async () => {
    const res = await request(app).get('/api/settlement-channels');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns an array of 3 channels', async () => {
    const res = await request(app).get('/api/settlement-channels');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(3);
  });

  it('each channel has the correct DTO shape', async () => {
    const res = await request(app).get('/api/settlement-channels');
    for (const ch of res.body.data) {
      expect(ch).toHaveProperty('docId');
      expect(ch).toHaveProperty('docType', 'settlementChannel');
      expect(ch).toHaveProperty('data.name');
      expect(Array.isArray(ch.data.operatingHours)).toBe(true);
      expect(Array.isArray(ch.data.blackoutWindows)).toBe(true);
    }
  });

  it('returns channels named SWIFT, TARGET2, and FedWire', async () => {
    const res = await request(app).get('/api/settlement-channels');
    const names: string[] = res.body.data.map((ch: { data: { name: string } }) => ch.data.name);
    expect(names).toContain('SWIFT');
    expect(names).toContain('TARGET2');
    expect(names).toContain('FedWire');
  });

  it('operating hours include id, dayOfWeek, startHour, endHour', async () => {
    const res = await request(app).get('/api/settlement-channels');
    const swift = res.body.data.find((ch: { data: { name: string } }) => ch.data.name === 'SWIFT');
    expect(swift.data.operatingHours.length).toBeGreaterThan(0);
    const oh = swift.data.operatingHours[0];
    expect(oh).toHaveProperty('id');
    expect(typeof oh.dayOfWeek).toBe('number');
    expect(typeof oh.startHour).toBe('number');
    expect(typeof oh.endHour).toBe('number');
  });
});

// ---------------------------------------------------------------------------
// GET /api/settlement-channels/:id
// ---------------------------------------------------------------------------

describe('GET /api/settlement-channels/:id', () => {
  it('returns 200 with the correct channel for a valid ID', async () => {
    const channel = await prisma.settlementChannel.findFirstOrThrow({
      where: { name: 'SWIFT' },
    });
    const res = await request(app).get(`/api/settlement-channels/${channel.id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.docId).toBe(channel.id);
    expect(res.body.data.data.name).toBe('SWIFT');
  });

  it('includes operatingHours and blackoutWindows for SWIFT', async () => {
    const channel = await prisma.settlementChannel.findFirstOrThrow({
      where: { name: 'SWIFT' },
    });
    const res = await request(app).get(`/api/settlement-channels/${channel.id}`);
    expect(res.body.data.data.operatingHours).toHaveLength(5);
    expect(res.body.data.data.blackoutWindows).toHaveLength(1);
  });

  it('returns 404 for a non-existent ID', async () => {
    const res = await request(app).get('/api/settlement-channels/non-existent-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/CHANNEL_NOT_FOUND|not found/i);
  });

  it('returns the standard ApiResponse shape on 404', async () => {
    const res = await request(app).get('/api/settlement-channels/bad-id');
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('data', null);
    expect(typeof res.body.error).toBe('string');
  });
});
