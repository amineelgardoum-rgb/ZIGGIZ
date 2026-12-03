import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';

export default function ActionBar() {
  const { t } = useI18n();
  const [pastHero, setPastHero] = useState(false);
  const [nearBottom, setNearBottom] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setPastHero(window.scrollY > window.innerHeight * 0.8);
      const remaining =
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      setNearBottom(remaining < 260);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const visible = pastHero && !nearBottom;

  return (
    <nav
      aria-label={t.nav.book}
      className={`fixed inset-x-3 bottom-3 z-50 transition-transform duration-300 md:hidden ${
        visible ? 'translate-y-0' : 'translate-y-[150%]'
      }`}
    >
      <Link
        to="/reservation"
        className="btn btn-accent w-full shadow-[0_18px_40px_-18px_rgba(232,93,42,0.9)]"
      >
        {t.nav.book}
        <span aria-hidden="true" className="btn-arrow">
          &rarr;
        </span>
      </Link>
    </nav>
  );
}
