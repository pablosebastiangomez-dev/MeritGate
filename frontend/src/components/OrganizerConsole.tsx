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
import { TierBadge } from './TierBadge';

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
  { minTier: 'New', admits: 'Gold, Silver, New', blocks: 'Restricted' },
  { minTier: 'Silver', admits: 'Gold, Silver', blocks: 'New, Restricted' },
  { minTier: 'Gold', admits: 'Gold only', blocks: 'Silver, New, Restricted' },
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
      {/* Subtle architectural dot/hairline grid */}
      <rect x="0.5" y="0.5" width="319" height="219" fill="#F6F5F0" stroke="#DDD8CE" />
      <line x1="80" y1="1" x2="80" y2="219" stroke="#EAE6DC" />
      <line x1="160" y1="1" x2="160" y2="219" stroke="#EAE6DC" />
      <line x1="240" y1="1" x2="240" y2="219" stroke="#EAE6DC" />
      <line x1="1" y1="74" x2="319" y2="74" stroke="#EAE6DC" />
      <line x1="1" y1="148" x2="319" y2="148" stroke="#EAE6DC" />

      {/* Precision concentric calibration rings */}
      <circle cx="222" cy="108" r="68" stroke="#DDD8CE" strokeDasharray="3 4" />
      <circle cx="222" cy="108" r="46" stroke="#D5CFC3" />

      {/* Back ledger card (layered depth) */}
      <rect x="34" y="56" width="154" height="106" fill="#EFECE4" stroke="#DDD8CE" />

      {/* Front verifiable pass card */}
      <rect x="46" y="42" width="162" height="114" fill="#FFFFFF" stroke="#141413" strokeWidth="1.25" />
      <rect x="46" y="42" width="162" height="24" fill="#FAF9F5" stroke="#141413" strokeWidth="1.25" />
      <circle cx="60" cy="54" r="3" fill="#15803D" />
      <rect x="70" y="51" width="54" height="5" fill="#141413" />
      <rect x="172" y="50" width="24" height="7" fill="#FBF3DF" stroke="#D9BE7B" />

      {/* Pass metadata lines & micro trust bar */}
      <rect x="58" y="80" width="88" height="6" fill="#141413" />
      <rect x="58" y="93" width="64" height="4" fill="#B6B0A4" />
      <rect x="58" y="112" width="138" height="6" fill="#EFECE4" />
      <rect x="58" y="112" width="106" height="6" fill="#15803D" />
      <rect x="58" y="130" width="76" height="4" fill="#C9C3B7" />
      <rect x="150" y="128" width="46" height="8" fill="#E8F3EE" stroke="#A7CFC0" />

      {/* Mechanical verification stamp / emerald seal */}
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

      {/* Warm gold accent geometric prism */}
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
    'Arrived on time, shared concise feedback during the Soroban code walk-through, and respected session norms.',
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
      {/* Sub-Navigation Tabs: Welcome / Hub | Check-In | Post-Event */}
      <nav
        aria-label="Organizer workflow tabs"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'hub', label: 'Welcome / Hub', icon: Compass },
              {
                id: 'checkin',
                label: 'Check-In',
                icon: UserCheck,
                badge: `${validatedCount}/${attendees.length}`,
              },
              {
                id: 'post_event',
                label: 'Post-Event',
                icon: Sparkles,
                badge: latestAudit ? 'Audited' : undefined,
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
          {organizer.name} · {liveEvent ? `Event #${liveEvent.eventId}` : currentEventTitle}
        </span>
      </nav>

      {/* TAB 1: WELCOME / HUB VIEW */}
      {activeTab === 'hub' && (
        <div className="space-y-6">
          {/* Editorial Welcome Hero + Geometric Artwork */}
          <section className="ledger-card-elevated p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1C5542]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified Organizer
                  </span>
                  <span className="border border-hairline bg-paper px-2.5 py-0.5 text-[11px] text-ink-secondary">
                    {organizer.earlyAdopter
                      ? 'Early Adopter · 5 free events'
                      : 'Standard Cohort · 3 free events'}
                  </span>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] ${
                      isEventClosed
                        ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                        : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                    }`}
                  >
                    {liveEvent ? `Event #${liveEvent.eventId}` : 'Active Event'} ·{' '}
                    {isEventClosed ? 'Closed' : 'Open'}
                  </span>
                </div>

                <div>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink-primary">
                    {organizer.name}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    Welcome to your Stellar Soroban organizer workspace for{' '}
                    <span className="font-medium text-ink-primary">{currentEventTitle}</span>. Choose{' '}
                    <span className="font-medium text-ink-primary">Check-In</span> to gate attendees at the
                    event desk, or open <span className="font-medium text-ink-primary">Post-Event</span> to
                    run AI-audited reputation updates.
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
                        Free event quota
                      </span>
                      {isFeeActive ? (
                        <Coins className="h-3.5 w-3.5 text-[#7A5410]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                      )}
                    </div>
                    <p className="mt-1 font-mono text-sm font-medium text-ink-primary tabular-nums">
                      {isFeeActive
                        ? `0 of ${organizer.freeEventsGranted} free left`
                        : `${organizer.freeEventsRemaining} of ${organizer.freeEventsGranted} free left`}
                    </p>
                    <div
                      className="mt-2 h-1.5 w-full overflow-hidden bg-muted"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full transition-all duration-300 ${
                          isFeeActive ? 'bg-[#B45309]' : 'bg-[#15803D]'
                        }`}
                        style={{ width: `${isFeeActive ? 100 : quotaPct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-secondary">
                      {isFeeActive
                        ? `Fee-active · ${organizer.feePerCheckinXlm.toFixed(2)} XLM / check-in`
                        : '0.00 XLM check-in fee while free quota remains'}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between gap-2 border border-hairline bg-paper px-4 py-3">
                    <div>
                      <span className="text-[11px] font-medium text-ink-secondary">
                        Event quota actions
                      </span>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {formatShortAddress(organizer.walletAddress)} ·{' '}
                        {dataSource === 'live_rpc' ? 'Live Testnet' : 'Preview'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onCreateEvent}
                        className="inline-flex items-center gap-1.5 border border-ink-primary/80 bg-white px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isFeeActive ? 'Create Fee Event' : 'Use 1 Free Event'}
                      </button>
                      <button
                        type="button"
                        onClick={onToggleOrganizerCohort}
                        className="inline-flex items-center border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                      >
                        5 → 3 Cohort
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Editorial Geometric SVG Artwork */}
              <div className="lg:col-span-5 flex items-center justify-center">
                <EditorialHubArtwork />
              </div>
            </div>
          </section>

          {/* Two Clear Workflow Choice Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Choice 1: Check-In */}
            <section className="ledger-card-elevated flex flex-col justify-between gap-5 p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#15803D]">
                    <MapPin className="h-3.5 w-3.5" />
                    Event Check-In Desk
                  </span>
                  <span className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                    {validatedCount}/{attendees.length} checked in
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Check-In &amp; Tier Gating
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Verify attendees at the door, search or filter the roster, and enforce on-chain
                    Soroban tier thresholds with automatic exclusion of Restricted passes.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-0.5 font-medium text-[#1C5542]">
                    Min: {minTier} · Admits {activeRule.admits}
                  </span>
                  <span className="border border-[#DFB0B0] bg-[#FBEAEA] px-2 py-0.5 font-medium text-[#8A2222]">
                    Blocks {activeRule.blocks}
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
                  Open Check-In Tab
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>

            {/* Choice 2: Post-Event */}
            <section className="ledger-card-elevated flex flex-col justify-between gap-5 p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    <Sparkles className="h-3.5 w-3.5 text-ink-primary" />
                    Post-Event AI Auditor
                  </span>
                  <span className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                    {latestAudit ? 'Latest hash anchored' : 'Ready to audit'}
                  </span>
                </div>

                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                    Post-Event Review &amp; Tier Audit
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Submit structured punctuality, conduct, and contribution reviews through
                    deterministic anti-bias guardrails and commit SHA-256 audit hashes on-chain.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border border-hairline/80 bg-paper px-3 py-2 text-xs">
                  <span className="text-ink-muted">Selected attendee:</span>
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
                  Open Post-Event Tab
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CHECK-IN TAB */}
      {activeTab === 'checkin' && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:bg-white hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </button>
          </div>

          {/* Gating Policy Strip */}
          <section className="ledger-card px-6 py-4">
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-ink-muted">
                  Gating threshold · {currentEventTitle}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 font-medium text-[#1C5542]">
                    Admits: {activeRule.admits}
                  </span>
                  <span className="inline-flex items-center gap-1.5 border border-[#DFB0B0] bg-[#FBEAEA] px-2.5 py-0.5 font-medium text-[#8A2222]">
                    Blocks: {activeRule.blocks}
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
                      Min: {tierOption}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Check-In Roster Card */}
          <section className="ledger-card-elevated">
            <div className="border-b border-hairline/70 px-6 py-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                    Check-In Roster
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Soroban gating admits eligible tiers and blocks Restricted or below-threshold attendees on-chain.
                  </p>
                </div>
                <span className="shrink-0 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary tabular-nums">
                  {validatedCount}/{attendees.length} checked in
                </span>
              </div>

              {/* Explicit Attendance Location & Active Event Context */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-hairline/80 bg-paper px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-ink-primary">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                  <span className="font-medium">Attendance point:</span>
                  <span className="text-ink-secondary">
                    Event Check-In Desk · {currentEventTitle}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] ${
                    isEventClosed
                      ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                      : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                  }`}
                >
                  {liveEvent ? `Event #${liveEvent.eventId}` : 'Active Event'} ·{' '}
                  {isEventClosed ? 'Closed' : 'Open'}
                </span>
              </div>

              {/* Mode Switcher + Search + Quick Filters */}
              <div className="flex flex-col gap-3 pt-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    role="group"
                    aria-label="Roster action mode"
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
                      Mark Attendance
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
                      Review Attendee
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative flex-1 sm:max-w-[280px]">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, tier, or G…"
                      aria-label="Search attendees by name, tier, or wallet address"
                      className="w-full border border-hairline bg-paper py-1.5 pl-8 pr-7 text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:bg-white focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear attendee search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All', count: attendees.length },
                      {
                        id: 'eligible',
                        label: 'Eligible / Checked-In',
                        count: eligibleOrCheckedCount,
                      },
                      { id: 'blocked', label: 'Blocked', count: blockedCount },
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
                <p className="text-sm font-medium text-ink-primary">No attendees in current roster</p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Attendees registered for {currentEventTitle} will appear here for on-chain tier gating.
                </p>
              </div>
            ) : filteredAttendees.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2.5">
                <p className="text-sm font-medium text-ink-primary">
                  No attendees match &ldquo;{searchQuery.trim() || rosterFilter}&rdquo;
                </p>
                <p className="text-xs text-ink-secondary">
                  Try searching by attendee name, tier (Gold, Silver, New, Restricted), or Stellar G… address.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRosterFilter('all');
                  }}
                  className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
                >
                  Clear search &amp; filters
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
                    ? `Admitted · verified on-chain at ${attendee.tier} tier`
                    : isEligible
                      ? `Eligible · ${attendee.tier} meets Min: ${minTier} (${
                          isFeeActive
                            ? `${organizer.feePerCheckinXlm.toFixed(2)} XLM fee`
                            : '0.00 XLM free quota'
                        })`
                      : attendee.tier === 'Restricted'
                        ? 'Blocked · Restricted tier is auto-excluded on-chain'
                        : `Blocked · ${attendee.tier} is below Min: ${minTier} gate`;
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
                            {attendee.validatedCheckins} verified events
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
                                Checked In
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
                                  ? 'Settling…'
                                  : isFeeActive
                                    ? `Validate (${organizer.feePerCheckinXlm.toFixed(2)} XLM)`
                                    : 'Validate (Free)'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckInClick(attendee)}
                                className="inline-flex items-center gap-1.5 border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-1.5 font-mono text-xs text-[#8A2222] transition hover:bg-[#f5dada] disabled:opacity-50"
                                title="Simulates on-chain check-in rejection and records excluded attempt"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                {attendee.tier === 'Restricted'
                                  ? 'Excluded (Restricted)'
                                  : `Below ${minTier}`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectForReview(attendee.id)}
                              className="inline-flex items-center gap-1 border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                              title={`Open Post-Event review for ${attendee.displayName}`}
                            >
                              <MessageSquareText className="h-3 w-3" />
                              Review
                            </button>
                          </>
                        ) : (
                          <>
                            {attendee.checkedInCurrentEvent && (
                              <span className="inline-flex items-center gap-1 border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-1 font-mono text-[10px] text-[#1C5542]">
                                <UserCheck className="h-3 w-3" />
                                Checked In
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
                              Review in Post-Event →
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

      {/* TAB 3: POST-EVENT TAB */}
      {activeTab === 'post_event' && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:bg-white hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: AI Review Form */}
          <section className="ledger-card-elevated lg:col-span-7 flex flex-col">
            <div className="border-b border-hairline/70 px-6 py-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-ink-primary" />
                <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                  Post-Event AI Review Auditor
                </h2>
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                Deterministic anti-bias checks and prompt-safety isolation before anchoring tier and SHA-256 audit hash on Soroban.
              </p>
            </div>

            <form onSubmit={handleRunAudit} className="space-y-5 p-6">
              <div>
                <label className="block text-xs font-medium text-ink-secondary">
                  Attendee to review
                </label>
                <select
                  value={selectedAttendeeId}
                  onChange={(e) => setSelectedAttendeeId(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                >
                  {attendees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.displayName} ({a.tier} · {a.trustScore}/100)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Punctuality', value: punctuality, setter: setPunctuality },
                  { label: 'Conduct', value: conduct, setter: setConduct },
                  { label: 'Contribution', value: contribution, setter: setContribution },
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
                <span>Confirmed no-show or conduct disruption incident</span>
              </label>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label className="text-xs font-medium text-ink-secondary">
                    Organizer notes
                  </label>
                  <span className="text-[11px] text-ink-muted">Sanitized &amp; bias-filtered</span>
                </div>
                <textarea
                  rows={4}
                  value={organizerNotes}
                  onChange={(e) => setOrganizerNotes(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper p-3 text-xs leading-relaxed text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                  placeholder="Objective notes on attendance, punctuality, and community conduct..."
                />
              </div>

              <button
                type="submit"
                disabled={isAuditing}
                className="w-full inline-flex items-center justify-center gap-2 border border-ink-primary bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isAuditing ? 'Auditing & Hashing…' : 'Run AI Audit & Commit Tier'}
              </button>
            </form>
          </section>

          {/* Right: Selected Attendee Snapshot + Audit Preview / Result */}
          <div className="lg:col-span-5 space-y-6">
            {/* Selected Attendee Context Card */}
            {selectedAttendee && (
              <section className="ledger-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                      Selected Attendee
                    </span>
                    <h3 className="mt-0.5 font-editorial text-lg font-semibold text-ink-primary">
                      {selectedAttendee.displayName}
                    </h3>
                    <p className="font-mono text-xs text-ink-muted">
                      {formatShortAddress(selectedAttendee.walletAddress)} ·{' '}
                      {selectedAttendee.validatedCheckins} verified events
                    </p>
                  </div>
                  <TierBadge tier={selectedAttendee.tier} />
                </div>

                <div className="space-y-1.5 border-t border-hairline/70 pt-3">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="text-ink-secondary">Current Trust Index</span>
                    <span className="font-medium text-ink-primary tabular-nums">
                      {selectedAttendee.trustScore}/100
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-muted" aria-hidden="true">
                    <div
                      className={`h-full transition-all duration-300 ${selectedScoreBarColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, selectedAttendee.trustScore))}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('checkin')}
                  className="inline-flex items-center gap-1.5 text-xs text-ink-secondary transition hover:text-ink-primary"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Pick another attendee in Check-In →
                </button>
              </section>
            )}

            {/* Readable Audit Preview / Committed Result */}
            <section className="ledger-card-elevated p-6 space-y-4">
              {latestAudit ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#15803D]">
                      Committed audit result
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
                        Deterministic guardrails triggered
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px] leading-relaxed text-[#7A5410]">
                        {latestAudit.biasFlags.map((flag) => (
                          <li key={flag}>{flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline/80 pt-3 font-mono text-[11px] text-ink-muted">
                    <span>SHA-256 Audit Hash</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAuditHash(latestAudit.auditHash)}
                      title={`Copy ${latestAudit.auditHash}`}
                      className="inline-flex items-center gap-1.5 text-ink-primary transition hover:text-ink-secondary"
                    >
                      <span>{formatShortHash(latestAudit.auditHash)}</span>
                      {copiedHash ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#15803D]">
                          <Check className="h-3 w-3" />
                          Copied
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
                    Audit preview
                  </span>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Submitting this review evaluates objective event metrics through deterministic
                    anti-bias and prompt-safety guardrails, computes an updated reputation tier for{' '}
                    <span className="font-medium text-ink-primary">
                      {selectedAttendee?.displayName}
                    </span>
                    , and anchors a verifiable 32-byte SHA-256 audit hash on Stellar Soroban.
                  </p>
                  <div className="border-t border-hairline/70 pt-3 font-mono text-[11px] text-ink-muted space-y-1">
                    <p>· Emotive &amp; affinity language dampening</p>
                    <p>· Prompt-injection isolation (&lt;untrusted_review&gt;)</p>
                    <p>· Deterministic SHA-256 audit hash commitment</p>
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
