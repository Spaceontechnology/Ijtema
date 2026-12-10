import type { IjtemaEventDTO } from '@ijtema/shared';

const DEFAULT_CARD_IMAGE = '/images/card-ijtema.webp';

export function getEventCardImage(
  event: Pick<IjtemaEventDTO, 'slug' | 'posterUrl' | 'galleryImages'>,
): {
  src: string;
  isUploaded: boolean;
} {
  if (event.posterUrl) {
    return { src: event.posterUrl, isUploaded: true };
  }
  const galleryFirst = event.galleryImages?.[0]?.url;
  if (galleryFirst) {
    return { src: galleryFirst, isUploaded: true };
  }
  return {
    src: DEFAULT_CARD_IMAGE,
    isUploaded: false,
  };
}
