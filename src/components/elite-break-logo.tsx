type EliteBreakLogoProps = {
  compact?: boolean;
};

export function EliteBreakLogo({ compact = false }: EliteBreakLogoProps) {
  return (
    <span className="inline-flex items-center gap-3" aria-label="Elite Break Snooker Club">
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className={compact ? "h-9 w-9 shrink-0" : "h-11 w-11 shrink-0"}
        fill="none"
      >
        <rect x="1.5" y="1.5" width="45" height="45" rx="14" fill="#0B1D14" stroke="#55EF91" strokeWidth="1.5" />
        <rect x="8" y="10" width="32" height="27" rx="4" fill="#123C27" stroke="#55EF91" strokeWidth="1.5" />
        <circle cx="10" cy="12" r="2" fill="#06110B" />
        <circle cx="38" cy="12" r="2" fill="#06110B" />
        <circle cx="10" cy="35" r="2" fill="#06110B" />
        <circle cx="38" cy="35" r="2" fill="#06110B" />
        <path d="M14 33 32.5 14.5" stroke="#E8F8EE" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16.5" cy="30.5" r="3.1" fill="#E8F8EE" />
        <circle cx="30" cy="17" r="3.5" fill="#55EF91" />
        <path d="m33 13 3-3" stroke="#55EF91" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="leading-none">
          <span className="block font-sans text-[17px] font-black tracking-[.12em] text-white">ELITE <span className="text-[#55ef91]">BREAK</span></span>
          <span className="mt-1.5 block text-[11px] font-bold tracking-[.14em] text-white/55">SNOOKER CLUB</span>
        </span>
      )}
    </span>
  );
}
