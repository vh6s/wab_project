import { describe, it, expect } from 'vitest';
import request from '../request.js';

describe('Collection API', () => {
  it('GET /api/collection vrátí 401 bez přihlášení', async () => {
    const res = await request.get('/api/collection');
    expect(res.status).toBe(401);
  });
});