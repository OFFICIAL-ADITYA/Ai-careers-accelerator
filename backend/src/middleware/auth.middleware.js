import { User } from '../models/index.js';
import { verifyAccessToken } from '../modules/auth/token.service.js';
import { Errors } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verifies Bearer JWT access tokens, checks active account status,
 * enforces immediate revocation after password reset, and enforces email verification.
 */
export function createAuthMiddleware(config, { requireVerifiedEmail = true } = {}) {
  return asyncHandler(async (req, _res, next) => {
    const authHeader = req.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw Errors.unauthorized('Authentication required', 'UNAUTHORIZED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = verifyAccessToken(token, config);
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        throw Errors.unauthorized('Access token has expired', 'TOKEN_EXPIRED');
      }
      throw Errors.unauthorized('Invalid access token', 'UNAUTHORIZED');
    }

    const user = await User.findById(decoded.sub)
      .select('_id email fullName role isEmailVerified accountStatus passwordChangedAt')
      .lean();
    if (!user) {
      throw Errors.unauthorized('User account no longer exists', 'UNAUTHORIZED');
    }

    if (user.accountStatus !== 'active') {
      throw Errors.forbidden('Account is not active');
    }

    if (user.passwordChangedAt && decoded.iat) {
      const issuedAtMs = decoded.iat * 1000;
      const changedAtMs = user.passwordChangedAt.getTime();
      // 1-second skew buffer for tokens minted within the same second
      if (issuedAtMs + 1000 < changedAtMs) {
        throw Errors.unauthorized('Session invalidated by password change', 'TOKEN_EXPIRED');
      }
    }

    if (requireVerifiedEmail && !user.isEmailVerified) {
      throw Errors.forbidden(
        'Email verification is required to access this resource',
        'EMAIL_NOT_VERIFIED'
      );
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    };

    next();
  });
}
