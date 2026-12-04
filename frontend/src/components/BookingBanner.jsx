import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, MediaSettle, RiseGroup, RiseItem, WordsRise } from './RevealText';

export default function BookingBanner() {
  const { t } = useI18n();
  const p = t.place.banner;
  const retreat = t.pricing.retreat;

  return (
    <section aria-labelledby="banner-title" className="relative isolate overflow-hidden bg-ocean-deep text-foam">
      <MediaSettle
        src="/images/surf/surf10.jpg"
        alt=""
        duration={1.4}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_45%]"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ocean-deep/75" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-ocean-deep/80 via-ocean-deep/40 to-ocean-deep/80"
      />

      <div className="wrap grid gap-12 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:py-24">
        <div className="max-w-xl">
          <FadeRise as="p" className="font-script text-3xl text-sun sm:text-4xl" y={14}>
            {p.script}
          </FadeRise>
          <WordsRise id="banner-title" text={p.title} as="h2" className="type-h2 mt-2 text-foam" />
          <FadeRise className="mt-5 text-[1.0625rem] leading-relaxed text-foam/80" delay={0.15}>
            {p.body}
          </FadeRise>

          <RiseGroup as="ul" className="mt-7 space-y-3" stagger={0.06} delay={0.06}>
            {p.points.map((point) => (
              <RiseItem as="li" key={point} className="flex items-start gap-3 text-sm text-foam/85">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-sun/20 text-sun">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {point}
              </RiseItem>
            ))}
          </RiseGroup>

          <Link to="/reservation?category=retreat" className="btn btn-accent mt-8">
            {p.cta}
            <span aria-hidden="true" className="btn-arrow">
              &rarr;
            </span>
          </Link>
          <p className="mt-4 text-xs uppercase tracking-[0.14em] text-foam/55">{p.note}</p>
        </div>

        <div className="relative mx-auto w-full max-w-sm lg:ms-auto lg:me-6">
          <div
            aria-hidden="true"
            className="absolute -bottom-8 -start-6 -z-10 h-40 w-40 rounded-full bg-coral/40 blur-3xl"
          />
          <div className="tilt-card rounded-[2rem] border border-white/60 bg-white p-2.5 text-ink shadow-[0_40px_90px_-40px_rgba(2,16,28,0.95)]">
            <div className="rounded-[1.5rem] bg-sand-deep p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-ink">
                  Ziggiz
                </p>
                <span className="max-w-[62%] rounded-full bg-coral px-2.5 py-1 text-end text-[0.6rem] font-semibold uppercase leading-tight tracking-[0.12em] text-white">
                  {p.script}
                </span>
              </div>

              <div className="relative mt-4 overflow-hidden rounded-xl">
                <img
                  src="/images/surf/surf3.jpeg"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
                <span className="absolute start-3 top-3 rounded-full bg-ocean-deep/70 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-foam backdrop-blur">
                  Taghazout
                </span>
              </div>

              <ul className="mt-4">
                {retreat.durations.map((stay) => (
                  <li
                    key={stay.name}
                    className="flex items-center justify-between gap-3 border-b border-hairline py-2.5 last:border-0"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">{stay.name}</span>
                      <span className="mt-0.5 block text-[0.7rem] text-ink-soft">{stay.bonus}</span>
                    </span>
                    <span className="shrink-0 font-display text-lg leading-none text-ink tabular">
                      {stay.value}
                      <span className="ms-1 font-body text-[0.65rem] font-medium uppercase tracking-[0.1em] text-ink-soft">
                        {stay.unit}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-3 text-[0.7rem] uppercase tracking-[0.12em] text-ochre">
                {retreat.priceOnRequest}
              </p>
              <Link to="/reservation?category=retreat" className="btn btn-ink mt-4 w-full !py-3">
                {p.cta}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
