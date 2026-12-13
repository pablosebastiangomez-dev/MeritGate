import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  type xdr,
} from '@stellar/stellar-sdk';
import type { ReputationTier } from '../types/meritgate';
import testnetDeploymentsJson from '../config/testnetDeployments.json';

export interface TestnetDeploymentEntry {
  version: string;
  label: string;
  contractId: string;
  defaultEventId: number;
  txHash: string;
}

export const KNOWN_TESTNET_CONTRACTS: readonly TestnetDeploymentEntry[] =
  testnetDeploymentsJson as TestnetDeploymentEntry[];

export const LATEST_TESTNET_DEPLOYMENT: TestnetDeploymentEntry = KNOWN_TESTNET_CONTRACTS[0];

export function findDeploymentByContractId(
  contractId: string,
): TestnetDeploymentEntry | undefined {
  const trimmed = contractId.trim();
  return KNOWN_TESTNET_CONTRACTS.find((d) => d.contractId === trimmed);
}

const DEFAULT_TESTNET_RPC = 'https://soroban-testnet.stellar.org';
const DEFAULT_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
const DEFAULT_ADMIN_ADDRESS =
  'GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO';
const DEFAULT_ORGANIZER_ADDRESS =
  'GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW';
const DEFAULT_ATTENDEE_ADDRESS =
  'GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR';

const STROOPS_PER_XLM = 10_000_000;

const RESOLVED_DEFAULT_CONTRACT_ID =
  import.meta.env.VITE_SOROBAN_CONTRACT_ID ||
  import.meta.env.VITE_MERITGATE_CONTRACT_ID ||
  LATEST_TESTNET_DEPLOYMENT.contractId;

const RESOLVED_DEFAULT_EVENT_ID = import.meta.env.VITE_DEFAULT_EVENT_ID
  ? Number(import.meta.env.VITE_DEFAULT_EVENT_ID)
  : (findDeploymentByContractId(RESOLVED_DEFAULT_CONTRACT_ID)?.defaultEventId ??
    LATEST_TESTNET_DEPLOYMENT.defaultEventId);

/**
 * Public Stellar Soroban Testnet configuration.
 * Automatically driven by `frontend/src/config/testnetDeployments.json` unless overridden via `VITE_*` env vars.
 */
export const SOROBAN_CONFIG = {
  network: import.meta.env.VITE_STELLAR_NETWORK || 'TESTNET',
  rpcUrl:
    import.meta.env.VITE_SOROBAN_RPC_URL ||
    import.meta.env.VITE_STELLAR_RPC_URL ||
    DEFAULT_TESTNET_RPC,
  networkPassphrase:
    import.meta.env.VITE_STELLAR_NETWORK_PASSPHRASE || DEFAULT_TESTNET_PASSPHRASE,
  contractId: RESOLVED_DEFAULT_CONTRACT_ID,
  defaultAdminAddress:
    import.meta.env.VITE_DEFAULT_ADMIN_ADDRESS || DEFAULT_ADMIN_ADDRESS,
  defaultOrganizerAddress:
    import.meta.env.VITE_DEFAULT_ORGANIZER_ADDRESS || DEFAULT_ORGANIZER_ADDRESS,
  defaultAttendeeAddress:
    import.meta.env.VITE_DEFAULT_ATTENDEE_ADDRESS || DEFAULT_ATTENDEE_ADDRESS,
  defaultEventId: RESOLVED_DEFAULT_EVENT_ID,
} as const;

export interface OnChainContractConfig {
  admin: string;
  auditor: string;
  treasury: string;
  feeToken: string;
  feePerCheckinStroops: bigint;
  feePerCheckinXlm: number;
}

export interface OnChainOrganizerProfile {
  address: string;
  approved: boolean;
  earlyAdopter: boolean;
  freeEventsGranted: number;
  freeEventsRemaining: number;
  eventsCreated: number;
}

export interface OnChainEventRecord {
  eventId: number;
  organizer: string;
  minTier: ReputationTier;
  isFreeEvent: boolean;
  feePerCheckinStroops: bigint;
  feePerCheckinXlm: number;
  validatedCheckins: number;
  excludedAttempts: number;
  totalFeesCollectedXlm: number;
  createdAt: number;
  closed: boolean;
  closedAt: number;
}

export interface OnChainAttendeeRecord {
  address: string;
  tier: ReputationTier;
  trustScore: number;
  lastAuditHash: string;
  validatedCheckins: number;
  excludedAttempts: number;
  updatedAt: number;
}

export type DataSourceMode = 'live_rpc' | 'preview_fallback';

export interface LiveSorobanSnapshot {
  dataSource: DataSourceMode;
  rpcUrl: string;
  contractId: string;
  config: OnChainContractConfig | null;
  organizer: OnChainOrganizerProfile | null;
  event: OnChainEventRecord | null;
  attendee: OnChainAttendeeRecord | null;
  eligibleForEvent: boolean | null;
  lastSyncedAt: string | null;
  error: string | null;
}

