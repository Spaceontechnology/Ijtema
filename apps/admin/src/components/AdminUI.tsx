import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useToastStore } from '../stores/useToastStore';

export function ToastRegion() {
  const { toasts, dismissToast } = useToastStore();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm ${
            t.variant === 'error'
              ? 'border-red-300'
              : t.variant === 'success'
                ? 'border-[#047857]/40'
                : 'border-[#E2E8F0]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {t.variant === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            ) : t.variant === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-semibold text-[#111827]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#475569]">{t.description}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-[#475569] hover:bg-[#F8FAF9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6">
        <h2 id="confirm-dialog-title" className="text-lg font-bold text-[#111827]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[#475569]">{description}</p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#475569] hover:text-[#111827]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white ${
              destructive ? 'bg-[#DC2626] hover:bg-red-700' : 'bg-[#064E3B] hover:bg-[#047857]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading records" className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-white p-4">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-11 animate-pulse rounded-xl bg-[#F8FAF9]" />
      ))}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
      <h3 className="text-base font-bold text-[#111827]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#475569]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
