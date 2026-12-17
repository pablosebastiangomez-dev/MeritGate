import type { ReputationTier, UpcomingEvent } from '../types/meritgate';

export const EVENTS_STORAGE_KEY = 'meritgate:events:v1';

export interface CreateEventInput {
  title: string;
  venue: string;
  neighborhood: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  maxCapacity?: number;
  minTier: Exclude<ReputationTier, 'Restricted'>;
  description?: string;
}

export const SEEDED_UPCOMING_EVENTS: UpcomingEvent[] = [
  {
    id: 'evt-204',
    title: 'Encuentro Abierto de Comunidad · Palermo',
    organizerName: 'Meridian Builders Salon · BA',
    date: '2026-12-18 · 19:00 ART',
    location: 'Palermo · Buenos Aires',
    venue: 'Casa Sur Cowork',
    neighborhood: 'Palermo',
    maxCapacity: 60,
    description:
      'Encuentro abierto para conocer la comunidad, compartir proyectos en curso y conversar con referentes locales.',
    minTier: 'New',
  },
  {
    id: 'evt-205',
    title: 'Taller Práctico de Seguridad y Diseño',
    organizerName: 'Círculo Cripto Sur',
    date: '2026-12-21 · 18:30 ART',
    location: 'Recoleta · Buenos Aires',
    venue: 'Estudio Recoleta',
    neighborhood: 'Recoleta',
    maxCapacity: 35,
    description:
      'Sesión práctica enfocada en buenas prácticas de privacidad, experiencia de usuario y criterios de acceso.',
    minTier: 'Silver',
  },
  {
    id: 'evt-206',
    title: 'Cena de Referentes y Organizadores · Nivel Oro',
    organizerName: 'Meridian Builders Salon · BA',
    date: '2026-12-27 · 20:30 ART',
    location: 'San Telmo · Buenos Aires',
    venue: 'Salón Histórico San Telmo',
    neighborhood: 'San Telmo',
    maxCapacity: 24,
    description:
      'Cena curada de cierre de año para referentes activos y organizadores de encuentros presenciales.',
    minTier: 'Gold',
  },
];

export function formatEventDateLabel(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.trim();
  const cleanTime = timeStr.trim();
  if (cleanDate && cleanTime) {
    return `${cleanDate} · ${cleanTime} ART`;
  }
  return cleanDate || 'Fecha a confirmar';
}

function isValidStoredEvent(item: unknown): item is UpcomingEvent {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  const validTier =
    candidate.minTier === 'New' || candidate.minTier === 'Silver' || candidate.minTier === 'Gold';
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.organizerName === 'string' &&
    typeof candidate.date === 'string' &&
    typeof candidate.location === 'string' &&
    validTier
  );
}

export function loadEventsFromStorage(): UpcomingEvent[] {
  if (typeof window === 'undefined') {
    return SEEDED_UPCOMING_EVENTS;
  }

  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
    if (!raw) {
      return SEEDED_UPCOMING_EVENTS;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return SEEDED_UPCOMING_EVENTS;
    }
    const valid = parsed.filter(isValidStoredEvent);
    if (valid.length === 0) {
      return SEEDED_UPCOMING_EVENTS;
    }

    // Ensure all seeded events remain present even if storage came from an older version
    const storedIds = new Set(valid.map((evt) => evt.id));
    const missingSeeds = SEEDED_UPCOMING_EVENTS.filter((seed) => !storedIds.has(seed.id));
    return [...valid, ...missingSeeds];
  } catch {
    return SEEDED_UPCOMING_EVENTS;
  }
}

export function saveEventsToStorage(events: UpcomingEvent[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}
