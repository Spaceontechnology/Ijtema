import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '@ijtema/shared';
import { env } from '../config/env.js';
import { sendMail } from '../config/mailer.js';
import { User, type IRole } from '../models/index.js';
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

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() })
    .select('+passwordHash +refreshTokens')
    .populate('role')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug');

  if (!user || !user.isActive) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const familyId = crypto.randomUUID();
  const accessToken = signAccessToken(String(user._id));
  const refreshToken = signRefreshToken(String(user._id), familyId);
  const csrfToken = crypto.randomBytes(24).toString('hex');

  const now = new Date();
  const activeTokens = (user.refreshTokens ?? []).filter(
    (t) => t.expiresAt > now,
  );
  activeTokens.push({
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdAt: now,
  });

  user.refreshTokens = activeTokens.slice(-10);
  user.lastLoginAt = now;
  await user.save();

  setAuthCookies(res, refreshToken, csrfToken);

  const role = user.role as unknown as IRole;
  await recordActivityLog({
    req,
    actorId: String(user._id),
    actorName: user.name,
    actorEmail: user.email,
    action: 'auth.login',
    entityType: 'User',
    entityId: String(user._id),
    summary: `${user.name} signed in to the admin panel`,
  });

  res.json({
    success: true,
    data: {
      accessToken,
      csrfToken,
      user: {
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
      },
    },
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

  const nextTokens = user.refreshTokens
    .filter((t) => t.tokenHash !== tokenHash && t.expiresAt > new Date())
    .concat({
      tokenHash: hashToken(nextRefreshToken),
      familyId: decoded.familyId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });
  await User.updateOne({ _id: user._id }, { $set: { refreshTokens: nextTokens } });

  setAuthCookies(res, nextRefreshToken, nextCsrfToken);

  const role = user.role as unknown as IRole;
  res.json({
    success: true,
    data: {
      accessToken: nextAccessToken,
      csrfToken: nextCsrfToken,
      user: {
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
      },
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

  const role = user.role as unknown as IRole;
  res.json({
    success: true,
    data: {
      _id: String(user._id),
      name: user.name,
      email: user.email,
      role: {
        _id: String(role._id),
        name: role.name,
        slug: role.slug,
        permissions: role.permissionCodes,
      },
      assignedStates: user.assignedStates,
      assignedDistricts: user.assignedDistricts,
      assignedEvents: user.assignedEvents,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
    },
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
