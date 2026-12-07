import { Link } from 'react-router-dom';
import { Download, MessageSquare, RefreshCw, Trash2, ExternalLink } from 'lucide-react';
import Button from '../ui/Button';
import PixelThumb from '../ui/PixelThumb';
import StatusBadge from '../ui/StatusBadge';
import MockBadge from '../ui/MockBadge';
import { formatDate, formatDimensions } from '../../utils/format';

function Thumb({ project }) {
  return project.thumbnailUrl
    ? <img src={project.thumbnailUrl} alt={project.name} loading="lazy" className="photo aspect-video w-full object-cover" />
    : <PixelThumb seed={project.id} />;
}

export function ProjectActions({ project, onDownload, onRegenerate, onDelete, compact = false }) {
  const canDownload = project.status === 'completed';
  const size = 'sm';
  return (
    <div className="flex flex-wrap gap-1.5">
      {!compact && <Button size={size} variant="primary" icon={ExternalLink} to={`/projects/${project.id}`}>Open</Button>}
      {project.conversationId && <Button size={size} icon={MessageSquare} to={`/workspace/${project.conversationId}`} title="Continue conversation">{compact ? 'Continue chat' : 'Chat'}</Button>}
      <Button size={size} icon={Download} disabled={!canDownload} onClick={() => onDownload(project)}
        title={canDownload ? 'Download schematic' : 'Available once generation completes'}>Download</Button>
      <Button size={size} variant="ghost" icon={RefreshCw} onClick={() => onRegenerate(project)} title="Regenerate structure" aria-label="Regenerate" />
      <Button size={size} variant="ghost" icon={Trash2} onClick={() => onDelete(project)} title="Delete project" aria-label="Delete" className="hover:!text-red-300" />
    </div>
  );
}

export default function ProjectCard({ project, view = 'grid', ...actions }) {
  if (view === 'list') {
    return (
      <div className="panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="w-full sm:w-40 sm:shrink-0"><Thumb project={project} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/projects/${project.id}`} className="truncate font-pixel text-sm text-gold-soft hover:underline">{project.name}</Link>
            <StatusBadge status={project.status} />{project.isMock && <MockBadge />}
          </div>
          <p className="mt-1 text-xs text-mute">{formatDate(project.createdAt)} · {formatDimensions(project.dimensions)} blocks</p>
        </div>
        <ProjectActions project={project} {...actions} />
      </div>
    );
  }
  return (
    <div className="panel flex flex-col">
      <Link to={`/projects/${project.id}`} aria-label={`Open ${project.name}`}><Thumb project={project} /></Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/projects/${project.id}`} className="font-pixel text-sm leading-snug text-gold-soft hover:underline">{project.name}</Link>
          <StatusBadge status={project.status} />
        </div>
        <p className="text-xs text-mute">{formatDate(project.createdAt)} · {formatDimensions(project.dimensions)} blocks</p>
        {project.isMock && <div><MockBadge /></div>}
        <div className="mt-auto pt-2"><ProjectActions project={project} {...actions} /></div>
      </div>
    </div>
  );
}

// Light card for dashboards (open action only).
export function ProjectMiniCard({ project }) {
  return (
    <Link to={`/projects/${project.id}`} className="panel block transition-transform hover:-translate-y-0.5">
      {project.thumbnailUrl ? <img src={project.thumbnailUrl} alt="" className="photo aspect-video w-full object-cover" /> : <PixelThumb seed={project.id} />}
      <div className="space-y-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-pixel text-sm leading-snug text-gold-soft">{project.name}</h3><StatusBadge status={project.status} />
        </div>
        <p className="text-xs text-mute">{formatDate(project.createdAt)}</p>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-moss-light">Open project <ExternalLink size={12} /></span>
      </div>
    </Link>
  );
}
