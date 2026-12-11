import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loginSchema, forgotPasswordSchema, resetPasswordSchema } from '@ijtema/shared';
import { z } from 'zod';
import { authApi } from '../services/adminApi';
import { useAuthStore } from '../stores/useAuthStore';

type LoginValues = z.infer<typeof loginSchema>;
type ForgotValues = z.infer<typeof forgotPasswordSchema>;
type ResetValues = z.infer<typeof resetPasswordSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get('token');
  const setSession = useAuthStore((s) => s.setSession);

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>(
    resetToken ? 'reset' : 'login',
  );
  const [serverError, setServerError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const forgotForm = useForm<ForgotValues>({ resolver: zodResolver(forgotPasswordSchema) });
  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: resetToken || '', password: '' },
  });

  const onLogin = async (vals: LoginValues) => {
    setServerError('');
    try {
      const res = await authApi.login(vals.email, vals.password);
      setSession(res.data);
      navigate('/');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  const onForgot = async (vals: ForgotValues) => {
    setServerError('');
    try {
      const res = await authApi.forgotPassword(vals.email);
      setInfoMessage(res.message || 'Reset instructions sent if account exists.');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  const onReset = async (vals: ResetValues) => {
    setServerError('');
    try {
      const res = await authApi.resetPassword(vals.token, vals.password);
      setInfoMessage(res.message || 'Password updated.');
      setMode('login');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAF9] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
        <div className="mb-6">
          <picture className="inline-block">
            <source srcSet="/images/logo-light.webp" type="image/webp" />
            <img
              src="/images/logo-light.png"
              alt="Ijtema India"
              width={1020}
              height={379}
              className="h-11 w-auto object-contain"
            />
          </picture>
          <h1 className="mt-4 text-2xl font-bold text-[#111827]">
            {mode === 'login'
              ? 'Ijtema India Admin Sign In'
              : mode === 'forgot'
                ? 'Reset Admin Password'
                : 'Choose a New Password'}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Authorized administrators, state coordinators, and editors only.
          </p>
        </div>

        {serverError && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">
            {serverError}
          </div>
        )}
        {infoMessage && (
          <div role="status" className="mb-4 rounded-xl border border-[#047857]/30 bg-[#E8F5EC] p-3 text-sm text-[#064E3B]">
            {infoMessage}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1 block text-sm font-semibold">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="email@example.com"
                {...loginForm.register('email')}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              {loginForm.formState.errors.email && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-sm font-semibold">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter password"
                {...loginForm.register('password')}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              {loginForm.formState.errors.password && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loginForm.formState.isSubmitting}
              className="min-h-[44px] w-full rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>

            <div className="pt-1 text-right">
              <button
                type="button"
                onClick={() => {
                  setServerError('');
                  setMode('forgot');
                }}
                className="text-xs font-semibold text-[#064E3B] hover:underline"
              >
                Forgot password?
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="mb-1 block text-sm font-semibold">
                Account Email
              </label>
              <input
                id="forgot-email"
                type="email"
                placeholder="email@example.com"
                {...forgotForm.register('email')}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
            >
              Send Reset Link
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#475569]"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-4">
            <div>
              <label htmlFor="reset-token" className="mb-1 block text-sm font-semibold">
                Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                {...resetForm.register('token')}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-1 block text-sm font-semibold">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                {...resetForm.register('password')}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
