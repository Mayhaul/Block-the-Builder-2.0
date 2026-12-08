import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Starts as true: we don't know yet whether the session cookie is still valid.
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    // If any later request gets a 401, the session is gone, so forget the user.
    setUnauthorizedHandler(() => setUser(null));

    // On startup, ask the backend who (if anyone) the session cookie belongs to.
    const checkSession = async () => {
      try {
        setUser(await authService.me());
      } catch {
        setUser(null);
      } finally {
        setInitializing(false);
      }
    };
    checkSession();
  }, []);

  const login = async (credentials) => {
    const loggedInUser = await authService.login(credentials);
    setUser(loggedInUser);
    return loggedInUser;
  };

  // Returns the new user if the backend logged them in, otherwise null.
  const register = async (formData) => {
    const newUser = await authService.register(formData);
    if (newUser) setUser(newUser);
    return newUser;
  };

  // If the request fails, the user stays logged in (the session still exists on the server).
  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const updateProfile = async (formData) => {
    const updatedUser = await authService.updateProfile(formData);
    setUser((prev) => ({ ...prev, ...updatedUser }));
    return updatedUser;
  };

  const value = {
    user,
    initializing,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
