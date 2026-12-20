import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpenCheck,
  ChevronDown,
  HelpCircle,
  IdCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Scale,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  INITIAL_ATTENDEES,
  INITIAL_LEDGER,
  INITIAL_ORGANIZER,
} from './data/mockLedger';
import type { CreateEventInput } from './data/events';
import type {
  AiAuditResult,
  AttendeeProfile,
  LedgerEntry,
  OrganizerState,
  ReputationTier,
} from './types/meritgate';
import { TIER_RANK } from './types/meritgate';
import { formatShortAddress } from './lib/sorobanClient';
import {
  anchorCheckInOnChain,
  anchorPostEventAuditOnChain,
} from './lib/meritGateAnchoring';
import {
  buildReconciliationReport,
  reconcileAttendeesWithOnChain,
} from './lib/ledgerReconciliation';
import type { TestnetPaymentResult } from './lib/stellarWallet';
import { useSorobanState } from './hooks/useSorobanState';
import { useStellarWallet } from './hooks/useStellarWallet';
import { useEventsStore } from './hooks/useEventsStore';
import { useEventRsvps } from './hooks/useEventRsvps';
import { useAuthSession } from './hooks/useAuthSession';
import { useUserConsent } from './hooks/useUserConsent';
import { assertAuthorizedRole } from './lib/supabaseAuth';
import { RoleEntryGate, type MvpRole } from './components/RoleEntryGate';
import { OrganizerConsole } from './components/OrganizerConsole';
import { AttendeePass } from './components/AttendeePass';
import { AttendeeEventExplorer } from './components/AttendeeEventExplorer';
import { VerificationLedger } from './components/VerificationLedger';
import { HelpSupportModal, SUPPORT_EMAIL } from './components/HelpSupportModal';
import { MeritGateBrand } from './components/MeritGateBrand';
import { PrivacyTermsModal } from './components/PrivacyTermsModal';
import { TestnetPaymentModal } from './components/TestnetPaymentModal';
import { TestnetStatusBar } from './components/TestnetStatusBar';
import { VaultScreen } from './components/VaultScreen';

type OrganizerView = 'console' | 'ledger';
type AttendeeView = 'pass' | 'explore';

function isVaultPathname(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  return normalized === '/boveda' || normalized === '/vault';
}

