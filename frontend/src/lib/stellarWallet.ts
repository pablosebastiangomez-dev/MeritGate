import { WatchWalletChanges } from '@stellar/freighter-api';
import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Operation,
  TransactionBuilder,
} from '@stellar/stellar-sdk';
import {
  ACTIVE_STELLAR_NETWORK,
  STELLAR_TESTNET_PASSPHRASE,
  assertNetworkMatch,
  getStellarExpertTxUrl,
  isValidStellarPublicKey,
  resolveWalletNetworkId,
} from '../config/stellarNetwork';
import { getSignerAdapter, type SignerProviderId } from './signerAdapter';
import {
  StellarTxError,
  mapStellarError,
  withRetryBackoff,
  type TxLifecycleCallback,
} from './txLifecycle';

export const HORIZON_TESTNET_URL = ACTIVE_STELLAR_NETWORK.horizonUrl;

export const FREIGHTER_INSTALL_URL = 'https://www.freighter.app/';
export const FRIENDBOT_TESTNET_URL = 'https://laboratory.stellar.org/#account-creator?network=test';
export const DEFAULT_PAYMENT_MEMO = 'SHIP-S97KF8';
export { STELLAR_TESTNET_PASSPHRASE, getStellarExpertTxUrl };

export interface TestnetPaymentInput {
  sourceAddress: string;
  destination: string;
  amountXlm: string;
  memo: string;
  network: string | null;
  networkPassphrase: string | null;
  providerId?: SignerProviderId;
  onLifecycle?: TxLifecycleCallback;
}

export interface TestnetPaymentResult {
  txHash: string;
  ledger: number;
  explorerUrl: string;
  destination: string;
  amountXlm: string;
  memo: string;
}

export interface ConnectedWalletSession {
  address: string;
  network: string;
  networkPassphrase: string;
}

export interface TestnetBalanceResult {
  xlm: string;
  rawXlm: number;
  funded: boolean;
  fetchedAt: string;
}

export class WalletError extends Error {
  code: 'NOT_INSTALLED' | 'REJECTED' | 'LOCKED' | 'UNKNOWN';

  constructor(code: WalletError['code'], message: string) {
    super(message);
    this.name = 'WalletError';
    this.code = code;
  }
}

export function isTestnetNetwork(
  network: string | null | undefined,
  networkPassphrase?: string | null,
): boolean {
  return resolveWalletNetworkId(network, networkPassphrase) === 'TESTNET';
}

/**
 * Passively reads Freighter's active network name and passphrase without prompting.
 * Falls back to getNetworkDetails() if getNetwork() omits either field.
 */
export async function readFreighterNetwork(): Promise<{
  network: string;
  networkPassphrase: string;
}> {
  return getSignerAdapter('freighter').getNetwork();
}

export function formatXlmAmount(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return '0.00';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
}

/**
 * Fetches live Testnet XLM balance from Stellar Testnet Horizon.
 * Handles unfunded (404) Testnet accounts gracefully without throwing.
 */
