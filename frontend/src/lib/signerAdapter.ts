import {
  getAddress,
  getNetwork,
  getNetworkDetails,
  isAllowed,
  isConnected,
  requestAccess,
  signTransaction,
} from '@stellar/freighter-api';
import {
  ACTIVE_STELLAR_NETWORK,
  assertNetworkMatch,
  isValidStellarPublicKey,
  resolveWalletNetworkId,
  type StellarNetworkId,
} from '../config/stellarNetwork';
import { StellarTxError, extractRawErrorMessage, mapStellarError } from './txLifecycle';

export type SignerProviderId = 'freighter' | 'pollar';

export type CustodyModel = 'non_custodial_extension' | 'non_custodial_embedded';

export interface SignerSession {
  provider: SignerProviderId;
  custodyModel: CustodyModel;
  address: string;
  network: string;
  networkPassphrase: string;
}

export interface SignTransactionOptions {
  networkPassphrase: string;
  address: string;
  expectedNetworkId?: StellarNetworkId;
}

/**
 * Zero-custody Stellar transaction signer interface.
 * Private keys never touch MeritGate frontend state, localStorage, or Supabase.
 * Compatible with Freighter today and Pollar embedded/smart-account signers next.
 */
export interface StellarSignerAdapter {
  readonly providerId: SignerProviderId;
  readonly displayName: string;
  readonly custodyModel: CustodyModel;
  isAvailable(): Promise<boolean>;
  restoreSession(): Promise<SignerSession | null>;
  connect(): Promise<SignerSession>;
  getNetwork(): Promise<{ network: string; networkPassphrase: string }>;
  signTransactionXdr(xdr: string, options: SignTransactionOptions): Promise<string>;
}

/**
 * Hardened capability contract for the Pollar embedded/smart-account signer.
 * Unverified injected globals missing explicit provider/version/origin/session verification
 * are rejected fail-closed to mitigate browser extension or script spoofing.
 */
export interface PollarInjectedBridge {
  readonly provider: 'pollar';
  readonly sdkVersion: string;
  readonly allowedOrigin: string;
  isReady: () => Promise<boolean> | boolean;
  verifySession: () => Promise<{ verified: boolean; origin: string }>;
  getSession?: () => Promise<{ address: string; network?: string; networkPassphrase?: string } | null>;
  connect: () => Promise<{ address: string; network?: string; networkPassphrase?: string }>;
  signTransaction: (
    xdr: string,
    options: { networkPassphrase: string; address: string },
  ) => Promise<{ signedTxXdr: string }>;
}

declare global {
  interface Window {
    __POLLAR_STELLAR_SIGNER__?: unknown;
  }
}

