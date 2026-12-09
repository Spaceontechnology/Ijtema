import type { IjtemaEventDTO } from '@ijtema/shared';

const ARCHITECTURAL_FALLBACKS = [
  '/images/card-dome.webp',
  '/images/card-courtyard.webp',
  '/images/hero-ijtema.webp',
] as const;

export function getEventCardImage(event: Pick<IjtemaEventDTO, 'slug' | 'posterUrl' | 'galleryImages'>): {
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
  let hash = 0;
  for (let i = 0; i < event.slug.length; i += 1) {
    hash = (hash * 31 + event.slug.charCodeAt(i)) >>> 0;
  }
  return {
    src: ARCHITECTURAL_FALLBACKS[hash % ARCHITECTURAL_FALLBACKS.length],
    isUploaded: false,
  };
}
