import { useEffect, useState } from 'react';
import Furnace from './Furnace';

const KEY = 'btb_splash_seen';
const alreadySeen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };

// Furnace splash from 1.0. Shown once per browser session, on the landing page only.
export default function LoadingScreen() {
  const [skip] = useState(alreadySeen);
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(skip);

  useEffect(() => {
    if (skip) return undefined;
    try { sessionStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    const fadeTimer = setTimeout(() => setFading(true), 1800);
    const removeTimer = setTimeout(() => setGone(true), 2600);
    return () => { clearTimeout(fadeTimer); clearTimeout(removeTimer); };
  }, [skip]);

  if (gone) return null;
  return (
    <div className={`loading-screen font-pixel ${fading ? 'fade-out' : ''}`}>
      <Furnace />
      <p className="loading-text">Loading<span className="loading-dots" /></p>
    </div>
  );
}
