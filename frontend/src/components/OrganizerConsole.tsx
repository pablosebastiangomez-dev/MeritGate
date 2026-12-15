import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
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
  const reviewPanelRef = useRef<HTMLElement | null>(null);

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
    setRosterMode('review');
    reviewPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

  return (
    <div className="space-y-7">
      {/* Top Organizer Header & Quota Strip */}
      <section className="ledger-card p-6 sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Step 1 · Event &amp; Gate Policy
              </span>
              <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1C5542]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Organizer
              </span>
              <span className="border border-hairline bg-paper px-2.5 py-0.5 text-[11px] text-ink-secondary">
                {organizer.earlyAdopter ? 'Early Adopter · 5 free events' : 'Standard Cohort · 3 free events'}
              </span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-ink-primary">
              {organizer.name}
            </h1>
            <p className="font-mono text-xs text-ink-muted">
              {formatShortAddress(organizer.walletAddress)} ·{' '}
              {dataSource === 'live_rpc' ? 'Synced from Stellar Testnet' : 'Preview state'}
              {liveEvent
                ? ` · Event #${liveEvent.eventId} (${liveEvent.closed ? 'Closed' : 'Open'})`
                : ''}
            </p>
          </div>

          {/* Quota & Fee Mode Block */}
          <div className="flex flex-col sm:flex-row gap-3.5 lg:items-stretch">
            <div
              className={`border px-4 py-3.5 min-w-[250px] ${
                isFeeActive
                  ? 'border-[#D9BE7B] bg-[#FBF3DF]'
                  : 'border-hairline bg-paper'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-secondary">
                  Free event quota
                </span>
                {isFeeActive ? (
                  <Coins className="h-4 w-4 text-[#7A5410]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#1C5542]" />
                )}
              </div>
              <p className="mt-1.5 font-mono text-sm font-medium text-ink-primary tabular-nums">
                {isFeeActive
                  ? `0 of ${organizer.freeEventsGranted} free events left`
                  : `${organizer.freeEventsRemaining} of ${organizer.freeEventsGranted} free events left`}
              </p>
              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden border border-hairline bg-surface"
                aria-hidden="true"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    isFeeActive ? 'bg-[#B37D1B]' : 'bg-[#2A7A5E]'
                  }`}
                  style={{ width: `${isFeeActive ? 100 : quotaPct}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-secondary">
                {isFeeActive
                  ? `Fee-active · ${organizer.feePerCheckinXlm.toFixed(2)} XLM / validated check-in`
                  : '0.00 XLM check-in fee while free quota remains'}
              </p>
            </div>

            <div className="flex flex-row sm:flex-col gap-2">
              <button
                type="button"
                onClick={onCreateEvent}
                className="flex-1 inline-flex items-center justify-center gap-1.5 border border-ink-primary/80 bg-white px-4 py-2.5 text-xs font-medium text-ink-primary transition hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" />
                {isFeeActive ? 'Create Fee Event' : 'Use 1 Free Event'}
              </button>
              <button
                type="button"
                onClick={onToggleOrganizerCohort}
                className="inline-flex items-center justify-center border border-hairline bg-paper px-3.5 py-2 text-xs text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                Switch 5 → 3 Cohort
              </button>
            </div>
          </div>
        </div>

        {/* Tier Filter & Exclusion Rule Bar */}
        <div className="mt-7 border-t border-hairline pt-5">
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
        </div>
      </section>

      {/* Main Split: Check-In Roster + Post-Event AI Review Panel */}
      <div className="grid grid-cols-1 gap-7 xl:grid-cols-12">
        {/* Check-In Roster */}
        <section className="ledger-card-elevated xl:col-span-7">
          <div className="border-b border-hairline/70 px-6 py-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Step 2 · Attendance &amp; Roster Selection
                </span>
                <h2 className="mt-0.5 font-editorial text-lg font-semibold text-ink-primary">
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
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] px-2 py-0.5 border ${
                  isEventClosed
                    ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                    : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                }`}
              >
                {liveEvent ? `Event #${liveEvent.eventId}` : 'Active Event'} ·{' '}
                {isEventClosed ? 'Closed' : 'Open'}
              </span>
            </div>

            {/* Mode Switcher (Mark Attendance vs Review Attendee) + Search & Quick Filters */}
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
                <div className="relative flex-1 sm:max-w-[260px]">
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
                    { id: 'eligible', label: 'Eligible / Checked-In', count: eligibleOrCheckedCount },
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
                    className={`flex flex-col gap-3 px-6 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isSelectedForReview && rosterMode === 'review'
                        ? 'border-l-2 border-l-ink-primary bg-paper/70'
                        : 'hover:bg-paper/60'
                    }`}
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
                        {formatShortAddress(attendee.walletAddress)} · {attendee.validatedCheckins} verified events
                      </p>
                      <p className={`text-xs ${statusReasonClass}`}>
                        {statusReason}
                      </p>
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
                            {attendee.tier === 'Restricted' ? 'Excluded (Restricted)' : `Below ${minTier}`}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectForReview(attendee.id)}
                          className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[11px] transition ${
                            isSelectedForReview
                              ? 'border-ink-primary bg-muted font-medium text-ink-primary'
                              : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                          }`}
                          title={`Select ${attendee.displayName} in the Post-Event AI Review Auditor`}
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
                          {isSelectedForReview ? 'Selected for Review' : 'Review Attendee'}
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

        {/* Post-Event Review + AI Summary Panel */}
        <section ref={reviewPanelRef} className="ledger-card-elevated xl:col-span-5 flex flex-col">
          <div className="border-b border-hairline/70 px-6 py-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              Step 3 · Post-Event AI Audit
            </span>
            <div className="mt-0.5 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ink-primary" />
              <h2 className="font-editorial text-lg font-semibold text-ink-primary">
                Post-Event AI Review Auditor
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-secondary">
              Deterministic bias checks before anchoring tier and SHA-256 audit hash.
            </p>
          </div>

          <form onSubmit={handleRunAudit} className="space-y-5 p-6">
            <div>
              <label className="block text-xs font-medium text-ink-secondary">
                Attendee
              </label>
              <select
                value={selectedAttendeeId}
                onChange={(e) => setSelectedAttendeeId(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink-primary focus:border-ink-primary focus:outline-none"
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
                rows={3}
                value={organizerNotes}
                onChange={(e) => setOrganizerNotes(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper p-3 text-xs leading-relaxed text-ink-primary focus:border-ink-primary focus:outline-none"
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

          {latestAudit ? (
            <div className="mt-auto border-t border-hairline/80 bg-paper/75 p-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-secondary">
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
            </div>
          ) : (
            <div className="mt-auto border-t border-hairline/80 bg-paper/75 p-6 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-secondary">
                  Audit preview
                </span>
                {selectedAttendee && (
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {selectedAttendee.displayName} · {selectedAttendee.tier} ({selectedAttendee.trustScore}/100)
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Submitting this review runs deterministic anti-bias and prompt-safety checks, computes an updated reputation tier, and anchors a verifiable SHA-256 audit hash on Soroban.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
