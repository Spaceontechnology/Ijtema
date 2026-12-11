import { AlertCircle, CalendarX2, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LoadingState({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-10 text-sm font-medium text-[#475569]"
    >
      <Loader2 className="h-5 w-5 animate-spin text-[#064E3B]" aria-hidden="true" />
      <span>{message || t('common.loading')}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5EC] text-[#064E3B]">
        <CalendarX2 className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-[#111827]">{title}</h3>
        <p className="mt-1 text-sm text-[#475569]">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#E8F5EC]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-white p-6"
    >
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#B91C1C]">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
        <span>{t('common.errorTitle')}</span>
      </div>
      <p className="text-sm text-[#475569]">
        {message || 'Something went wrong while fetching updated records.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}
