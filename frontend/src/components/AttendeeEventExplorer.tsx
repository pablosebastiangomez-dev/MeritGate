import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { AttendeeProfile, UpcomingEvent } from '../types/meritgate';
import { TIER_RANK } from '../types/meritgate';
import type { EventRsvpRecord } from '../lib/supabaseRepository';
import type { RsvpUiError } from '../hooks/useEventRsvps';
import { RsvpStatusBadge } from './AttendeeRsvpDashboard';
import { TIER_LABELS, TierBadge } from './TierBadge';

interface AttendeeEventExplorerProps {
  attendee: AttendeeProfile;
  events: UpcomingEvent[];
  rsvps: Record<string, EventRsvpRecord>;
  pendingEventId: string | null;
  rsvpError: RsvpUiError | null;
  loadError?: string | null;
  onConfirmRsvp: (eventId: string) => Promise<void>;
  onCancelRsvp: (eventId: string) => Promise<void>;
  onBackToPass: () => void;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractNeighborhood(evt: UpcomingEvent): string {
  if (evt.neighborhood?.trim()) {
    return evt.neighborhood.trim();
  }
  const firstSegment = evt.location.split('·')[0]?.trim();
  return firstSegment || evt.location.trim();
}

export function AttendeeEventExplorer({
  attendee,
  events,
  rsvps,
  pendingEventId,
  rsvpError,
  loadError,
  onConfirmRsvp,
  onCancelRsvp,
  onBackToPass,
}: AttendeeEventExplorerProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedChip, setSelectedChip] = useState<string>('all');

  const isEventEligible = (evt: UpcomingEvent) =>
    attendee.tier !== 'Restricted' && TIER_RANK[attendee.tier] >= TIER_RANK[evt.minTier];

