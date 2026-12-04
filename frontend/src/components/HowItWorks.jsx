import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, RiseGroup, RiseItem, WordsRise } from './RevealText';

function WaveArt() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="size-14">
      <path
        d="M33 11c7.5 4 10.8 12.5 7.4 21.5L34 48l-6.4-15.5C24.2 23.5 27.5 15 35 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M34.5 19v20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M7 47c4.5-4 9-4 13.5 0s9 4 13.5 0 9-4 13.5 0 5.5 3.5 9 1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="47" cy="14" r="5" className="text-sun" fill="currentColor" />
    </svg>
  );
}

function CalendarArt() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="size-14">
      <circle cx="49" cy="13" r="5.5" className="text-sun" fill="currentColor" />
      <rect x="9" y="18" width="41" height="33" rx="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M9 28h41M21 13v9M38 13v9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M20 38h7M31 38h6M20 46h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VanArt() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="size-14">
      <path
        d="M8 39V28l7-9h22l9 10v10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8 39h48v7H8v-7Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M15 28h14M33 28h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="18" cy="46" r="5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="46" cy="46" r="5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M4 55h12M28 55h8M48 55h12"
        className="text-coral"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

const ART = [WaveArt, CalendarArt, VanArt];

export default function HowItWorks() {
  const { t } = useI18n();
  const p = t.place.how;

  return (
    <section id="how" aria-labelledby="how-title" className="bg-sand-deep py-16 sm:py-20 lg:py-24">
      <div className="wrap">
        <div className="mx-auto max-w-2xl text-center">
          <FadeRise as="p" className="u-label">
            {p.eyebrow}
          </FadeRise>
          <WordsRise id="how-title" text={p.title} as="h2" className="type-h2 mt-3" />
          <FadeRise className="body-copy mx-auto mt-4 max-w-xl" delay={0.18}>
            {p.subtitle}
          </FadeRise>
        </div>

        <RiseGroup className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8 lg:mt-14" stagger={0.09}>
          {p.steps.map((step, i) => {
            const Art = ART[i];
            return (
              <RiseItem key={step.title} className="text-center">
                <div className="mx-auto grid size-28 place-items-center rounded-full border border-ocean/15 bg-white text-ocean shadow-[0_18px_40px_-32px_rgba(15,42,61,0.5)]">
                  <Art />
                </div>
                <p className="u-label mt-5">0{i + 1}</p>
                <h3 className="type-h3 mt-2">{step.title}</h3>
                <p className="mx-auto mt-3 max-w-xs text-[0.9375rem] leading-relaxed text-ink-soft">
                  {step.body}
                </p>
              </RiseItem>
            );
          })}
        </RiseGroup>

        <div className="mt-10 text-center">
          <Link to="/reservation" className="btn btn-ink">
            {p.cta}
            <span aria-hidden="true" className="btn-arrow">
              &rarr;
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
