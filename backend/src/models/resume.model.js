import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    parentResumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
    },
    originalFileName: {
      type: String,
      required: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      enum: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      required: true,
    },
    fileSizeBytes: {
      type: Number,
      required: true,
      max: 5242880,
    },
    storageKey: {
      type: String,
      required: true,
    },
    fileSha256: {
      type: String,
      required: true,
    },
    isPrimary: {
      type: Boolean,
      default: true,
    },
    extractedData: {
      contactPresent: Boolean,
      sectionsDetected: { type: [String], default: [] },
      wordCount: Number,
      pageCount: Number,
      parsedSections: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.index({ userId: 1, isPrimary: 1 });
resumeSchema.index({ userId: 1, fileSha256: 1 });

export const Resume = mongoose.model('Resume', resumeSchema, 'resumes');
