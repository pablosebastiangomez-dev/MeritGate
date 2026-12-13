import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  formatShortAddress,
  getContractExplorerUrl,
  isValidStellarPublicKey,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';
import type { SorobanQueryParams } from '../hooks/useSorobanState';

interface TestnetStatusBarProps {
  snapshot: LiveSorobanSnapshot;
  query: SorobanQueryParams;
  loading: boolean;
  onRefresh: () => void;
  onUpdateQuery: (next: Partial<SorobanQueryParams>) => void;
}

export function TestnetStatusBar({
  snapshot,
  query,
  loading,
  onRefresh,
  onUpdateQuery,
}: TestnetStatusBarProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [orgInput, setOrgInput] = useState<string>(query.organizerAddress);
  const [attInput, setAttInput] = useState<string>(query.attendeeAddress);
  const [eventInput, setEventInput] = useState<string>(String(query.eventId));
  const [validationError, setValidationError] = useState<string | null>(null);

  const isLive = snapshot.dataSource === 'live_rpc';

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.contractId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleApplyQuery = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedOrg = orgInput.trim();
    const trimmedAtt = attInput.trim();
    const parsedEventId = Number(eventInput);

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
    onUpdateQuery({
      organizerAddress: trimmedOrg,
      attendeeAddress: trimmedAtt,
      eventId: parsedEventId,
    });
    setInspectorOpen(false);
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

        {/* Right: Query Toggle + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <SlidersHorizontal className="h-3 w-3" />
            {inspectorOpen ? 'Hide Query' : 'Inspect G... / Event'}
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

      {snapshot.error && (
        <p className="mt-2 border-t border-hairline pt-2 font-mono text-[11px] text-[#7A5410]">
          RPC fallback active ({snapshot.error}). Displaying curated preview state until Testnet RPC responds.
        </p>
      )}

      {inspectorOpen && (
        <form
          onSubmit={handleApplyQuery}
          className="mt-3 grid grid-cols-1 gap-3 border-t border-hairline pt-3 md:grid-cols-12"
        >
          <div className="md:col-span-5">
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
          <div className="md:col-span-5">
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

          {validationError && (
            <p className="md:col-span-12 font-mono text-[11px] text-[#8A2222]">{validationError}</p>
          )}
        </form>
      )}
    </section>
  );
}
