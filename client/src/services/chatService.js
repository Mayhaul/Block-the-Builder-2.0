import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { normalizeSpec } from '../utils/spec';
import { normalizeJob } from './generationService';

const normMessage = (m) => m ? ({
  id: m.id || m._id,
  role: m.role,
  content: m.content ?? m.text ?? '',
  createdAt: m.createdAt || m.timestamp || new Date().toISOString(),
  status: m.status || 'sent',
  isMock: !!m.isMock,
}) : null;

const normProject = (p) => ({
  id: p.id || p._id || p.projectId,
  title: p.title || p.name || 'Untitled build',
  name: p.name || p.title || 'Untitled build',
  updatedAt: p.updatedAt || p.createdAt,
  projectId: p.projectId || p.id || p._id || null,
  isMock: !!p.isMock,
});

export const chatService = {
  // Dashboard uses this name; both methods return the same project-backed conversations.
  async listConversations() {
    return this.listProjects();
  },

  async listProjects() {
    const { data } = await api.get(ENDPOINTS.chat.conversations);
    return (data.conversations || data.projects || []).map(normProject);
  },

  async getProjectChat(projectId) {
    const { data } = await api.get(ENDPOINTS.chat.conversation(projectId));
    const project = data.conversation || data.project || data;
    return {
      conversation: normProject(project),
      messages: (data.messages || []).map(normMessage),
      specification: normalizeSpec(data.specification),
      job: data.job ? normalizeJob(data.job) : null,
    };
  },

  async sendMessage({ projectId, content }) {
    const { data } = await api.post(ENDPOINTS.chat.sendMessage, { projectId, content });
    return {
      conversation: normProject(data.conversation || data.project),
      userMessage: normMessage(data.userMessage),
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

  async deleteProjectChat(projectId) {
    await api.delete(ENDPOINTS.chat.conversation(projectId));
  },
};
