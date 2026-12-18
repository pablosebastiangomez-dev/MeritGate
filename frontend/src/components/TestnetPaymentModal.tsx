import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_PAYMENT_MEMO,
  FRIENDBOT_TESTNET_URL,
  sendTestnetXlmPayment,
  type TestnetPaymentResult,
} from '../lib/stellarWallet';
import {
  SOROBAN_CONFIG,
  formatShortAddress,
  isValidStellarPublicKey,
} from '../lib/sorobanClient';
import { TX_LIFECYCLE_LABELS, type TxLifecycleStatus } from '../lib/txLifecycle';
import { useModalBehavior } from '../hooks/useModalBehavior';
import type { StellarWalletState } from '../hooks/useStellarWallet';
import { TxLifecycleBanner } from './TxLifecycleBanner';

interface TestnetPaymentModalProps {
  open: boolean;
  wallet: StellarWalletState;
  onClose: () => void;
  onPaymentConfirmed?: (result: TestnetPaymentResult) => void;
}

export function TestnetPaymentModal({
  open,
  wallet,
  onClose,
  onPaymentConfirmed,
}: TestnetPaymentModalProps) {
  const [destination, setDestination] = useState<string>(SOROBAN_CONFIG.defaultAdminAddress);
  const [amountXlm, setAmountXlm] = useState<string>('1');
  const [memo, setMemo] = useState<string>(DEFAULT_PAYMENT_MEMO);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [txLifecycle, setTxLifecycle] = useState<TxLifecycleStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TestnetPaymentResult | null>(null);
  const [copiedField, setCopiedField] = useState<'hash' | 'url' | null>(null);

  const isConnected = wallet.status === 'connected' && Boolean(wallet.address);
  const isUnfunded = Boolean(isConnected && wallet.balance && !wallet.balance.funded);
  const canSubmit = isConnected && wallet.isTestnet && !isUnfunded && !submitting;

  const handleClose = () => {
    setError(null);
    if (!submitting) {
      setTxLifecycle('idle');
    }
    if (wallet.errorScope === 'modal') {
      wallet.dismissError();
    }
    onClose();
  };

  useModalBehavior(open, handleClose);

  // Re-check Freighter network passively whenever the modal opens while connected
  useEffect(() => {
    if (open && isConnected) {
      void wallet.refreshNetwork();
    }
  }, [open, isConnected, wallet.refreshNetwork]);

  if (!open) return null;

  const handleCopy = async (field: 'hash' | 'url', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const executePayment = async () => {
    setError(null);

    if (!isConnected || !wallet.address) {
      setError('Conectá primero tu billetera Freighter en Stellar Testnet.');
      return;
    }
    if (!wallet.isTestnet) {
      setError(
        `Freighter está en ${wallet.network || 'otra red'}. Cambiá a TESTNET antes de enviar.`,
      );
      return;
    }

    const trimmedDest = destination.trim();
    if (!trimmedDest || !isValidStellarPublicKey(trimmedDest)) {
      setError('El destino debe ser una clave pública Stellar G... válida de 56 caracteres.');
      return;
    }

    const numericAmount = Number(amountXlm.trim());
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Ingresá un monto positivo de XLM mayor a 0.');
      return;
    }

    const memoBytes = new TextEncoder().encode(memo.trim()).length;
    if (memoBytes > 28) {
      setError('El memo de texto no puede superar los 28 bytes.');
      return;
    }

    setSubmitting(true);
    setTxLifecycle('checking-network');
    try {
      const confirmed = await sendTestnetXlmPayment({
        sourceAddress: wallet.address,
        destination: trimmedDest,
        amountXlm: amountXlm.trim(),
        memo: memo.trim(),
        network: wallet.network,
        networkPassphrase: wallet.networkPassphrase,
        onLifecycle: setTxLifecycle,
      });
      setResult(confirmed);
      onPaymentConfirmed?.(confirmed);
      void wallet.refreshBalance();
    } catch (err) {
      setTxLifecycle('failed');
      setError(
        err instanceof Error ? err.message : 'El pago en Testnet falló. Intentá nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executePayment();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="testnet-payment-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-[1px]"
    >
      <div className="ledger-card-elevated w-full max-w-lg max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-5">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#15803D]">
              Stellar Testnet · Firma con Freighter
            </span>
            <h2
              id="testnet-payment-title"
              className="mt-0.5 font-editorial text-xl font-semibold text-ink-primary"
            >
              Enviar Pago XLM en Testnet
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Arma y firma un pago real en Stellar Testnet vía Freighter (cero custodia de claves privadas) y devuelve el enlace directo a Stellar Expert.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ventana de pago Testnet"
            className="border border-hairline bg-paper p-1.5 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Wallet & Network Status */}
          {!isConnected ? (
            <div className="border border-[#D9BE7B] bg-[#FBF3DF] p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-[#7A5410]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Billetera Freighter no conectada</p>
                  <p className="mt-0.5">
                    Conectá Freighter en Stellar <strong>TESTNET</strong> para firmar y enviar este pago directamente desde MeritGate.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void wallet.connect('modal')}
                disabled={wallet.status === 'connecting'}
                className="inline-flex items-center gap-2 border border-ink-primary bg-ink-primary px-3.5 py-2 font-mono text-xs text-paper transition hover:bg-ink-secondary disabled:opacity-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                {wallet.status === 'connecting' ? 'Conectando…' : 'Conectar Billetera Freighter'}
              </button>
              {wallet.errorMessage && wallet.errorScope === 'modal' && (
                <p className="text-xs text-[#8A2222]">{wallet.errorMessage}</p>
              )}
            </div>
          ) : (
            <div className="border border-hairline bg-paper px-4 py-3 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  Billetera de origen
                </span>
                <span className="font-mono text-xs font-medium text-ink-primary">
                  {formatShortAddress(wallet.address!)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  Saldo en Testnet
                </span>
                <span className="font-mono text-xs tabular-nums">
                  {wallet.balanceLoading ? (
                    <span className="text-ink-secondary">Consultando Horizon…</span>
                  ) : wallet.balance?.funded ? (
                    <span className="font-semibold text-[#15803D]">{wallet.balance.xlm} XLM</span>
                  ) : (
                    <span className="text-[#7A5410]">
                      0.00 XLM ·{' '}
                      <a
                        href={FRIENDBOT_TESTNET_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="underline underline-offset-2 hover:text-ink-primary"
                      >
                        Fondear con Friendbot
                      </a>
                    </span>
                  )}
                </span>
              </div>
              {wallet.isTestnet ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                    Red Freighter
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#15803D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                    TESTNET
                  </span>
                </div>
              ) : (
                <div className="mt-2 space-y-2 border-t border-hairline pt-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8A2222]">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Freighter está en <strong>{wallet.network || 'DESCONOCIDA'}</strong> (requiere Testnet)
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={wallet.networkChecking}
                        onClick={() => void wallet.requestSwitchToTestnet()}
                        className="border border-[#8A2222]/40 bg-white px-2 py-0.5 text-[10px] font-medium text-[#8A2222] transition hover:border-ink-primary hover:text-ink-primary disabled:opacity-50"
                      >
                        {wallet.networkChecking ? 'Verificando…' : 'Cambiar a Testnet'}
                      </button>
                      <button
                        type="button"
                        disabled={wallet.networkChecking}
                        onClick={() => void wallet.refreshNetwork()}
                        className="underline underline-offset-2 hover:text-ink-primary disabled:opacity-50"
                      >
                        Re-verificar
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#7A5410]">
                    {wallet.switchNetworkHint ||
                      'Abrí la extensión Freighter, cambiá el selector superior de red de Mainnet/Public a Testnet y luego tocá Re-verificar.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Payment Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="payment-destination"
                  className="text-xs font-medium text-ink-secondary"
                >
                  Destino (Stellar Testnet G…)
                </label>
                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setDestination(SOROBAN_CONFIG.defaultAdminAddress)}
                    className="border border-hairline bg-paper px-2 py-0.5 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                  >
                    Usar Tesorería
                  </button>
                  {wallet.address && (
                    <button
                      type="button"
                      onClick={() => setDestination(wallet.address!)}
                      className="border border-hairline bg-paper px-2 py-0.5 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
                    >
                      Enviarme a mí
                    </button>
                  )}
                </div>
              </div>
              <input
                id="payment-destination"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="G..."
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="payment-amount"
                  className="block text-xs font-medium text-ink-secondary"
                >
                  Monto (XLM)
                </label>
                <input
                  id="payment-amount"
                  type="number"
                  step="any"
                  min="0.0000001"
                  value={amountXlm}
                  onChange={(e) => setAmountXlm(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary tabular-nums focus:border-ink-primary focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="payment-memo"
                    className="text-xs font-medium text-ink-secondary"
                  >
                    Memo (Texto)
                  </label>
                  {memo !== DEFAULT_PAYMENT_MEMO && (
                    <button
                      type="button"
                      onClick={() => setMemo(DEFAULT_PAYMENT_MEMO)}
                      className="font-mono text-[10px] text-ink-muted underline underline-offset-2 hover:text-ink-primary"
                    >
                      Restablecer {DEFAULT_PAYMENT_MEMO}
                    </button>
                  )}
                </div>
                <input
                  id="payment-memo"
                  type="text"
                  maxLength={28}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono text-xs text-ink-primary focus:border-ink-primary focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {txLifecycle !== 'idle' && (
              <TxLifecycleBanner
                status={txLifecycle}
                errorMessage={error}
                onRetry={txLifecycle === 'failed' ? () => void executePayment() : undefined}
                retryDisabled={submitting}
              />
            )}

            {error && txLifecycle === 'idle' && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] p-3 text-xs text-[#8A2222]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-ink-primary bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? TX_LIFECYCLE_LABELS[txLifecycle] : 'Firmar y Enviar Pago Testnet'}
            </button>
          </form>

          {/* Confirmed Result & Stellar Expert Link */}
          {result && (
            <div className="border border-[#A7CFC0] bg-[#E8F3EE] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#1C5542]">
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmado en Testnet · Ledger #{result.ledger}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1C5542] tabular-nums">
                  {result.amountXlm} XLM
                </span>
              </div>

              <div className="space-y-2.5 font-mono text-[11px] text-[#1C5542]">
                <div className="flex flex-wrap items-center justify-between gap-2 border border-[#A7CFC0]/80 bg-white/80 px-2.5 py-1.5">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#1C5542]/80">
                    Memo (texto plano)
                  </span>
                  <span className="font-semibold text-[#1C5542] select-all">
                    {result.memo || '—'}
                  </span>
                </div>

                <div className="space-y-1 border border-[#A7CFC0]/80 bg-white/80 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#1C5542]/80">
                      Hash TX Confirmado
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('hash', result.txHash)}
                      className="shrink-0 inline-flex items-center gap-1 border border-[#A7CFC0] bg-white px-2 py-0.5 text-[10px] text-[#1C5542] transition hover:border-[#1C5542]"
                    >
                      {copiedField === 'hash' ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copiar TX
                        </>
                      )}
                    </button>
                  </div>
                  <p className="break-all text-[11px] font-medium text-[#1C5542] select-all">
                    {result.txHash}
                  </p>
                </div>

                <div className="space-y-1 border border-[#A7CFC0]/80 bg-white/80 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#1C5542]/80">
                      Enlace Stellar Expert
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('url', result.explorerUrl)}
                      className="shrink-0 inline-flex items-center gap-1 border border-[#A7CFC0] bg-white px-2 py-0.5 text-[10px] text-[#1C5542] transition hover:border-[#1C5542]"
                    >
                      {copiedField === 'url' ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copiar Enlace
                        </>
                      )}
                    </button>
                  </div>
                  <a
                    href={result.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block break-all text-[11px] underline underline-offset-2 text-[#1C5542] hover:text-ink-primary"
                  >
                    {result.explorerUrl}
                  </a>
                </div>
              </div>

              <a
                href={result.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 border border-[#1C5542] bg-white px-3.5 py-2 font-mono text-xs font-medium text-[#1C5542] transition hover:bg-[#1C5542] hover:text-white"
              >
                <span>Abrir en Stellar Expert Testnet</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