export function isValidStellarPublicKey(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value.trim());
}

export function isValidContractId(value: string): boolean {
  return /^C[A-Z2-7]{55}$/.test(value.trim());
}

export function isLiveSorobanConfigured(): boolean {
  return isValidContractId(SOROBAN_CONFIG.contractId);
}

export function getContractExplorerUrl(contractId: string = SOROBAN_CONFIG.contractId): string {
  return `https://lab.stellar.org/r/testnet/contract/${contractId}`;
}

export function formatShortAddress(address: string): string {
  if (address.length <= 14) return address;
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}

export function formatShortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function bytesToHex(bytes: unknown): string {
  if (typeof bytes === 'string') {
    return bytes.startsWith('0x') ? bytes : `0x${bytes}`;
  }
  if (bytes instanceof Uint8Array) {
    return (
      '0x' +
      Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    );
  }
  return '0x' + '0'.repeat(64);
}

export function mapScValTier(raw: unknown): ReputationTier {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 3 || value === 'Gold') return 'Gold';
  if (value === 2 || value === 'Silver') return 'Silver';
  if (value === 0 || value === 'Restricted') return 'Restricted';
  return 'New';
}

function stroopsToXlm(stroops: bigint | number | string | undefined): number {
  if (stroops === undefined || stroops === null) return 0;
  const numeric = typeof stroops === 'bigint' ? Number(stroops) : Number(stroops);
  return Number.isFinite(numeric) ? numeric / STROOPS_PER_XLM : 0;
}

function createRpcServer(): rpc.Server {
  return new rpc.Server(SOROBAN_CONFIG.rpcUrl);
}

/**
 * Executes a read-only Soroban contract call via `simulateTransaction`.
 * Requires zero private keys and zero transaction fees.
 */
