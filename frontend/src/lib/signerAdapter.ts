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
  isValidStellarPublicKey,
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
 * Optional runtime bridge for Pollar SDK / embedded wallet integration.
 * Allows plugging in Pollar without modifying MeritGate's transaction builders or zero-custody boundary.
 */
export interface PollarInjectedBridge {
  isReady?: () => Promise<boolean> | boolean;
  getSession?: () => Promise<{ address: string; network?: string; networkPassphrase?: string } | null>;
  connect: () => Promise<{ address: string; network?: string; networkPassphrase?: string }>;
  signTransaction: (
    xdr: string,
    options: { networkPassphrase: string; address: string },
  ) => Promise<{ signedTxXdr: string }>;
}

declare global {
  interface Window {
    __POLLAR_STELLAR_SIGNER__?: PollarInjectedBridge;
  }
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
 * Pollar-compatible non-custodial signer adapter.
 * Ready for Pollar SDK / passkey smart-account integration without storing any private key material.
 */
export class PollarSignerAdapter implements StellarSignerAdapter {
  readonly providerId = 'pollar' as const;
  readonly displayName = 'Pollar (Smart Account)';
  readonly custodyModel = 'non_custodial_embedded' as const;

  private getBridge(): PollarInjectedBridge | null {
    if (typeof window === 'undefined') return null;
    return window.__POLLAR_STELLAR_SIGNER__ ?? null;
  }

  async isAvailable(): Promise<boolean> {
    const bridge = this.getBridge();
    if (!bridge) return false;
    if (!bridge.isReady) return true;
    return Boolean(await bridge.isReady());
  }

  async restoreSession(): Promise<SignerSession | null> {
    const bridge = this.getBridge();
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
    const bridge = this.getBridge();
    if (!bridge) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'El adaptador Pollar está listo para integrarse, pero el SDK de Pollar no está montado en esta sesión. Usá Freighter mientras tanto.',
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
    const bridge = this.getBridge();
    if (!bridge) {
      throw new StellarTxError(
        'SIGNER_UNAVAILABLE',
        'El firmador Pollar no está inicializado en este entorno.',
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
