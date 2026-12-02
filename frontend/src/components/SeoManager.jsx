import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import {
  DEFAULT_IMAGE,
  SITE_URL,
  localeFor,
  travelAgencyJsonLd,
  useSeo,
  websiteJsonLd,
} from '../lib/seo';

const PAGE_META = {
  '/': {
    title: 'Ziggiz — Surf stays, lessons & day trips in Taghazout, Morocco',
    description:
      'Surf retreats, lessons, boat trips, quads and hostels on Morocco’s Atlantic coast. Local guides, small groups and door-to-door day trips from Agadir.',
  },
  '/reservation': {
    title: 'Book a surf lesson or Atlantic day trip — Ziggiz',
    description:
      'Reserve surf lessons, retreats, boat trips, quads or a hostel bed in Taghazout. Pay online by card or in cash on arrival.',
  },
  '/signin': {
    title: 'Admin sign in — Ziggiz',
    description: 'Private admin access for the Ziggiz crew.',
    noindex: true,
  },
  '/admin': {
    title: 'Admin dashboard — Ziggiz',
    description: 'Private booking and review management for the Ziggiz crew.',
    noindex: true,
  },
};

export default function SeoManager() {
  const { pathname } = useLocation();
  const { lang } = useI18n();
  const meta = PAGE_META[pathname] || PAGE_META['/'];

  const jsonLd = useMemo(() => {
    if (meta.noindex) return [];
    if (pathname === '/') return [travelAgencyJsonLd, websiteJsonLd];
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: meta.title,
        description: meta.description,
        url: `${SITE_URL}${pathname}`,
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
    ];
  }, [meta, pathname]);

  useSeo({
    title: meta.title,
    description: meta.description,
    path: pathname,
    image: DEFAULT_IMAGE,
    noindex: Boolean(meta.noindex),
    jsonLd,
    locale: localeFor(lang),
  });

  return null;
}
