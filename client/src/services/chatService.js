import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { normalizeSpec } from '../utils/spec';

// Each Project owns exactly one chat.
const normMessage = (m) => ({
  id: m.id || m._id,
  role: m.role,
  content: m.content ?? m.text ?? '',
  createdAt: m.createdAt || m.timestamp || new Date().toISOString(),
  status: m.status || 'sent',
  isMock: !!m.isMock,
});

const normProject = (c) => ({
  id: c.id || c._id || c.projectId,
  title: c.title || c.name || 'Untitled build',
  updatedAt: c.updatedAt || c.createdAt,
  projectId: c.projectId || c.id || c._id || null,
  isMock: !!c.isMock,
});

export const chatService = {
  async listProjects() {
    const { data } = await api.get(ENDPOINTS.chat.conversations);
    return (data.conversations || data.projects || data).map(normProject);
  },

  async getProjectChat(id) {
    const { data } = await api.get(ENDPOINTS.chat.conversation(id));
    return {
      conversation: normProject(data.conversation || data),
      messages: (data.messages || data.conversation?.messages || []).map(normMessage),
      specification: normalizeSpec(data.specification),
      job: data.job || null,
    };
  },

  async sendMessage({ projectId, content }) {
    const { data } = await api.post(ENDPOINTS.chat.sendMessage, { projectId, content });
    return {
      conversation: normProject(data.conversation || data.project),
      assistantMessage: normMessage(data.assistantMessage || data.message),
      specification: normalizeSpec(data.specification),
    };
  },

  async regenerateResponse({ projectId, messageId }) {
    const { data } = await api.post(ENDPOINTS.chat.regenerate, { projectId, messageId });
    return {
      assistantMessage: normMessage(data.assistantMessage || data.message),
      specification: normalizeSpec(data.specification),
    };
  },

  async saveSpecification({ projectId, specification }) {
    const { data } = await api.put(ENDPOINTS.chat.specification(projectId), { specification });
    return normalizeSpec(data?.specification) || specification;
  },

  async deleteProjectChat(id) {
    await api.delete(ENDPOINTS.chat.conversation(id));
  },
};
