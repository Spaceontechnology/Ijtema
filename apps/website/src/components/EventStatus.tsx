import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  PauseCircle,
  Radio,
} from 'lucide-react';
import type { LifecycleStatus } from '@ijtema/shared';
import { useTranslation } from 'react-i18next';

const STATUS_STYLE: Record<
  LifecycleStatus,
  { bg: string; text: string; border: string; Icon: typeof Radio }
> = {
  ongoing: {
    bg: 'bg-red-50',
    text: 'text-[#B91C1C]',
    border: 'border-red-200',
    Icon: Radio,
  },
  starting_today: {
    bg: 'bg-[#E8F5EC]',
    text: 'text-[#064E3B]',
    border: 'border-[#047857]/30',
    Icon: Clock,
  },
  upcoming: {
    bg: 'bg-[#E8F5EC]',
    text: 'text-[#064E3B]',
    border: 'border-[#064E3B]/20',
    Icon: CalendarClock,
  },
  completed: {
    bg: 'bg-slate-100',
    text: 'text-[#475569]',
    border: 'border-[#E2E8F0]',
    Icon: CheckCircle2,
  },
  postponed: {
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-200',
    Icon: PauseCircle,
  },
  cancelled: {
    bg: 'bg-red-50',
    text: 'text-red-800',
    border: 'border-red-200',
    Icon: Ban,
  },
};

export function EventStatus({
  status,
  isSampleData = false,
  isVerified = false,
}: {
  status: LifecycleStatus;
  isSampleData?: boolean;
  isVerified?: boolean;
}) {
  const { t } = useTranslation();
  const cfg = STATUS_STYLE[status] ?? STATUS_STYLE.upcoming;
  const Icon = cfg.Icon;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${cfg.bg} ${cfg.text} ${cfg.border}`}
      >
        {status === 'ongoing' ? (
          <span
            className="h-2 w-2 rounded-full bg-[#DC2626]"
            aria-hidden="true"
          />
        ) : (
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{status === 'ongoing' ? t('cards.liveNow') : t(`status.${status}`)}</span>
      </span>

      {isSampleData && (
        <span className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAF9] px-2 py-1 text-[11px] font-medium text-[#475569]">
          {t('cards.sampleBadge')}
        </span>
      )}

      {isVerified && !isSampleData && (
        <span className="inline-flex items-center gap-1 rounded-lg border border-[#047857]/25 bg-[#E8F5EC] px-2 py-1 text-[11px] font-semibold text-[#064E3B]">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>{t('cards.verifiedBadge')}</span>
        </span>
      )}
    </div>
  );
}
