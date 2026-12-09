import axios from 'axios';
import { Errors } from '../utils/AppError.js';

function isTransientError(error) {
  const status = error?.response?.status;
  if (status && [502, 503, 504].includes(status)) {
    return true;
  }
  return ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNABORTED'].includes(error?.code);
}

/**
 * Creates an authenticated internal HTTP client for Python FastAPI (`/internal/v1/*`).
 * Always attaches `X-Internal-Token` and propagates `X-Request-Id`.
 */
export function createPythonAiClient({ baseURL, internalToken, timeoutMs = 45000, adapter } = {}) {
  const client = axios.create({
    baseURL,
    timeout: timeoutMs,
    ...(adapter ? { adapter } : {}),
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Token': internalToken,
    },
  });

  async function postInternal(path, payload, { requestId, timeout } = {}) {
    const config = {
      ...(timeout ? { timeout } : {}),
      headers: {
        'X-Internal-Token': internalToken,
        ...(requestId ? { 'X-Request-Id': requestId } : {}),
      },
    };

    try {
      const response = await client.post(path, payload, config);
      return response.data;
    } catch (error) {
      if (isTransientError(error)) {
        try {
          const retryResponse = await client.post(path, payload, config);
          return retryResponse.data;
        } catch (retryError) {
          if (retryError?.response?.status >= 400 && retryError?.response?.status < 500) {
            throw Errors.validation('AI service rejected request payload');
          }
          throw Errors.aiUnavailable();
        }
      }

      if (error?.response?.status >= 400 && error?.response?.status < 500) {
        throw Errors.validation('AI service rejected request payload');
      }
      throw Errors.aiUnavailable();
    }
  }

  return {
    async checkHealth() {
      try {
        const res = await client.get('/internal/v1/health', { timeout: 3000 });
        return {
          status: res.data?.status === 'ok' ? 'reachable' : 'degraded',
          modelsLoaded: res.data?.modelsLoaded ?? null,
        };
      } catch {
        return { status: 'unreachable', modelsLoaded: null };
      }
    },

    parseResume: (payload, opts) =>
      postInternal('/internal/v1/resume/parse', payload, { timeout: 15000, ...opts }),
    analyzeResume: (payload, opts) => postInternal('/internal/v1/resume/analyze', payload, opts),
    analyzeSkillGaps: (payload, opts) =>
      postInternal('/internal/v1/skills/gap-analysis', payload, opts),
    matchJobs: (payload, opts) =>
      postInternal('/internal/v1/jobs/match', payload, { timeout: 15000, ...opts }),
    generateInterview: (payload, opts) =>
      postInternal('/internal/v1/interviews/generate', payload, opts),
    evaluateInterview: (payload, opts) =>
      postInternal('/internal/v1/interviews/evaluate', payload, opts),
    generateAssessment: (payload, opts) =>
      postInternal('/internal/v1/assessments/generate', payload, opts),
    evaluateAssessment: (payload, opts) =>
      postInternal('/internal/v1/assessments/evaluate', payload, opts),
    generateRoadmap: (payload, opts) =>
      postInternal('/internal/v1/roadmaps/generate', payload, opts),
    respondChat: (payload, opts) => postInternal('/internal/v1/chat/respond', payload, opts),
  };
}
