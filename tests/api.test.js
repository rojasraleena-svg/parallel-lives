/**
 * api.test.js — API 端点集成测试
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../server.js';

describe('API Endpoints', () => {
  describe('GET /api/presets', () => {
    it('应该返回预设列表', async () => {
      const res = await request(app).get('/api/presets');
      expect(res.status).toBe(200);
      expect(res.body.presets).toBeInstanceOf(Array);
      expect(res.body.presets.length).toBe(3);
    });
  });

  describe('POST /api/generate', () => {
    it('应该拒绝无效的画像', async () => {
      const res = await request(app)
        .post('/api/generate')
        .send({ name: '', gender: '男' });
      expect(res.status).toBe(400);
    });

    it('应该接受预设名称并创建任务', async () => {
      const res = await request(app)
        .post('/api/generate')
        .send({ preset: '小镇青年' });
      expect(res.status).toBe(200);
      expect(res.body.taskId).toBeDefined();
      expect(res.body.status).toBe('pending');
    });

    it('应该接受完整画像数据', async () => {
      const profile = {
        name: '测试用户', gender: '男', birth_year: 1998, birth_place: '北京',
        academic_aptitude: 5, social_aptitude: 5, artistic_aptitude: 5,
        resilience: 5, risk_tolerance: 5,
        family_ses: '中', parenting_style: '民主型',
        personality_tags: ['理性'], interests: ['科学与技术']
      };
      const res = await request(app)
        .post('/api/generate')
        .send(profile);
      expect(res.status).toBe(200);
      expect(res.body.taskId).toBeDefined();
    });
  });

  describe('GET /api/status/:taskId', () => {
    it('应该返回404对于不存在的任务', async () => {
      const res = await request(app).get('/api/status/fake-task-id');
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/result/:taskId', () => {
    it('应该返回404对于不存在的任务', async () => {
      const res = await request(app).get('/api/result/fake-task-id');
      expect(res.status).toBe(404);
    });
  });
});
