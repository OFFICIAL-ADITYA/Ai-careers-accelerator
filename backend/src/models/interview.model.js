import mongoose from 'mongoose';

const rubricSchema = new mongoose.Schema(
  {
    technicalCorrectness: Number,
    relevance: Number,
    completeness: Number,
    clarity: Number,
    problemSolving: Number,
    communication: Number,
  },
  { _id: false }
);

const interviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerRole',
    },
    targetRoleTitle: {
      type: String,
      required: true,
      trim: true,
    },
    interviewType: {
      type: String,
      enum: ['technical', 'hr', 'behavioral', 'resume_based', 'jd_based', 'company_practice'],
      required: true,
    },
    mode: {
      type: String,
      enum: ['text', 'voice'],
      default: 'text',
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: true,
    },
    experienceLevel: {
      type: String,
      required: true,
    },
    questionCount: {
      type: Number,
      min: 3,
      max: 15,
      required: true,
    },
    durationMinutes: {
      type: Number,
      min: 5,
      max: 90,
      required: true,
    },
    companyPracticeLabel: String,
    status: {
      type: String,
      enum: ['in_progress', 'paused', 'completed', 'abandoned'],
      default: 'in_progress',
    },
    pausedAt: Date,
    overallScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    rubricAverages: rubricSchema,
    summaryFeedback: String,
    completedAt: Date,
  },
  { timestamps: true }
);

interviewSchema.index({ userId: 1, createdAt: -1 });
interviewSchema.index({ userId: 1, status: 1 });

export const Interview = mongoose.model('Interview', interviewSchema, 'interviews');
