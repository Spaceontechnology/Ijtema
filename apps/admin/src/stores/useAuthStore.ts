import { create } from 'zustand';
import type { UserSummaryDTO } from '@ijtema/shared';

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
  clearSession: () => void;
  setInitialized: (done: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  csrfToken: null,
  user: null,
  initialized: false,
  setSession: ({ accessToken, csrfToken, user }) =>
    set((state) => ({
      accessToken,
      csrfToken: csrfToken ?? state.csrfToken,
      user,
      initialized: true,
    })),
  clearSession: () =>
    set({
      accessToken: null,
      csrfToken: null,
      user: null,
      initialized: true,
    }),
  setInitialized: (done) => set({ initialized: done }),
}));
