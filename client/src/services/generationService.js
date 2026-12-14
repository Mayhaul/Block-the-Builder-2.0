import api, { BackendNotConnectedError } from './api';
import { ENDPOINTS } from '../config/endpoints';
import { normalizeProject } from './projectService';

export const STAGES = [
  { key: 'understanding', title: 'Understanding the prompt', hint: 'The AI reads your request.', owner: 'chat' },
  { key: 'specification', title: 'Generating structure specifications', hint: 'A structured blueprint is drafted for review.', owner: 'chat' },
  { key: 'geometry', title: 'Planning component geometry', hint: 'MS2 places components and selects grounded Nucleation primitives.', owner: 'backend' },
  { key: 'structure', title: 'Generating Minecraft structure', hint: 'The spatial plan is ready; schematic generation is the next stage.', owner: 'backend' },
  { key: 'upload', title: 'Uploading generated file to cloud storage', hint: 'The schematic is stored securely.', owner: 'backend' },
  { key: 'completed', title: 'Generation completed', hint: 'Your schematic is ready to download.', owner: 'backend' },
];

const STATE = {
  queued: 'pending', pending: 'pending', waiting: 'pending',
  running: 'processing', processing: 'processing', in_progress: 'processing', active: 'processing',
  awaiting_generation: 'awaiting_generation',
  done: 'completed', complete: 'completed', completed: 'completed', success: 'completed',
  error: 'failed', failed: 'failed', failure: 'failed',
};
export const normalizeState = (s) => STATE[String(s || '').toLowerCase()] || 'pending';

export function normalizeJob(raw) {
  const backendKeys = STAGES.filter((s) => s.owner === 'backend').map((s) => s.key);
  const status = normalizeState(raw.status);
  const stageObject = raw.stages && !Array.isArray(raw.stages) ? raw.stages : {};
  const given = Array.isArray(raw.stages) ? raw.stages : null;
  const currentStage = raw.currentStage === 'generation' ? 'structure' : raw.currentStage;
  const curIdx = backendKeys.indexOf(currentStage);

  const stageRecord = (key) => {
    if (key === 'geometry') return stageObject.geometry;
    if (key === 'structure') return stageObject.generation;
    if (key === 'upload') return stageObject.upload;
    return null;
  };

  const stages = backendKeys.map((key, i) => {
    const g = given?.find((s) => s.key === key);
    const persisted = stageRecord(key);
    if (g) return { key, status: normalizeState(g.status), message: g.message || '' };
    if (persisted && persisted.status) {
      return { key, status: normalizeState(persisted.status), message: persisted.message || '' };
    }
    if (status === 'completed') return { key, status: 'completed', message: '' };
    if (status === 'awaiting_generation') return { key, status: 'pending', message: '' };
    if (curIdx < 0) return { key, status: status === 'processing' && i === 0 ? 'processing' : 'pending', message: '' };
    if (i < curIdx) return { key, status: 'completed', message: '' };
    if (i === curIdx) return { key, status: status === 'failed' ? 'failed' : 'processing', message: status === 'failed' ? raw.error?.message || raw.error || '' : '' };
    return { key, status: 'pending', message: '' };
  });

  return {
    id: raw.id || raw._id || raw.jobId,
    status,
    stages,
    spatialPlan: raw.spatialPlan || null,
    evaluation: raw.evaluation || null,
    error: raw.error?.message || raw.error || (status === 'failed' ? stages.find((s) => s.status === 'failed')?.message || 'Generation failed.' : null),
    project: raw.project ? normalizeProject(raw.project) : null,
    fileUrl: raw.artifact?.secureUrl || raw.file?.url || raw.fileUrl || null,
  };
}

export const isTerminal = (job) => !!job && (
  job.status === 'completed' || job.status === 'failed' || job.status === 'awaiting_generation'
);

const notConnected = () =>
  new BackendNotConnectedError('Generation backend is not connected (mock mode). No schematic was generated.');

export const generationService = {
  async start({ projectId, specification }) {
    // The synchronous hierarchy includes MS2 planning, MS3 generation, and Cloudinary upload.
    // Keep the request open for the full generation handoff.
    const { data } = await api.post(ENDPOINTS.generation.start, { projectId, specification }, { timeout: 660000 });
    return normalizeJob(data.job || data);
  },

  async getStatus(jobId) {
    const { data } = await api.get(ENDPOINTS.generation.status(jobId));
    return normalizeJob(data.job || data);
  },

  async regenerateProject(projectId) {
    const { data } = await api.post(ENDPOINTS.projects.regenerate(projectId));
    return normalizeJob(data.job || data);
  },
};
