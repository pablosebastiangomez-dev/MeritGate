import { signTransaction } from '@stellar/freighter-api';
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
import { SOROBAN_CONFIG, isValidContractId, isValidStellarPublicKey } from './sorobanClient';
import { getStellarExpertTxUrl, isTestnetNetwork } from './stellarWallet';

const STROOPS_PER_XLM = 10_000_000;

/**
 * Default deployed Testnet contract ID for La Bóveda (5,555 XLM vault).
 * Can be overridden with VITE_VAULT_CONTRACT_ID in environment variables.
 */
export const DEFAULT_VAULT_CONTRACT_ID =
  'CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL';

export const VAULT_CONFIG = {
  contractId:
    (import.meta.env.VITE_VAULT_CONTRACT_ID as string | undefined)?.trim() ||
    DEFAULT_VAULT_CONTRACT_ID,
  rpcUrl: SOROBAN_CONFIG.rpcUrl,
  networkPassphrase: SOROBAN_CONFIG.networkPassphrase,
  defaultCode: 'Ship It',
  expectedAmountXlm: 5555,
  expectedAmountStroops: 55_550_000_000n,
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
  return `https://stellar.expert/explorer/testnet/contract/${encodeURIComponent(contractId)}`;
}

function stroopsToXlm(stroops: bigint): number {
  return Number(stroops) / STROOPS_PER_XLM;
}

function mapVaultContractError(rawMessage: string): string {
  if (/Error\(Contract,\s*#5\)/i.test(rawMessage)) {
    return 'La Bóveda ya fue reclamada anteriormente. El premio de 5,555 XLM solo puede cobrarse una vez.';
  }
  if (/Error\(Contract,\s*#6\)/i.test(rawMessage)) {
    return 'Código incorrecto. Verificá que el código sea exactamente "Ship It" (respetando mayúsculas y espacio).';
  }
  if (/Error\(Contract,\s*#7\)/i.test(rawMessage)) {
    return 'El contrato de La Bóveda no tiene saldo suficiente en Testnet para completar el reclamo.';
  }
  if (/Error\(Contract,\s*#2\)/i.test(rawMessage)) {
    return 'El contrato de La Bóveda todavía no fue inicializado.';
  }
  if (/Account not found/i.test(rawMessage) || /404/.test(rawMessage)) {
    return 'Tu cuenta de Stellar Testnet todavía no está fondeada. Fondeala con Friendbot (para cubrir el fee de red) e intentá de nuevo.';
  }
  return rawMessage;
}

function extractErrorMessage(err: unknown): string {
  if (!err) return 'Error desconocido al interactuar con La Bóveda.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return String(err);
}

/**
 * Reads live state from the Testnet Soroban vault contract using read-only simulation.
 */
export async function fetchVaultStatus(
  contractId: string = VAULT_CONFIG.contractId,
): Promise<VaultStatusSnapshot> {
  const trimmedContractId = contractId.trim();
  if (!isValidContractId(trimmedContractId)) {
    throw new Error('Contract ID de La Bóveda inválido o pendiente de despliegue.');
  }

  const server = new rpc.Server(VAULT_CONFIG.rpcUrl);
  const contract = new Contract(trimmedContractId);
  const simAccount = new Account(SOROBAN_CONFIG.defaultAdminAddress, '0');

  const tx = new TransactionBuilder(simAccount, {
    fee: BASE_FEE,
    networkPassphrase: VAULT_CONFIG.networkPassphrase,
  })
    .addOperation(contract.call('get_status'))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) {
    const errMsg = 'error' in sim ? String(sim.error) : 'Falló la consulta al contrato';
    throw new Error(mapVaultContractError(errMsg));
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
 * Invokes `claim(claimant, code)` on the Stellar Testnet Soroban vault contract.
 * Signing is strictly delegated to Freighter (zero private key custody).
 */
export async function claimVaultWithFreighter(
  input: VaultClaimInput,
): Promise<VaultClaimResult> {
  const contractId = (input.contractId ?? VAULT_CONFIG.contractId).trim();
  const claimantAddress = input.claimantAddress.trim();
  const code = input.code.trim();

  if (!isValidContractId(contractId)) {
    throw new Error('Contract ID de La Bóveda inválido.');
  }
  if (!isValidStellarPublicKey(claimantAddress)) {
    throw new Error('Conectá primero una billetera válida de Stellar Testnet en Freighter.');
  }
  if (!isTestnetNetwork(input.network, input.networkPassphrase)) {
    throw new Error(
      `Freighter está en ${input.network || 'otra red'}. Cambiá Freighter a TESTNET antes de reclamar.`,
    );
  }
  if (!code) {
    throw new Error('Ingresá el código de desbloqueo de La Bóveda (por ejemplo: Ship It).');
  }

  const server = new rpc.Server(VAULT_CONFIG.rpcUrl);
  const contract = new Contract(contractId);

  let sourceAccount: Account;
  try {
    sourceAccount = await server.getAccount(claimantAddress);
  } catch (err) {
    throw new Error(mapVaultContractError(extractErrorMessage(err)));
  }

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

  let preparedTx;
  try {
    preparedTx = await server.prepareTransaction(unsignedTx);
  } catch (err) {
    throw new Error(mapVaultContractError(extractErrorMessage(err)));
  }

  const signed = await signTransaction(preparedTx.toXDR(), {
    networkPassphrase: VAULT_CONFIG.networkPassphrase,
    address: claimantAddress,
  });

  if (signed.error || !signed.signedTxXdr) {
    const rawErr = extractErrorMessage(signed.error);
    throw new Error(rawErr || 'La firma de la transacción fue cancelada en Freighter.');
  }

  const signedTx = TransactionBuilder.fromXDR(
    signed.signedTxXdr,
    VAULT_CONFIG.networkPassphrase,
  );

  const sendResponse = await server.sendTransaction(signedTx);
  if (sendResponse.status === 'ERROR') {
    const detail = sendResponse.errorResult
      ? sendResponse.errorResult.toXDR('base64')
      : 'La red rechazó la transacción.';
    throw new Error(`No se pudo enviar la transacción a Testnet: ${detail}`);
  }

  const txHash = sendResponse.hash;
  let ledger: number | null = null;

  // Poll Stellar RPC for final confirmation (up to ~30 seconds)
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const txStatus = await server.getTransaction(txHash);
    if (txStatus.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      ledger = txStatus.ledger ?? null;
      return {
        txHash,
        ledger,
        explorerUrl: getStellarExpertTxUrl(txHash),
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

  return {
    txHash,
    ledger,
    explorerUrl: getStellarExpertTxUrl(txHash),
    claimantAddress,
    contractId,
  };
}
