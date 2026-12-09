import mongoose from 'mongoose';

const questionItemSchema = new mongoose.Schema(
  {
    _id: false,
    questionId: { type: String, required: true },
    prompt: { type: String, required: true },
    topic: { type: String, required: true },
    difficultyTier: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      required: true,
    },
    options: {
      type: [String],
      required: true,
      validate: [(arr) => arr.length === 4, 'Each MCQ must have exactly 4 options'],
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    explanation: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: [
        'technical_mcq',
        'aptitude',
        'logical_reasoning',
        'role_specific',
        'topic_quiz',
        'coding_sandbox',
      ],
      required: true,
    },
    careerRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerRole',
    },
    skillIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Skill' }],
      default: [],
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      required: true,
    },
    durationMinutes: {
      type: Number,
      min: 5,
      max: 120,
      required: true,
    },
    isAdaptive: {
      type: Boolean,
      default: false,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    assessmentVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    questions: {
      type: [questionItemSchema],
      default: [],
    },
    validationStatus: {
      type: String,
      enum: ['human_verified', 'rule_validated'],
      required: true,
    },
  },
  { timestamps: true }
);

assessmentSchema.index({ isPublished: 1, category: 1, difficulty: 1 });
assessmentSchema.index({ skillIds: 1 });

export const Assessment = mongoose.model('Assessment', assessmentSchema, 'assessments');
