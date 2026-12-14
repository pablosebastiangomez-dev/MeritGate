import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  HelpCircle,
  IdCard,
  LayoutDashboard,
  Mail,
  Wallet,
} from 'lucide-react';
import {
  INITIAL_ATTENDEES,
  INITIAL_LEDGER,
  INITIAL_ORGANIZER,
  UPCOMING_EVENTS,
} from './data/mockLedger';
import type {
  AiAuditResult,
  AttendeeProfile,
  LedgerEntry,
  OrganizerState,
  ReputationTier,
} from './types/meritgate';
import { TIER_RANK } from './types/meritgate';
import { buildSimulatedTxHash, formatShortAddress, SOROBAN_CONFIG } from './lib/sorobanClient';
import { useSorobanState } from './hooks/useSorobanState';
import { useStellarWallet } from './hooks/useStellarWallet';
import { OrganizerConsole } from './components/OrganizerConsole';
import { AttendeePass } from './components/AttendeePass';
import { VerificationLedger } from './components/VerificationLedger';
import { HelpSupportModal, SUPPORT_EMAIL } from './components/HelpSupportModal';
import { TestnetStatusBar } from './components/TestnetStatusBar';

type ActiveView = 'organizer' | 'attendee' | 'ledger';

const NAV_ITEMS: Array<{ id: ActiveView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'organizer', label: 'Organizer Console', icon: LayoutDashboard },
  { id: 'attendee', label: 'Attendee Pass', icon: IdCard },
  { id: 'ledger', label: 'Verification Ledger', icon: BookOpenCheck },
];

