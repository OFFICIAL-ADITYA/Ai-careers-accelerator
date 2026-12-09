import mongoose from 'mongoose';

const scoreDimensionSchema = new mongoose.Schema(
  {
    score: { type: Number, min: 0, max: 100 },
    weight: { type: Number, min: 0, max: 1 },
  },
  { _id: false }
);

const resumeAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
    },
    analysisMode: {
      type: String,
      enum: ['general_quality', 'job_specific'],
      required: true,
    },
    targetRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerRole',
    },
    jobDescriptionText: {
      type: String,
      maxlength: 15000,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    startedAt: Date,
    attemptCount: {
      type: Number,
      default: 0,
    },
    lastErrorCode: String,
    estimatedAtsScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    scoreBreakdown: {
      keywordRelevance: scoreDimensionSchema,
      skillsCompatibility: scoreDimensionSchema,
      formattingParseability: scoreDimensionSchema,
      experienceRelevance: scoreDimensionSchema,
      sectionCompleteness: scoreDimensionSchema,
    },
    matchedKeywords: { type: [String], default: [] },
    missingKeywords: { type: [String], default: [] },
    formattingIssues: [
      {
        _id: false,
        severity: String,
        code: String,
        message: String,
      },
    ],
    bulletSuggestions: [
      {
        _id: false,
        originalSnippet: String,
        issue: String,
        improvedSuggestion: String,
      },
    ],
    errorMessage: String,
    completedAt: Date,
  },
  { timestamps: true }
);

resumeAnalysisSchema.index({ userId: 1, resumeId: 1, createdAt: -1 });
resumeAnalysisSchema.index({ status: 1, createdAt: 1 });

export const ResumeAnalysis = mongoose.model(
  'ResumeAnalysis',
  resumeAnalysisSchema,
  'resume_analyses'
);
