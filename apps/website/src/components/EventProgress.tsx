import { useTranslation } from 'react-i18next';

export function EventProgress({
  currentDay,
  totalDays,
  percentage,
}: {
  currentDay: number | null;
  totalDays: number;
  percentage: number;
}) {
  const { t } = useTranslation();
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
        <span>
          {currentDay
            ? t('cards.dayProgress', { current: currentDay, total: totalDays })
            : `${totalDays} ${totalDays === 1 ? 'Day' : 'Days'}`}
        </span>
        <span>{clamped}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Event progress"
        className="h-2 w-full overflow-hidden rounded-full bg-[#E8F5EC]"
      >
        <div
          className="h-full rounded-full bg-[#047857] transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
