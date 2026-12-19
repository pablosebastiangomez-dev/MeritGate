import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Lock,
  QrCode,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AttendeeProfile, UpcomingEvent } from '../types/meritgate';
import { TIER_RANK } from '../types/meritgate';
import type {
  DataSourceMode,
  OnChainAttendeeRecord,
  OnChainEventRecord,
} from '../lib/sorobanClient';
import type { EventRsvpRecord } from '../lib/supabaseRepository';
import type { RsvpUiError } from '../hooks/useEventRsvps';
import { AttendeeQrModal } from './AttendeeQrModal';
import {
  AttendeeRsvpDashboard,
  RsvpStatusBadge,
  isActiveRsvpStatus,
} from './AttendeeRsvpDashboard';
import { TIER_LABELS, TierBadge } from './TierBadge';

interface AttendeePassProps {
  attendees: AttendeeProfile[];
  selectedAttendeeId: string;
  upcomingEvents: UpcomingEvent[];
  rsvps: Record<string, EventRsvpRecord>;
  pendingEventId: string | null;
  rsvpError: RsvpUiError | null;
  rsvpLoadError?: string | null;
  onConfirmRsvp: (eventId: string) => Promise<void>;
  dataSource: DataSourceMode;
  liveAttendee: OnChainAttendeeRecord | null;
  liveEvent: OnChainEventRecord | null;
  liveEligible: boolean | null;
  onSwitchToOrganizer?: () => void;
  onOpenPrivacy?: () => void;
  onOpenEventExplorer?: () => void;
}

