import { useQuery } from '@tanstack/react-query';
import { Calendar, Compass, MapPin, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StateDTO } from '@ijtema/shared';
import { publicApi } from '../services/api';

export interface FilterValues {
  q: string;
  state: string;
  district: string;
  status: string;
}

export function EventFilters({
  values,
  states,
  onChange,
  onSubmit,
  onClear,
  compact = false,
  variant = 'default',
}: {
  values: FilterValues;
  states: StateDTO[];
  onChange: (next: FilterValues) => void;
  onSubmit: () => void;
  onClear: () => void;
  compact?: boolean;
  variant?: 'default' | 'hero';
}) {
  const { t } = useTranslation();

  const districtsQuery = useQuery({
    queryKey: ['districts-for-state', values.state],
    queryFn: () => publicApi.getStateDistricts(values.state),
    enabled: Boolean(values.state),
  });

  const districts = districtsQuery.data?.data ?? [];
  const hasFilters = Boolean(
    values.q || values.state || values.district || (values.status && values.status !== 'all'),
  );

  if (variant === 'hero') {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        aria-label="Find Ijtema search bar"
        className="space-y-2.5 sm:space-y-3"
        {...({
          toolname: 'search_ijtema_gatherings',
          tooldescription:
            'Search upcoming, ongoing, and completed Tablighi Jamaat Ijtema gatherings in India by city, state, district, or status.',
        } as Record<string, string>)}
      >
        <div className="grid grid-cols-2 items-end gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.95fr)_auto]">
          <div className="col-span-2 lg:col-span-1">
            <label
              htmlFor="hero-filter-search"
              className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-sm sm:font-bold sm:text-[#111827]"
            >
              {t('filters.searchLabel')}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B] sm:left-3.5 sm:h-5 sm:w-5"
                aria-hidden="true"
              />
              <input
                id="hero-filter-search"
                type="search"
                value={values.q}
                onChange={(e) => onChange({ ...values, q: e.target.value })}
                placeholder={t('filters.searchPlaceholder')}
                className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] pl-10 pr-3 text-sm text-[#111827] placeholder:text-[#475569] focus:border-[#064E3B] focus:bg-white focus:outline-none sm:min-h-[50px] sm:pl-11 sm:text-base"
              />
            </div>
          </div>

          <div className="col-span-1">
            <label
              htmlFor="hero-filter-state"
              className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-sm sm:font-bold sm:text-[#111827]"
            >
              {t('filters.stateLabel')}
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B] sm:left-3.5 sm:h-5 sm:w-5"
                aria-hidden="true"
              />
              <select
                id="hero-filter-state"
                value={values.state}
                onChange={(e) =>
                  onChange({ ...values, state: e.target.value, district: '' })
                }
                className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] pl-9 pr-2 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none sm:min-h-[50px] sm:pl-11 sm:pr-7 sm:text-base"
              >
                <option value="">{t('filters.allStates')}</option>
                {states.map((st) => (
                  <option key={st._id} value={st.slug}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={values.state ? 'col-span-1 block' : 'hidden sm:block'}>
            <label
              htmlFor="hero-filter-district"
              className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-sm sm:font-bold sm:text-[#111827]"
            >
              {t('filters.districtLabel')}
            </label>
            <div className="relative">
              <Compass
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B] sm:left-3.5 sm:h-5 sm:w-5"
                aria-hidden="true"
              />
              <select
                id="hero-filter-district"
                value={values.district}
                disabled={!values.state || districtsQuery.isLoading}
                onChange={(e) => onChange({ ...values, district: e.target.value })}
                className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] pl-9 pr-2 text-sm text-[#111827] disabled:bg-slate-100 disabled:text-[#475569] focus:border-[#064E3B] focus:bg-white focus:outline-none sm:min-h-[50px] sm:pl-11 sm:pr-7 sm:text-base"
              >
                <option value="">
                  {values.state ? t('filters.allDistricts') : t('filters.selectStateFirst')}
                </option>
                {districts.map((dt) => (
                  <option key={dt._id} value={dt.slug}>
                    {dt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={values.state ? 'col-span-2 sm:col-span-1' : 'col-span-1'}>
            <label
              htmlFor="hero-filter-status"
              className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-sm sm:font-bold sm:text-[#111827]"
            >
              {t('filters.statusLabel')}
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B] sm:left-3.5 sm:h-5 sm:w-5"
                aria-hidden="true"
              />
              <select
                id="hero-filter-status"
                value={values.status}
                onChange={(e) => onChange({ ...values, status: e.target.value })}
                className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] pl-9 pr-2 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none sm:min-h-[50px] sm:pl-11 sm:pr-7 sm:text-base"
              >
                <option value="all">{t('filters.allStatuses')}</option>
                <option value="ongoing">{t('status.ongoing')}</option>
                <option value="upcoming">{t('status.upcoming')}</option>
                <option value="completed">{t('status.completed')}</option>
              </select>
            </div>
          </div>

          <div className="col-span-2 flex items-center gap-2 lg:col-span-1">
            <button
              type="submit"
              className="inline-flex min-h-[46px] flex-1 shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-[#D8B979] px-5 text-sm font-bold text-[#052E23] transition-colors hover:bg-[#C9A96E] sm:min-h-[50px] sm:text-base lg:w-auto lg:flex-none"
            >
              <span>{t('filters.searchBtn')}</span>
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#052E23] text-white">
                <Search className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={onClear}
                aria-label={t('filters.clearBtn')}
                title={t('filters.clearBtn')}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#111827] hover:border-[#064E3B] hover:text-[#064E3B] sm:min-h-[50px]"
              >
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('filters.clearBtn')}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    );
  }

  if (compact) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        aria-label="Quick search Ijtema"
      >
        <div className="flex-1">
          <label htmlFor="filter-search" className="sr-only">
            {t('filters.searchLabel')}
          </label>
          <input
            id="filter-search"
            type="search"
            value={values.q}
            onChange={(e) => onChange({ ...values, q: e.target.value })}
            placeholder={t('filters.searchPlaceholder')}
            className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#064E3B] focus:outline-none"
          />
        </div>

        <div className="sm:w-48">
          <label htmlFor="filter-state" className="sr-only">
            {t('filters.stateLabel')}
          </label>
          <select
            id="filter-state"
            value={values.state}
            onChange={(e) =>
              onChange({ ...values, state: e.target.value, district: '' })
            }
            className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:outline-none"
          >
            <option value="">{t('filters.allStates')}</option>
            {states.map((st) => (
              <option key={st._id} value={st.slug}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        {values.state && (
          <div className="sm:w-44">
            <label htmlFor="filter-district" className="sr-only">
              {t('filters.districtLabel')}
            </label>
            <select
              id="filter-district"
              value={values.district}
              disabled={districtsQuery.isLoading}
              onChange={(e) => onChange({ ...values, district: e.target.value })}
              className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:outline-none"
            >
              <option value="">{t('filters.allDistricts')}</option>
              {districts.map((dt) => (
                <option key={dt._id} value={dt.slug}>
                  {dt.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="submit"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t('filters.searchBtn')}</span>
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
      aria-label="Filter Ijtema events"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label
            htmlFor="filter-search"
            className="mb-1 block text-xs font-semibold text-[#475569]"
          >
            {t('filters.searchLabel')}
          </label>
          <input
            id="filter-search"
            type="search"
            value={values.q}
            onChange={(e) => onChange({ ...values, q: e.target.value })}
            placeholder={t('filters.searchPlaceholder')}
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#064E3B] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="filter-state"
            className="mb-1 block text-xs font-semibold text-[#475569]"
          >
            {t('filters.stateLabel')}
          </label>
          <select
            id="filter-state"
            value={values.state}
            onChange={(e) =>
              onChange({ ...values, state: e.target.value, district: '' })
            }
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
          >
            <option value="">{t('filters.allStates')}</option>
            {states.map((st) => (
              <option key={st._id} value={st.slug}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="filter-district"
            className="mb-1 block text-xs font-semibold text-[#475569]"
          >
            {t('filters.districtLabel')}
          </label>
          <select
            id="filter-district"
            value={values.district}
            disabled={!values.state || districtsQuery.isLoading}
            onChange={(e) => onChange({ ...values, district: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827] disabled:bg-slate-100 disabled:text-[#64748B] focus:border-[#064E3B] focus:bg-white focus:outline-none"
          >
            <option value="">{t('filters.allDistricts')}</option>
            {districts.map((dt) => (
              <option key={dt._id} value={dt.slug}>
                {dt.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="filter-status"
            className="mb-1 block text-xs font-semibold text-[#475569]"
          >
            {t('filters.statusLabel')}
          </label>
          <select
            id="filter-status"
            value={values.status}
            onChange={(e) => onChange({ ...values, status: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
          >
            <option value="all">{t('filters.allStatuses')}</option>
            <option value="ongoing">{t('status.ongoing')}</option>
            <option value="upcoming">{t('status.upcoming')}</option>
            <option value="completed">{t('status.completed')}</option>
            <option value="postponed">{t('status.postponed')}</option>
            <option value="cancelled">{t('status.cancelled')}</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t('filters.searchBtn')}</span>
        </button>
        {hasFilters && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:border-[#064E3B] hover:text-[#111827]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>{t('filters.clearBtn')}</span>
          </button>
        )}
      </div>
    </form>
  );
}
