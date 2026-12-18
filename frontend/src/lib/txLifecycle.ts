import { NetworkMismatchError } from '../config/stellarNetwork';

export type TxLifecycleStatus =
  | 'idle'
  | 'checking-network'
  | 'awaiting-signature'
  | 'submitting'
  | 'confirmed'
  | 'failed';

export type TxLifecycleCallback = (status: TxLifecycleStatus, detail?: string) => void;

export interface TxLifecycleSnapshot<TResult = unknown> {
  status: TxLifecycleStatus;
  detail: string | null;
  txHash: string | null;
  ledger: number | null;
  explorerUrl: string | null;
  result: TResult | null;
  error: StellarTxError | null;
  updatedAt: string;
}

export const TX_LIFECYCLE_LABELS: Record<TxLifecycleStatus, string> = {
  idle: 'Listo',
  'checking-network': 'Verificando red Stellar…',
  'awaiting-signature': 'Esperando firma en billetera…',
  submitting: 'Enviando y confirmando on-chain…',
  confirmed: 'Confirmado en Stellar Testnet',
  failed: 'Transacción no completada',
};

export type TxErrorCode =
  | 'NETWORK_MISMATCH'
  | 'WALLET_NOT_CONNECTED'
  | 'SIGNER_UNAVAILABLE'
  | 'USER_REJECTED'
  | 'SIMULATION_REJECTED'
  | 'RPC_TIMEOUT'
  | 'HORIZON_UNAVAILABLE'
  | 'ACCOUNT_UNFUNDED'
  | 'CONTRACT_ERROR'
  | 'UNKNOWN';

export class StellarTxError extends Error {
  readonly code: TxErrorCode;
  readonly retryable: boolean;
  readonly rawDetail: string;

  constructor(code: TxErrorCode, message: string, options?: { retryable?: boolean; rawDetail?: string }) {
    super(message);
    this.name = 'StellarTxError';
    this.code = code;
    this.retryable = Boolean(options?.retryable);
    this.rawDetail = options?.rawDetail ?? message;
  }
}

export function extractRawErrorMessage(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return String(err);
}

/**
 * Translates low-level Freighter, Soroban RPC, and Horizon errors into actionable Spanish messages.
 */
export function mapStellarError(err: unknown, context?: 'vault' | 'payment' | 'core'): StellarTxError {
  if (err instanceof StellarTxError) {
    return err;
  }
  if (err instanceof NetworkMismatchError) {
    return new StellarTxError('NETWORK_MISMATCH', err.message, {
      retryable: false,
      rawDetail: err.message,
    });
  }

  const raw = extractRawErrorMessage(err);

  // User rejected / cancelled in wallet popup
  if (/reject|cancel|declin|denied|user closed/i.test(raw)) {
    return new StellarTxError(
      'USER_REJECTED',
      'Cancelaste la firma en tu billetera. No se envió ninguna transacción.',
      { retryable: false, rawDetail: raw },
    );
  }

  // Account not funded on Testnet
  if (/account not found|404|op_no_destination|no tiene fondos/i.test(raw)) {
    return new StellarTxError(
      'ACCOUNT_UNFUNDED',
      'Tu cuenta de Stellar Testnet todavía no tiene fondos. Fondeala con Friendbot e intentá nuevamente.',
      { retryable: false, rawDetail: raw },
    );
  }

  // Vault-specific Soroban error codes
  if (context === 'vault') {
    if (/Error\(Contract,\s*#5\)/i.test(raw)) {
      return new StellarTxError(
        'CONTRACT_ERROR',
        'La Bóveda ya fue reclamada anteriormente. El premio de 5,555 XLM solo puede cobrarse una vez.',
        { retryable: false, rawDetail: raw },
      );
    }
    if (/Error\(Contract,\s*#6\)/i.test(raw)) {
      return new StellarTxError(
        'CONTRACT_ERROR',
        'Código incorrecto. Verificá que el código sea exactamente "Ship It" (respetando mayúsculas y espacio).',
        { retryable: false, rawDetail: raw },
      );
    }
    if (/Error\(Contract,\s*#7\)/i.test(raw)) {
      return new StellarTxError(
        'CONTRACT_ERROR',
        'El contrato de La Bóveda no tiene saldo suficiente en Testnet para completar el reclamo.',
        { retryable: false, rawDetail: raw },
      );
    }
    if (/Error\(Contract,\s*#2\)/i.test(raw)) {
      return new StellarTxError(
        'CONTRACT_ERROR',
        'El contrato de La Bóveda todavía no fue inicializado.',
        { retryable: false, rawDetail: raw },
      );
    }
  }

  // Generic Soroban contract / simulation rejection
  if (/Error\(Contract,|HostError|simulation failed|tx_bad_auth|tx_failed/i.test(raw)) {
    return new StellarTxError(
      'SIMULATION_REJECTED',
      `La simulación del contrato Soroban fue rechazada: ${raw}`,
      { retryable: false, rawDetail: raw },
    );
  }

  // RPC / Horizon timeout or transient network error
  if (
    /timeout|timed out|aborted|abortError|504|503|502|429|failed to fetch|networkerror|econnreset/i.test(
      raw,
    )
  ) {
    return new StellarTxError(
      'RPC_TIMEOUT',
      'El nodo de Stellar Testnet (RPC/Horizon) tardó demasiado o no respondió temporalmente. Intentá nuevamente en unos segundos.',
      { retryable: true, rawDetail: raw },
    );
  }

  return new StellarTxError(
    'UNKNOWN',
    raw || 'Ocurrió un error inesperado al comunicarse con la red Stellar.',
    { retryable: false, rawDetail: raw },
  );
}

export interface RetryBackoffOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  shouldRetry?: (err: unknown, attempt: number) => boolean;
}

function isTransientReadError(err: unknown): boolean {
  if (err instanceof NetworkMismatchError) return false;
  if (err instanceof StellarTxError) return err.retryable;
  const raw = extractRawErrorMessage(err);
  if (/404|account not found|Error\(Contract,|reject|cancel|invalid/i.test(raw)) {
    return false;
  }
  return /timeout|timed out|aborted|504|503|502|429|failed to fetch|network|econnreset|socket/i.test(
    raw,
  );
}

/**
 * Bounded exponential backoff with jitter for transient Soroban RPC & Horizon read queries.
 * Never retries user rejections, network mismatches, or deterministic contract errors.
 */
export async function withRetryBackoff<T>(
  operation: () => Promise<T>,
  options: RetryBackoffOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(options.maxAttempts ?? 3, 5));
  const baseDelayMs = options.baseDelayMs ?? 350;
  const maxDelayMs = options.maxDelayMs ?? 2500;
  const shouldRetry = options.shouldRetry ?? isTransientReadError;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !shouldRetry(err, attempt)) {
        throw err;
      }
      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitter = Math.floor(Math.random() * 120);
      await new Promise((resolve) => setTimeout(resolve, expDelay + jitter));
    }
  }

  throw lastError;
}
