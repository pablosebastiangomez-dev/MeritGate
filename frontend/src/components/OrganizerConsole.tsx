import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Lock,
  MapPin,
  MessageSquareText,
  Plus,
  QrCode,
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
  UpcomingEvent,
} from '../types/meritgate';
import type { CreateEventInput } from '../data/events';
import { TIER_RANK } from '../types/meritgate';
import type { OnChainEventRecord } from '../lib/sorobanClient';
import { evaluatePostEventReview } from '../lib/reviewAuditor';
import { OrganizerEventCreator } from './OrganizerEventCreator';
import { OrganizerQrScannerModal } from './OrganizerQrScannerModal';
import { TIER_LABELS, TierBadge } from './TierBadge';

type OrganizerTab = 'hub' | 'checkin' | 'create_event' | 'post_event';

interface OrganizerConsoleProps {
  organizer: OrganizerState;
  attendees: AttendeeProfile[];
  publishedEvents: UpcomingEvent[];
  minTier: Exclude<ReputationTier, 'Restricted'>;
  currentEventTitle: string;
  liveEvent: OnChainEventRecord | null;
  checkInJumpSignal?: number;
  onChangeMinTier: (tier: Exclude<ReputationTier, 'Restricted'>) => void;
  onToggleOrganizerCohort: () => void;
  onCreateEvent: () => void;
  onPublishEvent: (input: CreateEventInput) => UpcomingEvent;
  onRemoveEvent: (eventId: string) => void;
  onPreviewInAttendeeExplorer: () => void;
  onValidateCheckin: (attendee: AttendeeProfile) => Promise<void>;
  onCommitAiAudit: (attendee: AttendeeProfile, result: AiAuditResult) => Promise<void>;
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
  minTier: Exclude<ReputationTier, 'Restricted'>;
  isEventClosed: boolean;
}

