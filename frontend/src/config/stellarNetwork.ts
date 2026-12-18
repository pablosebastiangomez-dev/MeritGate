import testnetDeploymentsJson from './testnetDeployments.json';

export type StellarNetworkId = 'TESTNET' | 'PUBLIC';

export type ContractDomain = 'meritgate_core' | 'hackathon_vault_demo';

export interface TestnetDeploymentEntry {
  version: string;
  label: string;
  contractId: string;
  defaultEventId: number;
  txHash: string;
}

export interface StellarNetworkProfile {
  networkId: StellarNetworkId;
  label: string;
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl: string;
  stellarExpertBaseUrl: string;
  nativeXlmSacId: string;
}

export const STELLAR_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const STELLAR_PUBLIC_PASSPHRASE = 'Public Global Stellar Network ; September 2015';

export const STELLAR_NETWORK_PROFILES: Record<StellarNetworkId, StellarNetworkProfile> = {
  TESTNET: {
    networkId: 'TESTNET',
    label: 'Stellar Testnet',
    networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
    rpcUrl: 'https://soroban-testnet.stellar.org',
    horizonUrl: 'https://horizon-testnet.stellar.org',
    stellarExpertBaseUrl: 'https://stellar.expert/explorer/testnet',
    nativeXlmSacId: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  },
  PUBLIC: {
    networkId: 'PUBLIC',
    label: 'Stellar Mainnet',
    networkPassphrase: STELLAR_PUBLIC_PASSPHRASE,
    rpcUrl: 'https://mainnet.sorobanrpc.com',
    horizonUrl: 'https://horizon.stellar.org',
    stellarExpertBaseUrl: 'https://stellar.expert/explorer/public',
    nativeXlmSacId: 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA',
  },
};

export const KNOWN_TESTNET_CONTRACTS: readonly TestnetDeploymentEntry[] =
  testnetDeploymentsJson as TestnetDeploymentEntry[];

export const LATEST_TESTNET_DEPLOYMENT: TestnetDeploymentEntry = KNOWN_TESTNET_CONTRACTS[0];

export function findDeploymentByContractId(
  contractId: string,
): TestnetDeploymentEntry | undefined {
  const trimmed = contractId.trim();
  return KNOWN_TESTNET_CONTRACTS.find((d) => d.contractId === trimmed);
}

function parseActiveNetworkId(): StellarNetworkId {
  const raw = (import.meta.env.VITE_STELLAR_NETWORK as string | undefined)?.trim().toUpperCase();
  if (raw === 'PUBLIC' || raw === 'MAINNET') {
    return 'PUBLIC';
  }
  return 'TESTNET';
}

const activeNetworkId = parseActiveNetworkId();
const baseProfile = STELLAR_NETWORK_PROFILES[activeNetworkId];

export const ACTIVE_STELLAR_NETWORK: StellarNetworkProfile = {
  ...baseProfile,
  rpcUrl:
    (import.meta.env.VITE_SOROBAN_RPC_URL as string | undefined)?.trim() ||
    (import.meta.env.VITE_STELLAR_RPC_URL as string | undefined)?.trim() ||
    baseProfile.rpcUrl,
  horizonUrl:
    (import.meta.env.VITE_HORIZON_TESTNET_URL as string | undefined)?.trim() ||
    baseProfile.horizonUrl,
  networkPassphrase:
    (import.meta.env.VITE_STELLAR_NETWORK_PASSPHRASE as string | undefined)?.trim() ||
    baseProfile.networkPassphrase,
};

const DEFAULT_ADMIN_ADDRESS =
  'GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO';
const DEFAULT_ORGANIZER_ADDRESS =
  'GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW';
const DEFAULT_ATTENDEE_ADDRESS =
  'GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR';

const RESOLVED_CORE_CONTRACT_ID =
  (import.meta.env.VITE_SOROBAN_CONTRACT_ID as string | undefined)?.trim() ||
  (import.meta.env.VITE_MERITGATE_CONTRACT_ID as string | undefined)?.trim() ||
  LATEST_TESTNET_DEPLOYMENT.contractId;

const RESOLVED_DEFAULT_EVENT_ID = import.meta.env.VITE_DEFAULT_EVENT_ID
  ? Number(import.meta.env.VITE_DEFAULT_EVENT_ID)
  : (findDeploymentByContractId(RESOLVED_CORE_CONTRACT_ID)?.defaultEventId ??
    LATEST_TESTNET_DEPLOYMENT.defaultEventId);

/**
 * Strictly separated contract registry:
 * - `meritgateCore`: Event check-in, reputation tiers, and verifiable credential anchoring.
 * - `hackathonVaultDemo`: Isolated La Bóveda challenge contract (never mixed with organizer/attendee state).
 */
