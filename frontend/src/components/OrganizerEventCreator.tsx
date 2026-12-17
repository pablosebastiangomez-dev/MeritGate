import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { CreateEventInput } from '../data/events';
import type { ReputationTier, UpcomingEvent } from '../types/meritgate';
import { TIER_LABELS, TierBadge } from './TierBadge';

interface OrganizerEventCreatorProps {
  organizerName: string;
  events: UpcomingEvent[];
  freeEventsRemaining: number;
  freeEventsGranted: number;
  onPublishEvent: (input: CreateEventInput) => UpcomingEvent;
  onRemoveEvent: (eventId: string) => void;
  onBackToHub: () => void;
  onPreviewInAttendeeExplorer: () => void;
}

interface FormErrors {
  title?: string;
  venue?: string;
  neighborhood?: string;
  date?: string;
  time?: string;
  maxCapacity?: string;
}

const DEFAULT_DATE = '2026-12-29';
const DEFAULT_TIME = '19:00';

export function OrganizerEventCreator({
  organizerName,
  events,
  freeEventsRemaining,
  freeEventsGranted,
  onPublishEvent,
  onRemoveEvent,
  onBackToHub,
  onPreviewInAttendeeExplorer,
}: OrganizerEventCreatorProps) {
  const [title, setTitle] = useState<string>('');
  const [venue, setVenue] = useState<string>('');
  const [neighborhood, setNeighborhood] = useState<string>('');
  const [date, setDate] = useState<string>(DEFAULT_DATE);
  const [time, setTime] = useState<string>(DEFAULT_TIME);
  const [maxCapacity, setMaxCapacity] = useState<string>('');
  const [minTier, setMinTier] = useState<Exclude<ReputationTier, 'Restricted'>>('New');
  const [description, setDescription] = useState<string>('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [publishedEvent, setPublishedEvent] = useState<UpcomingEvent | null>(null);

  const validateForm = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) {
      next.title = 'Ingresá el nombre del evento.';
    }
    if (!venue.trim()) {
      next.venue = 'Indicá la sede o el lugar del encuentro.';
    }
    if (!neighborhood.trim()) {
      next.neighborhood = 'Indicá el barrio o ciudad (por ejemplo, Palermo o Belgrano).';
    }
    if (!date.trim()) {
      next.date = 'Elegí una fecha para el encuentro.';
    }
    if (!time.trim()) {
      next.time = 'Elegí un horario de inicio.';
    }
    if (maxCapacity.trim()) {
      const parsed = Number(maxCapacity);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
        next.maxCapacity = 'Ingresá un número entero mayor a 0.';
      }
    }
    return next;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const validationErrors = validateForm();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const created = onPublishEvent({
      title: title.trim(),
      venue: venue.trim(),
      neighborhood: neighborhood.trim(),
      date: date.trim(),
      time: time.trim(),
      maxCapacity: maxCapacity.trim() ? Number(maxCapacity) : undefined,
      minTier,
      description: description.trim() || undefined,
    });

    setPublishedEvent(created);
    setTitle('');
    setVenue('');
    setNeighborhood('');
    setMaxCapacity('');
    setDescription('');
    setErrors({});
  };

  return (
    <div className="space-y-6">
      {/* Confirmation Banner after publishing */}
      {publishedEvent && (
        <section className="rounded-2xl border border-[#A7CFC0] bg-[#E8F3EE] p-5 shadow-[0_4px_16px_rgba(21,128,61,0.08)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
              <div className="space-y-1">
                <p className="font-editorial text-base font-bold text-[#143D2F]">
                  ¡Evento publicado correctamente!
                </p>
                <p className="text-xs leading-relaxed text-[#1C5542]">
                  <strong>{publishedEvent.title}</strong> ya está visible en el catálogo de eventos
                  y en el buscador para asistentes ({publishedEvent.location} ·{' '}
                  {publishedEvent.date}).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onPreviewInAttendeeExplorer}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-4 py-2 text-xs font-medium text-paper transition hover:bg-ink-secondary"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Ver en el buscador (vista asistente)</span>
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1C5542]/30 bg-white px-4 py-2 text-xs font-medium text-[#143D2F] transition hover:border-[#143D2F]"
              >
                <span>Volver al panel</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main 2-Column Layout: Event Creator Form + Published Events List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Event Creator Form */}
        <section className="ledger-card-elevated p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline/80 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <Sparkles className="h-3.5 w-3.5 text-[#C89D3C]" />
                <span>{organizerName}</span>
              </div>
              <h2 className="mt-1 font-editorial text-2xl font-bold text-ink-primary">
                Crear nuevo evento
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Completá los datos del encuentro. Al publicarlo, aparecerá al instante en el
                buscador de asistentes.
              </p>
            </div>

            <span className="shrink-0 rounded-full border border-hairline bg-paper px-3 py-1 font-mono text-[11px] text-ink-secondary tabular-nums">
              Cupo: {freeEventsRemaining}/{freeEventsGranted} disponibles
            </span>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {/* Event Title */}
            <div>
              <label
                htmlFor="event-title"
                className="block text-xs font-semibold text-ink-primary"
              >
                Nombre del evento <span className="text-[#8A2222]">*</span>
              </label>
              <input
                id="event-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="Ej: Café de Producto y Comunidad · Belgrano"
                className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:bg-white focus:outline-none ${
                  errors.title ? 'border-[#B91C1C]' : 'border-hairline focus:border-ink-primary'
                }`}
              />
              {errors.title && <p className="mt-1 text-xs text-[#8A2222]">{errors.title}</p>}
            </div>

            {/* Venue + Neighborhood */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="event-venue"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Sede / Lugar <span className="text-[#8A2222]">*</span>
                </label>
                <input
                  id="event-venue"
                  type="text"
                  value={venue}
                  onChange={(e) => {
                    setVenue(e.target.value);
                    if (errors.venue) setErrors((prev) => ({ ...prev, venue: undefined }));
                  }}
                  placeholder="Ej: Espacio Barrancas"
                  className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:bg-white focus:outline-none ${
                    errors.venue ? 'border-[#B91C1C]' : 'border-hairline focus:border-ink-primary'
                  }`}
                />
                {errors.venue && <p className="mt-1 text-xs text-[#8A2222]">{errors.venue}</p>}
              </div>

              <div>
                <label
                  htmlFor="event-neighborhood"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Barrio / Ciudad <span className="text-[#8A2222]">*</span>
                </label>
                <input
                  id="event-neighborhood"
                  type="text"
                  value={neighborhood}
                  onChange={(e) => {
                    setNeighborhood(e.target.value);
                    if (errors.neighborhood) {
                      setErrors((prev) => ({ ...prev, neighborhood: undefined }));
                    }
                  }}
                  placeholder="Ej: Belgrano, Palermo, Recoleta"
                  className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:bg-white focus:outline-none ${
                    errors.neighborhood
                      ? 'border-[#B91C1C]'
                      : 'border-hairline focus:border-ink-primary'
                  }`}
                />
                {errors.neighborhood && (
                  <p className="mt-1 text-xs text-[#8A2222]">{errors.neighborhood}</p>
                )}
              </div>
            </div>

            {/* Date + Time + Optional Max Capacity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="event-date"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Fecha <span className="text-[#8A2222]">*</span>
                </label>
                <input
                  id="event-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary transition focus:bg-white focus:outline-none ${
                    errors.date ? 'border-[#B91C1C]' : 'border-hairline focus:border-ink-primary'
                  }`}
                />
                {errors.date && <p className="mt-1 text-xs text-[#8A2222]">{errors.date}</p>}
              </div>

              <div>
                <label
                  htmlFor="event-time"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Hora <span className="text-[#8A2222]">*</span>
                </label>
                <input
                  id="event-time"
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    if (errors.time) setErrors((prev) => ({ ...prev, time: undefined }));
                  }}
                  className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary transition focus:bg-white focus:outline-none ${
                    errors.time ? 'border-[#B91C1C]' : 'border-hairline focus:border-ink-primary'
                  }`}
                />
                {errors.time && <p className="mt-1 text-xs text-[#8A2222]">{errors.time}</p>}
              </div>

              <div>
                <label
                  htmlFor="event-capacity"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Cupo máximo <span className="font-normal text-ink-muted">(opcional)</span>
                </label>
                <input
                  id="event-capacity"
                  type="number"
                  min={1}
                  max={10000}
                  step={1}
                  value={maxCapacity}
                  onChange={(e) => {
                    setMaxCapacity(e.target.value);
                    if (errors.maxCapacity) {
                      setErrors((prev) => ({ ...prev, maxCapacity: undefined }));
                    }
                  }}
                  placeholder="Ej: 40"
                  className={`mt-1.5 w-full rounded-xl border bg-paper px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:bg-white focus:outline-none ${
                    errors.maxCapacity
                      ? 'border-[#B91C1C]'
                      : 'border-hairline focus:border-ink-primary'
                  }`}
                />
                {errors.maxCapacity && (
                  <p className="mt-1 text-xs text-[#8A2222]">{errors.maxCapacity}</p>
                )}
              </div>
            </div>

            {/* Minimum Access Tier */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-ink-primary">
                Nivel mínimo requerido para ingresar
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['New', 'Silver', 'Gold'] as const).map((tierOption) => {
                  const active = minTier === tierOption;
                  return (
                    <button
                      key={tierOption}
                      type="button"
                      onClick={() => setMinTier(tierOption)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                        active
                          ? 'border-ink-primary bg-ink-primary text-paper'
                          : 'border-hairline bg-paper text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                      }`}
                    >
                      Nivel {TIER_LABELS[tierOption]}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink-muted">
                Los asistentes en estado Restringido quedan excluidos automáticamente en puerta.
              </p>
            </div>

            {/* Optional Brief Description */}
            <div>
              <label
                htmlFor="event-description"
                className="block text-xs font-semibold text-ink-primary"
              >
                Descripción breve <span className="font-normal text-ink-muted">(opcional)</span>
              </label>
              <textarea
                id="event-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contá brevemente de qué se trata el encuentro o qué esperar al asistir…"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-ink-primary focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-ink-primary px-6 py-3 text-sm font-medium text-paper shadow-[0_6px_16px_rgba(17,24,39,0.14)] transition hover:bg-ink-secondary"
              >
                <Plus className="h-4 w-4" />
                <span>Publicar evento</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-5 py-3 text-sm font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>

        {/* Right: Published Events List */}
        <section className="ledger-card-elevated overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-hairline/80 px-5 py-4">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-ink-primary">
                Eventos publicados
              </h3>
              <p className="text-[11px] text-ink-muted">
                Visibles en el buscador de asistentes
              </p>
            </div>
            <span className="rounded-full bg-paper px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
              {events.length}
            </span>
          </div>

          <div className="divide-y divide-hairline/70">
            {events.map((evt) => (
              <div key={evt.id} className="space-y-2 px-5 py-4 transition-colors hover:bg-paper/50">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-ink-primary">{evt.title}</p>
                      {evt.createdInSession && (
                        <span className="rounded-full border border-[#A7CFC0] bg-[#E8F3EE] px-2 py-0.5 text-[10px] font-medium text-[#1C5542]">
                          Nuevo
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
                      <MapPin className="h-3 w-3 shrink-0 text-[#C89D3C]" />
                      <span className="truncate">{evt.location}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <Calendar className="h-3 w-3 shrink-0 text-[#15803D]" />
                      <span>{evt.date}</span>
                      {evt.maxCapacity && (
                        <>
                          <span>·</span>
                          <Users className="h-3 w-3 shrink-0" />
                          <span>Cupo {evt.maxCapacity}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <TierBadge tier={evt.minTier} />
                </div>

                {evt.createdInSession && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveEvent(evt.id);
                        if (publishedEvent?.id === evt.id) {
                          setPublishedEvent(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-[#DFB0B0] hover:bg-[#FBEAEA] hover:text-[#8A2222]"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Archivar</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
