import { useTranslation } from 'react-i18next';

export function IjtemaLogo({
  compact = false,
  inverted = false,
}: {
  compact?: boolean;
  inverted?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="10" fill={inverted ? '#D8B979' : '#064E3B'} />
        <path
          d="M18 6C13.2 10.4 10 15 10 21.5V29h16v-7.5C26 15 22.8 10.4 18 6Z"
          stroke={inverted ? '#052E23' : '#FFFFFF'}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M18 11.5C15.2 14.4 13.5 17.5 13.5 21.5V29h9v-7.5c0-4-1.7-7.1-4.5-10Z"
          stroke={inverted ? '#064E3B' : '#C9A96E'}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span
          className={`text-base font-bold tracking-tight sm:text-lg ${
            inverted ? 'text-white' : 'text-[#064E3B]'
          }`}
        >
          {t('brandName')}
        </span>
        {!compact && (
          <span
            className={`hidden text-[11px] font-medium sm:block ${
              inverted ? 'text-[#E8F5EC]' : 'text-[#475569]'
            }`}
          >
            {t('brandTagline')}
          </span>
        )}
      </span>
    </span>
  );
}
