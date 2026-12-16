import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WatchWalletChanges,
  WalletError,
  connectFreighterWallet,
  fetchTestnetXlmBalance,
  isTestnetNetwork,
  readFreighterNetwork,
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

export type WalletErrorScope = 'header' | 'modal' | null;

export interface StellarWalletState {
  status: WalletStatus;
  address: string | null;
  network: string | null;
  networkPassphrase: string | null;
  isTestnet: boolean;
  isNetworkMismatch: boolean;
  networkChecking: boolean;
  switchNetworkHint: string | null;
  balance: TestnetBalanceResult | null;
  balanceLoading: boolean;
  balanceError: string | null;
  errorMessage: string | null;
  errorScope: WalletErrorScope;
  connect: (scope?: 'header' | 'modal') => Promise<void>;
  disconnect: () => void;
  refreshBalance: () => Promise<void>;
  refreshNetwork: () => Promise<boolean>;
  requestSwitchToTestnet: () => Promise<boolean>;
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
  const [errorScope, setErrorScope] = useState<WalletErrorScope>(null);
  const [networkChecking, setNetworkChecking] = useState<boolean>(false);
  const [switchNetworkHint, setSwitchNetworkHint] = useState<string | null>(null);

  const addressRef = useRef<string | null>(address);
  const networkRef = useRef<string | null>(network);
  const networkPassphraseRef = useRef<string | null>(networkPassphrase);
  const balanceRequestIdRef = useRef<number>(0);

  addressRef.current = address;
  networkRef.current = network;
  networkPassphraseRef.current = networkPassphrase;

  const loadBalance = useCallback(async (publicKey: string) => {
    const requestId = ++balanceRequestIdRef.current;
    setBalanceLoading(true);
    setBalanceError(null);
    try {
      const result = await fetchTestnetXlmBalance(publicKey);
      if (requestId !== balanceRequestIdRef.current) return;
      setBalance(result);
    } catch (err) {
      if (requestId !== balanceRequestIdRef.current) return;
      setBalance(null);
      setBalanceError(
        err instanceof Error ? err.message : 'No se pudo consultar el saldo XLM en Horizon Testnet.',
      );
    } finally {
      if (requestId === balanceRequestIdRef.current) {
        setBalanceLoading(false);
      }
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

  // Single live watcher while connected: handles account switches, network switches,
  // and revoked permissions / locked wallet without duplicating listeners or leaving stale sessions.
  useEffect(() => {
    if (status !== 'connected') return;

    let disposed = false;
    const watcher = new WatchWalletChanges(3000);
    watcher.watch((changes) => {
      if (disposed) return;

      const nextAddress = changes.address?.trim() ?? '';
      if (changes.error || !nextAddress || !isValidStellarPublicKey(nextAddress)) {
        // Extension locked or site access revoked — exit cleanly to read-only mode.
        balanceRequestIdRef.current += 1;
        writeWalletFlag(false);
        setStatus('disconnected');
        setAddress(null);
        setNetwork(null);
        setNetworkPassphrase(null);
        setBalance(null);
        setBalanceLoading(false);
        setBalanceError(null);
        return;
      }

      const addressChanged = nextAddress !== addressRef.current;
      if (addressChanged) {
        setAddress(nextAddress);
        void loadBalance(nextAddress);
      }

      const nextNetwork = changes.network || networkRef.current;
      const nextPassphrase = changes.networkPassphrase || networkPassphraseRef.current;
      const networkChanged =
        (Boolean(changes.network) && changes.network !== networkRef.current) ||
        (Boolean(changes.networkPassphrase) &&
          changes.networkPassphrase !== networkPassphraseRef.current);

      if (changes.network && changes.network !== networkRef.current) {
        setNetwork(changes.network);
      }
      if (changes.networkPassphrase && changes.networkPassphrase !== networkPassphraseRef.current) {
        setNetworkPassphrase(changes.networkPassphrase);
      }
      if (networkChanged && !addressChanged && isTestnetNetwork(nextNetwork, nextPassphrase)) {
        setSwitchNetworkHint(null);
        void loadBalance(nextAddress);
      } else if (isTestnetNetwork(nextNetwork, nextPassphrase)) {
        setSwitchNetworkHint(null);
      }
    });

    return () => {
      disposed = true;
      watcher.stop();
    };
  }, [status, loadBalance]);

  const connect = useCallback(async (scope: 'header' | 'modal' = 'header') => {
    setStatus('connecting');
    setErrorMessage(null);
    setErrorScope(null);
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
      setErrorScope(scope);
      if (err instanceof WalletError && err.code === 'NOT_INSTALLED') {
        setStatus('not_installed');
        setErrorMessage(err.message);
      } else {
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'No se pudo conectar la billetera Freighter.',
        );
      }
    }
  }, [loadBalance]);

  const disconnect = useCallback(() => {
    balanceRequestIdRef.current += 1;
    writeWalletFlag(false);
    setStatus('disconnected');
    setAddress(null);
    setNetwork(null);
    setNetworkPassphrase(null);
    setBalance(null);
    setBalanceLoading(false);
    setBalanceError(null);
    setErrorMessage(null);
    setErrorScope(null);
    setNetworkChecking(false);
    setSwitchNetworkHint(null);
  }, []);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    await loadBalance(address);
  }, [address, loadBalance]);

  const refreshNetwork = useCallback(async (): Promise<boolean> => {
    if (status !== 'connected') return false;
    setNetworkChecking(true);
    try {
      const net = await readFreighterNetwork();
      setNetwork(net.network);
      setNetworkPassphrase(net.networkPassphrase);
      const onTestnet = isTestnetNetwork(net.network, net.networkPassphrase);
      if (onTestnet) {
        setSwitchNetworkHint(null);
        if (addressRef.current) {
          void loadBalance(addressRef.current);
        }
      }
      return onTestnet;
    } catch {
      return false;
    } finally {
      setNetworkChecking(false);
    }
  }, [status, loadBalance]);

  const requestSwitchToTestnet = useCallback(async (): Promise<boolean> => {
    const onTestnet = await refreshNetwork();
    if (!onTestnet) {
      setSwitchNetworkHint(
        'Freighter requiere cambiar de red manualmente: abrí la extensión Freighter, cambiá el selector superior de Mainnet/Public a Testnet y luego tocá Re-verificar.',
      );
    }
    return onTestnet;
  }, [refreshNetwork]);

  const dismissError = useCallback(() => {
    setErrorMessage(null);
    setErrorScope(null);
    if (status === 'error' || status === 'not_installed') {
      setStatus('disconnected');
    }
  }, [status]);

  const isTestnet =
    status === 'connected' && isTestnetNetwork(network, networkPassphrase);
  const isNetworkMismatch = status === 'connected' && !isTestnet;

  return {
    status,
    address,
    network,
    networkPassphrase,
    isTestnet,
    isNetworkMismatch,
    networkChecking,
    switchNetworkHint,
    balance,
    balanceLoading,
    balanceError,
    errorMessage,
    errorScope,
    connect,
    disconnect,
    refreshBalance,
    refreshNetwork,
    requestSwitchToTestnet,
    dismissError,
  };
}
