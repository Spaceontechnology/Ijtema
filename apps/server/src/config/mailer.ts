import nodemailer from 'nodemailer';
import { env } from './env.js';
import { logger } from './logger.js';

const hasSmtp = Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);

const transporter = hasSmtp
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    })
  : null;

export async function sendMail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  if (!transporter) {
    logger.info(
      { to: params.to, subject: params.subject, text: params.text },
      'SMTP not configured; transactional email logged locally',
    );
    return;
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}
