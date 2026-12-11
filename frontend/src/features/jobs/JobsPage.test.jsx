import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as jobsApi from './jobsApi.js';
import JobsPage from './JobsPage.jsx';

vi.mock('./jobsApi.js', () => ({
  fetchJobs: vi.fn(),
  fetchRecommendedJobs: vi.fn(),
  fetchSavedJobs: vi.fn(),
  fetchJobDetail: vi.fn(),
  saveJob: vi.fn(),
  unsaveJob: vi.fn(),
  syncLiveJobs: vi.fn(),
}));

function renderJobsPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <JobsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Jobs & Internship Matches UI (TASK-031)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays Demo Dataset notice, filters roles, and optimistically toggles Save bookmark', async () => {
    jobsApi.fetchRecommendedJobs.mockResolvedValue({
      isDemoDataset: true,
      feedMetadata: { notice: 'Demo Dataset Active — sample opportunities for preparation.' },
      jobs: [
        {
          id: 'job_1',
          title: 'Backend Engineering Intern (Demo)',
          companyName: 'Northstar Labs',
          opportunityType: 'internship',
          workMode: 'remote',
          location: 'Remote',
          isDemoData: true,
          isSaved: false,
          compatibilityScore: 86,
          matchedSkills: ['Node.js', 'MongoDB'],
          missingSkills: ['Docker'],
          description: 'Build RESTful services.',
          applyUrl: 'https://example.org/jobs/1',
        },
      ],
    });
    jobsApi.saveJob.mockResolvedValue({ jobId: 'job_1', saved: true });
    jobsApi.fetchSavedJobs.mockResolvedValue([]);

    renderJobsPage();

    expect(await screen.findByText(/Demo Dataset Notice:/i)).toBeInTheDocument();
    expect(screen.getByText('Backend Engineering Intern (Demo)')).toBeInTheDocument();
    expect(screen.getByText('86% Match')).toBeInTheDocument();
    expect(screen.getByText('Docker')).toBeInTheDocument();

    // Filter triggers new API call with workMode=remote & opportunityType=internship
    fireEvent.change(screen.getByLabelText(/Opportunity Type/i), {
      target: { value: 'internship' },
    });
    fireEvent.change(screen.getByLabelText(/Work Mode/i), {
      target: { value: 'remote' },
    });

    await waitFor(() => {
      expect(jobsApi.fetchRecommendedJobs).toHaveBeenCalledWith(
        expect.objectContaining({ opportunityType: 'internship', workMode: 'remote' })
      );
    });

    // Optimistic bookmark toggle updates button label immediately to Saved
    const saveBtn = await screen.findByRole('button', {
      name: /Save Backend Engineering Intern/i,
    });
    fireEvent.click(saveBtn);

    expect(
      await screen.findByRole('button', { name: /Unsave Backend Engineering Intern/i })
    ).toBeInTheDocument();
    expect(jobsApi.saveJob).toHaveBeenCalledWith('job_1');
  });

  it('distinguishes Live Listing cards from Demo Data when live JSearch feed is active', async () => {
    jobsApi.fetchRecommendedJobs.mockResolvedValue({
      isDemoDataset: true,
      hasLiveListings: true,
      feedMetadata: { provider: 'jsearch', isDemoMode: false },
      jobs: [
        {
          id: 'job_live_1',
          sourceType: 'authorized_api',
          isDemoData: false,
          title: 'Software Developer Intern',
          companyName: 'Bengaluru Cloud Works',
          opportunityType: 'internship',
          workMode: 'hybrid',
          location: 'Bengaluru, IN',
          isSaved: false,
          compatibilityScore: 91,
          description: 'Node.js and React internship.',
          applyUrl: 'https://employer.example.com/apply/1',
        },
        {
          id: 'job_demo_1',
          sourceType: 'demo_dataset',
          isDemoData: true,
          title: 'Sample Intern (Demo)',
          companyName: 'Demo Labs',
          opportunityType: 'internship',
          workMode: 'remote',
          location: 'Remote',
          isSaved: false,
          description: 'Sample entry.',
          applyUrl: 'https://example.org/demo/1',
        },
      ],
    });

    renderJobsPage();

    expect(await screen.findByText(/Live Job Feed Active \(jsearch\):/i)).toBeInTheDocument();
    expect(screen.getAllByText('Live Listing').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Demo Data').length).toBeGreaterThanOrEqual(2);
  });
});
