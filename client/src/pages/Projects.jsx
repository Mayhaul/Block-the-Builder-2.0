import { useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Search, FolderOpen, SearchX } from 'lucide-react';
import { PageContainer, PageHeader } from '../layouts/AppLayout';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import MockBadge from '../components/ui/MockBadge';
import { SelectField } from '../components/ui/Field';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import ProjectCard from '../components/projects/ProjectCard';
import useAsync from '../hooks/useAsync';
import useProjectActions from '../hooks/useProjectActions';
import { projectService } from '../services/projectService';
import { usePreferences } from '../context/PreferencesContext';
import { USE_MOCK_DATA } from '../config/env';

const SORTS = {
  newest: { label: 'Newest first', fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
  oldest: { label: 'Oldest first', fn: (a, b) => new Date(a.createdAt) - new Date(b.createdAt) },
  name: { label: 'Name (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
  status: { label: 'Status', fn: (a, b) => a.status.localeCompare(b.status) },
};
const FILTERS = [
  { value: 'all', label: 'All statuses' }, { value: 'completed', label: 'Completed' }, { value: 'processing', label: 'Generating' },
  { value: 'failed', label: 'Failed' }, { value: 'draft', label: 'Draft' },
];

export default function Projects() {
  const { prefs, setPref } = usePreferences();
  const { data, loading, error, reload } = useAsync(() => projectService.list(), []);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [status, setStatus] = useState('all');
  const actions = useProjectActions({ onChanged: reload });

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data || [])
      .filter((p) => (status === 'all' || p.status === status)
        && (!q || p.name.toLowerCase().includes(q) || p.specification?.style?.toLowerCase().includes(q) || p.specification?.type?.toLowerCase().includes(q)))
      .sort(SORTS[sort].fn);
  }, [data, query, sort, status]);

  const view = prefs.projectsView;
  const filtering = query || status !== 'all';

  return (
    <PageContainer>
      <PageHeader title="My Projects" subtitle="Everything you have generated or drafted."
        actions={<Button variant="gold" icon={Plus} to="/workspace/new">New Build</Button>} />
      {USE_MOCK_DATA && <div className="mb-4"><MockBadge label="Showing sample project data" /></div>}

      <div className="panel mb-6 grid gap-3 p-3 md:grid-cols-[1fr_180px_180px_auto]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input className="field pl-9" placeholder="Search by name, type or style…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search projects" />
        </div>
        <SelectField aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} options={FILTERS} />
        <SelectField aria-label="Sort projects" value={sort} onChange={(e) => setSort(e.target.value)} options={Object.entries(SORTS).map(([value, s]) => ({ value, label: s.label }))} />
        <div className="flex gap-1">
          <Button variant={view === 'grid' ? 'primary' : 'secondary'} icon={LayoutGrid} onClick={() => setPref('projectsView', 'grid')} aria-label="Grid view" aria-pressed={view === 'grid'} />
          <Button variant={view === 'list' ? 'primary' : 'secondary'} icon={List} onClick={() => setPref('projectsView', 'list')} aria-label="List view" aria-pressed={view === 'list'} />
        </div>
      </div>

      {loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-60" />)}</div>
        : error ? <ErrorState message={error} onRetry={reload} />
        : visible.length === 0 ? (
          filtering
            ? <EmptyState icon={SearchX} title="No matching projects" message="Try a different search or clear the filters." action={<Button onClick={() => { setQuery(''); setStatus('all'); }}>Clear filters</Button>} />
            : <EmptyState icon={FolderOpen} title="No projects yet" message="Your generated structures will appear here." action={<Button variant="primary" to="/workspace/new">Create New Structure</Button>} />
        ) : (
          <>
            <p className="mb-3 text-xs text-mute">{visible.length} project{visible.length === 1 ? '' : 's'}</p>
            <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
              {visible.map((p) => (
                <ProjectCard key={p.id} project={p} view={view} onDownload={actions.download} onRegenerate={actions.askRegenerate} onDelete={actions.askDelete} />
              ))}
            </div>
          </>
        )}
      {actions.dialogs}
    </PageContainer>
  );
}
