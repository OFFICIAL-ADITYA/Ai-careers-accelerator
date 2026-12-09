import { Errors } from '../utils/AppError.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const QUERY_OPERATOR_RE = /(?:^|\W)\$(?:where|gt|gte|lt|lte|ne|in|nin|regex|expr|or|and)\b/i;

function findDangerousPayload(value, path, checkQueryStrings = false) {
  if (value === null || value === undefined) return null;

  if (typeof value === 'string') {
    if (checkQueryStrings && QUERY_OPERATOR_RE.test(value)) {
      return `Disallowed NoSQL operator token in ${path}`;
    }
    return null;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = findDangerousPayload(value[i], `${path}[${i}]`, checkQueryStrings);
      if (hit) return hit;
    }
    return null;
  }

  if (typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.includes('$') || FORBIDDEN_KEYS.has(key)) {
        return `Disallowed key "${key}" at ${path}`;
      }
      const hit = findDangerousPayload(value[key], `${path}.${key}`, checkQueryStrings);
      if (hit) return hit;
    }
  }

  return null;
}

/**
 * Defense-in-depth NoSQL & prototype-pollution guard rejecting `$`-prefixed object keys
 * and operator tokens in query parameters before Zod/controllers execute.
 */
export function nosqlGuardMiddleware(req, _res, next) {
  const checks = [
    findDangerousPayload(req.params, 'params', true),
    findDangerousPayload(req.query, 'query', true),
    findDangerousPayload(req.body, 'body', false),
  ];

  const violation = checks.find(Boolean);
  if (violation) {
    return next(Errors.validation(violation, [{ field: 'request', message: violation }]));
  }

  return next();
}
