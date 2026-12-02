import { useEffect } from 'react';

const env = import.meta.env || {};
export const SITE_URL = String(env.VITE_SITE_URL || 'https://ziggiz.com').replace(/\/$/, '');
export const SITE_NAME = 'Ziggiz';
export const DEFAULT_IMAGE = `${SITE_URL}/images/background/agadir.jpg`;
export const SOCIAL_LINKS = [
  'https://instagram.com/ziggizsurfco',
  'https://x.com/ziggizsurfco',
  'https://youtube.com/@ziggizsurfco',
  'https://tiktok.com/@ziggizsurfco',
];

const LOCALES = { en: 'en_US', fr: 'fr_FR', ar: 'ar_MA' };

function setMeta(attribute, key, content) {
  if (typeof document === 'undefined') return;
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMeta(attribute, key) {
  if (typeof document === 'undefined') return;
  document.head.querySelectorAll(`meta[${attribute}="${key}"]`).forEach((element) => element.remove());
}

function setLink(rel, href) {
  if (typeof document === 'undefined') return;
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

function setJsonLd(items) {
  if (typeof document === 'undefined') return;
  document.head.querySelectorAll('script[data-seo-jsonld]').forEach((element) => element.remove());
  items.forEach((item) => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.seoJsonld = 'true';
    script.textContent = JSON.stringify(item);
    document.head.appendChild(script);
  });
}

export function applySeo({
  title,
  description,
  path = '/',
  image = DEFAULT_IMAGE,
  noindex = false,
  jsonLd = [],
  locale = 'en_US',
}) {
  if (typeof document === 'undefined') return;

  const canonical = `${SITE_URL}${path === '/' ? '/' : path}`;
  document.title = title;

  setMeta('name', 'description', description);
  setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
  setMeta('name', 'author', SITE_NAME);

  setLink('canonical', canonical);

  setMeta('property', 'og:site_name', SITE_NAME);
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', canonical);
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:image:alt', 'Surf and coastline in Taghazout, Morocco');
  setMeta('property', 'og:locale', locale);

  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', image);
  setMeta('name', 'twitter:image:alt', 'Surf and coastline in Taghazout, Morocco');

  if (noindex) {
    setMeta('name', 'robots', 'noindex, nofollow');
  } else {
    removeMeta('name', 'robots');
    setMeta('name', 'robots', 'index, follow, max-image-preview:large');
  }

  setJsonLd(jsonLd);
}

export function useSeo(config) {
  const { title, description, path, image, noindex, jsonLd, locale } = config;
  useEffect(() => {
    applySeo({ title, description, path, image, noindex, jsonLd, locale });
  }, [title, description, path, image, noindex, jsonLd, locale]);
}

export const travelAgencyJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'TravelAgency',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  image: DEFAULT_IMAGE,
  logo: `${SITE_URL}/favicon.svg`,
  description:
    'Surf stays, lessons, retreats and Atlantic day trips on Morocco’s coast, based in Taghazout and Agadir.',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Taghazout',
    addressRegion: 'Agadir',
    addressCountry: 'MA',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 30.5444,
    longitude: -9.7092,
  },
  areaServed: ['Taghazout', 'Agadir', 'Essaouira', 'Paradise Valley', 'Morocco'],
  priceRange: 'MAD 300–2500',
  sameAs: SOCIAL_LINKS,
};

export const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: ['en', 'fr', 'ar'],
  publisher: { '@id': `${SITE_URL}/#organization` },
};

export function localeFor(lang) {
  return LOCALES[lang] || LOCALES.en;
}
