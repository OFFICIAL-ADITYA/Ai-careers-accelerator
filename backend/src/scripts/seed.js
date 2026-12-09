import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { loadEnv } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { Assessment, CareerRole, Job, Skill, ensureAllIndexes } from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');

async function loadJson(filename) {
  const raw = await readFile(path.join(DATA_DIR, filename), 'utf8');
  return JSON.parse(raw);
}

/**
 * Idempotently seeds canonical skills, career roles, demo jobs, and verified assessments.
 * Safe to execute repeatedly with zero duplicate records.
 */
export async function runSeed({ logger } = {}) {
  await ensureAllIndexes();

  const [skillsData, rolesData, jobsData, assessmentsData] = await Promise.all([
    loadJson('skills.seed.json'),
    loadJson('careerRoles.seed.json'),
    loadJson('jobs.seed.json'),
    loadJson('assessments.seed.json'),
  ]);

  if (skillsData.length > 0) {
    await Skill.bulkWrite(
      skillsData.map((skill) => ({
        updateOne: {
          filter: { slug: skill.slug },
          update: { $set: skill },
          upsert: true,
        },
      }))
    );
  }

  const allSkills = await Skill.find({}, { _id: 1, slug: 1 }).lean();
  const skillIdBySlug = new Map(allSkills.map((s) => [s.slug, s._id]));

  if (rolesData.length > 0) {
    await CareerRole.bulkWrite(
      rolesData.map((role) => ({
        updateOne: {
          filter: { slug: role.slug },
          update: {
            $set: {
              slug: role.slug,
              title: role.title,
              category: role.category,
              description: role.description,
              isActive: role.isActive ?? true,
              requiredSkills: (role.requiredSkills || [])
                .map((reqSkill) => {
                  const skillId = skillIdBySlug.get(reqSkill.skillSlug);
                  if (!skillId) return null;
                  return {
                    skillId,
                    importance: reqSkill.importance,
                    targetLevel: reqSkill.targetLevel,
                    weight: reqSkill.weight ?? 1.0,
                  };
                })
                .filter(Boolean),
            },
          },
          upsert: true,
        },
      }))
    );
  }

  const allRoles = await CareerRole.find({}, { _id: 1, slug: 1 }).lean();
  const roleIdBySlug = new Map(allRoles.map((r) => [r.slug, r._id]));

  if (jobsData.length > 0) {
    await Job.bulkWrite(
      jobsData.map((job) => ({
        updateOne: {
          filter: { sourceType: job.sourceType, externalId: job.externalId },
          update: {
            $set: {
              externalId: job.externalId,
              sourceType: job.sourceType,
              isDemoData: Boolean(job.isDemoData),
              title: job.title,
              companyName: job.companyName,
              opportunityType: job.opportunityType,
              workMode: job.workMode,
              location: job.location,
              experienceLevel: job.experienceLevel,
              compensation: job.compensation,
              description: job.description,
              requiredSkillIds: (job.skillSlugs || [])
                .map((slug) => skillIdBySlug.get(slug))
                .filter(Boolean),
              targetRoleIds: (job.roleSlugs || [])
                .map((slug) => roleIdBySlug.get(slug))
                .filter(Boolean),
              applyUrl: job.applyUrl,
              status: job.status ?? 'active',
            },
          },
          upsert: true,
        },
      }))
    );
  }

  if (assessmentsData.length > 0) {
    await Assessment.bulkWrite(
      assessmentsData.map((item) => ({
        updateOne: {
          filter: { title: item.title },
          update: {
            $set: {
              title: item.title,
              category: item.category,
              careerRoleId: item.roleSlug ? roleIdBySlug.get(item.roleSlug) : undefined,
              skillIds: (item.skillSlugs || [])
                .map((slug) => skillIdBySlug.get(slug))
                .filter(Boolean),
              difficulty: item.difficulty,
              durationMinutes: item.durationMinutes,
              isAdaptive: Boolean(item.isAdaptive),
              isPublished: Boolean(item.isPublished),
              validationStatus: item.validationStatus,
              questions: item.questions,
            },
          },
          upsert: true,
        },
      }))
    );
  }

  const summary = {
    skillsCount: await Skill.countDocuments(),
    careerRolesCount: await CareerRole.countDocuments(),
    jobsCount: await Job.countDocuments(),
    assessmentsCount: await Assessment.countDocuments(),
  };

  logger?.info(summary, 'Database seed completed idempotently');
  return summary;
}

if (process.argv[1] === __filename) {
  const config = loadEnv();
  const logger = createLogger({ level: config.LOG_LEVEL, env: config.NODE_ENV });

  connectDatabase(config.MONGODB_URI, { dbName: config.MONGODB_DB_NAME, logger })
    .then(() => runSeed({ logger }))
    .then(() => disconnectDatabase(logger))
    .then(() => process.exit(0))
    .catch(async (err) => {
      logger.error({ err }, 'Seed execution failed');
      await disconnectDatabase(logger);
      process.exit(1);
    });
}
