import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { APP_TIMEZONE, type IjtemaEventDTO } from '@ijtema/shared';

dayjs.extend(utc);
dayjs.extend(timezone);

export function formatIstDate(date: string | Date, fmt = 'DD MMM YYYY'): string {
  return dayjs(date).tz(APP_TIMEZONE).format(fmt);
}

export function formatIstTime(date: string | Date): string {
  return dayjs(date).tz(APP_TIMEZONE).format('hh:mm A');
}

export function buildEventPath(ev: Pick<IjtemaEventDTO, 'slug' | 'state' | 'district'>): string {
  const stateSlug = typeof ev.state === 'object' ? ev.state.slug : 'india';
  const districtSlug = typeof ev.district === 'object' ? ev.district.slug : 'district';
  return `/ijtema/${stateSlug}/${districtSlug}/${ev.slug}`;
}

export function buildDirectionsUrl(ev: Pick<IjtemaEventDTO, 'googleMapsUrl' | 'latitude' | 'longitude' | 'venueName' | 'venueAddress'>): string {
  if (ev.googleMapsUrl) return ev.googleMapsUrl;
  if (typeof ev.latitude === 'number' && typeof ev.longitude === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${ev.latitude},${ev.longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${ev.venueName}, ${ev.venueAddress}`,
  )}`;
}

export function downloadIcsFile(ev: IjtemaEventDTO): void {
  const toIcsDate = (d: string) => dayjs(d).utc().format('YYYYMMDDTHHmmss[Z]');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ijtema India//All India Ijtema Portal//EN',
    'BEGIN:VEVENT',
    `UID:${ev._id}@ijtemaindia.org`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${toIcsDate(ev.startDateTime)}`,
    `DTEND:${toIcsDate(ev.endDateTime)}`,
    `SUMMARY:${ev.title}`,
    `LOCATION:${ev.venueName}, ${ev.venueAddress}`,
    `DESCRIPTION:${ev.summary.replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function shareEvent(ev: IjtemaEventDTO): Promise<'shared' | 'copied'> {
  const path = buildEventPath(ev);
  const shareUrl = `${window.location.origin}${path}`;
  const text = `${ev.title} (${ev.computedStatus.istDateRangeLabel}) at ${ev.venueName}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: ev.title, text, url: shareUrl });
      return 'shared';
    } catch {
      // Fall back to clipboard
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(`${text} ${shareUrl}`);
    return 'copied';
  }
  return 'copied';
}
