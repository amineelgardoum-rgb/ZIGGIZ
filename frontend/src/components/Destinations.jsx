import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, MediaSettle, WordsRise } from './RevealText';

const DESTINATION_MEDIA = [
  { img: '/images/background/taghazout.webp', href: '/reservation?service=Surf%20Hostel' },
  { img: '/images/surf/surf9.jpeg', href: '/reservation?service=Surf%20Lessons' },
  { img: '/images/background/aghroud.png', href: '/reservation?service=Excursions' },
  { img: '/images/activities/activitie3.jpg', href: '/reservation?service=Excursions' },
  { img: '/images/background/agadir.webp', href: '/reservation?service=Excursions' },
];

export default function Destinations() {
  const { t } = useI18n();
  const p = t.place.destinations;

  return (
    <section id="destinations" aria-labelledby="destinations-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <FadeRise as="p" className="u-label">
          {p.eyebrow}
        </FadeRise>
        <WordsRise id="destinations-title" text={p.title} as="h2" className="type-h2 mt-3" />
        <FadeRise className="body-copy mx-auto mt-4 max-w-xl" delay={0.18}>
          {p.subtitle}
        </FadeRise>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:mt-12 lg:grid-cols-3">
        {p.items.map((item, i) => {
          const media = DESTINATION_MEDIA[i];
          return (
            <Link
              key={item.name}
              to={media.href}
              className="card-hover group relative isolate aspect-[4/3] overflow-hidden rounded-2xl bg-ghost"
            >
              <MediaSettle as="div" className="h-full w-full" scale={1.035}>
                <img
                  src={media.img}
                  alt={`${item.name} — ${item.tag}`}
                  loading="lazy"
                  decoding="async"
                  className="card-hover-media h-full w-full object-cover"
                />
              </MediaSettle>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-ocean-deep/90 via-ocean-deep/20 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 text-foam sm:p-6">
                <p className="font-script text-2xl leading-none text-sun sm:text-3xl">
                  {item.script}
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold uppercase leading-tight tracking-[0.02em] sm:text-2xl">
                  {item.name}
                </h3>
                <p className="mt-1 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-foam/70">
                  {item.tag}
                </p>
              </div>
            </Link>
          );
        })}

        <Link
          to="/reservation"
          className="card-hover group relative isolate flex aspect-[4/3] flex-col items-center justify-center overflow-hidden rounded-2xl bg-ocean-deep p-6 text-center text-foam"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_30%_20%,rgba(103,199,212,0.32),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(232,93,42,0.35),transparent_50%)]"
          />
          <FadeRise as="p" className="font-script text-3xl leading-none text-sun" y={10} duration={0.6} delay={0.1}>
            Taghazout
          </FadeRise>
          <FadeRise as="p" className="mt-3 font-display text-xl font-bold uppercase leading-tight tracking-[0.02em] sm:text-2xl" y={12} duration={0.65} delay={0.18}>
            {p.cta}
          </FadeRise>
          <span
            aria-hidden="true"
            className="mt-5 grid size-11 place-items-center rounded-full border border-foam/30 transition-transform duration-300 ease-out group-hover:translate-x-1"
          >
            <ArrowRight className="size-5" />
          </span>
        </Link>
      </div>
    </section>
  );
}
