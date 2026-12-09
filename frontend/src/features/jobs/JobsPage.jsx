import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Briefcase, ExternalLink, Info, MapPin, Search, Sparkles } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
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
import { fetchJobs, fetchRecommendedJobs, fetchSavedJobs, saveJob, unsaveJob } from './jobsApi.js';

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
  const [activeTab, setActiveTab] = useState('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [opportunityType, setOpportunityType] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  const queryParams = {
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    ...(opportunityType ? { opportunityType } : {}),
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
  });

  const activeQuery =
    activeTab === 'recommended'
      ? recommendedQuery
      : activeTab === 'all'
        ? allJobsQuery
        : savedQuery;

  const jobs = activeTab === 'saved' ? savedQuery.data || [] : activeQuery.data?.jobs || [];
  const isDemoDataset =
    activeTab === 'saved'
      ? jobs.some((j) => j.isDemoData)
      : Boolean(activeQuery.data?.isDemoDataset);
  const feedNotice =
    activeQuery.data?.feedMetadata?.notice ||
    'Demo Dataset Active — curated sample opportunities for preparation only.';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Internships & Job Matches
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Ranked opportunities matched deterministically via canonical skill overlap and semantic
            alignment.
          </p>
        </div>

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
              className={`rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isDemoDataset ? (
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
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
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
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => {
            const compText = formatCompensation(job.compensation);
            return (
              <Card key={job.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">{job.title}</CardTitle>
                        {job.isDemoData ? <Badge variant="info">Demo Data</Badge> : null}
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
                      >
                        <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                        {job.compatibilityScore}% Match
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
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
                          {job.matchedSkills.slice(0, 4).map((s) => (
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
                          {job.missingSkills.slice(0, 4).map((s) => (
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
                      aria-label={job.isSaved ? `Unsave ${job.title}` : `Save ${job.title}`}
                      onClick={() =>
                        bookmarkMutation.mutate({ jobId: job.id, nextSaved: !job.isSaved })
                      }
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
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--primary-hover)]"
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
      )}
    </div>
  );
}
