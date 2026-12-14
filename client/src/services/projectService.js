import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { normalizeSpec } from '../utils/spec';

// Project responses are normalized here so components use one consistent shape.
const STATUS = { queued: 'processing', pending: 'processing', running: 'processing', done: 'completed', complete: 'completed', error: 'failed' };

export const normalizeProject = (p) => {
  const spec = normalizeSpec(p.specification || p.spec);
  const status = (p.status || p.latestGeneration?.status || 'draft').toLowerCase();
  const id = p.id || p._id;
  return {
    id,
    name: p.name || spec?.name || 'Untitled structure',
    status: STATUS[status] || status,
    createdAt: p.createdAt,
    thumbnailUrl: p.thumbnailUrl || p.thumbnail || null,
    specification: spec,
    dimensions: spec?.dimensions || p.dimensions || p.latestGeneration?.dimensions || null,
    // Project._id also identifies its chat.
    projectId: p.projectId || id || null,
    downloadUrl: p.downloadUrl || p.file?.url || p.latestGeneration?.downloadUrl || p.latestGeneration?.artifact?.secureUrl || null,
    fileName: p.fileName || p.file?.name || p.latestGeneration?.fileName || p.latestGeneration?.artifact?.filename || null,
    fileSize: p.fileSize || p.file?.size || p.latestGeneration?.fileSize || p.latestGeneration?.artifact?.fileSize || null,
  };
};

export const projectService = {
  async list() {
    const { data } = await api.get(ENDPOINTS.projects.list);
    return (data.projects || data).map(normalizeProject);
  },

  async create({ name }) {
    const { data } = await api.post(ENDPOINTS.projects.list, { name });
    if (!data?.project) throw new Error('Create project response did not include a project.');
    return normalizeProject(data.project);
  },

  async get(id) {
    const { data } = await api.get(ENDPOINTS.projects.detail(id));
    return normalizeProject(data.project || data);
  },

  async remove(id) {
    await api.delete(ENDPOINTS.projects.detail(id));
  },

  // Uses the backend-provided file reference when present, otherwise the download endpoint.
  async download(project) {
    if (project.downloadUrl) {
      window.open(project.downloadUrl, '_blank', 'noopener');
      return;
    }
    const res = await api.get(ENDPOINTS.projects.download(project.id), { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = project.fileName || `${project.name.replace(/\\s+/g, '_')}.schem`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
