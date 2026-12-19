import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MapPin,
  XCircle,
} from 'lucide-react';
import type { UpcomingEvent } from '../types/meritgate';
import type { EventRsvpRecord, RsvpStatus } from '../lib/supabaseRepository';

export type ActiveRsvpStatus = Exclude<RsvpStatus, 'cancelled'>;

export function isActiveRsvpStatus(status?: RsvpStatus): status is ActiveRsvpStatus {
  return status === 'confirmed' || status === 'pending' || status === 'rejected';
}

export const RSVP_STATUS_META: Record<
  ActiveRsvpStatus,
  {
    label: string;
    description: string;
    badgeClass: string;
    counterAccentClass: string;
  }
> = {
  confirmed: {
    label: 'Adentro',
    description: 'Confirmado / aprobado',
    badgeClass: 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]',
    counterAccentClass: 'text-[#15803D]',
  },
  pending: {
    label: 'Pendiente',
    description: 'En revisión',
    badgeClass: 'border-[#F3D18A] bg-[#FEF6E4] text-[#92400E]',
    counterAccentClass: 'text-[#B45309]',
  },
  rejected: {
    label: 'Rechazado',
    description: 'No aprobado',
    badgeClass: 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]',
    counterAccentClass: 'text-[#8A2222]',
  },
};

export function RsvpStatusBadge({ status }: { status: ActiveRsvpStatus }) {
  const meta = RSVP_STATUS_META[status];
  const Icon =
    status === 'confirmed' ? CheckCircle2 : status === 'pending' ? Clock3 : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

interface AttendeeRsvpDashboardProps {
  rsvps: Record<string, EventRsvpRecord>;
  upcomingEvents: UpcomingEvent[];
  loadError?: string | null;
  onExploreUpcoming?: () => void;
}

interface ResolvedRsvpItem {
  eventId: string;
  title: string;
  date: string;
  venueLabel: string;
  status: ActiveRsvpStatus;
  updatedAt: string;
}

const STATUS_SORT_ORDER: Record<ActiveRsvpStatus, number> = {
  confirmed: 0,
  pending: 1,
  rejected: 2,
};

export function AttendeeRsvpDashboard({
  rsvps,
  upcomingEvents,
  loadError,
  onExploreUpcoming,
}: AttendeeRsvpDashboardProps) {
  const eventsById = new Map<string, UpcomingEvent>(
    upcomingEvents.map((evt) => [evt.id, evt]),
  );

  const items: ResolvedRsvpItem[] = Object.values(rsvps)
    .filter((rec): rec is EventRsvpRecord & { status: ActiveRsvpStatus } =>
      isActiveRsvpStatus(rec.status),
    )
    .map((rec) => {
      const evt = eventsById.get(rec.eventId);
      const snapshot = rec.eventSnapshot;
      const title = evt?.title ?? snapshot?.title ?? 'Encuentro registrado';
      const date = evt?.date ?? snapshot?.date ?? 'Fecha a confirmar';
      const venue = evt?.venue ?? snapshot?.venue;
      const location = evt?.location ?? snapshot?.location ?? 'Sede a confirmar';
      const venueLabel =
        venue && !location.toLowerCase().includes(venue.toLowerCase())
          ? `${venue} · ${location}`
          : location;

      return {
        eventId: rec.eventId,
        title,
        date,
        venueLabel,
        status: rec.status,
        updatedAt: rec.updatedAt,
      };
    })
    .sort((a, b) => {
      const byStatus = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
      if (byStatus !== 0) return byStatus;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const confirmedCount = items.filter((item) => item.status === 'confirmed').length;
  const pendingCount = items.filter((item) => item.status === 'pending').length;
  const rejectedCount = items.filter((item) => item.status === 'rejected').length;

  return (
    <section
      aria-label="Mis Inscripciones"
      className="ledger-card-elevated overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/80 px-6 py-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-ink-primary" />
          <div>
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              Mis Inscripciones
            </h2>
            <p className="text-xs text-ink-secondary">
              Seguimiento en tiempo real de tus solicitudes y confirmaciones a encuentros.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-paper px-3 py-1 text-[11px] font-medium text-ink-muted tabular-nums">
          {items.length} {items.length === 1 ? 'inscripción' : 'inscripciones'}
        </span>
      </div>

      {/* Sync / Load Error Feedback */}
      {loadError && (
        <div
          role="alert"
          className="mx-6 mt-4 flex items-start gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3.5 py-2.5 text-xs text-[#8A2222]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* 3 Status Counters: Adentro / Pendiente / Rechazado */}
      <div className="grid grid-cols-1 gap-3 border-b border-hairline bg-muted px-6 py-4 sm:grid-cols-3">
        <div className="rounded-[14px] border border-[#A7CFC0] bg-surface px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2f7d4f]">
              Adentro
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#2f7d4f]" />
          </div>
          <p className="mt-1 font-editorial text-2xl font-bold text-ink-primary tabular-nums">
            {confirmedCount}
          </p>
          <p className="text-[11px] text-ink-muted">Aprobado / confirmado</p>
        </div>

        <div className="rounded-[14px] border border-[#F3D18A] bg-surface px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#92400E]">
              Pendiente
            </span>
            <Clock3 className="h-4 w-4 text-[#B45309]" />
          </div>
          <p className="mt-1 font-editorial text-2xl font-bold text-ink-primary tabular-nums">
            {pendingCount}
          </p>
          <p className="text-[11px] text-ink-muted">En revisión</p>
        </div>

        <div className="rounded-[14px] border border-[#DFB0B0] bg-surface px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A2222]">
              Rechazado
            </span>
            <XCircle className="h-4 w-4 text-[#8A2222]" />
          </div>
          <p className="mt-1 font-editorial text-2xl font-bold text-ink-primary tabular-nums">
            {rejectedCount}
          </p>
          <p className="text-[11px] text-ink-muted">No aprobado</p>
        </div>
      </div>

      {/* Registered Events List or Empty State */}
      {items.length === 0 ? (
        <div className="px-6 py-9 text-center">
          <p className="text-sm font-semibold text-ink-primary">
            Todavía no tenés inscripciones registradas
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">
            Elegí un encuentro disponible en <strong>Próximos Encuentros</strong> y presioná{' '}
            <strong>Inscribirme</strong> para ver tu estado aquí al instante.
          </p>
          {onExploreUpcoming && (
            <button
              type="button"
              onClick={onExploreUpcoming}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-ink-primary bg-white px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-paper"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Ver próximos encuentros</span>
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-hairline/70">
          {items.map((item) => (
            <div
              key={item.eventId}
              className="flex flex-col gap-2.5 px-6 py-4 transition-colors hover:bg-paper/50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-ink-primary">{item.title}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-ink-muted" />
                    <span>{item.date}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-ink-muted" />
                    <span>{item.venueLabel}</span>
                  </span>
                </div>
              </div>

              <div className="shrink-0 self-start sm:self-center">
                <RsvpStatusBadge status={item.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
