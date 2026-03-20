import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const stored = localStorage.getItem('uhi_user');
    const token  = localStorage.getItem('uhi_token');
    if (stored && token) {
      try { setUser(JSON.parse(stored)); } catch {}
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username, password) => {
    const { data } = await authAPI.login({ username, password });
    const { token, refreshToken, user: userData } = data.data;
    localStorage.setItem('uhi_token',   token);
    localStorage.setItem('uhi_refresh', refreshToken);
    localStorage.setItem('uhi_user',    JSON.stringify(userData));
    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(async () => {
    try { await authAPI.logout(); } catch {}
    localStorage.removeItem('uhi_token');
    localStorage.removeItem('uhi_refresh');
    localStorage.removeItem('uhi_user');
    setUser(null);
  }, []);

  const can = useCallback((roles) => {
    if (!user) return false;
    if (typeof roles === 'string') return user.role === roles || user.role === 'admin';
    return roles.includes(user.role) || user.role === 'admin';
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
