import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { normalizeSpec } from '../utils/spec';

// Project._id is the conversation ID throughout the app.
const normMessage = (m) => ({
  id: m.id || m._id,
  role: m.role,
  content: m.content ?? m.text ?? '',
  createdAt: m.createdAt || m.timestamp || new Date().toISOString(),
  status: m.status || 'sent',
  isMock: !!m.isMock,
});

const normConversation = (c) => ({
  id: c.id || c._id || c.projectId,
  title: c.title || c.name || 'Untitled build',
  updatedAt: c.updatedAt || c.createdAt,
  projectId: c.projectId || c.id || c._id || null,
  isMock: !!c.isMock,
});

export const chatService = {
  async listConversations() {
    const { data } = await api.get(ENDPOINTS.chat.conversations);
    return (data.conversations || data).map(normConversation);
  },

  async getConversation(id) {
    const { data } = await api.get(ENDPOINTS.chat.conversation(id));
    return {
      conversation: normConversation(data.conversation || data),
      messages: (data.messages || data.conversation?.messages || []).map(normMessage),
      specification: normalizeSpec(data.specification),
      job: data.job || null,
    };
  },

  async sendMessage({ conversationId, content }) {
    const { data } = await api.post(ENDPOINTS.chat.sendMessage, { conversationId, content });
    return {
      conversation: normConversation(data.conversation),
      assistantMessage: normMessage(data.assistantMessage || data.message),
      specification: normalizeSpec(data.specification),
    };
  },

  async regenerateResponse({ conversationId, messageId }) {
    const { data } = await api.post(ENDPOINTS.chat.regenerate, { conversationId, messageId });
    return {
      assistantMessage: normMessage(data.assistantMessage || data.message),
      specification: normalizeSpec(data.specification),
    };
  },

  async saveSpecification({ conversationId, specification }) {
    const { data } = await api.put(ENDPOINTS.chat.specification(conversationId), { specification });
    return normalizeSpec(data?.specification) || specification;
  },

  async deleteConversation(id) {
    await api.delete(ENDPOINTS.chat.conversation(id));
  },
};
