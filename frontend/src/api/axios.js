import axios from 'axios';
import { apiBase } from '../utils/format';

const api = axios.create({ baseURL: `${apiBase()}/api`, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // A failed login is a 401 too — never bounce the user off the login page for it.
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')
      && window.location.pathname !== '/login') {
      localStorage.removeItem('token');
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?next=${next}`;
    }
    return Promise.reject(error);
  },
);

export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || (error?.code === 'ECONNABORTED' ? 'Request timed out. Check your connection and try again.' : fallback);

export default api;
