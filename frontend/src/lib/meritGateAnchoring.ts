import {
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from '@stellar/stellar-sdk';
import {
  ACTIVE_STELLAR_NETWORK,
  CONTRACT_REGISTRY,
  assertContractDomain,
  assertNetworkMatch,
  getStellarExpertTxUrl,
  isValidStellarPublicKey,
} from '../config/stellarNetwork';
import { TIER_RANK, type ReputationTier } from '../types/meritgate';
import { computeSha256Hex } from './sorobanClient';
import { getSignerAdapter, type SignerProviderId } from './signerAdapter';
import { assertAuthorizedRole, type AuthSession } from './supabaseAuth';
import { mapStellarError, type TxLifecycleCallback } from './txLifecycle';

export type AnchorExecutionMode = 'testnet_signed' | 'deterministic_preview';

export interface AnchorWalletContext {
  address: string | null;
  network: string | null;
  networkPassphrase: string | null;
  providerId?: SignerProviderId;
  submitOnChain?: boolean;
}

export interface OnChainAnchorReceipt {
  method: 'validate_checkin' | 'update_attendee_tier';
  contractId: string;
  networkId: string;
  payloadHash: string;
  txHash: string;
  ledger: number | null;
  explorerUrl: string | null;
  mode: AnchorExecutionMode;
  warning?: string;
}

function hexToBytes32(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, '').padEnd(64, '0').slice(0, 64);
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return bytes;
}

/**
 * Deterministic canonical JSON payload for check-in anchoring.
 */
export async function computeCheckInAnchorHash(params: {
  contractId: string;
  eventId: number;
  organizerAddress: string;
  attendeeAddress: string;
  tier: ReputationTier;
  eligible: boolean;
}): Promise<string> {
  const canonical = JSON.stringify({
    v: 1,
    domain: 'meritgate_core:checkin',
    contractId: params.contractId,
    eventId: params.eventId,
    organizer: params.organizerAddress,
    attendee: params.attendeeAddress,
    tier: params.tier,
    eligible: params.eligible,
  });
  return computeSha256Hex(canonical);
}

/**
 * Deterministic canonical JSON payload for post-event AI audit anchoring.
 */
export async function computePostEventAuditAnchorHash(params: {
  contractId: string;
  eventId: number;
  attendeeAddress: string;
  recommendedTier: ReputationTier;
  trustScore: number;
  auditHash: string;
}): Promise<string> {
  const canonical = JSON.stringify({
    v: 1,
    domain: 'meritgate_core:tier_audit',
    contractId: params.contractId,
    eventId: params.eventId,
    attendee: params.attendeeAddress,
    recommendedTier: params.recommendedTier,
    trustScore: params.trustScore,
    auditHash: params.auditHash,
  });
  return computeSha256Hex(canonical);
}

