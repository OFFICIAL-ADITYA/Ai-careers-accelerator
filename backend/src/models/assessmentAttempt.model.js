import mongoose from 'mongoose';

const assessmentAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
    },
    assessmentVersion: {
      type: Number,
      default: 1,
    },
    servedQuestionIds: {
      type: [String],
      default: [],
    },
    questionSnapshots: [
      {
        _id: false,
        questionId: String,
        prompt: String,
        topic: String,
        options: [String],
        correctOptionIndex: Number,
        explanation: String,
      },
    ],
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
    },
    startedAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    submittedAt: Date,
    answers: [
      {
        _id: false,
        questionId: String,
        selectedOptionIndex: Number,
        isCorrect: Boolean,
      },
    ],
    scorePercent: {
      type: Number,
      min: 0,
      max: 100,
    },
    weakTopics: [
      {
        _id: false,
        topic: String,
        accuracyPercent: Number,
      },
    ],
  },
  { timestamps: true }
);

assessmentAttemptSchema.index({ userId: 1, createdAt: -1 });
assessmentAttemptSchema.index({ userId: 1, assessmentId: 1, status: 1 });

export const AssessmentAttempt = mongoose.model(
  'AssessmentAttempt',
  assessmentAttemptSchema,
  'assessment_attempts'
);
