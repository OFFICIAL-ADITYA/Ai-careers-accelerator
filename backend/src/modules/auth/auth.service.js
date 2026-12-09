import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { RefreshToken, User, UserProfile } from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';
import {
  generateOpaqueToken,
  hashIpAddress,
  hashToken,
  parseDurationMs,
  signAccessToken,
} from './token.service.js';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

function formatUserDto(user, profile) {
  return {
    id: user._id.toString(),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    careerProfileType: profile?.careerProfileType ?? null,
    onboardingCompleted: profile?.onboardingCompleted ?? false,
  };
}

export function createAuthService({ config, emailClient, logger }) {
  const saltRounds = config.BCRYPT_SALT_ROUNDS || 12;
  const refreshTtlMs = parseDurationMs(config.JWT_REFRESH_EXPIRY, 7 * 24 * 60 * 60 * 1000);

  async function issueSessionTokens({ user, profile, userAgent, ipAddress, familyId }) {
    const accessToken = signAccessToken({ userId: user._id, role: user.role }, config);
    const rawRefreshToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawRefreshToken);

    await RefreshToken.create({
      userId: user._id,
      tokenHash,
      familyId: familyId || crypto.randomUUID(),
      isRevoked: false,
      expiresAt: new Date(Date.now() + refreshTtlMs),
      userAgent: userAgent ? String(userAgent).slice(0, 256) : undefined,
      ipAddressHash: hashIpAddress(ipAddress),
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: formatUserDto(user, profile),
    };
  }

  return {
    async register({ fullName, email, password, careerProfileType }) {
      const existing = await User.findOne({ email }).lean();
      if (existing) {
        throw Errors.conflict('An account with this email already exists', 'CONFLICT');
      }

      const passwordHash = await bcrypt.hash(password, saltRounds);
      const rawVerificationToken = generateOpaqueToken(32);

      const user = await User.create({
        fullName,
        email,
        passwordHash,
        role: 'user',
        isEmailVerified: false,
        emailVerificationTokenHash: hashToken(rawVerificationToken),
        emailVerificationExpiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      });

      const profile = await UserProfile.create({
        userId: user._id,
        careerProfileType,
        onboardingCompleted: false,
      });

      const verificationUrl = `${config.FRONTEND_URL}/verify-email?token=${rawVerificationToken}`;
      try {
        await emailClient?.sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          verificationUrl,
        });
      } catch (err) {
        logger?.warn({ err, userId: user._id.toString() }, 'Failed to dispatch verification email');
      }

      return {
        user: formatUserDto(user, profile),
      };
    },

    async verifyEmail({ token }) {
      const tokenHash = hashToken(token);
      const user = await User.findOne({
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { $gt: new Date() },
      });

      if (!user) {
        throw Errors.validation('Verification token is invalid or has expired');
      }

      user.isEmailVerified = true;
      user.emailVerificationTokenHash = undefined;
      user.emailVerificationExpiresAt = undefined;
      await user.save();

      return { verified: true };
    },

    async resendVerification({ email }) {
      const user = await User.findOne({ email, accountStatus: 'active' });
      if (!user || user.isEmailVerified) {
        return { sent: true };
      }

      const rawVerificationToken = generateOpaqueToken(32);
      user.emailVerificationTokenHash = hashToken(rawVerificationToken);
      user.emailVerificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
      await user.save();

      const verificationUrl = `${config.FRONTEND_URL}/verify-email?token=${rawVerificationToken}`;
      try {
        await emailClient?.sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          verificationUrl,
        });
      } catch (err) {
        logger?.warn({ err, userId: user._id.toString() }, 'Failed to resend verification email');
      }

      return { sent: true };
    },

    async login({ email, password, userAgent, ipAddress }) {
      const user = await User.findOne({ email }).select('+passwordHash');
      if (!user) {
        throw Errors.unauthorized('Invalid email or password');
      }

      if (user.accountStatus !== 'active') {
        throw Errors.forbidden('Account is not active. Please contact support.');
      }

      if (user.lockoutUntil && user.lockoutUntil > new Date()) {
        throw Errors.rateLimit(
          'Account temporarily locked due to repeated failed login attempts. Try again later.'
        );
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        const nextAttempts = (user.failedLoginAttempts || 0) + 1;
        user.failedLoginAttempts = nextAttempts;
        if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
          user.lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        }
        await user.save();
        throw Errors.unauthorized('Invalid email or password');
      }

      if (!user.isEmailVerified) {
        throw Errors.forbidden(
          'Please verify your email address before signing in',
          'EMAIL_NOT_VERIFIED'
        );
      }

      user.failedLoginAttempts = 0;
      user.lockoutUntil = undefined;
      user.lastLoginAt = new Date();
      await user.save();

      const profile = await UserProfile.findOne({ userId: user._id }).lean();
      return issueSessionTokens({ user, profile, userAgent, ipAddress });
    },

    async refreshSession({ refreshToken, userAgent, ipAddress }) {
      if (!refreshToken) {
        throw Errors.unauthorized('Refresh token missing', 'TOKEN_EXPIRED');
      }

      const incomingHash = hashToken(refreshToken);
      const tokenDoc = await RefreshToken.findOne({ tokenHash: incomingHash });

      if (!tokenDoc) {
        throw Errors.unauthorized('Invalid refresh token', 'TOKEN_EXPIRED');
      }

      if (tokenDoc.isRevoked) {
        // Reuse detected: revoke entire token family immediately
        await RefreshToken.updateMany(
          { userId: tokenDoc.userId, familyId: tokenDoc.familyId },
          { $set: { isRevoked: true } }
        );
        throw Errors.unauthorized('Session invalidated due to token reuse', 'FORCE_RELOGIN');
      }

      if (tokenDoc.expiresAt <= new Date()) {
        tokenDoc.isRevoked = true;
        await tokenDoc.save();
        throw Errors.unauthorized('Refresh token expired', 'TOKEN_EXPIRED');
      }

      const user = await User.findById(tokenDoc.userId);
      if (!user || user.accountStatus !== 'active' || !user.isEmailVerified) {
        throw Errors.unauthorized('User session is no longer active', 'FORCE_RELOGIN');
      }

      if (user.passwordChangedAt && tokenDoc.createdAt < user.passwordChangedAt) {
        tokenDoc.isRevoked = true;
        await tokenDoc.save();
        throw Errors.unauthorized('Session invalidated after password change', 'FORCE_RELOGIN');
      }

      const nextRawToken = generateOpaqueToken(32);
      const nextTokenHash = hashToken(nextRawToken);

      tokenDoc.isRevoked = true;
      tokenDoc.replacedByTokenHash = nextTokenHash;
      await tokenDoc.save();

      await RefreshToken.create({
        userId: user._id,
        tokenHash: nextTokenHash,
        familyId: tokenDoc.familyId,
        isRevoked: false,
        expiresAt: new Date(Date.now() + refreshTtlMs),
        userAgent: userAgent ? String(userAgent).slice(0, 256) : undefined,
        ipAddressHash: hashIpAddress(ipAddress),
      });

      const profile = await UserProfile.findOne({ userId: user._id }).lean();
      return {
        accessToken: signAccessToken({ userId: user._id, role: user.role }, config),
        refreshToken: nextRawToken,
        user: formatUserDto(user, profile),
      };
    },

    async logout({ refreshToken }) {
      if (!refreshToken) {
        return { loggedOut: true };
      }

      const tokenDoc = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) }).lean();
      if (tokenDoc) {
        await RefreshToken.updateMany(
          { userId: tokenDoc.userId, familyId: tokenDoc.familyId },
          { $set: { isRevoked: true } }
        );
      }

      return { loggedOut: true };
    },

    async forgotPassword({ email }) {
      const user = await User.findOne({ email, accountStatus: 'active' });
      if (!user) {
        // Uniform response prevents user enumeration
        return { sent: true };
      }

      const rawResetToken = generateOpaqueToken(32);
      user.passwordResetTokenHash = hashToken(rawResetToken);
      user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
      await user.save();

      const resetUrl = `${config.FRONTEND_URL}/reset-password?token=${rawResetToken}`;
      try {
        await emailClient?.sendPasswordResetEmail({
          to: user.email,
          fullName: user.fullName,
          resetUrl,
        });
      } catch (err) {
        logger?.warn({ err, userId: user._id.toString() }, 'Failed to dispatch reset email');
      }

      return { sent: true };
    },

    async resetPassword({ token, newPassword }) {
      const user = await User.findOne({
        passwordResetTokenHash: hashToken(token),
        passwordResetExpiresAt: { $gt: new Date() },
      });

      if (!user) {
        throw Errors.validation('Password reset token is invalid or has expired');
      }

      user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
      user.passwordChangedAt = new Date();
      user.failedLoginAttempts = 0;
      user.lockoutUntil = undefined;
      await user.save();

      await RefreshToken.updateMany({ userId: user._id }, { $set: { isRevoked: true } });

      return { passwordReset: true };
    },
  };
}
