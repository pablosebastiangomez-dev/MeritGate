import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Copy,
  MapPin,
  MessageSquareText,
  Plus,
  Search,
  ShieldCheck,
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
import {
  formatShortAddress,
  formatShortHash,
  type DataSourceMode,
  type OnChainEventRecord,
} from '../lib/sorobanClient';
import { evaluatePostEventReview } from '../lib/reviewAuditor';
import { TIER_LABELS, TierBadge } from './TierBadge';

type OrganizerTab = 'hub' | 'checkin' | 'post_event';

interface OrganizerConsoleProps {
  organizer: OrganizerState;
  attendees: AttendeeProfile[];
  minTier: Exclude<ReputationTier, 'Restricted'>;
  currentEventTitle: string;
  dataSource: DataSourceMode;
  liveEvent: OnChainEventRecord | null;
  onChangeMinTier: (tier: Exclude<ReputationTier, 'Restricted'>) => void;
  onToggleOrganizerCohort: () => void;
  onCreateEvent: () => void;
  onValidateCheckin: (attendee: AttendeeProfile) => Promise<void>;
  onCommitAiAudit: (attendee: AttendeeProfile, result: AiAuditResult) => Promise<void>;
}

const ADMIT_RULES: Array<{
  minTier: Exclude<ReputationTier, 'Restricted'>;
  admits: string;
  blocks: string;
}> = [
  { minTier: 'New', admits: 'Oro, Plata, Nuevo', blocks: 'Restringido' },
  { minTier: 'Silver', admits: 'Oro, Plata', blocks: 'Nuevo, Restringido' },
  { minTier: 'Gold', admits: 'Solo Oro', blocks: 'Plata, Nuevo, Restringido' },
];

function EditorialHubArtwork() {
  return (
    <svg
      viewBox="0 0 320 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-full w-full max-h-[210px] select-none"
    >
      <rect x="0.5" y="0.5" width="319" height="219" fill="#F6F5F0" stroke="#DDD8CE" />
      <line x1="80" y1="1" x2="80" y2="219" stroke="#EAE6DC" />
      <line x1="160" y1="1" x2="160" y2="219" stroke="#EAE6DC" />
      <line x1="240" y1="1" x2="240" y2="219" stroke="#EAE6DC" />
      <line x1="1" y1="74" x2="319" y2="74" stroke="#EAE6DC" />
      <line x1="1" y1="148" x2="319" y2="148" stroke="#EAE6DC" />

      <circle cx="222" cy="108" r="68" stroke="#DDD8CE" strokeDasharray="3 4" />
      <circle cx="222" cy="108" r="46" stroke="#D5CFC3" />

      <rect x="34" y="56" width="154" height="106" fill="#EFECE4" stroke="#DDD8CE" />

      <rect x="46" y="42" width="162" height="114" fill="#FFFFFF" stroke="#141413" strokeWidth="1.25" />
      <rect x="46" y="42" width="162" height="24" fill="#FAF9F5" stroke="#141413" strokeWidth="1.25" />
      <circle cx="60" cy="54" r="3" fill="#15803D" />
      <rect x="70" y="51" width="54" height="5" fill="#141413" />
      <rect x="172" y="50" width="24" height="7" fill="#FBF3DF" stroke="#D9BE7B" />

      <rect x="58" y="80" width="88" height="6" fill="#141413" />
      <rect x="58" y="93" width="64" height="4" fill="#B6B0A4" />
      <rect x="58" y="112" width="138" height="6" fill="#EFECE4" />
      <rect x="58" y="112" width="106" height="6" fill="#15803D" />
      <rect x="58" y="130" width="76" height="4" fill="#C9C3B7" />
      <rect x="150" y="128" width="46" height="8" fill="#E8F3EE" stroke="#A7CFC0" />

      <circle cx="230" cy="120" r="30" fill="#141413" />
      <circle cx="230" cy="120" r="24" fill="#141413" stroke="#F6F5F0" strokeOpacity="0.35" strokeDasharray="2 3" />
      <circle cx="230" cy="120" r="14" fill="#15803D" />
      <path
        d="M224 120L228.2 124.2L236.5 115.8"
        stroke="#F6F5F0"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <polygon points="246,38 272,62 246,74 220,62" fill="#FBF3DF" stroke="#B45309" strokeWidth="1.2" />
      <line x1="246" y1="38" x2="246" y2="74" stroke="#B45309" strokeOpacity="0.5" />
    </svg>
  );
}

