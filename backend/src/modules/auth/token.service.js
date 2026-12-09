import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const REFRESH_COOKIE_NAME = 'refreshToken';

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashIpAddress(ip) {
  if (!ip) return undefined;
  return crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 32);
}

/**
 * Parses compact duration strings like `15m`, `7d`, `24h`, `60s` into milliseconds.
 */
export function parseDurationMs(durationStr, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
  const match = /^(\d+)([smhd])$/i.exec(String(durationStr || '').trim());
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

export function signAccessToken({ userId, role }, config) {
  return jwt.sign({ sub: String(userId), role }, config.JWT_ACCESS_SECRET, {
    expiresIn: config.JWT_ACCESS_EXPIRY || '15m',
  });
}

export function verifyAccessToken(token, config) {
  return jwt.verify(token, config.JWT_ACCESS_SECRET);
}

export function buildRefreshCookieOptions(config) {
  return {
    httpOnly: true,
    secure: Boolean(config.COOKIE_SECURE),
    sameSite: config.COOKIE_SAME_SITE || 'lax',
    path: '/api/v1/auth',
    maxAge: parseDurationMs(config.JWT_REFRESH_EXPIRY, 7 * 24 * 60 * 60 * 1000),
  };
}
