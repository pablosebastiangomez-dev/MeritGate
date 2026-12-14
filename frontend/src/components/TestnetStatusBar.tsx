import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  KNOWN_TESTNET_CONTRACTS,
  findDeploymentByContractId,
  formatShortAddress,
  getContractExplorerUrl,
  isValidContractId,
  isValidStellarPublicKey,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';
import { FREIGHTER_INSTALL_URL, FRIENDBOT_TESTNET_URL } from '../lib/stellarWallet';
import type { SorobanQueryParams } from '../hooks/useSorobanState';
import type { StellarWalletState } from '../hooks/useStellarWallet';

interface TestnetStatusBarProps {
  snapshot: LiveSorobanSnapshot;
  query: SorobanQueryParams;
  loading: boolean;
  isCustomContract: boolean;
  wallet: StellarWalletState;
  onRefresh: () => void;
  onUpdateQuery: (next: Partial<SorobanQueryParams>) => void;
  onResetContract: () => void;
}

export function TestnetStatusBar({
  snapshot,
  query,
  loading,
  isCustomContract,
  wallet,
  onRefresh,
  onUpdateQuery,
  onResetContract,
}: TestnetStatusBarProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedWallet, setCopiedWallet] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [contractInput, setContractInput] = useState<string>(query.contractId);
  const [orgInput, setOrgInput] = useState<string>(query.organizerAddress);
  const [attInput, setAttInput] = useState<string>(query.attendeeAddress);
  const [eventInput, setEventInput] = useState<string>(String(query.eventId));
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setContractInput(query.contractId);
    setOrgInput(query.organizerAddress);
    setAttInput(query.attendeeAddress);
    setEventInput(String(query.eventId));
  }, [query.contractId, query.organizerAddress, query.attendeeAddress, query.eventId]);

  const isLive = snapshot.dataSource === 'live_rpc';
  const isInspectingConnectedWallet =
    wallet.status === 'connected' &&
    Boolean(wallet.address) &&
    query.organizerAddress === wallet.address &&
    query.attendeeAddress === wallet.address;

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.contractId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyWallet = async () => {
    if (!wallet.address) return;
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopiedWallet(true);
      setTimeout(() => setCopiedWallet(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleUseConnectedWallet = (target: 'both' | 'organizer' | 'attendee' = 'both') => {
    if (!wallet.address) return;
    setValidationError(null);
    if (target === 'both') {
      setOrgInput(wallet.address);
      setAttInput(wallet.address);
      onUpdateQuery({
        organizerAddress: wallet.address,
        attendeeAddress: wallet.address,
      });
    } else if (target === 'organizer') {
      setOrgInput(wallet.address);
      onUpdateQuery({ organizerAddress: wallet.address });
    } else {
      setAttInput(wallet.address);
      onUpdateQuery({ attendeeAddress: wallet.address });
    }
  };

  const handleApplyQuery = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContract = contractInput.trim();
    const trimmedOrg = orgInput.trim();
    const trimmedAtt = attInput.trim();
    const parsedEventId = Number(eventInput);

    if (!isValidContractId(trimmedContract)) {
      setValidationError('Contract ID must be a valid 56-character Stellar C... contract address.');
      return;
    }
    if (!isValidStellarPublicKey(trimmedOrg)) {
      setValidationError('Organizer address must be a valid 56-character Stellar G... public key.');
      return;
    }
    if (!isValidStellarPublicKey(trimmedAtt)) {
      setValidationError('Attendee address must be a valid 56-character Stellar G... public key.');
      return;
    }
    if (!Number.isInteger(parsedEventId) || parsedEventId <= 0) {
      setValidationError('Event ID must be a positive integer.');
      return;
    }

    setValidationError(null);
    const contractChanged = trimmedContract !== query.contractId;
    const eventUnchanged = parsedEventId === query.eventId;
    const targetEventId =
      contractChanged && eventUnchanged
        ? (findDeploymentByContractId(trimmedContract)?.defaultEventId ?? parsedEventId)
        : parsedEventId;

    onUpdateQuery({
      contractId: trimmedContract,
      organizerAddress: trimmedOrg,
      attendeeAddress: trimmedAtt,
      eventId: targetEventId,
    });
    setInspectorOpen(false);
  };

  const handleSelectPreset = (contractId: string, defaultEventId: number) => {
    setValidationError(null);
    setContractInput(contractId);
    setEventInput(String(defaultEventId));
    onUpdateQuery({ contractId, eventId: defaultEventId });
  };

  const formattedSync = snapshot.lastSyncedAt
    ? snapshot.lastSyncedAt.slice(11, 19) + ' UTC'
    : 'Pending';

  return (
    <section className="ledger-card mb-6 px-4 py-3 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Data Source + Contract ID */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-medium ${
              isLive
                ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                : 'border-[#D9BE7B] bg-[#FBF3DF] text-[#7A5410]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLive ? 'bg-[#2A7A5E]' : 'bg-[#B37D1B]'
              }`}
            />
            {isLive ? 'Live Testnet RPC' : 'Preview / Fallback'}
          </span>

          <div className="flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-0.5 font-mono text-[11px] text-ink-primary">
            <span className="text-ink-muted">CONTRACT</span>
            <span>{formatShortAddress(snapshot.contractId)}</span>
            {isCustomContract && (
              <span className="border border-[#D9BE7B] bg-[#FBF3DF] px-1 text-[9px] uppercase text-[#7A5410]">
                Custom
              </span>
            )}
            <button
              type="button"
              onClick={handleCopyContract}
              title="Copy Contract ID"
              className="ml-1 text-ink-muted hover:text-ink-primary"
            >
              {copied ? (
                <Check className="h-3 w-3 text-[#1C5542]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
            <a
              href={getContractExplorerUrl(snapshot.contractId)}
              target="_blank"
              rel="noreferrer"
              title="Inspect Contract on Stellar Lab"
              className="text-ink-muted hover:text-ink-primary"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
            EVENT #{query.eventId} · SYNCED {formattedSync}
          </span>
        </div>

        {/* Right: Reset + Query Toggle + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          {isCustomContract && (
            <button
              type="button"
              onClick={onResetContract}
              className="inline-flex items-center gap-1.5 border border-[#D9BE7B] bg-[#FBF3DF] px-2.5 py-1 font-mono text-[11px] text-[#7A5410] transition hover:border-ink-primary"
              title="Reset to default v1.15 Testnet contract"
            >
              <RotateCcw className="h-3 w-3" />
              Reset v1.15
            </button>
          )}

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <SlidersHorizontal className="h-3 w-3" />
            {inspectorOpen ? 'Hide Inspector' : 'Switch C... / G... / Event'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-paper transition hover:bg-ink-secondary disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Syncing' : 'Refresh RPC'}
          </button>
        </div>
      </div>

      {/* Connected Stellar Wallet & Testnet XLM Balance Strip */}
      {wallet.status === 'connected' && wallet.address && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-hairline pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#1C5542]">
              <Wallet className="h-3 w-3" />
              Freighter
            </span>

            {/* Connected Public Address (truncated + copy + full tooltip) */}
            <div
              title={wallet.address}
              className="flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-0.5 font-mono text-[11px] text-ink-primary"
            >
              <span className="text-ink-muted">WALLET</span>
              <span>{formatShortAddress(wallet.address)}</span>
              <button
                type="button"
                onClick={handleCopyWallet}
                title={`Copy ${wallet.address}`}
                className="ml-0.5 text-ink-muted hover:text-ink-primary"
              >
                {copiedWallet ? (
                  <Check className="h-3 w-3 text-[#1C5542]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            {/* Live Testnet XLM Balance */}
            <div className="flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-0.5 font-mono text-[11px] text-ink-primary">
              <span className="text-ink-muted">TESTNET</span>
              {wallet.balanceLoading ? (
                <span className="text-ink-secondary">Loading XLM…</span>
              ) : wallet.balanceError ? (
                <span className="text-[#8A2222]" title={wallet.balanceError}>
                  Balance unavailable
                </span>
              ) : wallet.balance ? (
                wallet.balance.funded ? (
                  <span className="font-semibold text-[#1C5542]">{wallet.balance.xlm} XLM</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#7A5410]">
                    <span>0.00 XLM · Unfunded Testnet</span>
                    <a
                      href={FRIENDBOT_TESTNET_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-ink-primary"
                      title="Fund this Testnet address via Stellar Friendbot"
                    >
                      Fund
                    </a>
                  </span>
                )
              ) : (
                <span className="text-ink-muted">—</span>
              )}
              <button
                type="button"
                onClick={() => void wallet.refreshBalance()}
                disabled={wallet.balanceLoading}
                title="Refresh Testnet XLM balance from Horizon"
                className="ml-0.5 text-ink-muted hover:text-ink-primary disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3 w-3 ${wallet.balanceLoading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>

            {/* Network Mismatch Warning */}
            {wallet.isNetworkMismatch && (
              <span
                className="inline-flex items-center gap-1.5 border border-[#D9BE7B] bg-[#FBF3DF] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#7A5410]"
                title={`Freighter is currently on ${wallet.network ?? 'another network'}. Switch Freighter to TESTNET.`}
              >
                <AlertTriangle className="h-3 w-3" />
                Wallet on {wallet.network || 'UNKNOWN'} · Switch to TESTNET
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleUseConnectedWallet('both')}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] transition ${
                isInspectingConnectedWallet
                  ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                  : 'border-hairline bg-paper text-ink-primary hover:border-ink-primary'
              }`}
              title="Inspect your connected Stellar address across Organizer Console, Attendee Pass, and Verification Ledger"
            >
              <UserCheck className="h-3 w-3" />
              {isInspectingConnectedWallet ? 'Inspecting Connected Wallet' : 'Use Connected Wallet'}
            </button>

            <button
              type="button"
              onClick={wallet.disconnect}
              className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary transition hover:border-[#8A2222] hover:text-[#8A2222]"
              title="Disconnect Freighter and return to read-only mode"
            >
              <LogOut className="h-3 w-3" />
              Disconnect
            </button>
          </div>
        </div>
      )}

      {/* Wallet Detection / Connection Feedback */}
      {(wallet.status === 'not_installed' || wallet.status === 'error') && wallet.errorMessage && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono text-[11px] text-[#7A5410]">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{wallet.errorMessage}</span>
            {wallet.status === 'not_installed' && (
              <a
                href={FREIGHTER_INSTALL_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 border border-[#D9BE7B] bg-[#FBF3DF] px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-[#7A5410] hover:border-ink-primary hover:text-ink-primary"
              >
                Install Freighter
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={wallet.dismissError}
            aria-label="Dismiss wallet notice"
            className="text-ink-muted hover:text-ink-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {snapshot.error && (
        <p className="mt-2 border-t border-hairline pt-2 font-mono text-[11px] text-[#7A5410]">
          RPC fallback active ({snapshot.error}). Displaying curated preview state until Testnet RPC responds.
        </p>
      )}

      {inspectorOpen && (
        <form
          onSubmit={handleApplyQuery}
          className="mt-3 space-y-3 border-t border-hairline pt-3"
        >
          {/* Preset Contract Switcher (persisted in localStorage, zero redeploy needed) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted mr-1">
                Testnet Deployments:
              </span>
              {KNOWN_TESTNET_CONTRACTS.map((preset) => {
                const active = query.contractId === preset.contractId;
                return (
                  <button
                    key={preset.contractId}
                    type="button"
                    onClick={() => handleSelectPreset(preset.contractId, preset.defaultEventId)}
                    className={`border px-2 py-0.5 font-mono text-[10px] transition ${
                      active
                        ? 'border-ink-primary bg-ink-primary text-paper'
                        : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {wallet.status === 'connected' && wallet.address && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                  Connected Wallet:
                </span>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('organizer')}
                  className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-primary hover:border-ink-primary"
                >
                  Use as Organizer
                </button>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('attendee')}
                  className="border border-hairline bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-primary hover:border-ink-primary"
                >
                  Use as Attendee
                </button>
                <button
                  type="button"
                  onClick={() => handleUseConnectedWallet('both')}
                  className="border border-ink-primary bg-ink-primary px-2 py-0.5 font-mono text-[10px] text-paper hover:bg-ink-secondary"
                >
                  Use Connected Wallet
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Contract ID (C...) · Saved Locally
              </label>
              <input
                type="text"
                value={contractInput}
                onChange={(e) => setContractInput(e.target.value)}
                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Organizer Address (G...)
              </label>
              <input
                type="text"
                value={orgInput}
                onChange={(e) => setOrgInput(e.target.value)}
                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Attendee Address (G...)
              </label>
              <input
                type="text"
                value={attInput}
                onChange={(e) => setAttInput(e.target.value)}
                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
              />
            </div>
            <div className="md:col-span-2 flex flex-col justify-between">
              <label className="block font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Event ID
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={eventInput}
                  onChange={(e) => setEventInput(e.target.value)}
                  className="w-full border border-hairline bg-paper px-2 py-1.5 font-mono text-xs text-ink-primary focus:border-ink-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center border border-ink-primary bg-ink-primary px-2.5 py-1.5 font-mono text-xs text-paper hover:bg-ink-secondary"
                  title="Query Stellar Testnet RPC"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {validationError && (
            <p className="font-mono text-[11px] text-[#8A2222]">{validationError}</p>
          )}
        </form>
      )}
    </section>
  );
}
