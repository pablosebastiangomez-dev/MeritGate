import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  IdCard,
  KeyRound,
  Lock,
  Mail,
  Scale,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AuthState } from '../hooks/useAuthSession';

export type MvpRole = 'organizer' | 'attendee';

interface RoleEntryGateProps {
  auth: AuthState;
  onSelectDevRole: (role: MvpRole) => void;
  onOpenPrivacy: () => void;
  onOpenVault: () => void;
}

export function RoleEntryGate({
  auth,
  onSelectDevRole,
  onOpenPrivacy,
  onOpenVault,
}: RoleEntryGateProps) {
  const [authMode, setAuthMode] = useState<'password' | 'magic_link'>('password');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (authMode === 'password') {
        await auth.signIn(email, password);
      } else {
        await auth.requestMagicLink(email);
      }
    } catch {
      // Error surfaced via auth.authError
    }
  };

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
        <circle cx="1050" cy="115" r="78" stroke="#C89D3C" strokeOpacity="0.18" strokeWidth="1.5" />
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D9BE7B] bg-[#FBF3DF] px-3.5 py-1.5 text-xs font-semibold text-[#7A5410] transition hover:border-[#C89D3C] hover:bg-[#F7EAC8]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>La Bóveda</span>
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-hairline bg-white/90 px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <Scale className="h-3.5 w-3.5" />
            <span>Privacidad y Términos</span>
          </button>
        </div>
      </header>

      {/* Centerpiece: Real Authentication + Server-Resolved RBAC (Dev Role Switch strictly gated) */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <div className="mb-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-hairline bg-white/95 px-4 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <span className="h-2 w-2 rounded-full bg-[#15803D]" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-primary">
            Acceso separado por rol
          </span>
          <span className="text-hairline" aria-hidden="true">·</span>
          <span className="text-xs text-ink-secondary">Asistentes y Organizadores</span>
        </div>

        <h1 className="max-w-3xl font-editorial text-4xl sm:text-5xl md:text-[52px] font-bold leading-[1.08] tracking-tight text-ink-primary">
          Bienvenido a{' '}
          <span className="font-accent italic font-normal underline decoration-[#C89D3C] decoration-2 underline-offset-4">
            MeritGate.
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-ink-secondary">
          Un mismo acceso, dos espacios completamente separados. Al iniciar sesión con tu cuenta
          verificada, ingresás automáticamente a tu <strong>Pase de Asistente</strong> o al{' '}
          <strong>Panel de Organizador</strong> según el rol asignado en el servidor.
        </p>

        {/* Clear Role Distinction at First Glance (Attendee vs. Organizer) */}
        <section
          aria-label="Diferencia de acceso según tu rol"
          className="mt-7 grid w-full max-w-3xl grid-cols-1 gap-3.5 text-left sm:grid-cols-2"
        >
          <div className="rounded-2xl border border-[#D9BE7B]/80 bg-white/95 p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FBF3DF] text-[#7A5410]">
                <IdCard className="h-4 w-4" />
              </div>
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7A5410]">
                  Si venís como invitado
                </span>
                <h2 className="font-editorial text-sm font-bold text-ink-primary">
                  Vista Asistente (confidencial)
                </h2>
              </div>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
              Accedé a tu pase personal y QR de ingreso, consultá a qué encuentros estás habilitado
              y revisá únicamente tu propio historial. Nunca se muestran datos de otros invitados.
            </p>
          </div>

          <div className="rounded-2xl border border-hairline bg-white/95 p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-ink-primary">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Si organizás un encuentro
                </span>
                <h2 className="font-editorial text-sm font-bold text-ink-primary">
                  Panel de Organizador
                </h2>
              </div>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
              Publicá encuentros, acreditá ingresos en puerta y registrá evaluaciones objetivas
              sobre puntualidad, conducta y aporte bajo aviso previo y consentimiento.
            </p>
          </div>
        </section>

        {/* Production Authentication Card */}
        <section className="mt-6 w-full max-w-md rounded-3xl border border-hairline bg-white/95 p-6 sm:p-7 text-left shadow-[0_12px_32px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-between gap-2 border-b border-hairline pb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              <h2 className="font-editorial text-base font-bold text-ink-primary">
                Iniciar sesión
              </h2>
            </div>

            <div className="inline-flex rounded-full border border-hairline bg-paper p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('password');
                  auth.clearError();
                }}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  authMode === 'password'
                    ? 'bg-ink-primary text-paper'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                Contraseña
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('magic_link');
                  auth.clearError();
                }}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  authMode === 'magic_link'
                    ? 'bg-ink-primary text-paper'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                Enlace mágico
              </button>
            </div>
          </div>

          {!auth.supabaseConfigured && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Inicio de sesión pendiente de configuración</p>
                  <p className="mt-0.5 leading-relaxed text-[11px]">
                    Configurá <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>{' '}
                    en Vercel para habilitar el acceso verificado en producción.
                  </p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-ink-primary">
                Correo electrónico
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu-correo@ejemplo.com"
                  className="w-full rounded-xl border border-hairline bg-surface py-2.5 pl-10 pr-4 text-sm text-ink-primary outline-none transition focus:border-ink-primary focus:bg-white"
                />
              </div>
            </div>

            {authMode === 'password' && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Contraseña
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-hairline bg-surface py-2.5 pl-10 pr-4 text-sm text-ink-primary outline-none transition focus:border-ink-primary focus:bg-white"
                  />
                </div>
              </div>
            )}

            {auth.authError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] p-3 text-xs text-[#8A2222]"
              >
                {auth.authError}
              </div>
            )}

            {auth.magicLinkSent && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-xl border border-[#A7CFC0] bg-[#E8F3EE] p-3 text-xs text-[#1C5542]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Enviamos un enlace de acceso seguro a <strong>{email}</strong>. Revisá tu casilla.
                </span>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-ink-muted">
              Usá el correo de tu invitación o cuenta de organizador. Tu vista se asigna de forma
              automática al iniciar sesión.
            </p>

            <button
              type="submit"
              disabled={auth.loading || !auth.supabaseConfigured}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-ink-primary px-5 py-2.5 text-xs font-semibold text-paper transition hover:bg-ink-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                {auth.loading
                  ? 'Verificando sesión...'
                  : authMode === 'password'
                    ? 'Ingresar a MeritGate'
                    : 'Enviar enlace mágico'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Simple, Visible Privacy & Terms Summary before Sign-In */}
        <section
          aria-label="Aviso resumido de privacidad y términos"
          className="mt-6 w-full max-w-3xl rounded-2xl border border-hairline bg-surface/95 p-4 sm:p-5 text-left"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#15803D]">
                <Scale className="h-3.5 w-3.5" />
                <span>Privacidad, criterios y consentimiento</span>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                <strong className="text-ink-primary">Qué datos usamos:</strong> confirmaciones de
                asistencia en puerta y participación objetiva (puntualidad, conducta y aporte).{' '}
                <strong className="text-ink-primary">Cómo se evalúa:</strong> reglas objetivas con
                filtros contra sesgos para definir el nivel de acceso (<em>Nuevo</em>,{' '}
                <em>Plata</em>, <em>Oro</em> o <em>Restringido</em>).{' '}
                <strong className="text-ink-primary">Tu control:</strong> podés otorgar o revocar tu
                consentimiento y solicitar la baja o eliminación de tus datos en cualquier momento.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="shrink-0 self-start rounded-full border border-ink-primary bg-white px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-paper"
            >
              Ver Privacidad y gestionar consentimiento
            </button>
          </div>
        </section>

        {/* Dev-Only Role Switcher: STRICTLY gated by import.meta.env.DEV && VITE_ENABLE_DEV_ROLE_SWITCH === 'true' */}
        {auth.devRoleSwitchEnabled && (
          <div className="mt-8 w-full max-w-2xl space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#7A5410]">
              Modo Desarrollo Local (`VITE_ENABLE_DEV_ROLE_SWITCH=true`)
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-left">
              <button
                type="button"
                onClick={() => onSelectDevRole('organizer')}
                className="group flex flex-col justify-between gap-4 rounded-2xl border-2 border-ink-primary bg-ink-primary p-5 text-paper transition hover:bg-ink-secondary"
              >
                <div className="flex items-center gap-3">
                  <UserCheck className="h-5 w-5" />
                  <span className="font-editorial text-lg font-bold">Soy organizador (Dev)</span>
                </div>
                <span className="inline-flex items-center justify-between border-t border-white/15 pt-3 text-xs font-semibold">
                  <span>Abrir panel de organizador</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectDevRole('attendee')}
                className="group flex flex-col justify-between gap-4 rounded-2xl border-2 border-hairline bg-white p-5 text-ink-primary transition hover:border-ink-primary"
              >
                <div className="flex items-center gap-3">
                  <IdCard className="h-5 w-5 text-[#7A5410]" />
                  <span className="font-editorial text-lg font-bold">Soy asistente (Dev)</span>
                </div>
                <span className="inline-flex items-center justify-between border-t border-hairline pt-3 text-xs font-semibold">
                  <span>Ver mi pase personal</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-5xl px-6 py-5 text-center text-[11px] text-ink-muted">
        MeritGate · Acceso separado por rol verificado, consentimiento explícito y cero custodia de claves privadas
      </footer>
    </div>
  );
}