export function App() {
  // Public vault route vs authenticated RBAC session
  const [vaultOpen, setVaultOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isVaultPathname(window.location.pathname) : false,
  );
  const auth = useAuthSession();
  const {
    consent,
    saving: consentSaving,
    consentError,
    hasAcceptedCurrentPolicy,
    acceptPolicyForLogin,
    grantConsent,
    withdrawConsent,
  } = useUserConsent(auth.session);
  const effectiveRole: MvpRole | null =
    auth.session === null
      ? null
      : auth.session.role === 'organizer' || auth.session.role === 'admin'
        ? 'organizer'
        : 'attendee';
  const [organizerView, setOrganizerView] = useState<OrganizerView>('console');
  const [attendeeView, setAttendeeView] = useState<AttendeeView>('pass');
  const [organizer, setOrganizer] = useState<OrganizerState>(INITIAL_ORGANIZER);
  const [attendees, setAttendees] = useState<AttendeeProfile[]>(INITIAL_ATTENDEES);
  const [selectedAttendeeId] = useState<string>(INITIAL_ATTENDEES[0].id);
  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);
  const [minTier, setMinTier] = useState<Exclude<ReputationTier, 'Restricted'>>('New');
  const [eventNumber, setEventNumber] = useState<number>(12);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [privacyOpen, setPrivacyOpen] = useState<boolean>(false);
  const [paymentOpen, setPaymentOpen] = useState<boolean>(false);
  const [techDrawerOpen, setTechDrawerOpen] = useState<boolean>(false);

  const { query, snapshot, loading, isCustomContract, refresh, updateQuery, resetContract } =
    useSorobanState();
  const wallet = useStellarWallet();
  const { events: publishedEvents, addEvent, removeEvent } = useEventsStore(auth.session);
  const {
    rsvps,
    pendingEventId,
    rsvpError,
    loadError: rsvpLoadError,
    confirmRsvp,
    cancelRsvp,
  } = useEventRsvps(auth.session);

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
    if (snapshot.attendee) {
      setAttendees((prev) => reconcileAttendeesWithOnChain(prev, snapshot).attendees);
    }
  }, [snapshot]);

  const reconciliationReport = buildReconciliationReport(publishedEvents, attendees, snapshot);

  useEffect(() => {
    const handlePopState = () => {
      setVaultOpen(isVaultPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenVault = () => {
    setVaultOpen(true);
    if (!isVaultPathname(window.location.pathname)) {
      window.history.pushState({}, '', '/boveda');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseVault = () => {
    setVaultOpen(false);
    if (isVaultPathname(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentEventTitle = `Meridian Builders · BA (#${eventNumber})`;
  const nowStamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

  const handleSelectDevRole = (role: MvpRole) => {
    auth.selectDevRole(role);
    setOrganizerView('console');
    setAttendeeView('pass');
    if (wallet.errorMessage) {
      wallet.dismissError();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAttendeeView = (view: AttendeeView) => {
    setAttendeeView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOutOrSwitch = () => {
    void auth.signOut();
    setTechDrawerOpen(false);
    if (wallet.errorMessage) {
      wallet.dismissError();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setAttendees((prev) => prev.map((a) => ({ ...a, checkedInCurrentEvent: false })));
  };

  const handlePublishEvent = (input: CreateEventInput) => {
    assertAuthorizedRole(auth.session, ['organizer', 'admin']);
    const created = addEvent(input, organizer.name);
    handleCreateEvent();
    return created;
  };

  const handlePreviewInAttendeeExplorer = () => {
    if (auth.devRoleSwitchEnabled) {
      auth.selectDevRole('attendee');
    }
    setAttendeeView('explore');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleValidateCheckin = async (attendee: AttendeeProfile) => {
    assertAuthorizedRole(auth.session, ['organizer', 'admin']);
    const isEligible =
      attendee.tier !== 'Restricted' && TIER_RANK[attendee.tier] >= TIER_RANK[minTier];
    const isFeeActive = organizer.freeEventsRemaining === 0;
    const feeXlm = isEligible && isFeeActive ? organizer.feePerCheckinXlm : 0;

    const anchor = await anchorCheckInOnChain({
      contractId: query.contractId,
      eventId: eventNumber,
      organizerAddress: organizer.walletAddress,
      attendeeAddress: attendee.walletAddress,
      tier: attendee.tier,
      eligible: isEligible,
      authSession: auth.session,
    });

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
            ? 'Ingreso bloqueado: invitado en estado Restringido'
            : `Ingreso bloqueado: nivel ${attendee.tier} por debajo del umbral ${minTier}`,
        hash: anchor.txHash,
        feeXlm: 0,
        explorerUrl: anchor.explorerUrl ?? undefined,
        anchorMode: anchor.mode,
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
                  txHash: anchor.txHash,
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
          ? 'Ingreso confirmado · Plan pago activo'
          : 'Ingreso confirmado · Plan inicial sin costo',
        hash: anchor.txHash,
        feeXlm: 0,
        explorerUrl: anchor.explorerUrl ?? undefined,
        anchorMode: anchor.mode,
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
        detail: 'Liquidación por asistente acreditado registrada',
        hash: anchor.txHash,
        feeXlm,
        explorerUrl: anchor.explorerUrl ?? undefined,
        anchorMode: anchor.mode,
      });
    }

    setLedger((prev) => [...newEntries, ...prev]);
  };

  const handleCommitAiAudit = async (attendee: AttendeeProfile, result: AiAuditResult) => {
    assertAuthorizedRole(auth.session, ['organizer', 'admin']);
    const anchor = await anchorPostEventAuditOnChain({
      contractId: query.contractId,
      eventId: eventNumber,
      attendeeAddress: attendee.walletAddress,
      recommendedTier: result.recommendedTier,
      trustScore: result.trustScore,
      auditHash: result.auditHash,
      authSession: auth.session,
    });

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
      eventTitle: `Evaluación · ${currentEventTitle}`,
      subjectName: attendee.displayName,
      subjectAddress: attendee.walletAddress,
      status: 'Tier Committed',
      detail: `Nivel actualizado (${result.trustScore}/100) · Hash auditado determinístico`,
      hash: anchor.txHash,
      feeXlm: 0,
      explorerUrl: anchor.explorerUrl ?? undefined,
      anchorMode: anchor.mode,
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
      explorerUrl: result.explorerUrl,
      anchorMode: 'testnet_signed',
    };
    setLedger((prev) => [paymentEntry, ...prev]);
  };

  // Public Soroban Testnet Vault route (/boveda)
  if (vaultOpen) {
    return <VaultScreen wallet={wallet} onBackToApp={handleCloseVault} />;
  }

  // STRICT AUTH GATE: fail-closed until a verified session (or explicit dev-only mock) is active
  if (effectiveRole === null) {
    return (
      <>
        <RoleEntryGate
          auth={auth}
          consent={consent}
          consentSaving={consentSaving}
          consentError={consentError}
          hasAcceptedCurrentPolicy={hasAcceptedCurrentPolicy}
          onAcceptPolicyForLogin={acceptPolicyForLogin}
          onSelectDevRole={handleSelectDevRole}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenVault={handleOpenVault}
        />
        <PrivacyTermsModal
          open={privacyOpen}
          consent={consent}
          consentSaving={consentSaving}
          consentError={consentError}
          isAuthenticated={false}
          onGrantConsent={grantConsent}
          onWithdrawConsent={withdrawConsent}
          onClose={() => setPrivacyOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink-primary pb-20 md:pb-0">
      {/* Sticky 64px Header sharing the single 1120px container */}
      <header className="sticky top-0 z-20 flex h-16 items-center border-b border-hairline bg-paper">
        <div className="mg-shell-container flex items-center justify-between gap-3">
          {/* Brand + Active Role Pill */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSignOutOrSwitch}
              className="flex items-center gap-2.5 text-left"
              title={auth.devRoleSwitchEnabled ? 'Cambiar rol (Dev)' : 'Cerrar sesión'}
            >
              <MeritGateBrand variant="compact" />
            </button>
            <span
              className={`hidden lg:inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] ${
                effectiveRole === 'organizer'
                  ? 'border-hairline bg-surface text-ink-secondary'
                  : 'border-brand-gold bg-brand-gold-soft text-brand-gold-deep'
              }`}
            >
              {effectiveRole === 'organizer' ? 'Organizador' : 'Asistente'}
            </span>
          </div>

          {/* Center Navigation: Pill tabs matching login screen */}
          {effectiveRole === 'organizer' ? (
            <nav
              className="hidden md:flex items-center gap-1 rounded-full border border-hairline bg-muted p-1"
              aria-label="Secciones de Organizador"
            >
              <button
                type="button"
                onClick={() => setOrganizerView('console')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  organizerView === 'console'
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Panel de Organizador
              </button>
              <button
                type="button"
                onClick={() => setOrganizerView('ledger')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  organizerView === 'ledger'
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <BookOpenCheck className="h-3.5 w-3.5" />
                Historial del Evento
              </button>
            </nav>
          ) : (
            <nav
              className="hidden md:flex items-center gap-1 rounded-full border border-hairline bg-muted p-1"
              aria-label="Secciones de Asistente"
            >
              <button
                type="button"
                onClick={() => handleOpenAttendeeView('pass')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  attendeeView === 'pass'
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <IdCard className="h-3.5 w-3.5" />
                <span>Mi Pase</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenAttendeeView('explore')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  attendeeView === 'explore'
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span>Buscar eventos</span>
              </button>
            </nav>
          )}

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSignOutOrSwitch}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-ink-primary bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-white"
              title={
                auth.devRoleSwitchEnabled
                  ? 'Cambiar rol en modo desarrollo local'
                  : 'Cerrar sesión verificada'
              }
            >
              {auth.devRoleSwitchEnabled ? (
                <>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Cambiar rol (Dev)</span>
                </>
              ) : (
                <>
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Cerrar sesión</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              aria-label="Abrir Privacidad y Términos"
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1 rounded-full border border-hairline bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              title="Privacidad y Términos"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Privacidad</span>
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Abrir centro de ayuda y soporte"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              title="Ayuda y soporte"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: Strictly Scoped to the Verified Role, aligned to 1120px container */}
      <main className="mg-shell-container flex-1 py-10 sm:py-12">
        {effectiveRole === 'organizer' && organizerView === 'console' && (
          <OrganizerConsole
            organizer={organizer}
            attendees={attendees}
            publishedEvents={publishedEvents}
            minTier={minTier}
            currentEventTitle={currentEventTitle}
            liveEvent={snapshot.event}
            onChangeMinTier={setMinTier}
            onToggleOrganizerCohort={handleToggleOrganizerCohort}
            onCreateEvent={handleCreateEvent}
            onPublishEvent={handlePublishEvent}
            onRemoveEvent={removeEvent}
            onPreviewInAttendeeExplorer={handlePreviewInAttendeeExplorer}
            onValidateCheckin={handleValidateCheckin}
            onCommitAiAudit={handleCommitAiAudit}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
        )}

        {effectiveRole === 'organizer' && organizerView === 'ledger' && (
          <VerificationLedger
            entries={ledger}
            dataSource={snapshot.dataSource}
            liveEvent={snapshot.event}
            reconciliation={reconciliationReport}
          />
        )}

        {effectiveRole === 'attendee' && attendeeView === 'pass' && (
          <AttendeePass
            attendees={attendees}
            selectedAttendeeId={selectedAttendeeId}
            upcomingEvents={publishedEvents}
            rsvps={rsvps}
            pendingEventId={pendingEventId}
            rsvpError={rsvpError}
            rsvpLoadError={rsvpLoadError}
            onConfirmRsvp={confirmRsvp}
            dataSource={snapshot.dataSource}
            liveAttendee={snapshot.attendee}
            liveEvent={snapshot.event}
            liveEligible={snapshot.eligibleForEvent}
            onOpenPrivacy={() => setPrivacyOpen(true)}
            onOpenEventExplorer={() => handleOpenAttendeeView('explore')}
          />
        )}

        {effectiveRole === 'attendee' && attendeeView === 'explore' && (
          <AttendeeEventExplorer
            attendee={attendees.find((a) => a.id === selectedAttendeeId) ?? attendees[0]}
            events={publishedEvents}
            rsvps={rsvps}
            pendingEventId={pendingEventId}
            rsvpError={rsvpError}
            loadError={rsvpLoadError}
            onConfirmRsvp={confirmRsvp}
            onCancelRsvp={cancelRsvp}
            onBackToPass={() => handleOpenAttendeeView('pass')}
          />
        )}
      </main>

      {/* Footer + Collapsed-By-Default Progressive Disclosure for Technical Controls */}
      <footer className="mt-12 border-t border-hairline bg-muted py-8">
        <div className="mg-shell-container">
          {techDrawerOpen && (
            <div className="mb-6 rounded-[16px] border border-hairline bg-surface p-4 sm:p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)]">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Opciones técnicas · Red Stellar Testnet, Contratos Soroban y Billetera Freighter
                </span>
              </div>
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
            </div>
          )}

          <div className="flex flex-col gap-4 text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="font-semibold text-ink-primary">
                © Merit<span className="text-brand-gold">Gate</span> · Acceso y reputación
              </span>
              <button
                type="button"
                onClick={handleOpenVault}
                className="inline-flex items-center gap-1 rounded-full border border-brand-gold bg-brand-gold-soft px-3 py-1 text-[11px] font-semibold text-brand-gold-deep transition hover:opacity-90"
              >
                <Lock className="h-3 w-3" />
                La Bóveda
              </button>
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="inline-flex items-center gap-1 text-ink-secondary transition hover:text-ink-primary"
              >
                <Scale className="h-3.5 w-3.5" />
                Privacidad y Términos
              </button>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center gap-1 text-ink-secondary transition hover:text-ink-primary"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Ayuda y soporte
              </button>
              <button
                type="button"
                onClick={() => setTechDrawerOpen((v) => !v)}
                aria-expanded={techDrawerOpen}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition ${
                  techDrawerOpen
                    ? 'border-ink-primary bg-ink-primary font-semibold text-white'
                    : 'border-hairline bg-surface text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Opciones técnicas</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${techDrawerOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=Soporte%20MeritGate`}
              className="inline-flex items-center gap-1.5 text-ink-secondary transition hover:text-ink-primary"
            >
              <Mail className="h-3.5 w-3.5 text-ink-muted" />
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>
      </footer>

      <HelpSupportModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <PrivacyTermsModal
        open={privacyOpen}
        consent={consent}
        consentSaving={consentSaving}
        consentError={consentError}
        isAuthenticated={Boolean(auth.session && !auth.session.isDevMock)}
        onGrantConsent={grantConsent}
        onWithdrawConsent={withdrawConsent}
        onClose={() => setPrivacyOpen(false)}
      />
      <TestnetPaymentModal
        open={paymentOpen}
        wallet={wallet}
        onClose={() => setPaymentOpen(false)}
        onPaymentConfirmed={handlePaymentConfirmed}
      />

      {/* Mobile Bottom Navigation */}
      {effectiveRole === 'organizer' && (
        <nav
          aria-label="Vistas de organizador móvil"
          className="fixed bottom-0 inset-x-0 z-20 grid grid-cols-2 border-t border-hairline bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <button
            type="button"
            onClick={() => setOrganizerView('console')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2.5 text-[11px] transition ${
              organizerView === 'console'
                ? 'border-t-2 border-ink-primary bg-paper font-semibold text-ink-primary'
                : 'text-ink-secondary hover:bg-paper'
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Organizador</span>
          </button>
          <button
            type="button"
            onClick={() => setOrganizerView('ledger')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2.5 text-[11px] transition ${
              organizerView === 'ledger'
                ? 'border-t-2 border-ink-primary bg-paper font-semibold text-ink-primary'
                : 'text-ink-secondary hover:bg-paper'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            <span>Historial</span>
          </button>
        </nav>
      )}

      {effectiveRole === 'attendee' && (
        <nav
          aria-label="Vistas de asistente móvil"
          className="fixed bottom-0 inset-x-0 z-20 grid grid-cols-2 border-t border-hairline bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <button
            type="button"
            onClick={() => handleOpenAttendeeView('pass')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2.5 text-[11px] transition ${
              attendeeView === 'pass'
                ? 'border-t-2 border-ink-primary bg-paper font-semibold text-ink-primary'
                : 'text-ink-secondary hover:bg-paper'
            }`}
          >
            <IdCard className="h-4 w-4" />
            <span>Mi Pase</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenAttendeeView('explore')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2.5 text-[11px] transition ${
              attendeeView === 'explore'
                ? 'border-t-2 border-ink-primary bg-paper font-semibold text-ink-primary'
                : 'text-ink-secondary hover:bg-paper'
            }`}
          >
            <Search className="h-4 w-4" />
            <span>Buscar eventos</span>
          </button>
        </nav>
      )}
    </div>
  );
}

export default App;
