import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  IdCard,
  Lock,
  MapPin,
  MessageSquareText,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type {
  AiAuditResult,
  AttendeeProfile,
  OrganizerState,
  ReputationTier,
} from '../types/meritgate';
import { TIER_RANK } from '../types/meritgate';
import type { OnChainEventRecord } from '../lib/sorobanClient';
import { evaluatePostEventReview } from '../lib/reviewAuditor';
import { TIER_LABELS, TierBadge } from './TierBadge';

type OrganizerTab = 'hub' | 'checkin' | 'post_event';

interface OrganizerConsoleProps {
  organizer: OrganizerState;
  attendees: AttendeeProfile[];
  minTier: Exclude<ReputationTier, 'Restricted'>;
  currentEventTitle: string;
  liveEvent: OnChainEventRecord | null;
  checkInJumpSignal?: number;
  onChangeMinTier: (tier: Exclude<ReputationTier, 'Restricted'>) => void;
  onToggleOrganizerCohort: () => void;
  onCreateEvent: () => void;
  onValidateCheckin: (attendee: AttendeeProfile) => Promise<void>;
  onCommitAiAudit: (attendee: AttendeeProfile, result: AiAuditResult) => Promise<void>;
  onSwitchToGuestPass?: () => void;
  onOpenPrivacy?: () => void;
}

const ADMIT_RULES: Array<{
  minTier: Exclude<ReputationTier, 'Restricted'>;
  admits: string;
  blocks: string;
}> = [
  { minTier: 'New', admits: 'Oro, Plata y Nuevo', blocks: 'Restringido' },
  { minTier: 'Silver', admits: 'Oro y Plata', blocks: 'Nuevo y Restringido' },
  { minTier: 'Gold', admits: 'Solo Oro', blocks: 'Plata, Nuevo y Restringido' },
];

interface MeridianEventPosterProps {
  attendees: AttendeeProfile[];
  validatedCount: number;
  isEventClosed: boolean;
}

function MeridianEventPoster({
  attendees,
  validatedCount,
  isEventClosed,
}: MeridianEventPosterProps) {
  const attendancePct =
    attendees.length > 0 ? Math.round((validatedCount / attendees.length) * 100) : 0;
  const featured = attendees.slice(0, 2);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-hairline bg-white p-6 shadow-[0_12px_32px_rgba(15,23,42,0.06)]">
      {/* Meridian Lisbon-inspired curved golden (#C89D3C) geometric track lines */}
      <svg
        viewBox="0 0 420 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      >
        <defs>
          <linearGradient id="meridianGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C89D3C" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#C89D3C" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#15803D" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <path
          d="M-30 295 C 95 260, 165 115, 315 62 C 368 44, 412 36, 455 24"
          stroke="url(#meridianGold)"
          strokeWidth="24"
          strokeLinecap="round"
        />
        <path
          d="M-20 330 C 125 295, 198 150, 345 98 C 392 80, 428 74, 460 66"
          stroke="#C89D3C"
          strokeOpacity="0.32"
          strokeWidth="2"
        />
        <path
          d="M-10 350 C 145 310, 225 180, 370 130 C 408 116, 438 110, 465 104"
          stroke="#C89D3C"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="4 6"
        />
        <circle cx="358" cy="54" r="48" stroke="#C89D3C" strokeOpacity="0.28" strokeWidth="1.5" />
        <circle cx="358" cy="54" r="28" fill="#C89D3C" fillOpacity="0.12" />
      </svg>

      {/* Poster Content */}
      <div className="relative z-10 space-y-5">
        {/* Header Badge Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink-primary px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-paper">
              MERIDIAN BUILDERS · BA
            </span>
            <span className="rounded-full border border-hairline bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
              Encuentro Presencial
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              isEventClosed
                ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isEventClosed ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
              }`}
            />
            {isEventClosed ? 'Finalizado' : 'En curso'}
          </span>
        </div>

        {/* Live Attendance Progress Card */}
        <div className="rounded-2xl border border-hairline/90 bg-paper/90 p-4 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-secondary">Asistencia en tiempo real</span>
            <span className="font-mono text-xs font-semibold text-ink-primary tabular-nums">
              {validatedCount} / {attendees.length} acreditados
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#15803D] transition-all duration-300"
              style={{ width: `${attendancePct}%` }}
            />
          </div>
        </div>

        {/* Sample Attendee Preview Rows (pseudonymized, no sensitive behavioral scores exposed) */}
        <div className="space-y-2.5">
          {featured.map((person, idx) => (
            <div
              key={person.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-hairline/80 bg-white/95 px-3.5 py-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  Invitado #0{idx + 1} · {person.checkedInCurrentEvent ? 'Pase acreditado' : 'Pase verificado'}
                </p>
                <p className="text-[11px] text-ink-secondary">
                  Acceso nivel {TIER_LABELS[person.tier]} · Buenos Aires
                </p>
              </div>
              <span
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  person.checkedInCurrentEvent
                    ? 'bg-[#E8F3EE] text-[#1C5542]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {person.checkedInCurrentEvent ? (
                  <>
                    <Check className="h-3 w-3" />
                    Acreditado
                  </>
                ) : (
                  'Listo para ingresar'
                )}
              </span>
            </div>
          ))}
        </div>

        {/* Participation Indicators */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { label: 'Puntualidad', value: 'Activa', color: 'bg-[#15803D]' },
            { label: 'Participación', value: 'En vivo', color: 'bg-[#C89D3C]' },
            { label: 'Privacidad', value: 'Protegida', color: 'bg-[#111827]' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-hairline/80 bg-paper/85 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-ink-secondary">{metric.label}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${metric.color}`} />
              </div>
              <p className="mt-1 font-editorial text-xs font-semibold text-ink-primary">
                {metric.value}
              </p>
            </div>
          ))}
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-ink-muted pt-0.5">
          <Lock className="h-3 w-3 shrink-0" />
          <span>Datos de demo pseudonimizados. En eventos reales se aplican criterios previos con consentimiento.</span>
        </p>
      </div>
    </div>
  );
}

