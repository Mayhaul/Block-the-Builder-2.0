import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import { USE_MOCK_DATA } from '../config/env';
import { mockDelay } from '../mocks/mockStore';
import { tokenStore } from './tokenStore';

// Expected (PLACEHOLDER) contract: login/register -> { token, user }, me -> { user }
const MOCK_USER_KEY = 'btb_mock_user';
const MOCK_TOKEN = 'dev-mock-token';
const readMockUser = () => { try { return JSON.parse(localStorage.getItem(MOCK_USER_KEY)); } catch { return null; } };
const writeMockUser = (u) => { try { localStorage.setItem(MOCK_USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } };

const mockSession = (email, name) => {
  const user = { id: 'mock-user', name: name || email.split('@')[0], email, createdAt: new Date().toISOString(), isMock: true };
  writeMockUser(user);
  return { token: MOCK_TOKEN, user };
};

const unwrapUser = (data) => data.user || data;

export const authService = {
  async login({ email, password }) {
    if (USE_MOCK_DATA) { await mockDelay(); return mockSession(email); }
    const { data } = await api.post(ENDPOINTS.auth.login, { email, password });
    return { token: data.token, user: unwrapUser(data) };
  },

  async register({ name, email, password }) {
    if (USE_MOCK_DATA) { await mockDelay(); return mockSession(email, name); }
    const { data } = await api.post(ENDPOINTS.auth.register, { name, email, password });
    return { token: data.token, user: unwrapUser(data) };
  },

  async me() {
    if (USE_MOCK_DATA) {
      await mockDelay(150);
      const u = tokenStore.get() === MOCK_TOKEN ? readMockUser() : null;
      if (!u) throw new Error('No session');
      return u;
    }
    const { data } = await api.get(ENDPOINTS.auth.me);
    return unwrapUser(data);
  },

  async logout() {
    if (USE_MOCK_DATA) return;
    try { await api.post(ENDPOINTS.auth.logout); } catch { /* token is cleared locally regardless */ }
  },

  async forgotPassword({ email }) {
    if (USE_MOCK_DATA) { await mockDelay(); return { message: 'Mock mode: no email was sent because no backend is connected.', isMock: true }; }
    const { data } = await api.post(ENDPOINTS.auth.forgotPassword, { email });
    return { message: data?.message || 'If an account exists for that email, a reset link is on its way.' };
  },

  async changePassword({ currentPassword, newPassword }) {
    if (USE_MOCK_DATA) { await mockDelay(); return { message: 'Mock mode: password was NOT changed (no backend connected).', isMock: true }; }
    const { data } = await api.post(ENDPOINTS.auth.changePassword, { currentPassword, newPassword });
    return { message: data?.message || 'Password updated.' };
  },

  async updateProfile({ name }) {
    if (USE_MOCK_DATA) {
      await mockDelay();
      const u = { ...readMockUser(), name };
      writeMockUser(u);
      return u;
    }
    const { data } = await api.patch(ENDPOINTS.auth.updateProfile, { name });
    return unwrapUser(data);
  },
};
