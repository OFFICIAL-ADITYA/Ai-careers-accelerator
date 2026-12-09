import mongoose from 'mongoose';

const careerRoleSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'software_engineering',
        'data_ai',
        'cloud_devops',
        'product_design',
        'cybersecurity',
        'other',
      ],
      required: true,
    },
    description: {
      type: String,
      maxlength: 1000,
    },
    requiredSkills: [
      {
        _id: false,
        skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
        importance: { type: String, enum: ['mandatory', 'optional'], required: true },
        targetLevel: { type: Number, min: 1, max: 5, required: true },
        weight: { type: Number, min: 0.1, max: 5, default: 1.0 },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

careerRoleSchema.index({ slug: 1 }, { unique: true });
careerRoleSchema.index({ isActive: 1, category: 1 });
careerRoleSchema.index({ isActive: 1, title: 1 });

export const CareerRole = mongoose.model('CareerRole', careerRoleSchema, 'career_roles');
