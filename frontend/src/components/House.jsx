import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import Guestbook from './Guestbook';

const PHOTOS = [
  {
    src: '/images/hostels/hostle2.jpg',
    altIndex: 0,
    className: 'col-span-2 aspect-[4/5] lg:col-span-4',
  },
  {
    src: '/images/hostels/hostle3.jpg',
    altIndex: 1,
    className: 'col-span-1 aspect-square lg:col-span-4',
  },
  {
    src: '/images/surf/surf2.jpeg',
    altIndex: 2,
    className: 'col-span-1 aspect-[4/3] lg:col-span-4',
  },
];

export default function House() {
  const { t } = useI18n();
  const p = t.place.house;

  return (
    <section id="house" aria-labelledby="house-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="lg:col-span-7">
          <p className="u-label">{p.eyebrow}</p>
          <h2 id="house-title" className="type-h2 mt-3">
            {p.title}
          </h2>
        </div>
        <div className="lg:col-span-5 lg:justify-self-end">
          <p className="body-copy max-w-md">{p.body}</p>
          <Link to="/reservation" className="arrow-link mt-4">
            {p.cta}
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>

      <div className="mt-9 grid grid-cols-2 items-start gap-3 sm:gap-4 lg:mt-12 lg:grid-cols-12 lg:gap-6">
        {PHOTOS.map((photo) => (
          <figure key={photo.src} className={`photo-frame ${photo.className}`}>
            <img
              src={photo.src}
              alt={p.photoAlts[photo.altIndex]}
              loading="lazy"
              decoding="async"
            />
          </figure>
        ))}
      </div>

      <Guestbook />
    </section>
  );
}