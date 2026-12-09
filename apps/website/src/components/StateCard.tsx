import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { DistrictDTO, StateDTO } from '@ijtema/shared';

export function StateCard({ state }: { state: StateDTO }) {
  const { t } = useTranslation();
  const upcoming = state.upcomingCount ?? 0;
  const ongoing = state.ongoingCount ?? 0;

  return (
    <Link
      to={`/states/${state.slug}`}
      className="flex min-h-[44px] flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#064E3B]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-[#111827]">{state.name}</span>
        <span className="rounded-md bg-[#F8FAF9] px-2 py-0.5 text-[11px] font-semibold text-[#475569] border border-[#E2E8F0]">
          {state.code}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-2">
          {ongoing > 0 && (
            <span className="rounded-md bg-red-50 px-2 py-0.5 font-semibold text-[#DC2626]">
              {t('cards.ongoingCount', { count: ongoing })}
            </span>
          )}
          <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 font-semibold text-[#064E3B]">
            {t('cards.upcomingCount', { count: upcoming })}
          </span>
        </div>
        <span className="font-semibold text-[#047857]">{t('cards.viewEvents')}</span>
      </div>
    </Link>
  );
}

export function DistrictCard({ district }: { district: DistrictDTO }) {
  const { t } = useTranslation();
  const stateName = typeof district.state === 'object' ? district.state.name : '';
  const upcoming = district.upcomingCount ?? 0;
  const ongoing = district.ongoingCount ?? 0;

  return (
    <Link
      to={`/districts/${district.slug}`}
      className="flex min-h-[44px] flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#064E3B]"
    >
      <div>
        <div className="flex items-center gap-1.5 font-semibold text-[#111827]">
          <MapPin className="h-4 w-4 text-[#047857]" aria-hidden="true" />
          <span>{district.name}</span>
        </div>
        {stateName && <p className="mt-1 text-xs text-[#475569]">{stateName}</p>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex gap-2">
          {ongoing > 0 && (
            <span className="rounded-md bg-red-50 px-2 py-0.5 font-semibold text-[#DC2626]">
              {t('cards.ongoingCount', { count: ongoing })}
            </span>
          )}
          <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 font-semibold text-[#064E3B]">
            {t('cards.upcomingCount', { count: upcoming })}
          </span>
        </div>
        <span className="font-semibold text-[#047857]">{t('cards.viewEvents')}</span>
      </div>
    </Link>
  );
}
