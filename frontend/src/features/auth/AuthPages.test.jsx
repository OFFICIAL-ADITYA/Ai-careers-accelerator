import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as authApi from './authApi.js';
import { LoginPage } from './LoginPage.jsx';
import { RegisterPage } from './RegisterPage.jsx';

vi.mock('./authApi.js', async () => {
  const actual = await vi.importActual('./authApi.js');
  return {
    ...actual,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
    resendVerificationEmail: vi.fn(),
  };
});

function renderAuthRoute(initialPath) {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<h1>Verify Email Screen</h1>} />
            <Route path="/dashboard" element={<h1>Dashboard Screen</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
  return { store };
}

describe('Auth Pages Validation & Flows (TASK-018)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows inline Zod validation errors on invalid login submission', async () => {
    renderAuthRoute('/login');

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(await screen.findByText('Password is required')).toBeInTheDocument();
    expect(authApi.loginUser).not.toHaveBeenCalled();
  });

  it('offers resend verification button when backend returns EMAIL_NOT_VERIFIED', async () => {
    authApi.loginUser.mockRejectedValueOnce({
      response: {
        data: {
          error: {
            code: 'EMAIL_NOT_VERIFIED',
            message: 'Please verify your email address before signing in',
          },
        },
      },
    });
    authApi.resendVerificationEmail.mockResolvedValueOnce({ success: true });

    renderAuthRoute('/login');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'aarav@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password!123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    const resendBtn = await screen.findByRole('button', { name: 'Resend verification email' });
    fireEvent.click(resendBtn);

    await waitFor(() => {
      expect(authApi.resendVerificationEmail).toHaveBeenCalledWith('aarav@example.com');
    });
  });

  it('submits valid registration and navigates to /verify-email', async () => {
    authApi.registerUser.mockResolvedValueOnce({ success: true });

    renderAuthRoute('/register');

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Aarav Sharma' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'aarav@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password!123' } });
    fireEvent.click(screen.getByRole('button', { name: /Job Seeker/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Verify Email Screen')).toBeInTheDocument();
    expect(authApi.registerUser).toHaveBeenCalledWith({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password!123',
      careerProfileType: 'job_seeker',
    });
  });
});