export function OrganizerConsole({
  organizer,
  attendees,
  minTier,
  currentEventTitle,
  dataSource,
  liveEvent,
  onChangeMinTier,
  onToggleOrganizerCohort,
  onCreateEvent,
  onValidateCheckin,
  onCommitAiAudit,
}: OrganizerConsoleProps) {
  const [activeTab, setActiveTab] = useState<OrganizerTab>('hub');
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string>(attendees[1]?.id ?? attendees[0].id);
  const [punctuality, setPunctuality] = useState<number>(5);
  const [conduct, setConduct] = useState<number>(4);
  const [contribution, setContribution] = useState<number>(4);
  const [noShowOrDisruption, setNoShowOrDisruption] = useState<boolean>(false);
  const [organizerNotes, setOrganizerNotes] = useState<string>(
    'Llegó a horario, compartió aportes claros durante la revisión técnica de Soroban y respetó las normas de la sesión.',
  );
  const [latestAudit, setLatestAudit] = useState<AiAuditResult | null>(null);
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [busyAttendeeId, setBusyAttendeeId] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'eligible' | 'blocked'>('all');
  const [rosterMode, setRosterMode] = useState<'attendance' | 'review'>('attendance');

  const isFeeActive = organizer.freeEventsRemaining === 0;
  const quotaPct =
    organizer.freeEventsGranted > 0
      ? Math.round((organizer.freeEventsRemaining / organizer.freeEventsGranted) * 100)
      : 0;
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
      TIER_LABELS[attendee.tier].toLowerCase().includes(normalizedQuery) ||
      attendee.walletAddress.toLowerCase().includes(normalizedQuery)
    );
  });

  const handleSelectForReview = (attendeeId: string) => {
    setSelectedAttendeeId(attendeeId);
    setActiveTab('post_event');
  };

  const handleCopyAuditHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Clipboard unavailable
    }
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
    <div className="space-y-6">
      {/* Sub-Navigation Tabs: Inicio / Hub | Check-In | Post-Evento */}
      <nav
        aria-label="Pestañas de trabajo del organizador"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'hub', label: 'Inicio / Hub', icon: Compass },
              {
                id: 'checkin',
                label: 'Check-In',
                icon: UserCheck,
                badge: `${validatedCount}/${attendees.length}`,
              },
              {
                id: 'post_event',
                label: 'Post-Evento',
                icon: Sparkles,
                badge: latestAudit ? 'Auditado' : undefined,
              },
            ] as Array<{
              id: OrganizerTab;
              label: string;
              icon: typeof Compass;
              badge?: string;
            }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs transition ${
                  active
                    ? 'border-ink-primary bg-white font-medium text-ink-primary shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                    : 'border-transparent text-ink-secondary hover:border-hairline hover:bg-surface hover:text-ink-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="border border-hairline bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-muted tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {organizer.name} · {liveEvent ? `Evento #${liveEvent.eventId}` : currentEventTitle}
        </span>
      </nav>

      {/* TAB 1: INICIO / HUB */}
      {activeTab === 'hub' && (
        <div className="space-y-6">
          <section className="ledger-card-elevated p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1C5542]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Organizador Verificado
                  </span>
                  <span className="border border-hairline bg-paper px-2.5 py-0.5 text-[11px] text-ink-secondary">
                    {organizer.earlyAdopter
                      ? 'Pionero · 5 eventos gratis'
                      : 'Cohorte Estándar · 3 eventos gratis'}
                  </span>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] ${
                      isEventClosed
                        ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                        : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                    }`}
                  >
                    {liveEvent ? `Evento #${liveEvent.eventId}` : 'Evento Activo'} ·{' '}
                    {isEventClosed ? 'Cerrado' : 'Abierto'}
                  </span>
                </div>

                <div>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink-primary">
                    {organizer.name}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    Bienvenido a tu espacio de organizador en Stellar Soroban para{' '}
                    <span className="font-medium text-ink-primary">{currentEventTitle}</span>. Elegí{' '}
                    <span className="font-medium text-ink-primary">Check-In</span> para validar ingresos en
                    puerta, o abrí <span className="font-medium text-ink-primary">Post-Evento</span> para
                    ejecutar auditorías de reputación con IA.
                  </p>
                </div>

                {/* Compact Quota & Fee Context Strip */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                  <div
                    className={`border px-4 py-3 ${
                      isFeeActive ? 'border-[#D9BE7B] bg-[#FBF3DF]' : 'border-hairline bg-paper'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-ink-secondary">
                        Cupo de eventos gratuitos
                      </span>
                      {isFeeActive ? (
                        <Coins className="h-3.5 w-3.5 text-[#7A5410]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                      )}
                    </div>
                    <p className="mt-1 font-mono text-sm font-medium text-ink-primary tabular-nums">
                      {isFeeActive
                        ? `0 de ${organizer.freeEventsGranted} gratis restantes`
                        : `${organizer.freeEventsRemaining} de ${organizer.freeEventsGranted} gratis restantes`}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden bg-muted" aria-hidden="true">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isFeeActive ? 'bg-[#B45309]' : 'bg-[#15803D]'
                        }`}
                        style={{ width: `${isFeeActive ? 100 : quotaPct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-secondary">
                      {isFeeActive
                        ? `Comisión activa · ${organizer.feePerCheckinXlm.toFixed(2)} XLM / check-in`
                        : '0.00 XLM por check-in mientras quede cupo gratuito'}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between gap-2 border border-hairline bg-paper px-4 py-3">
                    <div>
                      <span className="text-[11px] font-medium text-ink-secondary">
                        Acciones de cupo
                      </span>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {formatShortAddress(organizer.walletAddress)} ·{' '}
                        {dataSource === 'live_rpc' ? 'Testnet en vivo' : 'Vista previa'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onCreateEvent}
                        className="inline-flex items-center gap-1.5 border border-ink-primary/80 bg-white px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isFeeActive ? 'Crear Evento Pago' : 'Usar 1 Evento Gratis'}
                      </button>
                      <button
                        type="button"
                        onClick={onToggleOrganizerCohort}
                        className="inline-flex items-center border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                      >
                        Cohorte 5 → 3
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex items-center justify-center">
                <EditorialHubArtwork />
              </div>
            </div>
          </section>

          {/* Two Clear Workflow Choice Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="ledger-card-elevated flex flex-col justify-between gap-5 p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#15803D]">
                    <MapPin className="h-3.5 w-3.5" />
                    Mesa de Acreditación
                  </span>
                  <span className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                    {validatedCount}/{attendees.length} acreditados
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Check-In y Control de Acceso
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Validá asistentes en puerta, buscá o filtrá la nómina y aplicá umbrales de
                    reputación on-chain en Soroban con exclusión automática de pases Restringidos.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-0.5 font-medium text-[#1C5542]">
                    Mín: {TIER_LABELS[minTier]} · Admite {activeRule.admits}
                  </span>
                  <span className="border border-[#DFB0B0] bg-[#FBEAEA] px-2 py-0.5 font-medium text-[#8A2222]">
                    Bloquea {activeRule.blocks}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('checkin')}
                className="inline-flex w-full items-center justify-between border border-ink-primary bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary"
              >
                <span className="inline-flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5" />
                  Abrir Pestaña Check-In
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>

            <section className="ledger-card-elevated flex flex-col justify-between gap-5 p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    <Sparkles className="h-3.5 w-3.5 text-ink-primary" />
                    Auditor IA Post-Evento
                  </span>
                  <span className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                    {latestAudit ? 'Último hash anclado' : 'Listo para auditar'}
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Reseña Post-Evento y Auditoría IA
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Cargá puntajes objetivos de puntualidad, conducta y aporte bajo controles
                    deterministas anti-sesgo y anclá hashes SHA-256 verificables on-chain.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border border-hairline/80 bg-paper px-3 py-2 text-xs">
                  <span className="text-ink-muted">Asistente seleccionado:</span>
                  <span className="font-medium text-ink-primary">
                    {selectedAttendee.displayName}
                  </span>
                  <TierBadge tier={selectedAttendee.tier} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('post_event')}
                className="inline-flex w-full items-center justify-between border border-ink-primary/80 bg-white px-4 py-2.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
              >
                <span className="inline-flex items-center gap-2">
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Abrir Pestaña Post-Evento
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CHECK-IN */}
      {activeTab === 'checkin' && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:bg-white hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al Inicio
            </button>
          </div>

          <section className="ledger-card px-6 py-4">
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-ink-muted">
                  Umbral de acceso · {currentEventTitle}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 font-medium text-[#1C5542]">
                    Admite: {activeRule.admits}
                  </span>
                  <span className="inline-flex items-center gap-1.5 border border-[#DFB0B0] bg-[#FBEAEA] px-2.5 py-0.5 font-medium text-[#8A2222]">
                    Bloquea: {activeRule.blocks}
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
                      className={`border px-3.5 py-1.5 text-xs transition ${
                        active
                          ? 'border-ink-primary bg-muted font-medium text-ink-primary'
                          : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                      }`}
                    >
                      Mín: {TIER_LABELS[tierOption]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="ledger-card-elevated">
            <div className="border-b border-hairline/70 px-6 py-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                    Nómina de Check-In
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    El contrato Soroban admite niveles elegibles y bloquea asistentes Restringidos o por debajo del umbral on-chain.
                  </p>
                </div>
                <span className="shrink-0 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary tabular-nums">
                  {validatedCount}/{attendees.length} acreditados
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border border-hairline/80 bg-paper px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-ink-primary">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                  <span className="font-medium">Punto de asistencia:</span>
                  <span className="text-ink-secondary">
                    Mesa de Acreditación · {currentEventTitle}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] ${
                    isEventClosed
                      ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                      : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                  }`}
                >
                  {liveEvent ? `Evento #${liveEvent.eventId}` : 'Evento Activo'} ·{' '}
                  {isEventClosed ? 'Cerrado' : 'Abierto'}
                </span>
              </div>

              <div className="flex flex-col gap-3 pt-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    role="group"
                    aria-label="Modo de acción en nómina"
                    className="inline-flex border border-hairline bg-paper p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setRosterMode('attendance')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs transition ${
                        rosterMode === 'attendance'
                          ? 'bg-white font-medium text-ink-primary shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Marcar Asistencia
                    </button>
                    <button
                      type="button"
                      onClick={() => setRosterMode('review')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs transition ${
                        rosterMode === 'review'
                          ? 'bg-white font-medium text-ink-primary shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      Evaluar Asistente
                    </button>
                  </div>

                  <div className="relative flex-1 sm:max-w-[280px]">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar nombre, nivel o G…"
                      aria-label="Buscar asistentes por nombre, nivel o dirección Stellar"
                      className="w-full border border-hairline bg-paper py-1.5 pl-8 pr-7 text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:bg-white focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda de asistentes"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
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
                        label: 'Elegibles / Acreditados',
                        count: eligibleOrCheckedCount,
                      },
                      { id: 'blocked', label: 'Bloqueados', count: blockedCount },
                    ] as const
                  ).map((pill) => {
                    const active = rosterFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setRosterFilter(pill.id)}
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] transition tabular-nums ${
                          active
                            ? 'border-ink-primary bg-muted font-medium text-ink-primary'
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

            {attendees.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-ink-primary">No hay asistentes en la nómina actual</p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Los asistentes registrados para {currentEventTitle} aparecerán aquí para control de acceso on-chain.
                </p>
              </div>
            ) : filteredAttendees.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2.5">
                <p className="text-sm font-medium text-ink-primary">
                  Ningún asistente coincide con &ldquo;{searchQuery.trim() || rosterFilter}&rdquo;
                </p>
                <p className="text-xs text-ink-secondary">
                  Probá buscando por nombre, nivel (Oro, Plata, Nuevo, Restringido) o dirección Stellar G….
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRosterFilter('all');
                  }}
                  className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
                >
                  Limpiar búsqueda y filtros
                </button>
              </div>
            ) : (
              <div className="divide-y divide-hairline/70">
                {filteredAttendees.map((attendee) => {
                  const isEligible = isAttendeeEligible(attendee);
                  const isBusy = busyAttendeeId === attendee.id;
                  const isSelectedForReview = selectedAttendee?.id === attendee.id;
                  const initials = attendee.displayName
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
                    ? `Admitido · verificado on-chain en nivel ${TIER_LABELS[attendee.tier]}`
                    : isEligible
                      ? `Elegible · ${TIER_LABELS[attendee.tier]} cumple Mín: ${TIER_LABELS[minTier]} (${
                          isFeeActive
                            ? `comisión ${organizer.feePerCheckinXlm.toFixed(2)} XLM`
                            : '0.00 XLM cupo gratuito'
                        })`
                      : attendee.tier === 'Restricted'
                        ? 'Bloqueado · el nivel Restringido se excluye automáticamente on-chain'
                        : `Bloqueado · ${TIER_LABELS[attendee.tier]} está por debajo del umbral Mín: ${TIER_LABELS[minTier]}`;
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
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-hairline/80 bg-paper font-mono text-[11px] font-medium text-ink-secondary"
                        >
                          {initials}
                        </span>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-sm text-ink-primary">
                              {attendee.displayName}
                            </span>
                            <TierBadge tier={attendee.tier} />
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted tabular-nums">
                              <span>IDX {attendee.trustScore}/100</span>
                              <span
                                className="inline-block h-1.5 w-10 overflow-hidden bg-muted"
                                aria-hidden="true"
                              >
                                <span
                                  className={`block h-full transition-all duration-300 ${scoreBarColor}`}
                                  style={{ width: `${clampedScore}%` }}
                                />
                              </span>
                            </span>
                          </div>
                          <p className="font-mono text-xs text-ink-muted">
                            {formatShortAddress(attendee.walletAddress)} ·{' '}
                            {attendee.validatedCheckins} eventos verificados
                          </p>
                          <p className={`text-xs ${statusReasonClass}`}>{statusReason}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {rosterMode === 'attendance' ? (
                          <>
                            {attendee.checkedInCurrentEvent ? (
                              <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-3 py-1.5 font-mono text-xs text-[#1C5542]">
                                <UserCheck className="h-3.5 w-3.5" />
                                Acreditado
                              </span>
                            ) : isEligible ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckInClick(attendee)}
                                className="inline-flex items-center gap-1.5 border border-ink-primary bg-surface px-3 py-1.5 font-mono text-xs text-ink-primary transition hover:bg-ink-primary hover:text-paper disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {isBusy
                                  ? 'Liquidando…'
                                  : isFeeActive
                                    ? `Validar (${organizer.feePerCheckinXlm.toFixed(2)} XLM)`
                                    : 'Validar (Gratis)'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckInClick(attendee)}
                                className="inline-flex items-center gap-1.5 border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-1.5 font-mono text-xs text-[#8A2222] transition hover:bg-[#f5dada] disabled:opacity-50"
                                title="Simula el rechazo on-chain y registra el intento excluido"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                {attendee.tier === 'Restricted'
                                  ? 'Excluido (Restringido)'
                                  : `Debajo de ${TIER_LABELS[minTier]}`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectForReview(attendee.id)}
                              className="inline-flex items-center gap-1 border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                              title={`Abrir evaluación post-evento para ${attendee.displayName}`}
                            >
                              <MessageSquareText className="h-3 w-3" />
                              Evaluar
                            </button>
                          </>
                        ) : (
                          <>
                            {attendee.checkedInCurrentEvent && (
                              <span className="inline-flex items-center gap-1 border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-1 font-mono text-[10px] text-[#1C5542]">
                                <UserCheck className="h-3 w-3" />
                                Acreditado
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectForReview(attendee.id)}
                              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs transition ${
                                isSelectedForReview
                                  ? 'border-ink-primary bg-muted font-medium text-ink-primary'
                                  : 'border-ink-primary/75 bg-white text-ink-primary hover:bg-muted'
                              }`}
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                              Evaluar en Post-Evento →
                            </button>
                          </>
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

      {/* TAB 3: POST-EVENTO */}
      {activeTab === 'post_event' && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:bg-white hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al Inicio
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="ledger-card-elevated lg:col-span-7 flex flex-col">
              <div className="border-b border-hairline/70 px-6 py-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-ink-primary" />
                  <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                    Auditor IA de Reseñas Post-Evento
                  </h2>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  Controles deterministas anti-sesgo y aislamiento de prompts antes de anclar el nivel y el hash SHA-256 en Soroban.
                </p>
              </div>

              <form onSubmit={handleRunAudit} className="space-y-5 p-6">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary">
                    Asistente a evaluar
                  </label>
                  <select
                    value={selectedAttendeeId}
                    onChange={(e) => setSelectedAttendeeId(e.target.value)}
                    className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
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
                    <div key={metric.label} className="border border-hairline bg-paper p-3">
                      <span className="block text-[11px] font-medium text-ink-secondary">
                        {metric.label}
                      </span>
                      <select
                        value={metric.value}
                        onChange={(e) => metric.setter(Number(e.target.value))}
                        className="mt-1.5 w-full bg-transparent font-mono text-sm font-medium text-ink-primary focus:outline-none tabular-nums"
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

                <label className="flex items-center gap-2.5 border border-hairline bg-paper px-3.5 py-2.5 text-xs text-ink-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noShowOrDisruption}
                    onChange={(e) => setNoShowOrDisruption(e.target.checked)}
                    className="h-3.5 w-3.5 accent-ink-primary"
                  />
                  <span>Inasistencia confirmada o incidente de conducta</span>
                </label>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="text-xs font-medium text-ink-secondary">
                      Notas del organizador
                    </label>
                    <span className="text-[11px] text-ink-muted">Saneado y filtrado contra sesgos</span>
                  </div>
                  <textarea
                    rows={4}
                    value={organizerNotes}
                    onChange={(e) => setOrganizerNotes(e.target.value)}
                    className="mt-1.5 w-full border border-hairline bg-paper p-3 text-xs leading-relaxed text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                    placeholder="Notas objetivas sobre asistencia, puntualidad y participación en comunidad..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAuditing}
                  className="w-full inline-flex items-center justify-center gap-2 border border-ink-primary bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isAuditing ? 'Auditando y generando hash…' : 'Ejecutar Auditoría IA y Confirmar Nivel'}
                </button>
              </form>
            </section>

            <div className="lg:col-span-5 space-y-6">
              {selectedAttendee && (
                <section className="ledger-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                        Asistente Seleccionado
                      </span>
                      <h3 className="mt-0.5 font-editorial text-lg font-semibold text-ink-primary">
                        {selectedAttendee.displayName}
                      </h3>
                      <p className="font-mono text-xs text-ink-muted">
                        {formatShortAddress(selectedAttendee.walletAddress)} ·{' '}
                        {selectedAttendee.validatedCheckins} eventos verificados
                      </p>
                    </div>
                    <TierBadge tier={selectedAttendee.tier} />
                  </div>

                  <div className="space-y-1.5 border-t border-hairline/70 pt-3">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-ink-secondary">Índice de Confianza Actual</span>
                      <span className="font-medium text-ink-primary tabular-nums">
                        {selectedAttendee.trustScore}/100
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-muted" aria-hidden="true">
                      <div
                        className={`h-full transition-all duration-300 ${selectedScoreBarColor}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, selectedAttendee.trustScore))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('checkin')}
                    className="inline-flex items-center gap-1.5 text-xs text-ink-secondary transition hover:text-ink-primary"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Elegir otro asistente en Check-In →
                  </button>
                </section>
              )}

              <section className="ledger-card-elevated p-6 space-y-4">
                {latestAudit ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#15803D]">
                        Resultado de auditoría confirmado
                      </span>
                      <TierBadge tier={latestAudit.recommendedTier} />
                    </div>

                    <p className="text-xs leading-relaxed text-ink-primary break-words">
                      {latestAudit.summary}
                    </p>

                    {latestAudit.biasFlags.length > 0 && (
                      <div className="space-y-1.5 border border-[#D9BE7B] bg-[#FBF3DF] p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#7A5410]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          Controles deterministas activados
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-[11px] leading-relaxed text-[#7A5410]">
                          {latestAudit.biasFlags.map((flag) => (
                            <li key={flag}>{flag}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline/80 pt-3 font-mono text-[11px] text-ink-muted">
                      <span>Hash de Auditoría SHA-256</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyAuditHash(latestAudit.auditHash)}
                        title={`Copiar ${latestAudit.auditHash}`}
                        className="inline-flex items-center gap-1.5 text-ink-primary transition hover:text-ink-secondary"
                      >
                        <span>{formatShortHash(latestAudit.auditHash)}</span>
                        {copiedHash ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-[#15803D]">
                            <Check className="h-3 w-3" />
                            Copiado
                          </span>
                        ) : (
                          <Copy className="h-3 w-3 text-ink-muted" />
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-secondary">
                      Vista previa de auditoría
                    </span>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Al enviar esta reseña se evalúan métricas objetivas mediante controles
                      deterministas anti-sesgo y seguridad de prompts, se calcula el nivel
                      actualizado para{' '}
                      <span className="font-medium text-ink-primary">
                        {selectedAttendee?.displayName}
                      </span>
                      , y se ancla un hash verificable SHA-256 de 32 bytes en Stellar Soroban.
                    </p>
                    <div className="border-t border-hairline/70 pt-3 font-mono text-[11px] text-ink-muted space-y-1">
                      <p>· Atenuación de lenguaje emotivo o de afinidad</p>
                      <p>· Aislamiento contra inyección de prompts (&lt;untrusted_review&gt;)</p>
                      <p>· Compromiso determinista de hash SHA-256</p>
                    </div>
                  </>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
