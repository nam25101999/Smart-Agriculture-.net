import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getFormatLang } from '../utils/format';
import type { LoginResponse, User } from './types';

// SecureStore không có trên web (chỉ dùng web để xem thử) => dùng localStorage
const store = Platform.OS === 'web'
  ? {
      getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
      setItemAsync: async (k: string, v: string) => { globalThis.localStorage?.setItem(k, v); },
      deleteItemAsync: async (k: string) => { globalThis.localStorage?.removeItem(k); },
    }
  : SecureStore;

// Token lưu trong SecureStore (Keychain / Keystore), không lưu dạng thường
const SESSION_KEY = 'smartfarm.session';
const SERVER_KEY = 'smartfarm.server';

export interface Session { token: string; refreshToken: string; user: User; }

let baseUrl = '';
let session: Session | null = null;
const listeners = new Set<(s: Session | null) => void>();

export const getBaseUrl = () => baseUrl;
export const getSession = () => session;

/** Đọc địa chỉ máy chủ và phiên đăng nhập đã lưu (gọi 1 lần khi mở app) */
export async function restore() {
  try {
    baseUrl = (await store.getItemAsync(SERVER_KEY)) ?? '';
    const raw = await store.getItemAsync(SESSION_KEY);
    session = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    session = null;
  }
  return { baseUrl, session };
}

export async function setBaseUrl(url: string) {
  baseUrl = url.trim().replace(/\/+$/, '');
  await store.setItemAsync(SERVER_KEY, baseUrl);
}

async function setSession(next: Session | null) {
  session = next;
  listeners.forEach((l) => l(next));
  try {
    if (next) await store.setItemAsync(SESSION_KEY, JSON.stringify(next));
    else await store.deleteItemAsync(SESSION_KEY);
  } catch { /* bỏ qua */ }
}

export function onSessionChange(listener: (s: Session | null) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Đường dẫn tương đối của API (vd. /uploads/...) → URL đầy đủ */
export const absoluteUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${baseUrl}${path}`);

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function toError(res: Response): Promise<ApiError> {
  const en = getFormatLang() === 'en';
  try {
    const body = await res.json();
    const first = body.errors ? (Object.values(body.errors).flat()[0] as string) : undefined;
    return new ApiError(res.status, body.detail ?? first ?? body.title ?? (en ? `Error ${res.status}` : `Lỗi ${res.status}`));
  } catch {
    return new ApiError(
      res.status,
      res.status === 429
        ? (en ? 'Too many requests, try again later' : 'Thao tác quá nhanh, thử lại sau')
        : (en ? `Error ${res.status}` : `Lỗi ${res.status}`),
    );
  }
}

let refreshing: Promise<boolean> | null = null;
function refreshToken(): Promise<boolean> {
  const current = session;
  if (!current) return Promise.resolve(false);
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${baseUrl}/api/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as LoginResponse;
      await setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

type Query = Record<string, string | number | boolean | null | undefined>;
const withQuery = (path: string, query?: Query) => {
  if (!query) return path;
  const qs = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
  return qs ? `${path}?${qs}` : path;
};

async function send(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const en = getFormatLang() === 'en';
  if (!baseUrl) throw new ApiError(0, en ? 'Server URL not configured' : 'Chưa cấu hình địa chỉ máy chủ');
  const headers = new Headers(init.headers);
  if (session) headers.set('Authorization', `Bearer ${session.token}`);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, en ? 'Cannot connect to server. Check network and URL.' : 'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ máy chủ.');
  }
  if (res.status === 401 && retry && session) {
    if (await refreshToken()) return send(path, init, false);
    await setSession(null);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

const jsonReq = (method: string, path: string, body?: unknown) =>
  send(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const api = {
  get: async <T>(path: string, query?: Query): Promise<T> => (await send(withQuery(path, query))).json(),
  post: async <T = void>(path: string, body?: unknown): Promise<T> => {
    const res = await jsonReq('POST', path, body);
    return res.status === 204 ? (undefined as T) : res.json();
  },
  put: async <T = void>(path: string, body?: unknown): Promise<T> => {
    const res = await jsonReq('PUT', path, body);
    return res.status === 204 ? (undefined as T) : res.json();
  },
  patch: async <T = void>(path: string, body?: unknown): Promise<T> => {
    const res = await jsonReq('PATCH', path, body);
    return res.status === 204 ? (undefined as T) : res.json();
  },
  del: async (path: string): Promise<void> => { await send(path, { method: 'DELETE' }); },
  upload: async <T>(path: string, form: FormData): Promise<T> => (await send(path, { method: 'POST', body: form })).json(),
  dataUri: async (path: string): Promise<string> => {
    const res = await send(path);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(blob);
    });
  },
};

export async function login(server: string, email: string, password: string) {
  await setBaseUrl(server);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new ApiError(0, getFormatLang() === 'en'
      ? 'Cannot reach server. Check URL (e.g. http://192.168.1.10:5153).'
      : 'Không kết nối được máy chủ. Kiểm tra địa chỉ (vd. http://192.168.1.10:5153).');
  }
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as LoginResponse;
  await setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

export async function loginWithGoogle(server: string, idToken: string) {
  await setBaseUrl(server);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
  } catch {
    throw new ApiError(0, getFormatLang() === 'en' ? 'Cannot reach server. Check network and URL.' : 'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ máy chủ.');
  }
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as LoginResponse;
  await setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

export async function requestPasswordOtp(server: string, email: string) {
  await setBaseUrl(server);
  return api.post('/api/auth/forgot-password', { email });
}

export async function resetPasswordWithOtp(server: string, email: string, token: string, newPassword: string) {
  await setBaseUrl(server);
  return api.post('/api/auth/reset-password', { email, token, newPassword });
}

export async function register(server: string, fullName: string, email: string, password: string, phoneNumber?: string) {
  await setBaseUrl(server);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, password, phoneNumber: phoneNumber || null }),
    });
  } catch {
    throw new ApiError(0, getFormatLang() === 'en'
      ? 'Cannot reach server. Check URL (e.g. http://192.168.1.10:5153).'
      : 'Không kết nối được máy chủ. Kiểm tra địa chỉ (vd. http://192.168.1.10:5153).');
  }
  if (!res.ok) throw await toError(res);
  return login(server, email, password);
}

export async function logout() {
  const current = session;
  await setSession(null);
  if (current) {
    fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${current.token}` },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    }).catch(() => {});
  }
}
