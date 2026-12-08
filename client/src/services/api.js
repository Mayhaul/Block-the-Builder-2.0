import axios from 'axios';
import { API_BASE_URL } from '../config/env';

// Single axios instance for the whole app. It points at Express only.
// withCredentials makes the browser send and receive the session cookie on every request.
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// AuthContext registers a function here so a 401 response can clear the logged-in user.
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => { unauthorizedHandler = fn; };

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || '';
    // A 401 from login/register just means "wrong credentials", not "session expired".
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthCall && unauthorizedHandler) unauthorizedHandler();
    return Promise.reject(error);
  }
);

export class BackendNotConnectedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BackendNotConnectedError';
  }
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.name === 'BackendNotConnectedError') return error.message;
  const data = error.response?.data;
  if (data?.message) return data.message;
  if (data?.error) return typeof data.error === 'string' ? data.error : fallback;
  if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection or the API URL.';
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return error.message || fallback;
}

export default api;
