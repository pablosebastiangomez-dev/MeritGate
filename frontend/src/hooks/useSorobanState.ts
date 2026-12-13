import { useCallback, useEffect, useState } from 'react';
import {
  SOROBAN_CONFIG,
  fetchLiveMeritGateSnapshot,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';

export interface SorobanQueryParams {
  organizerAddress: string;
  attendeeAddress: string;
  eventId: number;
}

export function useSorobanState() {
  const [query, setQuery] = useState<SorobanQueryParams>({
    organizerAddress: SOROBAN_CONFIG.defaultOrganizerAddress,
    attendeeAddress: SOROBAN_CONFIG.defaultAttendeeAddress,
    eventId: SOROBAN_CONFIG.defaultEventId,
  });

  const [snapshot, setSnapshot] = useState<LiveSorobanSnapshot>({
    dataSource: 'preview_fallback',
    rpcUrl: SOROBAN_CONFIG.rpcUrl,
    contractId: SOROBAN_CONFIG.contractId,
    config: null,
    organizer: null,
    event: null,
    attendee: null,
    eligibleForEvent: null,
    lastSyncedAt: null,
    error: null,
  });

  const [loading, setLoading] = useState<boolean>(true);

  const sync = useCallback(async (params: SorobanQueryParams) => {
    setLoading(true);
    try {
      const result = await fetchLiveMeritGateSnapshot(params);
      setSnapshot(result);
    } catch (err) {
      setSnapshot((prev) => ({
        ...prev,
        dataSource: 'preview_fallback',
        lastSyncedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Unable to reach Soroban RPC',
      }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void sync(query);
  }, [query, sync]);

  const refresh = useCallback(() => {
    void sync(query);
  }, [query, sync]);

  const updateQuery = useCallback((next: Partial<SorobanQueryParams>) => {
    setQuery((prev) => ({
      organizerAddress: next.organizerAddress ?? prev.organizerAddress,
      attendeeAddress: next.attendeeAddress ?? prev.attendeeAddress,
      eventId: next.eventId ?? prev.eventId,
    }));
  }, []);

  return {
    query,
    snapshot,
    loading,
    refresh,
    updateQuery,
  };
}
