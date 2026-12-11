import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { errorMessage } from '../api/axios';
import { toast } from 'react-hot-toast';

import { AuthContext } from './auth-context';
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (localStorage.getItem('token')) {
        try {
          const res = await api.get('/auth/me');
          if (!cancelled) setUser(res.data);
        } catch {
          localStorage.removeItem('token');
          if (!cancelled) setUser(null);
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    if (!isValidEmail(email || '')) { toast.error('Please enter a valid email address'); return false; }
    if (!password) { toast.error('Password is required'); return false; }
    try {
      const res = await api.post('/auth/login', { email: email.trim().toLowerCase(), password });
      const { token, ...profile } = res.data;
      localStorage.setItem('token', token);
      setUser(profile);
      toast.success('Welcome back!');
      return true;
    } catch (error) { toast.error(errorMessage(error, 'Login failed')); return false; }
  }, []);

  const register = useCallback(async (username, email, password) => {
    try {
      const res = await api.post('/auth/register', {
        username: username.trim().toLowerCase(), email: email.trim().toLowerCase(), password,
      });
      const { token, ...profile } = res.data;
      localStorage.setItem('token', token);
      setUser(profile);
      toast.success('Account created — welcome to MiniBlog!');
      return true;
    } catch (error) { toast.error(errorMessage(error, 'Registration failed')); return false; }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
    toast.success('Logged out');
  }, []);

  const value = useMemo(() => ({ user, setUser, login, register, logout, loading }),
    [user, login, register, logout, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