async function submitSorobanCoreInvocation(params: {
  contractId: string;
  method: 'validate_checkin' | 'update_attendee_tier';
  args: ReturnType<typeof nativeToScVal>[];
  sourceAddress: string;
  network: string | null;
  networkPassphrase: string | null;
  providerId?: SignerProviderId;
  onLifecycle?: TxLifecycleCallback;
}): Promise<{ txHash: string; ledger: number | null; explorerUrl: string }> {
  params.onLifecycle?.('checking-network');
  assertContractDomain(params.contractId, 'meritgate_core');
  assertNetworkMatch(
    params.network,
    params.networkPassphrase,
    ACTIVE_STELLAR_NETWORK.networkId,
  );

  const signer = getSignerAdapter(params.providerId ?? 'freighter');
  const server = new rpc.Server(ACTIVE_STELLAR_NETWORK.rpcUrl);
  const contract = new Contract(params.contractId);

  const sourceAccount = await server.getAccount(params.sourceAddress);
  const unsignedTx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: ACTIVE_STELLAR_NETWORK.networkPassphrase,
  })
    .addOperation(contract.call(params.method, ...params.args))
    .setTimeout(60)
    .build();

  const preparedTx = await server.prepareTransaction(unsignedTx);

  params.onLifecycle?.('awaiting-signature');
  const signedXdr = await signer.signTransactionXdr(preparedTx.toXDR(), {
    networkPassphrase: ACTIVE_STELLAR_NETWORK.networkPassphrase,
    address: params.sourceAddress,
    expectedNetworkId: ACTIVE_STELLAR_NETWORK.networkId,
  });

  params.onLifecycle?.('submitting');
  const signedTx = TransactionBuilder.fromXDR(
    signedXdr,
    ACTIVE_STELLAR_NETWORK.networkPassphrase,
  );
  const sendRes = await server.sendTransaction(signedTx);
  if (sendRes.status === 'ERROR') {
    throw new Error('La red Stellar Testnet rechazó la transacción Soroban.');
  }

  let ledger: number | null = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const txStatus = await server.getTransaction(sendRes.hash);
    if (txStatus.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      ledger = txStatus.ledger ?? null;
      params.onLifecycle?.('confirmed');
      return {
        txHash: sendRes.hash,
        ledger,
        explorerUrl: getStellarExpertTxUrl(sendRes.hash, ACTIVE_STELLAR_NETWORK.networkId),
      };
    }
    if (txStatus.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`La transacción Soroban falló en Testnet (${sendRes.hash}).`);
    }
  }

  params.onLifecycle?.('confirmed');
  return {
    txHash: sendRes.hash,
    ledger,
    explorerUrl: getStellarExpertTxUrl(sendRes.hash, ACTIVE_STELLAR_NETWORK.networkId),
  };
}

/**
 * Anchors an organizer check-in decision against the core MeritGate Soroban contract.
 * - Enforces `meritgate_core` domain separation (never touches `merit_gate_vault`).
 * - Always computes a deterministic SHA-256 anchor hash.
 * - When `wallet.submitOnChain` is true with a connected Testnet wallet, signs & submits
 *   `validate_checkin(event_id, attendee)` via the zero-custody signer adapter and returns a live `stellar.expert` URL.
 */
export async function anchorCheckInOnChain(params: {
  contractId?: string;
  eventId: number;
  organizerAddress: string;
  attendeeAddress: string;
  tier: ReputationTier;
  eligible: boolean;
  authSession: AuthSession | null;
  wallet?: AnchorWalletContext;
  onLifecycle?: TxLifecycleCallback;
}): Promise<OnChainAnchorReceipt> {
  assertAuthorizedRole(params.authSession, ['organizer', 'admin']);
  const contractId = (params.contractId || CONTRACT_REGISTRY.meritgateCore.contractId).trim();
  assertContractDomain(contractId, 'meritgate_core');

  const payloadHash = await computeCheckInAnchorHash({
    contractId,
    eventId: params.eventId,
    organizerAddress: params.organizerAddress,
    attendeeAddress: params.attendeeAddress,
    tier: params.tier,
    eligible: params.eligible,
  });

  const canAttemptOnChain =
    Boolean(params.wallet?.submitOnChain) &&
    Boolean(params.wallet?.address) &&
    isValidStellarPublicKey(params.wallet?.address ?? '') &&
    isValidStellarPublicKey(params.attendeeAddress);

  if (canAttemptOnChain && params.wallet?.address) {
    try {
      const live = await submitSorobanCoreInvocation({
        contractId,
        method: 'validate_checkin',
        args: [
          nativeToScVal(BigInt(params.eventId), { type: 'u64' }),
          new Address(params.attendeeAddress).toScVal(),
        ],
        sourceAddress: params.wallet.address,
        network: params.wallet.network,
        networkPassphrase: params.wallet.networkPassphrase,
        providerId: params.wallet.providerId,
        onLifecycle: params.onLifecycle,
      });

      return {
        method: 'validate_checkin',
        contractId,
        networkId: ACTIVE_STELLAR_NETWORK.networkId,
        payloadHash,
        txHash: live.txHash,
        ledger: live.ledger,
        explorerUrl: live.explorerUrl,
        mode: 'testnet_signed',
      };
    } catch (err) {
      params.onLifecycle?.('failed');
      const mapped = mapStellarError(err, 'core');
      return {
        method: 'validate_checkin',
        contractId,
        networkId: ACTIVE_STELLAR_NETWORK.networkId,
        payloadHash,
        txHash: payloadHash,
        ledger: null,
        explorerUrl: null,
        mode: 'deterministic_preview',
        warning: mapped.message,
      };
    }
  }

  return {
    method: 'validate_checkin',
    contractId,
    networkId: ACTIVE_STELLAR_NETWORK.networkId,
    payloadHash,
    txHash: payloadHash,
    ledger: null,
    explorerUrl: null,
    mode: 'deterministic_preview',
  };
}

