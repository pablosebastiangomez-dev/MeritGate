import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Lock, QrCode, X } from 'lucide-react';
import type { AttendeeProfile } from '../types/meritgate';
import { buildAttendeePassQrPayload, formatShortPassCode } from '../lib/passQr';
import { TierBadge } from './TierBadge';

interface AttendeeQrModalProps {
  open: boolean;
  attendee: AttendeeProfile;
  onClose: () => void;
}

export function AttendeeQrModal({ open, attendee, onClose }: AttendeeQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const payload = buildAttendeePassQrPayload(attendee);
  const shortCode = formatShortPassCode(attendee.id);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setQrError(null);

    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111827',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError('No pudimos generar la imagen del código QR. Usá el código de pase manual.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, payload]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `meritgate-pase-${attendee.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attendee-qr-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-hairline bg-paper shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-primary text-paper">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="attendee-qr-title"
                className="font-editorial text-lg font-bold text-ink-primary"
              >
                Tu QR de acceso
              </h2>
              <p className="text-[11px] text-ink-muted">Presentalo en la mesa de acreditación</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar código QR"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-paper text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-5 p-6">
          {/* Holder Info */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-primary">
                {attendee.displayName}
              </p>
              <p className="font-mono text-[11px] text-ink-muted">Código: {shortCode}</p>
            </div>
            <TierBadge tier={attendee.tier} />
          </div>

          {/* QR Code Frame */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-hairline bg-white p-5 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
            {qrError ? (
              <p className="py-10 text-center text-xs text-[#8A2222]">{qrError}</p>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Código QR de acceso para ${attendee.displayName}`}
                className="h-56 w-56 rounded-xl border border-hairline/70 p-2"
              />
            ) : (
              <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-paper text-xs text-ink-muted">
                Generando código QR…
              </div>
            )}

            <p className="mt-3 font-mono text-[11px] text-ink-muted select-all">{payload}</p>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-hairline bg-white px-4 py-2.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  ¡Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar código
                </>
              )}
            </button>
          </div>

          {/* Privacy Guardrail */}
          <p className="flex items-start gap-2 rounded-xl border border-hairline/80 bg-white/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-secondary">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
            <span>
              Este QR solo contiene tu identificador de pase. Tu nivel y habilitación se verifican
              al instante al escanearlo en puerta.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
