import { useCallback, useEffect, useState } from 'react';
import {
  SOROBAN_CONFIG,
  fetchLiveMeritGateSnapshot,
  isValidContractId,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';

const STORAGE_CONTRACT_KEY = 'meritgate:contractId';

export interface SorobanQueryParams {
  contractId: string;
  organizerAddress: string;
  attendeeAddress: string;
  eventId: number;
}

function readStoredContractId(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_CONTRACT_KEY);
    if (stored && isValidContractId(stored)) {
      return stored.trim();
    }
  } catch {
    // Ignore storage access errors in private browsing
  }
  return SOROBAN_CONFIG.contractId;
}

export function useSorobanState() {
  const [query, setQuery] = useState<SorobanQueryParams>(() => ({
    contractId: readStoredContractId(),
    organizerAddress: SOROBAN_CONFIG.defaultOrganizerAddress,
    attendeeAddress: SOROBAN_CONFIG.defaultAttendeeAddress,
    eventId: SOROBAN_CONFIG.defaultEventId,
  }));

  const [snapshot, setSnapshot] = useState<LiveSorobanSnapshot>({
    dataSource: 'preview_fallback',
    rpcUrl: SOROBAN_CONFIG.rpcUrl,
    contractId: query.contractId,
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
        contractId: params.contractId,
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
    setQuery((prev) => {
      const nextContractId = next.contractId?.trim() || prev.contractId;
      try {
        if (nextContractId === SOROBAN_CONFIG.contractId) {
          window.localStorage.removeItem(STORAGE_CONTRACT_KEY);
        } else if (isValidContractId(nextContractId)) {
          window.localStorage.setItem(STORAGE_CONTRACT_KEY, nextContractId);
        }
      } catch {
        // Ignore storage write errors
      }
      return {
        contractId: nextContractId,
        organizerAddress: next.organizerAddress ?? prev.organizerAddress,
        attendeeAddress: next.attendeeAddress ?? prev.attendeeAddress,
        eventId: next.eventId ?? prev.eventId,
      };
    });
  }, []);

  const resetContract = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_CONTRACT_KEY);
    } catch {
      // Ignore storage errors
    }
    setQuery((prev) => ({
      ...prev,
      contractId: SOROBAN_CONFIG.contractId,
      eventId: SOROBAN_CONFIG.defaultEventId,
    }));
  }, []);

  const isCustomContract = query.contractId !== SOROBAN_CONFIG.contractId;

  return {
    query,
    snapshot,
    loading,
    isCustomContract,
    refresh,
    updateQuery,
    resetContract,
  };
}
