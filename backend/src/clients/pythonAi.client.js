import axios from 'axios';
import { Errors } from '../utils/AppError.js';

function isPreExecutionTransientError(error) {
  const status = error?.response?.status;
  if (status && [502, 503].includes(status)) {
    return true;
  }
  return ['ECONNRESET', 'ECONNREFUSED'].includes(error?.code);
}

/**
 * Creates an authenticated internal HTTP client for Python FastAPI (`/internal/v1/*`).
 * Always attaches `X-Internal-Token` and propagates `X-Request-Id`.
 *
 * Timeout & Retry Policy (Issue 3):
 * - Default request timeout (`45000ms`) exceeds Python's bounded LLM execution budget (~38s).
 * - Timeouts (`ECONNABORTED`, `ETIMEDOUT`, `504`) are NEVER retried to prevent duplicate AI calls.
 * - LLM-generating endpoints disable retries at the gateway layer because Python `LLMProvider`
 *   already executes bounded repair/transient retries inside its wall-clock budget.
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

  async function postInternal(path, payload, { requestId, timeout, retryOnTransient = true } = {}) {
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
      if (retryOnTransient && isPreExecutionTransientError(error)) {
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
      postInternal('/internal/v1/resume/parse', payload, {
        timeout: 15000,
        retryOnTransient: true,
        ...opts,
      }),
    analyzeResume: (payload, opts) =>
      postInternal('/internal/v1/resume/analyze', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    analyzeSkillGaps: (payload, opts) =>
      postInternal('/internal/v1/skills/gap-analysis', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    matchJobs: (payload, opts) =>
      postInternal('/internal/v1/jobs/match', payload, {
        timeout: 15000,
        retryOnTransient: true,
        ...opts,
      }),
    generateInterview: (payload, opts) =>
      postInternal('/internal/v1/interviews/generate', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    evaluateInterview: (payload, opts) =>
      postInternal('/internal/v1/interviews/evaluate', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    generateAssessment: (payload, opts) =>
      postInternal('/internal/v1/assessments/generate', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    evaluateAssessment: (payload, opts) =>
      postInternal('/internal/v1/assessments/evaluate', payload, {
        timeout: 15000,
        retryOnTransient: true,
        ...opts,
      }),
    generateRoadmap: (payload, opts) =>
      postInternal('/internal/v1/roadmaps/generate', payload, {
        retryOnTransient: false,
        ...opts,
      }),
    respondChat: (payload, opts) =>
      postInternal('/internal/v1/chat/respond', payload, {
        retryOnTransient: false,
        ...opts,
      }),
  };
}
