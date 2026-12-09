import crypto from 'node:crypto';

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * Assigns or preserves a safe `X-Request-Id` on every request for distributed tracing.
 */
export function requestIdMiddleware(req, res, next) {
  const incoming = req.get('x-request-id');
  const requestId = incoming && SAFE_REQUEST_ID_RE.test(incoming) ? incoming : crypto.randomUUID();

  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
