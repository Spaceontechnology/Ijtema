import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import {
  APP_TIMEZONE,
  type LifecycleStatus,
  type OverrideStatus,
  type SessionCategory,
} from './constants.js';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface ScheduleSessionLike {
  _id?: string;
  date: string; // YYYY-MM-DD in IST
  startTime: string; // HH:mm in IST
  endTime: string; // HH:mm in IST
  title: string;
  category: SessionCategory;
  speaker?: string;
  description?: string;
  instructions?: string;
}

export interface ComputedEventStatus {
  lifecycleStatus: LifecycleStatus;
  remainingDays: number;
  remainingHours: number;
  remainingMinutes: number;
  countdownLabel: string;
  currentDay: number | null;
  totalDays: number;
  progressPercentage: number;
  currentSession: ScheduleSessionLike | null;
  istStartFormatted: string;
  istEndFormatted: string;
  istDateRangeLabel: string;
}

export function formatIstDateRange(
  startUtc: string | Date,
  endUtc: string | Date,
): string {
  const start = dayjs(startUtc).tz(APP_TIMEZONE);
  const end = dayjs(endUtc).tz(APP_TIMEZONE);

  if (start.isSame(end, 'day')) {
    return start.format('DD MMMM YYYY');
  }
  if (start.isSame(end, 'month') && start.isSame(end, 'year')) {
    return `${start.format('DD')}-${end.format('DD MMMM YYYY')}`;
  }
  if (start.isSame(end, 'year')) {
    return `${start.format('DD MMM')} - ${end.format('DD MMM YYYY')}`;
  }
  return `${start.format('DD MMM YYYY')} - ${end.format('DD MMM YYYY')}`;
}

export function computeEventStatus(params: {
  startDateTime: string | Date;
  endDateTime: string | Date;
  overrideStatus?: OverrideStatus;
  schedules?: ScheduleSessionLike[];
  now?: string | Date;
}): ComputedEventStatus {
  const start = dayjs(params.startDateTime).tz(APP_TIMEZONE);
  const end = dayjs(params.endDateTime).tz(APP_TIMEZONE);
  const now = (params.now ? dayjs(params.now) : dayjs()).tz(APP_TIMEZONE);

  const startDay = start.startOf('day');
  const endDay = end.startOf('day');
  const nowDay = now.startOf('day');

  const totalDays = Math.max(1, endDay.diff(startDay, 'day') + 1);
  const istStartFormatted = start.format('hh:mm A');
  const istEndFormatted = end.format('hh:mm A');
  const istDateRangeLabel = formatIstDateRange(start.toDate(), end.toDate());

  const override = params.overrideStatus ?? 'none';

  if (override === 'postponed') {
    return {
      lifecycleStatus: 'postponed',
      remainingDays: 0,
      remainingHours: 0,
      remainingMinutes: 0,
      countdownLabel: 'Postponed',
      currentDay: null,
      totalDays,
      progressPercentage: 0,
      currentSession: null,
      istStartFormatted,
      istEndFormatted,
      istDateRangeLabel,
    };
  }

  if (override === 'cancelled') {
    return {
      lifecycleStatus: 'cancelled',
      remainingDays: 0,
      remainingHours: 0,
      remainingMinutes: 0,
      countdownLabel: 'Cancelled',
      currentDay: null,
      totalDays,
      progressPercentage: 0,
      currentSession: null,
      istStartFormatted,
      istEndFormatted,
      istDateRangeLabel,
    };
  }

  const nowMs = now.valueOf();
  const startMs = start.valueOf();
  const endMs = end.valueOf();

  if (nowMs < startMs) {
    const diffMs = Math.max(0, startMs - nowMs);
    const totalMinutes = Math.floor(diffMs / 60000);
    const remainingDays = Math.floor(totalMinutes / (60 * 24));
    const remainingHours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const remainingMinutes = totalMinutes % 60;

    const calendarDaysDiff = startDay.diff(nowDay, 'day');
    const isSameIstDate = calendarDaysDiff === 0;

    let lifecycleStatus: LifecycleStatus = isSameIstDate
      ? 'starting_today'
      : 'upcoming';
    let countdownLabel = '';

    if (isSameIstDate) {
      if (remainingHours >= 1) {
        countdownLabel = `Starts in ${remainingHours} ${
          remainingHours === 1 ? 'Hour' : 'Hours'
        }`;
      } else {
        countdownLabel = 'Starts Today';
      }
    } else if (calendarDaysDiff === 1) {
      countdownLabel = 'Starts Tomorrow';
    } else {
      countdownLabel = `${calendarDaysDiff} Days to Start`;
    }

    return {
      lifecycleStatus,
      remainingDays,
      remainingHours,
      remainingMinutes,
      countdownLabel,
      currentDay: null,
      totalDays,
      progressPercentage: 0,
      currentSession: null,
      istStartFormatted,
      istEndFormatted,
      istDateRangeLabel,
    };
  }

  if (nowMs >= startMs && nowMs <= endMs) {
    const diffMs = Math.max(0, endMs - nowMs);
    const totalMinutes = Math.floor(diffMs / 60000);
    const remainingDays = Math.floor(totalMinutes / (60 * 24));
    const remainingHours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const remainingMinutes = totalMinutes % 60;

    const currentDay = Math.min(
      totalDays,
      Math.max(1, nowDay.diff(startDay, 'day') + 1),
    );
    const durationMs = Math.max(1, endMs - startMs);
    const progressPercentage = Math.min(
      100,
      Math.max(0, Math.round(((nowMs - startMs) / durationMs) * 100)),
    );

    const currentIstDate = now.format('YYYY-MM-DD');
    const currentIstTime = now.format('HH:mm');
    const currentSession =
      (params.schedules ?? []).find(
        (s) =>
          s.date === currentIstDate &&
          s.startTime <= currentIstTime &&
          currentIstTime <= s.endTime,
      ) ?? null;

    return {
      lifecycleStatus: 'ongoing',
      remainingDays,
      remainingHours,
      remainingMinutes,
      countdownLabel: 'Live Now',
      currentDay,
      totalDays,
      progressPercentage,
      currentSession,
      istStartFormatted,
      istEndFormatted,
      istDateRangeLabel,
    };
  }

  return {
    lifecycleStatus: 'completed',
    remainingDays: 0,
    remainingHours: 0,
    remainingMinutes: 0,
    countdownLabel: 'Completed',
    currentDay: null,
    totalDays,
    progressPercentage: 100,
    currentSession: null,
    istStartFormatted,
    istEndFormatted,
    istDateRangeLabel,
  };
}
