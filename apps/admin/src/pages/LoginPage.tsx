import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loginSchema, forgotPasswordSchema, resetPasswordSchema } from '@ijtema/shared';
import { z } from 'zod';
import { authApi, type LoginOtpChallengePayload } from '../services/adminApi';
import { useAuthStore } from '../stores/useAuthStore';

type LoginValues = z.infer<typeof loginSchema>;
type ForgotValues = z.infer<typeof forgotPasswordSchema>;
type ResetValues = z.infer<typeof resetPasswordSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get('token');
  const setSession = useAuthStore((s) => s.setSession);

  const [mode, setMode] = useState<'login' | 'otp' | 'forgot' | 'reset'>(
    resetToken ? 'reset' : 'login',
  );
  const [serverError, setServerError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [otpChallenge, setOtpChallenge] = useState<LoginOtpChallengePayload | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);

  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const forgotForm = useForm<ForgotValues>({ resolver: zodResolver(forgotPasswordSchema) });
  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: resetToken || '', password: '' },
  });

  useEffect(() => {
    if (mode !== 'otp' || otpSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, otpSecondsLeft]);

  const onLogin = async (vals: LoginValues) => {
    setServerError('');
    setInfoMessage('');
    try {
      const res = await authApi.login(vals.email, vals.password);
      if ('otpRequired' in res.data && res.data.otpRequired) {
        setOtpChallenge(res.data);
        setOtpCode('');
        setOtpSecondsLeft(res.data.expiresInSeconds);
        setInfoMessage(
          res.message ||
            `Verification OTP sent from ${res.data.senderEmail} to ${res.data.email}.`,
        );
        setMode('otp');
        return;
      }
      setSession(res.data);
      navigate('/');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    const trimmed = otpCode.replace(/\D/g, '');
    if (trimmed.length !== 6) {
      setServerError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setServerError('');
    setVerifyingOtp(true);
    try {
      const res = await authApi.verifyLoginOtp(otpChallenge.otpToken, trimmed);
      setSession(res.data);
      navigate('/');
    } catch (err) {
      setServerError((err as Error).message);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const onResendOtp = async () => {
    if (!otpChallenge) return;
    setServerError('');
    setResendingOtp(true);
    try {
      const res = await authApi.resendLoginOtp(otpChallenge.otpToken);
      setOtpChallenge(res.data);
      setOtpCode('');
      setOtpSecondsLeft(res.data.expiresInSeconds);
      setInfoMessage(
        res.message ||
          `A new verification OTP has been sent from ${res.data.senderEmail} to ${res.data.email}.`,
      );
    } catch (err) {
      setServerError((err as Error).message);
    } finally {
      setResendingOtp(false);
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
              : mode === 'otp'
                ? 'Verify Login OTP'
                : mode === 'forgot'
                  ? 'Reset Admin Password'
                  : 'Choose a New Password'}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            {mode === 'otp' && otpChallenge
              ? `Sent from ${otpChallenge.senderEmail} to ${otpChallenge.email}.`
              : 'Authorized administrators, state coordinators, and editors only.'}
          </p>
        </div>

        {serverError && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]">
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

        {mode === 'otp' && otpChallenge && (
          <form onSubmit={onVerifyOtp} className="space-y-4">
            {otpChallenge.devOtp && (
              <div className="rounded-xl border border-[#C9A96E] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                SMTP is not configured locally. Development OTP from{' '}
                <span className="font-semibold">{otpChallenge.senderEmail}</span>:{' '}
                <span className="font-mono font-bold tracking-wider">{otpChallenge.devOtp}</span>
              </div>
            )}

            <div>
              <label htmlFor="admin-login-otp" className="mb-1 block text-sm font-semibold text-[#111827]">
                6-Digit Verification Code
              </label>
              <input
                id="admin-login-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-center font-mono text-lg font-bold tracking-[0.4em] text-[#111827]"
              />
              <p className="mt-1.5 text-xs text-[#475569]">
                {otpSecondsLeft > 0
                  ? `Code expires in ${Math.floor(otpSecondsLeft / 60)}:${String(otpSecondsLeft % 60).padStart(2, '0')}`
                  : 'Verification code expired. Request a new code below.'}
              </p>
            </div>

            <button
              type="submit"
              disabled={verifyingOtp || otpSecondsLeft === 0}
              className="min-h-[44px] w-full rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              {verifyingOtp ? 'Verifying...' : 'Verify & Sign In'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={resendingOtp}
                onClick={onResendOtp}
                className="min-h-[44px] text-xs font-semibold text-[#064E3B] hover:underline disabled:opacity-60"
              >
                {resendingOtp ? 'Sending...' : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setServerError('');
                  setInfoMessage('');
                  setOtpChallenge(null);
                  setOtpCode('');
                  setMode('login');
                }}
                className="min-h-[44px] text-xs font-semibold text-[#475569] hover:underline"
              >
                Use a different account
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
