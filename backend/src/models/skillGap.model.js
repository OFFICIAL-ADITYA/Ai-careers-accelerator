import mongoose from 'mongoose';

const skillGapSchema = new mongoose.Schema(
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
    compatibilityPercent: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    matchedSkills: [
      {
        _id: false,
        skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
        provenance: String,
        userLevel: Number,
        targetLevel: Number,
      },
    ],
    missingMandatorySkills: [
      {
        _id: false,
        skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
        priorityRank: Number,
        recommendedResources: [mongoose.Schema.Types.Mixed],
      },
    ],
    missingOptionalSkills: [
      {
        _id: false,
        skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
        priorityRank: Number,
      },
    ],
    recommendedProjects: [
      {
        _id: false,
        title: String,
        description: String,
        targetSkills: [String],
      },
    ],
    computedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

skillGapSchema.index({ userId: 1, careerRoleId: 1 }, { unique: true });

export const SkillGap = mongoose.model('SkillGap', skillGapSchema, 'skill_gaps');
