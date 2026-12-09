import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema(
  {
    canonicalName: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
    category: {
      type: String,
      enum: [
        'language',
        'framework',
        'database',
        'cloud_devops',
        'ml_ai',
        'cs_fundamentals',
        'soft_skill',
        'tool',
      ],
      required: true,
    },
  },
  { timestamps: true }
);

skillSchema.index({ slug: 1 }, { unique: true });
skillSchema.index({ aliases: 1 });

export const Skill = mongoose.model('Skill', skillSchema, 'skills');
