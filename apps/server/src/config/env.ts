import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  timezone: process.env.APP_TIMEZONE ?? 'Asia/Kolkata',
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ijtema_india',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ??
    'dev-ijtema-india-access-secret-key-change-in-production-32',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ??
    'dev-ijtema-india-refresh-secret-key-change-in-production-32',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  cookieDomain:
    process.env.NODE_ENV === 'test' ? undefined : process.env.COOKIE_DOMAIN || undefined,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: ((): 'lax' | 'strict' | 'none' => {
    const raw = (process.env.COOKIE_SAME_SITE ?? 'lax').toLowerCase();
    if (raw === 'none' && process.env.COOKIE_SECURE === 'true') return 'none';
    if (raw === 'strict') return 'strict';
    return 'lax';
  })(),
  autoSeed: process.env.AUTO_SEED !== 'false',
  loginOtpEnabled: process.env.LOGIN_OTP_ENABLED === 'true',
  loginOtpDisabled: process.env.LOGIN_OTP_ENABLED === 'false',
  websiteUrl: process.env.WEBSITE_URL ?? 'http://localhost:5173',
  adminUrl: process.env.ADMIN_URL ?? 'http://localhost:5174',
  publicSiteUrl: process.env.PUBLIC_SITE_URL ?? 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  adminSetupName: process.env.ADMIN_SETUP_NAME ?? 'Portal Super Admin',
  adminSetupEmail: process.env.ADMIN_SETUP_EMAIL ?? 'admin@ijtemaindia.org',
  adminSetupPassword: process.env.ADMIN_SETUP_PASSWORD ?? 'Admin@Ijtema2026!',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
  },
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? 'Ijtema India <no-reply@ijtema.in>',
  },
};

export function validateRuntimeEnv(): void {
  if (env.nodeEnv !== 'production') return;

  const placeholderPrefixes = ['dev-ijtema-india-', 'local-dev-', 'replace-with-strong-'];
  const checkSecret = (name: string, val: string) => {
    if (!val || val.length < 32 || placeholderPrefixes.some((p) => val.startsWith(p))) {
      throw new Error(
        `${name} must be configured to a strong random secret (>= 32 chars) in production.`,
      );
    }
  };

  checkSecret('JWT_ACCESS_SECRET', env.jwtAccessSecret);
  checkSecret('JWT_REFRESH_SECRET', env.jwtRefreshSecret);

  if (!process.env.MONGODB_URI && !env.useInMemoryDb) {
    throw new Error('MONGODB_URI is required in production.');
  }
}
