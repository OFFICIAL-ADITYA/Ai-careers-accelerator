import crypto from 'node:crypto';
import {
  Job,
  JobRecommendation,
  SavedJob,
  Skill,
  UserProfile,
  UserSkill,
} from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';

const RECOMMENDATION_TTL_MS = 6 * 60 * 60 * 1000;

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFilterQuery(query = {}) {
  const filter = { status: 'active' };
  const oppType = query.opportunityType || query.type;
  if (oppType) {
    filter.opportunityType = oppType;
  }
  if (query.sourceType) {
    filter.sourceType = query.sourceType;
  }
  if (query.workMode) {
    filter.workMode = query.workMode;
  }
  if (query.experienceLevel) {
    filter.experienceLevel = query.experienceLevel;
  }
  if (query.location && query.location.trim()) {
    filter.location = new RegExp(escapeRegex(query.location.trim()), 'i');
  }
  if (typeof query.minCompensation === 'number' && query.minCompensation > 0) {
    filter.$or = [
      { 'compensation.min': { $gte: query.minCompensation } },
      { 'compensation.max': { $gte: query.minCompensation } },
    ];
  }
  if (query.q && query.q.trim()) {
    const regex = new RegExp(escapeRegex(query.q.trim()), 'i');
    const searchOr = [{ title: regex }, { companyName: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }
  return filter;
}

function formatJob(jobDoc, { rec, savedSet } = {}) {
  const id = jobDoc._id.toString();
  const reqSkills = (jobDoc.requiredSkillIds || [])
    .map((s) => (typeof s === 'object' ? s.canonicalName : null))
    .filter(Boolean);

  return {
    id,
    externalId: jobDoc.externalId || null,
    sourceType: jobDoc.sourceType,
    isDemoData: Boolean(jobDoc.isDemoData),
    title: jobDoc.title,
    companyName: jobDoc.companyName,
    opportunityType: jobDoc.opportunityType,
    workMode: jobDoc.workMode,
    location: jobDoc.location,
    experienceLevel: jobDoc.experienceLevel,
    compensation: jobDoc.compensation || null,
    description: jobDoc.description,
    requiredSkills: reqSkills,
    applyUrl: jobDoc.applyUrl,
    isSaved: savedSet ? savedSet.has(id) : false,
    compatibilityScore: rec ? rec.compatibilityScore : null,
    matchedSkills: rec ? rec.matchedSkills || [] : [],
    missingSkills: rec ? rec.missingSkills || [] : reqSkills,
    createdAt: jobDoc.createdAt,
  };
}

const AUTO_SYNC_COOLDOWN_MS = 60 * 60 * 1000;

function matchSkillsFromText(text, allSkills) {
  const hay = ` ${String(text || '').toLowerCase()} `;
  const matched = [];
  for (const skill of allSkills) {
    const terms = [skill.canonicalName, skill.slug, ...(skill.aliases || [])].filter(
      (t) => typeof t === 'string' && t.trim().length >= 2
    );
    const hit = terms.some((term) => {
      const needle = term.trim().toLowerCase();
      const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(needle)}([^a-z0-9]|$)`, 'i');
      return pattern.test(hay);
    });
    if (hit) {
      matched.push(skill._id.toString());
    }
  }
  return matched;
}

export function createJobsService({ pythonClient, jobFeedClient }) {
  let activeInitialSync = null;
  let lastAutoSyncAttemptAt = 0;

  async function syncAuthorizedJobs(options = {}) {
    if (!jobFeedClient?.fetchAuthorizedListings) {
      return { syncedCount: 0, skippedInvalidCount: 0, deduplicatedCount: 0, isDemoMode: true };
    }

    const feedResult = await jobFeedClient.fetchAuthorizedListings({
      fallbackToDemoOnError: true,
      ...options,
    });

    if (feedResult.isDemoMode || !feedResult.jobs?.length) {
      return {
        syncedCount: 0,
        skippedInvalidCount: feedResult.skippedInvalidCount || 0,
        deduplicatedCount: feedResult.deduplicatedCount || 0,
        isDemoMode: Boolean(feedResult.isDemoMode),
        errorCode: feedResult.errorCode || null,
      };
    }

    const allSkills = await Skill.find({}).select('_id slug canonicalName aliases').lean();
    const skillLookup = new Map();
    for (const s of allSkills) {
      skillLookup.set(s.slug.toLowerCase(), s._id);
      skillLookup.set(s.canonicalName.toLowerCase(), s._id);
      for (const alias of s.aliases || []) {
        skillLookup.set(String(alias).toLowerCase(), s._id);
      }
    }

    const ops = feedResult.jobs.map((item) => {
      const explicitIds = (item.extractedSkills || [])
        .map((name) => skillLookup.get(String(name).toLowerCase()))
        .filter(Boolean)
        .map((id) => id.toString());
      const inferredIds = matchSkillsFromText(`${item.title} ${item.description}`, allSkills);
      const requiredSkillIds = [...new Set([...explicitIds, ...inferredIds])];

      return {
        updateOne: {
          filter: { sourceType: 'authorized_api', externalId: item.externalId },
          update: {
            $set: {
              externalId: item.externalId,
              sourceType: 'authorized_api',
              isDemoData: false,
              title: item.title,
              companyName: item.companyName,
              opportunityType: item.opportunityType,
              workMode: item.workMode,
              location: item.location,
              experienceLevel: item.experienceLevel,
              ...(item.compensation ? { compensation: item.compensation } : {}),
              description: item.description,
              requiredSkillIds,
              applyUrl: item.applyUrl,
              status: 'active',
            },
          },
          upsert: true,
        },
      };
    });

    await Job.bulkWrite(ops, { ordered: false });

    return {
      syncedCount: ops.length,
      skippedInvalidCount: feedResult.skippedInvalidCount,
      deduplicatedCount: feedResult.deduplicatedCount,
      isDemoMode: false,
      provider: feedResult.provider,
      pagination: feedResult.pagination,
    };
  }

  async function ensureInitialLiveSync() {
    const meta = jobFeedClient?.getFeedMetadata?.();
    if (!meta || meta.isDemoMode) {
      return;
    }
    if (Date.now() - lastAutoSyncAttemptAt < AUTO_SYNC_COOLDOWN_MS) {
      return;
    }
    const existingLiveCount = await Job.countDocuments({
      sourceType: 'authorized_api',
      status: 'active',
    });
    if (existingLiveCount > 0) {
      return;
    }
    if (!activeInitialSync) {
      lastAutoSyncAttemptAt = Date.now();
      activeInitialSync = syncAuthorizedJobs({
        query: 'software engineering intern fresher',
        location: 'India',
        country: 'in',
        opportunityType: 'internship',
        limit: 10,
      })
        .catch(() => null)
        .finally(() => {
          activeInitialSync = null;
        });
    }
    await activeInitialSync;
  }

  async function getUserContextAndHash(userId) {
    const [profile, userSkills] = await Promise.all([
      UserProfile.findOne({ userId }).populate('primaryTargetRoleId', 'title slug').lean(),
      UserSkill.find({ userId }).populate('skillId', 'canonicalName slug').lean(),
    ]);

    const skillNames = userSkills
      .map((u) => u.skillId?.canonicalName)
      .filter(Boolean)
      .sort();

    const targetRoleTitle = profile?.primaryTargetRoleId?.title || null;
    const experienceLevel = profile?.experienceLevel || 'fresher';
    const userProfileSummary = [
      targetRoleTitle ? `Target role: ${targetRoleTitle}` : '',
      skillNames.length > 0 ? `Verified/extracted skills: ${skillNames.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('. ');

    const snapshotInput = JSON.stringify({
      targetRoleTitle,
      experienceLevel,
      skillNames,
    });
    const profileSnapshotHash = crypto.createHash('sha256').update(snapshotInput).digest('hex');

    return {
      skillNames,
      targetRoleTitle,
      experienceLevel,
      userProfileSummary,
      profileSnapshotHash,
    };
  }

  return {
    async listJobs(userId, query = {}) {
      await ensureInitialLiveSync();
      const filter = buildFilterQuery(query);
      const page = Number(query.page || 1);
      const limit = Number(query.limit || 20);
      const skip = (page - 1) * limit;

      const [jobs, totalItemsRaw, savedDocs, cachedRecs] = await Promise.all([
        Job.find(filter)
          .populate('requiredSkillIds', 'canonicalName slug')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        page === 1 ? Promise.resolve(null) : Job.countDocuments(filter),
        SavedJob.find({ userId }).select('jobId').lean(),
        JobRecommendation.find({ userId, expiresAt: { $gt: new Date() } }).lean(),
      ]);

      const totalItems =
        totalItemsRaw !== null
          ? totalItemsRaw
          : jobs.length < limit
            ? jobs.length
            : await Job.countDocuments(filter);

      const savedSet = new Set(savedDocs.map((s) => s.jobId.toString()));
      const recByJobId = new Map(cachedRecs.map((r) => [r.jobId.toString(), r]));
      const feedMeta = jobFeedClient?.getFeedMetadata() || {
        provider: 'demo',
        isDemoMode: true,
        notice: 'Demo Dataset Active',
      };

      const totalPages = Math.max(1, Math.ceil(totalItems / limit));

      return {
        jobs: jobs.map((j) => formatJob(j, { rec: recByJobId.get(j._id.toString()), savedSet })),
        feedMetadata: feedMeta,
        hasLiveListings: jobs.some((j) => j.sourceType === 'authorized_api' && !j.isDemoData),
        isDemoDataset: jobs.length > 0 ? jobs.some((j) => j.isDemoData) : feedMeta.isDemoMode,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
        },
      };
    },

    async getRecommendedJobs(userId, query = {}, { requestId } = {}) {
      await ensureInitialLiveSync();
      const ctx = await getUserContextAndHash(userId);
      const filter = buildFilterQuery(query);
      const candidateJobs = await Job.find(filter)
        .populate('requiredSkillIds', 'canonicalName slug')
        .populate('targetRoleIds', 'slug title')
        .limit(50)
        .lean();

      const feedMeta = jobFeedClient?.getFeedMetadata() || {
        provider: 'demo',
        isDemoMode: true,
        notice: 'Demo Dataset Active',
      };

      if (candidateJobs.length === 0) {
        return {
          jobs: [],
          feedMetadata: feedMeta,
          isDemoDataset: feedMeta.isDemoMode,
        };
      }

      const candidateIds = candidateJobs.map((j) => j._id);
      const [existingRecs, savedDocs] = await Promise.all([
        JobRecommendation.find({
          userId,
          jobId: { $in: candidateIds },
          profileSnapshotHash: ctx.profileSnapshotHash,
          expiresAt: { $gt: new Date() },
        }).lean(),
        SavedJob.find({ userId }).select('jobId').lean(),
      ]);

      let recByJobId = new Map(existingRecs.map((r) => [r.jobId.toString(), r]));

      if (recByJobId.size < candidateJobs.length) {
        const matchResponse = await pythonClient.matchJobs(
          {
            userProfileSummary: ctx.userProfileSummary,
            userSkills: ctx.skillNames,
            targetRoleTitle: ctx.targetRoleTitle,
            experienceLevel: ctx.experienceLevel,
            candidateJobs: candidateJobs.map((j) => ({
              jobId: j._id.toString(),
              title: j.title,
              description: j.description,
              requiredSkills: (j.requiredSkillIds || [])
                .map((s) => s.canonicalName)
                .filter(Boolean),
              targetRoles: (j.targetRoleIds || []).map((r) => r.slug || r.title).filter(Boolean),
              experienceLevel: j.experienceLevel,
            })),
          },
          { requestId }
        );

        const expiresAt = new Date(Date.now() + RECOMMENDATION_TTL_MS);
        const matches = matchResponse?.matches || [];
        if (matches.length > 0) {
          await JobRecommendation.bulkWrite(
            matches.map((m) => ({
              updateOne: {
                filter: { userId, jobId: m.jobId },
                update: {
                  $set: {
                    compatibilityScore: m.compatibilityScore,
                    matchedSkills: m.matchedSkills || [],
                    missingSkills: m.missingSkills || [],
                    profileSnapshotHash: ctx.profileSnapshotHash,
                    expiresAt,
                  },
                },
                upsert: true,
              },
            })),
            { ordered: false }
          );
          recByJobId = new Map(matches.map((m) => [m.jobId.toString(), m]));
        }
      }

      const savedSet = new Set(savedDocs.map((s) => s.jobId.toString()));
      const ranked = candidateJobs
        .map((j) => formatJob(j, { rec: recByJobId.get(j._id.toString()), savedSet }))
        .sort((a, b) => (b.compatibilityScore ?? 0) - (a.compatibilityScore ?? 0));

      return {
        jobs: ranked,
        feedMetadata: feedMeta,
        hasLiveListings: ranked.some((j) => j.sourceType === 'authorized_api' && !j.isDemoData),
        isDemoDataset: ranked.some((j) => j.isDemoData) || feedMeta.isDemoMode,
      };
    },

    async getJobById(userId, jobId, { requestId } = {}) {
      const jobDoc = await Job.findOne({ _id: jobId, status: 'active' })
        .populate('requiredSkillIds', 'canonicalName slug')
        .populate('targetRoleIds', 'slug title')
        .lean();

      if (!jobDoc) {
        throw Errors.notFound('Job opportunity not found');
      }

      const [saved, existingRec] = await Promise.all([
        SavedJob.exists({ userId, jobId }),
        JobRecommendation.findOne({
          userId,
          jobId,
          expiresAt: { $gt: new Date() },
        }).lean(),
      ]);

      let rec = existingRec;
      if (!rec) {
        const ctx = await getUserContextAndHash(userId);
        const matchRes = await pythonClient.matchJobs(
          {
            userProfileSummary: ctx.userProfileSummary,
            userSkills: ctx.skillNames,
            targetRoleTitle: ctx.targetRoleTitle,
            experienceLevel: ctx.experienceLevel,
            candidateJobs: [
              {
                jobId: jobDoc._id.toString(),
                title: jobDoc.title,
                description: jobDoc.description,
                requiredSkills: (jobDoc.requiredSkillIds || [])
                  .map((s) => s.canonicalName)
                  .filter(Boolean),
                targetRoles: (jobDoc.targetRoleIds || [])
                  .map((r) => r.slug || r.title)
                  .filter(Boolean),
                experienceLevel: jobDoc.experienceLevel,
              },
            ],
          },
          { requestId }
        );
        rec = matchRes?.matches?.[0] || null;
      }

      const savedSet = new Set(saved ? [jobDoc._id.toString()] : []);
      return {
        job: formatJob(jobDoc, { rec, savedSet }),
      };
    },

    async saveJob(userId, jobId) {
      const exists = await Job.exists({ _id: jobId, status: 'active' });
      if (!exists) {
        throw Errors.notFound('Job opportunity not found');
      }

      await SavedJob.findOneAndUpdate(
        { userId, jobId },
        { $setOnInsert: { userId, jobId } },
        { upsert: true, new: true }
      );

      return { jobId, saved: true };
    },

    async unsaveJob(userId, jobId) {
      await SavedJob.deleteOne({ userId, jobId });
      return { jobId, saved: false };
    },

    async listSavedJobs(userId) {
      const savedDocs = await SavedJob.find({ userId })
        .sort({ createdAt: -1 })
        .populate({
          path: 'jobId',
          populate: { path: 'requiredSkillIds', select: 'canonicalName slug' },
        })
        .lean();

      const validJobs = savedDocs.filter((s) => s.jobId && s.jobId.status === 'active');
      const jobIds = validJobs.map((s) => s.jobId._id);
      const recs = await JobRecommendation.find({ userId, jobId: { $in: jobIds } }).lean();
      const recMap = new Map(recs.map((r) => [r.jobId.toString(), r]));
      const savedSet = new Set(jobIds.map((id) => id.toString()));

      return {
        jobs: validJobs.map((s) =>
          formatJob(s.jobId, { rec: recMap.get(s.jobId._id.toString()), savedSet })
        ),
      };
    },

    syncAuthorizedJobs,
  };
}
