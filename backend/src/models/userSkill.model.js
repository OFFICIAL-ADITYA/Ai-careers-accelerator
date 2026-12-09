import mongoose from 'mongoose';

const userSkillSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    skillId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill',
      required: true,
    },
    provenance: {
      type: String,
      enum: ['self_reported', 'resume_extracted', 'assessment_verified'],
      required: true,
    },
    proficiencyLevel: {
      type: Number,
      min: 1,
      max: 5,
      default: 2,
    },
    verifiedScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    lastVerifiedAt: Date,
    sourceResumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
    },
  },
  { timestamps: true }
);

userSkillSchema.index({ userId: 1, skillId: 1 }, { unique: true });
userSkillSchema.index({ userId: 1, provenance: 1 });

export const UserSkill = mongoose.model('UserSkill', userSkillSchema, 'user_skills');
