import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, ChevronDown, Compass, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

function todayISO() {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

const EXPERIENCES = [
  { id: 'retreat', key: 'retreat' },
  { id: 'trips', key: 'trips' },
  { id: 'lessons', key: 'lessons' },
  { id: 'hostel', key: 'hostel' },
];

export default function Hero() {
  const { t } = useI18n();
  const p = t.place.hero;
  const s = p.search;
  const navigate = useNavigate();
  const [experience, setExperience] = useState('retreat');
  const [date, setDate] = useState('');
  const [guests, setGuests] = useState('2');

  const search = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (experience === 'retreat') params.set('category', 'retreat');
    if (experience === 'trips') params.set('service', 'Excursions');
    if (experience === 'lessons') params.set('service', 'Surf Lessons');
    if (experience === 'hostel') params.set('service', 'Surf Hostel');
    if (date) params.set('date', date);
    if (guests) params.set('people', guests);
    navigate(`/reservation?${params.toString()}`);
  };

  return (
    <section id="top" aria-label={p.eyebrow} className="relative isolate overflow-hidden bg-ocean-deep">
      <img
        src="/images/background/taghazout.jpg"
        alt={p.imageAlt}
        fetchPriority="high"
        decoding="async"
        className="hero-image animate-hero-photo absolute inset-0 -z-20 h-full w-full object-cover object-[50%_58%]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-ocean-deep/80 via-ocean-deep/35 to-ocean-deep/90"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ocean-deep/15" />

      <div className="wrap flex min-h-[100svh] flex-col items-center justify-center pb-10 pt-28 text-center text-foam sm:pb-16 sm:pt-36">
        <p className="u-label u-label-light animate-hero-fade" style={{ animationDelay: '200ms' }}>
          {p.eyebrow}
        </p>

        <h1 className="hero-copy mt-5 max-w-5xl font-display text-[clamp(2.5rem,7.2vw,5.75rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.035em]">
          <span className="clip-line">
            <span className="animate-hero-line block" style={{ animationDelay: '300ms' }}>
              {p.titleA}
            </span>
          </span>
          <span className="clip-line">
            <span className="animate-hero-line block text-sun" style={{ animationDelay: '400ms' }}>
              {p.titleB}
            </span>
          </span>
        </h1>

        <p
          className="animate-hero-fade mx-auto mt-5 max-w-2xl text-base leading-relaxed text-foam/85 sm:mt-6 sm:text-lg"
          style={{ animationDelay: '520ms' }}
        >
          {p.lead}
        </p>

        <div
          className="animate-hero-fade mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
          style={{ animationDelay: '620ms' }}
        >
          <Link to="/reservation" className="btn btn-accent w-full sm:w-auto">
            {p.cta}
            <span aria-hidden="true" className="btn-arrow">
              &rarr;
            </span>
          </Link>
          <a href="#trips" className="btn btn-glass w-full sm:w-auto">
            {p.secondaryCta}
          </a>
        </div>

        <form
          onSubmit={search}
          aria-label={s.submit}
          className="animate-hero-fade mt-7 w-full max-w-4xl rounded-2xl border border-white/60 bg-white/95 p-2 text-start shadow-[0_30px_80px_-30px_rgba(4,20,32,0.9)] backdrop-blur-md sm:mt-9"
          style={{ animationDelay: '720ms' }}
        >
          <div className="grid gap-1 sm:grid-cols-[1.15fr_1fr_0.8fr_auto] sm:items-stretch">
            <label className="flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 transition-colors focus-within:bg-sand-deep/70 sm:py-3">
              <Compass className="size-4 shrink-0 text-coral" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                  {s.experience}
                </span>
                <span className="relative mt-0.5 block">
                  <select
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full appearance-none bg-transparent pe-5 text-sm font-medium text-ink outline-none"
                  >
                    {EXPERIENCES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {s[item.key]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute end-0 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
                    aria-hidden="true"
                  />
                </span>
              </span>
            </label>

            <label className="flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 transition-colors focus-within:bg-sand-deep/70 sm:py-3">
              <CalendarDays className="size-4 shrink-0 text-coral" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                  {s.date}
                </span>
                <input
                  type="date"
                  value={date}
                  min={todayISO()}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-0.5 w-full min-w-0 bg-transparent text-sm font-medium text-ink outline-none [color-scheme:light]"
                />
              </span>
            </label>

            <label className="flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 transition-colors focus-within:bg-sand-deep/70 sm:py-3">
              <Users className="size-4 shrink-0 text-coral" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                  {s.guests}
                </span>
                <span className="relative mt-0.5 block">
                  <select
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                    className="w-full appearance-none bg-transparent pe-5 text-sm font-medium text-ink outline-none"
                  >
                    {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute end-0 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
                    aria-hidden="true"
                  />
                </span>
              </span>
            </label>

            <button type="submit" className="btn btn-accent w-full rounded-xl !px-6 sm:w-auto">
              {s.submit}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        <ul
          className="animate-hero-fade mt-6 hidden flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-foam/75 sm:flex"
          style={{ animationDelay: '820ms' }}
        >
          {p.badges.map((badge) => (
            <li key={badge} className="flex items-center gap-2">
              <Check className="size-3.5 text-sun" aria-hidden="true" />
              {badge}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
