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

function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildTransactionalEmailHtml(params: {
  title: string;
  greeting: string;
  bodyLines: string[];
  details?: Array<{ label: string; value: string }>;
  footerNote?: string;
  siteUrl?: string;
}): string {
  const baseUrl = (params.siteUrl || env.publicSiteUrl || 'https://ijtema.in').replace(/\/$/, '');
  const detailRows = (params.details ?? [])
    .map(
      (d) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;color:#475569;width:36%;">${escapeEmailHtml(d.label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;color:#111827;">${escapeEmailHtml(d.value)}</td>
        </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background-color:#F4F4F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:36px 40px;text-align:left;">
            <tr>
              <td style="padding-bottom:22px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:10px;">
                      <img src="${escapeEmailHtml(baseUrl)}/icons/logo-mark.png" alt="Ijtema India" width="24" height="24" style="display:block;border:0;width:24px;height:24px;" />
                    </td>
                    <td style="vertical-align:middle;font-size:16px;font-weight:700;color:#064E3B;">
                      Ijtema India
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:14px;">
                <h1 style="margin:0;font-size:22px;font-weight:700;line-height:1.3;color:#111827;">
                  ${escapeEmailHtml(params.title)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:12px;font-size:15px;line-height:1.55;color:#111827;">
                ${escapeEmailHtml(params.greeting)}
              </td>
            </tr>
            ${params.bodyLines
              .map(
                (line) => `<tr>
              <td style="padding-bottom:12px;font-size:14px;line-height:1.6;color:#334155;">
                ${escapeEmailHtml(line)}
              </td>
            </tr>`,
              )
              .join('')}
            ${
              detailRows
                ? `<tr>
              <td style="padding:8px 0 18px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAF9;border:1px solid #E2E8F0;border-radius:8px;border-collapse:collapse;">
                  ${detailRows}
                </table>
              </td>
            </tr>`
                : ''
            }
            <tr>
              <td style="padding-top:10px;border-top:1px solid #E2E8F0;font-size:13px;line-height:1.5;color:#475569;">
                ${escapeEmailHtml(params.footerNote || 'JazakAllahu Khayran for serving the community through Ijtema India.')}
                <br />
                <a href="${escapeEmailHtml(baseUrl)}" style="color:#064E3B;font-weight:600;text-decoration:underline;">${escapeEmailHtml(baseUrl)}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