const DEFAULT_ALLOWED_ORIGINS = [
  'https://frontend-roan-one-69.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function getAllowedPollarOrigins(): string[] {
  const configured = ((import.meta.env.VITE_POLLAR_ALLOWED_ORIGINS as string | undefined) ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
}

/**
 * Validates that an injected Pollar bridge strictly conforms to the capability contract
 * and origin allowlist (fail-closed against spoofed browser globals).
 */
function resolveVerifiedPollarBridge(): PollarInjectedBridge | null {
  if (typeof window === 'undefined') return null;

  const currentOrigin = window.location.origin;
  const allowedOrigins = getAllowedPollarOrigins();
  if (!allowedOrigins.includes(currentOrigin)) {
    return null;
  }

  const candidate = window.__POLLAR_STELLAR_SIGNER__;
  if (!candidate || typeof candidate !== 'object') return null;

  const bridge = candidate as Partial<PollarInjectedBridge>;
  const validShape =
    bridge.provider === 'pollar' &&
    typeof bridge.sdkVersion === 'string' &&
    bridge.sdkVersion.length >= 3 &&
    typeof bridge.allowedOrigin === 'string' &&
    bridge.allowedOrigin === currentOrigin &&
    typeof bridge.isReady === 'function' &&
    typeof bridge.verifySession === 'function' &&
    typeof bridge.connect === 'function' &&
    typeof bridge.signTransaction === 'function';

  return validShape ? (bridge as PollarInjectedBridge) : null;
}

async function readFreighterNetworkPassive(): Promise<{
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

export class FreighterSignerAdapter implements StellarSignerAdapter {
  readonly providerId = 'freighter' as const;
  readonly displayName = 'Freighter';
  readonly custodyModel = 'non_custodial_extension' as const;

  async isAvailable(): Promise<boolean> {
    try {
      const conn = await isConnected();
      return Boolean(conn?.isConnected);
    } catch {
      return false;
    }
  }

  async restoreSession(): Promise<SignerSession | null> {
    try {
      const conn = await isConnected();
      if (!conn?.isConnected || conn.error) return null;

      const allowed = await isAllowed();
      if (!allowed?.isAllowed || allowed.error) return null;

      const addrRes = await getAddress();
      if (addrRes.error) return null;
      const address = addrRes.address?.trim() ?? '';
      if (!isValidStellarPublicKey(address)) return null;

      const net = await readFreighterNetworkPassive();
      return {
        provider: this.providerId,
        custodyModel: this.custodyModel,
        address,
        network: net.network,
        networkPassphrase: net.networkPassphrase,
      };
    } catch {
      return null;
    }
  }

  async connect(): Promise<SignerSession> {
    const installed = await this.isAvailable();
    if (!installed) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'No se detectó la extensión Freighter. Instalá Freighter para conectar una billetera de Stellar Testnet.',
      );
    }

    const access = await requestAccess();
    if (access.error) {
      throw mapStellarError(access.error);
    }

    const address = access.address?.trim() ?? '';
    if (!isValidStellarPublicKey(address)) {
      throw new StellarTxError(
        'WALLET_NOT_CONNECTED',
        'Freighter no devolvió una clave pública G... válida. Desbloqueá tu billetera e intentá nuevamente.',
      );
    }

    const net = await readFreighterNetworkPassive();
    return {
      provider: this.providerId,
      custodyModel: this.custodyModel,
      address,
      network: net.network,
      networkPassphrase: net.networkPassphrase,
    };
  }

  async getNetwork(): Promise<{ network: string; networkPassphrase: string }> {
    return readFreighterNetworkPassive();
  }

  async signTransactionXdr(xdr: string, options: SignTransactionOptions): Promise<string> {
    const activeNet = await readFreighterNetworkPassive();
    assertNetworkMatch(
      activeNet.network,
      activeNet.networkPassphrase,
      options.expectedNetworkId ?? ACTIVE_STELLAR_NETWORK.networkId,
    );

    const signed = await signTransaction(xdr, {
      networkPassphrase: options.networkPassphrase,
      address: options.address,
    });

    if (signed.error || !signed.signedTxXdr) {
      const raw = extractRawErrorMessage(signed.error);
      throw mapStellarError(raw || 'La firma de la transacción fue cancelada en Freighter.');
    }

    return signed.signedTxXdr;
  }
}

/**
 * Hardened Pollar-compatible non-custodial signer adapter.
 * - Rejects unverified injected globals or disallowed origins.
 * - Enforces `assertNetworkMatch` before every signature.
 * - Fails closed on `PUBLIC` (Mainnet) unless `verifySession()` confirms a cryptographically verified session.
 */
export class PollarSignerAdapter implements StellarSignerAdapter {
  readonly providerId = 'pollar' as const;
  readonly displayName = 'Pollar (Smart Account)';
  readonly custodyModel = 'non_custodial_embedded' as const;

  async isAvailable(): Promise<boolean> {
    const bridge = resolveVerifiedPollarBridge();
    if (!bridge) return false;
    return Boolean(await bridge.isReady());
  }

