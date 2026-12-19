import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Coins,
  Copy,
  ExternalLink,
  ShieldAlert,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import type { LedgerCategory, LedgerEntry } from '../types/meritgate';
import {
  formatShortAddress,
  formatShortHash,
  type DataSourceMode,
  type OnChainEventRecord,
} from '../lib/sorobanClient';
import type { ReconciliationReport } from '../lib/ledgerReconciliation';

type LedgerFilter = 'all' | LedgerCategory;

const FILTER_TABS: Array<{ id: LedgerFilter; label: string }> = [
  { id: 'all', label: 'Toda la actividad' },
  { id: 'checkin', label: 'Check-ins' },
  { id: 'tier_update', label: 'Cambios de nivel' },
  { id: 'fee', label: 'Comisiones' },
];

const STATUS_LABELS: Record<LedgerEntry['status'], string> = {
  Validated: 'Validado',
  Excluded: 'Excluido',
  'Tier Committed': 'Nivel Confirmado',
  'Fee Settled': 'Comisión Liquidada',
};

interface VerificationLedgerProps {
  entries: LedgerEntry[];
  dataSource: DataSourceMode;
  liveEvent: OnChainEventRecord | null;
  reconciliation?: ReconciliationReport;
}

export function VerificationLedger({
  entries,
  dataSource,
  liveEvent,
  reconciliation,
}: VerificationLedgerProps) {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [techDetailsOpen, setTechDetailsOpen] = useState<boolean>(false);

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
      ? 'Todavía no hay liquidaciones de comisiones. Agotá el cupo gratuito en la Consola de Organizador o enviá un pago en Testnet para registrar movimientos.'
      : filter === 'tier_update'
        ? 'Todavía no hay actualizaciones de nivel con IA. Enviá una reseña post-evento en la Consola de Organizador para confirmar un cambio auditado.'
        : 'No hay registros de verificación que coincidan con este filtro.';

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
    <div className="space-y-7">
      <div>
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">
          Registro de ingresos y evaluaciones
        </span>
        <h1 className="mg-dashboard-h1 mt-1.5">
          Historial de{' '}
          <span className="font-accent italic font-normal text-brand-gold underline decoration-brand-gold decoration-2 underline-offset-[6px]">
            Actividad.
          </span>
        </h1>
        {dataSource === 'live_rpc' && liveEvent && (
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <p className="text-xs text-ink-secondary tabular-nums">
              Evento #{liveEvent.eventId} ({liveEvent.closed ? 'Finalizado' : 'En curso'}) ·{' '}
              {liveEvent.validatedCheckins} acreditados · {liveEvent.excludedAttempts} sin acceso
            </p>
            {reconciliation && (
              <button
                type="button"
                onClick={() => setTechDetailsOpen((v) => !v)}
                aria-expanded={techDetailsOpen}
                className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-muted transition hover:border-ink-primary hover:text-ink-primary"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Detalle técnico</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${techDetailsOpen ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </div>
        )}

        {techDetailsOpen && reconciliation && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-[11px] text-ink-secondary space-y-1"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              Reconciliación on-chain · Estado: {reconciliation.status}
            </p>
            {reconciliation.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        )}
      </div>

      {/* KPI Metric Strip */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="ledger-card p-6">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">Ingresos Confirmados</span>
            <UserCheck className="h-4 w-4 text-[#1C5542]" />
          </div>
          <p className="mt-3 font-editorial text-4xl font-semibold text-ink-primary tabular-nums">
            {validatedCount}
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary">
            Invitados acreditados en puerta
          </p>
        </div>

        <div className="ledger-card p-6">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">Accesos Bloqueados</span>
            <ShieldAlert className="h-4 w-4 text-[#8A2222]" />
          </div>
          <p className="mt-3 font-editorial text-4xl font-semibold text-ink-primary tabular-nums">
            {excludedCount}
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary">
            Invitados sin acceso por regla del encuentro
          </p>
        </div>

        <div className="ledger-card p-6">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-medium">Pagos Registrados</span>
            <Coins className="h-4 w-4 text-[#7A5410]" />
          </div>
          <p className="mt-3 font-editorial text-4xl font-semibold text-ink-primary tabular-nums">
            {totalFeesXlm.toFixed(2)}
            <span className="ml-1.5 font-mono text-sm font-normal text-ink-muted">XLM</span>
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary">
            Liquidado tras agotar el cupo gratuito o pagos Testnet
          </p>
        </div>
      </section>

      {/* Filter Tabs + Ledger Table */}
      <section className="ledger-card-elevated">
        <div className="flex flex-col gap-3 border-b border-hairline/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              const count = countByTab(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition tabular-nums ${
                    active
                      ? 'border-ink-primary bg-ink-primary font-semibold text-white'
                      : 'border-ink-primary/80 bg-surface font-medium text-ink-primary hover:bg-muted'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] ${
                      active ? 'text-white/75' : 'text-ink-muted'
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {filteredEntries.length} registros
          </span>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-editorial text-lg font-medium text-ink-primary">
              Sin registros en esta categoría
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
                    <th className="px-5 py-3 font-medium">Fecha y Hora</th>
                    <th className="px-5 py-3 font-medium">Evento / Acción</th>
                    <th className="px-5 py-3 font-medium">Asistente</th>
                    <th className="px-5 py-3 font-medium">Estado</th>
                    <th className="px-5 py-3 font-medium">Hash de Auditoría / TX</th>
                    <th className="px-5 py-3 text-right font-medium">Comisión</th>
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
                          {STATUS_LABELS[entry.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-primary whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyHash(entry.id, entry.hash)}
                            title={`Copiar hash completo: ${entry.hash}`}
                            className="inline-flex items-center gap-1.5 text-ink-primary transition hover:text-ink-secondary"
                          >
                            <span>{formatShortHash(entry.hash)}</span>
                            {copiedId === entry.id ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-[#1C5542]">
                                <Check className="h-3 w-3" />
                                Copiado
                              </span>
                            ) : (
                              <Copy className="h-3 w-3 text-ink-muted" />
                            )}
                          </button>
                          {entry.explorerUrl && (
                            <a
                              href={entry.explorerUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Verificar transacción en Stellar Expert Testnet"
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#1C5542] underline underline-offset-2 hover:text-ink-primary"
                            >
                              <span>Explorer</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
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
                      {STATUS_LABELS[entry.status]}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">{entry.detail}</p>
                  <div className="flex items-center justify-between border-t border-hairline pt-2 font-mono text-[11px]">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyHash(entry.id, entry.hash)}
                        title={`Copiar hash completo: ${entry.hash}`}
                        className="inline-flex items-center gap-1 text-ink-muted transition hover:text-ink-primary"
                      >
                        <span>{formatShortHash(entry.hash)}</span>
                        {copiedId === entry.id ? (
                          <Check className="h-3 w-3 text-[#1C5542]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      {entry.explorerUrl && (
                        <a
                          href={entry.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#1C5542] underline"
                        >
                          <span>Explorer</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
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