export function App() {
  const [activeView, setActiveView] = useState<ActiveView>('organizer');
  const [organizer, setOrganizer] = useState<OrganizerState>(INITIAL_ORGANIZER);
  const [attendees, setAttendees] = useState<AttendeeProfile[]>(INITIAL_ATTENDEES);
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string>(INITIAL_ATTENDEES[0].id);
  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);
  const [minTier, setMinTier] = useState<Exclude<ReputationTier, 'Restricted'>>('New');
  const [eventNumber, setEventNumber] = useState<number>(12);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const { query, snapshot, loading, isCustomContract, refresh, updateQuery, resetContract } =
    useSorobanState();
  const wallet = useStellarWallet();

  useEffect(() => {
    if (snapshot.dataSource !== 'live_rpc') return;
    if (snapshot.organizer) {
      const liveOrg = snapshot.organizer;
      setOrganizer((prev) => ({
        ...prev,
        walletAddress: liveOrg.address,
        approved: liveOrg.approved,
        earlyAdopter: liveOrg.earlyAdopter,
        freeEventsGranted: liveOrg.freeEventsGranted,
        freeEventsRemaining: liveOrg.freeEventsRemaining,
        eventsCreated: liveOrg.eventsCreated,
        feePerCheckinXlm: snapshot.config?.feePerCheckinXlm ?? prev.feePerCheckinXlm,
      }));
    }
    if (snapshot.event && snapshot.event.minTier !== 'Restricted') {
      setMinTier(snapshot.event.minTier);
      setEventNumber(snapshot.event.eventId);
    }
  }, [snapshot]);

  const currentEventTitle = `Soroban Security Roundtable #${eventNumber}`;

  const nowStamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

  const handleToggleOrganizerCohort = () => {
    setOrganizer((prev) => {
      const nextEarly = !prev.earlyAdopter;
      const granted = nextEarly ? 5 : 3;
      return {
        ...prev,
        earlyAdopter: nextEarly,
        freeEventsGranted: granted,
        freeEventsRemaining: Math.min(prev.freeEventsRemaining, granted),
      };
    });
  };

  const handleCreateEvent = () => {
    setEventNumber((n) => n + 1);
    setOrganizer((prev) => ({
      ...prev,
      freeEventsRemaining: Math.max(0, prev.freeEventsRemaining - 1),
      eventsCreated: prev.eventsCreated + 1,
    }));
    // Reset current-event check-in flags for the newly opened event
    setAttendees((prev) => prev.map((a) => ({ ...a, checkedInCurrentEvent: false })));
  };

  const handleValidateCheckin = async (attendee: AttendeeProfile) => {
    const isEligible =
      attendee.tier !== 'Restricted' && TIER_RANK[attendee.tier] >= TIER_RANK[minTier];
    const isFeeActive = organizer.freeEventsRemaining === 0;
    const feeXlm = isEligible && isFeeActive ? organizer.feePerCheckinXlm : 0;

    const tx = await buildSimulatedTxHash('validate_checkin', attendee.walletAddress, attendee.tier);

    if (!isEligible) {
      const excludedEntry: LedgerEntry = {
        id: `led-${Date.now()}`,
        timestamp: nowStamp(),
        category: 'checkin',
        eventTitle: currentEventTitle,
        subjectName: attendee.displayName,
        subjectAddress: attendee.walletAddress,
        status: 'Excluded',
        detail:
          attendee.tier === 'Restricted'
            ? 'Rejected on-chain: Restricted tier excluded'
            : `Rejected on-chain: ${attendee.tier} below ${minTier} threshold`,
        hash: tx.txHash,
        feeXlm: 0,
      };
      setLedger((prev) => [excludedEntry, ...prev]);
      return;
    }

    setAttendees((prev) =>
      prev.map((a) =>
        a.id === attendee.id
          ? {
              ...a,
              checkedInCurrentEvent: true,
              validatedCheckins: a.validatedCheckins + 1,
              eventHistory: [
                {
                  id: `hist-${Date.now()}`,
                  eventTitle: currentEventTitle,
                  organizerName: organizer.name,
                  date: new Date().toISOString().slice(0, 10),
                  tierAtCheckin: a.tier,
                  txHash: tx.txHash,
                  outcome: 'Validated',
                },
                ...a.eventHistory,
              ],
            }
          : a,
      ),
    );

    const newEntries: LedgerEntry[] = [
      {
        id: `led-chk-${Date.now()}`,
        timestamp: nowStamp(),
        category: 'checkin',
        eventTitle: currentEventTitle,
        subjectName: attendee.displayName,
        subjectAddress: attendee.walletAddress,
        status: 'Validated',
        detail: isFeeActive
          ? `${attendee.tier} tier admitted · Fee-active mode`
          : `${attendee.tier} tier admitted · Free event quota active`,
        hash: tx.txHash,
        feeXlm: 0,
      },
    ];

    if (feeXlm > 0) {
      newEntries.unshift({
        id: `led-fee-${Date.now() + 1}`,
        timestamp: nowStamp(),
        category: 'fee',
        eventTitle: currentEventTitle,
        subjectName: attendee.displayName,
        subjectAddress: attendee.walletAddress,
        status: 'Fee Settled',
        detail: 'Pay-per-validated-attendee Soroban micro-fee transferred to treasury',
        hash: tx.txHash,
        feeXlm,
      });
    }

    setLedger((prev) => [...newEntries, ...prev]);
  };

  const handleCommitAiAudit = async (attendee: AttendeeProfile, result: AiAuditResult) => {
    setAttendees((prev) =>
      prev.map((a) =>
        a.id === attendee.id
          ? {
              ...a,
              tier: result.recommendedTier,
              trustScore: result.trustScore,
              aiSummary: result.summary,
              lastAuditHash: result.auditHash,
              lastAuditDate: result.evaluatedAt.slice(0, 10),
            }
          : a,
      ),
    );

    const tierEntry: LedgerEntry = {
      id: `led-tier-${Date.now()}`,
      timestamp: nowStamp(),
      category: 'tier_update',
      eventTitle: `AI Review Audit · ${currentEventTitle}`,
      subjectName: attendee.displayName,
      subjectAddress: attendee.walletAddress,
      status: 'Tier Committed',
      detail: `${attendee.tier} → ${result.recommendedTier} (Trust ${result.trustScore}/100) · Audit hash anchored`,
      hash: result.auditHash,
      feeXlm: 0,
    };

    setLedger((prev) => [tierEntry, ...prev]);
  };

  return (
    <div className="min-h-screen bg-paper text-ink-primary pb-20 md:pb-12">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-20 border-b border-hairline bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center border border-ink-primary bg-ink-primary font-editorial text-lg font-semibold text-paper">
              M
            </div>
            <div>
              <span className="font-editorial text-xl font-semibold tracking-tight">MeritGate</span>
              <span className="ml-2 hidden sm:inline-block border-l border-hairline pl-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                STELLAR SOROBAN · {SOROBAN_CONFIG.network}
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary Views">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`inline-flex items-center gap-2 border px-3.5 py-1.5 font-mono text-xs transition ${
                    active
                      ? 'border-ink-primary bg-ink-primary text-paper'
                      : 'border-transparent text-ink-secondary hover:border-hairline hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Wallet Connect, Network Mode & Help Trigger */}
          <div className="flex items-center gap-2">
            {wallet.status === 'connected' && wallet.address ? (
              <div
                title={wallet.address}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] ${
                  wallet.isNetworkMismatch
                    ? 'border-[#D9BE7B] bg-[#FBF3DF] text-[#7A5410]'
                    : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                }`}
              >
                {wallet.isNetworkMismatch ? (
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2A7A5E]" />
                )}
                <span>{formatShortAddress(wallet.address)}</span>
                {wallet.balance && (
                  <span className="hidden sm:inline border-l border-current/25 pl-1.5 font-semibold">
                    {wallet.balance.funded ? `${wallet.balance.xlm} XLM` : '0.00 XLM'}
                  </span>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void wallet.connect()}
                disabled={wallet.status === 'connecting'}
                className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-paper transition hover:bg-ink-secondary disabled:opacity-60"
              >
                <Wallet className="h-3.5 w-3.5" />
                {wallet.status === 'connecting' ? 'Connecting…' : 'Connect Wallet'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-primary transition hover:border-ink-primary hover:bg-paper"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Help</span>
            </button>
            <span className="hidden lg:inline-flex items-center gap-1.5 border border-hairline bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-secondary">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  snapshot.dataSource === 'live_rpc' ? 'bg-[#2A7A5E]' : 'bg-[#B37D1B]'
                }`}
              />
              {snapshot.dataSource === 'live_rpc' ? 'Live Testnet RPC' : 'Preview / Fallback'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <TestnetStatusBar
          snapshot={snapshot}
          query={query}
          loading={loading}
          isCustomContract={isCustomContract}
          wallet={wallet}
          onRefresh={refresh}
          onUpdateQuery={updateQuery}
          onResetContract={resetContract}
        />

        {activeView === 'organizer' && (
          <OrganizerConsole
            organizer={organizer}
            attendees={attendees}
            minTier={minTier}
            currentEventTitle={currentEventTitle}
            dataSource={snapshot.dataSource}
            liveEvent={snapshot.event}
            onChangeMinTier={setMinTier}
            onToggleOrganizerCohort={handleToggleOrganizerCohort}
            onCreateEvent={handleCreateEvent}
            onValidateCheckin={handleValidateCheckin}
            onCommitAiAudit={handleCommitAiAudit}
          />
        )}

        {activeView === 'attendee' && (
          <AttendeePass
            attendees={attendees}
            selectedAttendeeId={selectedAttendeeId}
            onSelectAttendee={setSelectedAttendeeId}
            upcomingEvents={UPCOMING_EVENTS}
            dataSource={snapshot.dataSource}
            liveAttendee={snapshot.attendee}
            liveEvent={snapshot.event}
            liveEligible={snapshot.eligibleForEvent}
          />
        )}

        {activeView === 'ledger' && (
          <VerificationLedger
            entries={ledger}
            dataSource={snapshot.dataSource}
            liveEvent={snapshot.event}
          />
        )}
      </main>

      {/* Editorial Support Footer */}
      <footer className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 border-t border-hairline pt-4 text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              MeritGate · Stellar Soroban
            </span>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-primary underline underline-offset-4 hover:text-ink-secondary"
            >
              <HelpCircle className="h-3 w-3" />
              Troubleshooting &amp; Help
            </button>
          </div>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=MeritGate%20Support`}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-primary hover:underline underline-offset-4"
          >
            <Mail className="h-3.5 w-3.5 text-ink-muted" />
            {SUPPORT_EMAIL}
          </a>
        </div>
      </footer>

      <HelpSupportModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Views"
        className="fixed bottom-0 inset-x-0 z-20 grid grid-cols-3 border-t border-hairline bg-surface md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 font-mono text-[10px] uppercase tracking-[0.06em] ${
                active
                  ? 'bg-ink-primary text-paper'
                  : 'text-ink-secondary hover:bg-paper'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
