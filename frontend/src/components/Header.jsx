import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import { goTo } from '../hooks/useLenis';
import { useI18n } from '../i18n/I18nContext';

const NAV_IDS = ['visit', 'retreats', 'trips', 'house'];

export default function Header({ onOpenMenu }) {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 32);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const solid = scrolled;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solid
          ? 'border-b border-hairline bg-sand/95 shadow-[0_10px_30px_-24px_rgba(15,42,61,0.55)] backdrop-blur-md'
          : 'border-b border-transparent bg-gradient-to-b from-ocean-deep/55 via-ocean-deep/15 to-transparent'
      }`}
    >
      <div className="wrap grid h-[4.75rem] grid-cols-[auto_1fr_auto] items-center gap-4">
        <Link
          to="/"
          aria-label="Ziggiz Surf Co — home"
          className="justify-self-start transition-opacity hover:opacity-85"
        >
          <Logo light={!solid} />
        </Link>

        <nav aria-label="Primary" className="hidden items-center justify-center gap-7 lg:flex">
          {NAV_IDS.map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={goTo(id)}
              className={`link-draw text-[0.9375rem] transition-colors ${
                solid ? 'text-ink-soft hover:text-ink' : 'text-foam/80 hover:text-foam'
              }`}
            >
              {t.nav[id]}
            </a>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-4 sm:gap-6">
          <LanguageSwitcher tone={solid ? 'ink' : 'dark'} />
          <span className="hidden sm:inline-flex">
            <Link
              to="/reservation"
              className={`btn !px-5 !py-3 ${solid ? 'btn-ink' : 'btn-accent'}`}
            >
              {t.nav.book}
            </Link>
          </span>
          <button
            type="button"
            aria-label={t.header.openMenu}
            onClick={onOpenMenu}
            className={`grid size-10 place-items-center border transition-colors lg:hidden ${
              solid
                ? 'border-hairline text-ink hover:border-ink'
                : 'border-foam/40 text-foam hover:border-foam'
            }`}
          >
            <span className="flex flex-col gap-[5px]">
              <span className="h-px w-5 bg-current" />
              <span className="h-px w-5 bg-current" />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
