import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as onboardingApi from '../onboarding/onboardingApi.js';
import * as roadmapsApi from './roadmapsApi.js';
import RoadmapPage from './RoadmapPage.jsx';

vi.mock('../onboarding/onboardingApi.js', () => ({
  fetchCareerRoles: vi.fn(),
}));

vi.mock('./roadmapsApi.js', () => ({
  generateRoadmap: vi.fn(),
  fetchActiveRoadmap: vi.fn(),
  toggleRoadmapTask: vi.fn(),
  recalibrateRoadmap: vi.fn(),
}));

function renderRoadmapPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RoadmapPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Learning Roadmap Timeline & Optimistic Task UI (TASK-040)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboardingApi.fetchCareerRoles.mockResolvedValue([
      { _id: 'role_be', title: 'Backend Developer' },
    ]);
  });

  it('toggles daily task optimistically and rolls back checkbox on API error', async () => {
    roadmapsApi.fetchActiveRoadmap.mockResolvedValue({
      roadmap: {
        id: 'rm_1',
        careerRole: { id: 'role_be', title: 'Backend Developer' },
        durationDays: 30,
        weeklyHoursBudget: 10,
        status: 'active',
        totalTasksCount: 2,
        completedTasksCount: 0,
        milestones: [
          {
            weekNumber: 1,
            title: 'Week 1: Docker Foundations',
            focusSkills: ['Docker'],
            projectBrief: 'Containerize Express service',
            resources: [
              {
                title: 'Docker Docs',
                provider: 'docs.docker.com',
                searchQueryOrVerifiedUrl: 'https://docs.docker.com/get-started/',
              },
            ],
          },
        ],
      },
      tasks: [
        {
          id: 'task_1',
          weekNumber: 1,
          dayNumber: 1,
          taskTitle: 'Write clean Dockerfile',
          taskType: 'study',
          isCompleted: false,
        },
      ],
    });

    roadmapsApi.toggleRoadmapTask.mockRejectedValueOnce(new Error('Network offline'));

    renderRoadmapPage();

    const checkbox = await screen.findByRole('checkbox', {
      name: /Day 1: Write clean Dockerfile/i,
    });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(checkbox);

    // Rolls back to unchecked and surfaces alert when API fails
    expect(await screen.findByRole('alert')).toHaveTextContent(/reverted/i);
    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: /Day 1: Write clean Dockerfile/i })
      ).toHaveAttribute('aria-checked', 'false');
    });
  });
});
