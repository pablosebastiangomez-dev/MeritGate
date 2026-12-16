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
import type { TestnetPaymentResult } from './lib/stellarWallet';
import { useSorobanState } from './hooks/useSorobanState';
import { useStellarWallet } from './hooks/useStellarWallet';
import { OrganizerConsole } from './components/OrganizerConsole';
import { AttendeePass } from './components/AttendeePass';
import { VerificationLedger } from './components/VerificationLedger';
import { HelpSupportModal, SUPPORT_EMAIL } from './components/HelpSupportModal';
import { TestnetPaymentModal } from './components/TestnetPaymentModal';
import { TestnetStatusBar } from './components/TestnetStatusBar';

type ActiveView = 'organizer' | 'attendee' | 'ledger';

const NAV_ITEMS: Array<{ id: ActiveView; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'organizer', label: 'Consola de Organizador', shortLabel: 'Organizador', icon: LayoutDashboard },
  { id: 'attendee', label: 'Pase de Asistente', shortLabel: 'Pase', icon: IdCard },
  { id: 'ledger', label: 'Registro de Verificación', shortLabel: 'Registro', icon: BookOpenCheck },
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
  const [paymentOpen, setPaymentOpen] = useState<boolean>(false);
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

  const currentEventTitle = `Mesa Redonda de Seguridad Soroban #${eventNumber}`;

  const nowStamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

  const handleSelectView = (view: ActiveView) => {
    setActiveView(view);
    if (wallet.errorMessage) {
      wallet.dismissError();
    }
  };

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
            ? 'Rechazado on-chain: nivel Restringido excluido automáticamente'
            : `Rechazado on-chain: nivel ${attendee.tier} por debajo del umbral mínimo ${minTier}`,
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
          ? `Nivel ${attendee.tier} admitido · Modo con comisión activo`
          : `Nivel ${attendee.tier} admitido · Cupo de eventos gratuitos activo`,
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
        detail: 'Microcomisión por asistente validado transferida a la tesorería en Soroban',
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
      eventTitle: `Auditoría IA · ${currentEventTitle}`,
      subjectName: attendee.displayName,
      subjectAddress: attendee.walletAddress,
      status: 'Tier Committed',
      detail: `${attendee.tier} → ${result.recommendedTier} (Confianza ${result.trustScore}/100) · Hash de auditoría anclado`,
      hash: result.auditHash,
      feeXlm: 0,
    };

    setLedger((prev) => [tierEntry, ...prev]);
  };

  const handlePaymentConfirmed = (result: TestnetPaymentResult) => {
    const paymentEntry: LedgerEntry = {
      id: `led-pay-${Date.now()}`,
      timestamp: nowStamp(),
      category: 'fee',
      eventTitle: `Pago XLM Testnet · ${result.memo || 'MeritGate'}`,
      subjectName: formatShortAddress(result.destination),
      subjectAddress: result.destination,
      status: 'Fee Settled',
      detail: `Confirmado en Stellar Testnet (Ledger #${result.ledger}) · Memo: ${result.memo || '—'}`,
      hash: result.txHash,
      feeXlm: Number(result.amountXlm) || 0,
    };
    setLedger((prev) => [paymentEntry, ...prev]);
  };

  return (
    <div className="min-h-screen bg-paper text-ink-primary pb-20 md:pb-12">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-20 border-b border-hairline bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center border border-ink-primary bg-ink-primary font-editorial text-base font-semibold text-paper">
              M
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-editorial text-lg font-semibold tracking-tight text-ink-primary">
                MeritGate
              </span>
              <span className="hidden sm:inline-block border-l border-hairline pl-2.5 font-mono text-[11px] text-ink-muted">
                Soroban · {SOROBAN_CONFIG.network}
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5" aria-label="Vistas principales">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectView(item.id)}
                  className={`inline-flex items-center gap-2 border px-3.5 py-1.5 text-xs transition ${
                    active
                      ? 'border-ink-primary bg-muted font-medium text-ink-primary'
                      : 'border-transparent text-ink-secondary hover:border-hairline hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Wallet Connect & Help Trigger */}
          <div className="flex items-center gap-2">
            {wallet.status === 'connected' && wallet.address ? (
              <div
                title={`${wallet.address}${wallet.isNetworkMismatch ? ` · Freighter en ${wallet.network ?? 'otra red'} (cambiá a TESTNET)` : ' · Freighter conectada'}`}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] tabular-nums ${
                  wallet.isNetworkMismatch
                    ? 'border-[#D9BE7B] bg-[#FBF3DF] text-[#7A5410]'
                    : 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                }`}
              >
                {wallet.isNetworkMismatch ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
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
                onClick={() => void wallet.connect('header')}
                disabled={wallet.status === 'connecting'}
                className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-paper transition hover:bg-ink-secondary disabled:opacity-60"
              >
                <Wallet className="h-3.5 w-3.5" />
                {wallet.status === 'connecting' ? 'Conectando…' : 'Conectar Billetera'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Abrir centro de ayuda y soporte"
              className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-secondary transition hover:border-ink-primary hover:bg-paper hover:text-ink-primary"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ayuda</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
        <TestnetStatusBar
          snapshot={snapshot}
          query={query}
          loading={loading}
          isCustomContract={isCustomContract}
          wallet={wallet}
          onRefresh={refresh}
          onUpdateQuery={updateQuery}
          onResetContract={resetContract}
          onOpenPayment={() => setPaymentOpen(true)}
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
              Ayuda y Solución de Problemas
            </button>
          </div>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Soporte%20MeritGate`}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-primary hover:underline underline-offset-4"
          >
            <Mail className="h-3.5 w-3.5 text-ink-muted" />
            {SUPPORT_EMAIL}
          </a>
        </div>
      </footer>

      <HelpSupportModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <TestnetPaymentModal
        open={paymentOpen}
        wallet={wallet}
        onClose={() => setPaymentOpen(false)}
        onPaymentConfirmed={handlePaymentConfirmed}
      />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Vistas móviles"
        className="fixed bottom-0 inset-x-0 z-20 grid grid-cols-3 border-t border-hairline bg-surface md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] transition ${
                active
                  ? 'border-t-2 border-ink-primary bg-muted font-medium text-ink-primary'
                  : 'text-ink-secondary hover:bg-paper'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
