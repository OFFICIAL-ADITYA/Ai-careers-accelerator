import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as adminApi from './adminApi.js';
import AdminDashboardPage from './AdminDashboardPage.jsx';

vi.mock('./adminApi.js', () => ({
  fetchAdminAnalytics: vi.fn(),
  fetchAdminUsers: vi.fn(),
  updateAdminUser: vi.fn(),
  fetchAdminFeedback: vi.fn(),
  updateAdminFeedback: vi.fn(),
  fetchAdminAuditLogs: vi.fn(),
}));

describe('Admin Console UI (TASK-046)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders platform analytics, AI spend telemetry, and audited user moderation', async () => {
    adminApi.fetchAdminAnalytics.mockResolvedValue({
      totals: { users: 42, resumes: 18, interviews: 10, openFeedback: 2 },
      aiUsage: {
        totalCalls: 25,
        byFeature: [{ feature: 'resume_suggestions', calls: 15, totalTokens: 4200, errors: 0 }],
      },
    });
    adminApi.fetchAdminUsers.mockResolvedValue([
      {
        id: 'u9',
        fullName: 'Sample User',
        email: 'sample@example.com',
        role: 'user',
        accountStatus: 'active',
      },
    ]);
    adminApi.updateAdminUser.mockResolvedValue({ user: { id: 'u9', accountStatus: 'suspended' } });
    adminApi.fetchAdminAuditLogs.mockResolvedValue([
      {
        id: 'log1',
        action: 'ADMIN_USER_UPDATE',
        targetType: 'User',
        actorEmail: 'admin@example.com',
        reason: 'Moderation check',
      },
    ]);

    render(
      <Provider store={createAppStore()}>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter>
            <AdminDashboardPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('resume_suggestions')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Users$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Suspend/i }));

    await waitFor(() => {
      expect(adminApi.updateAdminUser).toHaveBeenCalledWith(
        'u9',
        expect.objectContaining({ accountStatus: 'suspended', reason: expect.any(String) })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Audit Logs/i }));
    expect(await screen.findByText(/ADMIN_USER_UPDATE/i)).toBeInTheDocument();
  });
});
