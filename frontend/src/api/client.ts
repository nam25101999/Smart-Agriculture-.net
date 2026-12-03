import type { LoginResponse, User } from './types';

// ----- Lưu phiên đăng nhập (localStorage có thể bị chặn: luôn bọc try/catch) -----
const STORAGE_KEY = 'smartfarm.session';

export interface Session { token: string; refreshToken: string; user: User; }

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let session: Session | null = loadSession();
const listeners = new Set<(s: Session | null) => void>();

export function getSession() { return session; }

export function setSession(next: Session | null) {
  session = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* bỏ qua: trình duyệt chặn lưu trữ */ }
  listeners.forEach((l) => l(next));
}

export function onSessionChange(listener: (s: Session | null) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// ----- Lỗi API (ProblemDetails) -----
export class ApiError extends Error {
  constructor(public status: number, message: string, public errors?: Record<string, string[]>) {
    super(message);
  }
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    const fieldErrors = body.errors as Record<string, string[]> | undefined;
    const first = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
    return new ApiError(res.status, body.detail ?? first ?? body.title ?? res.statusText, fieldErrors);
  } catch {
    return new ApiError(res.status, res.status === 429 ? 'Thao tác quá nhanh, vui lòng thử lại sau' : res.statusText || 'Lỗi kết nối');
  }
}

// ----- Làm mới token (chỉ chạy 1 lần dù nhiều request cùng hết hạn) -----
let refreshing: Promise<boolean> | null = null;

async function refreshToken(): Promise<boolean> {
  const current = session;
  if (!current) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as LoginResponse;
      setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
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

export function withQuery(path: string, query?: Query) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function send(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (session) headers.set('Authorization', `Bearer ${session.token}`);
  const res = await fetch(path, { ...init, headers });
  if (res.status === 401 && retry && session) {
    if (await refreshToken()) return send(path, init, false);
    setSession(null);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

export const api = {
  async get<T>(path: string, query?: Query): Promise<T> {
    return (await send(withQuery(path, query))).json();
  },
  async post<T = void>(path: string, body?: unknown): Promise<T> {
    const res = await send(path, {
      method: 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return res.status === 204 || res.headers.get('content-length') === '0' ? (undefined as T) : res.json();
  },
  async put<T>(path: string, body: unknown): Promise<T> {
    const res = await send(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.status === 204 ? (undefined as T) : res.json();
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    return (await send(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  },
  async del(path: string): Promise<void> {
    await send(path, { method: 'DELETE' });
  },
  async upload<T>(path: string, form: FormData): Promise<T> {
    return (await send(path, { method: 'POST', body: form })).json();
  },
  /** Tải file cần đăng nhập (Excel, PDF, ảnh QR...) dưới dạng Blob */
  async blob(path: string, query?: Query): Promise<Blob> {
    return (await send(withQuery(path, query))).blob();
  },
};

export async function login(email: string, password: string) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as LoginResponse;
  setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

export async function loginWithGoogle(idToken: string) {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as LoginResponse;
  setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
  return data.user;
}

export async function logout() {
  const current = session;
  setSession(null);
  if (current) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${current.token}` },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
    } catch { /* không quan trọng */ }
  }
}

/** Lưu Blob thành file trên máy người dùng */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Gọi API công khai (không gửi token), dùng cho quên / đặt lại mật khẩu */
export async function publicPost(path: string, body: unknown): Promise<void> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw await toError(res);
}
