import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { ProgressBar } from '../../components/common/ProgressBar.jsx';
import { ScoreRing } from '../../components/common/ScoreRing.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { useToast } from '../../components/common/ToastContext.jsx';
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
import { cn } from '../../lib/utils.js';
import { fetchCareerRoles } from '../onboarding/onboardingApi.js';
import {
  compareResumes,
  deleteResume,
  fetchResumeAnalysis,
  fetchResumeDetail,
  fetchResumes,
  reanalyzeResume,
  uploadResume,
} from './resumesApi.js';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];

const DIMENSION_LABELS = [
  { key: 'keywordRelevance', label: 'Keyword Relevance', weightText: '30%' },
  { key: 'skillsCompatibility', label: 'Skills Compatibility', weightText: '25%' },
  { key: 'formattingParseability', label: 'Formatting & Parseability', weightText: '20%' },
  { key: 'experienceRelevance', label: 'Experience Relevance', weightText: '15%' },
  { key: 'sectionCompleteness', label: 'Section Completeness', weightText: '10%' },
];

function validateClientFile(file) {
  if (!file) {
    return 'Please select a PDF or DOCX resume file.';
  }
  const lowerName = (file.name || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'Only PDF and DOCX files are supported.';
  }
  if (file.size > MAX_BYTES) {
    return 'File exceeds the 5 MB upload limit.';
  }
  return null;
}

