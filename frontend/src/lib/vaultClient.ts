import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk';
import {
  ACTIVE_STELLAR_NETWORK,
  CONTRACT_REGISTRY,
  assertContractDomain,
  assertNetworkMatch,
  getStellarExpertContractUrl,
  getStellarExpertTxUrl,
  isValidStellarPublicKey,
} from '../config/stellarNetwork';
import { getSignerAdapter, type SignerProviderId } from './signerAdapter';
import { mapStellarError, withRetryBackoff, type TxLifecycleCallback } from './txLifecycle';

const STROOPS_PER_XLM = 10_000_000;

/**
 * Isolated configuration for the La Bóveda hackathon demo contract (`hackathon_vault_demo`).
 * Strictly separated from MeritGate core organizer/attendee event contracts.
 */
export const DEFAULT_VAULT_CONTRACT_ID = CONTRACT_REGISTRY.hackathonVaultDemo.contractId;

export const VAULT_CONFIG = {
  domain: CONTRACT_REGISTRY.hackathonVaultDemo.domain,
  isDemoOnly: CONTRACT_REGISTRY.hackathonVaultDemo.isDemoOnly,
  networkId: CONTRACT_REGISTRY.hackathonVaultDemo.networkId,
  contractId: CONTRACT_REGISTRY.hackathonVaultDemo.contractId,
  rpcUrl: ACTIVE_STELLAR_NETWORK.rpcUrl,
  networkPassphrase: ACTIVE_STELLAR_NETWORK.networkPassphrase,
  defaultCode: CONTRACT_REGISTRY.hackathonVaultDemo.defaultCode,
  expectedAmountXlm: CONTRACT_REGISTRY.hackathonVaultDemo.expectedAmountXlm,
  expectedAmountStroops: CONTRACT_REGISTRY.hackathonVaultDemo.expectedAmountStroops,
} as const;

export interface VaultStatusSnapshot {
  initialized: boolean;
  claimed: boolean;
  amountStroops: bigint;
  amountXlm: number;
  balanceStroops: bigint;
  balanceXlm: number;
  xlmToken: string;
  admin: string;
  claimedBy: string | null;
  fetchedAt: string;
}

export interface VaultClaimInput {
  contractId?: string;
  claimantAddress: string;
  code: string;
  network: string | null;
  networkPassphrase: string | null;
  providerId?: SignerProviderId;
  onLifecycle?: TxLifecycleCallback;
}

export interface VaultClaimResult {
  txHash: string;
  ledger: number | null;
  explorerUrl: string;
  claimantAddress: string;
  contractId: string;
}

export function getVaultContractExplorerUrl(
  contractId: string = VAULT_CONFIG.contractId,
): string {
  return getStellarExpertContractUrl(contractId, 'TESTNET');
}

function stroopsToXlm(stroops: bigint): number {
  return Number(stroops) / STROOPS_PER_XLM;
}

/**
 * Reads live state from the Testnet Soroban vault contract using read-only simulation
 * with bounded retry/backoff on transient RPC failures.
 */
