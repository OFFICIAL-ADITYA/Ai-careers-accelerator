import { UserFeedback } from '../../models/index.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createFeedbackController() {
  return {
    create: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const feedback = await UserFeedback.create({
        userId: req.user.id,
        category: body.category,
        module: body.module,
        subject: body.subject,
        message: body.message,
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Thank you — feedback submitted',
        data: {
          feedback: {
            id: feedback._id.toString(),
            category: feedback.category,
            module: feedback.module || null,
            subject: feedback.subject,
            status: feedback.status,
            createdAt: feedback.createdAt,
          },
        },
      });
    }),

    mine: asyncHandler(async (req, res) => {
      const list = await UserFeedback.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
      return sendSuccess(res, {
        data: {
          feedback: list.map((f) => ({
            id: f._id.toString(),
            category: f.category,
            module: f.module || null,
            subject: f.subject,
            message: f.message,
            status: f.status,
            adminNotes: f.adminNotes || null,
            createdAt: f.createdAt,
          })),
        },
      });
    }),
  };
}