/**
 * Anchors a post-event AI review evaluation hash (`audit_hash: BytesN<32>`) against `meritgate_core`.
 */
export async function anchorPostEventAuditOnChain(params: {
  contractId?: string;
  eventId: number;
  attendeeAddress: string;
  recommendedTier: ReputationTier;
  trustScore: number;
  auditHash: string;
  authSession: AuthSession | null;
  wallet?: AnchorWalletContext;
  onLifecycle?: TxLifecycleCallback;
}): Promise<OnChainAnchorReceipt> {
  assertAuthorizedRole(params.authSession, ['organizer', 'admin']);
  const contractId = (params.contractId || CONTRACT_REGISTRY.meritgateCore.contractId).trim();
  assertContractDomain(contractId, 'meritgate_core');

  const payloadHash = await computePostEventAuditAnchorHash({
    contractId,
    eventId: params.eventId,
    attendeeAddress: params.attendeeAddress,
    recommendedTier: params.recommendedTier,
    trustScore: params.trustScore,
    auditHash: params.auditHash,
  });

  const canAttemptOnChain =
    Boolean(params.wallet?.submitOnChain) &&
    Boolean(params.wallet?.address) &&
    isValidStellarPublicKey(params.wallet?.address ?? '') &&
    isValidStellarPublicKey(params.attendeeAddress);

  if (canAttemptOnChain && params.wallet?.address) {
    try {
      const live = await submitSorobanCoreInvocation({
        contractId,
        method: 'update_attendee_tier',
        args: [
          new Address(params.attendeeAddress).toScVal(),
          nativeToScVal(TIER_RANK[params.recommendedTier], { type: 'u32' }),
          nativeToScVal(params.trustScore, { type: 'u32' }),
          nativeToScVal(hexToBytes32(params.auditHash), { type: 'bytes' }),
        ],
        sourceAddress: params.wallet.address,
        network: params.wallet.network,
        networkPassphrase: params.wallet.networkPassphrase,
        providerId: params.wallet.providerId,
        onLifecycle: params.onLifecycle,
      });

      return {
        method: 'update_attendee_tier',
        contractId,
        networkId: ACTIVE_STELLAR_NETWORK.networkId,
        payloadHash,
        txHash: live.txHash,
        ledger: live.ledger,
        explorerUrl: live.explorerUrl,
        mode: 'testnet_signed',
      };
    } catch (err) {
      params.onLifecycle?.('failed');
      const mapped = mapStellarError(err, 'core');
      return {
        method: 'update_attendee_tier',
        contractId,
        networkId: ACTIVE_STELLAR_NETWORK.networkId,
        payloadHash,
        txHash: params.auditHash,
        ledger: null,
        explorerUrl: null,
        mode: 'deterministic_preview',
        warning: mapped.message,
      };
    }
  }

  return {
    method: 'update_attendee_tier',
    contractId,
    networkId: ACTIVE_STELLAR_NETWORK.networkId,
    payloadHash,
    txHash: params.auditHash,
    ledger: null,
    explorerUrl: null,
    mode: 'deterministic_preview',
  };
}
