import { create } from 'zustand';
import type { UserSummaryDTO } from '@ijtema/shared';

const CSRF_STORAGE_KEY = 'ijtema_csrf_token';

function loadStoredCsrf(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CSRF_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

function saveStoredCsrf(token: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (token) {
      sessionStorage.setItem(CSRF_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(CSRF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted browsers
  }
}

interface AuthState {
  accessToken: string | null;
  csrfToken: string | null;
  user: UserSummaryDTO | null;
  initialized: boolean;
  setSession: (payload: {
    accessToken: string;
    csrfToken?: string;
    user: UserSummaryDTO;
  }) => void;
  setUser: (user: UserSummaryDTO) => void;
  clearSession: () => void;
  setInitialized: (done: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  csrfToken: loadStoredCsrf(),
  user: null,
  initialized: false,
  setSession: ({ accessToken, csrfToken, user }) =>
    set((state) => {
      const nextCsrf = csrfToken ?? state.csrfToken;
      saveStoredCsrf(nextCsrf);
      return {
        accessToken,
        csrfToken: nextCsrf,
        user,
        initialized: true,
      };
    }),
  setUser: (user) => set({ user }),
  clearSession: () => {
    saveStoredCsrf(null);
    set({
      accessToken: null,
      csrfToken: null,
      user: null,
      initialized: true,
    });
  },
  setInitialized: (done) => set({ initialized: done }),
}));
