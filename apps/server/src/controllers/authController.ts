import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  resendLoginOtpSchema,
  resetPasswordSchema,
  verifyLoginOtpSchema,
} from '@ijtema/shared';
import { env } from '../config/env.js';
import { resolveSmtpConfig, sendMail } from '../config/mailer.js';
import { User, type IRole, type IUser } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { recordActivityLog } from '../utils/audit.js';
import { resolveEffectivePermissions } from '../middleware/auth.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId, type: 'access' }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string, familyId: string): string {
  return jwt.sign(
    { sub: userId, familyId, type: 'refresh', jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    {
      expiresIn: env.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'],
    },
  );
}

function setAuthCookies(res: Response, refreshToken: string, csrfToken: string): void {
  const commonCookieOptions = {
    domain: env.cookieDomain,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };

  res.cookie('refresh_token', refreshToken, {
    ...commonCookieOptions,
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie('csrf_token', csrfToken, {
    ...commonCookieOptions,
    httpOnly: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response): void {
  const commonCookieOptions = {
    domain: env.cookieDomain,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };
  res.clearCookie('refresh_token', commonCookieOptions);
  res.clearCookie('csrf_token', commonCookieOptions);
}

function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.length <= 2 ? local.slice(0, 1) : `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}`;
  return `${visible}@${domain}`;
}

function extractSenderEmail(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  return match ? match[1] : fromHeader;
}

function constantTimeHashEquals(rawValue: string, expectedHexHash: string): boolean {
  const actual = Buffer.from(hashToken(rawValue), 'hex');
  const expected = Buffer.from(expectedHexHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function serializeUserProfile(user: IUser) {
  const role = user.role as unknown as IRole;
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: {
      _id: String(role._id),
      name: role.name,
      slug: role.slug,
      permissions: resolveEffectivePermissions(
        role.slug,
        role.permissionCodes,
        user.revokedPermissions,
      ),
    },
    revokedPermissions: user.revokedPermissions ?? [],
    assignedStates: user.assignedStates,
    assignedDistricts: user.assignedDistricts,
    assignedEvents: user.assignedEvents,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    lastActiveAt: user.lastActiveAt,
  };
}

function getClientMeta(req: Request) {
  const userAgent = String(req.headers['user-agent'] ?? '').slice(0, 200);
  const ip = req.ip || req.socket.remoteAddress || '';
  return { userAgent, ip };
}

async function issueSessionResponse(
  req: Request,
  res: Response,
  user: IUser,
  summary: string,
): Promise<void> {
  const familyId = crypto.randomUUID();
  const accessToken = signAccessToken(String(user._id));
  const refreshToken = signRefreshToken(String(user._id), familyId);
  const csrfToken = crypto.randomBytes(24).toString('hex');

  const now = new Date();
  const { userAgent, ip } = getClientMeta(req);
  const activeTokens = (user.refreshTokens ?? []).filter((t) => t.expiresAt > now);
  activeTokens.push({
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdAt: now,
    lastUsedAt: now,
    userAgent,
    ip,
  });

  user.refreshTokens = activeTokens.slice(-10);
  user.lastLoginAt = now;
  user.lastActiveAt = now;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();

  setAuthCookies(res, refreshToken, csrfToken);

  await recordActivityLog({
    req,
    actorId: String(user._id),
    actorName: user.name,
    actorEmail: user.email,
    action: 'auth.login',
    entityType: 'User',
    entityId: String(user._id),
    summary,
  });

  res.json({
    success: true,
    data: {
      accessToken,
      csrfToken,
      user: serializeUserProfile(user),
    },
  });
}

async function createAndSendLoginOtp(user: IUser) {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const challengeId = crypto.randomUUID();
  const ttlMinutes = 10;

  user.loginOtpHash = hashToken(otp);
  user.loginOtpExpiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  user.loginOtpAttempts = 0;
  user.loginOtpTokenId = challengeId;
  user.lastOtpSentAt = new Date();
  await user.save();

  const otpToken = jwt.sign(
    { sub: String(user._id), type: 'login_otp', jti: challengeId },
    env.jwtAccessSecret,
    { expiresIn: `${ttlMinutes}m` },
  );

  const smtpCfg = await resolveSmtpConfig();
  const senderFrom = smtpCfg.from || env.smtp.from || 'Ijtema India <no-reply@ijtema.in>';
  const senderEmail = extractSenderEmail(senderFrom);
  const siteUrl = (env.publicSiteUrl || 'https://ijtema.in').replace(/\/$/, '');

  await sendMail({
    from: senderFrom,
    to: user.email,
    subject: 'Verify your login - Ijtema India Security',
    text: `Ijtema India Security\n\nVerify your login\n\nBelow is your one time passcode:\n\n${otp}\n\nValid for ${ttlMinutes} minutes.\n\nWe're here to help if you need it. Visit ${siteUrl} for more info or contact us at ${siteUrl}/contact.\n\n- Ijtema India Security`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background-color:#F4F4F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#161616;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#FFFFFF;padding:40px 44px;text-align:left;">
            <tr>
              <td style="padding-bottom:28px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:10px;">
                      <img src="${siteUrl}/icons/logo-mark.png" alt="Ijtema India" width="24" height="24" style="display:block;border:0;width:24px;height:24px;" />
                    </td>
                    <td style="vertical-align:middle;font-size:16px;font-weight:500;color:#1B3B48;">
                      Ijtema India Security
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="font-size:26px;line-height:1.25;font-weight:700;color:#161616;padding-bottom:22px;">
                Verify your login
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;color:#262626;padding-bottom:18px;">
                Below is your one time passcode:
              </td>
            </tr>
            <tr>
              <td style="font-size:22px;line-height:1.3;font-weight:500;letter-spacing:2px;color:#161616;padding-bottom:26px;">
                ${otp}
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.55;color:#262626;padding-bottom:24px;">
                We're here to help if you need it. Visit
                <a href="${siteUrl}" style="color:#161616;text-decoration:underline;">Ijtema India</a>
                for more info or
                <a href="${siteUrl}/contact" style="color:#161616;text-decoration:underline;">contact us</a>.
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;color:#262626;padding-bottom:18px;">
                - Ijtema India Security
              </td>
            </tr>
            <tr>
              <td style="font-size:12px;line-height:1.5;color:#64748B;border-top:1px solid #EAEAEA;padding-top:14px;">
                This passcode expires in ${ttlMinutes} minutes. Sent from ${senderEmail}.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  });

  return {
    otpRequired: true as const,
    otpToken,
    email: maskEmail(user.email),
    senderEmail,
    expiresInSeconds: ttlMinutes * 60,
    ...(env.nodeEnv === 'development' && !smtpCfg.configured ? { devOtp: otp } : {}),
  };
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() })
    .select('+passwordHash +refreshTokens +failedLoginAttempts +lockUntil')
    .populate('role')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug');

  if (!user || !user.isActive) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    const minutesLeft = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60_000));
    throw new AppError(
      423,
      `Too many failed attempts. Account temporarily locked for ${minutesLeft} minute(s).`,
      'ACCOUNT_LOCKED',
    );
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
    if (nextAttempts >= 5) {
      user.failedLoginAttempts = 0;
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      await recordActivityLog({
        req,
        actorId: String(user._id),
        actorName: user.name,
        actorEmail: user.email,
        action: 'auth.lockout',
        entityType: 'User',
        entityId: String(user._id),
        summary: `${user.name} temporarily locked after 5 failed password attempts`,
      });
      throw new AppError(
        423,
        'Too many failed login attempts. Account locked for 15 minutes.',
        'ACCOUNT_LOCKED',
      );
    }

    user.failedLoginAttempts = nextAttempts;
    await user.save();
    await recordActivityLog({
      req,
      actorId: String(user._id),
      actorName: user.name,
      actorEmail: user.email,
      action: 'auth.login_failed',
      entityType: 'User',
      entityId: String(user._id),
      summary: `Failed password attempt (${nextAttempts}/5) for ${user.email}`,
    });
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if ((user.failedLoginAttempts ?? 0) > 0 || user.lockUntil) {
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
  }

  const smtpCfg = await resolveSmtpConfig();
  const shouldRequireOtp =
    env.loginOtpEnabled ||
    (!env.loginOtpDisabled && ((smtpCfg.configured && smtpCfg.loginOtpEnabled) || user.twoFactorEnabled));

  if (shouldRequireOtp) {
    const challenge = await createAndSendLoginOtp(user);
    res.json({
      success: true,
      message: `Verification OTP sent from ${challenge.senderEmail} to ${challenge.email}`,
      data: challenge,
    });
    return;
  }

  await issueSessionResponse(req, res, user, `${user.name} signed in to the admin panel`);
}

