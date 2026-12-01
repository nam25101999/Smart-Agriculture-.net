import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession, login as apiLogin, logout as apiLogout, onSessionChange, setSession as setSessionStore, type Session } from '../api/client';
import type { User } from '../api/types';

interface AuthState {
  user: User | null;
  token: string | null;
  canManage: boolean; // Admin hoặc Manager
  isAdmin: boolean;
  updateUser: (u: User) => void;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(getSession());
  useEffect(() => onSessionChange(setSession), []);

  const user = session?.user ?? null;
  const value: AuthState = {
    user,
    token: session?.token ?? null,
    canManage: user?.role === 'Admin' || user?.role === 'Manager',
    isAdmin: user?.role === 'Admin',
    updateUser: (u: User) => { if (session) setSessionStore({ ...session, user: { ...session.user, ...u } }); },
    login: apiLogin,
    logout: apiLogout,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong AuthProvider');
  return ctx;
}
