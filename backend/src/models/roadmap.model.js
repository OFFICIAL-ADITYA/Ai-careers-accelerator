import mongoose from 'mongoose';

const roadmapSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    careerRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerRole',
      required: true,
    },
    durationDays: {
      type: Number,
      enum: [30, 60, 90],
      required: true,
    },
    weeklyHoursBudget: {
      type: Number,
      required: true,
      min: 1,
      max: 80,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'active', 'archived', 'failed'],
      default: 'pending',
    },
    startedAt: Date,
    attemptCount: {
      type: Number,
      default: 0,
    },
    totalTasksCount: {
      type: Number,
      default: 0,
    },
    completedTasksCount: {
      type: Number,
      default: 0,
    },
    milestones: [
      {
        _id: false,
        weekNumber: Number,
        title: String,
        focusSkills: [String],
        projectBrief: String,
        resources: [
          {
            _id: false,
            title: String,
            provider: String,
            searchQueryOrVerifiedUrl: String,
          },
        ],
      },
    ],
  },
  { timestamps: true }
);

roadmapSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const Roadmap = mongoose.model('Roadmap', roadmapSchema, 'roadmaps');
