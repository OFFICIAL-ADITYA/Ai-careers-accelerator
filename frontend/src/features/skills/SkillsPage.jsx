import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Compass,
  FolderGit2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ScoreRing } from '../../components/common/ScoreRing.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import AnimatedList from '../../components/react-bits/AnimatedList.jsx';
import SpotlightCard from '../../components/react-bits/SpotlightCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { useTheme } from '../../hooks/useTheme.js';
import { fetchMyProfile } from '../profile/profileApi.js';
import {
  deleteMySkill,
  fetchCanonicalSkills,
  fetchMySkills,
  fetchSkillGapAnalysis,
  fetchSkillRoles,
  runSkillGapAnalysis,
  upsertMySkill,
} from './skillsApi.js';

const PROVENANCE_CONFIG = {
  assessment_verified: { label: 'Assessment Verified', variant: 'success' },
  resume_extracted: { label: 'Resume Extracted', variant: 'info' },
  self_reported: { label: 'Self-Reported', variant: 'default' },
};

export default function SkillsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isDark } = useTheme();

  const [explicitRoleId, setExplicitRoleId] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [proficiencyLevel, setProficiencyLevel] = useState(3);
  const [actionFeedback, setActionFeedback] = useState('');

  const profileQuery = useQuery({
    queryKey: ['user-me'],
    queryFn: fetchMyProfile,
  });

  const rolesQuery = useQuery({
    queryKey: ['skill-roles'],
    queryFn: () => fetchSkillRoles(),
  });

  const catalogQuery = useQuery({
    queryKey: ['canonical-skills', skillFilter],
    queryFn: () => fetchCanonicalSkills({ q: skillFilter || undefined, limit: 150 }),
  });

  const mySkillsQuery = useQuery({
    queryKey: ['my-skills'],
    queryFn: fetchMySkills,
  });

  const roles = rolesQuery.data || [];
  const activeRoleId =
    explicitRoleId ||
    profileQuery.data?.profile?.primaryTargetRoleId ||
    roles[0]?._id ||
    roles[0]?.id ||
    '';

  const gapQuery = useQuery({
    queryKey: ['skill-gap', activeRoleId],
    queryFn: () => fetchSkillGapAnalysis(activeRoleId),
    enabled: Boolean(activeRoleId),
  });

  const runGapMutation = useMutation({
    mutationFn: runSkillGapAnalysis,
    onSuccess: (updatedGap) => {
      queryClient.setQueryData(['skill-gap', activeRoleId], updatedGap);
    },
  });

  const addSkillMutation = useMutation({
    mutationFn: upsertMySkill,
    onSuccess: (saved) => {
      setActionFeedback(
        saved?.provenance === 'assessment_verified'
          ? `Preserved Assessment-Verified provenance for ${saved.canonicalName}.`
          : `Saved ${saved?.canonicalName || 'skill'} to your profile.`
      );
      setSelectedSkillId('');
      queryClient.invalidateQueries({ queryKey: ['my-skills'] });
      if (activeRoleId) {
        runGapMutation.mutate(activeRoleId);
      }
    },
  });

  const deleteSkillMutation = useMutation({
    mutationFn: deleteMySkill,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-skills'] });
      if (activeRoleId) {
        runGapMutation.mutate(activeRoleId);
      }
    },
  });

  const mySkills = mySkillsQuery.data || [];
  const catalogSkills = catalogQuery.data || [];
  const gapData = gapQuery.data;

  const radarData = [
    ...(gapData?.matchedSkills || []).map((m) => ({
      skill: m.canonicalName,
      userLevel: m.userLevel,
      targetLevel: m.targetLevel,
    })),
    ...(gapData?.missingMandatorySkills || []).slice(0, 6).map((g) => ({
      skill: g.canonicalName,
      userLevel: g.userLevel || 0,
      targetLevel: g.targetLevel || 3,
    })),
  ].slice(0, 8);

  const hasZeroSkillsEmptyState =
    !mySkillsQuery.isLoading &&
    mySkills.length === 0 &&
    Number(gapData?.compatibilityPercent || 0) === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Skill Intelligence"
        title="Skill Gap Analyzer"
        description="Compare verified, resume-extracted, and self-reported skills against target career role requirements."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[220px]">
              <Label htmlFor="target-role-switcher" className="sr-only">
                Target Career Role
              </Label>
              <select
                id="target-role-switcher"
                aria-label="Target Career Role"
                value={activeRoleId}
                onChange={(e) => setExplicitRoleId(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                {roles.map((role) => {
                  const roleId = role._id || role.id;
                  return (
                    <option key={roleId} value={roleId}>
                      {role.title}
                    </option>
                  );
                })}
              </select>
            </div>
            <Button
              type="button"
              disabled={!activeRoleId || runGapMutation.isPending}
              onClick={() => runGapMutation.mutate(activeRoleId)}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${runGapMutation.isPending ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {runGapMutation.isPending ? 'Computing...' : 'Recalculate Gaps'}
            </Button>
          </div>
        }
      />

      {gapQuery.isLoading || rolesQuery.isLoading ? (
        <SkeletonCard lines={5} />
      ) : gapQuery.isError ? (
        <ErrorState
          title="Could not load skill gap analysis"
          description="Unable to retrieve target role gap metrics."
          onRetry={() => gapQuery.refetch()}
        />
      ) : (
        <>
          {/* Empty-state banner (AC-013) + Compatibility Summary */}
          {hasZeroSkillsEmptyState ? (
            <div className="grid gap-6 md:grid-cols-12">
              <Card className="md:col-span-4">
                <CardContent className="flex flex-col items-center justify-center p-6 text-center">
                  <ScoreRing score={0} label="Role Compatibility" size={108} />
                  <p className="mt-3 text-lg font-semibold text-[var(--text-primary)]">0% Match</p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Target: {gapData?.careerRole?.title || 'Select a target role'}
                  </p>
                </CardContent>
              </Card>
              <div className="md:col-span-8">
                <EmptyState
                  icon={Target}
                  title="No verified or resume skills recorded yet"
                  description="Your role compatibility currently shows 0%. Upload a resume to extract skills automatically or add self-reported skills below."
                  actionLabel="Upload Resume to Extract Skills"
                  onAction={() => navigate('/resumes')}
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <SpotlightCard
                theme={isDark ? 'dark' : 'light'}
                spotlightColor={isDark ? 'rgba(129, 140, 248, 0.2)' : 'rgba(79, 70, 229, 0.12)'}
                borderGlow={0.3}
                className="flex flex-col justify-between rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] lg:col-span-4"
              >
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold leading-snug tracking-tight text-[var(--text-primary)]">
                    {gapData?.careerRole?.title || 'Target Role'} Compatibility
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {gapData?.careerRole?.description}
                  </p>
                </div>
                <div className="mt-4 flex flex-col items-center justify-center gap-4">
                  <ScoreRing
                    score={gapData?.compatibilityPercent ?? 0}
                    label="Role Compatibility (%)"
                    size={116}
                  />
                  <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-[8px] bg-[var(--bg-elevated)] p-2">
                      <p className="font-mono text-base font-semibold text-[var(--success-text)]">
                        {gapData?.matchedSkills?.length || 0}
                      </p>
                      <p className="text-[var(--text-secondary)]">Matched</p>
                    </div>
                    <div className="rounded-[8px] bg-[var(--bg-elevated)] p-2">
                      <p className="font-mono text-base font-semibold text-[var(--danger-text)]">
                        {gapData?.missingMandatorySkills?.length || 0}
                      </p>
                      <p className="text-[var(--text-secondary)]">Mandatory Gaps</p>
                    </div>
                    <div className="rounded-[8px] bg-[var(--bg-elevated)] p-2">
                      <p className="font-mono text-base font-semibold text-[var(--warning-text)]">
                        {gapData?.missingOptionalSkills?.length || 0}
                      </p>
                      <p className="text-[var(--text-secondary)]">Optional Gaps</p>
                    </div>
                  </div>
                </div>
              </SpotlightCard>

              <Card className="lg:col-span-8">
                <CardHeader>
                  <CardTitle className="text-base">Role Competency Radar</CardTitle>
                  <CardDescription>
                    Comparing your current level (1–5) against target proficiency for top role
                    skills.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {radarData.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      No role requirement data available to chart yet.
                    </p>
                  ) : (
                    <div className="h-[260px] w-full">
                      <ResponsiveContainer width="100%" height={250} minWidth={200}>
                        <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                          <PolarGrid stroke="var(--border-default)" />
                          <PolarAngleAxis
                            dataKey="skill"
                            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                          />
                          <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fontSize: 10 }} />
                          <Radar
                            name="Target Level"
                            dataKey="targetLevel"
                            stroke="#0284c7"
                            fill="#0284c7"
                            fillOpacity={0.15}
                          />
                          <Radar
                            name="Your Level"
                            dataKey="userLevel"
                            stroke="#10b981"
                            fill="#10b981"
                            fillOpacity={0.35}
                          />
                          <Tooltip />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Priority Skill Gaps Table + My Skills Provenance Matrix */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Compass className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Prioritized Skill Gaps
                </CardTitle>
                <CardDescription>
                  Mandatory role requirements rank ahead of optional skills.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {(gapData?.missingMandatorySkills || []).length === 0 &&
                (gapData?.missingOptionalSkills || []).length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-[var(--success-text)]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    All tracked mandatory and optional competencies meet target levels!
                  </p>
                ) : (
                  <>
                    {(gapData?.missingMandatorySkills || []).length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--danger-text)]">
                          Mandatory Gaps ({gapData.missingMandatorySkills.length})
                        </h3>
                        <AnimatedList
                          items={gapData.missingMandatorySkills}
                          ariaLabel="Prioritized mandatory skill gaps"
                          theme={isDark ? 'dark' : 'light'}
                          frame={false}
                          width="100%"
                          showGradients={false}
                          showScrollbar={false}
                          maxHeight={420}
                          itemClassName="!p-0 !bg-transparent !border-0"
                          onSelect={() => navigate('/assessments')}
                          renderItem={(gap) => (
                            <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="danger">#{gap.priorityRank} Mandatory</Badge>
                                  <span className="font-medium text-[var(--text-primary)]">
                                    {gap.canonicalName}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                  Level {gap.userLevel ?? 0} / Target {gap.targetLevel ?? 3}
                                  {gap.recommendedResources?.[0]?.searchQuery
                                    ? ` · Study query: "${gap.recommendedResources[0].searchQuery}"`
                                    : ''}
                                </p>
                              </div>
                              <span className="text-xs font-medium text-[var(--primary-text)]">
                                Practice Assessment &rarr;
                              </span>
                            </div>
                          )}
                        />
                      </div>
                    ) : null}

                    {(gapData?.missingOptionalSkills || []).length > 0 ? (
                      <div className="space-y-2 pt-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          Optional Bonus Skills ({gapData.missingOptionalSkills.length})
                        </h3>
                        {gapData.missingOptionalSkills.map((gap) => (
                          <div
                            key={gap.skillId}
                            className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] p-3"
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="warning">#{gap.priorityRank} Optional</Badge>
                              <span className="font-medium text-[var(--text-primary)]">
                                {gap.canonicalName}
                              </span>
                            </div>
                            <span className="text-xs text-[var(--text-secondary)]">
                              Target {gap.targetLevel ?? 3}/5
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                )}
              </CardContent>
            </Card>

            {/* My Skills Provenance Matrix */}
            <Card className="min-w-0 lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Skill Provenance Matrix
                </CardTitle>
                <CardDescription>
                  Assessment-verified skills are protected and never overwritten by resumes or
                  manual edits.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  className="space-y-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!selectedSkillId) return;
                    addSkillMutation.mutate({
                      skillId: selectedSkillId,
                      proficiencyLevel: Number(proficiencyLevel),
                    });
                  }}
                >
                  <Label htmlFor="catalog-search-input" className="text-xs">
                    Search Canonical Skills to Self-Report
                  </Label>
                  <Input
                    id="catalog-search-input"
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value)}
                    placeholder="Filter taxonomy (e.g. React, Docker, SQL)..."
                    className="h-9 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Select skill to add"
                      value={selectedSkillId}
                      onChange={(e) => setSelectedSkillId(e.target.value)}
                      className="h-9 min-w-0 flex-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Choose canonical skill...</option>
                      {catalogSkills.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.canonicalName}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Proficiency level"
                      value={proficiencyLevel}
                      onChange={(e) => setProficiencyLevel(Number(e.target.value))}
                      className="h-9 w-24 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
                    >
                      <option value={1}>Lvl 1</option>
                      <option value={2}>Lvl 2</option>
                      <option value={3}>Lvl 3</option>
                      <option value={4}>Lvl 4</option>
                      <option value={5}>Lvl 5</option>
                    </select>
                    <Button
                      type="submit"
                      size="sm"
                      aria-label="Add selected skill"
                      disabled={!selectedSkillId || addSkillMutation.isPending}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                  {actionFeedback ? (
                    <p className="text-xs text-[var(--success-text)]">{actionFeedback}</p>
                  ) : null}
                </form>

                {mySkills.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No recorded skills yet. Add skills above or upload your resume.
                  </p>
                ) : (
                  <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                    {mySkills.map((s) => {
                      const prov =
                        PROVENANCE_CONFIG[s.provenance] || PROVENANCE_CONFIG.self_reported;
                      const isVerified = s.provenance === 'assessment_verified';
                      return (
                        <div
                          key={s.skillId}
                          className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[var(--text-primary)]">
                                {s.canonicalName}
                              </span>
                              <Badge variant={prov.variant}>{prov.label}</Badge>
                            </div>
                            <p className="mt-0.5 text-[var(--text-secondary)]">
                              Proficiency: {s.proficiencyLevel}/5
                              {typeof s.verifiedScore === 'number'
                                ? ` · Verified score ${s.verifiedScore}%`
                                : ''}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove ${s.canonicalName}`}
                            disabled={isVerified || deleteSkillMutation.isPending}
                            title={
                              isVerified
                                ? 'Assessment-verified skills cannot be removed manually'
                                : 'Remove skill'
                            }
                            onClick={() => deleteSkillMutation.mutate(s.skillId)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-[var(--danger-text)]"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recommended Capstone Projects */}
          {(gapData?.recommendedProjects || []).length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FolderGit2 className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Recommended Portfolio Projects
                </CardTitle>
                <CardDescription>
                  Practical capstone ideas targeting your highest-priority missing skills.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {gapData.recommendedProjects.map((proj, idx) => (
                  <div
                    key={idx}
                    className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/30 p-4"
                  >
                    <h4 className="font-semibold text-[var(--text-primary)]">{proj.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {proj.description}
                    </p>
                    {proj.targetSkills?.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {proj.targetSkills.map((t) => (
                          <Badge key={t} variant="accent">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