  async restoreSession(): Promise<SignerSession | null> {
    const bridge = resolveVerifiedPollarBridge();
    if (!bridge?.getSession) return null;
    try {
      const session = await bridge.getSession();
      if (!session || !isValidStellarPublicKey(session.address)) return null;
      return {
        provider: this.providerId,
        custodyModel: this.custodyModel,
        address: session.address.trim(),
        network: session.network?.trim() || ACTIVE_STELLAR_NETWORK.networkId,
        networkPassphrase:
          session.networkPassphrase?.trim() || ACTIVE_STELLAR_NETWORK.networkPassphrase,
      };
    } catch {
      return null;
    }
  }

  async connect(): Promise<SignerSession> {
    const bridge = resolveVerifiedPollarBridge();
    if (!bridge) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'No se detectó un proveedor Pollar verificado para este origen. Usá Freighter o verificá el SDK oficial de Pollar.',
      );
    }

    const verification = await bridge.verifySession();
    if (!verification?.verified || verification.origin !== window.location.origin) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'La sesión del firmador Pollar no superó la verificación de origen.',
      );
    }

    const session = await bridge.connect();
    const address = session.address?.trim() ?? '';
    if (!isValidStellarPublicKey(address)) {
      throw new StellarTxError(
        'WALLET_NOT_CONNECTED',
        'Pollar no devolvió una dirección Stellar válida.',
      );
    }

    return {
      provider: this.providerId,
      custodyModel: this.custodyModel,
      address,
      network: session.network?.trim() || ACTIVE_STELLAR_NETWORK.networkId,
      networkPassphrase:
        session.networkPassphrase?.trim() || ACTIVE_STELLAR_NETWORK.networkPassphrase,
    };
  }

  async getNetwork(): Promise<{ network: string; networkPassphrase: string }> {
    const session = await this.restoreSession();
    return {
      network: session?.network || ACTIVE_STELLAR_NETWORK.networkId,
      networkPassphrase: session?.networkPassphrase || ACTIVE_STELLAR_NETWORK.networkPassphrase,
    };
  }

  async signTransactionXdr(xdr: string, options: SignTransactionOptions): Promise<string> {
    const bridge = resolveVerifiedPollarBridge();
    if (!bridge) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'El firmador Pollar no está verificado para este dominio.',
      );
    }

    const activeNet = await this.getNetwork();
    const expectedNet = options.expectedNetworkId ?? ACTIVE_STELLAR_NETWORK.networkId;
    assertNetworkMatch(activeNet.network, activeNet.networkPassphrase, expectedNet);

    const verification = await bridge.verifySession();
    const resolvedTarget = resolveWalletNetworkId(activeNet.network, options.networkPassphrase);
    if (
      !verification?.verified ||
      verification.origin !== window.location.origin ||
      (resolvedTarget === 'PUBLIC' && !verification.verified)
    ) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'Firma bloqueada: Pollar requiere una sesión criptográficamente verificada para este origen y red.',
      );
    }

    try {
      const res = await bridge.signTransaction(xdr, {
        networkPassphrase: options.networkPassphrase,
        address: options.address,
      });
      if (!res?.signedTxXdr) {
        throw new StellarTxError('USER_REJECTED', 'La firma en Pollar fue cancelada.');
      }
      return res.signedTxXdr;
    } catch (err) {
      throw mapStellarError(err);
    }
  }
}

const ADAPTER_REGISTRY: Record<SignerProviderId, StellarSignerAdapter> = {
  freighter: new FreighterSignerAdapter(),
  pollar: new PollarSignerAdapter(),
};

export function getSignerAdapter(providerId: SignerProviderId = 'freighter'): StellarSignerAdapter {
  return ADAPTER_REGISTRY[providerId];
}

export function listSignerAdapters(): StellarSignerAdapter[] {
  return [ADAPTER_REGISTRY.freighter, ADAPTER_REGISTRY.pollar];
}
