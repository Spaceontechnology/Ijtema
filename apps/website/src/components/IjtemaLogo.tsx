import { useTranslation } from 'react-i18next';

export function IjtemaLogo({
  compact = false,
  inverted = false,
}: {
  compact?: boolean;
  inverted?: boolean;
}) {
  const { t } = useTranslation();
  const baseName = inverted ? 'logo-dark' : 'logo-light';

  return (
    <span className="inline-flex items-center">
      <picture className="inline-flex items-center">
        <source srcSet={`/images/${baseName}.webp`} type="image/webp" />
        <img
          src={`/images/${baseName}.png`}
          alt={t('brandName')}
          width={1020}
          height={379}
          decoding="async"
          className={`w-auto object-contain select-none ${
            compact ? 'h-9 sm:h-10' : 'h-11 sm:h-12'
          }`}
        />
      </picture>
    </span>
  );
}
