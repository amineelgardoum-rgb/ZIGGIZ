import { Link } from 'react-router-dom';
import { BedDouble, CarFront, UtensilsCrossed, Waves } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, MediaSettle, RiseGroup, RiseItem, WordsRise } from './RevealText';

const ICONS = [Waves, UtensilsCrossed, BedDouble, CarFront];

export default function IncludedBand() {
  const { t } = useI18n();
  const p = t.place.included;

  return (
    <section
      id="included"
      aria-labelledby="included-title"
      className="relative isolate overflow-hidden bg-ocean-deep text-foam"
    >
      <MediaSettle
        src="/images/surf/surf8.jpeg"
        alt=""
        duration={1.4}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_40%] opacity-40"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ocean-deep/80" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-ocean-deep/70 via-transparent to-ocean-deep/80"
      />

      <div className="wrap py-16 text-center sm:py-20 lg:py-24">
        <FadeRise as="p" className="u-label u-label-light">
          {p.eyebrow}
        </FadeRise>
        <WordsRise id="included-title" text={p.title} as="h2" className="type-h2 mt-3 text-foam" />
        <FadeRise
          className="mx-auto mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-foam/70"
          delay={0.18}
        >
          {p.subtitle}
        </FadeRise>

        <RiseGroup className="mt-10 grid gap-8 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-6" stagger={0.07}>
          {p.items.map((item, i) => {
            const Icon = ICONS[i] || Waves;
            return (
              <RiseItem key={item.title}>
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-foam/25 bg-foam/5">
                  <Icon className="size-6 text-sun" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-foam">{item.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-foam/65">
                  {item.body}
                </p>
              </RiseItem>
            );
          })}
        </RiseGroup>

        <Link to="/reservation" className="btn btn-accent mt-10">
          {p.cta}
          <span aria-hidden="true" className="btn-arrow">
            &rarr;
          </span>
        </Link>
      </div>
    </section>
  );
}
