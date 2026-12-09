import mongoose from 'mongoose';

const userProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    careerProfileType: {
      type: String,
      enum: ['student', 'job_seeker', 'professional'],
      required: true,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    targetRoleIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CareerRole' }],
      default: [],
    },
    primaryTargetRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerRole',
    },
    experienceLevel: {
      type: String,
      enum: ['fresher', '0_1_years', '1_3_years', '3_5_years', '5_plus_years'],
      default: 'fresher',
    },
    preferredWorkModes: {
      type: [{ type: String, enum: ['remote', 'hybrid', 'onsite'] }],
      default: [],
    },
    preferredLocations: {
      type: [String],
      default: [],
      validate: [(arr) => arr.length <= 10, 'Maximum 10 preferred locations allowed'],
    },
    weeklyLearningHours: {
      type: Number,
      min: 1,
      max: 80,
      default: 10,
    },
    bio: {
      type: String,
      maxlength: 500,
    },
    aiPersonalizationConsent: {
      type: Boolean,
      default: true,
    },
    githubUsername: {
      type: String,
      trim: true,
      maxlength: 80,
    },
  },
  { timestamps: true }
);

userProfileSchema.index({ userId: 1 }, { unique: true });
userProfileSchema.index({ primaryTargetRoleId: 1 });

export const UserProfile = mongoose.model('UserProfile', userProfileSchema, 'user_profiles');
