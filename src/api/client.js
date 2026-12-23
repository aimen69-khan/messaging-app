import axios from 'axios';

const TOKEN_KEY = 'pulsechat_token';

export const API_URL = import.meta.env.VITE_API_URL || '/api';
export const UPLOADS_URL = import.meta.env.VITE_UPLOADS_URL || '';

/** Prefixes upload paths served by the backend ("" in dev — same origin). */
export const fileUrl = (path) => {
  if (!path) return '';
  if (/^(https?:|data:)/.test(path)) return path;
  return `${UPLOADS_URL}${path}`;
};

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto sign-out on expired/invalid sessions (except on the auth endpoints
// themselves, where a 401 is just "wrong credentials")
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      clearToken();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/** Extracts a human-friendly message from an axios error. */
export const apiError = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  'Something went wrong. Please try again.';

export default api;
