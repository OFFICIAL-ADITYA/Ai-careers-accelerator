import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as onboardingApi from '../features/onboarding/onboardingApi.js';
import { createAppQueryClient } from './queryClient.js';
import { AppRoutes } from './router.jsx';
import { createAppStore } from './store.js';

vi.spyOn(onboardingApi, 'fetchCareerRoles').mockResolvedValue([
  { _id: 'role1', slug: 'backend-developer', title: 'Backend Developer', description: 'APIs' },
]);

function renderWithRoute(initialEntry, authState) {
  const store = createAppStore(
    authState
      ? {
          auth: {
            accessToken: 'test-token',
            isAuthenticated: true,
            isBootstrapping: false,
            ...authState,
          },
        }
      : undefined
  );
  const queryClient = createAppQueryClient();

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Router & Protected Route Guards (TASK-008)', () => {
  it('redirects unauthenticated visits to /dashboard to /login', async () => {
    renderWithRoute('/dashboard');
    expect(
      await screen.findByText('Sign in to NextOfSkill', {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('blocks non-admin user from /admin with 403 Access Denied', async () => {
    renderWithRoute('/admin', {
      user: {
        id: 'u1',
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'user',
        isEmailVerified: true,
        onboardingCompleted: true,
      },
    });

    expect(await screen.findByRole('heading', { name: '403 — Access Denied' })).toBeInTheDocument();
  });

  it('allows admin user to access /admin console and displays Administration sidebar links', async () => {
    renderWithRoute('/admin', {
      user: {
        id: 'a1',
        fullName: 'Priya Ops',
        email: 'priya@example.com',
        role: 'admin',
        isEmailVerified: true,
        onboardingCompleted: true,
      },
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Admin Console' })
    ).toBeInTheDocument();
    expect(screen.getByText('Administration')).toBeInTheDocument();
  });

  it('redirects verified user with incomplete onboarding to /onboarding', async () => {
    renderWithRoute('/dashboard', {
      user: {
        id: 'u2',
        fullName: 'Maya',
        email: 'maya@example.com',
        role: 'user',
        isEmailVerified: true,
        onboardingCompleted: false,
      },
    });

    expect(await screen.findByText('Choose your target career role')).toBeInTheDocument();
  });
});
