import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { setSoundEnabled } from '../utils/sounds';

// Preferences are stored in this browser only (localStorage).
// PLACEHOLDER: sync to the backend once a preferences endpoint exists.
const KEY = 'btb_preferences';
const DEFAULTS = { soundEffects: true, projectsView: 'grid', reduceMotion: false, fireworksOnComplete: true };

const load = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return DEFAULTS; }
};

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(load);

  useEffect(() => {
    setSoundEnabled(prefs.soundEffects);
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }, [prefs]);

  const value = useMemo(() => ({
    prefs,
    setPref: (key, v) => setPrefs((p) => ({ ...p, [key]: v })),
    resetPrefs: () => setPrefs(DEFAULTS),
  }), [prefs]);

  return (
    <PreferencesContext.Provider value={value}>
      <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
};
