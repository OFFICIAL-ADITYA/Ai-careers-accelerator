import mongoose from 'mongoose';

const userFeedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: ['bug', 'ai_quality', 'feature_request', 'other'],
      required: true,
    },
    module: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['open', 'in_review', 'resolved', 'dismissed'],
      default: 'open',
    },
    adminNotes: {
      type: String,
      maxlength: 1000,
    },
    resolvedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

userFeedbackSchema.index({ status: 1, createdAt: -1 });
userFeedbackSchema.index({ userId: 1, createdAt: -1 });

export const UserFeedback = mongoose.model('UserFeedback', userFeedbackSchema, 'user_feedback');
