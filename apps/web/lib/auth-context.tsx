"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@thumbnail-ai/shared";
import { apiFetch, ApiError } from "./api";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<string | null>;
  /** Fetch wrapper that attaches the current access token and retries once after a silent refresh on 401. */
  authFetch: <T>(path: string, opts?: Parameters<typeof apiFetch>[1]) => Promise<T>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface TokenResponse {
  user: User;
  accessToken: string;
  expiresIn: number;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, accessToken: null, loading: true });
  const tokenRef = useRef<string | null>(null);

  const applyTokenResponse = useCallback((res: TokenResponse) => {
    tokenRef.current = res.accessToken;
    setState({ user: res.user, accessToken: res.accessToken, loading: false });
  }, []);

  const refresh = useCallback(async (): Promise<string | null> => {
    try {
      const res = await apiFetch<TokenResponse>("/api/auth/refresh", { method: "POST" });
      applyTokenResponse(res);
      return res.accessToken;
    } catch {
      tokenRef.current = null;
      setState({ user: null, accessToken: null, loading: false });
      return null;
    }
  }, [applyTokenResponse]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<TokenResponse>("/api/auth/login", { method: "POST", body: { email, password } });
      applyTokenResponse(res);
    },
    [applyTokenResponse],
  );

  const signup = useCallback(
    async (email: string, password: string, name: string) => {
      const res = await apiFetch<TokenResponse>("/api/auth/signup", { method: "POST", body: { email, password, name } });
      applyTokenResponse(res);
    },
    [applyTokenResponse],
  );

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    tokenRef.current = null;
    setState({ user: null, accessToken: null, loading: false });
  }, []);

  const authFetch = useCallback(
    async <T,>(path: string, opts: Parameters<typeof apiFetch>[1] = {}): Promise<T> => {
      try {
        return await apiFetch<T>(path, { ...opts, token: tokenRef.current ?? undefined });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          const newToken = await refresh();
          if (newToken) return apiFetch<T>(path, { ...opts, token: newToken });
        }
        throw err;
      }
    },
    [refresh],
  );

  const setUser = useCallback((user: User) => setState((s) => ({ ...s, user })), []);

  return (
    <AuthContext.Provider value={{ ...state, login, signup, logout, refresh, authFetch, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
