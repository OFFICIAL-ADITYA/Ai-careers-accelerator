import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationExpiresAt: Date,
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: Date,
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'pending_deletion'],
      default: 'active',
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockoutUntil: Date,
    passwordChangedAt: Date,
    lastLoginAt: Date,
    schemaVersion: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ accountStatus: 1, role: 1 });

export const User = mongoose.model('User', userSchema, 'users');
