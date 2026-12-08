import api from './api';
import { ENDPOINTS } from '../config/endpoints';

// Session-based auth (Express + Passport). The browser keeps the session cookie by itself,
// so nothing in this file has to store or attach login credentials by hand.
//
// Expected (PLACEHOLDER) backend responses:
//   POST /auth/login     -> { user }
//   POST /auth/register  -> { user } if the new user is logged in right away, otherwise no user (e.g. { message })
//   GET  /auth/me        -> { user } while the session is valid (401 otherwise)
//   POST /auth/logout    -> any 2xx response (the backend destroys the session)

// Mock mode only (VITE_USE_MOCK_DATA=true): a fake user saved in the browser stands in for the
// server session, so the UI can be developed without a backend. Real mode never touches this.


const startMockSession = (email, name) => {
  const user = { id: 'mock-user', name: name || email.split('@')[0], email, createdAt: new Date().toISOString(), isMock: true };
  return user;
};

// Only used by updateProfile: accepts either { user } or a bare user object.
const unwrapUser = (data) => data.user || data;

export const authService = {
  // Returns the logged-in user.
  async login({ email, password }) {
    const { data } = await api.post(ENDPOINTS.auth.login, { email, password });
    if (!data?.user) throw new Error('Login response did not include a user.');
    return data.user;
  },

  // Returns the user if the backend logged them in, or null if they still need to log in.
  async register({ name, email, password }) {
    const { data } = await api.post(ENDPOINTS.auth.register, { name, email, password });
    return data?.user || null;
  },

  // Returns the user for the current session, or null. A 401 makes this throw.
  async me() {
    const { data } = await api.get(ENDPOINTS.auth.me);
    return data?.user || null;
  },

  async logout() {
    await api.post(ENDPOINTS.auth.logout);
  },

  async forgotPassword({ email }) {
    const { data } = await api.post(ENDPOINTS.auth.forgotPassword, { email });
    return { message: data?.message || 'If an account exists for that email, a reset link is on its way.' };
  },

  async changePassword({ currentPassword, newPassword }) {
    const { data } = await api.post(ENDPOINTS.auth.changePassword, { currentPassword, newPassword });
    return { message: data?.message || 'Password updated.' };
  },

  async updateProfile({ name }) {
    const { data } = await api.patch(ENDPOINTS.auth.updateProfile, { name });
    return unwrapUser(data);
  },
};
