import { useEffect, useRef } from 'react';
import { motion, useInView, useMotionValue, useTransform, animate } from 'framer-motion';
import { Eyebrow } from './UI';
import { StackedLines } from './RevealText';
import { useI18n } from '../i18n/I18nContext';

function Counter({ value, className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-10%' });
  const numeric = parseFloat(value);
  const suffix = value.replace(/[\d.]/g, '');
  const count = useMotionValue(0);
  const text = useTransform(count, (v) => `${Math.round(v)}${suffix}`);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(count, numeric, { duration: 1.6, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [inView, numeric, count]);

  return <motion.dd ref={ref} className={className}>{text}</motion.dd>;
}

export default function Stats() {
  const { t } = useI18n();

  return (
    <section
      id="stats"
      className="relative isolate scroll-mt-24 overflow-hidden rounded-[2rem] bg-sand-deep"
    >
      <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
        <div className="relative min-h-[24rem] overflow-hidden">
          <img
            src="/images/background/agadir.jpg"
            alt="The Atlantic coastline near Agadir"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ocean-deep/85 via-ocean-deep/15 to-transparent" />

          <div className="absolute right-6 top-6 rounded-full border border-foam/35 bg-ocean-deep/25 px-4 py-2 text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-foam backdrop-blur">
            30°25′N · 9°36′W
          </div>

          <div className="absolute inset-x-6 bottom-6 flex items-end justify-between gap-4 text-foam">
            <p className="font-display text-3xl font-medium tracking-tight">Taghazout</p>
            <p className="max-w-[9rem] text-end text-[0.6rem] font-semibold uppercase leading-relaxed tracking-[0.18em] text-foam/75">
              {t.stats.caption}
            </p>
          </div>
        </div>

        <div className="relative bg-sand px-6 py-12 sm:px-10 sm:py-16">
          <div className="pointer-events-none absolute inset-0 pattern-zellige opacity-40" aria-hidden="true" />
          <div className="relative">
            <Eyebrow>{t.stats.eyebrow}</Eyebrow>
            <StackedLines
              as="h2"
              lines={t.stats.titleLines}
              className="mt-4 max-w-lg font-display text-4xl font-medium leading-[0.95] tracking-tight text-ink sm:text-6xl"
            />

            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8">
              {t.stats.items.map((stat) => (
                <div key={stat.label} className="border-t border-hairline pt-4">
                  <dt className="sr-only">{stat.label}</dt>
                  <Counter
                    value={stat.value}
                    className="font-display text-5xl font-medium tracking-tight text-ocean sm:text-6xl"
                  />
                  <dd className="mt-2 text-sm leading-relaxed text-ink-soft">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
