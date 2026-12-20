import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  IdCard,
  UserCheck,
} from 'lucide-react';
import type { AuthState } from '../hooks/useAuthSession';
import type { UserConsentRecord } from '../types/meritgate';
import { PrivacyTermsModal } from './PrivacyTermsModal';

export type MvpRole = 'organizer' | 'attendee';

interface RoleEntryGateProps {
  auth: AuthState;
  consent: UserConsentRecord;
  consentSaving: boolean;
  consentError: string | null;
  hasAcceptedCurrentPolicy: (email: string) => boolean;
  onAcceptPolicyForLogin: (email: string) => Promise<void>;
  onSelectDevRole: (role: MvpRole) => void;
  onOpenPrivacy: () => void;
  onOpenVault: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EVALUATION_CRITERIA = ['Puntualidad', 'Conducta', 'Aporte'] as const;
const ACCESS_TIERS = ['Nuevo', 'Plata', 'Oro', 'Restringido'] as const;

function BrandArchLogo() {
  return (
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
        stroke="var(--mg-login-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M11.2 30V17.4C11.2 13.4 14.1 10.2 18 10.2C21.9 10.2 24.8 13.4 24.8 17.4V30"
        stroke="var(--mg-login-ink)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M5 30H13.2M22.8 30H31"
        stroke="var(--mg-login-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M18 13.2L19.45 17.55L23.8 19L19.45 20.45L18 24.8L16.55 20.45L12.2 19L16.55 17.55L18 13.2Z"
        fill="var(--mg-login-gold)"
      />
    </svg>
  );
}

function HeroPortalIllustration() {
  return (
    <svg
      viewBox="0 0 520 520"
      width="520"
      height="520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="mg-login-illustration"
    >
      {/* Large soft-gold circle + fine gold outer ring */}
      <circle cx="268" cy="260" r="204" fill="#f8f0d4" />
      <circle
        cx="268"
        cy="260"
        r="224"
        stroke="#c9a227"
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />

      {/* Portal arch: #111827 7px stroke, card fill #fdfcf8 */}
      <path
        d="M158 410V220C158 159.249 207.249 110 268 110C328.751 110 378 159.249 378 220V410H158Z"
        fill="#fdfcf8"
        stroke="#111827"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      {/* Subtle inner arch line */}
      <path
        d="M182 406V222C182 174.504 220.504 136 268 136C315.496 136 354 174.504 354 222V406"
        stroke="#e4dfcf"
        strokeWidth="2"
      />
      {/* Arch base plinth */}
      <line
        x1="136"
        y1="410"
        x2="400"
        y2="410"
        stroke="#111827"
        strokeWidth="7"
        strokeLinecap="round"
      />

      {/* 4-point gold star above the portal arch */}
      <path
        d="M268 42L275.5 68.5L302 76L275.5 83.5L268 110L260.5 83.5L234 76L260.5 68.5L268 42Z"
        fill="#c9a227"
      />

      {/* Foreground tilted Attendee Pass card (-4 deg) */}
      <g transform="rotate(-4 268 296)">
        <rect
          x="130"
          y="214"
          width="276"
          height="168"
          rx="18"
          fill="#111827"
          stroke="#c9a227"
          strokeWidth="1.5"
          strokeOpacity="0.55"
        />

        {/* Mono gold header label */}
        <text
          x="154"
          y="246"
          fill="#c9a227"
          fontFamily="'JetBrains Mono', ui-monospace, monospace"
          fontSize="11"
          fontWeight="600"
          letterSpacing="1.4"
        >
          PASE DE ASISTENTE
        </text>

        {/* Subtle divider */}
        <line
          x1="154"
          y1="260"
          x2="288"
          y2="260"
          stroke="#ffffff"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Pass title + gold status dot */}
        <circle cx="162" cy="296" r="5" fill="#c9a227" />
        <text
          x="176"
          y="302"
          fill="#fdfcf8"
          fontFamily="'Inter', system-ui, sans-serif"
          fontSize="20"
          fontWeight="700"
        >
          Nivel Oro
        </text>
        <text
          x="154"
          y="326"
          fill="#d1d5db"
          fontFamily="'Inter', system-ui, sans-serif"
          fontSize="12"
        >
          Acceso verificado en puerta
        </text>

        {/* Bottom verification pill inside card */}
        <rect
          x="154"
          y="342"
          width="116"
          height="22"
          rx="11"
          fill="#c9a227"
          fillOpacity="0.18"
        />
        <text
          x="166"
          y="357"
          fill="#f8f0d4"
          fontFamily="'JetBrains Mono', ui-monospace, monospace"
          fontSize="10"
          fontWeight="500"
        >
          QR PERSONAL
        </text>

        {/* Cream square with crisp geometric QR code */}
        <rect x="304" y="246" width="82" height="82" rx="10" fill="#f5f3ec" />
        <g fill="#111827">
          {/* Top-left finder */}
          <rect x="313" y="255" width="20" height="20" rx="2" />
          <rect x="317" y="259" width="12" height="12" fill="#f5f3ec" />
          <rect x="320" y="262" width="6" height="6" />
          {/* Top-right finder */}
          <rect x="357" y="255" width="20" height="20" rx="2" />
          <rect x="361" y="259" width="12" height="12" fill="#f5f3ec" />
          <rect x="364" y="262" width="6" height="6" />
          {/* Bottom-left finder */}
          <rect x="313" y="299" width="20" height="20" rx="2" />
          <rect x="317" y="303" width="12" height="12" fill="#f5f3ec" />
          <rect x="320" y="306" width="6" height="6" />
          {/* QR data modules */}
          <rect x="339" y="255" width="6" height="6" />
          <rect x="347" y="263" width="6" height="6" />
          <rect x="339" y="271" width="6" height="6" />
          <rect x="313" y="281" width="6" height="6" />
          <rect x="325" y="281" width="12" height="6" />
          <rect x="343" y="281" width="8" height="8" fill="#c9a227" />
          <rect x="357" y="281" width="6" height="6" />
          <rect x="369" y="281" width="8" height="6" />
          <rect x="319" y="289" width="6" height="6" />
          <rect x="339" y="295" width="6" height="10" />
          <rect x="349" y="295" width="10" height="6" />
          <rect x="365" y="295" width="12" height="6" />
          <rect x="349" y="307" width="6" height="12" />
          <rect x="361" y="307" width="6" height="6" />
          <rect x="371" y="307" width="6" height="12" />
          <rect x="357" y="313" width="10" height="6" />
        </g>
      </g>
    </svg>
  );
}

