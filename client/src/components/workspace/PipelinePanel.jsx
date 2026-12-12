import { Check, X, Circle, Loader2, Download, ExternalLink, MessageSquare, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import Button from '../ui/Button';
import { InlineError } from '../ui/StateViews';
import { STAGES } from '../../services/generationService';
import { projectService } from '../../services/projectService';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api';
import { formatDate, formatDimensions } from '../../utils/format';

const LABEL = { pending: 'Pending', processing: 'Processing', completed: 'Completed', failed: 'Failed' };
const STYLE = {
  pending: { box: 'border-line bg-panel2 text-mute', text: 'text-mute', icon: Circle },
  processing: { box: 'border-gold bg-gold/15 text-gold', text: 'text-gold', icon: Loader2 },
  completed: { box: 'border-moss-dark bg-moss text-white', text: 'text-moss-light', icon: Check },
  failed: { box: 'border-ember bg-ember/30 text-red-200', text: 'text-red-300', icon: X },
};

// Stage 1 and 2 reflect the chat request; stages 3 to 6 are reported by the backend job.
function deriveStages({ chat, job }) {
  return STAGES.map((def) => {
    if (def.key === 'understanding') {
      return { ...def, status: chat.failed ? 'failed' : chat.sending ? 'processing' : chat.hasReply ? 'completed' : 'pending', message: chat.failed ? chat.error : '' };
    }
    if (def.key === 'specification') {
      return { ...def, status: chat.hasSpec ? 'completed' : chat.sending && chat.hasReply ? 'processing' : 'pending', message: '' };
    }
    const s = job?.stages.find((x) => x.key === def.key);
    return { ...def, status: s?.status || 'pending', message: s?.message || '' };
  });
}

function StageRow({ stage, last }) {
  const st = STYLE[stage.status];
  const Icon = st.icon;
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!last && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${stage.status === 'completed' ? 'bg-moss' : 'bg-line'}`} aria-hidden="true" />}
      <motion.div key={stage.status} initial={{ scale: 0.8 }} animate={{ scale: 1 }}
        className={`z-[1] grid h-8 w-8 shrink-0 place-items-center border-2 shadow-block ${st.box}`}>
        <Icon size={16} className={stage.status === 'processing' ? 'animate-spin' : ''} />
      </motion.div>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`text-sm font-semibold ${stage.status === 'pending' ? 'text-mute' : 'text-ink'}`}>{stage.title}</p>
          <span className={`text-xs font-semibold ${st.text}`}>{LABEL[stage.status]}</span>
        </div>
        <p className={`text-xs ${stage.status === 'failed' ? 'text-red-300' : 'text-mute'}`}>{stage.message || stage.hint}</p>
      </div>
    </li>
  );
}

function ResultCard({ job, spec, onContinueChat }) {
  const toast = useToast();
  const project = job.project;
  const file = project || (job.fileUrl ? { id: job.id, name: spec?.name || 'structure', status: 'completed', downloadUrl: job.fileUrl } : null);
  const downloadable = !!file && (file.downloadUrl || project?.id);

  const download = async () => {
    try { await projectService.download({ ...file, downloadUrl: file.downloadUrl || job.fileUrl }); }
    catch (err) { toast.error(getErrorMessage(err, 'Download failed.')); }
  };

  const info = [
    ['Structure', project?.name || spec?.name],
    ['Dimensions', spec ? `${formatDimensions(spec.dimensions)} blocks` : '—'],
    ['Materials', spec?.materials?.join(', ') || '—'],
    ['Project ID', project?.id || '—'],
    ['Created', project?.createdAt ? formatDate(project.createdAt) : '—'],
    ['File', project?.fileName || '—'],
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 border-2 border-moss bg-moss/10 p-3">
      <h3 className="font-pixel text-sm text-moss-light">Your structure is ready</h3>
      <dl className="mt-2 space-y-1 text-xs">
        {info.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-20 shrink-0 text-mute">{k}</dt><dd className="min-w-0 break-words text-ink">{v}</dd></div>)}
      </dl>
      {!downloadable && <p className="mt-2 text-xs text-gold">The backend did not return a file reference yet, so download is unavailable.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" icon={Download} disabled={!downloadable} onClick={download}>Download schematic</Button>
        {project?.id && <Button icon={ExternalLink} to={`/projects/${project.id}`}>Project</Button>}
        <Button icon={MessageSquare} onClick={onContinueChat}>Keep chatting to modify</Button>
      </div>
    </motion.div>
  );
}

export default function PipelinePanel({ chat, job, starting, startError, pollError, spec, onRetry, onContinueChat }) {
  const stages = deriveStages({ chat, job });
  const done = stages.filter((s) => s.status === 'completed').length;
  const failedJob = job?.status === 'failed';

  return (
    <section className="panel flex h-full min-h-0 flex-col overflow-hidden" aria-label="Generation pipeline">
      <header className="panel-header px-3 py-2.5">
        <h2 className="font-pixel text-sm text-gold-soft">Generation Pipeline</h2>
        <div className="mt-2 flex gap-0.5" role="progressbar" aria-valuemin={0} aria-valuemax={stages.length} aria-valuenow={done} aria-label="Pipeline progress">
          {stages.map((s) => <span key={s.key} className={`h-2 flex-1 ${s.status === 'completed' ? 'bg-moss' : s.status === 'processing' ? 'bg-gold animate-block-load' : s.status === 'failed' ? 'bg-ember' : 'bg-line'}`} />)}
        </div>
        <p className="mt-1 text-xs text-mute">{done} of {stages.length} stages complete</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 scroll-slim">
        <ol aria-label="Pipeline stages">{stages.map((s, i) => <StageRow key={s.key} stage={s} last={i === stages.length - 1} />)}</ol>

        {job?.status === 'awaiting_generation' && (
          <div className="mt-4 border-2 border-gold/60 bg-gold/10 p-3">
            <h3 className="text-sm font-semibold text-gold">Spatial plan approved</h3>
            <p className="mt-1 text-xs text-ink">
              MS2 placed the components and selected {job.spatialPlan?.components?.reduce((sum, component) => sum + (component.selected_primitives?.length || component.selectedPrimitives?.length || 0), 0) || 0} Nucleation primitives.
              The schematic-generation and upload stages are not connected yet.
            </p>
            {job.spatialPlan?.layout_rationale && (
              <p className="mt-2 text-xs text-mute">{job.spatialPlan.layout_rationale}</p>
            )}
          </div>
        )}

        <div className="mt-4 space-y-2">
          {starting && <p className="text-xs text-gold">Sending your approved specification to the server…</p>}
          <InlineError message={startError} onRetry={spec ? onRetry : undefined} retryLabel="Try again" />
          {failedJob && <InlineError message={job.error || 'Generation failed.'} onRetry={onRetry} retryLabel="Retry generation" />}
          {pollError && !failedJob && <p className="flex items-center gap-1 text-xs text-gold"><RotateCcw size={12} />{pollError}</p>}
          {!job && !starting && !startError && <p className="text-xs text-mute">Approve a specification to start generation. Stages 3–6 are updated from the server and are never simulated.</p>}
        </div>

        {job?.status === 'completed' && <ResultCard job={job} spec={spec} onContinueChat={onContinueChat} />}
      </div>
    </section>
  );
}