export async function verifyLoginOtp(req: Request, res: Response): Promise<void> {
  const input = verifyLoginOtpSchema.parse(req.body);

  let decoded: { sub: string; type?: string; jti?: string };
  try {
    decoded = jwt.verify(input.otpToken, env.jwtAccessSecret) as {
      sub: string;
      type?: string;
      jti?: string;
    };
  } catch {
    throw new AppError(401, 'OTP session expired. Please sign in again.', 'OTP_EXPIRED');
  }

  if (decoded.type !== 'login_otp' || !decoded.jti) {
    throw new AppError(401, 'Invalid OTP verification session', 'INVALID_OTP_SESSION');
  }

  const user = await User.findById(decoded.sub)
    .select('+loginOtpHash +loginOtpExpiresAt +loginOtpAttempts +loginOtpTokenId +refreshTokens')
    .populate('role')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug');

  if (!user || !user.isActive) {
    throw new AppError(401, 'Account unavailable', 'UNAUTHORIZED');
  }

  if (
    !user.loginOtpHash ||
    !user.loginOtpExpiresAt ||
    user.loginOtpTokenId !== decoded.jti ||
    user.loginOtpExpiresAt <= new Date()
  ) {
    throw new AppError(400, 'Verification OTP has expired. Please request a new code.', 'OTP_EXPIRED');
  }

  const attempts = user.loginOtpAttempts ?? 0;
  if (attempts >= 5) {
    user.loginOtpHash = undefined;
    user.loginOtpExpiresAt = undefined;
    user.loginOtpTokenId = undefined;
    user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    await recordActivityLog({
      req,
      actorId: String(user._id),
      actorName: user.name,
      actorEmail: user.email,
      action: 'auth.otp_lockout',
      entityType: 'User',
      entityId: String(user._id),
      summary: `${user.name} locked out after too many invalid Email OTP attempts`,
    });
    throw new AppError(429, 'Too many invalid OTP attempts. Please wait 15 minutes and sign in again.', 'OTP_MAX_ATTEMPTS');
  }

  if (!constantTimeHashEquals(input.otp, user.loginOtpHash)) {
    const nextOtpAttempts = attempts + 1;
    user.loginOtpAttempts = nextOtpAttempts;
    if (nextOtpAttempts >= 5) {
      user.loginOtpHash = undefined;
      user.loginOtpExpiresAt = undefined;
      user.loginOtpTokenId = undefined;
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();
    throw new AppError(401, 'Incorrect verification code. Please check your email and try again.', 'INVALID_OTP');
  }

  user.loginOtpHash = undefined;
  user.loginOtpExpiresAt = undefined;
  user.loginOtpAttempts = 0;
  user.loginOtpTokenId = undefined;

  await issueSessionResponse(
    req,
    res,
    user,
    `${user.name} signed in to the admin panel with Email OTP`,
  );
}

export async function resendLoginOtp(req: Request, res: Response): Promise<void> {
  const input = resendLoginOtpSchema.parse(req.body);

  let decoded: { sub: string; type?: string; jti?: string };
  try {
    decoded = jwt.verify(input.otpToken, env.jwtAccessSecret) as {
      sub: string;
      type?: string;
      jti?: string;
    };
  } catch {
    throw new AppError(401, 'OTP session expired. Please sign in again.', 'OTP_EXPIRED');
  }

  if (decoded.type !== 'login_otp' || !decoded.jti) {
    throw new AppError(401, 'Invalid OTP verification session', 'INVALID_OTP_SESSION');
  }

  const user = await User.findById(decoded.sub).select('+loginOtpTokenId +lastOtpSentAt');
  if (!user || !user.isActive || user.loginOtpTokenId !== decoded.jti) {
    throw new AppError(401, 'OTP session expired. Please sign in again.', 'OTP_EXPIRED');
  }

  if (env.nodeEnv !== 'test' && user.lastOtpSentAt) {
    const elapsedMs = Date.now() - new Date(user.lastOtpSentAt).getTime();
    if (elapsedMs < 30_000) {
      const waitSeconds = Math.ceil((30_000 - elapsedMs) / 1000);
      throw new AppError(
        429,
        `Please wait ${waitSeconds} second(s) before requesting another verification code.`,
        'OTP_RESEND_COOLDOWN',
      );
    }
  }

  const challenge = await createAndSendLoginOtp(user);
  res.json({
    success: true,
    message: `A new verification OTP has been sent from ${challenge.senderEmail} to ${challenge.email}`,
    data: challenge,
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refresh_token as string | undefined;
  if (!token) {
    throw new AppError(401, 'Refresh token missing', 'UNAUTHORIZED');
  }

  let decoded: { sub: string; familyId: string; type?: string };
  try {
    decoded = jwt.verify(token, env.jwtRefreshSecret) as {
      sub: string;
      familyId: string;
      type?: string;
    };
  } catch {
    clearAuthCookies(res);
    throw new AppError(401, 'Refresh token expired or invalid', 'UNAUTHORIZED');
  }

  if (decoded.type !== 'refresh') {
    clearAuthCookies(res);
    throw new AppError(401, 'Invalid refresh token', 'UNAUTHORIZED');
  }

  const user = await User.findById(decoded.sub)
    .select('+refreshTokens')
    .populate('role')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug');

  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw new AppError(401, 'Account unavailable', 'UNAUTHORIZED');
  }

  const tokenHash = hashToken(token);
  const matched = user.refreshTokens.find((t) => t.tokenHash === tokenHash);

  if (!matched || matched.expiresAt <= new Date()) {
    // Reuse or expired token: revoke the family
    user.refreshTokens = user.refreshTokens.filter(
      (t) => t.familyId !== decoded.familyId,
    );
    await user.save();
    clearAuthCookies(res);
    throw new AppError(401, 'Session expired. Please sign in again.', 'TOKEN_REUSE');
  }

  const nextRefreshToken = signRefreshToken(String(user._id), decoded.familyId);
  const nextCsrfToken = crypto.randomBytes(24).toString('hex');
  const nextAccessToken = signAccessToken(String(user._id));

  const now = new Date();
  const { userAgent, ip } = getClientMeta(req);
  const nextTokens = user.refreshTokens
    .filter((t) => t.tokenHash !== tokenHash && t.expiresAt > now)
    .concat({
      tokenHash: hashToken(nextRefreshToken),
      familyId: decoded.familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: now,
      lastUsedAt: now,
      userAgent,
      ip,
    });
  user.lastActiveAt = now;
  await User.updateOne({ _id: user._id }, { $set: { refreshTokens: nextTokens, lastActiveAt: now } });

  setAuthCookies(res, nextRefreshToken, nextCsrfToken);

  res.json({
    success: true,
    data: {
      accessToken: nextAccessToken,
      csrfToken: nextCsrfToken,
      user: serializeUserProfile(user),
    },
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refresh_token as string | undefined;
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtRefreshSecret) as {
        sub: string;
        familyId: string;
      };
      const user = await User.findById(decoded.sub).select('+refreshTokens');
      if (user) {
        user.refreshTokens = user.refreshTokens.filter(
          (t) => t.familyId !== decoded.familyId,
        );
        await user.save();
      }
    } catch {
      // Ignore invalid token on logout
    }
  }

  clearAuthCookies(res);
  res.json({ success: true, data: { loggedOut: true } });
}

export async function logoutAll(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  await User.updateOne(
    { _id: req.user.id },
    {
      $set: {
        refreshTokens: [],
        loginOtpHash: undefined,
        loginOtpExpiresAt: undefined,
        loginOtpTokenId: undefined,
      },
    },
  );

  await recordActivityLog({
    req,
    actorId: req.user.id,
    actorName: req.user.name,
    actorEmail: req.user.email,
    action: 'auth.logout_all',
    entityType: 'User',
    entityId: req.user.id,
    summary: `${req.user.name} signed out of all active devices`,
  });

  clearAuthCookies(res);
  res.json({ success: true, data: { loggedOutAll: true } });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  const user = await User.findById(req.user.id)
    .populate('role')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug')
    .lean();

  if (!user) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  res.json({
    success: true,
    data: serializeUserProfile(user as unknown as IUser),
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const input = forgotPasswordSchema.parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase(), isActive: true });

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetUrl = `${env.adminUrl}/reset-password?token=${rawToken}`;
    await sendMail({
      to: user.email,
      subject: 'Ijtema India Admin Password Reset',
      text: `Use the following link within 60 minutes to reset your password: ${resetUrl}`,
    });
  }

  res.json({
    success: true,
    message:
      'If an active account matches that email, password reset instructions have been sent.',
    data: { sent: true },
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const input = resetPasswordSchema.parse(req.body);
  const tokenHash = hashToken(input.token);

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +resetPasswordTokenHash +resetPasswordExpiresAt +refreshTokens');

  if (!user) {
    throw new AppError(400, 'Reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(input.password, 12);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  user.refreshTokens = [];
  await user.save();

  await recordActivityLog({
    req,
    actorId: String(user._id),
    actorName: user.name,
    actorEmail: user.email,
    action: 'auth.password_reset',
    entityType: 'User',
    entityId: String(user._id),
    summary: `${user.name} reset their password`,
  });

  res.json({
    success: true,
    data: { reset: true },
    message: 'Password updated successfully. You can now sign in.',
  });
}
