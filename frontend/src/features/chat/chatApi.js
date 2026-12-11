import { aiRequestConfig, apiClient } from '../../lib/axios.js';

export async function fetchConversations() {
  const response = await apiClient.get('/chat/conversations');
  return response.data?.data?.conversations || [];
}

export async function createConversation(title) {
  const response = await apiClient.post('/chat/conversations', { title });
  return response.data?.data?.conversation;
}

export async function fetchConversationMessages(conversationId) {
  const response = await apiClient.get(`/chat/conversations/${conversationId}/messages`);
  return response.data?.data;
}

export async function sendChatMessage(conversationId, content) {
  const response = await apiClient.post(
    `/chat/conversations/${conversationId}/messages`,
    { content },
    aiRequestConfig
  );
  return response.data?.data;
}
