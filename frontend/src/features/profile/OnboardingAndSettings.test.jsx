import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as onboardingApi from '../onboarding/onboardingApi.js';
import { OnboardingPage } from '../onboarding/OnboardingPage.jsx';
import * as profileApi from './profileApi.js';
import { ProfileSettingsPage } from './ProfileSettingsPage.jsx';

vi.mock('../onboarding/onboardingApi.js', () => ({
  fetchCareerRoles: vi.fn(),
  submitOnboarding: vi.fn(),
}));

vi.mock('./profileApi.js', () => ({
  fetchMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  exportMyData: vi.fn(),
  deleteMyAccount: vi.fn(),
}));

describe('Onboarding & Profile Settings UI (TASK-018)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboardingApi.fetchCareerRoles.mockResolvedValue([
      {
        _id: 'role_backend',
        slug: 'backend-developer',
        title: 'Backend Developer',
        description: 'APIs and databases',
      },
    ]);
  });

  it('completes 3-step onboarding and updates Redux onboardingCompleted state', async () => {
    onboardingApi.submitOnboarding.mockResolvedValueOnce({
      profile: { onboardingCompleted: true },
    });

    const store = createAppStore({
      auth: {
        accessToken: 'tok',
        isAuthenticated: true,
        isBootstrapping: false,
        user: {
          id: 'u1',
          fullName: 'Aarav',
          email: 'aarav@example.com',
          role: 'user',
          isEmailVerified: true,
          onboardingCompleted: false,
          careerProfileType: 'student',
        },
      },
    });
    const queryClient = createAppQueryClient();

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/onboarding']}>
            <Routes>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<h1>Dashboard Reached</h1>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    const roleButton = await screen.findByRole('button', { name: /Backend Developer/i });
    fireEvent.click(roleButton);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));

    expect(await screen.findByText('Dashboard Reached')).toBeInTheDocument();
    expect(store.getState().auth.user.onboardingCompleted).toBe(true);
  });

  it('confirms account deletion via modal and clears auth state', async () => {
    profileApi.fetchMyProfile.mockResolvedValueOnce({
      user: { id: 'u1', fullName: 'Aarav', email: 'aarav@example.com', role: 'user' },
      profile: {
        careerProfileType: 'student',
        primaryTargetRoleId: 'role_backend',
        weeklyLearningHours: 10,
        aiPersonalizationConsent: true,
      },
    });
    profileApi.deleteMyAccount.mockResolvedValueOnce({ success: true });

    const store = createAppStore({
      auth: {
        accessToken: 'tok',
        isAuthenticated: true,
        isBootstrapping: false,
        user: { id: 'u1', fullName: 'Aarav', email: 'aarav@example.com', role: 'user' },
      },
    });
    const queryClient = createAppQueryClient();

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/settings']}>
            <Routes>
              <Route path="/settings" element={<ProfileSettingsPage />} />
              <Route path="/" element={<h1>Home Landing</h1>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    const deleteTrigger = await screen.findByRole('button', { name: 'Delete Account' });
    fireEvent.click(deleteTrigger);

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'Password!123' },
    });
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), {
      target: { value: 'DELETE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Permanently Delete' }));

    await waitFor(() => {
      expect(profileApi.deleteMyAccount).toHaveBeenCalledWith({
        password: 'Password!123',
        confirmation: 'DELETE',
      });
    });
    expect(await screen.findByText('Home Landing')).toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });
});
