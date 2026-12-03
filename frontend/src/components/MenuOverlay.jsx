import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import { lockScroll, unlockScroll, scrollToId } from '../hooks/useLenis';
import { useI18n } from '../i18n/I18nContext';

const NAV_IDS = ['visit', 'retreats', 'trips', 'house'];
const SOCIAL_HREFS = [
  'https://instagram.com/ziggizsurfco',
  'https://x.com/ziggizsurfco',
  'https://youtube.com/@ziggizsurfco',
  'https://tiktok.com/@ziggizsurfco',
];

export default function MenuOverlay({ open, onClose }) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    const root = document.getElementById('root');
    root.inert = true;
    lockScroll();
    document.getElementById('close-menu')?.focus();
    return () => {
      root.inert = false;
      unlockScroll();
      trigger?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const go = (id) => {
    onClose();
    setTimeout(() => scrollToId(id), 250);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t.header.openMenu}
          className="fixed inset-0 z-[70] overflow-y-auto bg-sand text-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div className="wrap flex min-h-full flex-col py-5 sm:py-6">
            <div className="flex items-center justify-between gap-4">
              <Logo light={false} />
              <div className="flex items-center gap-5">
                <LanguageSwitcher />
                <button
                  id="close-menu"
                  aria-label={t.menu.closeMenu}
                  onClick={onClose}
                  className="group inline-flex items-center gap-2 border border-hairline px-4 py-2.5 text-[0.75rem] font-medium uppercase tracking-[0.12em] transition-colors hover:border-ink"
                >
                  {t.menu.closeMenu}
                  <X className="size-3.5 transition-transform duration-300 group-hover:rotate-90" />
                </button>
              </div>
            </div>

            <nav aria-label="Primary" className="mt-12 flex flex-1 flex-col border-t border-hairline sm:mt-16">
              {NAV_IDS.map((id, i) => (
                <motion.button
                  key={id}
                  onClick={() => go(id)}
                  className="group flex items-baseline justify-between gap-4 border-b border-hairline py-5 text-start sm:py-6"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1], delay: 0.06 + i * 0.05 }}
                >
                  <span className="flex items-baseline gap-5 sm:gap-8">
                    <span className="u-label">0{i + 1}</span>
                    <span className="font-display text-[2.15rem] leading-none tracking-tight transition-colors duration-300 group-hover:text-ochre sm:text-5xl">
                      {t.nav[id]}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xl text-ink-soft transition-transform duration-300 group-hover:translate-x-1"
                  >
                    &rarr;
                  </span>
                </motion.button>
              ))}
            </nav>

            <div className="mt-10 flex flex-col gap-6 border-t border-hairline pt-6 sm:mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="u-label">Taghazout</p>
                <p className="mt-1 text-sm text-ink-soft">Agadir-Souss, Morocco</p>
                <a href="mailto:crew@ziggiz.com" className="link-draw mt-3 inline-block text-sm text-ink">
                  crew@ziggiz.com
                </a>
              </div>
              <div className="flex flex-col items-start gap-5 sm:items-end">
                <Link to="/reservation" onClick={onClose} className="btn btn-ink">
                  {t.nav.book}
                </Link>
                <nav aria-label="Social" className="flex flex-wrap gap-5 text-sm text-ink-soft">
                  {t.menu.social.map((s, i) => (
                    <a
                      key={s}
                      href={SOCIAL_HREFS[i]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-draw hover:text-ink"
                    >
                      {s}
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
