import { CareerRole, Skill, SkillGap, UserSkill } from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';
import { recalculateCareerReadiness } from '../readiness/readiness.service.js';

const PROVENANCE_RANK = {
  assessment_verified: 0,
  resume_extracted: 1,
  self_reported: 2,
};

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hydrateGapDocument(roleDoc, gapDoc, userSkillsMap = new Map()) {
  const matched = (gapDoc.matchedSkills || []).map((item) => {
    const skillObj = item.skillId && typeof item.skillId === 'object' ? item.skillId : null;
    const skillIdStr = skillObj?._id?.toString() || item.skillId?.toString();
    return {
      skillId: skillIdStr,
      canonicalName: skillObj?.canonicalName || item.canonicalName || 'Skill',
      slug: skillObj?.slug || item.slug || '',
      category: skillObj?.category || 'other',
      provenance: item.provenance,
      userLevel: item.userLevel,
      targetLevel: item.targetLevel,
    };
  });

  const missingMandatory = (gapDoc.missingMandatorySkills || []).map((item) => {
    const skillObj = item.skillId && typeof item.skillId === 'object' ? item.skillId : null;
    const skillIdStr = skillObj?._id?.toString() || item.skillId?.toString();
    const userSkill = userSkillsMap.get(skillIdStr);
    const roleReq = (roleDoc.requiredSkills || []).find(
      (r) => (r.skillId?._id || r.skillId)?.toString() === skillIdStr
    );
    return {
      skillId: skillIdStr,
      canonicalName: skillObj?.canonicalName || 'Skill',
      slug: skillObj?.slug || '',
      category: skillObj?.category || 'other',
      importance: 'mandatory',
      priorityRank: item.priorityRank,
      userLevel: userSkill?.proficiencyLevel ?? 0,
      targetLevel: roleReq?.targetLevel ?? 3,
      recommendedResources: item.recommendedResources || [],
    };
  });

  const missingOptional = (gapDoc.missingOptionalSkills || []).map((item) => {
    const skillObj = item.skillId && typeof item.skillId === 'object' ? item.skillId : null;
    const skillIdStr = skillObj?._id?.toString() || item.skillId?.toString();
    const userSkill = userSkillsMap.get(skillIdStr);
    const roleReq = (roleDoc.requiredSkills || []).find(
      (r) => (r.skillId?._id || r.skillId)?.toString() === skillIdStr
    );
    return {
      skillId: skillIdStr,
      canonicalName: skillObj?.canonicalName || 'Skill',
      slug: skillObj?.slug || '',
      category: skillObj?.category || 'other',
      importance: 'optional',
      priorityRank: item.priorityRank,
      userLevel: userSkill?.proficiencyLevel ?? 0,
      targetLevel: roleReq?.targetLevel ?? 3,
      recommendedResources: item.recommendedResources || [],
    };
  });

  return {
    careerRole: {
      id: roleDoc._id.toString(),
      title: roleDoc.title,
      slug: roleDoc.slug,
      category: roleDoc.category,
      description: roleDoc.description,
    },
    compatibilityPercent: gapDoc.compatibilityPercent ?? 0,
    matchedSkills: matched,
    missingMandatorySkills: missingMandatory,
    missingOptionalSkills: missingOptional,
    recommendedProjects: gapDoc.recommendedProjects || [],
    computedAt: gapDoc.computedAt || gapDoc.updatedAt,
  };
}

