import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/endpoints';
import { ApiError, configureApi } from '../api/client';
import type { AccountSummary } from '../api/types';

interface StoredSession {
  token: string;
  user: AccountSummary;
  expiresAt: number;
}

interface AuthContextValue {
  user: AccountSummary | null;
  /** Set when the session ended on its own (expired token), so the login page can say why. */
  notice: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const STORAGE_KEY = 'sanitation.admin.session';
const AuthContext = createContext<AuthContextValue | null>(null);

// sessionStorage: the session ends when the tab is closed, which suits a back-office tool.
function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.token || parsed.expiresAt <= Date.now() || parsed.user?.role !== 'ADMIN') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<StoredSession | null>(() => readSession());
  const [notice, setNotice] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(session?.token ?? null);

  const endSession = useCallback((message: string | null) => {
    sessionStorage.removeItem(STORAGE_KEY);
    tokenRef.current = null;
    setSession(null);
    setNotice(message);
    queryClient.clear(); // nothing from this session should be visible to the next one
  }, [queryClient]);

  useEffect(() => {
    configureApi({
      getToken: () => tokenRef.current,
      onUnauthorized: () => endSession('Your session has expired. Please sign in again.'),
    });
  }, [endSession]);

  // Sign out at the moment the token expires instead of waiting for the next request to fail.
  useEffect(() => {
    if (!session) return;
    const remaining = session.expiresAt - Date.now();
    const timer = setTimeout(() => endSession('Your session has expired. Please sign in again.'), Math.max(remaining, 0));
    return () => clearTimeout(timer);
  }, [session, endSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email.trim(), password);
    if (res.user.role !== 'ADMIN') throw new ApiError(403, 'This portal is for administrators only.');
    const next: StoredSession = {
      token: res.accessToken,
      user: res.user,
      expiresAt: Date.now() + res.expiresIn * 1000,
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    tokenRef.current = next.token;
    setNotice(null);
    setSession(next);
  }, []);

  const logout = useCallback(() => endSession(null), [endSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, notice, login, logout }),
    [session, notice, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
