import { useCallback, useEffect, useState } from 'react';
import type { UpcomingEvent } from '../types/meritgate';
import {
  formatEventDateLabel,
  loadEventsFromStorage,
  saveEventsToStorage,
  type CreateEventInput,
} from '../data/events';

export function useEventsStore() {
  const [events, setEvents] = useState<UpcomingEvent[]>(() => loadEventsFromStorage());

  useEffect(() => {
    saveEventsToStorage(events);
  }, [events]);

  const addEvent = useCallback(
    (input: CreateEventInput, organizerName: string): UpcomingEvent => {
      const cleanTitle = input.title.trim();
      const cleanVenue = input.venue.trim();
      const cleanNeighborhood = input.neighborhood.trim();
      const cleanDescription = input.description?.trim() || undefined;

      const created: UpcomingEvent = {
        id: `evt-custom-${Date.now()}`,
        title: cleanTitle,
        organizerName,
        date: formatEventDateLabel(input.date, input.time),
        location: `${cleanNeighborhood} · ${cleanVenue}`,
        venue: cleanVenue,
        neighborhood: cleanNeighborhood,
        maxCapacity:
          typeof input.maxCapacity === 'number' && Number.isFinite(input.maxCapacity) && input.maxCapacity > 0
            ? Math.floor(input.maxCapacity)
            : undefined,
        description: cleanDescription,
        minTier: input.minTier,
        createdInSession: true,
      };

      setEvents((prev) => [created, ...prev]);
      return created;
    },
    [],
  );

  const removeEvent = useCallback((eventId: string) => {
    setEvents((prev) => prev.filter((evt) => evt.id !== eventId));
  }, []);

  return {
    events,
    addEvent,
    removeEvent,
  };
}
