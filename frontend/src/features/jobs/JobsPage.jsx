import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Info,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { useToast } from '../../components/common/ToastContext.jsx';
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
import { cn } from '../../lib/utils.js';
import {
  fetchJobs,
  fetchRecommendedJobs,
  fetchSavedJobs,
  saveJob,
  syncLiveJobs,
  unsaveJob,
} from './jobsApi.js';

function formatCompensation(comp) {
  if (!comp || (!comp.min && !comp.max)) return null;
  const currency = comp.currency || 'INR';
  const range =
    comp.min && comp.max
      ? `${comp.min.toLocaleString()}–${comp.max.toLocaleString()}`
      : (comp.min || comp.max).toLocaleString();
  return `${currency} ${range} / ${comp.period || 'monthly'}`;
}

export default function JobsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('recommended');
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [opportunityType, setOpportunityType] = useState('');
  const [sourceTypeFilter, setSourceTypeFilter] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  const queryParams = {
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    ...(opportunityType ? { opportunityType } : {}),
    ...(sourceTypeFilter ? { sourceType: sourceTypeFilter } : {}),
    ...(workMode ? { workMode } : {}),
    ...(locationFilter.trim() ? { location: locationFilter.trim() } : {}),
  };

  const recommendedQuery = useQuery({
    queryKey: ['jobs-recommended', queryParams],
    queryFn: () => fetchRecommendedJobs(queryParams),
    placeholderData: (prev) => prev,
    enabled: activeTab === 'recommended',
  });

  const allJobsQuery = useQuery({
    queryKey: ['jobs-all', queryParams],
    queryFn: () => fetchJobs(queryParams),
    placeholderData: (prev) => prev,
    enabled: activeTab === 'all',
  });

  const savedQuery = useQuery({
    queryKey: ['jobs-saved'],
    queryFn: fetchSavedJobs,
    enabled: activeTab === 'saved',
  });

  const bookmarkMutation = useMutation({
    mutationFn: ({ jobId, nextSaved }) => (nextSaved ? saveJob(jobId) : unsaveJob(jobId)),
    onMutate: async ({ jobId, nextSaved }) => {
      await queryClient.cancelQueries({ queryKey: ['jobs-recommended'] });
      await queryClient.cancelQueries({ queryKey: ['jobs-all'] });

      const updateCacheList = (old) => {
        if (!old?.jobs) return old;
        return {
          ...old,
          jobs: old.jobs.map((j) => (j.id === jobId ? { ...j, isSaved: nextSaved } : j)),
        };
      };

      const prevRec = queryClient.getQueriesData({ queryKey: ['jobs-recommended'] });
      const prevAll = queryClient.getQueriesData({ queryKey: ['jobs-all'] });

      queryClient.setQueriesData({ queryKey: ['jobs-recommended'] }, updateCacheList);
      queryClient.setQueriesData({ queryKey: ['jobs-all'] }, updateCacheList);

      return { prevRec, prevAll };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.prevRec?.forEach(([key, val]) => queryClient.setQueryData(key, val));
      ctx?.prevAll?.forEach(([key, val]) => queryClient.setQueryData(key, val));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs-saved'] });
    },
    onSuccess: (_data, vars) => {
      toast({
        title: vars.nextSaved ? 'Opportunity bookmarked' : 'Removed from saved opportunities',
        variant: 'success',
      });
    },
  });

  const syncMutation = useMutation({
    mutationFn: () =>
      syncLiveJobs({
        query: searchQuery.trim() || 'software engineering intern fresher',
        location: locationFilter.trim() || 'India',
        country: 'in',
        opportunityType: opportunityType || 'internship',
        limit: 10,
      }),
    onSuccess: () => {
      toast({
        title: 'Live internship feed synced',
        description: 'Matched scores updated against your latest skills.',
        variant: 'success',
      });
      queryClient.invalidateQueries({ queryKey: ['jobs-recommended'] });
      queryClient.invalidateQueries({ queryKey: ['jobs-all'] });
    },
  });

  const activeQuery =
    activeTab === 'recommended'
      ? recommendedQuery
      : activeTab === 'all'
        ? allJobsQuery
        : savedQuery;

  const jobs = activeTab === 'saved' ? savedQuery.data || [] : activeQuery.data?.jobs || [];
  const selectedJob = selectedJobId ? jobs.find((j) => j.id === selectedJobId) || null : null;
  const feedMetadata = activeQuery.data?.feedMetadata;
  const isLiveFeedActive = feedMetadata?.isDemoMode === false;
  const isDemoDataset =
    activeTab === 'saved'
      ? jobs.some((j) => j.isDemoData)
      : Boolean(activeQuery.data?.isDemoDataset);
  const feedNotice =
    feedMetadata?.notice ||
    'Demo Dataset Active — curated sample opportunities for preparation only.';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Opportunity Discovery"
        title="Internships & Job Matches"
        description="Ranked opportunities matched deterministically via canonical skill overlap and semantic alignment."
        actions={
          <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            {[
              { id: 'recommended', label: 'Recommended' },
              { id: 'all', label: 'All Listings' },
              { id: 'saved', label: 'Saved' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {isLiveFeedActive ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/50 px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">Live Job Feed Active ({feedMetadata.provider}):</span>{' '}
              External opportunities are labeled <span className="font-semibold">Live Listing</span>
              , distinct from sample <span className="font-semibold">Demo Data</span> entries.
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {syncMutation.isPending ? 'Syncing Live Feed...' : 'Sync Live Internships'}
          </Button>
        </div>
      ) : null}

      {isDemoDataset && !isLiveFeedActive ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[10px] border border-[var(--info-text)]/30 bg-[var(--info-bg)]/50 px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info-text)]" aria-hidden="true" />
          <div>
            <span className="font-semibold">Demo Dataset Notice:</span> {feedNotice}
          </div>
        </div>
      ) : null}

      {activeTab !== 'saved' ? (
        <Card>
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label htmlFor="job-search-input" className="text-xs">
                Search Title / Tech
              </Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
                <Input
                  id="job-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g., Node.js, React, Intern..."
                  className="h-9 pl-8 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="job-type-filter" className="text-xs">
                Opportunity Type
              </Label>
              <select
                id="job-type-filter"
                aria-label="Opportunity Type"
                value={opportunityType}
                onChange={(e) => setOpportunityType(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="">All Types</option>
                <option value="internship">Internship</option>
                <option value="full_time">Full-Time</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="job-mode-filter" className="text-xs">
                Work Mode
              </Label>
              <select
                id="job-mode-filter"
                aria-label="Work Mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="">All Work Modes</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-Site</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="job-location-filter" className="text-xs">
                Location
              </Label>
              <Input
                id="job-location-filter"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="e.g., Remote, Bengaluru..."
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="job-source-filter" className="text-xs">
                Listing Source
              </Label>
              <select
                id="job-source-filter"
                aria-label="Listing Source"
                value={sourceTypeFilter}
                onChange={(e) => setSourceTypeFilter(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="">All Sources</option>
                <option value="authorized_api">Live API Only</option>
                <option value="demo_dataset">Demo Data Only</option>
              </select>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {activeQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : activeQuery.isError ? (
        <ErrorState
          title="Could not load opportunities"
          description="Verify your connection and retry fetching matched jobs."
          onRetry={() => activeQuery.refetch()}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={activeTab === 'saved' ? 'No bookmarked opportunities' : 'No matching roles found'}
          description={
            activeTab === 'saved'
              ? 'Save internships or full-time listings from Recommended or All Listings to track them here.'
              : 'Try broadening your filters or search terms.'
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Rail: Opportunity Listings */}
          <div className="space-y-3 lg:col-span-5">
            {jobs.map((job) => {
              const compText = formatCompensation(job.compensation);
              const isSelected = selectedJob?.id === job.id;
              return (
                <Card
                  key={job.id}
                  data-testid="job-card"
                  data-source-type={job.sourceType}
                  data-demo={String(Boolean(job.isDemoData))}
                  onClick={() => setSelectedJobId(job.id)}
                  hoverable
                  className={cn(
                    'flex cursor-pointer flex-col justify-between transition-all',
                    isSelected
                      ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]'
                      : 'hover:border-[var(--primary)]/50'
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base">{job.title}</CardTitle>
                          {job.isDemoData ? (
                            <Badge variant="info">Demo Data</Badge>
                          ) : job.sourceType === 'authorized_api' ? (
                            <Badge variant="success">Live Listing</Badge>
                          ) : (
                            <Badge variant="accent">Curated</Badge>
                          )}
                        </div>
                        <CardDescription className="mt-1">
                          {job.companyName} ·{' '}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {job.location}
                          </span>
                        </CardDescription>
                      </div>

                      {typeof job.compatibilityScore === 'number' ? (
                        <Badge
                          variant={
                            job.compatibilityScore >= 75
                              ? 'success'
                              : job.compatibilityScore >= 50
                                ? 'accent'
                                : 'outline'
                          }
                          className="shrink-0 font-mono"
                        >
                          <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                          {job.compatibilityScore}% Match
                        </Badge>
                      ) : null}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <Badge variant="outline" className="capitalize">
                        {job.opportunityType === 'full_time' ? 'Full-Time' : 'Internship'}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {job.workMode}
                      </Badge>
                      {compText ? <Badge variant="default">{compText}</Badge> : null}
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {job.description}
                    </p>

                    {job.matchedSkills?.length > 0 || job.missingSkills?.length > 0 ? (
                      <div className="space-y-1.5">
                        {job.matchedSkills?.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[11px] font-medium text-[var(--success-text)]">
                              Matched:
                            </span>
                            {job.matchedSkills.slice(0, 3).map((s) => (
                              <Badge key={s} variant="success">
                                {s}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                        {job.missingSkills?.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[11px] font-medium text-[var(--warning-text)]">
                              Gaps:
                            </span>
                            {job.missingSkills.slice(0, 3).map((s) => (
                              <Badge key={s} variant="warning">
                                {s}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3">
                      <Button
                        type="button"
                        variant={job.isSaved ? 'secondary' : 'outline'}
                        size="sm"
                        aria-label={
                          job.isSaved ? `Saved — unsave ${job.title}` : `Save ${job.title}`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          bookmarkMutation.mutate({ jobId: job.id, nextSaved: !job.isSaved });
                        }}
                      >
                        <Bookmark
                          className={`mr-1.5 h-3.5 w-3.5 ${job.isSaved ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        {job.isSaved ? 'Saved' : 'Save'}
                      </Button>

                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--primary)] px-3 py-1.5 text-xs font-medium text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
                      >
                        External Apply
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Right Split-Pane Inspector (Desktop) */}
          {selectedJob ? (
            <div className="hidden lg:sticky lg:top-20 lg:block lg:col-span-7">
              <Card className="shadow-[var(--shadow-card)]">
                <CardHeader className="border-b border-[var(--border-default)] pb-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedJob.isDemoData ? (
                          <Badge variant="info">Demo Data</Badge>
                        ) : selectedJob.sourceType === 'authorized_api' ? (
                          <Badge variant="success">Live Listing</Badge>
                        ) : (
                          <Badge variant="accent">Curated</Badge>
                        )}
                        <Badge variant="outline" className="capitalize">
                          {selectedJob.opportunityType === 'full_time' ? 'Full-Time' : 'Internship'}
                        </Badge>
                        <Badge variant="outline" className="capitalize">
                          {selectedJob.workMode}
                        </Badge>
                      </div>
                      <h2 className="mt-3 text-xl font-bold tracking-tight text-[var(--text-primary)]">
                        {selectedJob.title}
                      </h2>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {selectedJob.companyName} · {selectedJob.location}
                        {formatCompensation(selectedJob.compensation)
                          ? ` · ${formatCompensation(selectedJob.compensation)}`
                          : ''}
                      </p>
                    </div>

                    {typeof selectedJob.compatibilityScore === 'number' ? (
                      <div className="shrink-0 rounded-[12px] border border-[var(--border-default)] bg-[var(--accent-soft)] px-4 py-2.5 text-center">
                        <p className="font-mono text-2xl font-bold tabular-nums text-[var(--primary-text)]">
                          {selectedJob.compatibilityScore}%
                        </p>
                        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Role Match
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <a
                      href={selectedJob.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)]"
                    >
                      Apply on External Portal
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <Button
                      type="button"
                      variant={selectedJob.isSaved ? 'secondary' : 'outline'}
                      size="md"
                      onClick={() =>
                        bookmarkMutation.mutate({
                          jobId: selectedJob.id,
                          nextSaved: !selectedJob.isSaved,
                        })
                      }
                    >
                      <Bookmark
                        className={`mr-1.5 h-4 w-4 ${selectedJob.isSaved ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      {selectedJob.isSaved ? 'Bookmarked' : 'Bookmark Role'}
                      <span className="sr-only"> for selected listing</span>
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Opportunity Overview
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                      {selectedJob.description}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
                      <p className="text-xs font-semibold text-[var(--success-text)]">
                        Matched Skills ({selectedJob.matchedSkills?.length || 0})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(selectedJob.matchedSkills || []).length > 0 ? (
                          selectedJob.matchedSkills.map((s) => (
                            <Badge key={s} variant="success">
                              {s}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">
                            No direct skill overlaps recorded yet.
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
                      <p className="text-xs font-semibold text-[var(--warning-text)]">
                        Missing Skills ({selectedJob.missingSkills?.length || 0})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(selectedJob.missingSkills || []).length > 0 ? (
                          selectedJob.missingSkills.map((s) => (
                            <Badge key={s} variant="warning">
                              {s}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">
                            No major missing skill requirements flagged.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="hidden lg:sticky lg:top-20 lg:block lg:col-span-7">
              <EmptyState
                icon={Briefcase}
                title="Select an opportunity to inspect"
                description="Choose any listing card on the left to view the full role description, compensation summary, matched skills, and external application link."
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
