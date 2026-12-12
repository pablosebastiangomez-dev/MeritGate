import type { ReputationTier } from '../types/meritgate';

/**
 * Stellar Soroban client configuration for MeritGate.
 * Replace TODO placeholders in `.env` with live Stellar Testnet values.
 */
export const SOROBAN_CONFIG = {
  network: import.meta.env.VITE_STELLAR_NETWORK || 'TESTNET',
  // TODO: Configure live Stellar Testnet Soroban RPC endpoint
  rpcUrl: import.meta.env.VITE_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org',
  // TODO: Set deployed MeritGate Soroban contract ID after `stellar contract deploy`
  contractId: import.meta.env.VITE_MERITGATE_CONTRACT_ID || 'TODO_DEPLOYED_SOROBAN_CONTRACT_ID',
} as const;

export function isLiveSorobanConfigured(): boolean {
  return !SOROBAN_CONFIG.contractId.startsWith('TODO_');
}

export function formatShortAddress(address: string): string {
  if (address.length <= 14) return address;
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}

export function formatShortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

/**
 * Computes a deterministic SHA-256 hex digest using Web Crypto API.
 * Mirrors the 32-byte `audit_hash: BytesN<32>` committed to Soroban `update_attendee_tier`.
 */
export async function computeSha256Hex(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return (
    '0x' +
    Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export interface SorobanTxPreview {
  method: 'create_event' | 'validate_checkin' | 'update_attendee_tier';
  contractId: string;
  network: string;
  txHash: string;
  mode: 'simulated' | 'testnet';
}

export async function buildSimulatedTxHash(
  method: SorobanTxPreview['method'],
  subject: string,
  extra?: ReputationTier | string,
): Promise<SorobanTxPreview> {
  // TODO: When `isLiveSorobanConfigured()` is true, build & simulate Soroban tx via `@stellar/stellar-sdk`
  // and prompt the organizer's Stellar wallet (Freighter / Stellar Wallets Kit) to sign.
  const txHash = await computeSha256Hex(`${method}:${subject}:${extra ?? ''}:${Date.now()}`);
  return {
    method,
    contractId: SOROBAN_CONFIG.contractId,
    network: SOROBAN_CONFIG.network,
    txHash,
    mode: isLiveSorobanConfigured() ? 'testnet' : 'simulated',
  };
}