export function createSkillsService({ pythonClient }) {
  return {
    async listCanonicalSkills({ q, category, limit = 150 } = {}) {
      const filter = {};
      if (category) {
        filter.category = category;
      }
      if (q && q.trim()) {
        const regex = new RegExp(escapeRegex(q.trim()), 'i');
        filter.$or = [{ canonicalName: regex }, { aliases: regex }, { slug: regex }];
      }

      const docs = await Skill.find(filter).sort({ canonicalName: 1 }).limit(limit).lean();
      return {
        skills: docs.map((s) => ({
          id: s._id.toString(),
          canonicalName: s.canonicalName,
          slug: s.slug,
          aliases: s.aliases || [],
          category: s.category,
        })),
      };
    },

    async listCareerRoles({ category } = {}) {
      const filter = { isActive: true, ...(category ? { category } : {}) };
      const roles = await CareerRole.find(filter)
        .select('slug title category description requiredSkills')
        .sort({ title: 1 })
        .lean();

      return roles.map((r) => ({
        _id: r._id.toString(),
        id: r._id.toString(),
        slug: r.slug,
        title: r.title,
        category: r.category,
        description: r.description,
        requiredSkillCount: (r.requiredSkills || []).length,
      }));
    },

    async getMySkills(userId) {
      const docs = await UserSkill.find({ userId })
        .populate('skillId', 'canonicalName slug category')
        .lean();

      const skills = docs
        .filter((d) => d.skillId)
        .map((d) => ({
          id: d._id.toString(),
          skillId: d.skillId._id.toString(),
          canonicalName: d.skillId.canonicalName,
          slug: d.skillId.slug,
          category: d.skillId.category,
          provenance: d.provenance,
          proficiencyLevel: d.proficiencyLevel,
          verifiedScore: d.verifiedScore ?? null,
          lastVerifiedAt: d.lastVerifiedAt ?? null,
          sourceResumeId: d.sourceResumeId ? d.sourceResumeId.toString() : null,
        }))
        .sort((a, b) => {
          const rankDiff =
            (PROVENANCE_RANK[a.provenance] ?? 9) - (PROVENANCE_RANK[b.provenance] ?? 9);
          return rankDiff !== 0 ? rankDiff : a.canonicalName.localeCompare(b.canonicalName);
        });

      return { skills };
    },

    async upsertMySkill(userId, { skillId, proficiencyLevel }) {
      const skillDoc = await Skill.findById(skillId).lean();
      if (!skillDoc) {
        throw Errors.notFound('Skill not found in taxonomy');
      }

      const existing = await UserSkill.findOne({ userId, skillId });
      let saved;
      if (existing) {
        // AC-011: Never downgrade assessment_verified or resume_extracted to self_reported
        if (existing.provenance === 'assessment_verified') {
          existing.proficiencyLevel = Math.max(existing.proficiencyLevel, proficiencyLevel);
        } else {
          existing.proficiencyLevel = proficiencyLevel;
        }
        saved = await existing.save();
      } else {
        saved = await UserSkill.create({
          userId,
          skillId,
          provenance: 'self_reported',
          proficiencyLevel,
        });
      }

      return {
        skill: {
          id: saved._id.toString(),
          skillId: skillDoc._id.toString(),
          canonicalName: skillDoc.canonicalName,
          slug: skillDoc.slug,
          category: skillDoc.category,
          provenance: saved.provenance,
          proficiencyLevel: saved.proficiencyLevel,
          verifiedScore: saved.verifiedScore ?? null,
        },
      };
    },

    async deleteMySkill(userId, skillId) {
      const existing = await UserSkill.findOne({ userId, skillId }).lean();
      if (!existing) {
        throw Errors.notFound('User skill not found');
      }
      if (existing.provenance === 'assessment_verified') {
        throw Errors.conflict('Assessment-verified skills cannot be manually deleted');
      }
      await UserSkill.deleteOne({ _id: existing._id, userId });
      return { deletedSkillId: skillId };
    },

    async runGapAnalysis(userId, careerRoleId, { requestId } = {}) {
      const roleDoc = await CareerRole.findOne({ _id: careerRoleId, isActive: true })
        .populate('requiredSkills.skillId', 'canonicalName slug category')
        .lean();

      if (!roleDoc) {
        throw Errors.notFound('Target career role not found');
      }

      const userSkillsDocs = await UserSkill.find({ userId })
        .populate('skillId', 'canonicalName slug category')
        .lean();

      const validUserSkills = userSkillsDocs.filter((u) => u.skillId);
      const userSkillPayload = validUserSkills.map((u) => ({
        skillId: u.skillId._id.toString(),
        canonicalName: u.skillId.canonicalName,
        slug: u.skillId.slug,
        provenance: u.provenance,
        proficiencyLevel: u.proficiencyLevel,
      }));

      const roleReqPayload = (roleDoc.requiredSkills || [])
        .filter((r) => r.skillId)
        .map((r) => ({
          skillId: r.skillId._id.toString(),
          canonicalName: r.skillId.canonicalName,
          slug: r.skillId.slug,
          importance: r.importance,
          targetLevel: r.targetLevel,
          weight: r.weight ?? 1.0,
        }));

      const pythonGap = await pythonClient.analyzeSkillGaps(
        {
          roleTitle: roleDoc.title,
          roleCategory: roleDoc.category,
          userSkills: userSkillPayload,
          roleRequirements: roleReqPayload,
        },
        { requestId }
      );

      await SkillGap.findOneAndUpdate(
        { userId, careerRoleId: roleDoc._id },
        {
          $set: {
            compatibilityPercent: pythonGap.compatibilityPercent ?? 0,
            matchedSkills: (pythonGap.matchedSkills || []).map((m) => ({
              skillId: m.skillId,
              provenance: m.provenance,
              userLevel: m.userLevel,
              targetLevel: m.targetLevel,
            })),
            missingMandatorySkills: (pythonGap.missingMandatory || []).map((m) => ({
              skillId: m.skillId,
              priorityRank: m.priorityRank,
              recommendedResources: m.recommendedResources || [],
            })),
            missingOptionalSkills: (pythonGap.missingOptional || []).map((m) => ({
              skillId: m.skillId,
              priorityRank: m.priorityRank,
            })),
            recommendedProjects: pythonGap.recommendedProjects || [],
            computedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      await recalculateCareerReadiness(userId, 'skill_update');

      return this.getGapAnalysisByRole(userId, careerRoleId, { requestId, skipAutoRun: true });
    },

    async getGapAnalysisByRole(userId, careerRoleId, { requestId, skipAutoRun = false } = {}) {
      const roleDoc = await CareerRole.findOne({ _id: careerRoleId, isActive: true })
        .populate('requiredSkills.skillId', 'canonicalName slug category')
        .lean();

      if (!roleDoc) {
        throw Errors.notFound('Target career role not found');
      }

      const [storedGap, userSkillDocs] = await Promise.all([
        SkillGap.findOne({ userId, careerRoleId })
          .populate('matchedSkills.skillId', 'canonicalName slug category')
          .populate('missingMandatorySkills.skillId', 'canonicalName slug category')
          .populate('missingOptionalSkills.skillId', 'canonicalName slug category')
          .lean(),
        UserSkill.find({ userId }).lean(),
      ]);

      if (!storedGap && !skipAutoRun) {
        return this.runGapAnalysis(userId, careerRoleId, { requestId });
      }

      const userSkillsMap = new Map(userSkillDocs.map((u) => [u.skillId.toString(), u]));
      if (!storedGap) {
        return hydrateGapDocument(
          roleDoc,
          {
            compatibilityPercent: 0,
            matchedSkills: [],
            missingMandatorySkills: [],
            missingOptionalSkills: [],
            recommendedProjects: [],
            computedAt: new Date(),
          },
          userSkillsMap
        );
      }

      return hydrateGapDocument(roleDoc, storedGap, userSkillsMap);
    },
  };
}
