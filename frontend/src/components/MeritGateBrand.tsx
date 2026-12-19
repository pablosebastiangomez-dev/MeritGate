interface MeritGateBrandProps {
  variant?: 'compact' | 'full';
  showTagline?: boolean;
  className?: string;
}

/**
 * Brand lockup for MeritGate using `/meritgate-logo.jpg`:
 * - `compact`: navbar/header isotipo + two-tone wordmark (deep navy "Merit" + brand gold "Gate").
 * - `full`: complete logo lockup for the entry screen (`RoleEntryGate`).
 */
export function MeritGateBrand({
  variant = 'compact',
  showTagline = false,
  className = '',
}: MeritGateBrandProps) {
  if (variant === 'full') {
    return (
      <div className={`inline-flex flex-col items-center ${className}`}>
        <div className="overflow-hidden rounded-3xl border border-brand-gold-border/70 bg-paper p-2 shadow-[0_8px_24px_rgba(15,27,45,0.06)]">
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
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-brand-gold-border/80 bg-paper shadow-[0_2px_6px_rgba(15,27,45,0.06)]">
        <img
          src="/meritgate-logo.jpg"
          alt="Isotipo MeritGate"
          width={36}
          height={36}
          className="h-full w-full scale-[1.75] object-cover object-[50%_28%] mix-blend-multiply select-none"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-editorial text-lg font-bold tracking-tight">
          <span className="text-brand-navy">Merit</span>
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
