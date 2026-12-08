import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api/client';
import { clearStoredAuth, loadStoredAuth, saveStoredAuth, type StoredAuth } from './authStorage';
import type { LoginInput, RegisterInput, TokenResponse, UserResponse } from './types';

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(null);

  useEffect(() => {
    setAuth(loadStoredAuth());
  }, []);

  function persist(result: TokenResponse) {
    const stored: StoredAuth = { token: result.access_token, user: result.user };
    saveStoredAuth(stored);
    setAuth(stored);
  }

  async function login(input: LoginInput) {
    persist(await api.login(input));
  }

  async function register(input: RegisterInput) {
    persist(await api.register(input));
  }

  function logout() {
    // Access tokens are stateless; there's nothing to revoke server-side.
    // The /auth/logout call is a no-op kept for API symmetry.
    api.logout().catch(() => {});
    clearStoredAuth();
    setAuth(null);
  }

  return (
    <AuthContext.Provider
      value={{ user: auth?.user ?? null, token: auth?.token ?? null, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
