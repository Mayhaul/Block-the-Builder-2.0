import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../components/ui/Logo';
import Footer from '../components/Footer';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/guide', label: 'Install guide' },
  { to: '/mods', label: 'Mods' },
];

export default function PublicLayout({ children }) {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-ground text-ink">
      <header className="sticky top-0 z-50 border-b-2 border-black/60 bg-panel/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {LINKS.map((l) => (l.to.includes('#')
              ? <Link key={l.to} to={l.to} className="text-sm font-medium text-mute hover:text-ink">{l.label}</Link>
              : <NavLink key={l.to} to={l.to} className={({ isActive }) => `text-sm font-medium hover:text-ink ${isActive ? 'text-gold' : 'text-mute'}`}>{l.label}</NavLink>))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? <Button variant="primary" to="/dashboard">Open dashboard</Button> : (
              <>
                <Button variant="ghost" to="/login">Log in</Button>
                <Button variant="primary" to="/register">Sign up</Button>
              </>
            )}
          </div>
          <button className="p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="space-y-1 border-t-2 border-line px-4 py-3 md:hidden">
            {LINKS.map((l) => <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="block py-2 text-sm text-ink">{l.label}</Link>)}
            <div className="flex gap-2 pt-2">
              {isAuthenticated ? <Button variant="primary" to="/dashboard" onClick={() => setOpen(false)}>Open dashboard</Button> : (
                <>
                  <Button to="/login" onClick={() => setOpen(false)}>Log in</Button>
                  <Button variant="primary" to="/register" onClick={() => setOpen(false)}>Sign up</Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <main className="flex-1">{children ?? <Outlet />}</main>
      <Footer />
    </div>
  );
}
