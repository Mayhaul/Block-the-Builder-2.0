import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ruler, Gauge, Palette, Boxes } from 'lucide-react';
import { PageContainer } from '../layouts/AppLayout';
import { ProjectActions } from '../components/projects/ProjectCard';
import PixelThumb from '../components/ui/PixelThumb';
import StatusBadge from '../components/ui/StatusBadge';
import MockBadge from '../components/ui/MockBadge';
import Skeleton from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import useProjectActions from '../hooks/useProjectActions';
import { projectService } from '../services/projectService';
import { formatDate, formatDimensions } from '../utils/format';

function Info({ icon: Icon, label, children }) {
  return (
    <div className="border-2 border-line bg-panel2 p-3">
      <p className="mb-1 flex items-center gap-1.5 text-xs text-mute"><Icon size={13} />{label}</p>
      <div className="text-sm text-ink">{children}</div>
    </div>
  );
}

export default function ProjectDetail() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { data: project, loading, error, reload } = useAsync(() => projectService.get(projectId), [projectId]);
  const actions = useProjectActions({ onChanged: reload, onDeleted: () => navigate('/projects', { replace: true }) });
  const spec = project?.specification;

  return (
    <PageContainer>
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1 text-sm text-mute hover:text-ink"><ArrowLeft size={14} />All projects</Link>
      {loading ? <Skeleton className="h-96" /> : error ? <ErrorState title="Project unavailable" message={error} onRetry={reload} /> : (
        <div className="panel overflow-hidden">
          <div className="grid gap-0 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            {project.thumbnailUrl ? <img src={project.thumbnailUrl} alt={project.name} className="photo h-full w-full object-cover" /> : <PixelThumb seed={project.id} className="md:h-full md:!aspect-auto" />}
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-pixel text-xl text-gold-soft">{project.name}</h1><StatusBadge status={project.status} />{project.isMock && <MockBadge />}
              </div>
              <p className="text-sm text-mute">Created {formatDate(project.createdAt)}{project.fileName && ` · ${project.fileName}`}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Info icon={Ruler} label="Dimensions (W × L × H)">{formatDimensions(project.dimensions)} blocks</Info>
                <Info icon={Gauge} label="Complexity">{spec?.complexity || '—'}</Info>
                <Info icon={Palette} label="Type and style">{spec ? `${spec.type} · ${spec.style}` : '—'}</Info>
                <Info icon={Boxes} label="Materials">{spec?.materials?.length ? spec.materials.join(', ') : '—'}</Info>
              </div>
              {spec?.components?.length > 0 && (
                <div><p className="mb-1 text-xs text-mute">Components</p>
                  <ul className="list-inside list-square space-y-0.5 text-sm text-ink">{spec.components.map((c) => <li key={c}>{c}</li>)}</ul></div>
              )}
              {spec?.instructions && <div><p className="mb-1 text-xs text-mute">Additional instructions</p><p className="text-sm text-ink">{spec.instructions}</p></div>}
              <ProjectActions compact project={project} onDownload={actions.download} onRegenerate={actions.askRegenerate} onDelete={actions.askDelete} />
            </div>
          </div>
        </div>
      )}
      {actions.dialogs}
    </PageContainer>
  );
}