export function OrganizerConsole({
  organizer,
  attendees,
  minTier,
  currentEventTitle,
  liveEvent,
  checkInJumpSignal = 0,
  onChangeMinTier,
  onCreateEvent,
  onValidateCheckin,
  onCommitAiAudit,
  onSwitchToGuestPass,
  onOpenPrivacy,
}: OrganizerConsoleProps) {
  const [activeTab, setActiveTab] = useState<OrganizerTab>('hub');
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string>(
    attendees[1]?.id ?? attendees[0].id,
  );
  const [punctuality, setPunctuality] = useState<number>(5);
  const [conduct, setConduct] = useState<number>(4);
  const [contribution, setContribution] = useState<number>(4);
  const [noShowOrDisruption, setNoShowOrDisruption] = useState<boolean>(false);
  const [organizerNotes, setOrganizerNotes] = useState<string>(
    'Llegó a horario, compartió aportes claros durante la charla y colaboró con buena energía en el grupo.',
  );
  const [latestAudit, setLatestAudit] = useState<AiAuditResult | null>(null);
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [busyAttendeeId, setBusyAttendeeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'eligible' | 'blocked'>('all');
  const [rosterMode, setRosterMode] = useState<'attendance' | 'review'>('attendance');

  useEffect(() => {
    if (checkInJumpSignal > 0) {
      setActiveTab('checkin');
    }
  }, [checkInJumpSignal]);

  const isFeeActive = organizer.freeEventsRemaining === 0;
  const selectedAttendee = attendees.find((a) => a.id === selectedAttendeeId) ?? attendees[0];
  const validatedCount = attendees.filter((a) => a.checkedInCurrentEvent).length;
  const activeRule = ADMIT_RULES.find((r) => r.minTier === minTier) ?? ADMIT_RULES[0];
  const isEventClosed = Boolean(liveEvent?.closed);

  const isAttendeeEligible = (attendee: AttendeeProfile) =>
    attendee.tier !== 'Restricted' && TIER_RANK[attendee.tier] >= TIER_RANK[minTier];

  const eligibleOrCheckedCount = attendees.filter(
    (a) => a.checkedInCurrentEvent || isAttendeeEligible(a),
  ).length;
  const blockedCount = attendees.length - eligibleOrCheckedCount;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAttendees = attendees.filter((attendee) => {
    const eligibleOrChecked = attendee.checkedInCurrentEvent || isAttendeeEligible(attendee);
    if (rosterFilter === 'eligible' && !eligibleOrChecked) return false;
    if (rosterFilter === 'blocked' && eligibleOrChecked) return false;
    if (!normalizedQuery) return true;
    return (
      attendee.displayName.toLowerCase().includes(normalizedQuery) ||
      attendee.tier.toLowerCase().includes(normalizedQuery) ||
      TIER_LABELS[attendee.tier].toLowerCase().includes(normalizedQuery)
    );
  });

  const handleSelectForReview = (attendeeId: string) => {
    setSelectedAttendeeId(attendeeId);
    setActiveTab('post_event');
  };

  const handleCheckInClick = async (attendee: AttendeeProfile) => {
    setBusyAttendeeId(attendee.id);
    try {
      await onValidateCheckin(attendee);
    } finally {
      setBusyAttendeeId(null);
    }
  };

  const handleRunAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttendee) return;
    setIsAuditing(true);
    try {
      const result = await evaluatePostEventReview(
        {
          attendeeId: selectedAttendee.id,
          attendeeName: selectedAttendee.displayName,
          attendeeAddress: selectedAttendee.walletAddress,
          eventTitle: currentEventTitle,
          punctualityScore: punctuality,
          conductScore: conduct,
          contributionScore: contribution,
          noShowOrDisruption,
          organizerNotes,
        },
        selectedAttendee.trustScore,
      );
      setLatestAudit(result);
      await onCommitAiAudit(selectedAttendee, result);
    } finally {
      setIsAuditing(false);
    }
  };

  const selectedScoreBarColor =
    selectedAttendee.trustScore >= 80
      ? 'bg-[#15803D]'
      : selectedAttendee.trustScore >= 50
        ? 'bg-[#B45309]'
        : 'bg-[#B91C1C]/75';

  return (
    <div className="space-y-8">
      {/* Compact Sub-Navigation only when inside Check-In or Post-Evento */}
      {activeTab !== 'hub' && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="inline-flex rounded-full border border-hairline bg-muted/70 p-0.5">
              {(
                [
                  { id: 'hub', label: 'Inicio', icon: Compass },
                  { id: 'checkin', label: 'Check-In', icon: UserCheck },
                  { id: 'post_event', label: 'Post-Evento', icon: Sparkles },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition ${
                      active
                        ? 'bg-white font-semibold text-ink-primary shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
          </div>

          <span className="text-xs font-medium text-ink-muted">{organizer.name}</span>
        </div>
      )}

      {/* TAB 1: EDITORIAL WELCOME HUB (E4C + MERIDIAN LISBON) */}
      {activeTab === 'hub' && (
        <div className="space-y-10">
          {/* 2-Column Editorial Hero */}
          <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center pt-2">
            {/* Left Column */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-ink-secondary shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="h-2 w-2 rounded-full bg-[#C89D3C]" />
                <span>Meridian Builders · BA · Gestión de eventos</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-ink-primary">
                Bienvenido a tu espacio de análisis de{' '}
                <span className="font-accent italic font-normal underline decoration-[#C89D3C] decoration-2 underline-offset-4">
                  asistentes de eventos.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
                Elegí cómo querés entrar: gestioná acreditaciones y participación como organizador,
                o accedé a tu pase y registro como asistente.
              </p>

              {/* Centerpiece Role Entry Selector: Organizador vs. Asistente */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('checkin')}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border-2 border-ink-primary bg-ink-primary p-5 text-left text-paper shadow-[0_8px_20px_rgba(17,24,39,0.14)] transition hover:bg-ink-secondary"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-paper">
                      <UserCheck className="h-3 w-3" />
                      Organizador
                    </span>
                    <h2 className="font-editorial text-lg font-bold text-paper">
                      Entrar como Organizador
                    </h2>
                    <p className="text-xs leading-relaxed text-paper/80">
                      Acreditá ingresos en puerta, filtrá invitados y evaluá participación.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-paper">
                    <span>Abrir acreditación</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchToGuestPass?.()}
                  className="group flex flex-col justify-between gap-4 rounded-2xl border-2 border-hairline bg-white p-5 text-left text-ink-primary shadow-[0_4px_14px_rgba(15,23,42,0.05)] transition hover:border-ink-primary"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF3DF] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7A5410]">
                      <IdCard className="h-3 w-3" />
                      Asistente
                    </span>
                    <h2 className="font-editorial text-lg font-bold text-ink-primary">
                      Entrar como Asistente
                    </h2>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Consultá tu pase personal, tu estado de acceso y próximos encuentros.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                    <span>Ver mi pase</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              </div>

              {/* Friendly Plan Pill + Secondary Post-Event Shortcut */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline/90 bg-surface px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      isFeeActive ? 'text-[#B45309]' : 'text-[#15803D]'
                    }`}
                  />
                  <div>
                    <p className="font-semibold text-ink-primary tabular-nums">
                      Eventos disponibles: {organizer.freeEventsRemaining} de{' '}
                      {organizer.freeEventsGranted}
                    </p>
                    <p className="text-ink-secondary">
                      {isFeeActive
                        ? 'Cupo inicial completado · Tarifa estándar por acreditación activa.'
                        : 'Plan inicial activo sin costo por acreditación.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('post_event')}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
                  >
                    Evaluar evento
                  </button>
                  <button
                    type="button"
                    onClick={onCreateEvent}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nuevo evento
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Explicit Meridian Builders · BA Event Poster */}
            <div className="lg:col-span-6">
              <MeridianEventPoster
                attendees={attendees}
                validatedCount={validatedCount}
                isEventClosed={isEventClosed}
              />
            </div>
          </section>

          {/* Bottom 3-Column Summary Strip (E4C Style) */}
          <section className="grid grid-cols-1 gap-6 border-y border-hairline py-7 md:grid-cols-3 md:divide-x md:divide-hairline">
            <div className="space-y-1.5 md:pr-6">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                EVENTO
              </span>
              <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                Meridian Builders · BA
              </h2>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Encuentro de constructores y comunidad en Buenos Aires.
              </p>
            </div>

            <div className="space-y-1.5 md:px-6">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                INGRESO EN PUERTA
              </span>
              <h2 className="font-editorial text-lg font-semibold text-ink-primary tabular-nums">
                {validatedCount} de {attendees.length} acreditados
              </h2>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Control rápido en tiempo real desde cualquier dispositivo.
              </p>
            </div>

            <div className="space-y-1.5 md:pl-6">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                SEGUIMIENTO
              </span>
              <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                Ingreso y participación en un solo lugar
              </h2>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Flujos separados para organizadores y asistentes con privacidad protegida.
              </p>
            </div>
          </section>

          {/* Two Warm, Jargon-Free Choice Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="ledger-card-elevated flex flex-col justify-between gap-6 p-6 sm:p-7">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3EE] px-3 py-1 text-[11px] font-medium text-[#1C5542]">
                    <MapPin className="h-3.5 w-3.5" />
                    Mesa de Acreditación
                  </span>
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    {validatedCount}/{attendees.length} presentes
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Control de ingreso en puerta
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    Confirmá quién llegó al evento, filtrá la lista de invitados y verificá su nivel
                    de acceso al instante.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('checkin')}
                className="inline-flex w-full items-center justify-between rounded-full border border-ink-primary bg-ink-primary px-5 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary"
              >
                <span className="inline-flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  Abrir control de ingreso
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>

            <section className="ledger-card-elevated flex flex-col justify-between gap-6 p-6 sm:p-7">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-ink-secondary">
                    <Sparkles className="h-3.5 w-3.5 text-ink-primary" />
                    Seguimiento Post-Evento
                  </span>
                  <span className="text-xs font-medium text-ink-muted">
                    {selectedAttendee.displayName}
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Análisis y evaluación de asistentes
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    Registrá puntualidad, conducta y participación al finalizar el encuentro para
                    mantener un historial claro de cada invitado.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('post_event')}
                className="inline-flex w-full items-center justify-between rounded-full border border-ink-primary/80 bg-white px-5 py-2.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
              >
                <span className="inline-flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4" />
                  Evaluar asistentes
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CHECK-IN / CONTROL DE INGRESO */}
      {activeTab === 'checkin' && (
        <div className="space-y-6">
          {/* Access Policy Strip */}
          <section className="ledger-card px-6 py-5">
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-ink-muted">
                  Regla de acceso · {currentEventTitle}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7CFC0] bg-[#E8F3EE] px-3 py-0.5 font-medium text-[#1C5542]">
                    Pueden ingresar: {activeRule.admits}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-0.5 font-medium text-[#8A2222]">
                    Sin acceso: {activeRule.blocks}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['New', 'Silver', 'Gold'] as const).map((tierOption) => {
                  const active = minTier === tierOption;
                  return (
                    <button
                      key={tierOption}
                      type="button"
                      onClick={() => onChangeMinTier(tierOption)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                        active
                          ? 'border-ink-primary bg-muted font-semibold text-ink-primary'
                          : 'border-hairline bg-white text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                      }`}
                    >
                      Mínimo: {TIER_LABELS[tierOption]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Check-In Roster Card */}
          <section className="ledger-card-elevated overflow-hidden">
            <div className="border-b border-hairline/70 px-6 py-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Lista de invitados
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Confirmá el ingreso de cada invitado o elegilo para evaluar su participación.
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-hairline bg-paper px-3 py-1 font-mono text-xs text-ink-secondary tabular-nums">
                  {validatedCount}/{attendees.length} acreditados
                </span>
              </div>

              {/* Attendance Location Context */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline/80 bg-paper px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-ink-primary">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                  <span className="font-medium">Punto de acreditación:</span>
                  <span className="text-ink-secondary">
                    Mesa de ingreso · {currentEventTitle}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isEventClosed
                      ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                      : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                  }`}
                >
                  {isEventClosed ? 'Evento cerrado' : 'Puerta abierta'}
                </span>
              </div>

              {/* Mode Switcher + Search + Quick Filters */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    role="group"
                    aria-label="Modo de acción en lista"
                    className="inline-flex rounded-full border border-hairline bg-paper p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setRosterMode('attendance')}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition ${
                        rosterMode === 'attendance'
                          ? 'bg-white font-semibold text-ink-primary shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Marcar asistencia
                    </button>
                    <button
                      type="button"
                      onClick={() => setRosterMode('review')}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition ${
                        rosterMode === 'review'
                          ? 'bg-white font-semibold text-ink-primary shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      Evaluar invitado
                    </button>
                  </div>

                  <div className="relative flex-1 sm:max-w-[280px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por nombre o nivel…"
                      aria-label="Buscar invitados por nombre o nivel"
                      className="w-full rounded-full border border-hairline bg-paper py-1.5 pl-9 pr-8 text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:bg-white focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Todos', count: attendees.length },
                      {
                        id: 'eligible',
                        label: 'Habilitados / Acreditados',
                        count: eligibleOrCheckedCount,
                      },
                      { id: 'blocked', label: 'Sin acceso', count: blockedCount },
                    ] as const
                  ).map((pill) => {
                    const active = rosterFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setRosterFilter(pill.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition tabular-nums ${
                          active
                            ? 'border-ink-primary bg-muted font-semibold text-ink-primary'
                            : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                        }`}
                      >
                        <span>{pill.label}</span>
                        <span className="font-mono text-[10px] text-ink-muted">({pill.count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {filteredAttendees.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2.5">
                <p className="text-sm font-semibold text-ink-primary">
                  Ningún invitado coincide con &ldquo;{searchQuery.trim() || rosterFilter}&rdquo;
                </p>
                <p className="text-xs text-ink-secondary">
                  Probá buscando por nombre o nivel (Oro, Plata, Nuevo, Restringido).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRosterFilter('all');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-4 py-1.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
                >
                  Limpiar búsqueda y filtros
                </button>
              </div>
            ) : (
              <div className="divide-y divide-hairline/70">
                {filteredAttendees.map((attendee) => {
                  const isEligible = isAttendeeEligible(attendee);
                  const isBusy = busyAttendeeId === attendee.id;
                  const tagMatch = attendee.displayName.match(/#\d+/);
                  const initials = tagMatch
                    ? tagMatch[0]
                    : attendee.displayName
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() ?? '')
                        .join('');
                  const scoreBarColor =
                    attendee.trustScore >= 80
                      ? 'bg-[#15803D]'
                      : attendee.trustScore >= 50
                        ? 'bg-[#B45309]'
                        : 'bg-[#B91C1C]/75';
                  const clampedScore = Math.min(100, Math.max(0, attendee.trustScore));
                  const statusReason = attendee.checkedInCurrentEvent
                    ? `Ingreso confirmado · Nivel ${TIER_LABELS[attendee.tier]}`
                    : isEligible
                      ? `Habilitado para ingresar · Nivel ${TIER_LABELS[attendee.tier]} cumple el mínimo requerido`
                      : attendee.tier === 'Restricted'
                        ? 'Sin acceso · Invitado en estado Restringido'
                        : `Sin acceso · Nivel ${TIER_LABELS[attendee.tier]} por debajo del mínimo (${TIER_LABELS[minTier]})`;
                  const statusReasonClass = attendee.checkedInCurrentEvent
                    ? 'text-[#15803D]'
                    : isEligible
                      ? 'text-ink-secondary'
                      : 'text-[#8A2222]';

                  return (
                    <div
                      key={attendee.id}
                      className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-paper/60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline/80 bg-paper font-mono text-xs font-medium text-ink-secondary"
                        >
                          {initials}
                        </span>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-ink-primary">
                              {attendee.displayName}
                            </span>
                            <TierBadge tier={attendee.tier} />
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted tabular-nums">
                              <span>{attendee.trustScore}/100</span>
                              <span
                                className="inline-block h-1.5 w-10 overflow-hidden rounded-full bg-muted"
                                aria-hidden="true"
                              >
                                <span
                                  className={`block h-full rounded-full transition-all duration-300 ${scoreBarColor}`}
                                  style={{ width: `${clampedScore}%` }}
                                />
                              </span>
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted">
                            {attendee.validatedCheckins} encuentros asistidos
                          </p>
                          <p className={`text-xs ${statusReasonClass}`}>{statusReason}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {rosterMode === 'attendance' ? (
                          <>
                            {attendee.checkedInCurrentEvent ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7CFC0] bg-[#E8F3EE] px-3.5 py-1.5 text-xs font-medium text-[#1C5542]">
                                <UserCheck className="h-3.5 w-3.5" />
                                Acreditado
                              </span>
                            ) : isEligible ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckInClick(attendee)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-ink-primary bg-white px-3.5 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-ink-primary hover:text-paper disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {isBusy ? 'Confirmando…' : 'Confirmar ingreso'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckInClick(attendee)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB0B0] bg-[#FBEAEA] px-3.5 py-1.5 text-xs font-medium text-[#8A2222] transition hover:bg-[#f5dada] disabled:opacity-50"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                {attendee.tier === 'Restricted'
                                  ? 'Acceso restringido'
                                  : `Debajo de ${TIER_LABELS[minTier]}`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectForReview(attendee.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                              Evaluar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectForReview(attendee.id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-ink-primary/80 bg-white px-4 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
                          >
                            <MessageSquareText className="h-3.5 w-3.5" />
                            Evaluar participación →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: POST-EVENTO / EVALUACIÓN DE PARTICIPACIÓN */}
      {activeTab === 'post_event' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ledger-card-elevated lg:col-span-7 flex flex-col overflow-hidden">
            <div className="border-b border-hairline/70 px-6 py-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-ink-primary" />
                <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                  Análisis y evaluación de asistentes
                </h2>
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                Registrá puntualidad, conducta y aporte para actualizar de forma justa el perfil de
                cada invitado. En eventos reales, estos criterios se informan previamente con
                consentimiento del asistente.{' '}
                {onOpenPrivacy && (
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="font-medium text-ink-primary underline underline-offset-2 hover:text-ink-secondary"
                  >
                    Ver Privacidad y Términos
                  </button>
                )}
              </p>
            </div>

            <form onSubmit={handleRunAudit} className="space-y-5 p-6">
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Invitado a evaluar
                </label>
                <select
                  value={selectedAttendeeId}
                  onChange={(e) => setSelectedAttendeeId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-sm text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                >
                  {attendees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.displayName} ({TIER_LABELS[a.tier]} · {a.trustScore}/100)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Puntualidad', value: punctuality, setter: setPunctuality },
                  { label: 'Conducta', value: conduct, setter: setConduct },
                  { label: 'Aporte', value: contribution, setter: setContribution },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-xl border border-hairline bg-paper p-3">
                    <span className="block text-[11px] font-medium text-ink-secondary">
                      {metric.label}
                    </span>
                    <select
                      value={metric.value}
                      onChange={(e) => metric.setter(Number(e.target.value))}
                      className="mt-1.5 w-full bg-transparent font-mono text-sm font-semibold text-ink-primary focus:outline-none tabular-nums"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-xs text-ink-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={noShowOrDisruption}
                  onChange={(e) => setNoShowOrDisruption(e.target.checked)}
                  className="h-3.5 w-3.5 accent-ink-primary"
                />
                <span>Registrar inasistencia confirmada o problema de convivencia</span>
              </label>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label className="text-xs font-medium text-ink-secondary">
                    Comentarios del organizador
                  </label>
                  <span className="text-[11px] text-ink-muted">Revisión objetiva automática</span>
                </div>
                <textarea
                  rows={4}
                  value={organizerNotes}
                  onChange={(e) => setOrganizerNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper p-3.5 text-xs leading-relaxed text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                  placeholder="Escribí una breve nota objetiva sobre la puntualidad y participación..."
                />
              </div>

              <button
                type="submit"
                disabled={isAuditing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-ink-primary px-5 py-3 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {isAuditing ? 'Analizando evaluación…' : 'Guardar evaluación y actualizar nivel'}
              </button>
            </form>
          </section>

          <div className="lg:col-span-5 space-y-6">
            {selectedAttendee && (
              <section className="ledger-card p-6 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium text-ink-muted">
                      Invitado seleccionado
                    </span>
                    <h3 className="mt-0.5 font-editorial text-lg font-semibold text-ink-primary">
                      {selectedAttendee.displayName}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {selectedAttendee.validatedCheckins} encuentros asistidos
                    </p>
                  </div>
                  <TierBadge tier={selectedAttendee.tier} />
                </div>

                <div className="space-y-1.5 border-t border-hairline/70 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-secondary">Índice de participación</span>
                    <span className="font-mono font-semibold text-ink-primary tabular-nums">
                      {selectedAttendee.trustScore}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${selectedScoreBarColor}`}
                      style={{
                        width: `${Math.min(100, Math.max(0, selectedAttendee.trustScore))}%`,
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('checkin')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition hover:text-ink-primary"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Elegir otro invitado en la lista →
                </button>
              </section>
            )}

            <section className="ledger-card-elevated p-6 space-y-4">
              {latestAudit ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                      <CheckCircle2 className="h-4 w-4" />
                      Evaluación guardada
                    </span>
                    <TierBadge tier={latestAudit.recommendedTier} />
                  </div>

                  <p className="text-sm leading-relaxed text-ink-primary break-words">
                    {latestAudit.summary}
                  </p>

                  {latestAudit.biasFlags.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-[#D9BE7B] bg-[#FBF3DF] p-3.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#7A5410]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Ajustes de equidad aplicados
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5 text-xs leading-relaxed text-[#7A5410]">
                        {latestAudit.biasFlags.map((flag) => (
                          <li key={flag}>{flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <span className="text-xs font-semibold text-ink-primary">
                    Vista previa de la evaluación
                  </span>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Al guardar esta reseña, MeritGate combina la puntualidad, conducta y aporte de{' '}
                    <span className="font-semibold text-ink-primary">
                      {selectedAttendee?.displayName}
                    </span>{' '}
                    con su historial previo, filtra comentarios subjetivos y actualiza su nivel de
                    participación de forma transparente.
                  </p>
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Prominent Bottom Back Button */}
      {activeTab !== 'hub' && (
        <div className="flex items-center justify-center sm:justify-start border-t border-hairline pt-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('hub');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-full border-2 border-ink-primary bg-white px-6 py-3 text-sm font-semibold text-ink-primary shadow-[0_4px_14px_rgba(15,23,42,0.08)] transition hover:bg-ink-primary hover:text-paper"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al Inicio</span>
          </button>
        </div>
      )}
    </div>
  );
}
