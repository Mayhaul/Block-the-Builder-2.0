import api, { BackendNotConnectedError } from './api';
import { ENDPOINTS } from '../config/endpoints';
import { USE_MOCK_DATA } from '../config/env';
import { normalizeProject } from './projectService';

// Pipeline stages in display order. `owner` says where the status comes from:
//   'chat'    -> derived from the chat request/response in the UI
//   'backend' -> reported by Express job status
export const STAGES = [
  { key: 'understanding', title: 'Understanding the prompt', hint: 'The AI reads your request.', owner: 'chat' },
  { key: 'specification', title: 'Generating structure specifications', hint: 'A structured blueprint is drafted for review.', owner: 'chat' },
  { key: 'geometry', title: 'Generating geometry', hint: 'Block layout is computed.', owner: 'backend' },
  { key: 'structure', title: 'Generating Minecraft structure', hint: 'Geometry becomes a schematic.', owner: 'backend' },
  { key: 'upload', title: 'Uploading generated file to cloud storage', hint: 'The schematic is stored securely.', owner: 'backend' },
  { key: 'completed', title: 'Generation completed', hint: 'Your schematic is ready to download.', owner: 'backend' },
];

const STATE = {
  queued: 'pending', pending: 'pending', waiting: 'pending',
  running: 'processing', processing: 'processing', in_progress: 'processing', active: 'processing',
  done: 'completed', complete: 'completed', completed: 'completed', success: 'completed',
  error: 'failed', failed: 'failed', failure: 'failed',
};
export const normalizeState = (s) => STATE[String(s || '').toLowerCase()] || 'pending';

// Expected (PLACEHOLDER) job contract:
//   { id, status, currentStage?, stages?: [{ key, status, message? }], error?, project?, file?: { url, name } }
// If `stages` is absent, stage states are derived from `status` + `currentStage`.
export function normalizeJob(raw) {
  const backendKeys = STAGES.filter((s) => s.owner === 'backend').map((s) => s.key);
  const status = normalizeState(raw.status);
  const given = Array.isArray(raw.stages) ? raw.stages : null;
  const curIdx = backendKeys.indexOf(raw.currentStage);

  const stages = backendKeys.map((key, i) => {
    const g = given?.find((s) => s.key === key);
    if (g) return { key, status: normalizeState(g.status), message: g.message || '' };
    if (status === 'completed') return { key, status: 'completed', message: '' };
    if (curIdx < 0) return { key, status: status === 'processing' && i === 0 ? 'processing' : 'pending', message: '' };
    if (i < curIdx) return { key, status: 'completed', message: '' };
    if (i === curIdx) return { key, status: status === 'failed' ? 'failed' : 'processing', message: status === 'failed' ? raw.error || '' : '' };
    return { key, status: 'pending', message: '' };
  });

  return {
    id: raw.id || raw.jobId,
    status,
    stages,
    error: raw.error || (status === 'failed' ? stages.find((s) => s.status === 'failed')?.message || 'Generation failed.' : null),
    project: raw.project ? normalizeProject(raw.project) : null,
    fileUrl: raw.file?.url || raw.fileUrl || null,
  };
}

export const isTerminal = (job) => !!job && (job.status === 'completed' || job.status === 'failed');

const notConnected = () =>
  new BackendNotConnectedError('Generation backend is not connected (mock mode). No schematic was generated.');

export const generationService = {
  async start({ conversationId, specification }) {
    if (USE_MOCK_DATA) throw notConnected(); // generation is never simulated
    const { data } = await api.post(ENDPOINTS.generation.start, { conversationId, specification });
    return normalizeJob(data.job || data);
  },

  async getStatus(jobId) {
    if (USE_MOCK_DATA) throw notConnected();
    const { data } = await api.get(ENDPOINTS.generation.status(jobId));
    return normalizeJob(data.job || data);
  },

  async regenerateProject(projectId) {
    if (USE_MOCK_DATA) throw notConnected();
    const { data } = await api.post(ENDPOINTS.projects.regenerate(projectId));
    return normalizeJob(data.job || data);
  },
};
