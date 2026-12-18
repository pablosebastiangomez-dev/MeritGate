import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  Wallet,
} from 'lucide-react';
import type { StellarWalletState } from '../hooks/useStellarWallet';
import { formatShortAddress, isValidContractId } from '../lib/sorobanClient';
import { FREIGHTER_INSTALL_URL, FRIENDBOT_TESTNET_URL } from '../lib/stellarWallet';
import {
  VAULT_CONFIG,
  claimVaultWithFreighter,
  fetchVaultStatus,
  getVaultContractExplorerUrl,
  type VaultClaimResult,
  type VaultStatusSnapshot,
} from '../lib/vaultClient';
import { TX_LIFECYCLE_LABELS, type TxLifecycleStatus } from '../lib/txLifecycle';
import { TxLifecycleBanner } from './TxLifecycleBanner';

interface VaultScreenProps {
  wallet: StellarWalletState;
  onBackToApp: () => void;
}

export function VaultScreen({ wallet, onBackToApp }: VaultScreenProps) {
  const contractId = VAULT_CONFIG.contractId;
  const contractConfigured = isValidContractId(contractId);
  const contractExplorerUrl = getVaultContractExplorerUrl(contractId);

  const [code, setCode] = useState<string>(VAULT_CONFIG.defaultCode);
  const [status, setStatus] = useState<VaultStatusSnapshot | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [claiming, setClaiming] = useState<boolean>(false);
  const [txLifecycle, setTxLifecycle] = useState<TxLifecycleStatus>('idle');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<VaultClaimResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<'contract' | 'tx' | null>(null);
  const [techDetailsOpen, setTechDetailsOpen] = useState<boolean>(false);

  const loadStatus = useCallback(async () => {
    if (!contractConfigured) {
      setStatusLoading(false);
      setStatusError('El contrato de La Bóveda todavía no tiene un Contract ID de Testnet configurado.');
      return;
    }

    setStatusLoading(true);
    setStatusError(null);
    try {
      const next = await fetchVaultStatus(contractId);
      setStatus(next);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el estado en vivo de La Bóveda desde Soroban Testnet.',
      );
    } finally {
      setStatusLoading(false);
    }
  }, [contractConfigured, contractId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleCopy = async (value: string, key: 'contract' | 'tx') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const executeClaim = async () => {
    setClaimError(null);

    if (wallet.status !== 'connected' || !wallet.address) {
      setClaimError('Conectá primero tu billetera Freighter en Stellar Testnet.');
      return;
    }
    if (!wallet.isTestnet) {
      setClaimError(
        `Freighter está conectado en ${wallet.network || 'otra red'}. Cambiá Freighter a TESTNET y tocá "Re-verificar red".`,
      );
      return;
    }

    setClaiming(true);
    setTxLifecycle('checking-network');
    try {
      const result = await claimVaultWithFreighter({
        contractId,
        claimantAddress: wallet.address,
        code,
        network: wallet.network,
        networkPassphrase: wallet.networkPassphrase,
        onLifecycle: setTxLifecycle,
      });
      setClaimResult(result);
      await Promise.allSettled([loadStatus(), wallet.refreshBalance()]);
    } catch (err) {
      setTxLifecycle('failed');
      setClaimError(
        err instanceof Error ? err.message : 'No se pudo completar el reclamo en Stellar Testnet.',
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeClaim();
  };

  const isClaimed = Boolean(status?.claimed || claimResult);
  const displayAmountXlm = status?.amountXlm ?? VAULT_CONFIG.expectedAmountXlm;
  const formattedAmount = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(displayAmountXlm);
  const formattedBalance =
    status !== null
      ? new Intl.NumberFormat('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(status.balanceXlm)
      : '—';

  const canSubmitClaim =
    contractConfigured &&
    wallet.status === 'connected' &&
    wallet.isTestnet &&
    !isClaimed &&
    !claiming &&
    code.trim().length > 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-paper text-ink-primary flex flex-col justify-between">
      {/* Subtle Meridian-inspired curved golden background lines */}
      <svg
        viewBox="0 0 1200 720"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-70"
      >
        <defs>
          <linearGradient id="vaultMeridianGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C89D3C" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#C89D3C" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#15803D" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path
          d="M-80 620 C 260 540, 480 240, 860 120 C 1010 72, 1130 56, 1280 35"
          stroke="url(#vaultMeridianGold)"
          strokeWidth="36"
          strokeLinecap="round"
        />
        <path
          d="M-60 670 C 300 580, 520 290, 900 170 C 1040 126, 1150 108, 1290 92"
          stroke="#C89D3C"
          strokeOpacity="0.22"
          strokeWidth="2"
        />
        <circle cx="1040" cy="118" r="76" stroke="#C89D3C" strokeOpacity="0.18" strokeWidth="1.5" />
      </svg>

      {/* Top Navigation */}
      <header className="relative z-10 border-b border-hairline/80 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToApp}
              className="flex items-center gap-2.5 text-left"
              title="Volver a MeritGate"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-primary font-editorial text-sm font-bold text-paper">
                M
              </div>
              <span className="font-editorial text-lg font-bold tracking-tight text-ink-primary">
                MeritGate
              </span>
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9BE7B] bg-[#FBF3DF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#7A5410]">
              <Lock className="h-3 w-3" />
              La Bóveda · Testnet
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition hover:border-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a MeritGate</span>
          </button>
        </div>
      </header>

      {/* Main Vault Challenge Layout */}
      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-hairline bg-white/95 px-3.5 py-1 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <span
              className={`h-2 w-2 rounded-full ${
                isClaimed ? 'bg-ink-muted' : 'bg-[#15803D]'
              }`}
            />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-primary">
              Desafío Soroban · Stellar Testnet
            </span>
          </div>

          <h1 className="font-editorial text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-ink-primary">
            La{' '}
            <span className="font-accent italic font-normal underline decoration-[#C89D3C] decoration-2 underline-offset-4">
              Bóveda
            </span>{' '}
            de 5,555 XLM.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-secondary">
            Un contrato inteligente Soroban en <strong>Stellar Testnet</strong> custodia{' '}
            <strong className="font-mono text-ink-primary">{formattedAmount} XLM</strong>. Conectá tu
            billetera Freighter en Testnet, ingresá el código secreto{' '}
            <code className="rounded-md border border-[#D9BE7B] bg-[#FBF3DF] px-1.5 py-0.5 font-mono text-sm font-semibold text-[#7A5410]">
              Ship It
            </code>{' '}
            y reclamá los fondos directamente on-chain.
          </p>
        </section>

        {/* 2-Column Interactive Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Claim Form + Freighter Connection */}
          <div className="space-y-6 lg:col-span-7">
            {/* Step 1: Freighter Wallet Card */}
            <section className="rounded-2xl border border-hairline/90 bg-white p-6 shadow-[0_4px_16px_rgba(15,23,42,0.045)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    Paso 1 · Billetera Testnet
                  </p>
                  <h2 className="mt-1 font-editorial text-lg font-bold text-ink-primary">
                    Conectar Freighter (Stellar Testnet)
                  </h2>
                </div>

                {wallet.status === 'connected' && wallet.address ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${
                      wallet.isTestnet
                        ? 'border-[#15803D]/30 bg-[#15803D]/10 text-[#15803D]'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        wallet.isTestnet ? 'bg-[#15803D]' : 'bg-amber-500'
                      }`}
                    />
                    {wallet.isTestnet ? 'TESTNET ACTIVA' : `RED: ${wallet.network || 'DESCONOCIDA'}`}
                  </span>
                ) : null}
              </div>

              {wallet.status === 'connected' && wallet.address ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3">
                    <div>
                      <p className="text-[11px] text-ink-muted">Cuenta conectada</p>
                      <p className="font-mono text-xs font-semibold text-ink-primary break-all">
                        {wallet.address}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-ink-muted">Saldo Testnet</p>
                      <p className="font-mono text-sm font-semibold text-ink-primary">
                        {wallet.balanceLoading
                          ? 'Consultando...'
                          : wallet.balance
                            ? `${wallet.balance.xlm} XLM`
                            : '—'}
                      </p>
                    </div>
                  </div>

                  {wallet.isNetworkMismatch && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <div className="space-y-2">
                          <p className="font-semibold">
                            Freighter no está en Stellar Testnet ({wallet.network || 'red distinta'}).
                          </p>
                          <p>
                            Abrí el selector superior de la extensión Freighter, elegí{' '}
                            <strong>Testnet</strong> y tocá <strong>Re-verificar red</strong>.
                          </p>
                          <button
                            type="button"
                            onClick={() => void wallet.requestSwitchToTestnet()}
                            disabled={wallet.networkChecking}
                            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1 font-semibold text-amber-900 transition hover:bg-amber-100"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${wallet.networkChecking ? 'animate-spin' : ''}`}
                            />
                            Re-verificar red
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {wallet.balance && !wallet.balance.funded && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                      Tu cuenta todavía no está fondeada en Testnet (necesitás al menos unos stroops
                      para pagar el fee de red).{' '}
                      <a
                        href={FRIENDBOT_TESTNET_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline"
                      >
                        Fondear con Friendbot
                      </a>
                      .
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void wallet.refreshBalance()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Actualizar saldo
                    </button>
                    <button
                      type="button"
                      onClick={wallet.disconnect}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                    >
                      Desconectar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    La firma se delega 100% a Freighter (custodia cero de claves privadas). Asegurate
                    de tener Freighter configurado en <strong>Testnet</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void wallet.connect('modal')}
                      disabled={wallet.status === 'connecting'}
                      className="inline-flex items-center gap-2 rounded-full bg-ink-primary px-5 py-2.5 text-xs font-semibold text-paper transition hover:bg-ink-secondary disabled:opacity-60"
                    >
                      <Wallet className="h-4 w-4" />
                      {wallet.status === 'connecting'
                        ? 'Conectando Freighter...'
                        : 'Conectar billetera Freighter'}
                    </button>
                    <a
                      href={FREIGHTER_INSTALL_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary underline hover:text-ink-primary"
                    >
                      Instalar Freighter
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}

              {wallet.errorMessage && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {wallet.errorMessage}
                </div>
              )}
            </section>

            {/* Step 2: Code Input + Claim CTA */}
            <section className="rounded-2xl border border-hairline/90 bg-white p-6 shadow-[0_4px_16px_rgba(15,23,42,0.045)]">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                Paso 2 · Desbloquear fondos
              </p>
              <h2 className="mt-1 font-editorial text-lg font-bold text-ink-primary">
                Ingresar código y reclamar {formattedAmount} XLM
              </h2>

              <form onSubmit={(e) => void handleClaim(e)} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="vault-code-input"
                    className="block text-xs font-semibold text-ink-primary"
                  >
                    Código secreto de La Bóveda
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                    <input
                      id="vault-code-input"
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ship It"
                      disabled={claiming || isClaimed}
                      className="w-full rounded-xl border border-hairline bg-surface py-3 pl-10 pr-4 font-mono text-sm font-semibold text-ink-primary outline-none transition focus:border-ink-primary focus:bg-white disabled:opacity-60"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-ink-muted">
                    El contrato valida la coincidencia exacta del código{' '}
                    <span className="font-mono font-semibold text-ink-primary">Ship It</span> antes
                    de transferir los {formattedAmount} XLM desde la dirección del contrato a tu
                    cuenta.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={!canSubmitClaim}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink-primary px-6 py-3.5 text-sm font-semibold text-paper shadow-[0_10px_24px_rgba(17,24,39,0.14)] transition hover:bg-ink-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isClaimed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[#C89D3C]" />
                      <span>La Bóveda ya fue reclamada</span>
                    </>
                  ) : claiming ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>{TX_LIFECYCLE_LABELS[txLifecycle]}</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-4 w-4 text-[#C89D3C]" />
                      <span>Reclamar {formattedAmount} XLM</span>
                    </>
                  )}
                </button>
              </form>

              {txLifecycle !== 'idle' && (
                <div className="mt-4">
                  <TxLifecycleBanner
                    status={txLifecycle}
                    errorMessage={claimError}
                    onRetry={txLifecycle === 'failed' ? () => void executeClaim() : undefined}
                    retryDisabled={claiming}
                  />
                </div>
              )}

              {claimError && txLifecycle === 'idle' && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
                >
                  <p className="font-semibold">No se pudo completar el reclamo</p>
                  <p className="mt-1 leading-relaxed">{claimError}</p>
                </div>
              )}

              {claimResult && (
                <div className="mt-4 rounded-2xl border border-[#15803D]/30 bg-[#15803D]/5 p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      ¡Reclamo confirmado en Stellar Testnet! Recibiste {formattedAmount} XLM.
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-white px-3 py-2">
                      <span className="font-mono text-[11px] text-ink-primary break-all">
                        {claimResult.txHash}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(claimResult.txHash, 'tx')}
                        className="shrink-0 rounded-lg border border-hairline px-2 py-1 text-[11px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                      >
                        {copiedKey === 'tx' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <a
                      href={claimResult.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-4 py-2 font-semibold text-white transition hover:opacity-90"
                    >
                      <span>Ver transacción en Stellar Expert</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Live Contract Telemetry & Stellar Expert Inspection */}
          <aside className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-hairline/90 bg-white p-6 shadow-[0_4px_16px_rgba(15,23,42,0.045)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                  <h2 className="font-editorial text-base font-bold text-ink-primary">
                    Estado On-Chain
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void loadStatus()}
                  disabled={statusLoading}
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                >
                  <RefreshCw className={`h-3 w-3 ${statusLoading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-hairline bg-surface p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Estado
                  </p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      statusLoading
                        ? 'text-ink-muted'
                        : isClaimed
                          ? 'text-ink-secondary'
                          : 'text-[#15803D]'
                    }`}
                  >
                    {statusLoading
                      ? 'Leyendo RPC...'
                      : isClaimed
                        ? 'Reclamada'
                        : 'Disponible'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-surface p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Premio
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-ink-primary tabular-nums">
                    {formattedAmount} XLM
                  </p>
                </div>

                <div className="col-span-2 rounded-xl border border-hairline bg-surface p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Saldo actual del contrato en Testnet
                  </p>
                  <p className="mt-1 font-mono text-base font-bold text-ink-primary tabular-nums">
                    {statusLoading ? 'Consultando...' : `${formattedBalance} XLM`}
                  </p>
                </div>
              </div>

              {status?.claimedBy && (
                <div className="mt-3 rounded-xl border border-hairline bg-surface p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Reclamada por
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-ink-primary break-all">
                    {status.claimedBy}
                  </p>
                </div>
              )}

              {statusError && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {statusError}
                </div>
              )}

              {/* Stellar Expert Link + Collapsed-by-default Technical Details */}
              <div className="mt-5 border-t border-hairline pt-4 space-y-3">
                {contractConfigured && (
                  <a
                    href={contractExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-ink-primary bg-white px-4 py-2.5 text-xs font-semibold text-ink-primary transition hover:bg-ink-primary hover:text-paper"
                  >
                    <span>Inspeccionar contrato en Stellar Expert</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setTechDetailsOpen((v) => !v)}
                  aria-expanded={techDetailsOpen}
                  className="inline-flex min-h-[36px] w-full items-center justify-between rounded-xl border border-hairline bg-surface px-3.5 py-2 text-[11px] font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Detalle técnico (Contrato y RPC)
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${techDetailsOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {techDetailsOpen && (
                  <div className="space-y-2.5 rounded-xl border border-hairline bg-surface p-3 text-[11px]">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                        Contrato Soroban (Testnet · Demo Aislado)
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-hairline bg-white px-2.5 py-1.5">
                        <span
                          className="font-mono text-[11px] font-medium text-ink-primary truncate"
                          title={contractId}
                        >
                          {contractConfigured ? formatShortAddress(contractId) : contractId}
                        </span>
                        {contractConfigured && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(contractId, 'contract')}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-hairline bg-surface px-2 py-1 text-[10px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedKey === 'contract' ? 'Copiado' : 'Copiar'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                        Soroban RPC
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-secondary break-all">
                        {VAULT_CONFIG.rpcUrl}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-5xl px-4 py-5 text-center text-[11px] text-ink-muted sm:px-6">
        MeritGate · La Bóveda en Stellar Testnet (Soroban RPC · Custodia cero con Freighter)
      </footer>
    </div>
  );
}