function MeridianEventPoster({
  attendees,
  validatedCount,
  minTier,
  isEventClosed,
}: MeridianEventPosterProps) {
  const total = attendees.length;
  const attendancePct = total > 0 ? Math.round((validatedCount / total) * 100) : 0;
  const readyCount = attendees.filter(
    (a) =>
      !a.checkedInCurrentEvent &&
      a.tier !== 'Restricted' &&
      TIER_RANK[a.tier] >= TIER_RANK[minTier],
  ).length;
  const pendingCount = Math.max(0, total - validatedCount - readyCount);

  // Compact donut geometry (r = 21, circumference ~= 131.95)
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const validatedLen = total > 0 ? (validatedCount / total) * circumference : 0;
  const readyLen = total > 0 ? (readyCount / total) * circumference : 0;
  const pendingLen = total > 0 ? (pendingCount / total) * circumference : 0;

  const featured = attendees.slice(0, 2);

  return (
    <div className="relative overflow-hidden rounded-[16px] border border-brand-gold bg-surface p-6 shadow-[0_8px_24px_rgba(17,24,39,0.055)]">
      {/* Meridian Lisbon-inspired curved golden (#c9a227) geometric track lines */}
      <svg
        viewBox="0 0 420 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      >
        <defs>
          <linearGradient id="meridianGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c9a227" stopOpacity="0.3" />
            <stop offset="55%" stopColor="#c9a227" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#111827" stopOpacity="0.08" />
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
          stroke="#c9a227"
          strokeOpacity="0.3"
          strokeWidth="2"
        />
        <path
          d="M-10 350 C 145 310, 225 180, 370 130 C 408 116, 438 110, 465 104"
          stroke="#c9a227"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="4 6"
        />
        <circle cx="358" cy="54" r="48" stroke="#c9a227" strokeOpacity="0.28" strokeWidth="1.5" />
        <circle cx="358" cy="54" r="28" fill="#f8f0d4" />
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

        {/* Live Attendance Progress Card with Compact SVG Donut */}
        <div className="rounded-2xl border border-hairline/90 bg-paper/90 p-4 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <div className="relative h-14 w-14 shrink-0">
              <svg
                viewBox="0 0 56 56"
                width="56"
                height="56"
                role="img"
                aria-label={`Acreditación en vivo: ${attendancePct}% (${validatedCount} acreditados, ${readyCount} listos, ${pendingCount} pendientes)`}
                className="h-14 w-14 -rotate-90"
              >
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="none"
                  stroke="#e4dfcf"
                  strokeWidth="6"
                />
                {pendingLen > 0 && (
                  <circle
                    cx="28"
                    cy="28"
                    r={radius}
                    fill="none"
                    stroke="#9ca3af"
                    strokeWidth="6"
                    strokeDasharray={`${pendingLen} ${circumference}`}
                    strokeDashoffset={-(validatedLen + readyLen)}
                  >
                    <title>{`Pendiente: ${pendingCount}`}</title>
                  </circle>
                )}
                {readyLen > 0 && (
                  <circle
                    cx="28"
                    cy="28"
                    r={radius}
                    fill="none"
                    stroke="#c9a227"
                    strokeWidth="6"
                    strokeDasharray={`${readyLen} ${circumference}`}
                    strokeDashoffset={-validatedLen}
                  >
                    <title>{`Listo: ${readyCount}`}</title>
                  </circle>
                )}
                {validatedLen > 0 && (
                  <circle
                    cx="28"
                    cy="28"
                    r={radius}
                    fill="none"
                    stroke="#2f7d4f"
                    strokeWidth="6"
                    strokeDasharray={`${validatedLen} ${circumference}`}
                    strokeDashoffset={0}
                  >
                    <title>{`Acreditado: ${validatedCount}`}</title>
                  </circle>
                )}
              </svg>
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-ink-primary tabular-nums">
                {attendancePct}%
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-ink-secondary">
                  Asistencia en tiempo real
                </span>
                <span className="font-mono text-xs font-semibold text-ink-primary tabular-nums">
                  {validatedCount} / {attendees.length} acreditados
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-ink-secondary">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-[#2f7d4f]" />
                  <span>Acreditado</span>
                  <strong className="font-mono text-ink-primary">{validatedCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-[#c9a227]" />
                  <span>Listo</span>
                  <strong className="font-mono text-ink-primary">{readyCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-[#9ca3af]" />
                  <span>Pendiente</span>
                  <strong className="font-mono text-ink-primary">{pendingCount}</strong>
                </span>
              </div>
            </div>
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

        {/* Quick Link from Poster to Roster */}
        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3 shrink-0" />
            <span>Datos de demo pseudonimizados</span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-secondary">
            En tiempo real
          </span>
        </div>
      </div>
    </div>
  );
}

export function OrganizerConsole({
  organizer,
  attendees,
  publishedEvents,
  minTier,
  currentEventTitle,
  liveEvent,
  checkInJumpSignal = 0,
  onChangeMinTier,
  onPublishEvent,
  onRemoveEvent,
  onPreviewInAttendeeExplorer,
  onValidateCheckin,
  onCommitAiAudit,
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
  const [qrScannerOpen, setQrScannerOpen] = useState<boolean>(false);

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

  // Tier distribution for stacked bar inside "Regla de acceso activa"
  const tierDistribution: Array<{
    tier: ReputationTier;
    label: string;
    count: number;
    enabled: boolean;
    fillHex: string;
  }> = (
    [
      { tier: 'Gold', label: 'Oro', fillHex: '#c9a227' },
      { tier: 'Silver', label: 'Plata', fillHex: '#111827' },
      { tier: 'New', label: 'Nuevo', fillHex: '#2f7d4f' },
      { tier: 'Restricted', label: 'Restringido', fillHex: '#9ca3af' },
    ] as const
  ).map((item) => ({
    ...item,
    count: attendees.filter((a) => a.tier === item.tier).length,
    enabled: item.tier !== 'Restricted' && TIER_RANK[item.tier] >= TIER_RANK[minTier],
  }));

  const enabledByRuleCount = tierDistribution
    .filter((t) => t.enabled)
    .reduce((sum, t) => sum + t.count, 0);

  // Recent attendance pace series (historical + live active event)
  const attendancePaceSeries = (() => {
    const historyCounts = new Map<string, { label: string; fullTitle: string; validated: number; date: string }>();
    for (const attendee of attendees) {
      for (const h of attendee.eventHistory) {
        if (h.outcome !== 'Validated') continue;
        const key = `${h.date}|${h.eventTitle}`;
        const prev = historyCounts.get(key);
        if (prev) {
          prev.validated += 1;
        } else {
          const shortLabel = h.date.slice(5);
          historyCounts.set(key, {
            label: shortLabel,
            fullTitle: h.eventTitle,
            validated: 1,
            date: h.date,
          });
        }
      }
    }

    const fromHistory = Array.from(historyCounts.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-4);

    const baselineSeries =
      fromHistory.length >= 3
        ? fromHistory.map((item) => ({
            label: item.label,
            title: `${item.fullTitle} (${item.date})`,
            count: item.validated,
            isCurrent: false,
          }))
        : [
            { label: 'Ed. #8', title: 'Encuentro #8 · Palermo', count: 3, isCurrent: false },
            { label: 'Ed. #9', title: 'Encuentro #9 · Recoleta', count: 4, isCurrent: false },
            { label: 'Ed. #10', title: 'Encuentro #10 · Belgrano', count: 3, isCurrent: false },
            { label: 'Ed. #11', title: 'Encuentro #11 · San Telmo', count: 4, isCurrent: false },
          ];

    return [
      ...baselineSeries,
      {
        label: 'Hoy',
        title: `${currentEventTitle} (en vivo)`,
        count: validatedCount,
        isCurrent: true,
      },
    ];
  })();

  const paceMaxCount = Math.max(
    attendees.length,
    ...attendancePaceSeries.map((d) => d.count),
    1,
  );
  const paceAvg =
    attendancePaceSeries.length > 0
      ? (
          attendancePaceSeries.reduce((sum, d) => sum + d.count, 0) /
          attendancePaceSeries.length
        ).toFixed(1)
      : '0.0';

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
          <div className="inline-flex rounded-full border border-hairline bg-muted p-1">
              {(
                [
                  { id: 'hub', label: 'Inicio', icon: Compass },
                  { id: 'checkin', label: 'Check-In', icon: UserCheck },
                  { id: 'create_event', label: 'Crear evento', icon: Plus },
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
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-ink-primary text-white'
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

      {/* TAB 1: EDITORIAL ORGANIZER DASHBOARD (CLEAN 2-TIER LAYOUT) */}
      {activeTab === 'hub' && (
        <div className="space-y-8">
          {/* Tier 1: Balanced 2-Column Hero (Actionable Left + Live Event Poster Right) */}
          <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center pt-1">
            {/* Left Column — Breathing Room, Clear Focal Hierarchy */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
                <span className="h-2 w-2 rounded-full bg-brand-gold" />
                <span>Meridian Builders · BA · Panel de Organizador</span>
              </div>

              <h1 className="mg-dashboard-h1">
                Gestioná tu evento y{' '}
                <span className="font-accent italic font-normal text-brand-gold underline decoration-brand-gold decoration-2 underline-offset-[6px]">
                  acreditaciones en puerta.
                </span>
              </h1>

              <p className="max-w-[46ch] text-[17px] leading-[1.55] text-ink-secondary">
                Validá ingresos en tiempo real, definí la regla de acceso y registrá evaluaciones de
                participación al cierre del encuentro.
              </p>

              {/* Single Primary CTA + Secondary Action */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('checkin')}
                  className="inline-flex h-[48px] items-center gap-2 rounded-full bg-ink-primary px-6 text-sm font-bold text-white transition hover:bg-brand-navy-hover"
                >
                  <UserCheck className="h-4 w-4 text-brand-gold" />
                  <span>Abrir control de ingreso</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('post_event')}
                  className="inline-flex h-[48px] items-center gap-2 rounded-full border border-ink-primary bg-surface px-5 text-sm font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-white"
                >
                  <MessageSquareText className="h-4 w-4" />
                  <span>Evaluar participación</span>
                </button>
              </div>
            </div>

            {/* Right Column — Live Event Visual Card */}
            <div className="lg:col-span-6">
              <MeridianEventPoster
                attendees={attendees}
                validatedCount={validatedCount}
                minTier={minTier}
                isEventClosed={isEventClosed}
              />
            </div>
          </section>

          {/* Tier 2: 3 Actionable Operational Modules (Zero Duplication) */}
          <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Module 1: Event Quota + Create Action */}
            <div className="ledger-card-elevated flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Cupo de eventos
                  </span>
                  <CheckCircle2
                    className={`h-4 w-4 ${isFeeActive ? 'text-[#B45309]' : 'text-[#15803D]'}`}
                  />
                </div>
                <p className="font-editorial text-2xl font-bold text-ink-primary tabular-nums">
                  {organizer.freeEventsRemaining} de {organizer.freeEventsGranted}{' '}
                  <span className="text-sm font-medium text-ink-secondary">disponibles</span>
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isFeeActive ? 'bg-[#B45309]' : 'bg-[#15803D]'
                    }`}
                    style={{
                      width: `${
                        organizer.freeEventsGranted > 0
                          ? Math.round(
                              (organizer.freeEventsRemaining / organizer.freeEventsGranted) * 100,
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-xs text-ink-secondary">
                  {isFeeActive
                    ? 'Tarifa estándar por acreditación activa.'
                    : 'Plan inicial activo sin costo por acreditación.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('create_event');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 py-2 text-xs font-medium text-ink-primary transition hover:border-ink-primary hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Crear evento
              </button>
            </div>

            {/* Module 2: Live Access Gate Policy Control + Tier Distribution Stacked Bar */}
            <div className="ledger-card-elevated flex flex-col justify-between gap-4 p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Regla de acceso activa
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#2f7d4f] tabular-nums">
                    {enabledByRuleCount}/{attendees.length} habilitados
                  </span>
                </div>
                <p className="font-editorial text-2xl font-bold text-ink-primary">
                  Mínimo: {TIER_LABELS[minTier]}
                </p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Admite <strong className="text-ink-primary">{activeRule.admits}</strong>. Sin
                  acceso para {activeRule.blocks}.
                </p>

                {/* Fine Stacked Bar by Reputation Tier */}
                <div className="space-y-2 pt-0.5">
                  <div
                    role="img"
                    aria-label={`Distribución por nivel: ${tierDistribution
                      .map((t) => `${t.label} ${t.count} (${t.enabled ? 'habilitado' : 'excluido'})`)
                      .join(', ')}`}
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted p-0.5 gap-0.5"
                  >
                    {tierDistribution.map((segment) => {
                      if (segment.count === 0) return null;
                      const widthPct =
                        attendees.length > 0 ? (segment.count / attendees.length) * 100 : 0;
                      return (
                        <div
                          key={segment.tier}
                          title={`${segment.label}: ${segment.count} (${
                            segment.enabled ? 'Habilitado' : 'Sin acceso'
                          })`}
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${widthPct}%`,
                            backgroundColor: segment.enabled ? segment.fillHex : '#d6d1c2',
                            opacity: segment.enabled ? 1 : 0.6,
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
                    {tierDistribution.map((segment) => (
                      <span
                        key={segment.tier}
                        className={`inline-flex items-center gap-1 tabular-nums ${
                          segment.enabled
                            ? 'font-semibold text-ink-primary'
                            : 'text-ink-muted line-through decoration-ink-muted/60'
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: segment.enabled ? segment.fillHex : '#c4bfb0',
                          }}
                        />
                        <span>{segment.label}</span>
                        <span className="font-mono">{segment.count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['New', 'Silver', 'Gold'] as const).map((tierOption) => {
                  const active = minTier === tierOption;
                  return (
                    <button
                      key={tierOption}
                      type="button"
                      onClick={() => onChangeMinTier(tierOption)}
                      className={`flex-1 rounded-full border px-2.5 py-1.5 text-xs transition ${
                        active
                          ? 'border-ink-primary bg-ink-primary font-semibold text-white'
                          : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                      }`}
                    >
                      {TIER_LABELS[tierOption]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Module 3: Post-Event Evaluation Status */}
            <div className="ledger-card-elevated flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Evaluación post-evento
                  </span>
                  <Sparkles className="h-4 w-4 text-[#C89D3C]" />
                </div>
                <p className="font-editorial text-2xl font-bold text-ink-primary">
                  {latestAudit ? 'Evaluación guardada' : 'Listo para evaluar'}
                </p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Registrá puntualidad, conducta y aporte bajo criterios objetivos con consentimiento previo.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('post_event')}
                className="inline-flex w-full items-center justify-between rounded-full border border-hairline bg-paper px-4 py-2 text-xs font-medium text-ink-primary transition hover:border-ink-primary hover:bg-white"
              >
                <span>Ir a evaluación</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* Tier 3: Compact Accessible Attendance Pace Bar Chart ("Ritmo de asistencia") */}
          <section
            aria-label="Ritmo de asistencia"
            className="ledger-card-elevated px-6 py-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                  Historial reciente de acreditaciones
                </span>
                <h2 className="mt-0.5 font-editorial text-lg font-bold text-ink-primary">
                  Ritmo de asistencia
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="inline-flex items-center gap-1.5 text-ink-secondary tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-ink-primary" />
                  <span>Anteriores</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-ink-secondary tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-[#2f7d4f]" />
                  <span>Evento actual</span>
                </div>
                <span className="rounded-full border border-hairline bg-paper px-3 py-1 font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
                  Promedio: {paceAvg} / encuentro
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 560 148"
                role="img"
                aria-label={`Ritmo de asistencia reciente: ${attendancePaceSeries
                  .map((d) => `${d.title}: ${d.count} acreditados`)
                  .join('; ')}`}
                className="h-[148px] w-full min-w-[360px]"
              >
                {/* Horizontal editorial gridlines */}
                {[0, 0.5, 1].map((ratio) => {
                  const y = 112 - ratio * 84;
                  const tickVal = Math.round(ratio * paceMaxCount);
                  return (
                    <g key={ratio}>
                      <line
                        x1="34"
                        y1={y}
                        x2="544"
                        y2={y}
                        stroke="#e4dfcf"
                        strokeWidth="1"
                        strokeDasharray={ratio === 0 ? undefined : '3 4'}
                      />
                      <text
                        x="26"
                        y={y + 4}
                        textAnchor="end"
                        fill="#6b7280"
                        fontFamily="'JetBrains Mono', ui-monospace, monospace"
                        fontSize="10"
                      >
                        {tickVal}
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {attendancePaceSeries.map((bar, idx) => {
                  const slotWidth = 500 / attendancePaceSeries.length;
                  const barWidth = Math.min(48, slotWidth * 0.46);
                  const centerX = 40 + slotWidth * idx + slotWidth / 2;
                  const x = centerX - barWidth / 2;
                  const barHeight = Math.max(
                    bar.count > 0 ? 10 : 3,
                    Math.round((bar.count / paceMaxCount) * 84),
                  );
                  const y = 112 - barHeight;

                  return (
                    <g key={`${bar.label}-${idx}`}>
                      <title>{`${bar.title}: ${bar.count} acreditados`}</title>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx="6"
                        fill={bar.isCurrent ? '#2f7d4f' : '#111827'}
                        stroke={bar.isCurrent ? '#c9a227' : 'none'}
                        strokeWidth={bar.isCurrent ? '1.5' : '0'}
                      />
                      <text
                        x={centerX}
                        y={y - 6}
                        textAnchor="middle"
                        fill={bar.isCurrent ? '#2f7d4f' : '#111827'}
                        fontFamily="'JetBrains Mono', ui-monospace, monospace"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {bar.count}
                      </text>
                      <text
                        x={centerX}
                        y="132"
                        textAnchor="middle"
                        fill={bar.isCurrent ? '#111827' : '#4b5563'}
                        fontFamily="'Inter', system-ui, sans-serif"
                        fontSize="11"
                        fontWeight={bar.isCurrent ? '600' : '400'}
                      >
                        {bar.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>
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
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrScannerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-4 py-1.5 text-xs font-medium text-paper shadow-[0_3px_10px_rgba(17,24,39,0.12)] transition hover:bg-ink-secondary"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Escanear QR</span>
                  </button>
                  <span className="shrink-0 rounded-full border border-hairline bg-paper px-3 py-1 font-mono text-xs text-ink-secondary tabular-nums">
                    {validatedCount}/{attendees.length} acreditados
                  </span>
                </div>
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

      {/* TAB 3: CREAR EVENTO */}
      {activeTab === 'create_event' && (
        <OrganizerEventCreator
          organizerName={organizer.name}
          events={publishedEvents}
          freeEventsRemaining={organizer.freeEventsRemaining}
          freeEventsGranted={organizer.freeEventsGranted}
          onPublishEvent={onPublishEvent}
          onRemoveEvent={onRemoveEvent}
          onBackToHub={() => {
            setActiveTab('hub');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onPreviewInAttendeeExplorer={onPreviewInAttendeeExplorer}
        />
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
      <OrganizerQrScannerModal
        open={qrScannerOpen}
        attendees={attendees}
        minTier={minTier}
        currentEventTitle={currentEventTitle}
        isEventClosed={isEventClosed}
        onValidateCheckin={onValidateCheckin}
        onClose={() => setQrScannerOpen(false)}
      />
    </div>
  );
}