export default function ResumesPage() {
  const queryClient = useQueryClient();
  const { isDark } = useTheme();
  const { toast } = useToast();
  const [explicitResumeId, setExplicitResumeId] = useState(null);
  const [activeTab, setActiveTab] = useState('report');

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [title, setTitle] = useState('');
  const [jobDescriptionText, setJobDescriptionText] = useState('');
  const [targetRoleId, setTargetRoleId] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const [reanalyzeJd, setReanalyzeJd] = useState('');
  const [explicitBaseId, setExplicitBaseId] = useState('');
  const [explicitTargetId, setExplicitTargetId] = useState('');

  const resumesQuery = useQuery({
    queryKey: ['resumes'],
    queryFn: fetchResumes,
  });

  const rolesQuery = useQuery({
    queryKey: ['career-roles'],
    queryFn: fetchCareerRoles,
  });

  const resumes = resumesQuery.data || [];
  const selectedResumeId = resumes.some((r) => r.id === explicitResumeId)
    ? explicitResumeId
    : resumes[0]?.id || null;

  const analysisQuery = useQuery({
    queryKey: ['resume-analysis', selectedResumeId],
    queryFn: () => fetchResumeAnalysis(selectedResumeId),
    enabled: Boolean(selectedResumeId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'processing' || status === 'pending' ? 2000 : false;
    },
  });

  const compareBaseId = explicitBaseId || resumes[1]?.id || '';
  const compareTargetId = explicitTargetId || resumes[0]?.id || '';
  const canCompare = Boolean(
    activeTab === 'compare' && compareBaseId && compareTargetId && compareBaseId !== compareTargetId
  );

  const compareQuery = useQuery({
    queryKey: ['resume-compare', compareBaseId, compareTargetId],
    queryFn: () => compareResumes(compareBaseId, compareTargetId),
    enabled: canCompare,
  });

  const uploadMutation = useMutation({
    mutationFn: uploadResume,
    onSuccess: (data) => {
      setSelectedFile(null);
      setTitle('');
      setFileError('');
      setExplicitResumeId(data.resumeId);
      setActiveTab('report');
      toast({
        title: 'Resume queued for analysis',
        description: 'Parsing sections and running deterministic 5-pillar ATS scoring.',
        variant: 'info',
      });
      queryClient.invalidateQueries({ queryKey: ['resumes'] });
      queryClient.invalidateQueries({ queryKey: ['resume-analysis', data.resumeId] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['my-skills'] });
    },
    onError: (err) => {
      setFileError(err?.response?.data?.error?.message || 'Upload failed. Please try again.');
    },
  });

  const reanalyzeMutation = useMutation({
    mutationFn: ({ resumeId, jd }) =>
      reanalyzeResume(resumeId, {
        jobDescriptionText: jd || undefined,
        targetRoleId: targetRoleId || undefined,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['resume-analysis', variables.resumeId] });
      queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteResume,
    onSuccess: (_, deletedId) => {
      if (explicitResumeId === deletedId) {
        setExplicitResumeId(null);
      }
      toast({ title: 'Resume deleted', variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });

  function handlePickFile(file) {
    const err = validateClientFile(file);
    if (err) {
      setSelectedFile(null);
      setFileError(err);
      return;
    }
    setFileError('');
    setSelectedFile(file);
  }

  function handleUploadSubmit(event) {
    event.preventDefault();
    const err = validateClientFile(selectedFile);
    if (err) {
      setFileError(err);
      return;
    }
    uploadMutation.mutate({
      file: selectedFile,
      title,
      jobDescriptionText,
      targetRoleId: targetRoleId || undefined,
    });
  }

  async function handleDownload(resumeId) {
    const detail = await fetchResumeDetail(resumeId);
    if (detail?.downloadUrl) {
      window.open(detail.downloadUrl, '_blank', 'noopener,noreferrer');
    }
  }

  const analysis = analysisQuery.data;
  const roles = rolesQuery.data || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ATS Intelligence"
        title="Resumes & ATS Analyzer"
        description="Upload PDF or DOCX versions to run deterministic ATS diagnostics, extract normalized skills, and compare improvements across iterations."
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={cn(
                'rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                activeTab === 'report'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              ATS Report
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compare')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                activeTab === 'compare'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare Versions
            </button>
          </div>
        }
      />

      {/* Upload & Job Context Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UploadCloud className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Upload New Resume Version
          </CardTitle>
          <CardDescription>
            Supports PDF and DOCX up to 5 MB. Provide an optional Job Description to run a
            job-specific keyword match instead of a general quality check.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.[0]) {
                  handlePickFile(e.dataTransfer.files[0]);
                }
              }}
              className={cn(
                'flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed p-6 text-center transition-all',
                dragActive
                  ? 'border-[var(--primary)] bg-[var(--accent-soft)] ring-2 ring-[var(--primary)]/20'
                  : 'border-[var(--border-default)] bg-[var(--bg-elevated)]/40 hover:border-[var(--primary)]/40'
              )}
            >
              <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--primary-text)]">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {selectedFile
                  ? `Selected: ${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                  : 'Drag and drop your PDF/DOCX resume here, or browse'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Supported formats: PDF, DOCX · Maximum file size: 5 MB
              </p>
              <Label
                htmlFor="resume-file-input"
                className="mt-3 cursor-pointer rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                Choose File
              </Label>
              <input
                id="resume-file-input"
                type="file"
                accept=".pdf,.docx"
                aria-label="Upload resume file"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handlePickFile(e.target.files[0]);
                  }
                }}
              />
            </div>

            {fileError ? (
              <p role="alert" className="text-sm font-medium text-[var(--danger-text)]">
                {fileError}
              </p>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="resume-title-input">Version Label (Optional)</Label>
                <Input
                  id="resume-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Backend SWE Tailored v2"
                  maxLength={120}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resume-role-select">Target Role Alignment (Optional)</Label>
                <select
                  id="resume-role-select"
                  value={targetRoleId}
                  onChange={(e) => setTargetRoleId(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">General Software / Auto-detect</option>
                  {roles.map((r) => {
                    const roleId = r._id || r.id;
                    return (
                      <option key={roleId} value={roleId}>
                        {r.title}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="resume-jd-input">
                Target Job Description (Optional — enables Job-Specific ATS Mode)
              </Label>
              <textarea
                id="resume-jd-input"
                rows={3}
                value={jobDescriptionText}
                onChange={(e) => setJobDescriptionText(e.target.value)}
                placeholder="Paste a target internship or job description here..."
                className="w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={uploadMutation.isPending}>
                {uploadMutation.isPending ? 'Uploading & Queueing...' : 'Upload & Analyze Resume'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {resumesQuery.isLoading ? (
        <SkeletonCard lines={4} />
      ) : resumesQuery.isError ? (
        <ErrorState
          title="Could not load resumes"
          description="Verify your connection and retry loading uploaded resume versions."
          onRetry={() => resumesQuery.refetch()}
        />
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded yet"
          description="Upload your first PDF or DOCX resume above to get your estimated ATS score and skill extraction."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Resume Version History */}
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Resume Versions ({resumes.length})
            </h2>
            {resumes.map((r) => {
              const isSelected = r.id === selectedResumeId;
              const score = r.latestAnalysis?.estimatedAtsScore;
              return (
                <Card
                  key={r.id}
                  className={`transition-colors ${
                    isSelected ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]' : ''
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setExplicitResumeId(r.id);
                          setActiveTab('report');
                        }}
                        className="text-left focus:outline-none"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {r.title}
                          </span>
                          <Badge variant="accent">v{r.versionNumber}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {r.originalFileName}
                        </p>
                      </button>

                      {typeof score === 'number' ? (
                        <Badge variant={score >= 75 ? 'success' : 'warning'}>{score}/100</Badge>
                      ) : (
                        <Badge variant="outline">{r.latestAnalysis?.status || 'pending'}</Badge>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Download ${r.title}`}
                        onClick={() => handleDownload(r.id)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${r.title}`}
                        onClick={() => deleteMutation.mutate(r.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-[var(--danger-text)]"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Right Column: Report OR Version Diff */}
          <div className="space-y-6 lg:col-span-8">
            {activeTab === 'compare' ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <GitCompare className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                    Version Comparison
                  </CardTitle>
                  <CardDescription>
                    Compare ATS pillar deltas and newly matched keywords between two versions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {resumes.length < 2 ? (
                    <EmptyState
                      title="Upload at least 2 versions to compare"
                      description="Upload an updated resume version to see dimension-by-dimension ATS score changes."
                    />
                  ) : (
                    <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="compare-base-select">Base Version</Label>
                          <select
                            id="compare-base-select"
                            value={compareBaseId}
                            onChange={(e) => setExplicitBaseId(e.target.value)}
                            className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                          >
                            {resumes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.title} (v{r.versionNumber})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="compare-target-select">Target Version</Label>
                          <select
                            id="compare-target-select"
                            value={compareTargetId}
                            onChange={(e) => setExplicitTargetId(e.target.value)}
                            className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                          >
                            {resumes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.title} (v{r.versionNumber})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {compareBaseId === compareTargetId ? (
                        <p className="text-sm text-[var(--warning-text)]">
                          Select two different resume versions to compare.
                        </p>
                      ) : compareQuery.isLoading ? (
                        <SkeletonCard lines={4} />
                      ) : compareQuery.isError ? (
                        <ErrorState
                          title="Comparison unavailable"
                          description="Both selected versions must finish ATS analysis before comparison."
                        />
                      ) : compareQuery.data ? (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/60 p-4">
                            <div>
                              <p className="text-xs text-[var(--text-secondary)]">
                                Overall ATS Delta
                              </p>
                              <p className="text-lg font-semibold text-[var(--text-primary)]">
                                {compareQuery.data.base.estimatedAtsScore}{' '}
                                <ArrowRight className="inline h-4 w-4" />{' '}
                                {compareQuery.data.target.estimatedAtsScore}
                              </p>
                            </div>
                            <Badge
                              variant={compareQuery.data.overallDelta >= 0 ? 'success' : 'danger'}
                            >
                              {compareQuery.data.overallDelta >= 0
                                ? `+${compareQuery.data.overallDelta} pts`
                                : `${compareQuery.data.overallDelta} pts`}
                            </Badge>
                          </div>

                          <div className="space-y-2">
                            {DIMENSION_LABELS.map(({ key, label, weightText }) => {
                              const row = compareQuery.data.dimensionDeltas?.[key];
                              if (!row) return null;
                              return (
                                <div
                                  key={key}
                                  className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] px-3 py-2 text-sm"
                                >
                                  <span className="font-medium text-[var(--text-primary)]">
                                    {label} ({weightText})
                                  </span>
                                  <div className="flex items-center gap-3">
                                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                                      {row.baseScore} → {row.targetScore}
                                    </span>
                                    <Badge variant={row.delta >= 0 ? 'success' : 'danger'}>
                                      {row.delta >= 0 ? `+${row.delta}` : row.delta}
                                    </Badge>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {compareQuery.data.newlyMatchedKeywords?.length > 0 ? (
                            <div>
                              <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                                Newly Matched Keywords
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {compareQuery.data.newlyMatchedKeywords.map((kw) => (
                                  <Badge key={kw} variant="success">
                                    + {kw}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>
            ) : analysisQuery.isLoading ? (
              <SkeletonCard lines={5} />
            ) : analysis?.status === 'processing' || analysis?.status === 'pending' ? (
              <Card>
                <CardContent className="flex items-center gap-4 p-6">
                  <RefreshCw
                    className="h-6 w-6 animate-spin text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      Analyzing your resume...
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Extracting sections, normalizing skills, and scoring formatting and keyword
                      compatibility.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : analysis?.status === 'failed' ? (
              <ErrorState
                title="Resume analysis did not complete"
                description={analysis.errorMessage || 'An upstream AI or parser error occurred.'}
                onRetry={() =>
                  reanalyzeMutation.mutate({ resumeId: selectedResumeId, jd: reanalyzeJd })
                }
              />
            ) : analysis ? (
              <>
                <SpotlightCard
                  theme={isDark ? 'dark' : 'light'}
                  spotlightColor={isDark ? 'rgba(129, 140, 248, 0.22)' : 'rgba(79, 70, 229, 0.12)'}
                  borderGlow={0.35}
                  className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]"
                >
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-5">
                        <ScoreRing
                          score={analysis.estimatedAtsScore}
                          label="Estimated ATS"
                          size={108}
                        />
                        <div>
                          <Badge
                            variant={analysis.analysisMode === 'job_specific' ? 'accent' : 'info'}
                          >
                            {analysis.analysisMode === 'job_specific'
                              ? 'Job-Specific ATS Check'
                              : 'General Resume Quality'}
                          </Badge>
                          <h3 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                            Deterministic Weighted ATS Breakdown
                          </h3>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {analysis.disclaimer}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {DIMENSION_LABELS.map(({ key, label, weightText }) => {
                        const score = analysis.scoreBreakdown?.[key]?.score ?? 0;
                        const tone = score >= 80 ? 'success' : score >= 55 ? 'primary' : 'warning';
                        return (
                          <div key={key} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-[var(--text-primary)]">
                                {label}{' '}
                                <span className="text-xs text-[var(--text-muted)]">
                                  ({weightText} weight)
                                </span>
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                                {score}/100
                              </span>
                            </div>
                            <ProgressBar value={score} tone={tone} size="md" />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </SpotlightCard>

                {/* Keywords & Formatting Diagnostics */}
                <div className="grid gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--success-text)]"
                          aria-hidden="true"
                        />
                        Keyword Alignment
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                          Matched Keywords ({analysis.matchedKeywords?.length || 0})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(analysis.matchedKeywords || []).length > 0 ? (
                            analysis.matchedKeywords.map((kw) => (
                              <Badge key={kw} variant="success">
                                {kw}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">None detected</span>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                          Missing Keywords ({analysis.missingKeywords?.length || 0})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(analysis.missingKeywords || []).length > 0 ? (
                            analysis.missingKeywords.map((kw) => (
                              <Badge key={kw} variant="warning">
                                {kw}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">
                              No major missing keywords flagged
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <AlertTriangle
                          className="h-4 w-4 text-[var(--warning-text)]"
                          aria-hidden="true"
                        />
                        Formatting & Parseability
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {(analysis.formattingIssues || []).length === 0 ? (
                        <p className="text-sm text-[var(--success-text)]">
                          Clean single-column structure and readable contact header detected.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {analysis.formattingIssues.map((issue, idx) => (
                            <li
                              key={`${issue.code}-${idx}`}
                              className="rounded-[8px] border border-[var(--border-default)] p-2.5 text-xs"
                            >
                              <Badge
                                variant={
                                  issue.severity === 'high'
                                    ? 'danger'
                                    : issue.severity === 'medium'
                                      ? 'warning'
                                      : 'outline'
                                }
                                className="mb-1 uppercase"
                              >
                                {issue.severity}
                              </Badge>
                              <p className="text-[var(--text-primary)]">{issue.message}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Weak Bullet Before / After Coaching Cards */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                      Bullet Improvement Suggestions
                    </CardTitle>
                    <CardDescription>
                      Rewrite guidance emphasizes action verbs and measurable metrics without
                      fabricating experience.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {(analysis.bulletSuggestions || []).length === 0 ? (
                      <p className="text-sm text-[var(--text-secondary)]">
                        Existing bullets look structured and impact-oriented.
                      </p>
                    ) : (
                      analysis.bulletSuggestions.map((b, idx) => (
                        <div
                          key={idx}
                          className="space-y-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-elevated)]/30 p-3.5 text-sm"
                        >
                          <p className="text-xs font-medium text-[var(--warning-text)]">
                            {b.issue}
                          </p>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="rounded-[6px] bg-[var(--bg-surface)] p-2.5">
                              <span className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                                Original
                              </span>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {b.originalSnippet}
                              </p>
                            </div>
                            <div className="rounded-[6px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/40 p-2.5">
                              <span className="text-[11px] font-semibold uppercase text-[var(--success-text)]">
                                Suggested Improvement
                              </span>
                              <p className="mt-1 text-xs text-[var(--text-primary)]">
                                {b.improvedSuggestion}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}

                    {/* Quick Re-analyze Against New JD */}
                    <div className="border-t border-[var(--border-default)] pt-4">
                      <Label htmlFor="reanalyze-jd-input" className="text-xs">
                        Re-run ATS check for this version against a different Job Description
                      </Label>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                        <Input
                          id="reanalyze-jd-input"
                          value={reanalyzeJd}
                          onChange={(e) => setReanalyzeJd(e.target.value)}
                          placeholder="Paste another Job Description snippet..."
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={reanalyzeMutation.isPending}
                          onClick={() =>
                            reanalyzeMutation.mutate({
                              resumeId: selectedResumeId,
                              jd: reanalyzeJd,
                            })
                          }
                        >
                          Re-Analyze
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