export async function fetchVaultStatus(
  contractId: string = VAULT_CONFIG.contractId,
): Promise<VaultStatusSnapshot> {
  const trimmedContractId = contractId.trim();
  assertContractDomain(trimmedContractId, 'hackathon_vault_demo');

  const server = new rpc.Server(VAULT_CONFIG.rpcUrl);
  const contract = new Contract(trimmedContractId);
  const simAccount = new Account(CONTRACT_REGISTRY.meritgateCore.defaultAdminAddress, '0');

  const tx = new TransactionBuilder(simAccount, {
    fee: BASE_FEE,
    networkPassphrase: VAULT_CONFIG.networkPassphrase,
  })
    .addOperation(contract.call('get_status'))
    .setTimeout(30)
    .build();

  let sim;
  try {
    sim = await withRetryBackoff(() => server.simulateTransaction(tx), {
      maxAttempts: 3,
      baseDelayMs: 350,
    });
  } catch (err) {
    throw mapStellarError(err, 'vault');
  }

  if (!rpc.Api.isSimulationSuccess(sim)) {
    const errMsg = 'error' in sim ? String(sim.error) : 'Falló la consulta al contrato';
    throw mapStellarError(errMsg, 'vault');
  }

  if (!sim.result?.retval) {
    throw new Error('El contrato no devolvió estado.');
  }

  const raw = scValToNative(sim.result.retval) as Record<string, unknown>;
  const amountStroops = BigInt(String(raw.amount ?? 0));
  const balanceStroops = BigInt(String(raw.balance ?? 0));
  const rawClaimedBy = raw.claimed_by;

  return {
    initialized: Boolean(raw.initialized),
    claimed: Boolean(raw.claimed),
    amountStroops,
    amountXlm: stroopsToXlm(amountStroops),
    balanceStroops,
    balanceXlm: stroopsToXlm(balanceStroops),
    xlmToken: String(raw.xlm_token ?? ''),
    admin: String(raw.admin ?? ''),
    claimedBy: typeof rawClaimedBy === 'string' && rawClaimedBy.length > 0 ? rawClaimedBy : null,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Invokes `claim(claimant, code)` on the isolated Stellar Testnet Soroban vault contract.
 * Enforces strict Testnet network matching, domain separation, typed lifecycle transitions,
 * and zero-custody signing via the signer adapter.
 */
export async function claimVaultWithFreighter(
  input: VaultClaimInput,
): Promise<VaultClaimResult> {
  const contractId = (input.contractId ?? VAULT_CONFIG.contractId).trim();
  const claimantAddress = input.claimantAddress.trim();
  const code = input.code.trim();

  try {
    input.onLifecycle?.('checking-network');
    assertContractDomain(contractId, 'hackathon_vault_demo');
    assertNetworkMatch(input.network, input.networkPassphrase, 'TESTNET');

    if (!isValidStellarPublicKey(claimantAddress)) {
      throw new Error('Conectá primero una billetera válida de Stellar Testnet.');
    }
    if (!code) {
      throw new Error('Ingresá el código de desbloqueo de La Bóveda (por ejemplo: Ship It).');
    }

    const server = new rpc.Server(VAULT_CONFIG.rpcUrl);
    const contract = new Contract(contractId);
    const signer = getSignerAdapter(input.providerId ?? 'freighter');

    const sourceAccount = await withRetryBackoff(() => server.getAccount(claimantAddress), {
      maxAttempts: 2,
      baseDelayMs: 300,
    });

    const unsignedTx = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: VAULT_CONFIG.networkPassphrase,
    })
      .addOperation(
        contract.call(
          'claim',
          new Address(claimantAddress).toScVal(),
          nativeToScVal(code, { type: 'string' }),
        ),
      )
      .setTimeout(60)
      .build();

    const preparedTx = await server.prepareTransaction(unsignedTx);

    input.onLifecycle?.('awaiting-signature');
    const signedTxXdr = await signer.signTransactionXdr(preparedTx.toXDR(), {
      networkPassphrase: VAULT_CONFIG.networkPassphrase,
      address: claimantAddress,
      expectedNetworkId: 'TESTNET',
    });

    input.onLifecycle?.('submitting');
    const signedTx = TransactionBuilder.fromXDR(signedTxXdr, VAULT_CONFIG.networkPassphrase);
    const sendResponse = await server.sendTransaction(signedTx);

    if (sendResponse.status === 'ERROR') {
      const detail = sendResponse.errorResult
        ? sendResponse.errorResult.toXDR('base64')
        : 'La red rechazó la transacción.';
      throw new Error(`No se pudo enviar la transacción a Testnet: ${detail}`);
    }

    const txHash = sendResponse.hash;
    let ledger: number | null = null;

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const txStatus = await server.getTransaction(txHash);
      if (txStatus.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        ledger = txStatus.ledger ?? null;
        input.onLifecycle?.('confirmed');
        return {
          txHash,
          ledger,
          explorerUrl: getStellarExpertTxUrl(txHash, 'TESTNET'),
          claimantAddress,
          contractId,
        };
      }
      if (txStatus.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error(
          `La transacción falló en Testnet (hash ${txHash}). Verificá si La Bóveda ya fue reclamada o si el código es exacto.`,
        );
      }
    }

    input.onLifecycle?.('confirmed');
    return {
      txHash,
      ledger,
      explorerUrl: getStellarExpertTxUrl(txHash, 'TESTNET'),
      claimantAddress,
      contractId,
    };
  } catch (err) {
    input.onLifecycle?.('failed');
    throw mapStellarError(err, 'vault');
  }
}
