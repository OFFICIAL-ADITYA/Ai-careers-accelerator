import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    roleTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    jobUrl: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: [
        'saved',
        'applied',
        'interview_scheduled',
        'shortlisted',
        'offer_received',
        'rejected',
        'withdrawn',
      ],
      default: 'saved',
    },
    deadlineAt: Date,
    notes: {
      type: String,
      maxlength: 3000,
    },
    statusHistory: [
      {
        _id: false,
        fromStatus: String,
        toStatus: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, status: 1, updatedAt: -1 });
applicationSchema.index({ userId: 1, deadlineAt: 1 });

export const Application = mongoose.model('Application', applicationSchema, 'applications');
