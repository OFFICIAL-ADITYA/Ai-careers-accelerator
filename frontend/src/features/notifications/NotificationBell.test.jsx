import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as notificationsApi from './notificationsApi.js';
import { NotificationBell } from './NotificationBell.jsx';
import { NotificationsPage } from './NotificationsPage.jsx';

vi.mock('./notificationsApi.js', () => ({
  fetchNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
}));

describe('NotificationBell & NotificationsPage (TASK-009 / AC-030)', () => {
  let serverItems;

  beforeEach(() => {
    serverItems = [
      {
        _id: 'n1',
        type: 'analysis_ready',
        title: 'ATS Report Ready',
        message: 'Your resume v2 ATS score is 78/100.',
        actionUrl: '/resumes',
        isRead: false,
        createdAt: '2026-12-09T10:00:00.000Z',
      },
      {
        _id: 'n2',
        type: 'roadmap_ready',
        title: '60-Day Roadmap Ready',
        message: 'Weekly Backend Developer milestones generated.',
        actionUrl: '/roadmap',
        isRead: false,
        createdAt: '2026-12-09T09:00:00.000Z',
      },
    ];

    notificationsApi.fetchNotifications.mockImplementation(async ({ unreadOnly = false } = {}) => {
      const filtered = unreadOnly ? serverItems.filter((item) => !item.isRead) : serverItems;
      return {
        items: filtered,
        unreadCount: serverItems.filter((item) => !item.isRead).length,
        pagination: { page: 1, totalPages: 1, hasNextPage: false },
      };
    });

    notificationsApi.markNotificationRead.mockImplementation(async (id) => {
      serverItems = serverItems.map((item) => (item._id === id ? { ...item, isRead: true } : item));
      return { _id: id, isRead: true };
    });
  });

  it('displays unread badge and decrements it when marking a notification read', async () => {
    const store = createAppStore();
    const queryClient = createAppQueryClient();

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <div>
              <NotificationBell enabled />
              <NotificationsPage />
            </div>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    const badge = await screen.findByTestId('notification-unread-badge');
    expect(badge).toHaveTextContent('2');

    const markButtons = await screen.findAllByRole('button', { name: /Mark read/i });
    expect(markButtons).toHaveLength(2);

    fireEvent.click(markButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent('1');
    });
  });
});
