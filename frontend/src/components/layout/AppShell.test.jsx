import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import { AppShell } from './AppShell.jsx';

function renderAppShell(theme = 'light') {
  document.documentElement.classList.remove('dark');
  const store = createAppStore({
    auth: {
      accessToken: 'token',
      isAuthenticated: true,
      isBootstrapping: false,
      user: {
        id: 'u1',
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'user',
        isEmailVerified: true,
        onboardingCompleted: true,
      },
    },
    ui: {
      theme,
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      aiDrawerOpen: false,
    },
  });
  const queryClient = createAppQueryClient();

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<h1>Dashboard Content</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('AppShell, Sidebar & TopNavbar Accessibility (TASK-007)', () => {
  it('renders skip-to-content link, navigation sections, and toggles dark theme', () => {
    renderAppShell('light');

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content'
    );
    expect(screen.getByText('Analyze & Match')).toBeInTheDocument();
    expect(screen.queryByText('Administration')).not.toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: 'Switch to dark theme' });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('opens mobile drawer and closes on Escape key', () => {
    renderAppShell('light');

    const openMenuBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(openMenuBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
