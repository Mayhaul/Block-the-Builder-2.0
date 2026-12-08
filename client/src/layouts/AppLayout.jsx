import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, Hammer, FolderOpen, Images, MessagesSquare, Settings, LogOut, Menu, X } from 'lucide-react';
import Logo from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { initials } from '../utils/format';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/workspace/new', label: 'New Build', icon: Hammer, match: (p) => p === '/workspace/new' },
  { to: '/projects', label: 'My Projects', icon: FolderOpen, match: (p) => p.startsWith('/projects') },
  { to: '/gallery', label: 'Gallery', icon: Images },
  { to: '/workspace', label: 'AI Chat', icon: MessagesSquare, match: (p) => p.startsWith('/workspace') && p !== '/workspace/new' },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not log out. Please try again.'));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="dirt-strip border-b-2 border-black/50 p-4"><div className="rounded-none bg-black/45 p-2"><Logo /></div></div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
        {NAV.map(({ to, label, icon: Icon, match }) => {
          const active = match ? match(pathname) : pathname === to;
          return (
            <NavLink key={to} to={to} onClick={onNavigate} aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
                active ? 'border-moss bg-moss/20 text-moss-light shadow-inset' : 'border-transparent text-mute hover:bg-white/5 hover:text-ink'}`}>
              <Icon size={18} />{label}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t-2 border-line p-3">
        <div className="mb-3 flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center border-2 border-black/50 bg-dirt font-pixel text-sm text-gold-soft shadow-block">{initials(user?.name)}</div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
            <p className="truncate text-xs text-mute">{user?.email}</p>
          </div>
        </div>
        <button onClick={handleLogout} className="btn btn-secondary w-full"><LogOut size={16} />Log out</button>
      </div>
    </div>
  );
}

export default function AppLayout({ children }) {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setDrawer(false), [pathname]);

  return (
    <div className="flex h-screen bg-ground text-ink">
      <aside className="hidden w-64 shrink-0 border-r-2 border-line bg-panel lg:block"><SidebarContent /></aside>

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/70 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r-2 border-line bg-panel lg:hidden"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.2 }}>
              <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-2 top-2 z-10 p-2 text-ink"><X size={20} /></button>
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b-2 border-line bg-panel px-3 lg:hidden">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="p-2 text-ink"><Menu size={22} /></button>
          <Logo compact /><Link to="/dashboard" className="font-pixel text-sm text-gold-soft">Block-the-Builder</Link>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto scroll-slim">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}

export function PageContainer({ children, className = '' }) {
  return <div className={`mx-auto w-full max-w-6xl p-4 md:p-8 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-pixel text-2xl text-gold-soft" style={{ textShadow: '2px 2px 0 #3a2a00' }}>{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
