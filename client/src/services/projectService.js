import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { BackendNotConnectedError } from './api';
import { normalizeSpec } from '../utils/spec';

// Expected (PLACEHOLDER) contract:
//   list   -> { projects: [...] }
//   detail -> { project }
//   project: { id, name, status: draft|processing|completed|failed, createdAt, thumbnailUrl?,
//              specification?, conversationId?, downloadUrl? | file: { url, name, size } }

const STATUS = { queued: 'processing', pending: 'processing', running: 'processing', done: 'completed', complete: 'completed', error: 'failed' };

export const normalizeProject = (p) => {
  const spec = normalizeSpec(p.specification || p.spec);
  const status = (p.status || 'draft').toLowerCase();
  return {
    id: p.id,
    name: p.name || spec?.name || 'Untitled structure',
    status: STATUS[status] || status,
    createdAt: p.createdAt,
    thumbnailUrl: p.thumbnailUrl || p.thumbnail || null,
    specification: spec,
    dimensions: spec?.dimensions || p.dimensions || null,
    conversationId: p.conversationId || null,
    downloadUrl: p.downloadUrl || p.file?.url || null,
    fileName: p.file?.name || null,
    fileSize: p.file?.size || null,
  };
};

export const projectService = {
  async list() {
    const { data } = await api.get(ENDPOINTS.projects.list);
    return (data.projects || data).map(normalizeProject);
  },

  async get(id) {
    const { data } = await api.get(ENDPOINTS.projects.detail(id));
    return normalizeProject(data.project || data);
  },

  async remove(id) {
    await api.delete(ENDPOINTS.projects.detail(id));
  },

  // Uses the backend-provided file reference when present, otherwise the (placeholder) download endpoint.
  async download(project) {
    if (project.downloadUrl) {
      window.open(project.downloadUrl, '_blank', 'noopener');
      return;
    }
    const res = await api.get(ENDPOINTS.projects.download(project.id), { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = project.fileName || `${project.name.replace(/\s+/g, '_')}.schem`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
