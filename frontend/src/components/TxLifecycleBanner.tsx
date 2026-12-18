import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { TX_LIFECYCLE_LABELS, type TxLifecycleStatus } from '../lib/txLifecycle';

interface TxLifecycleBannerProps {
  status: TxLifecycleStatus;
  errorMessage?: string | null;
  onRetry?: () => void;
  retryDisabled?: boolean;
}

const STEPS: Array<{ id: 'network' | 'sign' | 'confirm'; label: string }> = [
  { id: 'network', label: '1. Red' },
  { id: 'sign', label: '2. Firma' },
  { id: 'confirm', label: '3. Confirmación' },
];

function getStepIndex(status: TxLifecycleStatus): number {
  switch (status) {
    case 'checking-network':
      return 0;
    case 'awaiting-signature':
      return 1;
    case 'submitting':
      return 2;
    case 'confirmed':
      return 3;
    default:
      return -1;
  }
}

export function TxLifecycleBanner({
  status,
  errorMessage,
  onRetry,
  retryDisabled = false,
}: TxLifecycleBannerProps) {
  if (status === 'idle') return null;

  const isInFlight =
    status === 'checking-network' ||
    status === 'awaiting-signature' ||
    status === 'submitting';
  const isConfirmed = status === 'confirmed';
  const isFailed = status === 'failed';
  const activeIndex = getStepIndex(status);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border p-3.5 text-xs transition ${
        isConfirmed
          ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
          : isFailed
            ? 'border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222]'
            : 'border-hairline bg-surface text-ink-primary'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          {isInFlight && (
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#7A5410]" />
          )}
          {isConfirmed && (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
          )}
          {isFailed && (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A2222]" />
          )}
          <div className="space-y-1 min-w-0">
            <p className="font-semibold">{TX_LIFECYCLE_LABELS[status]}</p>
            {status === 'awaiting-signature' && (
              <p className="text-[11px] text-ink-secondary">
                Revisá la ventana de tu billetera y confirmá la firma para continuar.
              </p>
            )}
            {status === 'submitting' && (
              <p className="text-[11px] text-ink-secondary">
                Esperando confirmación del ledger en Stellar Testnet…
              </p>
            )}
            {isFailed && errorMessage && (
              <p className="leading-relaxed text-[11px] break-words">{errorMessage}</p>
            )}
          </div>
        </div>

        {isFailed && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retryDisabled}
            className="shrink-0 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#8A2222]/40 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#8A2222] transition hover:border-[#8A2222] hover:bg-[#8A2222] hover:text-white disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reintentar</span>
          </button>
        )}
      </div>

      {!isFailed && (
        <div className="mt-3 grid grid-cols-3 gap-1.5" aria-hidden="true">
          {STEPS.map((step, idx) => {
            const completed = activeIndex > idx;
            const current = activeIndex === idx;
            return (
              <div key={step.id} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    completed
                      ? 'bg-[#15803D]'
                      : current
                        ? 'bg-[#C89D3C]'
                        : 'bg-hairline'
                  }`}
                />
                <p
                  className={`font-mono text-[10px] ${
                    completed || current ? 'font-semibold text-ink-primary' : 'text-ink-muted'
                  }`}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
