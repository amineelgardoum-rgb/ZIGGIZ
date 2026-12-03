import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { LANGS } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';

export default function LanguageSwitcher({ tone = 'ink', className = '' }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const dark = tone === 'dark';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        aria-label={t.lang.switch}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-1.5 text-[0.75rem] font-medium uppercase tracking-[0.12em] transition-opacity hover:opacity-65 ${
          dark ? 'text-foam' : 'text-ink'
        }`}
      >
        {lang}
        <ChevronDown
          className={`size-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute end-0 top-full z-50 mt-3 w-44 border border-hairline bg-foam py-1.5 text-ink">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => {
                setLang(l.code);
                setOpen(false);
              }}
              aria-current={l.code === lang}
              className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start text-sm transition-colors hover:bg-sand ${
                l.code === lang ? 'font-semibold text-ink' : 'text-ink-soft'
              }`}
            >
              <span>{l.label}</span>
              {l.code === lang && <Check className="size-3.5 text-ochre" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
