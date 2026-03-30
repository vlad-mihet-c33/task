import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../../../app';
import { setupTestDatabase, teardownTestDatabase } from '../../helpers/db';

const prisma = new PrismaClient();

beforeAll(setupTestDatabase);
afterAll(teardownTestDatabase);

// ---------------------------------------------------------------------------
// GET /api/settlement-tasks
// ---------------------------------------------------------------------------

describe('GET /api/settlement-tasks', () => {
  it('returns 200 with success=true', async () => {
    const res = await request(app).get('/api/settlement-tasks');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns an array of 23 tasks', async () => {
    const res = await request(app).get('/api/settlement-tasks');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(23);
  });

  it('each task has the correct DTO shape', async () => {
    const res = await request(app).get('/api/settlement-tasks');
    for (const task of res.body.data) {
      expect(task).toHaveProperty('docId');
      expect(task).toHaveProperty('docType', 'settlementTask');
      expect(task).toHaveProperty('data.taskReference');
      expect(task).toHaveProperty('data.tradeOrderId');
      expect(task).toHaveProperty('data.settlementChannelId');
      expect(task).toHaveProperty('data.taskType');
      expect(task).toHaveProperty('data.durationMinutes');
      expect(task).toHaveProperty('data.prepTimeMinutes');
      expect(task).toHaveProperty('data.isRegulatoryHold');
      expect(Array.isArray(task.data.dependsOnTaskIds)).toBe(true);
    }
  });

  it('dependsOnTaskIds is a parsed array (not a raw JSON string)', async () => {
    const res = await request(app).get('/api/settlement-tasks');
    for (const task of res.body.data) {
      expect(typeof task.data.dependsOnTaskIds).not.toBe('string');
      expect(Array.isArray(task.data.dependsOnTaskIds)).toBe(true);
    }
  });

  it('startDate and endDate are ISO 8601 strings', async () => {
    const res = await request(app).get('/api/settlement-tasks');
    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
    for (const task of res.body.data) {
      expect(task.data.startDate).toMatch(isoRegex);
      expect(task.data.endDate).toMatch(isoRegex);
    }
  });
});

// ---------------------------------------------------------------------------
// GET /api/settlement-tasks/:id
// ---------------------------------------------------------------------------

describe('GET /api/settlement-tasks/:id', () => {
  it('returns 200 with the correct task for a valid ID', async () => {
    const task = await prisma.settlementTask.findFirstOrThrow({
      where: { taskReference: 'STL-20240115-001' },
    });
    const res = await request(app).get(`/api/settlement-tasks/${task.id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.docId).toBe(task.id);
    expect(res.body.data.data.taskReference).toBe('STL-20240115-001');
  });

  it('returns the diamond-dependency task with two dependsOnTaskIds', async () => {
    const task = await prisma.settlementTask.findFirstOrThrow({
      where: { taskReference: 'STL-20240115-008' },
    });
    const res = await request(app).get(`/api/settlement-tasks/${task.id}`);
    expect(res.body.data.data.dependsOnTaskIds).toHaveLength(2);
  });

  it('returns 404 for a non-existent ID', async () => {
    const res = await request(app).get('/api/settlement-tasks/non-existent-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/TASK_NOT_FOUND|not found/i);
  });

  it('returns the standard ApiResponse shape on 404', async () => {
    const res = await request(app).get('/api/settlement-tasks/bad-id');
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('data', null);
    expect(typeof res.body.error).toBe('string');
  });

  it('regulatory hold task has isRegulatoryHold=true', async () => {
    const task = await prisma.settlementTask.findFirstOrThrow({
      where: { isRegulatoryHold: true },
    });
    const res = await request(app).get(`/api/settlement-tasks/${task.id}`);
    expect(res.body.data.data.isRegulatoryHold).toBe(true);
  });
});
