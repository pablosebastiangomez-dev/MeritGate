import {
  WatchWalletChanges,
  getAddress,
  getNetwork,
  getNetworkDetails,
  isAllowed,
  isConnected,
  requestAccess,
  signTransaction,
} from '@stellar/freighter-api';
import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Operation,
  TransactionBuilder,
} from '@stellar/stellar-sdk';
import { SOROBAN_CONFIG, isValidStellarPublicKey } from './sorobanClient';

export const HORIZON_TESTNET_URL =
  import.meta.env.VITE_HORIZON_TESTNET_URL || 'https://horizon-testnet.stellar.org';

export const FREIGHTER_INSTALL_URL = 'https://www.freighter.app/';
export const FRIENDBOT_TESTNET_URL = 'https://laboratory.stellar.org/#account-creator?network=test';
export const DEFAULT_PAYMENT_MEMO = 'SHIP-S97KF8';
export const STELLAR_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';

export function getStellarExpertTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(txHash)}`;
}

export interface TestnetPaymentInput {
  sourceAddress: string;
  destination: string;
  amountXlm: string;
  memo: string;
  network: string | null;
  networkPassphrase: string | null;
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

function extractFreighterError(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return String(err);
}

export function isTestnetNetwork(
  network: string | null | undefined,
  networkPassphrase?: string | null,
): boolean {
  const rawNet = (network ?? '').trim();
  const upperNet = rawNet.toUpperCase();
  const rawPass = (networkPassphrase ?? '').trim();
  const upperPass = rawPass.toUpperCase();
  const expectedPass = SOROBAN_CONFIG.networkPassphrase.trim().toUpperCase();
  const canonicalPass = STELLAR_TESTNET_PASSPHRASE.toUpperCase();

  if (
    upperNet === 'TESTNET' ||
    upperNet === 'TEST' ||
    upperNet.includes('TESTNET') ||
    upperNet === canonicalPass ||
    upperNet === expectedPass
  ) {
    return true;
  }

  if (
    rawPass.length > 0 &&
    (upperPass === canonicalPass ||
      upperPass === expectedPass ||
      upperPass.includes('TEST SDF NETWORK'))
  ) {
    return true;
  }

  return false;
}

/**
 * Passively reads Freighter's active network name and passphrase without prompting.
 * Falls back to getNetworkDetails() if getNetwork() omits either field.
 */
export async function readFreighterNetwork(): Promise<{
  network: string;
  networkPassphrase: string;
}> {
  const net = await getNetwork();
  let network = (!net.error && net.network ? net.network.trim() : '') || '';
  let networkPassphrase =
    (!net.error && net.networkPassphrase ? net.networkPassphrase.trim() : '') || '';

  if (!network || !networkPassphrase) {
    try {
      const details = await getNetworkDetails();
      if (!details.error) {
        if (!network && details.network) network = details.network.trim();
        if (!networkPassphrase && details.networkPassphrase) {
          networkPassphrase = details.networkPassphrase.trim();
        }
      }
    } catch {
      // Ignore fallback errors; use whatever getNetwork() returned
    }
  }

  return {
    network: network || 'UNKNOWN',
    networkPassphrase,
  };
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
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
  });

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
  let installed = false;
  try {
    const conn = await isConnected();
    installed = Boolean(conn?.isConnected);
  } catch {
    installed = false;
  }

  if (!installed) {
    throw new WalletError(
      'NOT_INSTALLED',
      'No se detectó la extensión Freighter. Instalá Freighter para conectar una billetera de Stellar Testnet.',
    );
  }

  const access = await requestAccess();
  if (access.error) {
    const rawMsg = extractFreighterError(access.error);
    const isUserRejection = /reject|cancel|declin|denied/i.test(rawMsg);
    throw new WalletError(
      'REJECTED',
      isUserRejection
        ? 'Se canceló la conexión con Freighter. Podés seguir en modo solo lectura o conectar en cualquier momento.'
        : rawMsg || 'La solicitud de conexión fue rechazada en Freighter.',
    );
  }

  const address = access.address?.trim() ?? '';
  if (!isValidStellarPublicKey(address)) {
    throw new WalletError(
      'LOCKED',
      'Freighter no devolvió una clave pública G... válida. Desbloqueá tu billetera e intentá nuevamente.',
    );
  }

  const net = await readFreighterNetwork();
  return {
    address,
    network: net.network,
    networkPassphrase: net.networkPassphrase,
  };
}

/**
 * Silently restores an existing authorized Freighter session on page reload.
 * Strictly passive: only calls isConnected / isAllowed / getAddress / getNetwork
 * and NEVER triggers interactive Freighter prompts or throws user-facing errors.
 */
export async function restoreFreighterSession(): Promise<ConnectedWalletSession | null> {
  try {
    const conn = await isConnected();
    if (!conn?.isConnected || conn.error) return null;

    const allowed = await isAllowed();
    if (!allowed?.isAllowed || allowed.error) return null;

    const addrRes = await getAddress();
    if (addrRes.error) return null;
    const address = addrRes.address?.trim() ?? '';
    if (!isValidStellarPublicKey(address)) return null;

    const net = await readFreighterNetwork();
    return {
      address,
      network: net.network,
      networkPassphrase: net.networkPassphrase,
    };
  } catch {
    return null;
  }
}

/**
 * Builds, signs via Freighter (zero private key custody), and submits a native XLM
 * payment transaction on Stellar Testnet via Horizon, waiting for ledger confirmation.
 */
export async function sendTestnetXlmPayment(
  input: TestnetPaymentInput,
): Promise<TestnetPaymentResult> {
  const sourceAddress = input.sourceAddress.trim();
  const destination = input.destination.trim();
  const memoText = input.memo.trim();
  const parsedAmount = Number(input.amountXlm.trim());

  if (!isValidStellarPublicKey(sourceAddress)) {
    throw new Error('Conectá primero una billetera válida de Stellar Testnet en Freighter.');
  }
  if (!isTestnetNetwork(input.network, input.networkPassphrase)) {
    throw new Error(
      `Freighter está en ${input.network || 'otra red'}. Cambiá Freighter a TESTNET antes de enviar.`,
    );
  }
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

  // Format up to 7 decimals (Stellar stroop precision) without trailing noise
  const formattedAmount = parsedAmount.toFixed(7).replace(/\.?0+$/, '');
  const networkPassphrase = SOROBAN_CONFIG.networkPassphrase;
  const server = new Horizon.Server(HORIZON_TESTNET_URL);

  let sourceAccount;
  try {
    sourceAccount = await server.loadAccount(sourceAddress);
  } catch {
    throw new Error(
      'Tu cuenta de Testnet todavía no tiene fondos en Horizon. Fondeala con Friendbot e intentá nuevamente.',
    );
  }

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
  const signed = await signTransaction(unsignedTx.toXDR(), {
    networkPassphrase,
    address: sourceAddress,
  });

  if (signed.error || !signed.signedTxXdr) {
    const errMsg = extractFreighterError(signed.error);
    throw new Error(errMsg || 'La firma de la transacción fue cancelada en Freighter.');
  }

  const signedTx = TransactionBuilder.fromXDR(signed.signedTxXdr, networkPassphrase);
  const response = await server.submitTransaction(signedTx);

  return {
    txHash: response.hash,
    ledger: response.ledger,
    explorerUrl: getStellarExpertTxUrl(response.hash),
    destination,
    amountXlm: formattedAmount,
    memo: memoText,
  };
}

export { WatchWalletChanges };
