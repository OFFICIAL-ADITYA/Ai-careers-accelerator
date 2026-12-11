/**
 * Sends a standardized NextOfSkill API success JSON envelope (`API_DOCUMENTATION.md` §1.1).
 */
export function sendSuccess(res, { statusCode = 200, message, data = null, meta = {} } = {}) {
  const payload = {
    success: true,
    ...(message ? { message } : {}),
    data,
    meta: {
      requestId: res.req?.id,
      timestamp: new Date().toISOString(),
      ...meta,
    },
  };
  return res.status(statusCode).json(payload);
}
