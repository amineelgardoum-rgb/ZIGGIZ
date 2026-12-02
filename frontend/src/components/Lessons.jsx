import { useEffect, useState } from 'react';
import HoverBanner from './HoverBanner';
import { Eyebrow } from './UI';
import { StackedLines } from './RevealText';
import { useI18n } from '../i18n/I18nContext';
import { fetchServices } from '../lib/api';

const FALLBACK_PANELS = [
  { id: 'surf', service: 'Surf Lessons', image: '/images/surf/surf3.jpeg' },
  { id: 'quads', service: 'Quad Trips', image: '/images/activities/activitie3.jpg' },
  { id: 'boats', service: 'Boat Trips', image: '/images/activities/activitie4.jpg' },
  { id: 'hostel', service: 'Surf Hostel', image: '/images/hostels/hostle1.jpg' },
];

export default function Lessons() {
  const { t } = useI18n();
  const [backendServices, setBackendServices] = useState(null);

  useEffect(() => {
    fetchServices()
      .then((data) => {
        if (data && data.length > 0) {
          setBackendServices(data);
        }
      })
      .catch(() => {});
  }, []);

  const panels = backendServices
    ? backendServices.map((svc, i) => ({
        id: svc.name.toLowerCase().replace(/\s+/g, '-'),
        service: svc.name,
        image: svc.image || FALLBACK_PANELS[i]?.image || '',
        label: svc.name,
        description: svc.description,
        links: (svc.options || []).map((o) => ({ name: o.name, note: o.note })),
        cta: t.lessons.cta,
      }))
    : FALLBACK_PANELS.map((panel, i) => ({
        ...panel,
        label: t.lessons.panels[i].label,
        description: t.lessons.panels[i].description,
        links: t.lessons.panels[i].links,
        cta: t.lessons.cta,
      }));

  return (
    <section
      id="lessons"
      className="relative isolate scroll-mt-24 overflow-hidden rounded-[2rem] bg-sand px-6 py-16 sm:px-10 sm:py-24"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 pattern-zellige opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <Eyebrow>{t.lessons.ariaLabel}</Eyebrow>
            <StackedLines
              as="h2"
              lines={t.lessons.titleLines}
              className="mt-4 font-display text-4xl font-medium leading-[0.95] tracking-tight text-ink sm:text-6xl"
            />
          </div>
          <p className="max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base lg:justify-self-end">
            {t.lessons.description}
          </p>
        </div>

        <div className="mt-10 h-[36rem] md:h-[34rem]">
          <HoverBanner items={panels} label={t.lessons.ariaLabel} />
        </div>
      </div>
    </section>
  );
}
