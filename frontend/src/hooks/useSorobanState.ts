import { useCallback, useEffect, useState } from 'react';
import {
  LATEST_TESTNET_DEPLOYMENT,
  SOROBAN_CONFIG,
  fetchLiveMeritGateSnapshot,
  findDeploymentByContractId,
  isValidContractId,
  type LiveSorobanSnapshot,
} from '../lib/sorobanClient';

const STORAGE_CONTRACT_KEY = 'meritgate:contractId';
const STORAGE_DEFAULT_VERSION_KEY = 'meritgate:defaultVersion';

export interface SorobanQueryParams {
  contractId: string;
  organizerAddress: string;
  attendeeAddress: string;
  eventId: number;
}

function readStoredContractId(): string {
  try {
    const storedDefaultVersion = window.localStorage.getItem(STORAGE_DEFAULT_VERSION_KEY);
    if (storedDefaultVersion !== LATEST_TESTNET_DEPLOYMENT.version) {
      // Automatically migrate stale contract selections when a newer default release ships (e.g. v1.20)
      window.localStorage.removeItem(STORAGE_CONTRACT_KEY);
      window.localStorage.setItem(STORAGE_DEFAULT_VERSION_KEY, LATEST_TESTNET_DEPLOYMENT.version);
      return SOROBAN_CONFIG.contractId;
    }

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
  const [query, setQuery] = useState<SorobanQueryParams>(() => {
    const initialContractId = readStoredContractId();
    const initialEventId =
      initialContractId === SOROBAN_CONFIG.contractId
        ? SOROBAN_CONFIG.defaultEventId
        : (findDeploymentByContractId(initialContractId)?.defaultEventId ?? 1);
    return {
      contractId: initialContractId,
      organizerAddress: SOROBAN_CONFIG.defaultOrganizerAddress,
      attendeeAddress: SOROBAN_CONFIG.defaultAttendeeAddress,
      eventId: initialEventId,
    };
  });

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
      const contractChanged = nextContractId !== prev.contractId;
      const resolvedEventId =
        next.eventId !== undefined
          ? next.eventId
          : contractChanged
            ? (findDeploymentByContractId(nextContractId)?.defaultEventId ?? 1)
            : prev.eventId;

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
        eventId: resolvedEventId,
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
