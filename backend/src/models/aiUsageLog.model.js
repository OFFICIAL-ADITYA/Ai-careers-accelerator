import mongoose from 'mongoose';

const aiUsageLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    requestId: {
      type: String,
      required: true,
    },
    feature: {
      type: String,
      enum: ['resume_suggestions', 'interview_gen', 'interview_eval', 'roadmap_gen', 'chat'],
      required: true,
    },
    provider: {
      type: String,
      enum: ['gemini', 'openai'],
      required: true,
    },
    model: {
      type: String,
      required: true,
    },
    promptVersion: {
      type: String,
      required: true,
    },
    inputTokens: { type: Number, default: 0, min: 0 },
    outputTokens: { type: Number, default: 0, min: 0 },
    latencyMs: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['success', 'error'],
      required: true,
    },
    errorCode: String,
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ createdAt: -1, feature: 1 });
aiUsageLogSchema.index({ userId: 1, createdAt: -1 });

export const AiUsageLog = mongoose.model('AiUsageLog', aiUsageLogSchema, 'ai_usage_logs');
