import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as chatApi from './chatApi.js';
import ChatPage from './ChatPage.jsx';

vi.mock('./chatApi.js', () => ({
  fetchConversations: vi.fn(),
  createConversation: vi.fn(),
  fetchConversationMessages: vi.fn(),
  sendChatMessage: vi.fn(),
}));

describe('AI Career Assistant UI (TASK-045)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays consent badge, context modules, and sends messages', async () => {
    chatApi.fetchConversations.mockResolvedValue([{ id: 'c1', title: 'Prep Chat' }]);
    chatApi.fetchConversationMessages.mockResolvedValue({
      conversation: { id: 'c1', title: 'Prep Chat' },
      aiPersonalizationConsent: true,
      messages: [
        {
          id: 'm1',
          sender: 'assistant',
          content: 'Focus on Docker first to lift your Backend match.',
          contextModulesUsed: ['skill_gaps'],
        },
      ],
    });
    chatApi.sendChatMessage.mockResolvedValue({});

    render(
      <Provider store={createAppStore()}>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter>
            <ChatPage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );

    expect(await screen.findByText(/Personalized Context Active \(No PII\)/i)).toBeInTheDocument();
    expect(screen.getByText(/context: skill_gaps/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Ask career assistant/i), {
      target: { value: 'What next?' },
    });
    fireEvent.click(
      screen
        .getByLabelText(/Ask career assistant/i)
        .closest('form')
        .querySelector('button[type="submit"]')
    );

    await waitFor(() => {
      expect(chatApi.sendChatMessage).toHaveBeenCalledWith('c1', 'What next?');
    });
  });
});
