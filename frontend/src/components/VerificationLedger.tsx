import { useState } from 'react';
import { Check, Coins, Copy, ShieldAlert, UserCheck } from 'lucide-react';
import type { LedgerCategory, LedgerEntry } from '../types/meritgate';
import {
  formatShortAddress,
  formatShortHash,
  type DataSourceMode,
  type OnChainEventRecord,
} from '../lib/sorobanClient';

type LedgerFilter = 'all' | LedgerCategory;

const FILTER_TABS: Array<{ id: LedgerFilter; label: string }> = [
  { id: 'all', label: 'All activity' },
  { id: 'checkin', label: 'Check-ins' },
  { id: 'tier_update', label: 'Tier updates' },
  { id: 'fee', label: 'Fees' },
];

interface VerificationLedgerProps {
  entries: LedgerEntry[];
  dataSource: DataSourceMode;
  liveEvent: OnChainEventRecord | null;
}

export function VerificationLedger({
  entries,
  dataSource,
  liveEvent,
}: VerificationLedgerProps) {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const validatedCount = entries.filter((e) => e.status === 'Validated').length;
  const excludedCount = entries.filter((e) => e.status === 'Excluded').length;
  const totalFeesXlm = entries.reduce((sum, e) => sum + e.feeXlm, 0);

  const countByTab = (tabId: LedgerFilter) =>
    tabId === 'all' ? entries.length : entries.filter((e) => e.category === tabId).length;

  const filteredEntries =
    filter === 'all' ? entries : entries.filter((e) => e.category === filter);

  const handleCopyHash = async (entryId: string, hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedId(entryId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const emptyMessage =
    filter === 'fee'
      ? 'No fee settlements recorded yet. Exhaust the free event quota in Organizer Console to trigger pay-per-validated-attendee fees.'
      : filter === 'tier_update'
        ? 'No AI tier updates recorded yet. Submit a post-event review in Organizer Console to commit an audited tier transition.'
        : 'No matching verification entries recorded for this filter.';

  const statusBadgeClass = (status: LedgerEntry['status']) => {
    switch (status) {
      case 'Validated':
        return 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]';
      case 'Excluded':
        return 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]';
      case 'Tier Committed':
        return 'border-[#BFCAD6] bg-[#EEF1F5] text-[#334150]';
      case 'Fee Settled':
        return 'border-[#D9BE7B] bg-[#FBF3DF] text-[#7A5410]';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Immutable Audit Trail · Stellar Soroban ·{' '}
          {dataSource === 'live_rpc' ? 'Live Testnet RPC' : 'Preview Mode'}
        </span>
        <h1 className="font-editorial text-2xl sm:text-3xl font-medium">Verification Ledger</h1>
        {dataSource === 'live_rpc' && liveEvent && (
          <p className="mt-1 font-mono text-xs text-ink-secondary">
            ON-CHAIN EVENT #{liveEvent.eventId} ({liveEvent.closed ? 'CLOSED' : 'OPEN'}) ·{' '}
            {liveEvent.validatedCheckins} VALIDATED · {liveEvent.excludedAttempts} EXCLUDED ·{' '}
            {liveEvent.totalFeesCollectedXlm.toFixed(2)} XLM COLLECTED
          </p>
        )}
      </div>

      {/* KPI Metric Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
              Validated Check-Ins
            </span>
            <UserCheck className="h-4 w-4 text-[#1C5542]" />
          </div>
          <p className="mt-2 font-editorial text-4xl font-medium text-ink-primary">
            {validatedCount}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Admitted attendees meeting event tier thresholds
          </p>
        </div>

        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
              Excluded Attempts
            </span>
            <ShieldAlert className="h-4 w-4 text-[#8A2222]" />
          </div>
          <p className="mt-2 font-editorial text-4xl font-medium text-ink-primary">
            {excludedCount}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Blocked by Restricted status or minimum tier gate
          </p>
        </div>

        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
              Fee Settlements
            </span>
            <Coins className="h-4 w-4 text-[#7A5410]" />
          </div>
          <p className="mt-2 font-editorial text-4xl font-medium text-ink-primary">
            {totalFeesXlm.toFixed(2)}
            <span className="ml-1 font-mono text-sm text-ink-muted">XLM</span>
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Settled after organizer free-event quota exhaustion
          </p>
        </div>
      </section>

      {/* Filter Tabs + Ledger Table */}
      <section className="ledger-card">
        <div className="flex flex-col gap-3 border-b border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              const count = countByTab(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs transition tabular-nums ${
                    active
                      ? 'border-ink-primary bg-ink-primary text-paper'
                      : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] ${
                      active ? 'text-paper/75' : 'text-ink-muted'
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {filteredEntries.length} ENTRIES
          </span>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-editorial text-lg font-medium text-ink-primary">
              No ledger entries for this category
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
              {emptyMessage}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-hairline bg-paper font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                    <th className="px-5 py-3 font-medium">Timestamp</th>
                    <th className="px-5 py-3 font-medium">Event / Action</th>
                    <th className="px-5 py-3 font-medium">Attendee</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Audit / Tx Hash</th>
                    <th className="px-5 py-3 text-right font-medium">Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-sm">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-paper/60 transition-colors">
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                        {entry.timestamp}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-ink-primary">{entry.eventTitle}</p>
                        <p className="text-xs text-ink-secondary">{entry.detail}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-ink-primary">{entry.subjectName}</p>
                        <p className="font-mono text-[11px] text-ink-muted" title={entry.subjectAddress}>
                          {formatShortAddress(entry.subjectAddress)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block border px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] ${statusBadgeClass(
                            entry.status,
                          )}`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-primary whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleCopyHash(entry.id, entry.hash)}
                          title={`Copy full hash: ${entry.hash}`}
                          className="inline-flex items-center gap-1.5 text-ink-primary transition hover:text-ink-secondary"
                        >
                          <span>{formatShortHash(entry.hash)}</span>
                          {copiedId === entry.id ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-[#1C5542]">
                              <Check className="h-3 w-3" />
                              Copied
                            </span>
                          ) : (
                            <Copy className="h-3 w-3 text-ink-muted" />
                          )}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                        {entry.feeXlm > 0 ? (
                          <span className="font-medium text-[#7A5410]">
                            {entry.feeXlm.toFixed(2)} XLM
                          </span>
                        ) : (
                          <span className="text-ink-muted">0.00 XLM</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-hairline md:hidden">
              {filteredEntries.map((entry) => (
                <div key={entry.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink-primary">{entry.eventTitle}</p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {entry.timestamp}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] ${statusBadgeClass(
                        entry.status,
                      )}`}
                    >
                      {entry.status}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">{entry.detail}</p>
                  <div className="flex items-center justify-between border-t border-hairline pt-2 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => void handleCopyHash(entry.id, entry.hash)}
                      title={`Copy full hash: ${entry.hash}`}
                      className="inline-flex items-center gap-1 text-ink-muted transition hover:text-ink-primary"
                    >
                      <span>{formatShortHash(entry.hash)}</span>
                      {copiedId === entry.id ? (
                        <Check className="h-3 w-3 text-[#1C5542]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                    <span
                      className={`tabular-nums ${
                        entry.feeXlm > 0 ? 'text-[#7A5410] font-medium' : 'text-ink-muted'
                      }`}
                    >
                      {entry.feeXlm.toFixed(2)} XLM
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
