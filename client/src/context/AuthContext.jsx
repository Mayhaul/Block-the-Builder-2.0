import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { tokenStore } from '../services/tokenStore';
import { setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    let active = true;
    if (!tokenStore.get()) {
      setInitializing(false);
      return undefined;
    }
    authService.me()
      .then((u) => active && setUser(u))
      .catch(() => active && clearSession())
      .finally(() => active && setInitializing(false));
    return () => { active = false; };
  }, [clearSession]);

  const startSession = ({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  };

  const value = useMemo(() => ({
    user,
    initializing,
    isAuthenticated: !!user,
    login: async (creds) => startSession(await authService.login(creds)),
    register: async (data) => startSession(await authService.register(data)),
    logout: async () => { await authService.logout(); clearSession(); },
    updateProfile: async (data) => { const u = await authService.updateProfile(data); setUser((prev) => ({ ...prev, ...u })); return u; },
  }), [user, initializing, clearSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
