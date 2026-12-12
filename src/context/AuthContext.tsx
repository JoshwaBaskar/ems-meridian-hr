import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, registerUnauthorizedHandler, setAccessToken } from '../services/api';
import type { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  initialized: boolean | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  bootstrapAdmin: (adminPassword: string, includeDemoRoles: boolean) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshSetupStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const { data } = await api.get<{ initialized: boolean }>('/auth/setup-status');
      setInitialized(data.initialized);
    } catch {
      setInitialized(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(logout);
    refreshSetupStatus();
  }, [logout, refreshSetupStatus]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: AuthUser }>('/auth/login', { email, password });
    setAccessToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const bootstrapAdmin = useCallback(async (adminPassword: string, includeDemoRoles: boolean) => {
    const { data } = await api.post<{ token: string; user: AuthUser }>('/auth/bootstrap', {
      adminPassword,
      includeDemoRoles,
    });
    setAccessToken(data.token);
    setUser(data.user);
    setInitialized(true);
    return data.user;
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get<{ user: AuthUser }>('/auth/me');
    setUser(data.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        initialized,
        loading,
        login,
        bootstrapAdmin,
        logout,
        refreshUser,
        refreshSetupStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
