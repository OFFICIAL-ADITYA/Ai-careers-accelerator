import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, MessageSquarePlus, Send, ShieldCheck, User } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import {
  createConversation,
  fetchConversationMessages,
  fetchConversations,
  sendChatMessage,
} from './chatApi.js';

export default function ChatPage() {
  const queryClient = useQueryClient();
  const [explicitConvId, setExplicitConvId] = useState(null);
  const [promptInput, setPromptInput] = useState('');

  const convsQuery = useQuery({
    queryKey: ['chat-conversations'],
    queryFn: fetchConversations,
  });

  const conversations = convsQuery.data || [];
  const activeConvId = explicitConvId || conversations[0]?.id || null;

  const messagesQuery = useQuery({
    queryKey: ['chat-messages', activeConvId],
    queryFn: () => fetchConversationMessages(activeConvId),
    enabled: Boolean(activeConvId),
  });

  const newConvMutation = useMutation({
    mutationFn: (title) => createConversation(title),
    onSuccess: (conv) => {
      if (conv?.id) setExplicitConvId(conv.id);
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: ({ conversationId, content }) => sendChatMessage(conversationId, content),
    onSuccess: () => {
      setPromptInput('');
      queryClient.invalidateQueries({ queryKey: ['chat-messages', activeConvId] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
    },
  });

  const msgData = messagesQuery.data;
  const messages = msgData?.messages || [];

  async function handleSend(event) {
    event.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed) return;

    let targetId = activeConvId;
    if (!targetId) {
      const created = await newConvMutation.mutateAsync(trimmed.slice(0, 50));
      targetId = created?.id;
    }
    if (targetId) {
      sendMutation.mutate({ conversationId: targetId, content: trimmed });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            AI Career Assistant
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Context-aware coaching grounded in your verified profile metrics when AI personalization
            consent is enabled.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => newConvMutation.mutate('Career Coaching Thread')}
        >
          <MessageSquarePlus className="mr-2 h-4 w-4" aria-hidden="true" />
          New Thread
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Conversations ({conversations.length})
          </h2>
          {convsQuery.isLoading ? (
            <SkeletonCard lines={3} />
          ) : conversations.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Send your first prompt to start a coaching thread.
            </p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setExplicitConvId(c.id)}
                className={`w-full rounded-[10px] border p-3 text-left text-sm transition-colors ${
                  activeConvId === c.id
                    ? 'border-[var(--primary)] bg-[var(--accent-soft)] font-medium text-[var(--primary-text)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {c.title}
              </button>
            ))
          )}
        </div>

        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[var(--border-default)]">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Coaching Thread
            </CardTitle>
            {msgData ? (
              <Badge variant={msgData.aiPersonalizationConsent ? 'success' : 'outline'}>
                <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                {msgData.aiPersonalizationConsent
                  ? 'Personalized Context Active (No PII)'
                  : 'Minimal Context Mode (Consent Off)'}
              </Badge>
            ) : null}
          </CardHeader>

          <CardContent className="flex h-[460px] flex-col justify-between p-4">
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <EmptyState
                  icon={Bot}
                  title="Ask CareerPilot AI"
                  description="Ask about closing skill gaps, improving ATS phrasing, or prioritizing weak assessment topics."
                />
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-sm ${
                        m.sender === 'user'
                          ? 'bg-[var(--primary)] text-white'
                          : 'border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] opacity-80">
                        {m.sender === 'user' ? (
                          <User className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Bot className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span className="uppercase">{m.sender}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{m.content}</p>
                      {m.contextModulesUsed?.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {m.contextModulesUsed.map((mod) => (
                            <Badge key={mod} variant="accent">
                              context: {mod}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="mt-4 flex gap-2 border-t border-[var(--border-default)] pt-3"
            >
              <Input
                aria-label="Ask career assistant"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask how to improve your readiness score or tackle missing skills..."
              />
              <Button
                type="submit"
                aria-label="Send message"
                disabled={!promptInput.trim() || sendMutation.isPending}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
