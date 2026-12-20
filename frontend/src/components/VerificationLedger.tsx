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

const FILTER_TABS: Array<{
  id: LedgerFilter;
  label: string;
  dotColor?: string;
  activeDotColor?: string;
}> = [
  { id: 'all', label: 'Toda la actividad' },
  { id: 'checkin', label: 'Check-ins', dotColor: '#2f7d4f', activeDotColor: '#4fb87a' },
  { id: 'tier_update', label: 'Cambios de nivel', dotColor: '#111827', activeDotColor: '#e4dfcf' },
  { id: 'fee', label: 'Comisiones', dotColor: '#c9a227', activeDotColor: '#c9a227' },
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
  const tierCommittedCount = entries.filter((e) => e.status === 'Tier Committed').length;
  const feeSettledCount = entries.filter((e) => e.status === 'Fee Settled').length;
  const totalFeesXlm = entries.reduce((sum, e) => sum + e.feeXlm, 0);

  const activitySegments: Array<{
    status: LedgerEntry['status'];
    label: string;
    count: number;
    pct: number;
    color: string;
  }> = (
    [
      { status: 'Validated', label: 'VALIDADO', count: validatedCount, color: '#2f7d4f' },
      { status: 'Excluded', label: 'EXCLUIDO', count: excludedCount, color: '#9f2c2c' },
      { status: 'Tier Committed', label: 'NIVEL CONFIRMADO', count: tierCommittedCount, color: '#111827' },
      { status: 'Fee Settled', label: 'COMISIÓN LIQUIDADA', count: feeSettledCount, color: '#c9a227' },
    ] as const
  ).map((seg) => ({
    ...seg,
    pct: entries.length > 0 ? Math.round((seg.count / entries.length) * 100) : 0,
  }));

  // Group entries chronologically by date (YYYY-MM-DD) + cumulative XLM fees
  const dailyTimeline = (() => {
    const byDate = new Map<string, { date: string; count: number; feesXlm: number }>();
    for (const entry of entries) {
      const date = entry.timestamp.slice(0, 10) || 'Sin fecha';
      const existing = byDate.get(date);
      if (existing) {
        existing.count += 1;
        existing.feesXlm += entry.feeXlm;
      } else {
        byDate.set(date, { date, count: 1, feesXlm: entry.feeXlm });
      }
    }

    const sorted = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    let runningFees = 0;
    return sorted.map((point) => {
      runningFees += point.feesXlm;
      return {
        ...point,
        shortLabel: point.date.length >= 10 ? point.date.slice(5) : point.date,
        cumulativeFeesXlm: Number(runningFees.toFixed(4)),
      };
    });
  })();

  const maxDailyCount = Math.max(...dailyTimeline.map((d) => d.count), 1);
  const maxCumulativeFees = Math.max(...dailyTimeline.map((d) => d.cumulativeFeesXlm), 0.1);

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

      {/* Activity Balance Segmented Bar */}
      <section aria-label="Balance de actividad" className="ledger-card px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
            Balance de actividad
          </span>
          <span className="font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
            {entries.length} {entries.length === 1 ? 'registro total' : 'registros totales'}
          </span>
        </div>

        <div
          role="img"
          aria-label={`Balance de actividad: ${activitySegments
            .map((s) => `${s.label} ${s.count} (${s.pct}%)`)
            .join(', ')}`}
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted p-0.5 gap-0.5"
        >
          {entries.length === 0 ? (
            <div className="h-full w-full rounded-full bg-hairline" />
          ) : (
            activitySegments.map((seg) => {
              if (seg.count === 0) return null;
              const widthPct = (seg.count / entries.length) * 100;
              return (
                <div
                  key={seg.status}
                  title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                />
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-ink-secondary">
          {activitySegments.map((seg) => (
            <span key={seg.status} className="inline-flex items-center gap-1.5 tabular-nums">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="font-mono text-[10px] tracking-[0.04em]">{seg.label}</span>
              <strong className="font-mono text-ink-primary">{seg.count}</strong>
              <span className="text-ink-muted">({seg.pct}%)</span>
            </span>
          ))}
        </div>
      </section>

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

      {/* Mini Accessible SVG Chart: Daily Activity Pace + Cumulative XLM Fees */}
      {dailyTimeline.length > 0 && (
        <section
          aria-label="Ritmo por fecha y comisiones acumuladas"
          className="ledger-card px-6 py-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                Evolución cronológica
              </span>
              <h2 className="mt-0.5 font-editorial text-base font-bold text-ink-primary">
                Ritmo por fecha y comisiones acumuladas
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-ink-primary" />
                <span>Registros / fecha</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-brand-gold" />
                <span>Acumulado XLM</span>
              </span>
              <span className="rounded-full border border-hairline bg-paper px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
                Total: {totalFeesXlm.toFixed(2)} XLM
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 560 144"
              role="img"
              aria-label={`Actividad por fecha y comisiones acumuladas: ${dailyTimeline
                .map(
                  (d) =>
                    `${d.date}: ${d.count} registros, acumulado ${d.cumulativeFeesXlm.toFixed(2)} XLM`,
                )
                .join('; ')}`}
              className="h-[144px] w-full min-w-[340px]"
            >
              {/* Horizontal reference lines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = 108 - ratio * 78;
                const countTick = Math.round(ratio * maxDailyCount);
                return (
                  <g key={ratio}>
                    <line
                      x1="34"
                      y1={y}
                      x2="512"
                      y2={y}
                      stroke="#e4dfcf"
                      strokeWidth="1"
                      strokeDasharray={ratio === 0 ? undefined : '3 4'}
                    />
                    <text
                      x="26"
                      y={y + 4}
                      textAnchor="end"
                      fill="#6b7280"
                      fontFamily="'JetBrains Mono', ui-monospace, monospace"
                      fontSize="10"
                    >
                      {countTick}
                    </text>
                  </g>
                );
              })}

              {/* Right-axis cumulative XLM max indicator */}
              <text
                x="552"
                y="34"
                textAnchor="end"
                fill="#9a7b12"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
                fontSize="10"
              >
                {`${totalFeesXlm.toFixed(2)}`}
              </text>
              <text
                x="552"
                y="45"
                textAnchor="end"
                fill="#9a7b12"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
                fontSize="9"
              >
                XLM
              </text>

              {/* Daily activity bars */}
              {dailyTimeline.map((point, idx) => {
                const slotWidth = 468 / dailyTimeline.length;
                const barWidth = Math.min(40, slotWidth * 0.42);
                const centerX = 40 + slotWidth * idx + slotWidth / 2;
                const x = centerX - barWidth / 2;
                const barHeight = Math.max(8, Math.round((point.count / maxDailyCount) * 78));
                const y = 108 - barHeight;

                return (
                  <g key={point.date}>
                    <title>
                      {`${point.date} · ${point.count} ${
                        point.count === 1 ? 'registro' : 'registros'
                      } · Comisiones del día: ${point.feesXlm.toFixed(
                        2,
                      )} XLM · Acumulado: ${point.cumulativeFeesXlm.toFixed(2)} XLM`}
                    </title>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="5"
                      fill="#111827"
                      fillOpacity="0.88"
                    />
                    <text
                      x={centerX}
                      y={y - 6}
                      textAnchor="middle"
                      fill="#111827"
                      fontFamily="'JetBrains Mono', ui-monospace, monospace"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {point.count}
                    </text>
                    <text
                      x={centerX}
                      y="128"
                      textAnchor="middle"
                      fill="#4b5563"
                      fontFamily="'JetBrains Mono', ui-monospace, monospace"
                      fontSize="10"
                    >
                      {point.shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Cumulative XLM fees gold line + nodes */}
              {dailyTimeline.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#c9a227"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={dailyTimeline
                    .map((point, idx) => {
                      const slotWidth = 468 / dailyTimeline.length;
                      const cx = 40 + slotWidth * idx + slotWidth / 2;
                      const cy =
                        108 - Math.round((point.cumulativeFeesXlm / maxCumulativeFees) * 72);
                      return `${cx},${cy}`;
                    })
                    .join(' ')}
                />
              )}

              {dailyTimeline.map((point, idx) => {
                const slotWidth = 468 / dailyTimeline.length;
                const cx = 40 + slotWidth * idx + slotWidth / 2;
                const cy = 108 - Math.round((point.cumulativeFeesXlm / maxCumulativeFees) * 72);
                return (
                  <circle
                    key={`fee-${point.date}`}
                    cx={cx}
                    cy={cy}
                    r="4"
                    fill="#fdfcf8"
                    stroke="#c9a227"
                    strokeWidth="2.2"
                  >
                    <title>{`${point.date} · Acumulado: ${point.cumulativeFeesXlm.toFixed(2)} XLM`}</title>
                  </circle>
                );
              })}
            </svg>
          </div>
        </section>
      )}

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
                  {tab.dotColor && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: active ? tab.activeDotColor : tab.dotColor }}
                    />
                  )}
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
