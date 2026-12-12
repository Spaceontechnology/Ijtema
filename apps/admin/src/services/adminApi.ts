import type { ApiResponse, UserSummaryDTO } from '@ijtema/shared';
import { useAuthStore } from '../stores/useAuthStore';

function resolveApiBase(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (!configured) return '/api/v1';
  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1';
    const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured);
    if (!isPageLocal && pointsToLocalhost) {
      return '/api/v1';
    }
  }
  return configured;
}

const API_BASE = resolveApiBase();

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;
  const csrf = useAuthStore.getState().csrfToken || readCookie('csrf_token');
  if (!csrf) return false;

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrf,
        },
      });
      if (!res.ok) return false;
      const body = await parseJsonSafe<{
        data?: { accessToken?: string; csrfToken?: string; user?: UserSummaryDTO };
      }>(res);
      if (body?.data?.accessToken && body?.data?.user) {
        useAuthStore.getState().setSession({
          accessToken: body.data.accessToken,
          csrfToken: body.data.csrfToken,
          user: body.data.user,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<ApiResponse<T>> {
  const state = useAuthStore.getState();
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (state.accessToken) {
    headers.set('Authorization', `Bearer ${state.accessToken}`);
  }
  const csrf = state.csrfToken || readCookie('csrf_token');
  if (csrf && options.method && !['GET', 'HEAD', 'OPTIONS'].includes(options.method.toUpperCase())) {
    headers.set('x-csrf-token', csrf);
  }

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !options.skipAuthRefresh) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      const nextToken = useAuthStore.getState().accessToken;
      if (nextToken) headers.set('Authorization', `Bearer ${nextToken}`);
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });
    } else {
      useAuthStore.getState().clearSession();
    }
  }

  const body = await parseJsonSafe<ApiResponse<T> & { message?: string }>(res);
  if (!body) {
    throw new Error(
      `API returned a non-JSON response (HTTP ${res.status}). Ensure /api/v1 reaches the backend server.`,
    );
  }
  if (!res.ok) {
    throw new Error(body?.message || `Request failed (${res.status})`);
  }
  return body as ApiResponse<T>;
}

export interface LoginSessionPayload {
  otpRequired?: false;
  accessToken: string;
  csrfToken: string;
  user: UserSummaryDTO;
}

export interface LoginOtpChallengePayload {
  otpRequired: true;
  otpToken: string;
  email: string;
  senderEmail: string;
  expiresInSeconds: number;
  devOtp?: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<LoginSessionPayload | LoginOtpChallengePayload>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuthRefresh: true,
      },
    ),
  verifyLoginOtp: (otpToken: string, otp: string) =>
    apiRequest<LoginSessionPayload>(
      '/auth/verify-login-otp',
      {
        method: 'POST',
        body: JSON.stringify({ otpToken, otp }),
        skipAuthRefresh: true,
      },
    ),
  resendLoginOtp: (otpToken: string) =>
    apiRequest<LoginOtpChallengePayload>(
      '/auth/resend-login-otp',
      {
        method: 'POST',
        body: JSON.stringify({ otpToken }),
        skipAuthRefresh: true,
      },
    ),
  logout: () =>
    apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true }),
  logoutAll: () =>
    apiRequest('/auth/logout-all', { method: 'POST', skipAuthRefresh: true }),
  me: () => apiRequest<UserSummaryDTO>('/auth/me'),
  refreshSession: () => tryRefresh(),
  forgotPassword: (email: string) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    }),
  resetPassword: (token: string, password: string) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
      skipAuthRefresh: true,
    }),
};