  const neighborhoods = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const evt of events) {
      const hood = extractNeighborhood(evt);
      if (hood && !seen.has(hood)) {
        seen.add(hood);
        list.push(hood);
      }
    }
    return list;
  }, [events]);

  const presentTiers = useMemo(() => {
    const order: Array<Exclude<UpcomingEvent['minTier'], never>> = ['New', 'Silver', 'Gold'];
    return order.filter((tier) => events.some((evt) => evt.minTier === tier));
  }, [events]);

  const filterChips = useMemo(() => {
    const eligibleCount = events.filter(isEventEligible).length;
    const confirmedCount = events.filter((evt) => rsvps[evt.id]?.status === 'confirmed').length;
    const base = [
      { id: 'all', label: 'Todos', count: events.length },
      { id: 'eligible', label: 'Habilitados', count: eligibleCount },
      { id: 'confirmed', label: 'Mis confirmados', count: confirmedCount },
    ];
    const hoodChips = neighborhoods.map((hood) => ({
      id: `hood:${hood}`,
      label: hood,
      count: events.filter((evt) => extractNeighborhood(evt) === hood).length,
    }));
    const tierChips = presentTiers.map((tier) => ({
      id: `tier:${tier}`,
      label: `Nivel ${TIER_LABELS[tier]}`,
      count: events.filter((evt) => evt.minTier === tier).length,
    }));
    return [...base, ...hoodChips, ...tierChips];
  }, [events, neighborhoods, presentTiers, attendee.tier, rsvps]);

  const filteredEvents = useMemo(() => {
    const query = normalizeText(searchQuery.trim());

    return events.filter((evt) => {
      if (selectedChip === 'eligible' && !isEventEligible(evt)) {
        return false;
      }
      if (selectedChip === 'confirmed' && rsvps[evt.id]?.status !== 'confirmed') {
        return false;
      }
      if (selectedChip.startsWith('hood:')) {
        const targetHood = selectedChip.slice(5);
        if (extractNeighborhood(evt) !== targetHood) {
          return false;
        }
      }
      if (selectedChip.startsWith('tier:')) {
        const targetTier = selectedChip.slice(5);
        if (evt.minTier !== targetTier) {
          return false;
        }
      }

      if (!query) return true;

      const haystack = normalizeText(
        `${evt.title} ${evt.organizerName} ${evt.location} ${evt.venue ?? ''} ${evt.neighborhood ?? ''} ${evt.date} ${evt.description ?? ''} ${TIER_LABELS[evt.minTier]}`,
      );
      return haystack.includes(query);
    });
  }, [events, searchQuery, selectedChip, attendee.tier, rsvps]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedChip('all');
  };

  const hasActiveFilters = Boolean(searchQuery.trim()) || selectedChip !== 'all';

  return (
    <div className="space-y-7">
      {/* Top Back Bar + Attendee Tier Context */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <button
          type="button"
          onClick={onBackToPass}
          className="inline-flex items-center gap-2 rounded-full border border-ink-primary bg-white px-4 py-1.5 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-paper"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver a Mi Pase</span>
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs text-ink-secondary">
          <span>Tu nivel actual:</span>
          <TierBadge tier={attendee.tier} />
        </div>
      </div>

      {/* Editorial Header */}
      <section className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-gold-border/80 bg-white px-3.5 py-1.5 text-xs font-medium text-ink-secondary shadow-[0_1px_2px_rgba(15,27,45,0.03)]">
          <Sparkles className="h-3.5 w-3.5 text-brand-gold" />
          <span>Explorador de encuentros · Vista personal</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl font-bold leading-[1.1] tracking-tight text-brand-navy">
          Buscá y descubrí{' '}
          <span className="font-accent italic font-normal underline decoration-brand-gold decoration-2 underline-offset-4">
            próximos encuentros.
          </span>
        </h1>

        <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-ink-secondary">
          Filtrá por nombre, sede, barrio o fecha y confirmá al instante qué encuentros están
          habilitados para tu pase actual.
        </p>
      </section>

      {/* Search & Filter Controls */}
      <section className="ledger-card-elevated space-y-4 p-5 sm:p-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, sede, barrio o fecha..."
            aria-label="Buscar encuentros por nombre, sede, barrio o fecha"
            className="w-full rounded-full border border-hairline bg-paper py-3 pl-11 pr-10 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-ink-primary focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted transition hover:bg-muted hover:text-ink-primary"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filtros rápidos de encuentros"
            className="flex flex-wrap items-center gap-2"
          >
            {filterChips.map((chip) => {
              const active = selectedChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedChip(chip.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition tabular-nums ${
                    active
                      ? 'border-brand-gold/60 bg-brand-navy font-medium text-paper'
                      : 'border-hairline bg-paper text-ink-secondary hover:border-brand-gold-border hover:text-brand-navy'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? 'text-paper/75' : 'text-ink-muted'
                    }`}
                  >
                    ({chip.count})
                  </span>
                </button>
              );
            })}
          </div>

          <span
            role="status"
            aria-live="polite"
            className="font-mono text-[11px] text-ink-muted tabular-nums"
          >
            {filteredEvents.length} de {events.length} encuentros
          </span>
        </div>
      </section>

      {/* Global RSVP Load Error (never fails silently) */}
      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#DFB0B0] bg-[#FBEAEA] px-4 py-3 text-xs text-[#8A2222]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Matching Events List / Empty State */}
      {filteredEvents.length === 0 ? (
        <section className="ledger-card-elevated px-6 py-12 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted">
            <Search className="h-5 w-5" />
          </div>
          <p className="font-editorial text-lg font-semibold text-ink-primary">
            No encontramos encuentros con esos criterios
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-ink-secondary">
            Probá buscando otro barrio, sede o fecha, o limpiá los filtros activos para ver todos
            los encuentros disponibles.
          </p>
          {hasActiveFilters && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-5 py-2 text-xs font-medium text-paper transition hover:bg-ink-secondary"
              >
                <X className="h-3.5 w-3.5" />
                <span>Limpiar filtros</span>
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredEvents.map((evt) => {
            const eligible = isEventEligible(evt);
            const rsvpRecord = rsvps[evt.id];
            const isConfirmed = rsvpRecord?.status === 'confirmed';
            const isSaving = pendingEventId === evt.id;
            const cardError = rsvpError?.eventId === evt.id ? rsvpError.message : null;

            return (
              <article
                key={evt.id}
                className={`ledger-card-elevated flex flex-col justify-between gap-4 p-6 transition ${
                  isConfirmed
                    ? 'border-[#15803D]/50 ring-1 ring-[#15803D]/15'
                    : 'hover:border-ink-primary/40'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-medium text-ink-muted">{evt.organizerName}</p>
                        {evt.createdInSession && (
                          <span className="inline-flex items-center rounded-full border border-[#D9BE7B] bg-[#FBF3DF] px-2 py-0.5 text-[10px] font-semibold text-[#7A5410]">
                            Nuevo en tu sesión
                          </span>
                        )}
                      </div>
                      <h2 className="mt-0.5 font-editorial text-lg font-bold leading-snug text-ink-primary">
                        {evt.title}
                      </h2>
                    </div>

                    {rsvpRecord?.status === 'pending' || rsvpRecord?.status === 'rejected' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <RsvpStatusBadge status={rsvpRecord.status} />
                      <span className="text-[11px] text-ink-muted">
                        {rsvpRecord.status === 'pending'
                          ? 'Solicitud en revisión por el organizador'
                          : 'Inscripción no aprobada'}
                      </span>
                    </div>
                  ) : eligible ? (
                      <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#A7CFC0] bg-[#E8F3EE] px-3 py-1 text-xs font-medium text-[#1C5542]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Habilitado
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-1 text-xs font-medium text-[#8A2222]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Sin acceso
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-ink-secondary">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C89D3C]" />
                      <span>{evt.location}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                      <span>{evt.date}</span>
                    </p>
                    {evt.maxCapacity && (
                      <p className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                        <span>Cupo máximo: {evt.maxCapacity} lugares</span>
                      </p>
                    )}
                  </div>

                  {evt.description && (
                    <p className="text-xs leading-relaxed text-ink-secondary">{evt.description}</p>
                  )}
                </div>

                {/* Tier Comparison & Interactive RSVP Action Footer */}
                <div className="space-y-3 border-t border-hairline/80 pt-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-secondary">
                      Requiere:{' '}
                      <strong className="font-semibold text-ink-primary">
                        Nivel {TIER_LABELS[evt.minTier]}+
                      </strong>
                    </span>
                    <span
                      className={`font-medium ${
                        eligible ? 'text-[#15803D]' : 'text-[#8A2222]'
                      }`}
                    >
                      Tu pase: Nivel {TIER_LABELS[attendee.tier]}
                    </span>
                  </div>

                  {cardError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-2 text-[11px] text-[#8A2222]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">{cardError}</span>
                    </div>
                  )}

                  {rsvpRecord?.status === 'pending' || rsvpRecord?.status === 'rejected' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <RsvpStatusBadge status={rsvpRecord.status} />
                      <span className="text-[11px] text-ink-muted">
                        {rsvpRecord.status === 'pending'
                          ? 'Solicitud en revisión por el organizador'
                          : 'Inscripción no aprobada'}
                      </span>
                    </div>
                  ) : eligible ? (
                    isConfirmed ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          role="status"
                          aria-live="polite"
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#A7CFC0] bg-[#E8F3EE] px-3.5 py-1.5 text-xs font-semibold text-[#1C5542]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {rsvpRecord?.persistedOnServer
                              ? 'Asistencia confirmada'
                              : 'Confirmado (demo local)'}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void onCancelRsvp(evt.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-[#8A2222] hover:text-[#8A2222] disabled:opacity-50"
                        >
                          {isSaving ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Cancelando…</span>
                            </>
                          ) : (
                            <span>Cancelar inscripción</span>
                          )}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void onConfirmRsvp(evt.id)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-brand-gold/45 bg-brand-navy px-4 py-2 text-xs font-semibold text-paper transition hover:bg-brand-navy-hover disabled:opacity-50"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Confirmando asistencia…</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-brand-gold" />
                            <span>Confirmar asistencia</span>
                          </>
                        )}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-[40px] w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-full border border-hairline bg-paper px-4 py-2 text-xs font-medium text-ink-muted"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Requiere Nivel {TIER_LABELS[evt.minTier]}+ para inscribirse</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Prominent Bottom Back Button */}
      <div className="flex items-center justify-center sm:justify-start border-t border-hairline pt-6">
        <button
          type="button"
          onClick={onBackToPass}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-full border-2 border-ink-primary bg-white px-6 py-3 text-sm font-semibold text-ink-primary shadow-[0_4px_14px_rgba(15,23,42,0.08)] transition hover:bg-ink-primary hover:text-paper"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a Mi Pase</span>
        </button>
      </div>
    </div>
  );
}
