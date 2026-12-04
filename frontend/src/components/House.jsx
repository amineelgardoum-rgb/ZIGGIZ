import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { FadeRise, MediaSettle, WordsRise } from './RevealText';
import Guestbook from './Guestbook';

const PHOTOS = [
  { src: '/images/hostels/hostle2.jpg', altIndex: 0 },
  { src: '/images/hostels/hostle3.jpg', altIndex: 1 },
  { src: '/images/surf/surf2.jpeg', altIndex: 2 },
];

export default function House() {
  const { t } = useI18n();
  const p = t.place.house;

  return (
    <section id="house" aria-labelledby="house-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="lg:col-span-7">
          <FadeRise as="p" className="u-label">
            {p.eyebrow}
          </FadeRise>
          <WordsRise id="house-title" text={p.title} as="h2" className="type-h2 mt-3" />
        </div>
        <div className="lg:col-span-5 lg:justify-self-end">
          <FadeRise className="body-copy max-w-md" delay={0.15}>
            {p.body}
          </FadeRise>
          <Link to="/reservation" className="arrow-link mt-4">
            {p.cta}
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4 lg:mt-12 lg:gap-6">
        {PHOTOS.map((photo) => (
          <figure key={photo.src} className="photo-frame aspect-[4/3]">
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

      <Guestbook />
    </section>
  );
}
