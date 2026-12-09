import type { Request } from 'express';
import { ActivityLog, Notification } from '../models/index.js';
import { logger } from '../config/logger.js';

export async function recordActivityLog(params: {
  req?: Request;
  actorId?: string | null;
  actorName: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await ActivityLog.create({
      actor: params.actorId ?? null,
      actorName: params.actorName,
      actorEmail: params.actorEmail,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
      metadata: params.metadata ?? {},
      ipAddress: params.req?.ip,
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to write activity log');
  }
}

export async function createAdminNotification(params: {
  title: string;
  message: string;
  type?: 'info' | 'approval' | 'enquiry' | 'system';
  link?: string;
}): Promise<void> {
  try {
    await Notification.create({
      title: params.title,
      message: params.message,
      type: params.type ?? 'info',
      link: params.link,
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to create notification');
  }
}