export function RoleEntryGate({
  auth,
  consent,
  consentSaving,
  consentError,
  hasAcceptedCurrentPolicy,
  onAcceptPolicyForLogin,
  onSelectDevRole,
  onOpenPrivacy,
  onOpenVault,
}: RoleEntryGateProps) {
  const [authMode, setAuthMode] = useState<'password' | 'magic_link'>('password');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [pendingAuthAction, setPendingAuthAction] = useState<{
    mode: 'password' | 'magic_link';
    email: string;
    password: string;
  } | null>(null);
  const [acceptingPolicy, setAcceptingPolicy] = useState<boolean>(false);

  const handleSwitchMode = (mode: 'password' | 'magic_link') => {
    setAuthMode(mode);
    setValidationMessage(null);
    auth.clearError();
  };

  const executeAuth = async (
    mode: 'password' | 'magic_link',
    trimmedEmail: string,
    rawPassword: string,
  ) => {
    try {
      if (mode === 'password') {
        await auth.signIn(trimmedEmail, rawPassword);
      } else {
        await auth.requestMagicLink(trimmedEmail);
      }
    } catch {
      // Error surfaced via auth.authError
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setValidationMessage('Ingresá un correo electrónico válido para continuar.');
      return;
    }

    if (authMode === 'password' && !password) {
      setValidationMessage('Ingresá tu contraseña para continuar.');
      return;
    }

    // Mandatory first-entry Terms & Privacy consent gate
    if (!hasAcceptedCurrentPolicy(trimmedEmail)) {
      setPendingAuthAction({
        mode: authMode,
        email: trimmedEmail,
        password,
      });
      return;
    }

    await executeAuth(authMode, trimmedEmail, password);
  };

  const handleConfirmRequiredPolicy = async () => {
    if (!pendingAuthAction) return;
    setAcceptingPolicy(true);
    try {
      await onAcceptPolicyForLogin(pendingAuthAction.email);
      const actionToRun = pendingAuthAction;
      setPendingAuthAction(null);
      await executeAuth(actionToRun.mode, actionToRun.email, actionToRun.password);
    } finally {
      setAcceptingPolicy(false);
    }
  };

  return (
    <div className="mg-login-root">
      {/* Sticky Header (64px) sharing the single 1120px container */}
      <header className="mg-login-header">
        <div className="mg-login-container flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandArchLogo />
            <span className="text-[19px] font-bold tracking-[-0.025em] text-[var(--mg-login-ink)]">
              Merit<span className="text-[var(--mg-login-gold)]">Gate</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenVault}
              className="inline-flex min-h-[36px] items-center rounded-full border border-[var(--mg-login-gold)] bg-[var(--mg-login-gold-soft)] px-4 py-1.5 text-xs font-semibold text-[var(--mg-login-gold-dark)] transition hover:opacity-90"
            >
              La Bóveda
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="mg-login-header-privacy inline-flex min-h-[36px] items-center rounded-full border border-[var(--mg-login-border)] bg-[var(--mg-login-card)] px-4 py-1.5 text-xs font-medium text-[var(--mg-login-ink-secondary)] transition hover:border-[var(--mg-login-ink)] hover:text-[var(--mg-login-ink)]"
            >
              Privacidad y Términos
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero: 2 Equal Columns (Headline + Form Left, Illustration Right) */}
        <section className="mg-login-container">
          <div className="mg-login-hero-grid">
            {/* Left Column: Headline, Copy, Cardless Form */}
            <div className="text-left">
              <h1 className="mg-login-h1">
                Bienvenido a{' '}
                <span className="font-accent italic font-normal text-[var(--mg-login-gold)] underline decoration-2 underline-offset-[6px]">
                  MeritGate.
                </span>
              </h1>

              <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.55] text-[var(--mg-login-ink-secondary)]">
                Un mismo acceso, dos espacios separados. Ingresás con tu cuenta verificada y llegás
                a tu Pase de Asistente o a tu Panel de Organizador, según el rol asignado.
              </p>

              {/* Cardless Auth Form (max-width 400px, left-aligned) */}
              <div className="mt-8 w-full max-w-[400px]">
                {/* Pill Tabs */}
                <div
                  role="tablist"
                  aria-label="Método de acceso"
                  className="inline-flex rounded-full border border-[var(--mg-login-border)] bg-[var(--mg-login-tab-bg)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    id="tab-password"
                    aria-selected={authMode === 'password'}
                    onClick={() => handleSwitchMode('password')}
                    className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                      authMode === 'password'
                        ? 'bg-[var(--mg-login-cta-bg)] text-[var(--mg-login-cta-text)]'
                        : 'text-[var(--mg-login-ink-secondary)] hover:text-[var(--mg-login-ink)]'
                    }`}
                  >
                    Contraseña
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-magic-link"
                    aria-selected={authMode === 'magic_link'}
                    onClick={() => handleSwitchMode('magic_link')}
                    className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                      authMode === 'magic_link'
                        ? 'bg-[var(--mg-login-cta-bg)] text-[var(--mg-login-cta-text)]'
                        : 'text-[var(--mg-login-ink-secondary)] hover:text-[var(--mg-login-ink)]'
                    }`}
                  >
                    Enlace mágico
                  </button>
                </div>

                {!auth.supabaseConfigured && (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--mg-login-gold)] bg-[var(--mg-login-gold-soft)] p-3 text-xs text-[var(--mg-login-ink)]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mg-login-gold-dark)]" />
                    <div>
                      <p className="font-semibold">Inicio de sesión pendiente de configuración</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--mg-login-ink-secondary)]">
                        Configurá <code>VITE_SUPABASE_URL</code> y{' '}
                        <code>VITE_SUPABASE_ANON_KEY</code> en Vercel para habilitar el acceso
                        verificado en producción.
                      </p>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSubmit(e)}
                  noValidate
                  className="mt-5 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1.5 block text-[13px] font-semibold text-[var(--mg-login-ink)]"
                    >
                      Correo electrónico
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (validationMessage) setValidationMessage(null);
                      }}
                      placeholder="tu-correo@ejemplo.com"
                      className="h-12 w-full rounded-[12px] border border-[var(--mg-login-border)] bg-[var(--mg-login-card)] px-4 text-sm text-[var(--mg-login-ink)] placeholder:text-[var(--mg-login-ink-secondary)]/70 transition focus:border-[var(--mg-login-gold)]"
                    />
                  </div>

                  {authMode === 'password' && (
                    <div>
                      <label
                        htmlFor="auth-password"
                        className="mb-1.5 block text-[13px] font-semibold text-[var(--mg-login-ink)]"
                      >
                        Contraseña
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (validationMessage) setValidationMessage(null);
                        }}
                        placeholder="••••••••"
                        className="h-12 w-full rounded-[12px] border border-[var(--mg-login-border)] bg-[var(--mg-login-card)] px-4 text-sm text-[var(--mg-login-ink)] placeholder:text-[var(--mg-login-ink-secondary)]/70 transition focus:border-[var(--mg-login-gold)]"
                      />
                    </div>
                  )}

                  {validationMessage && (
                    <p
                      role="status"
                      aria-live="polite"
                      className="rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3.5 py-2.5 text-xs font-medium text-[#8A2222]"
                    >
                      {validationMessage}
                    </p>
                  )}

                  {auth.authError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3.5 py-2.5 text-xs text-[#8A2222]"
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
                        Enviamos un enlace de acceso seguro a <strong>{email}</strong>. Revisá tu
                        casilla.
                      </span>
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-[var(--mg-login-ink-secondary)]">
                    Usá el correo de tu invitación o cuenta de organizador. Tu vista se asigna
                    automáticamente.
                  </p>

                  <button
                    type="submit"
                    disabled={auth.loading || !auth.supabaseConfigured}
                    className="inline-flex h-[50px] w-full items-center justify-center rounded-full bg-[var(--mg-login-cta-bg)] px-6 text-sm font-bold text-[var(--mg-login-cta-text)] transition hover:bg-[var(--mg-login-cta-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {auth.loading
                      ? 'Verificando sesión...'
                      : authMode === 'password'
                        ? 'Ingresar a MeritGate'
                        : 'Enviarme el enlace'}
                  </button>

                  <p className="text-xs leading-relaxed text-[var(--mg-login-ink-secondary)]">
                    Al continuar, aceptás los{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-bold text-[var(--mg-login-ink)] underline underline-offset-2 hover:text-[var(--mg-login-gold-dark)]"
                    >
                      Términos
                    </button>{' '}
                    y la{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-bold text-[var(--mg-login-ink)] underline underline-offset-2 hover:text-[var(--mg-login-gold-dark)]"
                    >
                      Política de privacidad
                    </button>
                    .
                  </p>
                </form>

                {/* Dev-Only Role Switcher: STRICTLY gated by import.meta.env.DEV && VITE_ENABLE_DEV_ROLE_SWITCH === 'true' */}
                {auth.devRoleSwitchEnabled && (
                  <div className="mt-6 space-y-3 border-t border-[var(--mg-login-border)] pt-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--mg-login-gold-dark)]">
                      Modo Desarrollo Local
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => onSelectDevRole('organizer')}
                        className="inline-flex items-center justify-between gap-2 rounded-xl border border-[var(--mg-login-ink)] bg-[var(--mg-login-ink)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mg-login-bg)] transition hover:opacity-90"
                      >
                        <span className="inline-flex items-center gap-2">
                          <UserCheck className="h-4 w-4" />
                          <span>Organizador (Dev)</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectDevRole('attendee')}
                        className="inline-flex items-center justify-between gap-2 rounded-xl border border-[var(--mg-login-gold)] bg-[var(--mg-login-card)] px-3.5 py-2.5 text-xs font-semibold text-[var(--mg-login-ink)] transition hover:bg-[var(--mg-login-gold-soft)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <IdCard className="h-4 w-4 text-[var(--mg-login-gold-dark)]" />
                          <span>Asistente (Dev)</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Inline SVG Illustration (520x520) */}
            <div className="mg-login-illustration-wrap">
              <HeroPortalIllustration />
            </div>
          </div>
        </section>

        {/* Lower Information Band */}
        <section className="mg-login-band" aria-label="Cómo funciona MeritGate">
          <div className="mg-login-container">
            <div className="mg-login-band-grid">
              {/* Col 1: Roles */}
              <div>
                <h2 className="text-2xl font-bold tracking-[-0.025em] text-[var(--mg-login-ink)]">
                  Dos espacios, un solo acceso
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--mg-login-ink-secondary)]">
                  Cada rol ve únicamente lo que le corresponde. Nunca se muestran datos de otros
                  invitados.
                </p>

                <div className="mt-5 space-y-4">
                  {/* Role Card 1: Attendee (gold border) */}
                  <article className="rounded-[16px] border border-[var(--mg-login-gold)] bg-[var(--mg-login-card)] p-5">
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--mg-login-gold-dark)]">
                      Si venís como invitado
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-[var(--mg-login-ink)]">
                      Vista Asistente (confidencial)
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--mg-login-ink-secondary)]">
                      Consultá tu pase personal y QR de ingreso, verificá a qué encuentros estás
                      habilitado y seguí únicamente tu propio historial de participación.
                    </p>
                  </article>

                  {/* Role Card 2: Organizer */}
                  <article className="rounded-[16px] border border-[var(--mg-login-border)] bg-[var(--mg-login-card)] p-5">
                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--mg-login-ink-secondary)]">
                      Si organizás un encuentro
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-[var(--mg-login-ink)]">
                      Panel de Organizador
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--mg-login-ink-secondary)]">
                      Publicá encuentros, acreditá ingresos en puerta y registrá evaluaciones
                      objetivas con aviso previo y consentimiento de los participantes.
                    </p>
                  </article>
                </div>
              </div>

              {/* Col 2: Evaluation Criteria & Access Tiers */}
              <div>
                <h2 className="text-2xl font-bold tracking-[-0.025em] text-[var(--mg-login-ink)]">
                  Cómo se evalúa
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--mg-login-ink-secondary)]">
                  Reglas objetivas con filtros contra sesgos para definir tu nivel de acceso.
                </p>

                {/* Group 1: Criterios (LinkedIn-style 1px #111827 outline chips) */}
                <div className="mt-6">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--mg-login-ink-secondary)]">
                    Criterios
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {EVALUATION_CRITERIA.map((criterion) => (
                      <span
                        key={criterion}
                        className="inline-flex items-center rounded-full border border-[var(--mg-login-ink)] px-4 py-2 text-sm font-semibold text-[var(--mg-login-ink)]"
                      >
                        {criterion}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Group 2: Niveles de acceso (soft border + card bg) */}
                <div className="mt-7">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--mg-login-ink-secondary)]">
                    Niveles de acceso
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {ACCESS_TIERS.map((tier) => (
                      <span
                        key={tier}
                        className="inline-flex items-center rounded-full border border-[var(--mg-login-border)] bg-[var(--mg-login-card)] px-4 py-2 text-sm font-medium text-[var(--mg-login-ink)]"
                      >
                        {tier}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width Privacy Block */}
            <div className="mg-login-privacy-card">
              <div className="space-y-1.5">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--mg-login-privacy-green)]">
                  Privacidad y consentimiento
                </p>
                <p className="max-w-2xl text-sm leading-relaxed text-[var(--mg-login-ink-secondary)]">
                  Usamos únicamente confirmaciones de asistencia y métricas objetivas de
                  participación bajo aviso previo. Podés revisar las reglas, otorgar o revocar tu
                  consentimiento y solicitar la eliminación de tus datos en cualquier momento.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenPrivacy}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-full border border-[var(--mg-login-ink)] bg-transparent px-5 py-2 text-xs font-semibold text-[var(--mg-login-ink)] transition hover:bg-[var(--mg-login-ink)] hover:text-[var(--mg-login-bg)]"
              >
                Ver Privacidad y gestionar consentimiento
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Simple Footer sharing the single 1120px container */}
      <footer className="border-t border-[var(--mg-login-border)] bg-[var(--mg-login-bg)] py-6">
        <div className="mg-login-container text-xs text-[var(--mg-login-ink-secondary)]">
          © MeritGate · Acceso y reputación
        </div>
      </footer>

      {/* Blocking First-Entry Terms & Privacy Consent Gate */}
      <PrivacyTermsModal
        open={pendingAuthAction !== null}
        mode="required"
        pendingEmail={pendingAuthAction?.email}
        accepting={acceptingPolicy}
        consent={consent}
        consentSaving={consentSaving}
        consentError={consentError}
        isAuthenticated={false}
        onAcceptRequired={handleConfirmRequiredPolicy}
        onClose={() => {
          if (!acceptingPolicy) {
            setPendingAuthAction(null);
          }
        }}
      />
    </div>
  );
}
