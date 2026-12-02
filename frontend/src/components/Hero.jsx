import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Compass } from 'lucide-react';
import Header from './Header';
import SurfScene from './SurfScene';
import { scrollToId } from '../hooks/useLenis';
import { useI18n } from '../i18n/I18nContext';

const EASE = [0.16, 1, 0.3, 1];

export default function Hero({ onOpenMenu }) {
  const { t } = useI18n();
  const wrapperRef = useRef(null);
  const reduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start start', 'end end'],
  });

  const scrollCueOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 0]);
  const panelY = useTransform(scrollYProgress, [0, 0.4], [0, -22]);

  return (
    <div ref={wrapperRef} className="relative h-[190vh]">
      <section
        className="sticky top-0 isolate flex flex-col overflow-hidden rounded-[2rem] bg-ocean-deep text-foam"
        style={{ height: 'calc(100svh - 1.5rem)', minHeight: '38rem' }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="animate-aurora absolute top-0 start-0 h-96 w-96 rounded-full bg-sun/25 blur-[70px]" />
          <div className="animate-aurora absolute top-40 end-0 h-96 w-96 rounded-full bg-ocean-light/30 blur-[90px]" />
          <div className="animate-aurora absolute bottom-0 start-0 h-80 w-80 rounded-full bg-cobalt/40 blur-[100px]" />
        </div>

        <SurfScene progress={scrollYProgress} />

        <Header onOpenMenu={onOpenMenu} />

        <div className="relative z-10 flex flex-1 flex-col justify-end px-6 pb-8 sm:px-10 sm:pb-12">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
            <div>
              <motion.div
                aria-hidden="true"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.8, ease: EASE, delay: 0.6 }}
                className="-z-10 absolute -top-24 start-0 h-80 w-80 rounded-full bg-sun/20 blur-[80px]"
              />
              <motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
                className="flex items-center gap-3 text-[0.65rem] font-bold uppercase tracking-[0.28em] text-sun"
              >
                <span className="h-px w-8 bg-sun/70" aria-hidden="true" />
                {t.hero.eyebrow}
              </motion.p>

              <h1 className="mt-4 max-w-4xl font-display text-[clamp(3.1rem,8vw,7.2rem)] font-medium leading-[0.88] tracking-[-0.045em] text-balance">
                {t.hero.titleLines.map((line, index) => (
                  <span className="clip-line block" key={line}>
                    <motion.span
                      className={`block ${index === 1 ? 'italic text-sun' : 'text-foam'}`}
                      initial={reduceMotion ? false : { y: '115%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 1, ease: EASE, delay: 0.35 + index * 0.1 }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE, delay: 0.65 }}
                className="mt-8 flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:items-center"
              >
                <Link
                  to="/reservation"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-sun px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-ocean-deep transition-colors hover:bg-foam"
                >
                  {t.hero.bookSession}
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />
                </Link>
                <button
                  onClick={() => scrollToId('lessons')}
                  className="rounded-full border border-foam/35 bg-foam/5 px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-foam backdrop-blur transition-colors hover:bg-foam/15"
                >
                  {t.hero.exploreTrips}
                </button>
              </motion.div>
            </div>

            <motion.aside
              style={reduceMotion ? undefined : { y: panelY }}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.55 }}
              className="postcard w-full max-w-sm justify-self-end bg-foam/95 p-5 text-ink backdrop-blur sm:p-6"
            >
              <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
                <div>
                  <p className="text-[0.6rem] font-bold uppercase tracking-[0.24em] text-ocean">
                    {t.hero.conditionsLabel}
                  </p>
                  <p className="mt-1 font-display text-2xl font-medium tracking-tight">
                    Agadir · 30°25′N
                  </p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand text-clay">
                  <Compass className="size-5" aria-hidden="true" />
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4">
                {t.hero.conditions.map((condition) => (
                  <div key={condition.label}>
                    <dt className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-ink-soft">
                      {condition.label}
                    </dt>
                    <dd className="mt-1 font-display text-lg font-medium text-ink">
                      {condition.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-5 border-t border-hairline pt-3 text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-soft">
                Taghazout · Anchor Point · Panorama
              </p>
            </motion.aside>
          </div>
        </div>

        <motion.div
          style={{ opacity: scrollCueOpacity }}
          className="pointer-events-none absolute bottom-7 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 lg:flex"
        >
          <span className="text-[0.6rem] uppercase tracking-[0.3em] text-foam/70">{t.hero.scroll}</span>
          <motion.span
            animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            className="text-sm text-foam/70"
          >
            &darr;
          </motion.span>
        </motion.div>

        <div className="absolute inset-x-0 bottom-0 z-20 h-0.5 bg-foam/15">
          <motion.div className="h-full origin-left bg-sun rtl:origin-right" style={{ scaleX: scrollYProgress }} />
        </div>
      </section>
    </div>
  );
}
