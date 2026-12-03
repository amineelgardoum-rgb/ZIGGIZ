import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';

const DESTINATION_MEDIA = [
  {
    img: '/images/background/taghazout.jpg',
    href: '/reservation?service=Surf%20Hostel',
    className: 'sm:col-span-2 lg:col-span-7 aspect-[16/10]',
  },
  {
    img: '/images/surf/surf9.jpeg',
    href: '/reservation?service=Surf%20Lessons',
    className: 'sm:col-span-1 lg:col-span-5 aspect-[16/10]',
  },
  {
    img: '/images/background/aghroud.png',
    href: '/reservation?service=Excursions',
    className: 'sm:col-span-1 lg:col-span-4 aspect-[4/3]',
  },
  {
    img: '/images/activities/activitie3.jpg',
    href: '/reservation?service=Excursions',
    className: 'sm:col-span-1 lg:col-span-4 aspect-[4/3]',
  },
  {
    img: '/images/background/agadir.jpg',
    href: '/reservation?service=Excursions',
    className: 'sm:col-span-2 lg:col-span-4 aspect-[4/3]',
  },
];

export default function Destinations() {
  const { t } = useI18n();
  const p = t.place.destinations;

  return (
    <section id="destinations" aria-labelledby="destinations-title" className="wrap py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="u-label">{p.eyebrow}</p>
        <h2 id="destinations-title" className="type-h2 mt-3">
          {p.title}
        </h2>
        <p className="body-copy mx-auto mt-4 max-w-xl">{p.subtitle}</p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:mt-12 lg:grid-cols-12">
        {p.items.map((item, i) => {
          const media = DESTINATION_MEDIA[i];
          return (
            <Link
              key={item.name}
              to={media.href}
              className={`card-hover relative isolate overflow-hidden rounded-2xl bg-ghost ${media.className}`}
            >
              <img
                src={media.img}
                alt={`${item.name} — ${item.tag}`}
                loading="lazy"
                decoding="async"
                className="card-hover-media h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-ocean-deep/90 via-ocean-deep/20 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 text-foam sm:p-6">
                <p className="font-script text-2xl leading-none text-sun sm:text-3xl">{item.script}</p>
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
      </div>

      <div className="mt-8 text-center">
        <Link to="/reservation" className="arrow-link">
          {p.cta}
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    </section>
  );
}
