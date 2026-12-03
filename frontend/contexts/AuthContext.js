'use client';
import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';

const AuthContext = createContext();

// Reads the JWT's expiry (ms) without verifying it; the server verifies.
// Returns null when the token has no exp, and 0 when it can't be decoded.
const tokenExpiry = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return 0;
  }
};

const isExpired = (token) => {
  const exp = tokenExpiry(token);
  return exp === 0 || (exp !== null && exp <= Date.now());
};

// setTimeout overflows above ~24.8 days; longer waits are re-armed on reload.
const MAX_TIMEOUT = 2_147_483_647;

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

  const expireSession = useCallback(() => {
    clearSession();
    setSessionExpired(true);
  }, [clearSession]);

  // The API client fires this when the server returns 401 for our token.
  useEffect(() => {
    window.addEventListener('auth:expired', expireSession);
    return () => window.removeEventListener('auth:expired', expireSession);
  }, [expireSession]);

  // End the session the moment the token expires, instead of leaving the UI
  // "signed in" until the next request fails. Timers pause while a laptop
  // sleeps, so also re-check whenever the tab becomes visible again.
  useEffect(() => {
    if (!token) return undefined;
    const exp = tokenExpiry(token);
    if (exp === null) return undefined;

    const remaining = exp - Date.now();
    if (remaining <= 0) {
      expireSession();
      return undefined;
    }
    const timer = setTimeout(expireSession, Math.min(remaining, MAX_TIMEOUT));
    const onVisible = () => {
      if (document.visibilityState === 'visible' && isExpired(token)) expireSession();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [token, expireSession]);

  // Keep tabs in sync: signing in or out in one tab applies to all of them.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== 'token' && event.key !== 'user') return;
      const storedToken = storage.get('token');
      const storedUser = storage.get('user');
      if (storedToken && storedUser && !isExpired(storedToken)) {
        try {
          setUser(JSON.parse(storedUser));
          setToken(storedToken);
          setSessionExpired(false);
          return;
        } catch {
          /* fall through to signed-out */
        }
      }
      setToken(null);
      setUser(null);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), []);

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
      value={{
        user,
        token,
        loading,
        sessionExpired,
        dismissSessionExpired,
        signup,
        login,
        logout,
        updateUser,
      }}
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
