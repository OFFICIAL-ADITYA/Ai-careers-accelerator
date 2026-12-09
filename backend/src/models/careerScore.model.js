import mongoose from 'mongoose';

const pillarSchema = new mongoose.Schema(
  {
    score: { type: Number, min: 0, max: 100, default: null },
    weight: { type: Number, required: true },
    evaluated: { type: Boolean, required: true, default: false },
  },
  { _id: false }
);

const careerScoreSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    readinessScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    readinessStatus: {
      type: String,
      enum: ['provisional', 'complete'],
      required: true,
    },
    evaluatedWeightSum: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    pillars: {
      ats: { type: pillarSchema, required: true },
      skillCompatibility: { type: pillarSchema, required: true },
      assessment: { type: pillarSchema, required: true },
      interview: { type: pillarSchema, required: true },
      portfolio: { type: pillarSchema, required: true },
    },
    triggerSource: {
      type: String,
      enum: [
        'resume_analysis',
        'assessment_submit',
        'interview_complete',
        'skill_update',
        'portfolio_sync',
        'manual_recalc',
      ],
      required: true,
    },
  },
  { timestamps: true }
);

careerScoreSchema.index({ userId: 1, createdAt: -1 });

export const CareerScore = mongoose.model('CareerScore', careerScoreSchema, 'career_scores');
