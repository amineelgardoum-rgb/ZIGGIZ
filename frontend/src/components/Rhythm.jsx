import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useI18n } from '../i18n/I18nContext';

const MUTED = '#5C7183';

function StatementWord({ word, accent, start, progress }) {
  const reduced = useReducedMotion();
  const clean = word.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  const isAccent = clean === accent.toLowerCase();
  const end = Math.min(1, start + 0.16);
  const color = useTransform(progress, [start, end], [MUTED, isAccent ? '#C2410C' : '#0F2A3D']);

  return (
    <motion.span
      className="inline-block"
      style={{ color: reduced ? (isAccent ? '#C2410C' : '#0F2A3D') : color }}
    >
      {word}
      {'\u00A0'}
    </motion.span>
  );
}

export default function Rhythm() {
  const { t } = useI18n();
  const p = t.place.rhythm;
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.85', 'end 0.45'],
  });

  const words = p.statement.split(/\s+/);
  const total = words.length;

  return (
    <section
      id="rhythm"
      ref={ref}
      aria-labelledby="rhythm-title"
      data-moment="word-highlight"
      className="wrap py-20 sm:py-24 lg:py-32"
    >
      <p className="u-label">{p.label}</p>
      <h2 id="rhythm-title" className="sr-only">
        {p.title}
      </h2>
      <p className="statement mt-6 max-w-5xl">
        {words.map((word, i) => (
          <StatementWord
            key={`${word}-${i}`}
            word={word}
            accent={p.accent}
            start={(i / total) * 0.82}
            progress={scrollYProgress}
          />
        ))}
      </p>
    </section>
  );
}
