import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import LoadingScreen from './components/LoadingScreen';
import useHoverSound from './hooks/useHoverSound';
import { useAuth } from './context/AuthContext';
import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';
import { ProtectedRoute, GuestRoute } from './layouts/RouteGuards';
import Home from './pages/Home';
import Help from './pages/Help';
import Sources from './pages/Sources';
import Gallery from './pages/Gallery';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Workspace from './pages/Workspace';
import NewStructure from './pages/NewStructure';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Settings from './pages/Settings';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView(); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

// The gallery is public, but signed-in users see it inside the app shell.
function GalleryRoute() {
  const { isAuthenticated } = useAuth();
  const Shell = isAuthenticated ? AppLayout : PublicLayout;
  return <Shell><Gallery /></Shell>;
}

export default function App() {
  useHoverSound();
  const { pathname } = useLocation();

  return (
    <>
      {pathname === '/' && <LoadingScreen />}
      <ScrollManager />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/guide" element={<Help />} />
          <Route path="/mods" element={<Sources />} />
        </Route>
        <Route path="/gallery" element={<GalleryRoute />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/workspace/new" element={<NewStructure />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/workspace/:conversationId" element={<Workspace />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:projectId" element={<ProjectDetail />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        {/* 1.0 URLs */}
        <Route path="/help" element={<Navigate to="/guide" replace />} />
        <Route path="/sources" element={<Navigate to="/mods" replace />} />
        <Route path="/craft" element={<Navigate to="/workspace/new" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
