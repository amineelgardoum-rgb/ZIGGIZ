import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { goTo } from '../hooks/useLenis';
import { FadeRise, MediaSettle, WordsRise } from './RevealText';

const RETREAT_PHOTOS = [
  '/images/surf/surf3.jpeg',
  '/images/surf/surf8.jpeg',
  '/images/surf/surf9.jpeg',
];

export default function Deals() {
  const { t } = useI18n();
  const p = t.place.deals;
  const retreat = t.pricing.retreat;
  const retreatPhotoAlts = t.place.retreats.photoAlts;
  const excursions = t.pricing.excursions;
  const dayTrip = excursions.items[0];

  const cards = [
    ...retreat.durations.map((stay, i) => ({
      id: stay.name,
      title: stay.name,
      meta: `${stay.value} ${stay.unit}`,
      badge: stay.bonus,
      price: retreat.priceOnRequest,
      href: `/reservation?${new URLSearchParams({
        category: 'retreat',
        option: `${stay.value}-Day Blissful Retreat`,
      })}`,
      img: RETREAT_PHOTOS[i],
      alt: retreatPhotoAlts[i] || p.title,
    })),
    {
      id: 'day-trip',
      title: p.dayTripTitle,
      meta: dayTrip.name,
      badge: `${p.from} ${dayTrip.mad} MAD`,
      price: p.dayTripText,
      href: '/reservation?service=Excursions',
      img: '/images/activities/activitie1.jpeg',
      alt: p.dayTripText,
    },
  ];

  return (
    <section id="retreats" aria-labelledby="deals-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <FadeRise as="p" className="u-label">
          {p.eyebrow}
        </FadeRise>
        <WordsRise id="deals-title" text={p.title} as="h2" className="type-h2 mt-3" />
        <FadeRise className="body-copy mx-auto mt-4 max-w-xl" delay={0.18}>
          {p.subtitle}
        </FadeRise>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4 lg:gap-6">
        {cards.map((card) => (
          <Link
            key={card.id}
            to={card.href}
            aria-label={`${p.view}: ${card.title}`}
            className="card-hover group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-white"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-ghost">
              <MediaSettle as="div" className="h-full w-full" scale={1.035}>
                <img
                  src={card.img}
                  alt={card.alt}
                  loading="lazy"
                  decoding="async"
                  className="card-hover-media h-full w-full object-cover"
                />
              </MediaSettle>
              <span className="absolute end-3 top-3 max-w-[85%] rounded-full bg-coral px-3 py-1.5 text-[0.6rem] font-semibold uppercase leading-tight tracking-[0.1em] text-white shadow-[0_10px_20px_-12px_rgba(232,93,42,0.9)]">
                {card.badge}
              </span>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <p className="u-label">{card.meta}</p>
              <h3 className="type-h3 mt-2">{card.title}</h3>
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <p className="max-w-[75%] text-[0.8125rem] leading-relaxed text-ink-soft">
                  {card.price}
                </p>
                <span
                  aria-hidden="true"
                  className="card-hover-arrow grid size-9 shrink-0 place-items-center rounded-full border border-hairline text-ink"
                >
                  <ArrowUpRight className="size-4" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-8 text-center">
        <a href="#trips" onClick={goTo('trips')} className="arrow-link">
          {t.place.trips.allTrips}
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </section>
  );
}
