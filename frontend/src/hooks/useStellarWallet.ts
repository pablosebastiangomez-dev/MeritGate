import { useCallback, useEffect, useState } from 'react';
import {
  WatchWalletChanges,
  WalletError,
  connectFreighterWallet,
  fetchTestnetXlmBalance,
  isTestnetNetwork,
  restoreFreighterSession,
  type TestnetBalanceResult,
} from '../lib/stellarWallet';
import { isValidStellarPublicKey } from '../lib/sorobanClient';

const STORAGE_WALLET_FLAG = 'meritgate:walletConnected';

export type WalletStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'not_installed'
  | 'error';

export interface StellarWalletState {
  status: WalletStatus;
  address: string | null;
  network: string | null;
  networkPassphrase: string | null;
  isNetworkMismatch: boolean;
  balance: TestnetBalanceResult | null;
  balanceLoading: boolean;
  balanceError: string | null;
  errorMessage: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  refreshBalance: () => Promise<void>;
  dismissError: () => void;
}

function readWalletFlag(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_WALLET_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeWalletFlag(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_WALLET_FLAG, '1');
    } else {
      window.localStorage.removeItem(STORAGE_WALLET_FLAG);
    }
  } catch {
    // Ignore storage access errors in private browsing
  }
}

export function useStellarWallet(): StellarWalletState {
  const [status, setStatus] = useState<WalletStatus>('disconnected');
  const [address, setAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [networkPassphrase, setNetworkPassphrase] = useState<string | null>(null);
  const [balance, setBalance] = useState<TestnetBalanceResult | null>(null);
  const [balanceLoading, setBalanceLoading] = useState<boolean>(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBalance = useCallback(async (publicKey: string) => {
    setBalanceLoading(true);
    setBalanceError(null);
    try {
      const result = await fetchTestnetXlmBalance(publicKey);
      setBalance(result);
    } catch (err) {
      setBalance(null);
      setBalanceError(
        err instanceof Error ? err.message : 'Unable to fetch Testnet XLM balance from Horizon.',
      );
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  // Silently restore connection across reloads if user previously connected and Freighter is still authorized.
  useEffect(() => {
    if (!readWalletFlag()) return;

    let cancelled = false;
    void (async () => {
      const session = await restoreFreighterSession();
      if (cancelled) return;

      if (!session) {
        writeWalletFlag(false);
        return;
      }

      setAddress(session.address);
      setNetwork(session.network);
      setNetworkPassphrase(session.networkPassphrase);
      setStatus('connected');
      void loadBalance(session.address);
    })();

    return () => {
      cancelled = true;
    };
  }, [loadBalance]);

  // Watch for active account or network changes in Freighter while connected.
  useEffect(() => {
    if (status !== 'connected') return;

    const watcher = new WatchWalletChanges(3000);
    watcher.watch((changes) => {
      const nextAddress = changes.address?.trim() ?? '';
      if (nextAddress && isValidStellarPublicKey(nextAddress) && nextAddress !== address) {
        setAddress(nextAddress);
        void loadBalance(nextAddress);
      }
      if (changes.network && changes.network !== network) {
        setNetwork(changes.network);
      }
      if (changes.networkPassphrase && changes.networkPassphrase !== networkPassphrase) {
        setNetworkPassphrase(changes.networkPassphrase);
      }
    });

    return () => {
      watcher.stop();
    };
  }, [status, address, network, networkPassphrase, loadBalance]);

  const connect = useCallback(async () => {
    setStatus('connecting');
    setErrorMessage(null);
    try {
      const session = await connectFreighterWallet();
      writeWalletFlag(true);
      setAddress(session.address);
      setNetwork(session.network);
      setNetworkPassphrase(session.networkPassphrase);
      setStatus('connected');
      await loadBalance(session.address);
    } catch (err) {
      writeWalletFlag(false);
      setAddress(null);
      setNetwork(null);
      setNetworkPassphrase(null);
      setBalance(null);
      if (err instanceof WalletError && err.code === 'NOT_INSTALLED') {
        setStatus('not_installed');
        setErrorMessage(err.message);
      } else {
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to connect Freighter wallet.',
        );
      }
    }
  }, [loadBalance]);

  const disconnect = useCallback(() => {
    writeWalletFlag(false);
    setStatus('disconnected');
    setAddress(null);
    setNetwork(null);
    setNetworkPassphrase(null);
    setBalance(null);
    setBalanceError(null);
    setErrorMessage(null);
  }, []);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    await loadBalance(address);
  }, [address, loadBalance]);

  const dismissError = useCallback(() => {
    setErrorMessage(null);
    if (status === 'error' || status === 'not_installed') {
      setStatus('disconnected');
    }
  }, [status]);

  const isNetworkMismatch =
    status === 'connected' && !isTestnetNetwork(network, networkPassphrase);

  return {
    status,
    address,
    network,
    networkPassphrase,
    isNetworkMismatch,
    balance,
    balanceLoading,
    balanceError,
    errorMessage,
    connect,
    disconnect,
    refreshBalance,
    dismissError,
  };
}
