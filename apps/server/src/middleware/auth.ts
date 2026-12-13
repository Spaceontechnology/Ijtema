import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { type PermissionCode, type RoleSlug } from '@ijtema/shared';
import { env } from '../config/env.js';
import { User, type IIjtemaEvent, type IRole } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  roleSlug: RoleSlug;
  roleName: string;
  permissions: string[];
  assignedStates: string[];
  assignedDistricts: string[];
  assignedEvents: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function resolveEffectivePermissions(
  roleSlug: RoleSlug,
  rolePermissions: string[] = [],
  revokedPermissions: string[] = [],
): string[] {
  if (roleSlug === 'super_admin') {
    return rolePermissions;
  }
  const revokedSet = new Set(revokedPermissions);
  return rolePermissions.filter((code) => !revokedSet.has(code));
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

  const token = bearerToken || (req.cookies?.access_token as string | undefined);
  if (!token) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }

  let payload: { sub: string; type?: string };
  try {
    payload = jwt.verify(token, env.jwtAccessSecret) as { sub: string; type?: string };
  } catch {
    return next(new AppError(401, 'Invalid or expired access token', 'TOKEN_EXPIRED'));
  }

  if (payload.type !== 'access') {
    return next(new AppError(401, 'Invalid token type', 'UNAUTHORIZED'));
  }

  const userDoc = await User.findById(payload.sub)
    .populate('role')
    .lean();

  if (!userDoc || !userDoc.isActive) {
    return next(new AppError(401, 'Account is inactive or unavailable', 'UNAUTHORIZED'));
  }

  const role = userDoc.role as unknown as IRole;
  if (!role) {
    return next(new AppError(403, 'User role configuration missing', 'FORBIDDEN'));
  }

  const now = new Date();
  if (!userDoc.lastActiveAt || now.getTime() - new Date(userDoc.lastActiveAt).getTime() > 60_000) {
    void User.updateOne({ _id: userDoc._id }, { $set: { lastActiveAt: now } }).catch(() => {});
  }

  req.user = {
    id: String(userDoc._id),
    name: userDoc.name,
    email: userDoc.email,
    roleSlug: role.slug,
    roleName: role.name,
    permissions: resolveEffectivePermissions(
      role.slug,
      role.permissionCodes ?? [],
      userDoc.revokedPermissions ?? [],
    ),
    assignedStates: (userDoc.assignedStates ?? []).map(String),
    assignedDistricts: (userDoc.assignedDistricts ?? []).map(String),
    assignedEvents: (userDoc.assignedEvents ?? []).map(String),
  };

  next();
}

export function requirePermission(...required: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (req.user.roleSlug === 'super_admin') {
      return next();
    }
    const hasAll = required.every((perm) => req.user!.permissions.includes(perm));
    if (!hasAll) {
      return next(
        new AppError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN',
        ),
      );
    }
    next();
  };
}

export function requireAnyPermission(...allowed: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (req.user.roleSlug === 'super_admin') {
      return next();
    }
    const hasAny = allowed.some((perm) => req.user!.permissions.includes(perm));
    if (!hasAny) {
      return next(
        new AppError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN',
        ),
      );
    }
    next();
  };
}

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // If authenticated purely via Bearer header without relying on cookies, CSRF does not apply;
  // for cookie-authenticated endpoints (/auth/refresh, /auth/logout, or cookie sessions), enforce double-submit token.
  const hasRefreshCookie = Boolean(req.cookies?.refresh_token);
  const usingCookieAuth = !req.headers.authorization || req.path.includes('/refresh') || req.path.includes('/logout');
  if (!usingCookieAuth && !hasRefreshCookie) {
    return next();
  }

  const csrfCookie = req.cookies?.csrf_token as string | undefined;
  const csrfHeader = req.headers['x-csrf-token'] as string | undefined;

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return next(
      new AppError(403, 'Invalid or missing CSRF verification token', 'CSRF_FAILED'),
    );
  }
  next();
}

export function buildEventScopeFilter(user: AuthenticatedUser): Record<string, unknown> {
  switch (user.roleSlug) {
    case 'super_admin':
    case 'moderator':
    case 'content_editor':
      return {};
    case 'state_admin':
      return { state: { $in: user.assignedStates } };
    case 'district_admin':
      return { district: { $in: user.assignedDistricts } };
    case 'event_organizer':
      return {
        $or: [
          { _id: { $in: user.assignedEvents } },
          { createdBy: user.id },
        ],
      };
    default:
      return { _id: null };
  }
}

export function assertCanAccessEvent(
  user: AuthenticatedUser,
  event: Pick<IIjtemaEvent, '_id' | 'state' | 'district' | 'createdBy'>,
): void {
  if (
    user.roleSlug === 'super_admin' ||
    user.roleSlug === 'moderator' ||
    user.roleSlug === 'content_editor'
  ) {
    return;
  }

  if (user.roleSlug === 'state_admin') {
    if (!user.assignedStates.includes(String(event.state))) {
      throw new AppError(403, 'Event is outside your assigned state scope', 'FORBIDDEN');
    }
    return;
  }

  if (user.roleSlug === 'district_admin') {
    if (!user.assignedDistricts.includes(String(event.district))) {
      throw new AppError(403, 'Event is outside your assigned district scope', 'FORBIDDEN');
    }
    return;
  }

  if (user.roleSlug === 'event_organizer') {
    const isAssigned = user.assignedEvents.includes(String(event._id));
    const isOwner = event.createdBy && String(event.createdBy) === user.id;
    if (!isAssigned && !isOwner) {
      throw new AppError(403, 'You can only manage your assigned events', 'FORBIDDEN');
    }
    return;
  }

  throw new AppError(403, 'Access denied', 'FORBIDDEN');
}

export function assertCanWriteStateDistrict(
  user: AuthenticatedUser,
  stateId: string,
  districtId: string,
): void {
  if (user.roleSlug === 'state_admin' && !user.assignedStates.includes(stateId)) {
    throw new AppError(403, 'Cannot assign an event to an unassigned state', 'FORBIDDEN');
  }
  if (user.roleSlug === 'district_admin' && !user.assignedDistricts.includes(districtId)) {
    throw new AppError(403, 'Cannot assign an event to an unassigned district', 'FORBIDDEN');
  }
}
