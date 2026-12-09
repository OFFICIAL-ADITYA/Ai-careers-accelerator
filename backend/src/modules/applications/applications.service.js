import { assertOwnership } from '../../middleware/ownership.middleware.js';
import { Application, Job } from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';

const MAX_STATUS_HISTORY = 50;

function formatApplication(doc) {
  return {
    id: doc._id.toString(),
    jobId: doc.jobId ? doc.jobId.toString() : null,
    companyName: doc.companyName,
    roleTitle: doc.roleTitle,
    jobUrl: doc.jobUrl || '',
    status: doc.status,
    deadlineAt: doc.deadlineAt || null,
    notes: doc.notes || '',
    statusHistory: doc.statusHistory || [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function createApplicationsService() {
  return {
    async listApplications(userId, query = {}) {
      const filter = { userId };
      if (query.status) {
        filter.status = query.status;
      }
      const docs = await Application.find(filter).sort({ updatedAt: -1 }).lean();
      return { applications: docs.map(formatApplication) };
    },

    async createApplication(userId, payload) {
      if (payload.jobId) {
        const jobExists = await Job.exists({ _id: payload.jobId });
        if (!jobExists) {
          throw Errors.notFound('Referenced job listing not found');
        }
        const duplicate = await Application.findOne({ userId, jobId: payload.jobId }).lean();
        if (duplicate) {
          throw Errors.conflict('This opportunity is already tracked in your applications');
        }
      }

      const appDoc = await Application.create({
        userId,
        jobId: payload.jobId,
        companyName: payload.companyName,
        roleTitle: payload.roleTitle,
        jobUrl: payload.jobUrl,
        status: payload.status || 'saved',
        deadlineAt: payload.deadlineAt ? new Date(payload.deadlineAt) : undefined,
        notes: payload.notes,
        statusHistory: [
          {
            fromStatus: null,
            toStatus: payload.status || 'saved',
            changedAt: new Date(),
          },
        ],
      });

      return { application: formatApplication(appDoc.toObject()) };
    },

    async updateApplication(userId, appId, payload) {
      const appDoc = await Application.findById(appId);
      assertOwnership(appDoc, userId, { resourceName: 'Application' });

      if (payload.status && payload.status !== appDoc.status) {
        const nextHistory = [
          ...(appDoc.statusHistory || []),
          {
            fromStatus: appDoc.status,
            toStatus: payload.status,
            changedAt: new Date(),
          },
        ].slice(-MAX_STATUS_HISTORY);
        appDoc.statusHistory = nextHistory;
        appDoc.status = payload.status;
      }

      if (payload.notes !== undefined) {
        appDoc.notes = payload.notes;
      }
      if (payload.deadlineAt !== undefined) {
        appDoc.deadlineAt = payload.deadlineAt ? new Date(payload.deadlineAt) : undefined;
      }
      if (payload.companyName !== undefined) {
        appDoc.companyName = payload.companyName;
      }
      if (payload.roleTitle !== undefined) {
        appDoc.roleTitle = payload.roleTitle;
      }

      await appDoc.save();
      return { application: formatApplication(appDoc.toObject()) };
    },

    async deleteApplication(userId, appId) {
      const appDoc = await Application.findById(appId).lean();
      assertOwnership(appDoc, userId, { resourceName: 'Application' });
      await Application.deleteOne({ _id: appId, userId });
      return { deletedId: appId };
    },
  };
}
