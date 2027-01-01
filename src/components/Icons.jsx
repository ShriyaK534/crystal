export function CrystalMark({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 36 44" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="crystal-mark-a" x1="4" y1="2" x2="32" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7deaf6" />
          <stop offset="0.5" stopColor="#16b9cb" />
          <stop offset="1" stopColor="#05465c" />
        </linearGradient>
        <linearGradient id="crystal-mark-b" x1="12" y1="10" x2="24" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#bff6fd" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <path d="M18 1.5 34 15l-7.4 20.2L18 42.5 9.4 35.2 2 15 18 1.5Z" fill="url(#crystal-mark-a)" />
      <path d="M18 1.5 23.5 15 18 42.5 12.5 15 18 1.5Z" fill="url(#crystal-mark-b)" opacity="0.7" />
      <path d="M2 15h32M18 1.5 12.5 15l5.5 27.5L23.5 15 18 1.5Z" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpRight({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5.5 14.5 14.5 5.5M6.8 5.5h7.7v7.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowRight({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path d="M3.5 11h14M12 5.5l5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowDown({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 3v13M4.8 10.8 10 16l5.2-5.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path d="m5 5 12 12M17 5 5 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function CompareArrows({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 28 18" fill="none" aria-hidden="true">
      <path d="M10 4 5 9l5 5M18 4l5 5-5 5M5.5 9h17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
