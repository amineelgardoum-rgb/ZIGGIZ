import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

export default function HoverBanner({ items, label = 'Items', className = '' }) {
  const [active, setActive] = useState(null);

  return (
    <div
      role="tablist"
      aria-label={label}
      onMouseLeave={() => setActive(null)}
      className={`flex h-full w-full flex-col gap-3 md:flex-row ${className}`}
    >
      {items.map((panel, i) => {
        const isActive = i === active;
        return (
          <motion.div
            key={panel.id}
            role="tab"
            tabIndex={0}
            aria-selected={isActive}
            aria-label={panel.label}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(isActive ? null : i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActive(isActive ? null : i);
              }
            }}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-8%' }}
            transition={{ delay: i * 0.09, type: 'spring', stiffness: 170, damping: 26 }}
            style={{ flexGrow: isActive ? 4 : 1, flexBasis: 0 }}
            className="group relative min-h-[4.5rem] min-w-0 cursor-pointer overflow-hidden rounded-[1.5rem] border border-foam/15 shadow-[0_18px_50px_-28px_rgba(11,59,58,0.65)] outline-none transition-all duration-500 ease-out focus-visible:border-sun md:min-h-0"
          >
            <img
              src={panel.image}
              alt={panel.label}
              loading="lazy"
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover transition duration-700 ${
                isActive
                  ? 'scale-100'
                  : 'scale-110 grayscale-[25%] group-hover:scale-105 group-hover:grayscale-0'
              }`}
            />
            <span
              className={`absolute inset-0 bg-gradient-to-t from-ocean-deep via-ocean-deep/30 to-transparent transition-opacity duration-500 ${
                isActive ? 'opacity-95' : 'opacity-60 group-hover:opacity-80'
              }`}
            />

            <span
              className={`absolute bottom-4 left-4 whitespace-nowrap rounded-md bg-ocean-deep/70 px-2.5 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-foam shadow-sm backdrop-blur-sm transition-opacity duration-300 md:bottom-5 md:left-5 md:text-xs md:[writing-mode:vertical-rl] md:rotate-180 ${
                isActive ? 'opacity-0' : 'opacity-100'
              }`}
            >
              {panel.label}
            </span>

            <AnimatePresence>
              {isActive && (
                <motion.div
                  key="content"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ delay: 0.14, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-ocean-deep via-ocean-deep/80 to-transparent p-4 sm:p-6"
                >
                  <div>
                    <h3 className="font-display text-xl font-medium leading-none tracking-tight text-foam sm:text-3xl">
                      {panel.label}
                    </h3>
                    {panel.description && (
                      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-foam/75 sm:text-sm">
                        {panel.description}
                      </p>
                    )}
                  </div>
                  {panel.cta && (
                    <Link
                      to={`/reservation?service=${encodeURIComponent(panel.service || panel.label)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="group/item flex w-fit items-center gap-3 rounded-xl border border-foam/25 bg-foam/10 px-5 py-2.5 text-foam backdrop-blur-md transition-colors duration-300 hover:border-sun hover:bg-sun hover:text-ocean-deep focus-visible:bg-sun focus-visible:text-ocean-deep"
                    >
                      <span className="text-sm font-medium sm:text-base">{panel.cta}</span>
                      <ArrowRight className="size-4 shrink-0 opacity-70 transition-transform duration-300 group-hover/item:translate-x-1 rtl:-scale-x-100 rtl:group-hover/item:-translate-x-1" />
                    </Link>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
