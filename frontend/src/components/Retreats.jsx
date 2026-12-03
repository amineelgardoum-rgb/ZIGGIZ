import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';

const PHOTOS = [
  { src: '/images/surf/surf5.jpeg', position: 'center 40%' },
  { src: '/images/activities/activitie2.jpeg' },
  { src: '/images/surf/surf1.jpeg' },
  { src: '/images/surf/surf9.jpeg', position: 'center 55%' },
];

export default function Retreats() {
  const { t } = useI18n();
  const p = t.place.retreats;
  const retreat = t.pricing.retreat;

  return (
    <section id="retreats" aria-labelledby="retreats-title" className="bg-sand-deep py-16 sm:py-20 lg:py-24">
      <div className="wrap">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="lg:col-span-7">
            <p className="u-label">{p.eyebrow}</p>
            <h2 id="retreats-title" className="type-h2 mt-3">
              {p.title}
            </h2>
          </div>
          <div className="lg:col-span-5 lg:justify-self-end">
            <p className="max-w-sm text-[1.0625rem] leading-relaxed text-ink">{p.side}</p>
            <Link to="/reservation?category=retreat" className="arrow-link mt-4">
              {p.cta}
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>

        <div className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-6 lg:mt-12">
          {retreat.durations.map((stay, i) => (
            <div key={stay.name} className="border-t border-ink/25 pt-4">
              <p className="u-label">0{i + 1}</p>
              <h3 className="type-h3 mt-5">{stay.name}</h3>
              <p className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-4xl leading-none text-ink tabular">{stay.value}</span>
                <span className="text-sm text-ink-soft">{stay.unit}</span>
              </p>
              <p className="mt-3 text-sm text-ink-soft">{stay.bonus}</p>
              <p className="mt-5 text-[0.8125rem] font-medium uppercase tracking-[0.1em] text-ochre">
                {retreat.priceOnRequest}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-9 max-w-2xl text-sm leading-relaxed text-ink-soft">{p.includes}</p>

        <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:mt-12">
          {PHOTOS.map((photo, i) => (
            <figure key={photo.src} className="photo-frame aspect-square">
              <img
                src={photo.src}
                alt={p.photoAlts[i]}
                loading="lazy"
                decoding="async"
                style={photo.position ? { objectPosition: photo.position } : undefined}
              />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
