import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImageUp,
  Keyboard,
  QrCode,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { AttendeeProfile, ReputationTier } from '../types/meritgate';
import { TIER_RANK } from '../types/meritgate';
import {
  formatShortPassCode,
  parsePassQrPayload,
  resolveAttendeeFromQr,
  verifyPassQrFreshness,
} from '../lib/passQr';
import { TIER_LABELS, TierBadge } from './TierBadge';

type ScannerMode = 'camera' | 'image' | 'manual';

interface OrganizerQrScannerModalProps {
  open: boolean;
  attendees: AttendeeProfile[];
  minTier: Exclude<ReputationTier, 'Restricted'>;
  currentEventTitle: string;
  isEventClosed: boolean;
  onValidateCheckin: (attendee: AttendeeProfile) => Promise<void>;
  onClose: () => void;
}

export function OrganizerQrScannerModal({
  open,
  attendees,
  minTier,
  currentEventTitle,
  isEventClosed,
  onValidateCheckin,
  onClose,
}: OrganizerQrScannerModalProps) {
  const [mode, setMode] = useState<ScannerMode>('camera');
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [matchedAttendeeId, setMatchedAttendeeId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [actionDoneMessage, setActionDoneMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanTsRef = useRef<number>(0);
  const usedNoncesRef = useRef<Set<string>>(new Set());
  const pendingNonceRef = useRef<string | null>(null);

  const matchedAttendee = matchedAttendeeId
    ? attendees.find((a) => a.id === matchedAttendeeId) ?? null
    : null;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('idle');
  }, []);

  const handleDecodedPayload = useCallback(
    (rawText: string) => {
      const parsed = parsePassQrPayload(rawText);
      if (!parsed) {
        setScanError(
          'El código leído no corresponde a un pase de MeritGate válido. Probá nuevamente.',
        );
        return false;
      }

      const freshness = verifyPassQrFreshness(parsed, usedNoncesRef.current);
      if (!freshness.ok) {
        setScanError(freshness.message);
        return false;
      }

      const found = resolveAttendeeFromQr(parsed, attendees);
      if (!found) {
        setScanError(
          `No encontramos ningún invitado registrado para el código "${parsed.attendeeId || parsed.walletAddress || rawText}".`,
        );
        return false;
      }

      pendingNonceRef.current = parsed.nonce ?? null;
      if (parsed.nonce) {
        usedNoncesRef.current.add(parsed.nonce);
      }

      setScanError(null);
      setActionDoneMessage(null);
      setMatchedAttendeeId(found.id);
      stopCamera();
      return true;
    },
    [attendees, stopCamera],
  );

  // Start / stop live camera when modal is open in 'camera' mode and no attendee is locked in yet
  useEffect(() => {
    if (!open || mode !== 'camera' || matchedAttendeeId) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraError(
        'Este navegador no permite acceso directo a la cámara. Podés subir la imagen del QR o pegar el código.',
      );
      return;
    }

    let cancelled = false;
    setCameraStatus('starting');
    setCameraError(null);

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        video
          .play()
          .then(() => {
            if (cancelled) return;
            setCameraStatus('active');

            const tick = (now: number) => {
              if (cancelled || !videoRef.current || !canvasRef.current) return;
              if (
                now - lastScanTsRef.current >= 160 &&
                videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA
              ) {
                lastScanTsRef.current = now;
                const width = videoRef.current.videoWidth;
                const height = videoRef.current.videoHeight;
                if (width > 0 && height > 0) {
                  const canvas = canvasRef.current;
                  canvas.width = width;
                  canvas.height = height;
                  const ctx = canvas.getContext('2d', { willReadFrequently: true });
                  if (ctx) {
                    ctx.drawImage(videoRef.current, 0, 0, width, height);
                    const imageData = ctx.getImageData(0, 0, width, height);
                    const decoded = jsQR(imageData.data, width, height, {
                      inversionAttempts: 'dontInvert',
                    });
                    if (decoded?.data) {
                      const matched = handleDecodedPayload(decoded.data);
                      if (matched) return;
                    }
                  }
                }
              }
              rafRef.current = window.requestAnimationFrame(tick);
            };

            rafRef.current = window.requestAnimationFrame(tick);
          })
          .catch(() => {
            if (!cancelled) {
              setCameraStatus('error');
              setCameraError('No pudimos iniciar el video de la cámara. Probá subir la imagen del QR.');
            }
          });
      })
      .catch(() => {
        if (!cancelled) {
          setCameraStatus('error');
          setCameraError(
            'No se pudo acceder a la cámara (permiso denegado o sin cámara disponible). Podés subir una imagen QR o ingresar el código manualmente.',
          );
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, mode, matchedAttendeeId, handleDecodedPayload, stopCamera]);

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      stopCamera();
      setMatchedAttendeeId(null);
      setScanError(null);
      setActionDoneMessage(null);
      setManualCode('');
    }
  }, [open, stopCamera]);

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

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setScanError('No pudimos procesar la imagen seleccionada.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (!decoded?.data) {
          setScanError(
            'No detectamos ningún código QR legible en esa imagen. Probá con el PNG descargado desde Mi Pase.',
          );
          return;
        }
        handleDecodedPayload(decoded.data);
      };
      img.onerror = () => {
        setScanError('El archivo seleccionado no es una imagen válida.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    handleDecodedPayload(manualCode);
  };

  const handleResetScan = () => {
    setMatchedAttendeeId(null);
    setScanError(null);
    setActionDoneMessage(null);
    setManualCode('');
  };

  const isMatchedEligible = matchedAttendee
    ? matchedAttendee.tier !== 'Restricted' &&
      TIER_RANK[matchedAttendee.tier] >= TIER_RANK[minTier]
    : false;

  const handleConfirmDoorAction = async () => {
    if (!matchedAttendee || isEventClosed) return;
    setIsConfirming(true);
    try {
      await onValidateCheckin(matchedAttendee);
      setActionDoneMessage(
        isMatchedEligible
          ? `Acreditación confirmada para ${matchedAttendee.displayName}.`
          : `Intento bloqueado registrado en el historial del evento.`,
      );
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="organizer-qr-scanner-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-hairline bg-paper shadow-[0_24px_64px_rgba(15,23,42,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-primary text-paper">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="organizer-qr-scanner-title"
                className="font-editorial text-lg font-bold text-ink-primary"
              >
                Lector QR en puerta
              </h2>
              <p className="text-[11px] text-ink-muted">
                {currentEventTitle} · Mínimo: {TIER_LABELS[minTier]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar lector QR"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-paper text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Hidden canvas for QR decoding */}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        <div className="space-y-5 p-6">
          {/* Mode Switcher */}
          {!matchedAttendee && (
            <div
              role="tablist"
              aria-label="Método de lectura de pase"
              className="grid grid-cols-3 rounded-full border border-hairline bg-white p-1"
            >
              {(
                [
                  { id: 'camera', label: 'Cámara', icon: Camera },
                  { id: 'image', label: 'Imagen QR', icon: ImageUp },
                  { id: 'manual', label: 'Código', icon: Keyboard },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setScanError(null);
                      setMode(tab.id);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition ${
                      active
                        ? 'bg-ink-primary font-medium text-paper'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode 1: Live Camera Viewfinder */}
          {!matchedAttendee && mode === 'camera' && (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl border border-hairline bg-ink-primary aspect-[4/3]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {/* Meridian Golden Viewfinder Guides */}
                {cameraStatus === 'active' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative h-48 w-48 rounded-2xl border-2 border-[#C89D3C]/80 shadow-[0_0_0_9999px_rgba(17,24,39,0.38)]">
                      <span className="absolute -left-0.5 -top-0.5 h-5 w-5 rounded-tl-xl border-l-4 border-t-4 border-[#C89D3C]" />
                      <span className="absolute -right-0.5 -top-0.5 h-5 w-5 rounded-tr-xl border-r-4 border-t-4 border-[#C89D3C]" />
                      <span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 rounded-bl-xl border-b-4 border-l-4 border-[#C89D3C]" />
                      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-br-xl border-b-4 border-r-4 border-[#C89D3C]" />
                    </div>
                  </div>
                )}

                {cameraStatus === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-paper/90">
                    <Camera className="h-6 w-6 animate-pulse text-[#C89D3C]" />
                    <p className="text-xs font-medium">Activando cámara…</p>
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white p-6 text-center">
                    <AlertTriangle className="h-6 w-6 text-[#B45309]" />
                    <p className="text-xs leading-relaxed text-ink-secondary">{cameraError}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMode('image')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-ink-primary px-4 py-2 text-xs font-medium text-paper transition hover:bg-ink-secondary"
                      >
                        <ImageUp className="h-3.5 w-3.5" />
                        Subir imagen QR
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('manual')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-4 py-2 text-xs font-medium text-ink-primary transition hover:border-ink-primary"
                      >
                        <Keyboard className="h-3.5 w-3.5" />
                        Ingresar código
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {cameraStatus === 'active' && (
                <p className="text-center text-xs text-ink-secondary">
                  Apuntá la cámara al QR del pase del asistente para validarlo al instante.
                </p>
              )}
            </div>
          )}

          {/* Mode 2: Upload QR Image */}
          {!matchedAttendee && mode === 'image' && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-hairline bg-white px-6 py-10 text-center transition hover:border-ink-primary">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink-primary">
                <ImageUp className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink-primary">
                  Seleccioná una imagen con código QR
                </p>
                <p className="text-xs text-ink-secondary">
                  Compatible con el archivo PNG descargado desde &ldquo;Mi Pase de Asistente&rdquo;.
                </p>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          )}

          {/* Mode 3: Manual Pass Code */}
          {!matchedAttendee && mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3 rounded-2xl border border-hairline bg-white p-5">
              <div className="space-y-1">
                <label
                  htmlFor="manual-pass-code"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  Código de pase del asistente
                </label>
                <p className="text-[11px] text-ink-secondary">
                  Pegá el enlace copiado (`meritgate://pass/v1?id=att-2`) o el código corto (`MG-ATT-2`).
                </p>
              </div>
              <input
                id="manual-pass-code"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="meritgate://pass/v1?id=att-2 o MG-ATT-2"
                className="w-full rounded-xl border border-hairline bg-paper px-3.5 py-2.5 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink-primary px-4 py-2.5 text-xs font-medium text-paper transition hover:bg-ink-secondary disabled:opacity-50"
              >
                <QrCode className="h-3.5 w-3.5" />
                Verificar pase
              </button>
            </form>
          )}

          {/* Scan Error Banner */}
          {scanError && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#DFB0B0] bg-[#FBEAEA] px-4 py-3 text-xs text-[#8A2222]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          {/* Decoded Verification Result Card */}
          {matchedAttendee && (
            <div className="space-y-4 rounded-2xl border border-hairline bg-white p-5 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Pase detectado · {formatShortPassCode(matchedAttendee.id)}
                  </p>
                  <h3 className="mt-0.5 font-editorial text-xl font-bold text-ink-primary">
                    {matchedAttendee.displayName}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {matchedAttendee.validatedCheckins} encuentros asistidos · Índice{' '}
                    <span className="font-mono tabular-nums">{matchedAttendee.trustScore}/100</span>
                  </p>
                </div>
                <TierBadge tier={matchedAttendee.tier} size="md" />
              </div>

              {/* Eligibility Status Banner */}
              {matchedAttendee.checkedInCurrentEvent ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#A7CFC0] bg-[#E8F3EE] px-4 py-3 text-xs font-medium text-[#1C5542]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {actionDoneMessage ?? 'Este invitado ya se encuentra acreditado en este encuentro.'}
                  </span>
                </div>
              ) : isEventClosed ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-4 py-3 text-xs font-medium text-[#8A2222]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>El encuentro está cerrado. No se admiten nuevas acreditaciones.</span>
                </div>
              ) : isMatchedEligible ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#A7CFC0] bg-[#E8F3EE] px-4 py-3 text-xs font-medium text-[#1C5542]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Habilitado para ingresar · Nivel {TIER_LABELS[matchedAttendee.tier]} cumple el
                    mínimo ({TIER_LABELS[minTier]}).
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-4 py-3 text-xs font-medium text-[#8A2222]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    {matchedAttendee.tier === 'Restricted'
                      ? 'Acceso bloqueado · Invitado en estado Restringido.'
                      : `Acceso bloqueado · Nivel ${TIER_LABELS[matchedAttendee.tier]} por debajo del mínimo (${TIER_LABELS[minTier]}).`}
                  </span>
                </div>
              )}

              {actionDoneMessage && !matchedAttendee.checkedInCurrentEvent && (
                <p className="text-xs font-medium text-ink-secondary">{actionDoneMessage}</p>
              )}

              {/* Door Confirmation Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {!matchedAttendee.checkedInCurrentEvent && !isEventClosed && (
                  <button
                    type="button"
                    disabled={isConfirming}
                    onClick={handleConfirmDoorAction}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium transition disabled:opacity-50 ${
                      isMatchedEligible
                        ? 'bg-ink-primary text-paper hover:bg-ink-secondary'
                        : 'border border-[#DFB0B0] bg-[#FBEAEA] text-[#8A2222] hover:bg-[#F5D6D6]'
                    }`}
                  >
                    {isMatchedEligible ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        {isConfirming ? 'Confirmando…' : 'Confirmar acreditación'}
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {isConfirming ? 'Registrando…' : 'Registrar intento bloqueado'}
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetScan}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-hairline bg-paper px-4 py-2.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary hover:bg-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Escanear otro QR
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
