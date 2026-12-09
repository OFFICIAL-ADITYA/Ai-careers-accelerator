import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    externalId: String,
    sourceType: {
      type: String,
      enum: ['authorized_api', 'admin_curated', 'demo_dataset'],
      required: true,
    },
    isDemoData: {
      type: Boolean,
      required: true,
      default: false,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    opportunityType: {
      type: String,
      enum: ['internship', 'full_time'],
      required: true,
    },
    workMode: {
      type: String,
      enum: ['remote', 'hybrid', 'onsite'],
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    experienceLevel: {
      type: String,
      enum: ['fresher', '0_1_years', '1_3_years', '3_plus_years'],
      default: 'fresher',
    },
    compensation: {
      currency: String,
      min: Number,
      max: Number,
      period: { type: String, enum: ['monthly', 'annual'] },
    },
    description: {
      type: String,
      required: true,
      maxlength: 10000,
    },
    requiredSkillIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Skill' }],
      default: [],
    },
    targetRoleIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CareerRole' }],
      default: [],
    },
    applyUrl: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'archived'],
      default: 'active',
    },
    expiresAt: Date,
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ status: 1, opportunityType: 1, workMode: 1, createdAt: -1 });
jobSchema.index({ targetRoleIds: 1, status: 1 });
jobSchema.index({ requiredSkillIds: 1, status: 1 });
jobSchema.index({ title: 'text', companyName: 'text', description: 'text' });
jobSchema.index({ sourceType: 1, externalId: 1 }, { unique: true, sparse: true });

export const Job = mongoose.model('Job', jobSchema, 'jobs');
