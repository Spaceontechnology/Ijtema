import { Clock } from 'lucide-react';
import type { EventScheduleDTO } from '@ijtema/shared';

const CATEGORY_LABEL: Record<string, string> = {
  bayan: 'Bayan',
  namaz: 'Namaz',
  taleem: 'Taleem',
  dua: 'Dua',
  arrival: 'Arrival',
  departure: 'Departure',
  other: 'Session',
};

export function ProgrammeTimeline({
  schedules,
  activeSessionId,
  activeSessionTitle,
}: {
  schedules: EventScheduleDTO[];
  activeSessionId?: string;
  activeSessionTitle?: string;
}) {
  if (!schedules || schedules.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569]">
        Detailed day-wise programme has not been published for this gathering yet. Check back closer to the event date or contact the organizer desk.
      </div>
    );
  }

  const days = Array.from(new Set(schedules.map((s) => s.dayNumber))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {days.map((day) => {
        const daySessions = schedules
          .filter((s) => s.dayNumber === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const dayDate = daySessions[0]?.date;

        return (
          <section key={day} className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h3 className="text-base font-bold text-[#064E3B]">Day {day}</h3>
              {dayDate && (
                <span className="text-xs font-semibold text-[#475569]">{dayDate} (IST)</span>
              )}
            </div>

            <ol className="space-y-3">
              {daySessions.map((session, idx) => {
                const isLive =
                  (activeSessionId && session._id === activeSessionId) ||
                  (activeSessionTitle && session.title === activeSessionTitle);

                return (
                  <li
                    key={session._id ?? `${day}-${idx}`}
                    className={`rounded-xl border p-4 ${
                      isLive
                        ? 'border-[#DC2626]/40 bg-red-50/40'
                        : 'border-[#E2E8F0] bg-[#F8FAF9]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#064E3B]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {session.startTime} - {session.endTime} IST
                          </span>
                        </span>
                        <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                          {CATEGORY_LABEL[session.category] ?? 'Session'}
                        </span>
                        {isLive && (
                          <span className="rounded-md bg-[#DC2626] px-2 py-0.5 text-[11px] font-semibold text-white">
                            Ongoing Session
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="mt-2 text-base font-semibold text-[#111827]">
                      {session.title}
                    </h4>

                    {session.speaker && (
                      <p className="mt-1 text-sm font-medium text-[#064E3B]">
                        Speaker: {session.speaker}
                      </p>
                    )}

                    {session.description && (
                      <p className="mt-1 text-sm text-[#475569]">{session.description}</p>
                    )}

                    {session.instructions && (
                      <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-[#475569] border border-[#E2E8F0]">
                        Note: {session.instructions}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
