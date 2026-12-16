import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AttendeeProfile, UpcomingEvent } from '../types/meritgate';
import { TIER_RANK } from '../types/meritgate';
import {
  formatShortAddress,
  formatShortHash,
  type DataSourceMode,
  type OnChainAttendeeRecord,
  type OnChainEventRecord,
} from '../lib/sorobanClient';
import { TIER_LABELS, TierBadge } from './TierBadge';

interface AttendeePassProps {
  attendees: AttendeeProfile[];
  selectedAttendeeId: string;
  upcomingEvents: UpcomingEvent[];
  dataSource: DataSourceMode;
  liveAttendee: OnChainAttendeeRecord | null;
  liveEvent: OnChainEventRecord | null;
  liveEligible: boolean | null;
  onSwitchToOrganizer?: () => void;
  onOpenPrivacy?: () => void;
}

export function AttendeePass({
  attendees,
  selectedAttendeeId,
  upcomingEvents,
  dataSource,
  liveAttendee,
  liveEvent,
  liveEligible,
  onSwitchToOrganizer,
  onOpenPrivacy,
}: AttendeePassProps) {
  const [copiedField, setCopiedField] = useState<'address' | 'hash' | null>(null);
  const attendee = attendees.find((a) => a.id === selectedAttendeeId) ?? attendees[0];

  const handleCopy = async (field: 'address' | 'hash', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const trustBarColor =
    attendee.tier === 'Gold'
      ? 'bg-[#B37D1B]'
      : attendee.tier === 'Silver'
        ? 'bg-[#566779]'
        : attendee.tier === 'New'
          ? 'bg-[#2A7A5E]'
          : 'bg-[#B33030]';

  return (
    <div className="space-y-7">
      {/* Encabezado de Pase Personal (sin exponer evaluaciones de terceros) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-medium text-ink-muted">
            Mi credencial personal · Vista de invitado
          </span>
          <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-ink-primary">
            Pase de Invitado
          </h1>
        </div>
        {onSwitchToOrganizer && (
          <button
            type="button"
            onClick={onSwitchToOrganizer}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-hairline bg-white px-4 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ir al espacio de organizador
          </button>
        )}
      </div>

      {/* Aviso de privacidad y alcance personal del invitado */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-white/85 px-4 py-3 text-xs text-ink-secondary">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
          <span>
            <strong>Vista confidencial:</strong> solo vos podés consultar tu propio pase, tu nivel de acceso y tus próximos encuentros. Las evaluaciones de otros asistentes no son visibles.
          </span>
        </div>
        {onOpenPrivacy && (
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="font-medium text-ink-primary underline underline-offset-2 hover:text-ink-secondary"
          >
            Privacidad y Términos
          </button>
        )}
      </div>

      {/* Banner de estado on-chain en vivo */}
      {dataSource === 'live_rpc' && liveAttendee && (
        <section className="ledger-card bg-paper px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#1C5542]">
                  Estado On-Chain en Vivo (Testnet)
                </span>
                <TierBadge tier={liveAttendee.tier} />
                <span className="font-mono text-xs text-ink-primary">
                  CONFIANZA {liveAttendee.trustScore}/100
                </span>
              </div>
              <p className="font-mono text-xs text-ink-muted">
                {formatShortAddress(liveAttendee.address)} · {liveAttendee.validatedCheckins}{' '}
                check-ins · {liveAttendee.excludedAttempts} intentos excluidos · HASH{' '}
                {formatShortHash(liveAttendee.lastAuditHash)}
              </p>
            </div>
            {liveEvent && (
              <span
                className={`inline-flex items-center gap-1.5 self-start sm:self-center border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] ${
                  liveEligible
                    ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                    : 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                }`}
              >
                Evento #{liveEvent.eventId}: {liveEligible ? 'Elegible' : liveEvent.closed ? 'Cerrado' : 'Restringido'}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Tarjeta principal del pase + Resumen IA */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <section className="ledger-card-elevated p-6 sm:p-7 lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-ink-muted">
                  Titular del pase
                </span>
                <h2 className="mt-1 font-editorial text-2xl font-semibold text-ink-primary">
                  {attendee.displayName}
                </h2>
                <button
                  type="button"
                  onClick={() => void handleCopy('address', attendee.walletAddress)}
                  title={`Copiar ${attendee.walletAddress}`}
                  className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted transition hover:text-ink-primary"
                >
                  <span>{formatShortAddress(attendee.walletAddress)}</span>
                  {copiedField === 'address' ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-[#1C5542]">
                      <Check className="h-3 w-3" />
                      Copiado
                    </span>
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
              <TierBadge tier={attendee.tier} size="md" />
            </div>

            <div className="grid grid-cols-2 gap-3 border-y border-hairline py-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                  Índice de Confianza
                </span>
                <p className="mt-1 font-editorial text-4xl font-medium leading-none text-ink-primary tabular-nums">
                  {attendee.trustScore}
                  <span className="font-mono text-sm text-ink-muted"> /100</span>
                </p>
                <div
                  className="mt-2.5 h-1.5 w-full overflow-hidden border border-hairline bg-paper"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full transition-all duration-300 ${trustBarColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, attendee.trustScore))}%` }}
                  />
                </div>
              </div>
              <div className="border-l border-hairline pl-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                  Eventos Validados
                </span>
                <p className="mt-1 font-editorial text-4xl font-medium leading-none text-ink-primary tabular-nums">
                  {attendee.validatedCheckins}
                </p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  Portable On-Chain
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 bg-paper border border-hairline p-3 font-mono text-[11px]">
            <div className="flex items-center justify-between text-ink-muted">
              <span>ÚLTIMO HASH DE AUDITORÍA</span>
              <span>{attendee.lastAuditDate}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-ink-primary" title={attendee.lastAuditHash}>
                {formatShortHash(attendee.lastAuditHash)}
              </p>
              <button
                type="button"
                onClick={() => void handleCopy('hash', attendee.lastAuditHash)}
                title={`Copiar ${attendee.lastAuditHash}`}
                className="inline-flex shrink-0 items-center gap-1 text-ink-muted transition hover:text-ink-primary"
              >
                {copiedField === 'hash' ? (
                  <>
                    <Check className="h-3 w-3 text-[#1C5542]" />
                    <span className="text-[10px] text-[#1C5542]">Copiado</span>
                  </>
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Resumen de Confianza sintetizado por IA */}
        <section className="ledger-card p-6 sm:p-7 lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ink-primary" />
              <h3 className="font-editorial text-lg font-semibold text-ink-primary">
                Resumen de Participación
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-ink-primary">{attendee.aiSummary}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 border-t border-hairline pt-5">
            <div className="border border-hairline bg-paper p-3.5">
              <span className="text-[11px] font-medium text-ink-muted">
                Filtro de sesgo
              </span>
              <p className="mt-1 font-mono text-xs text-ink-primary">Activo · Ponderado</p>
            </div>
            <div className="border border-hairline bg-paper p-3.5">
              <span className="text-[11px] font-medium text-ink-muted">
                Prueba on-chain
              </span>
              <p className="mt-1 font-mono text-xs text-ink-primary">Anclado SHA-256</p>
            </div>
            <div className="border border-hairline bg-paper p-3.5">
              <span className="text-[11px] font-medium text-ink-muted">
                Estado de acceso
              </span>
              <p className="mt-1 font-mono text-xs text-ink-primary">
                {attendee.tier === 'Restricted' ? 'Excluido' : `Admitido ≤ ${TIER_LABELS[attendee.tier]}`}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Próximos eventos + Historial verificado */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <section className="ledger-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-ink-primary" />
              <h3 className="font-editorial text-xl font-medium">Próximos Eventos Curados</h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">VERIFICACIÓN EN VIVO</span>
          </div>

          <div className="divide-y divide-hairline">
            {upcomingEvents.map((evt) => {
              const eligible =
                attendee.tier !== 'Restricted' &&
                TIER_RANK[attendee.tier] >= TIER_RANK[evt.minTier];

              return (
                <div
                  key={evt.id}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-primary">{evt.title}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {evt.organizerName} · {evt.location}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      {evt.date} · REQUIERE {TIER_LABELS[evt.minTier].toUpperCase()}+
                    </p>
                  </div>

                  {eligible ? (
                    <span className="inline-flex items-center gap-1.5 self-start sm:self-center border border-[#A7CFC0] bg-[#E8F3EE] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#1C5542]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Elegible
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 self-start sm:self-center border border-[#DFB0B0] bg-[#FBEAEA] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8A2222]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Restringido
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="ledger-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-ink-primary" />
              <h3 className="font-editorial text-xl font-medium">Historial de Eventos Verificados</h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              {attendee.eventHistory.length} REGISTROS
            </span>
          </div>

          {attendee.eventHistory.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink-primary">Todavía no hay check-ins verificados</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Los check-ins validados en eventos curados aparecerán aquí con sus hashes inmutables en Stellar.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {attendee.eventHistory.map((item) => (
                <div key={item.id} className="px-5 py-4 space-y-1.5 transition-colors hover:bg-paper/60">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink-primary">{item.eventTitle}</p>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
                        item.outcome === 'Validated'
                          ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                          : 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
                      }`}
                    >
                      {item.outcome === 'Validated' ? 'Validado' : 'Excluido'}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {item.organizerName} · {item.date}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted" title={item.txHash}>
                    TX {formatShortHash(item.txHash)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