export function AttendeePass({
  attendees,
  selectedAttendeeId,
  upcomingEvents,
  rsvps,
  pendingEventId,
  rsvpError,
  rsvpLoadError,
  onConfirmRsvp,
  liveEvent,
  liveEligible,
  onOpenPrivacy,
  onOpenEventExplorer,
}: AttendeePassProps) {
  const upcomingRef = useRef<HTMLElement | null>(null);
  const [qrOpen, setQrOpen] = useState<boolean>(false);
  const attendee = attendees.find((a) => a.id === selectedAttendeeId) ?? attendees[0];

  const trustBarColor =
    attendee.tier === 'Gold'
      ? 'bg-brand-gold'
      : attendee.tier === 'Silver'
        ? 'bg-[#566779]'
        : attendee.tier === 'New'
          ? 'bg-[#15803D]'
          : 'bg-[#B91C1C]/80';

  const eligibleEventsCount = upcomingEvents.filter(
    (evt) =>
      attendee.tier !== 'Restricted' && TIER_RANK[attendee.tier] >= TIER_RANK[evt.minTier],
  ).length;

  const eligiblePct =
    upcomingEvents.length > 0
      ? Math.round((eligibleEventsCount / upcomingEvents.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Tier 1: Balanced 2-Column Editorial Hero */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center pt-1">
        {/* Left Column — Warm Editorial Copy & Clear Actions */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-ink-secondary shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <span className="h-2 w-2 rounded-full bg-[#15803D]" />
            <span>Vista personal y confidencial · Mi Pase</span>
          </div>

          <h1 className="font-editorial text-4xl sm:text-[46px] font-bold leading-[1.08] tracking-tight text-brand-navy">
            Tu pase personal y{' '}
            <span className="font-accent italic font-normal underline decoration-brand-gold decoration-2 underline-offset-4">
              acceso a encuentros.
            </span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-ink-secondary">
            Consultá tu nivel de acceso, confirmá a qué encuentros estás habilitado y seguí tu
            historial personal de participación en un solo lugar.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-brand-gold/45 bg-brand-navy px-6 py-3 text-sm font-medium text-paper shadow-[0_6px_16px_rgba(15,27,45,0.16)] transition hover:bg-brand-navy-hover"
            >
              <QrCode className="h-4 w-4 text-brand-gold" />
              <span>Mostrar mi QR</span>
            </button>

            {onOpenEventExplorer && (
              <button
                type="button"
                onClick={onOpenEventExplorer}
                className="inline-flex items-center gap-2 rounded-full border border-brand-navy bg-white px-5 py-3 text-sm font-medium text-brand-navy transition hover:bg-brand-navy hover:text-paper"
              >
                <Search className="h-4 w-4" />
                <span>Buscar eventos</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                upcomingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-5 py-3 text-sm font-medium text-ink-secondary transition hover:border-brand-gold-border hover:text-brand-navy"
            >
              <Calendar className="h-4 w-4 text-brand-gold-deep" />
              <span>Ver próximos eventos</span>
            </button>
          </div>
        </div>

        {/* Right Column — Personal Visual Pass Card with Meridian Golden Linework */}
        <div className="lg:col-span-6">
          <div className="relative overflow-hidden rounded-3xl border border-brand-gold-border/80 bg-white p-6 shadow-[0_12px_32px_rgba(15,27,45,0.065)]">
            <svg
              viewBox="0 0 420 340"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            >
              <defs>
                <linearGradient id="passMeridianGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#D4A12A" stopOpacity="0.32" />
                  <stop offset="55%" stopColor="#D4A12A" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0F1B2D" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path
                d="M-30 285 C 95 250, 165 110, 315 58 C 368 40, 412 32, 455 20"
                stroke="url(#passMeridianGold)"
                strokeWidth="24"
                strokeLinecap="round"
              />
              <path
                d="M-20 320 C 125 285, 198 145, 345 94 C 392 76, 428 70, 460 62"
                stroke="#D4A12A"
                strokeOpacity="0.32"
                strokeWidth="2"
              />
              <circle cx="358" cy="52" r="46" stroke="#D4A12A" strokeOpacity="0.28" strokeWidth="1.5" />
              <circle cx="358" cy="52" r="26" fill="#D4A12A" fillOpacity="0.12" />
            </svg>

            <div className="relative z-10 space-y-5">
              {/* Pass Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-brand-gold/40 bg-brand-navy px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-paper">
                    PASE PERSONAL
                  </span>
                  <span className="rounded-full border border-hairline bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                    Verificado
                  </span>
                </div>
                <TierBadge tier={attendee.tier} size="md" />
              </div>

              {/* Pass Holder Identity */}
              <div>
                <p className="text-xs font-medium text-ink-muted">Titular</p>
                <h2 className="mt-0.5 font-editorial text-2xl font-bold text-ink-primary">
                  {attendee.displayName}
                </h2>
              </div>

              {/* Score & Attended Meetings */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-hairline/90 bg-paper/90 p-4 backdrop-blur-sm">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Participación
                  </span>
                  <p className="mt-1 font-editorial text-3xl font-bold leading-none text-ink-primary tabular-nums">
                    {attendee.trustScore}
                    <span className="font-mono text-xs font-normal text-ink-muted"> /100</span>
                  </p>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${trustBarColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, attendee.trustScore))}%` }}
                    />
                  </div>
                </div>

                <div className="border-l border-hairline pl-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Encuentros
                  </span>
                  <p className="mt-1 font-editorial text-3xl font-bold leading-none text-ink-primary tabular-nums">
                    {attendee.validatedCheckins}
                  </p>
                  <p className="mt-2 text-[11px] text-ink-secondary">Asistencias confirmadas</p>
                </div>
              </div>

              {/* Confidentiality Footer Note */}
              <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                <Lock className="h-3 w-3 shrink-0 text-[#15803D]" />
                <span>
                  Solo vos podés ver tu pase. Las evaluaciones de otros asistentes son confidenciales.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Tier 2: 3 Complementary Operational Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Card 1: Current Access Status */}
        <div className="ledger-card-elevated flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
              Estado de acceso
            </span>
            {attendee.tier === 'Restricted' ? (
              <ShieldAlert className="h-4 w-4 text-[#8A2222]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            )}
          </div>
          <div>
            <p className="font-editorial text-2xl font-bold text-ink-primary">
              {attendee.tier === 'Restricted'
                ? 'Acceso restringido'
                : `Nivel ${TIER_LABELS[attendee.tier]}`}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              {liveEvent && liveEligible !== null
                ? `Evento activo #${liveEvent.eventId}: ${
                    liveEligible
                      ? 'habilitado para ingresar.'
                      : liveEvent.closed
                        ? 'encuentro finalizado.'
                        : 'sin acceso habilitado.'
                  }`
                : attendee.tier === 'Restricted'
                  ? 'Podés solicitar una revisión desde Privacidad y Términos.'
                  : `Habilitado para encuentros hasta nivel ${TIER_LABELS[attendee.tier]}.`}
            </p>
          </div>
        </div>

        {/* Card 2: Upcoming Eligibility Count */}
        <div className="ledger-card-elevated flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
              Próximos encuentros
            </span>
            <Calendar className="h-4 w-4 text-[#C89D3C]" />
          </div>
          <div className="space-y-2">
            <p className="font-editorial text-2xl font-bold text-ink-primary tabular-nums">
              {eligibleEventsCount} de {upcomingEvents.length}{' '}
              <span className="text-sm font-medium text-ink-secondary">habilitados</span>
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                style={{ width: `${eligiblePct}%` }}
              />
            </div>
            <p className="text-xs text-ink-secondary">
              Verificación automática según tu nivel actual.
            </p>
          </div>
        </div>

        {/* Card 3: Personal Participation Summary */}
        <div className="ledger-card-elevated flex flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
              Resumen de participación
            </span>
            <Sparkles className="h-4 w-4 text-[#C89D3C]" />
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">{attendee.aiSummary}</p>
        </div>
      </section>

      {/* Tier 2.5: Attendee RSVP Dashboard ("Mis Inscripciones") */}
      <AttendeeRsvpDashboard
        rsvps={rsvps}
        upcomingEvents={upcomingEvents}
        loadError={rsvpLoadError}
        onExploreUpcoming={() =>
          upcomingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      />

      {/* Tier 3: Upcoming Events + Personal Verified History */}
      <section ref={upcomingRef} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ledger-card-elevated overflow-hidden lg:col-span-6">
          <div className="flex items-center justify-between border-b border-hairline/80 px-6 py-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-ink-primary" />
              <h3 className="font-editorial text-lg font-semibold text-ink-primary">
                Próximos Encuentros
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                {upcomingEvents.length} disponibles
              </span>
              {onOpenEventExplorer && (
                <button
                  type="button"
                  onClick={onOpenEventExplorer}
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-primary transition hover:border-ink-primary"
                >
                  <span>Buscar</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-hairline/70">
            {upcomingEvents.map((evt) => {
              const eligible =
                attendee.tier !== 'Restricted' &&
                TIER_RANK[attendee.tier] >= TIER_RANK[evt.minTier];
              const rsvp = rsvps[evt.id];
              const activeStatus = isActiveRsvpStatus(rsvp?.status) ? rsvp.status : null;
              const isSubmitting = pendingEventId === evt.id;
              const rowError = rsvpError?.eventId === evt.id ? rsvpError.message : null;

              return (
                <div
                  key={evt.id}
                  className="flex flex-col gap-2.5 px-6 py-4 transition-colors hover:bg-paper/50"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-ink-primary">{evt.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {evt.organizerName} · {evt.location}
                      </p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {evt.date} · Requiere nivel {TIER_LABELS[evt.minTier]}+
                      </p>
                    </div>

                    {activeStatus ? (
                      <div className="shrink-0 self-start sm:self-center">
                        <RsvpStatusBadge status={activeStatus} />
                      </div>
                    ) : eligible ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void onConfirmRsvp(evt.id)}
                        className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 self-start sm:self-center rounded-full border border-brand-gold/45 bg-brand-navy px-4 py-1.5 text-xs font-semibold text-paper shadow-[0_3px_10px_rgba(15,27,45,0.14)] transition hover:bg-brand-navy-hover disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Inscribiendo...</span>
                          </>
                        ) : (
                          <span>Inscribirme</span>
                        )}
                      </button>
                    ) : (
                      <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
                        <button
                          type="button"
                          disabled
                          aria-disabled="true"
                          title={`Requiere nivel ${TIER_LABELS[evt.minTier]}+`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-1 text-xs font-semibold text-[#8A2222] opacity-85 cursor-not-allowed"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Restringido</span>
                        </button>
                        <span className="text-[10px] font-medium text-[#8A2222]">
                          Requiere nivel {TIER_LABELS[evt.minTier]}+
                        </span>
                      </div>
                    )}
                  </div>

                  {rowError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-2 text-[11px] text-[#8A2222]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{rowError}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="ledger-card-elevated overflow-hidden lg:col-span-6">
          <div className="flex items-center justify-between border-b border-hairline/80 px-6 py-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-ink-primary" />
              <h3 className="font-editorial text-lg font-semibold text-ink-primary">
                Mi Historial de Asistencia
              </h3>
            </div>
            <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-medium text-ink-muted tabular-nums">
              {attendee.eventHistory.length} registros
            </span>
          </div>

          {attendee.eventHistory.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-ink-primary">
                Todavía no tenés asistencias registradas
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Cuando te acredites en tu próximo encuentro, aparecerá aquí tu historial personal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-hairline/70">
              {attendee.eventHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 px-6 py-4 transition-colors hover:bg-paper/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-primary">{item.eventTitle}</p>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        item.outcome === 'Validated'
                          ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                          : 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                      }`}
                    >
                      {item.outcome === 'Validated' ? 'Acreditado' : 'Sin acceso'}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {item.organizerName} · {item.date}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Visible Privacy, Criteria & Consent Management Notice for Attendees */}
      {onOpenPrivacy && (
        <section
          aria-label="Privacidad y consentimiento de tu pase"
          className="rounded-2xl border border-hairline bg-surface p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#15803D]">
              <Scale className="h-3.5 w-3.5" />
              <span>Privacidad, criterios y consentimiento</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Solo vos ves tu pase e historial. Las evaluaciones usan criterios objetivos
              (asistencia, puntualidad, conducta y aporte) y podés gestionar tu consentimiento o
              solicitar la baja de tus datos cuando quieras.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="shrink-0 self-start sm:self-center rounded-full border border-ink-primary bg-white px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-paper"
          >
            Privacidad y consentimiento
          </button>
        </section>
      )}

      <AttendeeQrModal
        open={qrOpen}
        attendee={attendee}
        onClose={() => setQrOpen(false)}
      />
    </div>
  );
}
