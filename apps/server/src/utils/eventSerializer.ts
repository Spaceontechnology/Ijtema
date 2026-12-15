import {
  computeEventStatus,
  type SessionCategory,
} from '@ijtema/shared';
import {
  EventContact,
  EventDocument,
  EventFacility,
  EventSchedule,
  type IIjtemaEvent,
} from '../models/index.js';

export function serializeEvent(
  doc: IIjtemaEvent | Record<string, unknown>,
  options: { publicOnly?: boolean; now?: Date } = {},
) {
  const plain =
    typeof (doc as IIjtemaEvent).toObject === 'function'
      ? (doc as IIjtemaEvent).toObject()
      : { ...(doc as Record<string, unknown>) };

  const schedules = Array.isArray(plain.schedules) ? plain.schedules : [];
  const computedStatus = computeEventStatus({
    startDateTime: plain.startDateTime as string | Date,
    endDateTime: plain.endDateTime as string | Date,
    overrideStatus: (plain.overrideStatus as 'none' | 'postponed' | 'cancelled') ?? 'none',
    schedules: schedules.map((s: Record<string, unknown>) => ({
      _id: s._id ? String(s._id) : undefined,
      date: String(s.date),
      startTime: String(s.startTime),
      endTime: String(s.endTime),
      title: String(s.title),
      category: (s.category as SessionCategory) ?? 'other',
      speaker: s.speaker ? String(s.speaker) : undefined,
      description: s.description ? String(s.description) : undefined,
      instructions: s.instructions ? String(s.instructions) : undefined,
      translations: s.translations as Record<string, { title?: string; speaker?: string; description?: string; instructions?: string }> | undefined,
    })),
    now: options.now,
  });

  if (options.publicOnly && Array.isArray(plain.contacts)) {
    plain.contacts = plain.contacts.filter(
      (c: { isPublic?: boolean }) => c.isPublic !== false,
    );
  }

  return {
    ...plain,
    computedStatus,
  };
}

export async function syncNormalizedEventChildren(event: IIjtemaEvent): Promise<void> {
  const eventId = event._id;
  await Promise.all([
    EventSchedule.deleteMany({ event: eventId }),
    EventFacility.deleteMany({ event: eventId }),
    EventContact.deleteMany({ event: eventId }),
    EventDocument.deleteMany({ event: eventId }),
  ]);

  if (event.schedules?.length) {
    await EventSchedule.insertMany(
      event.schedules.map((s) => ({
        event: eventId,
        dayNumber: s.dayNumber,
        date: s.date,
        startTime: s.startTime,
        endTime: s.endTime,
        title: s.title,
        category: s.category,
        speaker: s.speaker,
        description: s.description,
        instructions: s.instructions,
        isFinalDua: Boolean(s.isFinalDua),
        ...(s.translations ? { translations: s.translations } : {}),
      })),
    );
  }

  if (event.facilities?.length) {
    await EventFacility.insertMany(
      event.facilities.map((f) => ({
        event: eventId,
        key: f.key,
        label: f.label,
        available: f.available,
        details: f.details,
      })),
    );
  }

  if (event.contacts?.length) {
    await EventContact.insertMany(
      event.contacts.map((c) => ({
        event: eventId,
        name: c.name,
        roleCategory: c.roleCategory,
        phone: c.phone,
        whatsapp: c.whatsapp,
        email: c.email,
        notes: c.notes,
        isPublic: c.isPublic,
      })),
    );
  }

  if (event.documents?.length) {
    await EventDocument.insertMany(
      event.documents.map((d) => ({
        event: eventId,
        title: d.title,
        docType: d.docType,
        url: d.url,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
      })),
    );
  }
}
