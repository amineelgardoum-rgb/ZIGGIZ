const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Kept as a no-op so older imports keep working without a smooth-scroll library. */
export default function useLenis() {}

export function getLenis() {
  return null;
}

export function lockScroll() {
  document.documentElement.classList.add('scroll-locked');
}

export function unlockScroll() {
  document.documentElement.classList.remove('scroll-locked');
}

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

/** Returns a click handler that prevents default and scrolls to a section. */
export function goTo(id) {
  return (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    scrollToId(id);
  };
}
