import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import { lockScroll, unlockScroll, scrollToId } from '../hooks/useLenis';
import { useI18n } from '../i18n/I18nContext';

const LINK_HREFS = ['lessons', 'guides', 'testimonials', 'contact'];
const SOCIAL_HREFS = ['https://instagram.com/ziggizsurfco', 'https://x.com/ziggizsurfco', 'https://youtube.com/@ziggizsurfco', 'https://tiktok.com/@ziggizsurfco'];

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

  const go = (href) => {
    onClose();
    setTimeout(() => scrollToId(href), 250);
  };

  return createPortal(
    <div className={`fixed inset-0 z-[70] flex flex-col ${open ? '' : 'pointer-events-none'}`}>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute inset-0 bg-ocean-deep"
            style={{ backgroundImage: "linear-gradient(rgba(11,59,58,0.94), rgba(11,59,58,0.98)), url('/images/background/taghazout.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog" aria-modal="true" aria-label={t.header.openMenu}
            className="relative flex h-full flex-col overflow-y-auto p-2 text-foam sm:p-3"
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
          >
            <div className="flex items-center justify-between p-4 sm:p-8">
              <Logo />
              <div className="flex items-center gap-3">
                <LanguageSwitcher />
                <motion.button
                  id="close-menu"
                  aria-label={t.menu.closeMenu}
                  onClick={onClose}
                  className="grid size-10 place-items-center rounded-full border border-foam/20 bg-foam/10 hover:bg-foam/20"
                  whileHover="hover"
                  initial="rest"
                  animate="rest"
                >
                  <motion.span variants={{ rest: { rotate: 0 }, hover: { rotate: 90 } }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
                    <X className="h-4 w-4" />
                  </motion.span>
                </motion.button>
              </div>
            </div>

            <nav className="flex flex-1 flex-col justify-center gap-2 px-4 sm:px-8">
              {t.menu.links.map((label, i) => (
                <motion.button
                  key={LINK_HREFS[i] + label}
                  onClick={() => go(LINK_HREFS[i])}
                  className="block text-start font-display text-5xl font-medium tracking-tight transition-colors hover:text-sun sm:text-7xl"
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 26, delay: 0.12 + i * 0.07 }}
                >
                  {label}
                </motion.button>
              ))}
            </nav>

            <div className="flex flex-col gap-6 border-t border-foam/15 px-4 pb-6 pt-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <Link
                to="/reservation"
                onClick={onClose}
                className="inline-flex w-fit items-center gap-2 rounded-full bg-sun px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-ocean-deep transition-colors hover:bg-foam"
              >
                {t.menu.bookTrip}
                <span aria-hidden="true" className="rtl:-scale-x-100">&rarr;</span>
              </Link>
              <nav className="flex gap-5 text-sm text-foam/60">
                {t.menu.social.map((s, i) => (
                  <a key={s} href={SOCIAL_HREFS[i]} className="hover:text-sun">
                    {s}
                  </a>
                ))}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}
