import type { EventScheduleDTO } from '@ijtema/shared';
import { Clock } from 'lucide-react';

export type ProgrammeLangMode = 'en' | 'gu' | 'both';

const CATEGORY_LABEL: Record<string, string> = {
  bayan: 'Bayan',
  namaz: 'Namaz',
  taleem: 'Taleem',
  dua: 'Dua',
  arrival: 'Arrival',
  departure: 'Departure',
  other: 'Session',
};

const CATEGORY_LABEL_GU: Record<string, string> = {
  bayan: 'બયાન',
  namaz: 'નમાઝ',
  taleem: 'તાલીમ',
  dua: 'દુઆ',
  arrival: 'આગમન',
  departure: 'રવાનગી',
  other: 'સત્ર',
};

export function ProgrammeTimeline({
  schedules,
  activeSessionId,
  activeSessionTitle,
  langMode = 'en',
  onLangModeChange,
}: {
  schedules: EventScheduleDTO[];
  activeSessionId?: string;
  activeSessionTitle?: string;
  langMode?: ProgrammeLangMode;
  onLangModeChange?: (mode: ProgrammeLangMode) => void;
}) {
  if (!schedules || schedules.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569]">
        Detailed day-wise programme has not been published for this gathering yet. Check back closer to the event date or contact the organizer desk.
      </div>
    );
  }

  const hasGujarati = schedules.some((s) => Boolean(s.translations?.gu?.title));
  const effectiveMode: ProgrammeLangMode = hasGujarati ? langMode : 'en';
  const days = Array.from(new Set(schedules.map((s) => s.dayNumber))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {hasGujarati && onLangModeChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
            Programme Language / કાર્યક્રમની ભાષા
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Select programme language">
            {(
              [
                { key: 'both', label: 'EN + ગુજરાતી' },
                { key: 'en', label: 'English' },
                { key: 'gu', label: 'ગુજરાતી' },
              ] as const
            ).map((opt) => {
              const selected = effectiveMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onLangModeChange(opt.key)}
                  className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAF9] text-[#111827] hover:border-[#064E3B]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {days.map((day) => {
        const daySessions = schedules
          .filter((s) => s.dayNumber === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const dayDate = daySessions[0]?.date;

        const dayLabel =
          effectiveMode === 'gu'
            ? `દિવસ ${day}`
            : effectiveMode === 'both' && hasGujarati
              ? `Day ${day} · દિવસ ${day}`
              : `Day ${day}`;

        return (
          <section key={day} className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h3 className="text-base font-bold text-[#064E3B]">{dayLabel}</h3>
              {dayDate && (
                <span className="text-xs font-semibold text-[#475569]">{dayDate} (IST)</span>
              )}
            </div>

            <ol className="space-y-3">
              {daySessions.map((session, idx) => {
                const isLive =
                  (activeSessionId && session._id === activeSessionId) ||
                  (activeSessionTitle && session.title === activeSessionTitle);
                const gu = session.translations?.gu;

                const catBadge =
                  effectiveMode === 'gu'
                    ? CATEGORY_LABEL_GU[session.category] ?? 'સત્ર'
                    : CATEGORY_LABEL[session.category] ?? 'Session';

                const primaryTitle =
                  effectiveMode === 'gu' && gu?.title ? gu.title : session.title;
                const primarySpeaker =
                  effectiveMode === 'gu' && gu?.speaker ? gu.speaker : session.speaker;
                const primaryDesc =
                  effectiveMode === 'gu' && gu?.description ? gu.description : session.description;
                const primaryInstr =
                  effectiveMode === 'gu' && gu?.instructions
                    ? gu.instructions
                    : session.instructions;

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
                          {catBadge}
                        </span>
                        {isLive && (
                          <span className="rounded-md bg-[#DC2626] px-2 py-0.5 text-[11px] font-semibold text-white">
                            {effectiveMode === 'gu' ? 'ચાલુ સત્ર' : 'Ongoing Session'}
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="mt-2 text-base font-semibold text-[#111827]">
                      {primaryTitle}
                    </h4>

                    {primarySpeaker && (
                      <p className="mt-1 text-sm font-medium text-[#064E3B]">
                        {effectiveMode === 'gu' ? 'વક્તા: ' : 'Speaker: '}
                        {primarySpeaker}
                      </p>
                    )}

                    {primaryDesc && (
                      <p className="mt-1 text-sm text-[#475569]">{primaryDesc}</p>
                    )}

                    {primaryInstr && (
                      <p className="mt-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#475569]">
                        {effectiveMode === 'gu' ? 'નોંધ: ' : 'Note: '}
                        {primaryInstr}
                      </p>
                    )}

                    {effectiveMode === 'both' && gu && (gu.title || gu.speaker || gu.description) && (
                      <div className="mt-3 space-y-1 rounded-lg border border-[#D1E7D8] bg-white px-3.5 py-2.5 text-sm">
                        {gu.title && (
                          <p className="font-semibold text-[#111827]">{gu.title}</p>
                        )}
                        {gu.speaker && (
                          <p className="text-xs font-semibold text-[#064E3B]">
                            વક્તા: {gu.speaker}
                          </p>
                        )}
                        {gu.description && (
                          <p className="text-xs text-[#475569]">{gu.description}</p>
                        )}
                      </div>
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
