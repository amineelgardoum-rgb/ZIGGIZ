import { Link } from 'react-router-dom';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import { goTo } from '../hooks/useLenis';
import { useI18n } from '../i18n/I18nContext';

export default function Header({ onOpenMenu }) {
  const { t } = useI18n();
  return (
    <header className="relative z-20 flex items-center gap-4 px-6 pt-6 sm:px-10 sm:pt-8">
      <nav className="hidden flex-1 items-center gap-6 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-foam/80 lg:flex">
        <a href="#lessons" onClick={goTo('lessons')} className="transition-colors hover:text-sun">
          {t.menu.links[0]}
        </a>
        <a href="#guides" onClick={goTo('guides')} className="transition-colors hover:text-sun">
          {t.menu.links[1]}
        </a>
        <a href="#testimonials" onClick={goTo('testimonials')} className="transition-colors hover:text-sun">
          {t.menu.links[2]}
        </a>
      </nav>

      <div className="flex flex-1 justify-start lg:justify-center">
        <Logo />
      </div>

      <div className="flex flex-1 items-center justify-end gap-3 sm:gap-4">
        <Link
          to="/reservation"
          className="hidden text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-foam/90 underline-offset-4 hover:text-sun hover:underline sm:inline-block"
        >
          {t.header.bookTrip}
        </Link>
        <LanguageSwitcher />
        <button
          aria-label={t.header.openMenu}
          onClick={onOpenMenu}
          className="grid size-10 place-items-center rounded-full border border-foam/20 bg-foam/10 backdrop-blur transition-colors hover:bg-foam/20"
        >
          <span className="flex flex-col gap-[5px]">
            <span className="h-px w-4 bg-foam" />
            <span className="h-px w-4 bg-foam" />
          </span>
        </button>
      </div>
    </header>
  );
}