export async function fetchTestnetXlmBalance(publicKey: string): Promise<TestnetBalanceResult> {
  const trimmed = publicKey.trim();
  if (!isValidStellarPublicKey(trimmed)) {
    throw new Error('Clave pública Stellar G... inválida.');
  }

  const endpoint = `${HORIZON_TESTNET_URL.replace(/\/$/, '')}/accounts/${encodeURIComponent(trimmed)}`;
  const response = await withRetryBackoff(
    async () => {
      const res = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
      });
      if (res.status >= 500 || res.status === 429) {
        throw new Error(`Horizon Testnet respondió HTTP ${res.status}`);
      }
      return res;
    },
    { maxAttempts: 3, baseDelayMs: 350 },
  );

  if (response.status === 404) {
    return {
      xlm: '0.00',
      rawXlm: 0,
      funded: false,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (!response.ok) {
    throw new Error(`Horizon Testnet respondió HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    balances?: Array<{ asset_type?: string; balance?: string }>;
  };

  const nativeEntry = data.balances?.find((entry) => entry.asset_type === 'native');
  const rawXlm = nativeEntry?.balance ? Number(nativeEntry.balance) : 0;
  const safeAmount = Number.isFinite(rawXlm) ? rawXlm : 0;

  return {
    xlm: formatXlmAmount(safeAmount),
    rawXlm: safeAmount,
    funded: true,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Prompts Freighter for read-only public address access and reads active network.
 * Never requests or stores private keys.
 */
export async function connectFreighterWallet(): Promise<ConnectedWalletSession> {
  try {
    const session = await getSignerAdapter('freighter').connect();
    return {
      address: session.address,
      network: session.network,
      networkPassphrase: session.networkPassphrase,
    };
  } catch (err) {
    if (err instanceof StellarTxError) {
      if (err.code === 'SIGNER_UNAVAILABLE') {
        throw new WalletError('NOT_INSTALLED', err.message);
      }
      if (err.code === 'USER_REJECTED') {
        throw new WalletError(
          'REJECTED',
          'Se canceló la conexión con Freighter. Podés seguir en modo solo lectura o conectar en cualquier momento.',
        );
      }
      if (err.code === 'WALLET_NOT_CONNECTED') {
        throw new WalletError('LOCKED', err.message);
      }
      throw new WalletError('UNKNOWN', err.message);
    }
    throw new WalletError('UNKNOWN', mapStellarError(err).message);
  }
}

/**
 * Silently restores an existing authorized Freighter session on page reload.
 * Strictly passive: only calls isConnected / isAllowed / getAddress / getNetwork
 * and NEVER triggers interactive Freighter prompts or throws user-facing errors.
 */
export async function restoreFreighterSession(): Promise<ConnectedWalletSession | null> {
  const session = await getSignerAdapter('freighter').restoreSession();
  if (!session) return null;
  return {
    address: session.address,
    network: session.network,
    networkPassphrase: session.networkPassphrase,
  };
}

/**
 * Builds, signs via the zero-custody signer adapter (Freighter / Pollar-ready), and submits
 * a native XLM payment transaction on Stellar Testnet via Horizon with typed lifecycle states.
 */
export async function sendTestnetXlmPayment(
  input: TestnetPaymentInput,
): Promise<TestnetPaymentResult> {
  const sourceAddress = input.sourceAddress.trim();
  const destination = input.destination.trim();
  const memoText = input.memo.trim();
  const parsedAmount = Number(input.amountXlm.trim());

  try {
    input.onLifecycle?.('checking-network');

    if (!isValidStellarPublicKey(sourceAddress)) {
      throw new Error('Conectá primero una billetera válida de Stellar Testnet en Freighter.');
    }
    assertNetworkMatch(input.network, input.networkPassphrase, 'TESTNET');

    if (!destination || !isValidStellarPublicKey(destination)) {
      throw new Error('El destino debe ser una clave pública Stellar G... válida de 56 caracteres.');
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      throw new Error('El monto debe ser un valor positivo de XLM mayor a 0.');
    }

    const memoByteLength = new TextEncoder().encode(memoText).length;
    if (memoByteLength > 28) {
      throw new Error('El memo de texto en Stellar debe tener 28 bytes o menos.');
    }

    const formattedAmount = parsedAmount.toFixed(7).replace(/\.?0+$/, '');
    const networkPassphrase = ACTIVE_STELLAR_NETWORK.networkPassphrase;
    const server = new Horizon.Server(HORIZON_TESTNET_URL);

    const sourceAccount = await withRetryBackoff(() => server.loadAccount(sourceAddress), {
      maxAttempts: 2,
      baseDelayMs: 300,
    });

    const txBuilder = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase,
    })
      .addOperation(
        Operation.payment({
          destination,
          asset: Asset.native(),
          amount: formattedAmount,
        }),
      )
      .setTimeout(60);

    if (memoText) {
      txBuilder.addMemo(Memo.text(memoText));
    }

    const unsignedTx = txBuilder.build();
    const signer = getSignerAdapter(input.providerId ?? 'freighter');

    input.onLifecycle?.('awaiting-signature');
    const signedTxXdr = await signer.signTransactionXdr(unsignedTx.toXDR(), {
      networkPassphrase,
      address: sourceAddress,
      expectedNetworkId: 'TESTNET',
    });

    input.onLifecycle?.('submitting');
    const signedTx = TransactionBuilder.fromXDR(signedTxXdr, networkPassphrase);
    const response = await server.submitTransaction(signedTx);

    input.onLifecycle?.('confirmed');
    return {
      txHash: response.hash,
      ledger: response.ledger,
      explorerUrl: getStellarExpertTxUrl(response.hash, 'TESTNET'),
      destination,
      amountXlm: formattedAmount,
      memo: memoText,
    };
  } catch (err) {
    input.onLifecycle?.('failed');
    throw mapStellarError(err, 'payment');
  }
}

export { WatchWalletChanges };