async function simulateContractRead(
  method: string,
  args: xdr.ScVal[] = [],
  contractId: string = SOROBAN_CONFIG.contractId,
  sourcePublicKey: string = SOROBAN_CONFIG.defaultAdminAddress,
): Promise<unknown> {
  if (!isValidContractId(contractId)) {
    throw new Error('Soroban Contract ID is invalid.');
  }

  const server = createRpcServer();
  const contract = new Contract(contractId);
  const simAccount = new Account(sourcePublicKey, '0');

  const tx = new TransactionBuilder(simAccount, {
    fee: BASE_FEE,
    networkPassphrase: SOROBAN_CONFIG.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);

  if (!rpc.Api.isSimulationSuccess(sim)) {
    const errMsg = 'error' in sim ? String(sim.error) : 'Simulation failed';
    throw new Error(errMsg);
  }

  if (!sim.result?.retval) {
    return null;
  }

  return scValToNative(sim.result.retval);
}

export async function fetchOnChainConfig(
  contractId: string = SOROBAN_CONFIG.contractId,
): Promise<OnChainContractConfig | null> {
  const raw = (await simulateContractRead('get_config', [], contractId)) as Record<
    string,
    unknown
  > | null;
  if (!raw) return null;

  const feeStroops = BigInt(String(raw.fee_per_checkin ?? 0));
  return {
    admin: String(raw.admin ?? ''),
    auditor: String(raw.auditor ?? ''),
    treasury: String(raw.treasury ?? ''),
    feeToken: String(raw.fee_token ?? ''),
    feePerCheckinStroops: feeStroops,
    feePerCheckinXlm: stroopsToXlm(feeStroops),
  };
}

export async function fetchOnChainOrganizer(
  organizerAddress: string,
  contractId: string = SOROBAN_CONFIG.contractId,
): Promise<OnChainOrganizerProfile | null> {
  if (!isValidStellarPublicKey(organizerAddress)) return null;
  const raw = (await simulateContractRead(
    'get_organizer',
    [new Address(organizerAddress).toScVal()],
    contractId,
  )) as Record<string, unknown> | null;

  if (!raw) return null;

  return {
    address: organizerAddress,
    approved: Boolean(raw.approved),
    earlyAdopter: Boolean(raw.early_adopter),
    freeEventsGranted: Number(raw.free_events_granted ?? 0),
    freeEventsRemaining: Number(raw.free_events_remaining ?? 0),
    eventsCreated: Number(raw.events_created ?? 0),
  };
}

export async function fetchOnChainEvent(
  eventId: number,
  contractId: string = SOROBAN_CONFIG.contractId,
): Promise<OnChainEventRecord | null> {
  if (!Number.isInteger(eventId) || eventId <= 0) return null;
  const raw = (await simulateContractRead(
    'get_event',
    [nativeToScVal(BigInt(eventId), { type: 'u64' })],
    contractId,
  )) as Record<string, unknown> | null;

  if (!raw) return null;

  const feeStroops = BigInt(String(raw.fee_per_checkin ?? 0));
  return {
    eventId: Number(raw.event_id ?? eventId),
    organizer: String(raw.organizer ?? ''),
    minTier: mapScValTier(raw.min_tier),
    isFreeEvent: Boolean(raw.is_free_event),
    feePerCheckinStroops: feeStroops,
    feePerCheckinXlm: stroopsToXlm(feeStroops),
    validatedCheckins: Number(raw.validated_checkins ?? 0),
    excludedAttempts: Number(raw.excluded_attempts ?? 0),
    totalFeesCollectedXlm: stroopsToXlm(raw.total_fees_collected as bigint | number | string),
    createdAt: Number(raw.created_at ?? 0),
    closed: Boolean(raw.closed ?? false),
    closedAt: Number(raw.closed_at ?? 0),
  };
}

export async function fetchOnChainAttendee(
  attendeeAddress: string,
  contractId: string = SOROBAN_CONFIG.contractId,
): Promise<OnChainAttendeeRecord | null> {
  if (!isValidStellarPublicKey(attendeeAddress)) return null;
  const raw = (await simulateContractRead(
    'get_attendee',
    [new Address(attendeeAddress).toScVal()],
    contractId,
  )) as Record<string, unknown> | null;

  if (!raw) return null;

  return {
    address: attendeeAddress,
    tier: mapScValTier(raw.tier),
    trustScore: Number(raw.trust_score ?? 50),
    lastAuditHash: bytesToHex(raw.last_audit_hash),
    validatedCheckins: Number(raw.validated_checkins ?? 0),
    excludedAttempts: Number(raw.excluded_attempts ?? 0),
    updatedAt: Number(raw.updated_at ?? 0),
  };
}

export async function fetchOnChainEligibility(
  eventId: number,
  attendeeAddress: string,
  contractId: string = SOROBAN_CONFIG.contractId,
): Promise<boolean | null> {
  if (!Number.isInteger(eventId) || eventId <= 0 || !isValidStellarPublicKey(attendeeAddress)) {
    return null;
  }
  const raw = await simulateContractRead(
    'check_eligibility',
    [nativeToScVal(BigInt(eventId), { type: 'u64' }), new Address(attendeeAddress).toScVal()],
    contractId,
  );
  return typeof raw === 'boolean' ? raw : null;
}

export async function fetchLiveMeritGateSnapshot(params: {
  contractId?: string;
  organizerAddress: string;
  attendeeAddress: string;
  eventId: number;
}): Promise<LiveSorobanSnapshot> {
  const activeContractId = params.contractId || SOROBAN_CONFIG.contractId;
  const [configRes, orgRes, evtRes, attRes, eligRes] = await Promise.allSettled([
    fetchOnChainConfig(activeContractId),
    fetchOnChainOrganizer(params.organizerAddress, activeContractId),
    fetchOnChainEvent(params.eventId, activeContractId),
    fetchOnChainAttendee(params.attendeeAddress, activeContractId),
    fetchOnChainEligibility(params.eventId, params.attendeeAddress, activeContractId),
  ]);

  const config = configRes.status === 'fulfilled' ? configRes.value : null;
  const organizer = orgRes.status === 'fulfilled' ? orgRes.value : null;
  const event = evtRes.status === 'fulfilled' ? evtRes.value : null;
  const attendee = attRes.status === 'fulfilled' ? attRes.value : null;
  const eligibleForEvent = eligRes.status === 'fulfilled' ? eligRes.value : null;

  const hasLiveResponse = Boolean(config || organizer || event || attendee);
  const firstError =
    [configRes, orgRes, evtRes, attRes].find((r) => r.status === 'rejected') ?? null;

  return {
    dataSource: hasLiveResponse ? 'live_rpc' : 'preview_fallback',
    rpcUrl: SOROBAN_CONFIG.rpcUrl,
    contractId: activeContractId,
    config,
    organizer,
    event,
    attendee,
    eligibleForEvent,
    lastSyncedAt: new Date().toISOString(),
    error:
      !hasLiveResponse && firstError && firstError.status === 'rejected'
        ? String(firstError.reason instanceof Error ? firstError.reason.message : firstError.reason)
        : null,
  };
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
  // Write actions remain wallet-signed (Freighter / Stellar Wallets Kit) with zero client-side key custody.
  const txHash = await computeSha256Hex(`${method}:${subject}:${extra ?? ''}:${Date.now()}`);
  return {
    method,
    contractId: SOROBAN_CONFIG.contractId,
    network: SOROBAN_CONFIG.network,
    txHash,
    mode: isLiveSorobanConfigured() ? 'testnet' : 'simulated',
  };
}
