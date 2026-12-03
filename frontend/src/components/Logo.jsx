export default function Logo({ light = true, className = '' }) {
  const color = light ? 'text-foam' : 'text-ink';
  return (
    <span className={`inline-flex items-center gap-2.5 ${color} ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="16" cy="10.5" r="5" fill="currentColor" opacity="0.95" />
        <path
          d="M2.5 21c3.8-2.8 6.7-2.8 10.5 0s6.7 2.8 10.5 0 4-2 6-1"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M2.5 26c3.8-2.8 6.7-2.8 10.5 0s6.7 2.8 10.5 0 4-2 6-1"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
      <span className="flex flex-col items-start leading-none">
        <span className="font-display text-[1.3rem] font-normal uppercase tracking-[0.24em]">Ziggiz</span>
        <span className="mt-1 text-[8px] font-medium uppercase tracking-[0.28em] opacity-70">
          Surf · Stay · Taghazout
        </span>
      </span>
    </span>
  );
}
