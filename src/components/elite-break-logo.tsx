/** Cue ball, object ball and pocket in one line. Keep public/elite-break.svg the same. */
export function EliteBreakLogo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3 text-left">
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-10 w-10 shrink-0">
        <rect width="48" height="48" rx="10" fill={onDark ? "#2c8a5a" : "#17442c"} />
        <circle cx="39.5" cy="8.5" r="5.5" fill="#08170f" />
        <path d="M14 34 39.5 8.5" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
        <circle cx="14" cy="34" r="6.5" fill="#fff" />
        <circle cx="28.5" cy="19.5" r="6.5" fill="#d63d31" />
      </svg>
      <span className="leading-none">
        <span className="block font-display text-lg font-semibold leading-none tracking-tight">Elite Break</span>
        <span className={`mt-1.5 block text-xs leading-none ${onDark ? "text-white/70" : "text-muted"}`}>Snooker club</span>
      </span>
    </span>
  );
}
