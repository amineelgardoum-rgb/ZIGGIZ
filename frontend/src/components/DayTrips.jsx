import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, MediaSettle, RiseGroup, RiseItem, WordsRise } from './RevealText';

const FEATURED = [
  [0, 1, 4, 5],
  [3, 6, 7, 8],
];
const PHOTOS = [
  { src: '/images/activities/activitie1.jpeg', altIndex: 0 },
  { src: '/images/activities/activitie4.jpg', altIndex: 1 },
];

export default function DayTrips() {
  const { t } = useI18n();
  const p = t.place.trips;
  const excursions = t.pricing.excursions;

  const groups = FEATURED.map((indices, g) => ({
    label: p.groupLabels[g],
    items: indices.map((i) => excursions.items[i]),
  }));

  return (
    <section id="trips" aria-labelledby="trips-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="lg:col-span-7">
          <FadeRise as="p" className="u-label">
            {p.eyebrow}
          </FadeRise>
          <WordsRise id="trips-title" text={p.title} as="h2" className="type-h2 mt-3" />
        </div>
        <div className="lg:col-span-5 lg:justify-self-end lg:text-end">
          <FadeRise className="text-[1.0625rem] text-ink-soft" delay={0.15}>
            {p.side}
          </FadeRise>
          <Link to="/reservation" className="arrow-link mt-3">
            {p.allTrips}
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-6">
        {groups.map((group) => (
          <div key={group.label} className="lg:col-span-3">
            <p className="u-label">{group.label}</p>
            <RiseGroup as="ul" className="rows mt-3" stagger={0.045}>
              {group.items.map((item) => (
                <RiseItem as="li" key={item.name} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[1.0625rem] font-medium leading-snug text-ink">{item.name}</p>
                    <p className="shrink-0 font-display text-lg leading-none text-ink tabular">
                      {item.mad}
                      <span className="ms-1 font-body text-[0.65rem] font-medium uppercase tracking-[0.1em] text-ink-soft">
                        MAD
                      </span>
                    </p>
                  </div>
                  <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">{item.note}</p>
                </RiseItem>
              ))}
            </RiseGroup>
          </div>
        ))}

        <div className="grid grid-cols-2 gap-3 lg:col-span-6 lg:gap-6">
          {PHOTOS.map((photo) => (
            <figure key={photo.src} className="photo-frame aspect-[4/5]">
              <MediaSettle as="div" className="h-full w-full" scale={1.035}>
                <img
                  src={photo.src}
                  alt={p.photoAlts[photo.altIndex]}
                  loading="lazy"
                  decoding="async"
                />
              </MediaSettle>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
