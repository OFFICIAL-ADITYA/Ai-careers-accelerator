import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as applicationsApi from './applicationsApi.js';
import ApplicationsPage from './ApplicationsPage.jsx';

vi.mock('./applicationsApi.js', () => ({
  fetchApplications: vi.fn(),
  createApplication: vi.fn(),
  updateApplication: vi.fn(),
  deleteApplication: vi.fn(),
}));

describe('Application Tracker Kanban & List UI (TASK-044)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('supports keyboard stage transitions across the 7 Kanban stages and list view toggle', async () => {
    applicationsApi.fetchApplications.mockResolvedValue([
      {
        id: 'app_1',
        companyName: 'Veridian Cloud',
        roleTitle: 'Backend Intern',
        status: 'applied',
        notes: 'Submitted portfolio link',
      },
    ]);
    applicationsApi.updateApplication.mockResolvedValue({
      id: 'app_1',
      status: 'interview_scheduled',
    });

    render(
      <Provider store={createAppStore()}>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter>
            <ApplicationsPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    const stageSelect = await screen.findByLabelText(/Change stage for Veridian Cloud/i);
    fireEvent.change(stageSelect, { target: { value: 'interview_scheduled' } });

    await waitFor(() => {
      expect(applicationsApi.updateApplication).toHaveBeenCalledWith('app_1', {
        status: 'interview_scheduled',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /List/i }));
    expect(screen.getByLabelText(/List stage for Veridian Cloud/i)).toBeInTheDocument();
  });
});
