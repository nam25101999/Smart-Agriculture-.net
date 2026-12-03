import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getBaseUrl, getSession, login as apiLogin, loginWithGoogle as apiGoogleLogin, logout as apiLogout, register as apiRegister, onSessionChange, restore, type Session } from '../api/client';
import type { User } from '../api/types';
import { unregisterPushAsync } from '../push';

interface AuthState {
  ready: boolean;
  user: User | null;
  server: string;
  canManage: boolean;
  login: (server: string, email: string, password: string) => Promise<User>;
  loginWithGoogle: (server: string, idToken: string) => Promise<User>;
  register: (server: string, fullName: string, email: string, password: string, phoneNumber?: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(getSession());

  useEffect(() => {
    restore().then(({ session: s }) => { setSession(s); setReady(true); });
    return onSessionChange(setSession);
  }, []);

  const user = session?.user ?? null;
  return (
    <AuthContext.Provider value={{
      ready, user, server: getBaseUrl(),
      canManage: user?.role === 'Admin' || user?.role === 'Manager',
      login: apiLogin, loginWithGoogle: apiGoogleLogin, register: apiRegister,
      // Huỷ nhận thông báo trên máy này trước, khi còn token đăng nhập
      logout: async () => { await unregisterPushAsync(); await apiLogout(); },
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong AuthProvider');
  return ctx;
}
