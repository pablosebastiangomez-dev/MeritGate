import { ArrowRight, IdCard, Lock, Scale, UserCheck } from 'lucide-react';

export type MvpRole = 'organizer' | 'attendee';

interface RoleEntryGateProps {
  onSelectRole: (role: MvpRole) => void;
  onOpenPrivacy: () => void;
  onOpenVault: () => void;
}

export function RoleEntryGate({ onSelectRole, onOpenPrivacy, onOpenVault }: RoleEntryGateProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink-primary flex flex-col justify-between">
      {/* Subtle Meridian Lisbon-inspired curved golden background lines */}
      <svg
        viewBox="0 0 1200 720"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-75"
      >
        <defs>
          <linearGradient id="gateMeridianGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C89D3C" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#C89D3C" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#15803D" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path
          d="M-80 620 C 260 540, 480 240, 860 120 C 1010 72, 1130 56, 1280 35"
          stroke="url(#gateMeridianGold)"
          strokeWidth="36"
          strokeLinecap="round"
        />
        <path
          d="M-60 670 C 300 580, 520 290, 900 170 C 1040 126, 1150 108, 1290 92"
          stroke="#C89D3C"
          strokeOpacity="0.22"
          strokeWidth="2"
        />
        <path
          d="M-40 705 C 340 615, 560 335, 940 215 C 1070 174, 1175 156, 1300 142"
          stroke="#C89D3C"
          strokeOpacity="0.16"
          strokeWidth="1.5"
          strokeDasharray="5 7"
        />
        <circle cx="1050" cy="115" r="78" stroke="#C89D3C" strokeOpacity="0.18" strokeWidth="1.5" />
        <circle cx="1050" cy="115" r="46" fill="#C89D3C" fillOpacity="0.07" />
      </svg>

      {/* Minimal Top Brand Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-primary font-editorial text-sm font-bold text-paper">
            M
          </div>
          <span className="font-editorial text-lg font-bold tracking-tight text-ink-primary">
            MeritGate
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D9BE7B] bg-[#FBF3DF] px-3.5 py-1.5 text-xs font-semibold text-[#7A5410] transition hover:border-[#C89D3C] hover:bg-[#F7EAC8]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>La Bóveda</span>
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white/90 px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <Scale className="h-3.5 w-3.5" />
            <span>Privacidad y Términos</span>
          </button>
        </div>
      </header>

      {/* Focused Centerpiece: General Eyebrow + Editorial Headline + 2 Role Choices ONLY */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        {/* General Event-Agnostic Badge */}
        <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-hairline bg-white/95 px-4 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <span className="h-2 w-2 rounded-full bg-[#C89D3C]" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-primary">
            Acceso a eventos
          </span>
          <span className="text-hairline" aria-hidden="true">·</span>
          <span className="text-xs text-ink-secondary">Pases y organización</span>
        </div>

        {/* Big E4C-Style Editorial Welcome Heading */}
        <h1 className="max-w-3xl font-editorial text-4xl sm:text-5xl md:text-[54px] font-bold leading-[1.08] tracking-tight text-ink-primary">
          Bienvenido a{' '}
          <span className="font-accent italic font-normal underline decoration-[#C89D3C] decoration-2 underline-offset-4">
            MeritGate.
          </span>
        </h1>

        <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary">
          Elegí cómo querés entrar para acceder a las herramientas de gestión del evento o a tu pase de asistente.
        </p>

        {/* Exclusively Two Clear Role Selection Cards */}
        <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2 text-left">
          <button
            type="button"
            onClick={() => onSelectRole('organizer')}
            className="group flex flex-col justify-between gap-6 rounded-3xl border-2 border-ink-primary bg-ink-primary p-7 text-paper shadow-[0_12px_30px_rgba(17,24,39,0.16)] transition hover:-translate-y-0.5 hover:bg-ink-secondary"
          >
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-paper">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-bold text-paper">
                  Soy organizador
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-paper/80">
                  Gestioná acreditaciones en puerta, revisá la lista de invitados y registrá evaluaciones post-evento.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center justify-between border-t border-white/15 pt-4 text-xs font-semibold text-paper">
              <span>Ingresar al panel de organizador</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectRole('attendee')}
            className="group flex flex-col justify-between gap-6 rounded-3xl border-2 border-hairline bg-white/95 p-7 text-ink-primary shadow-[0_12px_30px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:border-ink-primary"
          >
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FBF3DF] text-[#7A5410]">
                <IdCard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-bold text-ink-primary">
                  Soy asistente
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  Consultá únicamente tu pase personal, tu estado de acceso y los próximos encuentros disponibles.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center justify-between border-t border-hairline pt-4 text-xs font-semibold text-ink-primary">
              <span>Ver mi pase personal</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        </div>

        {/* Clear Temporary MVP Selector Notice */}
        <p className="mt-8 max-w-lg rounded-2xl border border-hairline/90 bg-white/80 px-4 py-3 text-xs leading-relaxed text-ink-muted">
          <strong className="font-medium text-ink-secondary">Selector temporal de acceso (MVP):</strong>{' '}
          elegí tu perfil manualmente para esta demostración. Con autenticación de cuentas real, tu rol se detectará automáticamente al iniciar sesión.
        </p>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-5xl px-6 py-5 text-center text-[11px] text-ink-muted">
        MeritGate · Gestión de accesos y pases
      </footer>
    </div>
  );
}
