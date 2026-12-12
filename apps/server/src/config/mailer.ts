import nodemailer from 'nodemailer';
import { Setting } from '../models/index.js';
import { decryptSecret } from '../utils/secretBox.js';
import { env } from './env.js';
import { logger } from './logger.js';

export interface ResolvedSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  hasPassword: boolean;
  configured: boolean;
  loginOtpEnabled: boolean;
  source: 'database' | 'env' | 'none';
}

export async function resolveSmtpConfig(): Promise<ResolvedSmtpConfig> {
  const dbSettings = await Setting.findOne({ key: 'global' })
    .select('+smtpHost +smtpPort +smtpSecure +smtpUser +smtpPassEncrypted +smtpFrom +loginOtpEnabled')
    .lean();

  const dbPass = decryptSecret(dbSettings?.smtpPassEncrypted);
  const dbReady = Boolean(dbSettings?.smtpHost && dbSettings?.smtpUser && dbPass);
  if (dbReady && dbSettings) {
    return {
      host: dbSettings.smtpHost || '',
      port: dbSettings.smtpPort || 587,
      secure: Boolean(dbSettings.smtpSecure),
      user: dbSettings.smtpUser || '',
      pass: dbPass,
      from: dbSettings.smtpFrom || env.smtp.from || 'Ijtema India <no-reply@ijtema.in>',
      hasPassword: true,
      configured: true,
      loginOtpEnabled: !env.loginOtpDisabled && (dbSettings.loginOtpEnabled ?? true),
      source: 'database',
    };
  }

  const envReady = Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
  if (envReady) {
    return {
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      user: env.smtp.user,
      pass: env.smtp.pass,
      from: env.smtp.from || 'Ijtema India <no-reply@ijtema.in>',
      hasPassword: true,
      configured: true,
      loginOtpEnabled: !env.loginOtpDisabled && (dbSettings?.loginOtpEnabled ?? true),
      source: 'env',
    };
  }

  return {
    host: dbSettings?.smtpHost || '',
    port: dbSettings?.smtpPort || 587,
    secure: Boolean(dbSettings?.smtpSecure),
    user: dbSettings?.smtpUser || '',
    pass: '',
    from: dbSettings?.smtpFrom || env.smtp.from || 'Ijtema India <no-reply@ijtema.in>',
    hasPassword: false,
    configured: false,
    loginOtpEnabled: !env.loginOtpDisabled && (dbSettings?.loginOtpEnabled ?? true),
    source: 'none',
  };
}

export async function sendMail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
}): Promise<void> {
  const cfg = await resolveSmtpConfig();
  const fromAddress = params.from || cfg.from || env.smtp.from;

  if (!cfg.configured) {
    logger.info(
      { from: fromAddress, to: params.to, subject: params.subject, text: params.text },
      'SMTP not configured; transactional email logged locally',
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  await transporter.sendMail({
    from: fromAddress,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}

export async function sendMailWithExplicitConfig(params: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: params.host,
    port: params.port,
    secure: params.secure,
    auth: {
      user: params.user,
      pass: params.pass,
    },
  });

  await transporter.verify();
  await transporter.sendMail({
    from: params.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}
