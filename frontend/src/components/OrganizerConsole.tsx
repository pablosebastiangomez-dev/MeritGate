import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Plus,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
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
  label: string;
}> = [
  { minTier: 'New', label: 'Admit Gold · Silver · New · Exclude Restricted' },
  { minTier: 'Silver', label: 'Admit Gold · Silver · Exclude New & Restricted' },
  { minTier: 'Gold', label: 'Admit Gold Only · Exclude Silver, New & Restricted' },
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

  const isFeeActive = organizer.freeEventsRemaining === 0;
  const quotaPct =
    organizer.freeEventsGranted > 0
      ? Math.round((organizer.freeEventsRemaining / organizer.freeEventsGranted) * 100)
      : 0;
  const selectedAttendee = attendees.find((a) => a.id === selectedAttendeeId) ?? attendees[0];
  const validatedCount = attendees.filter((a) => a.checkedInCurrentEvent).length;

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
    <div className="space-y-6">
      {/* Top Organizer Header & Quota Strip */}
      <section className="ledger-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#1C5542]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Organizer
              </span>
              <span className="border border-hairline bg-paper px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-secondary">
                {organizer.earlyAdopter ? 'Early Adopter · 5 Free' : 'Standard Cohort · 3 Free'}
              </span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-ink-primary">
              {organizer.name}
            </h1>
            <p className="font-mono text-xs text-ink-muted">
              WALLET {formatShortAddress(organizer.walletAddress)} ·{' '}
              {dataSource === 'live_rpc' ? 'SYNCED FROM STELLAR TESTNET' : 'PREVIEW STATE'}
              {liveEvent
                ? ` · ON-CHAIN EVENT #${liveEvent.eventId} (${liveEvent.closed ? 'CLOSED' : 'OPEN'})`
                : ''}
            </p>
          </div>

          {/* Quota & Fee Mode Block */}
          <div className="flex flex-col sm:flex-row gap-3 lg:items-stretch">
            <div
              className={`border px-4 py-3 min-w-[240px] ${
                isFeeActive
                  ? 'border-[#D9BE7B] bg-[#FBF3DF]'
                  : 'border-hairline bg-paper'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                  Event Quota Status
                </span>
                {isFeeActive ? (
                  <Coins className="h-3.5 w-3.5 text-[#7A5410]" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1C5542]" />
                )}
              </div>
              <p className="mt-1 font-mono text-sm font-medium text-ink-primary tabular-nums">
                {isFeeActive
                  ? `0 of ${organizer.freeEventsGranted} free events left`
                  : `${organizer.freeEventsRemaining} of ${organizer.freeEventsGranted} free events left`}
              </p>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden border border-hairline bg-surface"
                aria-hidden="true"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    isFeeActive ? 'bg-[#B37D1B]' : 'bg-[#2A7A5E]'
                  }`}
                  style={{ width: `${isFeeActive ? 100 : quotaPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-secondary">
                {isFeeActive
                  ? `Fee-active mode · ${organizer.feePerCheckinXlm.toFixed(2)} XLM / validated check-in`
                  : '0.00 XLM check-in fee while free quota > 0'}
              </p>
            </div>

            <div className="flex flex-row sm:flex-col gap-2">
              <button
                type="button"
                onClick={onCreateEvent}
                className="flex-1 inline-flex items-center justify-center gap-1.5 border border-ink-primary bg-ink-primary px-4 py-2 font-mono text-xs uppercase tracking-[0.06em] text-paper transition hover:bg-ink-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                {isFeeActive ? 'Create Fee Event' : 'Use 1 Free Event'}
              </button>
              <button
                type="button"
                onClick={onToggleOrganizerCohort}
                className="inline-flex items-center justify-center border border-hairline bg-surface px-3 py-1.5 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                Switch 5 → 3 Cohort
              </button>
            </div>
          </div>
        </div>

        {/* Tier Filter & Exclusion Rule Bar */}
        <div className="mt-6 border-t border-hairline pt-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                Active Event Gating Policy · {currentEventTitle}
              </span>
              <p className="mt-0.5 text-sm font-medium text-ink-primary">
                {ADMIT_RULES.find((r) => r.minTier === minTier)?.label}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['New', 'Silver', 'Gold'] as const).map((tierOption) => {
                const active = minTier === tierOption;
                return (
                  <button
                    key={tierOption}
                    type="button"
                    onClick={() => onChangeMinTier(tierOption)}
                    className={`border px-3 py-1.5 font-mono text-xs transition ${
                      active
                        ? 'border-ink-primary bg-ink-primary text-paper'
                        : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary'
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
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Check-In Roster */}
        <section className="ledger-card xl:col-span-7">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <div>
              <h2 className="font-editorial text-xl font-medium">Check-In Roster</h2>
              <p className="text-xs text-ink-secondary">
                Soroban gating rejects Restricted and below-threshold attendees on-chain.
              </p>
            </div>
            <span className="border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary tabular-nums">
              {validatedCount}/{attendees.length} VALIDATED
            </span>
          </div>

          {attendees.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink-primary">No attendees in current roster</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Attendees registered for {currentEventTitle} will appear here for on-chain tier gating.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {attendees.map((attendee) => {
                const isEligible =
                  attendee.tier !== 'Restricted' &&
                  TIER_RANK[attendee.tier] >= TIER_RANK[minTier];
                const isBusy = busyAttendeeId === attendee.id;

                return (
                  <div
                    key={attendee.id}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-paper/60 sm:flex-row sm:items-center sm:justify-between"
                  >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-ink-primary">
                        {attendee.displayName}
                      </span>
                      <TierBadge tier={attendee.tier} />
                      <span className="font-mono text-[11px] text-ink-muted">
                        IDX {attendee.trustScore}/100
                      </span>
                    </div>
                    <p className="font-mono text-xs text-ink-muted">
                      {formatShortAddress(attendee.walletAddress)} · {attendee.validatedCheckins} verified events
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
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
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </section>

        {/* Post-Event Review + AI Summary Panel */}
        <section className="ledger-card xl:col-span-5 flex flex-col">
          <div className="border-b border-hairline px-5 py-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ink-primary" />
              <h2 className="font-editorial text-xl font-medium">Post-Event AI Review Auditor</h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Deterministic checks + AI bias filtering before committing tier &amp; SHA-256 audit hash.
            </p>
          </div>

          <form onSubmit={handleRunAudit} className="space-y-4 p-5">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                Attendee Under Review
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

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Punctuality', value: punctuality, setter: setPunctuality },
                { label: 'Conduct', value: conduct, setter: setConduct },
                { label: 'Contribution', value: contribution, setter: setContribution },
              ].map((metric) => (
                <div key={metric.label} className="border border-hairline bg-paper p-2.5">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                    {metric.label}
                  </span>
                  <select
                    value={metric.value}
                    onChange={(e) => metric.setter(Number(e.target.value))}
                    className="mt-1 w-full bg-transparent font-mono text-sm font-medium text-ink-primary focus:outline-none"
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

            <label className="flex items-center gap-2 border border-hairline bg-paper px-3 py-2 text-xs text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={noShowOrDisruption}
                onChange={(e) => setNoShowOrDisruption(e.target.checked)}
                className="h-3.5 w-3.5 accent-ink-primary"
              />
              <span>Confirmed no-show or conduct disruption incident</span>
            </label>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                Organizer Observation (Sanitized &amp; Bias-Filtered)
              </label>
              <textarea
                rows={3}
                value={organizerNotes}
                onChange={(e) => setOrganizerNotes(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper p-2.5 text-xs leading-relaxed text-ink-primary focus:border-ink-primary focus:outline-none"
                placeholder="Objective notes on attendance, punctuality, and community conduct..."
              />
            </div>

            <button
              type="submit"
              disabled={isAuditing}
              className="w-full inline-flex items-center justify-center gap-2 border border-ink-primary bg-ink-primary px-4 py-2.5 font-mono text-xs uppercase tracking-[0.08em] text-paper transition hover:bg-ink-secondary disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isAuditing ? 'Auditing & Hashing…' : 'Run AI Audit & Commit Tier'}
            </button>
          </form>

          {latestAudit ? (
            <div className="mt-auto border-t border-hairline bg-paper p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                  Committed Audit Result
                </span>
                <TierBadge tier={latestAudit.recommendedTier} />
              </div>

              <p className="text-xs leading-relaxed text-ink-primary">{latestAudit.summary}</p>

              {latestAudit.biasFlags.length > 0 && (
                <div className="space-y-1 border border-[#D9BE7B] bg-[#FBF3DF] p-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#7A5410]">
                    <AlertTriangle className="h-3 w-3" />
                    Deterministic Guardrails Triggered
                  </div>
                  <ul className="list-disc pl-4 text-[11px] text-[#7A5410]">
                    {latestAudit.biasFlags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-hairline pt-2 font-mono text-[11px] text-ink-muted">
                <span>AUDIT HASH</span>
                <button
                  type="button"
                  onClick={() => void handleCopyAuditHash(latestAudit.auditHash)}
                  title={`Copy ${latestAudit.auditHash}`}
                  className="inline-flex items-center gap-1.5 text-ink-primary transition hover:text-ink-secondary"
                >
                  <span>{formatShortHash(latestAudit.auditHash)}</span>
                  {copiedHash ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-[#1C5542]">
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
            <div className="mt-auto border-t border-hairline bg-paper/70 px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Audit Output Preview
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Submit a review above to run deterministic bias checks, update the attendee&apos;s tier, and anchor a SHA-256 audit hash to the ledger.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
