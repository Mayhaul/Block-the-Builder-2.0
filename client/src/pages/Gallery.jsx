import { useMemo, useState } from 'react';
import { Download, Search, SearchX, Star, Users, Images } from 'lucide-react';
import { PageContainer, PageHeader } from '../layouts/AppLayout';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import PixelThumb from '../components/ui/PixelThumb';
import MockBadge from '../components/ui/MockBadge';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { galleryService } from '../services/galleryService';
import { formatDimensions } from '../utils/format';

const TABS = [
  { key: 'all', label: 'All', icon: Images },
  { key: 'featured', label: 'Featured', icon: Star },
  { key: 'community', label: 'Community', icon: Users },
];

function GalleryCard({ item }) {
  return (
    <article className="gallery-card flex flex-col">
      {item.imageUrl ? <img src={item.imageUrl} alt={item.title} loading="lazy" /> : <PixelThumb seed={item.id} />}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.featured && <span className="badge border-gold/70 bg-gold/10 text-gold"><Star size={11} />Featured</span>}
          <span className="badge border-line bg-black/20 text-stone-light">{item.category}</span>
          {item.isMock && <MockBadge />}
        </div>
        <h3 className="font-pixel text-base text-gold-soft" style={{ textShadow: '1px 1px 0 #3a2a00' }}>{item.title}</h3>
        {item.description && <p className="text-xs leading-relaxed text-stone-light">{item.description}</p>}
        <dl className="mt-1 space-y-1 text-xs">
          <div className="flex gap-2"><dt className="w-20 shrink-0 text-stone-light/70">Dimensions</dt><dd className="text-ink">{item.dimensions ? `${formatDimensions(item.dimensions)} blocks` : 'Not listed'}</dd></div>
          <div className="flex gap-2"><dt className="w-20 shrink-0 text-stone-light/70">Materials</dt><dd className="text-ink">{item.materials.length ? item.materials.join(', ') : 'Not listed'}</dd></div>
          {item.author && <div className="flex gap-2"><dt className="w-20 shrink-0 text-stone-light/70">By</dt><dd className="text-ink">{item.author}</dd></div>}
        </dl>
        <div className="mt-auto pt-3">
          {item.downloadUrl
            ? <a href={item.downloadUrl} download className="mc-btn block text-center" style={{ fontSize: 12 }}><span className="font-pixel">Download .schem</span></a>
            : <Button className="w-full" size="sm" icon={Download} disabled title="No schematic file is available for this entry">No file available</Button>}
        </div>
      </div>
    </article>
  );
}

export default function Gallery() {
  const { data, loading, error, reload } = useAsync(() => galleryService.list(), []);
  const [tab, setTab] = useState('all');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const items = data || [];
  const categories = useMemo(() => ['All', ...Array.from(new Set(items.map((i) => i.category))).sort()], [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) =>
      (tab === 'all' || (tab === 'featured' ? i.featured : i.source === 'community'))
      && (category === 'All' || i.category === category)
      && (!q || [i.title, i.description, i.category, ...i.materials].join(' ').toLowerCase().includes(q)));
  }, [items, tab, category, query]);

  return (
    <div className="dirt-bg-blur min-h-full">
      <PageContainer>
        <PageHeader title="Gallery" subtitle="Featured builds and community creations. Download schematics where available." />

        <div className="panel mb-4 flex flex-wrap items-center gap-3 p-3">
          <div className="flex gap-1" role="tablist" aria-label="Gallery sections">
            {TABS.map(({ key, label, icon: Icon }) => (
              <Button key={key} role="tab" aria-selected={tab === key} size="sm" variant={tab === key ? 'primary' : 'secondary'} icon={Icon} onClick={() => setTab(key)}>{label}</Button>
            ))}
          </div>
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input className="field pl-9" placeholder="Search structures or materials…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search gallery" />
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2" aria-label="Categories">
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c}
              className={`border-2 px-3 py-1 text-xs font-semibold transition-colors ${category === c ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel text-mute hover:text-ink'}`}>{c}</button>
          ))}
        </div>

        {loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-80" />)}</div>
          : error ? <ErrorState message={error} onRetry={reload} />
          : visible.length === 0 ? <EmptyState icon={SearchX} title="No structures found" message="Try another search, category or tab." action={<Button onClick={() => { setQuery(''); setCategory('All'); setTab('all'); }}>Reset filters</Button>} />
          : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((i) => <GalleryCard key={i.id} item={i} />)}</div>}
      </PageContainer>
    </div>
  );
}
