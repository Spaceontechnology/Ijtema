import { describe, it, expect } from 'vitest';
import { computeEventStatus } from './status.js';

describe('computeEventStatus (IST / Asia/Kolkata)', () => {
  it('returns upcoming when more than 1 day before start in IST', () => {
    const result = computeEventStatus({
      startDateTime: '2026-12-18T02:30:00.000Z', // 08:00 IST on Dec 18
      endDateTime: '2026-12-20T14:30:00.000Z', // 20:00 IST on Dec 20
      now: '2026-12-09T09:43:00.000Z', // 15:13 IST on Dec 9
    });

    expect(result.lifecycleStatus).toBe('upcoming');
    expect(result.countdownLabel).toBe('9 Days to Start');
    expect(result.totalDays).toBe(3);
    expect(result.currentDay).toBeNull();
    expect(result.progressPercentage).toBe(0);
  });

  it('returns Starts Tomorrow when start date is next IST calendar day', () => {
    const result = computeEventStatus({
      startDateTime: '2026-12-10T02:30:00.000Z', // Dec 10 08:00 IST
      endDateTime: '2026-12-12T14:30:00.000Z',
      now: '2026-12-09T12:00:00.000Z', // Dec 9 17:30 IST
    });

    expect(result.lifecycleStatus).toBe('upcoming');
    expect(result.countdownLabel).toBe('Starts Tomorrow');
  });

  it('returns starting_today on the start IST date before start time', () => {
    const result = computeEventStatus({
      startDateTime: '2026-12-09T12:30:00.000Z', // Dec 9 18:00 IST
      endDateTime: '2026-12-11T14:30:00.000Z',
      now: '2026-12-09T10:00:00.000Z', // Dec 9 15:30 IST (2h 30m before)
    });

    expect(result.lifecycleStatus).toBe('starting_today');
    expect(result.countdownLabel).toBe('Starts in 2 Hours');
  });

  it('returns ongoing with dynamic day count (not hardcoded to 3) and active session', () => {
    const result = computeEventStatus({
      startDateTime: '2026-12-08T02:30:00.000Z', // Dec 8 08:00 IST
      endDateTime: '2026-12-12T14:30:00.000Z', // Dec 12 20:00 IST (5-day gathering)
      now: '2026-12-09T09:43:00.000Z', // Dec 9 15:13 IST
      schedules: [
        {
          date: '2026-12-09',
          startTime: '14:30',
          endTime: '16:00',
          title: 'Afternoon Bayan',
          category: 'bayan',
        },
      ],
    });

    expect(result.lifecycleStatus).toBe('ongoing');
    expect(result.countdownLabel).toBe('Live Now');
    expect(result.currentDay).toBe(2);
    expect(result.totalDays).toBe(5);
    expect(result.progressPercentage).toBeGreaterThan(0);
    expect(result.progressPercentage).toBeLessThan(100);
    expect(result.currentSession?.title).toBe('Afternoon Bayan');
  });

  it('returns completed after endDateTime', () => {
    const result = computeEventStatus({
      startDateTime: '2026-12-01T02:30:00.000Z',
      endDateTime: '2026-12-03T14:30:00.000Z',
      now: '2026-12-09T09:43:00.000Z',
    });

    expect(result.lifecycleStatus).toBe('completed');
    expect(result.countdownLabel).toBe('Completed');
    expect(result.progressPercentage).toBe(100);
  });

  it('respects postponed and cancelled overrides regardless of dates', () => {
    const postponed = computeEventStatus({
      startDateTime: '2026-12-08T02:30:00.000Z',
      endDateTime: '2026-12-10T14:30:00.000Z',
      overrideStatus: 'postponed',
      now: '2026-12-09T09:43:00.000Z',
    });
    expect(postponed.lifecycleStatus).toBe('postponed');
    expect(postponed.countdownLabel).toBe('Postponed');

    const cancelled = computeEventStatus({
      startDateTime: '2026-12-18T02:30:00.000Z',
      endDateTime: '2026-12-20T14:30:00.000Z',
      overrideStatus: 'cancelled',
      now: '2026-12-09T09:43:00.000Z',
    });
    expect(cancelled.lifecycleStatus).toBe('cancelled');
    expect(cancelled.countdownLabel).toBe('Cancelled');
  });
});
