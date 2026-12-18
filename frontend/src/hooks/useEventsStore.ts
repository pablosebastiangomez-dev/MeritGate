import { useCallback, useEffect, useState } from 'react';
import type { UpcomingEvent } from '../types/meritgate';
import {
  formatEventDateLabel,
  loadEventsFromStorage,
  saveEventsToStorage,
  type CreateEventInput,
} from '../data/events';
import type { AuthSession } from '../lib/supabaseAuth';
import { assertAuthorizedRole } from '../lib/supabaseAuth';
import {
  archiveEventInSupabase,
  fetchPersistedEvents,
  persistEventToSupabase,
} from '../lib/supabaseRepository';

export function useEventsStore(session: AuthSession | null) {
  const [events, setEvents] = useState<UpcomingEvent[]>(() => loadEventsFromStorage());

  useEffect(() => {
    saveEventsToStorage(events);
  }, [events]);

  // Hydrate published events from Supabase (RLS-enforced) when configured
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const persisted = await fetchPersistedEvents(session);
        if (cancelled || !persisted || persisted.length === 0) return;
        setEvents((prev) => {
          // Keep unanchored local drafts (`pending_anchor`) without overwriting confirmed server records
          const persistedIds = new Set(persisted.map((e) => e.id));
          const pendingDrafts = prev.filter(
            (e) => e.createdInSession && !persistedIds.has(e.id),
          );
          return [...pendingDrafts, ...persisted];
        });
      } catch {
        // Keep local cache if Supabase is unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const addEvent = useCallback(
    (input: CreateEventInput, organizerName: string): UpcomingEvent => {
      assertAuthorizedRole(session, ['organizer', 'admin']);

      const cleanTitle = input.title.trim();
      const cleanVenue = input.venue.trim();
      const cleanNeighborhood = input.neighborhood.trim();
      const cleanDescription = input.description?.trim() || undefined;

      const optimisticDraft: UpcomingEvent = {
        id: `evt-draft-${Date.now()}`,
        title: cleanTitle,
        organizerName,
        date: formatEventDateLabel(input.date, input.time),
        location: `${cleanNeighborhood} · ${cleanVenue}`,
        venue: cleanVenue,
        neighborhood: cleanNeighborhood,
        maxCapacity:
          typeof input.maxCapacity === 'number' &&
          Number.isFinite(input.maxCapacity) &&
          input.maxCapacity > 0
            ? Math.floor(input.maxCapacity)
            : undefined,
        description: cleanDescription,
        minTier: input.minTier,
        createdInSession: true,
        syncStatus: 'pending_anchor',
        draftCreatedAt: Date.now(),
        ownerId: session.userId,
      };

      setEvents((prev) => [optimisticDraft, ...prev]);

      // Persist asynchronously to Supabase when configured with real session
      if (!session.isDevMock) {
        void persistEventToSupabase(input, organizerName, session)
          .then((persisted) => {
            setEvents((prev) =>
              prev.map((evt) => (evt.id === optimisticDraft.id ? persisted : evt)),
            );
          })
          .catch(() => {
            setEvents((prev) =>
              prev.map((evt) =>
                evt.id === optimisticDraft.id ? { ...evt, syncStatus: 'sync_error' } : evt,
              ),
            );
          });
      }

      return optimisticDraft;
    },
    [session],
  );

  const removeEvent = useCallback(
    (eventId: string) => {
      assertAuthorizedRole(session, ['organizer', 'admin']);
      setEvents((prev) => prev.filter((evt) => evt.id !== eventId));
      void archiveEventInSupabase(eventId, session).catch(() => {
        // Non-blocking fallback when running offline
      });
    },
    [session],
  );

  return {
    events,
    addEvent,
    removeEvent,
  };
}
