import mongoose from 'mongoose';

const interviewQuestionSchema = new mongoose.Schema(
  {
    interviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orderIndex: {
      type: Number,
      required: true,
      min: 1,
    },
    isFollowUp: {
      type: Boolean,
      default: false,
    },
    parentQuestionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InterviewQuestion',
    },
    questionText: {
      type: String,
      required: true,
    },
    userAnswerText: {
      type: String,
      maxlength: 8000,
    },
    rubricScores: {
      technicalCorrectness: { type: Number, min: 0, max: 10 },
      relevance: { type: Number, min: 0, max: 10 },
      completeness: { type: Number, min: 0, max: 10 },
      clarity: { type: Number, min: 0, max: 10 },
      problemSolving: { type: Number, min: 0, max: 10 },
      communication: { type: Number, min: 0, max: 10 },
    },
    questionScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    feedback: String,
    suggestedAnswer: String,
    answeredAt: Date,
  },
  { timestamps: true }
);

interviewQuestionSchema.index({ interviewId: 1, orderIndex: 1 });
interviewQuestionSchema.index({ userId: 1, interviewId: 1 });

export const InterviewQuestion = mongoose.model(
  'InterviewQuestion',
  interviewQuestionSchema,
  'interview_questions'
);
