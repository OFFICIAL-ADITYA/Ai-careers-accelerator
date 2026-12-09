import mongoose from 'mongoose';

const jobRecommendationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    compatibilityScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    profileSnapshotHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

jobRecommendationSchema.index({ userId: 1, jobId: 1 }, { unique: true });
jobRecommendationSchema.index({ userId: 1, compatibilityScore: -1 });
jobRecommendationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const JobRecommendation = mongoose.model(
  'JobRecommendation',
  jobRecommendationSchema,
  'job_recommendations'
);
