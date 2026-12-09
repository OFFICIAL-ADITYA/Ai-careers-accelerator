import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as readinessApi from './readinessApi.js';
import DashboardPage from './DashboardPage.jsx';
import ReadinessPage from './ReadinessPage.jsx';

vi.mock('./readinessApi.js', () => ({
  fetchCareerReadiness: vi.fn(),
  fetchReadinessHistory: vi.fn(),
  recalculateCareerReadiness: vi.fn(),
  fetchDashboardOverview: vi.fn(),
}));

describe('Career Readiness Score & Dashboard UI (TASK-042, TASK-043)', () => {
  const sampleReadiness = {
    readinessScore: 72.8,
    readinessStatus: 'provisional',
    evaluatedWeightSum: 0.9,
    disclaimer: 'Measures career preparation progress — not probability of getting hired.',
    pillars: {
      ats: { score: 74, weight: 0.25, evaluated: true },
      skillCompatibility: { score: 62, weight: 0.3, evaluated: true },
      assessment: { score: 85, weight: 0.2, evaluated: true },
      interview: { score: 76, weight: 0.15, evaluated: true },
      portfolio: { score: null, weight: 0.1, evaluated: false },
    },
    nextBestActions: [
      {
        id: 'a1',
        title: 'Improve Resume ATS Alignment',
        reason: 'Target 80+ score.',
        actionPath: '/resumes',
        priority: 'high',
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays explicit Not Evaluated badge for unevaluated Portfolio pillar (AC-025)', async () => {
    readinessApi.fetchCareerReadiness.mockResolvedValue(sampleReadiness);
    readinessApi.fetchReadinessHistory.mockResolvedValue([
      { readinessScore: 68, recordedAt: '2026-12-01T10:00:00Z' },
      { readinessScore: 72.8, recordedAt: '2026-12-09T10:00:00Z' },
    ]);

    render(
      <Provider store={createAppStore()}>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter>
            <ReadinessPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    expect(await screen.findByText('Provisional Readiness')).toBeInTheDocument();
    expect(screen.getByText('Not Evaluated')).toBeInTheDocument();
    expect(screen.getByText('74 / 100')).toBeInTheDocument();
    expect(screen.getByText(/not probability of getting hired/i)).toBeInTheDocument();
  });

  it('renders Dashboard KPIs, Next Best Actions, matched jobs & learning progress (AC-029)', async () => {
    readinessApi.fetchDashboardOverview.mockResolvedValue({
      targetRole: { id: 'r1', title: 'Backend Developer' },
      readiness: sampleReadiness,
      readinessHistory: [],
      kpis: {
        estimatedAtsScore: 74,
        skillCompatibilityPercent: 62,
        latestAssessmentScore: 85,
        latestInterviewScore: 76,
        totalApplications: 3,
      },
      learningProgress: {
        durationDays: 30,
        totalTasksCount: 20,
        completedTasksCount: 5,
        percentComplete: 25,
      },
      matchedJobs: [
        {
          id: 'j1',
          title: 'Backend Engineering Intern (Demo)',
          companyName: 'Northstar Labs',
          workMode: 'remote',
          compatibilityScore: 84,
        },
      ],
      recentActivity: [
        {
          id: 'n1',
          title: 'Resume ATS analysis ready',
          message: 'Scored 74/100',
          actionUrl: '/resumes',
        },
      ],
    });

    render(
      <Provider store={createAppStore()}>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter>
            <DashboardPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    expect(await screen.findByText('Backend Developer')).toBeInTheDocument();
    expect(screen.getByText(/Tracked Applications: 3/i)).toBeInTheDocument();
    expect(screen.getByText('Backend Engineering Intern (Demo)')).toBeInTheDocument();
    expect(screen.getByText('5/20 (25%)')).toBeInTheDocument();
  });
});
