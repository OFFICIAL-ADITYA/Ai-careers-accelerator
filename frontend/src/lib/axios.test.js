import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  AI_REQUEST_TIMEOUT_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
  attachAuthInterceptors,
  createApiClient,
} from './axios.js';

describe('Axios single-flight silent refresh interceptor (TASK-006)', () => {
  it('batches concurrent 401 responses behind a single refresh call and replays requests', async () => {
    let currentToken = 'expired-token';
    const refreshAuth = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
      return 'fresh-token';
    });
    const onRefreshSuccess = vi.fn((token) => {
      currentToken = token;
    });
    const onRefreshFailure = vi.fn();

    const mockAdapter = vi.fn(async (config) => {
      const authHeader = config.headers?.Authorization;
      if (authHeader === 'Bearer expired-token') {
        const error = new Error('Token expired');
        error.config = config;
        error.response = { status: 401, data: { error: { code: 'TOKEN_EXPIRED' } } };
        throw error;
      }
      return {
        status: 200,
        data: { success: true, path: config.url, tokenUsed: authHeader },
        headers: {},
        config,
      };
    });

    const client = axios.create({ baseURL: 'http://localhost:5000/api/v1', adapter: mockAdapter });
    attachAuthInterceptors(client, {
      getAccessToken: () => currentToken,
      refreshAuth,
      onRefreshSuccess,
      onRefreshFailure,
    });

    const [res1, res2] = await Promise.all([
      client.get('/resumes'),
      client.get('/skills/my-skills'),
    ]);

    expect(refreshAuth).toHaveBeenCalledTimes(1);
    expect(onRefreshSuccess).toHaveBeenCalledWith('fresh-token');
    expect(onRefreshFailure).not.toHaveBeenCalled();
    expect(res1.data.tokenUsed).toBe('Bearer fresh-token');
    expect(res2.data.tokenUsed).toBe('Bearer fresh-token');
  });

  it('invokes onRefreshFailure when refresh fails', async () => {
    const refreshAuth = vi.fn().mockRejectedValue(new Error('Refresh token revoked'));
    const onRefreshFailure = vi.fn();

    const mockAdapter = vi.fn(async (config) => {
      const error = new Error('Unauthorized');
      error.config = config;
      error.response = { status: 401 };
      throw error;
    });

    const client = axios.create({ baseURL: 'http://localhost:5000/api/v1', adapter: mockAdapter });
    attachAuthInterceptors(client, {
      getAccessToken: () => 'expired-token',
      refreshAuth,
      onRefreshSuccess: vi.fn(),
      onRefreshFailure,
    });

    await expect(client.get('/users/me')).rejects.toThrow();
    expect(refreshAuth).toHaveBeenCalledTimes(1);
    expect(onRefreshFailure).toHaveBeenCalledTimes(1);
  });

  it('configures aligned standard (15s) and AI (60s) Axios timeout constants', () => {
    const client = createApiClient('http://localhost:5000/api/v1');
    expect(DEFAULT_REQUEST_TIMEOUT_MS).toBe(15000);
    expect(AI_REQUEST_TIMEOUT_MS).toBe(60000);
    expect(client.defaults.timeout).toBe(15000);
  });
});
