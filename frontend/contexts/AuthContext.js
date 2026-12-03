'use client';
import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';

const AuthContext = createContext();

// Reads the JWT's expiry without verifying it (the server verifies). Used
// only to drop sessions that have obviously expired.
const isExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable (private mode) */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    storage.remove('token');
    storage.remove('user');
  }, []);

  useEffect(() => {
    const storedToken = storage.get('token');
    const storedUser = storage.get('user');

    if (storedToken && storedUser && !isExpired(storedToken)) {
      try {
        setUser(JSON.parse(storedUser));
        setToken(storedToken);
      } catch {
        clearSession();
      }
    } else if (storedToken) {
      clearSession();
    }
    setLoading(false);
  }, [clearSession]);

  // The API client fires this when the server returns 401 for our token.
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      setSessionExpired(true);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clearSession]);

  const startSession = useCallback((data) => {
    setToken(data.token);
    setUser(data.user);
    setSessionExpired(false);
    storage.set('token', data.token);
    storage.set('user', JSON.stringify(data.user));
    return data.user;
  }, []);

  const signup = useCallback(
    async (name, email, password) => {
      try {
        return { success: true, user: startSession(await api.signup(name, email, password)) };
      } catch (error) {
        return { success: false, error: error.details?.[0]?.message || error.message };
      }
    },
    [startSession],
  );

  const login = useCallback(
    async (email, password) => {
      try {
        return { success: true, user: startSession(await api.login(email, password)) };
      } catch (error) {
        return { success: false, error: error.details?.[0]?.message || error.message };
      }
    },
    [startSession],
  );

  const updateUser = useCallback((patch) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      storage.set('user', JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSessionExpired(false);
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{ user, token, loading, sessionExpired, signup, login, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
