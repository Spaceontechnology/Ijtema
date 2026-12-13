import { useEffect } from 'react';

export interface PageSeoInput {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  robots?: string;
  jsonLd?: Record<string, unknown>;
}

const DEFAULT_KEYWORDS =
  'Tablighi Jamaat Ijtema, Ijtema India, Tablighi Ijtema 2026, All India Ijtema Dates, State Ijtema Schedule, District Ijtema, Ijtema Bayaan Dua Timings, ijtema.in';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string): void {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function usePageSeo(input: PageSeoInput): void {
  const {
    title,
    description,
    keywords = DEFAULT_KEYWORDS,
    canonicalPath,
    ogType = 'website',
    ogImage = '/images/hero-desktop.jpg',
    robots = 'index, follow, max-image-preview:large, max-snippet:-1',
    jsonLd,
  } = input;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const origin = window.location.origin;
    const resolvedPath = canonicalPath ?? window.location.pathname;
    const canonicalUrl = `${origin}${resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`}`;
    const absoluteImage = ogImage.startsWith('http') ? ogImage : `${origin}${ogImage}`;

    document.title = title;
    upsertMeta('name', 'robots', robots);
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'keywords', keywords);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', absoluteImage);
    upsertMeta('property', 'og:site_name', 'Ijtema India');
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', absoluteImage);
    upsertLink('canonical', canonicalUrl);

    if (jsonLd) {
      let ldEl = document.getElementById('ijtema-seo-ld') as HTMLScriptElement | null;
      if (!ldEl) {
        ldEl = document.createElement('script');
        ldEl.id = 'ijtema-seo-ld';
        ldEl.type = 'application/ld+json';
        document.head.appendChild(ldEl);
      }
      ldEl.textContent = JSON.stringify(jsonLd);
    }
  }, [title, description, keywords, canonicalPath, ogType, ogImage, robots, jsonLd]);
}
