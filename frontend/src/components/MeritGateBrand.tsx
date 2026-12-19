interface MeritGateBrandProps {
  variant?: 'compact' | 'full';
  showTagline?: boolean;
  className?: string;
}

/**
 * Brand lockup for MeritGate matching the redesigned login header:
 * - `compact`: crisp inline SVG arch + 4-point gold star + two-tone wordmark ("MeritGate").
 * - `full`: full `/meritgate-logo.jpg` emblem framed on warm ivory.
 */
export function MeritGateBrand({
  variant = 'compact',
  showTagline = false,
  className = '',
}: MeritGateBrandProps) {
  if (variant === 'full') {
    return (
      <div className={`inline-flex flex-col items-center ${className}`}>
        <div className="overflow-hidden rounded-3xl border border-brand-gold/50 bg-paper p-2 shadow-[0_8px_24px_rgba(17,24,39,0.06)]">
          <img
            src="/meritgate-logo.jpg"
            alt="MeritGate — Acceso y Reputación"
            width={168}
            height={168}
            className="h-32 w-32 sm:h-36 sm:w-36 rounded-2xl object-cover mix-blend-multiply select-none"
          />
        </div>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M7 30V17C7 10.925 11.925 6 18 6C24.075 6 29 10.925 29 17V30"
          stroke="#111827"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M11.2 30V17.4C11.2 13.4 14.1 10.2 18 10.2C21.9 10.2 24.8 13.4 24.8 17.4V30"
          stroke="#111827"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M5 30H13.2M22.8 30H31"
          stroke="#111827"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M18 13.2L19.45 17.55L23.8 19L19.45 20.45L18 24.8L16.55 20.45L12.2 19L16.55 17.55L18 13.2Z"
          fill="#c9a227"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[19px] font-bold tracking-[-0.025em]">
          <span className="text-ink-primary">Merit</span>
          <span className="text-brand-gold">Gate</span>
        </span>
        {showTagline && (
          <span className="mt-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Acceso y Reputación
          </span>
        )}
      </span>
    </span>
  );
}