export const CONTRACT_REGISTRY = {
  meritgateCore: {
    domain: 'meritgate_core' as const,
    isDemoOnly: false,
    networkId: activeNetworkId,
    contractId: RESOLVED_CORE_CONTRACT_ID,
    defaultEventId: RESOLVED_DEFAULT_EVENT_ID,
    defaultAdminAddress:
      (import.meta.env.VITE_DEFAULT_ADMIN_ADDRESS as string | undefined)?.trim() ||
      DEFAULT_ADMIN_ADDRESS,
    defaultOrganizerAddress:
      (import.meta.env.VITE_DEFAULT_ORGANIZER_ADDRESS as string | undefined)?.trim() ||
      DEFAULT_ORGANIZER_ADDRESS,
    defaultAttendeeAddress:
      (import.meta.env.VITE_DEFAULT_ATTENDEE_ADDRESS as string | undefined)?.trim() ||
      DEFAULT_ATTENDEE_ADDRESS,
  },
  hackathonVaultDemo: {
    domain: 'hackathon_vault_demo' as const,
    isDemoOnly: true,
    networkId: 'TESTNET' as const,
    contractId:
      (import.meta.env.VITE_VAULT_CONTRACT_ID as string | undefined)?.trim() ||
      'CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL',
    defaultCode: 'Ship It',
    expectedAmountXlm: 5555,
    expectedAmountStroops: 55_550_000_000n,
  },
} as const;

export function isValidStellarPublicKey(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value.trim());
}

export function isValidContractId(value: string): boolean {
  return /^C[A-Z2-7]{55}$/.test(value.trim());
}

export function resolveWalletNetworkId(
  network: string | null | undefined,
  networkPassphrase?: string | null,
): StellarNetworkId | 'UNKNOWN' {
  const upperNet = (network ?? '').trim().toUpperCase();
  const upperPass = (networkPassphrase ?? '').trim().toUpperCase();
  const testnetPass = STELLAR_TESTNET_PASSPHRASE.toUpperCase();
  const publicPass = STELLAR_PUBLIC_PASSPHRASE.toUpperCase();

  if (
    upperNet === 'TESTNET' ||
    upperNet === 'TEST' ||
    upperNet.includes('TESTNET') ||
    upperNet === testnetPass ||
    upperPass === testnetPass ||
    upperPass.includes('TEST SDF NETWORK')
  ) {
    return 'TESTNET';
  }

  if (
    upperNet === 'PUBLIC' ||
    upperNet === 'MAINNET' ||
    upperNet.includes('MAINNET') ||
    upperNet === publicPass ||
    upperPass === publicPass ||
    upperPass.includes('PUBLIC GLOBAL STELLAR')
  ) {
    return 'PUBLIC';
  }

  return 'UNKNOWN';
}

export class NetworkMismatchError extends Error {
  readonly expected: StellarNetworkId;
  readonly actual: StellarNetworkId | 'UNKNOWN';

  constructor(expected: StellarNetworkId, actual: StellarNetworkId | 'UNKNOWN', rawLabel?: string) {
    const actualDisplay = rawLabel?.trim() || actual;
    super(
      `Red incompatible: tu billetera está en ${actualDisplay}, pero esta operación requiere ${STELLAR_NETWORK_PROFILES[expected].label} (${expected}). Cambiá la red en tu billetera antes de firmar.`,
    );
    this.name = 'NetworkMismatchError';
    this.expected = expected;
    this.actual = actual;
  }
}

/**
 * Strict pre-signing guard that blocks any Testnet/Mainnet mismatch before building or signing a transaction.
 */
export function assertNetworkMatch(
  walletNetwork: string | null | undefined,
  walletPassphrase: string | null | undefined,
  expectedNetwork: StellarNetworkId = ACTIVE_STELLAR_NETWORK.networkId,
): void {
  const resolved = resolveWalletNetworkId(walletNetwork, walletPassphrase);
  if (resolved !== expectedNetwork) {
    throw new NetworkMismatchError(expectedNetwork, resolved, walletNetwork ?? undefined);
  }
}

/**
 * Domain boundary guard: prevents hackathon vault demo contract IDs from being used
 * in core MeritGate check-in / credential flows (and vice versa).
 */
export function assertContractDomain(
  contractId: string,
  expectedDomain: ContractDomain,
): void {
  const trimmed = contractId.trim();
  if (!isValidContractId(trimmed)) {
    throw new Error('Contract ID de Soroban inválido.');
  }

  if (
    expectedDomain === 'meritgate_core' &&
    trimmed === CONTRACT_REGISTRY.hackathonVaultDemo.contractId
  ) {
    throw new Error(
      'Separación de dominio: el contrato demo de La Bóveda no puede utilizarse para operaciones de check-in o credenciales de eventos.',
    );
  }

  if (
    expectedDomain === 'hackathon_vault_demo' &&
    KNOWN_TESTNET_CONTRACTS.some((entry) => entry.contractId === trimmed)
  ) {
    throw new Error(
      'Separación de dominio: un contrato core de MeritGate no puede invocarse como contrato de La Bóveda.',
    );
  }
}

export function getStellarExpertTxUrl(
  txHash: string,
  networkId: StellarNetworkId = ACTIVE_STELLAR_NETWORK.networkId,
): string {
  return `${STELLAR_NETWORK_PROFILES[networkId].stellarExpertBaseUrl}/tx/${encodeURIComponent(txHash)}`;
}

export function getStellarExpertContractUrl(
  contractId: string,
  networkId: StellarNetworkId = ACTIVE_STELLAR_NETWORK.networkId,
): string {
  return `${STELLAR_NETWORK_PROFILES[networkId].stellarExpertBaseUrl}/contract/${encodeURIComponent(contractId)}`;
}
