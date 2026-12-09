import mongoose from 'mongoose';

const roadmapProgressSchema = new mongoose.Schema(
  {
    roadmapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Roadmap',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    weekNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    dayNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    taskTitle: {
      type: String,
      required: true,
    },
    taskType: {
      type: String,
      enum: ['study', 'practice', 'project', 'assessment'],
      required: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: Date,
  },
  { timestamps: true }
);

roadmapProgressSchema.index({ roadmapId: 1, weekNumber: 1, dayNumber: 1 });
roadmapProgressSchema.index({ userId: 1, roadmapId: 1, isCompleted: 1 });

export const RoadmapProgress = mongoose.model(
  'RoadmapProgress',
  roadmapProgressSchema,
  'roadmap_progress'
);
