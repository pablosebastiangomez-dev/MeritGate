import { useCallback, useEffect, useState } from 'react';
import type { AuthSession } from '../lib/supabaseAuth';
import {
  fetchMyRsvpsFromSupabase,
  upsertEventRsvpInSupabase,
  type EventRsvpRecord,
  type RsvpStatus,
} from '../lib/supabaseRepository';

const LOCAL_RSVP_STORAGE_KEY = 'meritgate:attendee-rsvps:v1';

function loadLocalRsvps(): Record<string, EventRsvpRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_RSVP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, EventRsvpRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalRsvps(map: Record<string, EventRsvpRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_RSVP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export interface RsvpUiError {
  eventId: string;
  message: string;
}

export function useEventRsvps(session: AuthSession | null) {
  const [rsvps, setRsvps] = useState<Record<string, EventRsvpRecord>>(() => loadLocalRsvps());
  const [pendingEventId, setPendingEventId] = useState<string | null>(null);
  const [rsvpError, setRsvpError] = useState<RsvpUiError | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    saveLocalRsvps(rsvps);
  }, [rsvps]);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);

    if (!session || session.isDevMock) return;

    void (async () => {
      try {
        const remote = await fetchMyRsvpsFromSupabase(session);
        if (cancelled) return;
        setRsvps((prev) => {
          const next = { ...prev };
          for (const rec of remote) {
            next[rec.eventId] = rec;
          }
          return next;
        });
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'No pudimos sincronizar tus inscripciones.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const setEventRsvp = useCallback(
    async (eventId: string, status: RsvpStatus) => {
      setRsvpError(null);
      setPendingEventId(eventId);
      try {
        const saved = await upsertEventRsvpInSupabase(session, eventId, status);
        setRsvps((prev) => ({
          ...prev,
          [eventId]: saved,
        }));
      } catch (err) {
        setRsvpError({
          eventId,
          message:
            err instanceof Error
              ? err.message
              : 'Error inesperado al confirmar tu asistencia.',
        });
      } finally {
        setPendingEventId((curr) => (curr === eventId ? null : curr));
      }
    },
    [session],
  );

  const clearRsvpError = useCallback(() => {
    setRsvpError(null);
  }, []);

  return {
    rsvps,
    pendingEventId,
    rsvpError,
    loadError,
    confirmRsvp: (eventId: string) => setEventRsvp(eventId, 'confirmed'),
    cancelRsvp: (eventId: string) => setEventRsvp(eventId, 'cancelled'),
    clearRsvpError,
  };
}
