import { Link } from 'react-router-dom';
import { Plus, FolderOpen, CheckCircle2, Loader2, MessagesSquare, Download, ArrowRight } from 'lucide-react';
import { PageContainer, PageHeader } from '../layouts/AppLayout';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import MockBadge from '../components/ui/MockBadge';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { ProjectMiniCard } from '../components/projects/ProjectCard';
import PixelThumb from '../components/ui/PixelThumb';
import useAsync from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import { chatService } from '../services/chatService';
import { galleryService } from '../services/galleryService';
import { getErrorMessage } from '../services/api';
import { formatDate, formatDimensions, formatRelative } from '../utils/format';
import { USE_MOCK_DATA } from '../config/env';

function Stat({ icon: Icon, label, value, tone = 'text-moss-light' }) {
  return (
    <div className="panel flex items-center gap-4 p-4">
      <div className={`grid h-11 w-11 place-items-center border-2 border-line bg-panel2 ${tone}`}><Icon size={22} /></div>
      <div><p className="font-pixel text-2xl text-ink">{value}</p><p className="text-xs text-mute">{label}</p></div>
    </div>
  );
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export default function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const projects = useAsync(() => projectService.list(), []);
  const conversations = useAsync(() => chatService.listConversations(), []);
  const gallery = useAsync(() => galleryService.list(), []);

  const list = projects.data || [];
  const sorted = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const completed = sorted.filter((p) => p.status === 'completed');
  const processing = list.filter((p) => p.status === 'processing').length;
  const lastConversation = conversations.data?.[0];
  const featured = (gallery.data || []).filter((g) => g.featured || g.source === 'community').slice(0, 3);

  const download = async (p) => {
    try { await projectService.download(p); } catch (err) { toast.error(getErrorMessage(err, 'Download failed.')); }
  };

  return (
    <PageContainer>
      <PageHeader title={`${greeting()}, ${user?.name?.split(' ')[0] || 'Builder'}`}
        subtitle="Here is what is happening in your workshop."
        actions={<><Button variant="gold" icon={Plus} to="/workspace/new">Create New Structure</Button></>} />

      {USE_MOCK_DATA && <div className="mb-6"><MockBadge label="Showing sample project data" /></div>}

      {/* Quick access to workspace */}
      <div className="panel dirt-bg-blur mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-pixel text-lg text-gold-soft">AI Workspace</h2>
            <p className="mt-1 text-sm text-stone-light">
              {lastConversation ? <>Pick up where you left off: <span className="text-ink">“{lastConversation.title}”</span> · {formatRelative(lastConversation.updatedAt)}</> : 'Start a conversation and shape your next build.'}
            </p>
          </div>
          <div className="flex gap-2">
            {lastConversation && <Button variant="primary" icon={MessagesSquare} to={`/workspace/${lastConversation.id}`}>Continue chat</Button>}
            <Button icon={Plus} to="/workspace/new">New conversation</Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {projects.loading ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />) : (
          <>
            <Stat icon={FolderOpen} label="Total projects created" value={list.length} />
            <Stat icon={CheckCircle2} label="Completed generations" value={completed.length} />
            <Stat icon={Loader2} label="In progress" value={processing} tone="text-gold" />
          </>
        )}
      </div>

      {/* Recent projects */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-pixel text-lg text-ink">Recent projects</h2>
          <Link to="/projects" className="flex items-center gap-1 text-sm text-moss-light hover:underline">View all <ArrowRight size={14} /></Link>
        </div>
        {projects.loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52" />)}</div>
          : projects.error ? <ErrorState message={projects.error} onRetry={projects.reload} />
          : sorted.length === 0 ? <EmptyState icon={FolderOpen} title="No projects yet" message="Describe your first structure in the AI workspace to create one." action={<Button variant="primary" to="/workspace/new">Create New Structure</Button>} />
          : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sorted.slice(0, 3).map((p) => <ProjectMiniCard key={p.id} project={p} />)}</div>}
      </section>

      {/* Recently generated */}
      <section className="mb-8">
        <h2 className="mb-3 font-pixel text-lg text-ink">Recently generated structures</h2>
        {projects.loading ? <Skeleton className="h-32" />
          : completed.length === 0 ? <EmptyState icon={CheckCircle2} title="Nothing generated yet" message="Completed structures with downloadable schematics will show up here." />
          : (
            <div className="panel divide-y-2 divide-line">
              {completed.slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center gap-3 p-3">
                  <div className="w-20 shrink-0 sm:w-28">{p.thumbnailUrl ? <img src={p.thumbnailUrl} alt="" className="photo aspect-video w-full object-cover" /> : <PixelThumb seed={p.id} />}</div>
                  <div className="min-w-0 flex-1">
                    <Link to={`/projects/${p.id}`} className="block truncate text-sm font-semibold text-ink hover:underline">{p.name}</Link>
                    <p className="text-xs text-mute">{formatDate(p.createdAt)} · {formatDimensions(p.dimensions)} blocks</p>
                  </div>
                  <Button size="sm" icon={Download} onClick={() => download(p)}>Download</Button>
                </div>
              ))}
            </div>
          )}
      </section>

      {/* Featured community builds */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-pixel text-lg text-ink">Featured community builds</h2>
          <Link to="/gallery" className="flex items-center gap-1 text-sm text-moss-light hover:underline">Browse gallery <ArrowRight size={14} /></Link>
        </div>
        {gallery.loading ? <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
          : gallery.error ? <ErrorState message={gallery.error} onRetry={gallery.reload} />
          : <div className="grid gap-4 sm:grid-cols-3">
              {featured.map((g) => (
                <Link key={g.id} to="/gallery" className="gallery-card block">
                  {g.imageUrl ? <img src={g.imageUrl} alt={g.title} loading="lazy" /> : <PixelThumb seed={g.id} />}
                  <div className="p-3">
                    <h3 className="font-pixel text-sm text-gold-soft">{g.title}</h3>
                    <p className="mt-1 text-xs text-stone-light">{g.category}{g.isMock && ' · sample'}</p>
                  </div>
                </Link>
              ))}
            </div>}
      </section>
    </PageContainer>
  );
}
