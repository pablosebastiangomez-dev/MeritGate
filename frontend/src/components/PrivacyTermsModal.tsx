import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Scale, ShieldCheck, Trash2, UserCheck, X } from 'lucide-react';
import type { UserConsentRecord } from '../types/meritgate';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { POLICY_VERSION } from '../hooks/useUserConsent';
import { SUPPORT_EMAIL } from './HelpSupportModal';

interface PrivacyTermsModalProps {
  open: boolean;
  mode?: 'informational' | 'required';
  pendingEmail?: string;
  accepting?: boolean;
  consent?: UserConsentRecord;
  consentSaving?: boolean;
  consentError?: string | null;
  isAuthenticated?: boolean;
  onAcceptRequired?: () => Promise<void> | void;
  onGrantConsent?: () => Promise<void>;
  onWithdrawConsent?: (requestDeletion?: boolean) => Promise<void>;
  onClose: () => void;
}

export function PrivacyTermsModal({
  open,
  mode = 'informational',
  pendingEmail,
  accepting = false,
  consent,
  consentSaving = false,
  consentError = null,
  isAuthenticated = false,
  onAcceptRequired,
  onGrantConsent,
  onWithdrawConsent,
  onClose,
}: PrivacyTermsModalProps) {
  const [acceptedCheckbox, setAcceptedCheckbox] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setAcceptedCheckbox(false);
    }
  }, [open, mode]);

  useModalBehavior(open, onClose);
  if (!open) return null;

  const isRequiredMode = mode === 'required';
  const effectiveVersion = consent?.version ?? POLICY_VERSION;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-terms-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-[1px]"
    >
      <div className="ledger-card-elevated w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-5">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-gold-deep">
              <Scale className="h-3.5 w-3.5 text-brand-gold" />
              {isRequiredMode
                ? `Paso obligatorio antes de ingresar · Versión ${effectiveVersion}`
                : 'Transparencia y Protección de Datos'}
            </span>
            <h2
              id="privacy-terms-title"
              className="mt-1 font-editorial text-2xl font-bold text-brand-navy"
            >
              {isRequiredMode
                ? 'Aceptá Términos y Privacidad para continuar'
                : 'Privacidad y Términos de Uso'}
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {isRequiredMode
                ? `Para completar tu primer ingreso${pendingEmail ? ` con ${pendingEmail}` : ''}, revisá y confirmá la versión vigente (${effectiveVersion}).`
                : 'Principios claros sobre qué datos se recopilan, cómo se utilizan y quién puede verlos en MeritGate.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={
              isRequiredMode
                ? 'Cancelar y volver al formulario de ingreso'
                : 'Cerrar Privacidad y Términos'
            }
            className="rounded-full border border-hairline bg-paper p-2 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5 p-6 text-xs leading-relaxed text-ink-secondary">
          {/* Quick Plain-Spanish Summary Strip */}
          <section className="rounded-2xl border border-[#A7CFC0] bg-[#E8F3EE]/60 p-4 space-y-1.5 text-[#1C5542]">
            <p className="font-semibold text-xs">Resumen en lenguaje claro</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Qué datos usamos:</strong> confirmación de asistencia en puerta y métricas
                objetivas de participación (puntualidad, conducta y aporte).
              </li>
              <li>
                <strong>Cómo se evalúa:</strong> criterios objetivos y auditables con filtros contra
                sesgos personales antes de actualizar tu nivel de acceso.
              </li>
              <li>
                <strong>Consentimiento y baja:</strong> podés otorgar o revocar tu consentimiento y
                solicitar la eliminación de tus datos en cualquier momento desde esta pantalla.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <UserCheck className="h-4 w-4 text-[#15803D]" />
              <h3>1. Qué datos se usan y principio de minimización</h3>
            </div>
            <p>
              MeritGate aplica el principio de <strong>minimización de datos</strong>. En encuentros reales, solo se registran confirmaciones de asistencia en puerta y métricas objetivas de participación (puntualidad, conducta y aporte), siempre bajo <strong>aviso previo y consentimiento expreso</strong> del invitado al inscribirse. No comercializamos datos personales ni exponemos puntajes a terceros.
            </p>
            <p>
              Las vistas de demostración utilizan identificadores pseudonimizados (<em>Invitado #01</em>, <em>Invitado #02</em>, etc.) sin exponer nombres personales reales asociados a puntajes.
            </p>
          </section>

          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              <h3>2. Bajo qué criterio se evalúa la participación</h3>
            </div>
            <p>
              Las evaluaciones se utilizan exclusivamente para gestionar el acceso a encuentros con cupo limitado y sostener estándares claros de convivencia. Se ponderan únicamente señales objetivas (asistencia confirmada, puntualidad, respeto y aporte) y los comentarios pasan por filtros automáticos que atenúan lenguaje emotivo o sesgos personales antes de actualizar un nivel (<em>Nuevo</em>, <em>Plata</em>, <em>Oro</em> o <em>Restringido</em>).
            </p>
          </section>

          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <Lock className="h-4 w-4 text-[#15803D]" />
              <h3>3. Confidencialidad, consentimiento y derecho de baja</h3>
            </div>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Separación estricta por rol:</strong> cada invitado accede únicamente a su propio pase y estado de ingreso. Ningún invitado puede visualizar evaluaciones o puntajes de terceros.
              </li>
              <li>
                <strong>Organizadores verificados:</strong> solo los organizadores autorizados gestionan la nómina de su evento activo y registran asistencia en puerta.
              </li>
              <li>
                <strong>Consentimiento revocable y baja auditada:</strong> podés otorgar o revocar tu consentimiento para evaluaciones en cualquier momento, o iniciar una solicitud de eliminación de datos con registro de ticket.
              </li>
              <li>
                <strong>Derecho a revisión y rehabilitación:</strong> cualquier asistente con estado <em>Restringido</em> puede solicitar una revisión auditada para restablecer su elegibilidad.
              </li>
              <li>
                <strong>Cero custodia de claves:</strong> MeritGate nunca solicita ni almacena claves privadas, semillas secretas ni contraseñas de billeteras.
              </li>
            </ul>
          </section>

          {isRequiredMode ? (
            <section className="rounded-2xl border border-brand-gold bg-brand-gold-soft/50 p-4 space-y-3">
              <label
                htmlFor="required-policy-checkbox"
                className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink-primary"
              >
                <input
                  id="required-policy-checkbox"
                  type="checkbox"
                  checked={acceptedCheckbox}
                  onChange={(e) => setAcceptedCheckbox(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-primary accent-[#111827]"
                />
                <span>
                  Leí y acepto los <strong>Términos de Uso</strong> y la{' '}
                  <strong>Política de Privacidad</strong> vigentes (<code>{effectiveVersion}</code>),
                  incluyendo el registro objetivo de asistencia y participación. Sé que puedo revocar
                  este consentimiento o solicitar la baja en cualquier momento.
                </span>
              </label>

              {consentError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-2 text-[11px] text-[#8A2222]"
                >
                  {consentError}
                </div>
              )}
            </section>
          ) : (
            consent && (
              <section className="rounded-2xl border border-hairline bg-surface p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-ink-primary font-semibold">
                    <CheckCircle2
                      className={`h-4 w-4 ${consent.granted ? 'text-[#15803D]' : 'text-ink-muted'}`}
                    />
                    <h3>Consentimiento para evaluaciones ({consent.version})</h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      consent.granted
                        ? 'border-[#A7CFC0] bg-[#E8F3EE] text-[#1C5542]'
                        : 'border-hairline bg-white text-ink-muted'
                    }`}
                  >
                    {consent.granted ? 'CONSENTIMIENTO ACTIVO' : 'SIN CONSENTIMIENTO'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-ink-secondary">
                  {consent.granted && consent.grantedAt
                    ? `Otorgado el ${consent.grantedAt.slice(0, 10)} para evaluaciones de asistencia y reputación.`
                    : consent.deletionTicketRef
                      ? `Baja y solicitud de eliminación auditada registrada · Ticket: ${consent.deletionTicketRef}`
                      : consent.deletionRequestedAt
                        ? `Revocado con solicitud de eliminación registrada el ${consent.deletionRequestedAt.slice(0, 10)}.`
                        : 'Antes de registrar evaluaciones post-evento, podés otorgar o revocar tu consentimiento en cualquier momento.'}
                </p>

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  {isAuthenticated
                    ? 'Tu preferencia queda registrada de forma segura en tu cuenta y podés modificarla o solicitar la baja cuando quieras.'
                    : 'Podés revisar y elegir tu preferencia ahora; al iniciar sesión con tu cuenta verificada, se sincroniza con tu registro personal de consentimiento.'}
                </p>

                {consentError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#DFB0B0] bg-[#FBEAEA] px-3 py-2 text-[11px] text-[#8A2222]"
                  >
                    {consentError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {!consent.granted && onGrantConsent && (
                    <button
                      type="button"
                      disabled={consentSaving}
                      onClick={() => void onGrantConsent()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/45 bg-brand-navy px-4 py-1.5 text-xs font-semibold text-paper transition hover:bg-brand-navy-hover disabled:opacity-50"
                    >
                      Otorgar consentimiento
                    </button>
                  )}
                  {consent.granted && onWithdrawConsent && (
                    <button
                      type="button"
                      disabled={consentSaving}
                      onClick={() => void onWithdrawConsent(false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary disabled:opacity-50"
                    >
                      Revocar consentimiento
                    </button>
                  )}
                  {onWithdrawConsent && (
                    <button
                      type="button"
                      disabled={consentSaving}
                      onClick={() => void onWithdrawConsent(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB0B0] bg-[#FBEAEA] px-3.5 py-1.5 text-xs font-medium text-[#8A2222] transition hover:border-[#8A2222] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Solicitar eliminación de datos
                    </button>
                  )}
                </div>
              </section>
            )
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-hairline pt-4">
            <p className="text-[11px] text-ink-muted">
              Consultas sobre privacidad o solicitud de revisión:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Privacidad%20y%20T%C3%A9rminos%20MeritGate`}
                className="font-medium text-ink-primary underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
            {isRequiredMode ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={accepting || consentSaving}
                  onClick={onClose}
                  className="rounded-full border border-hairline bg-white px-4 py-2 text-xs font-semibold text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!acceptedCheckbox || accepting || consentSaving}
                  onClick={() => {
                    if (acceptedCheckbox && onAcceptRequired) {
                      void onAcceptRequired();
                    }
                  }}
                  className="rounded-full bg-ink-primary px-5 py-2 text-xs font-bold text-white transition hover:bg-brand-navy-hover disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {accepting || consentSaving ? 'Continuando...' : 'Aceptar y continuar'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-brand-gold/45 bg-brand-navy px-5 py-2 text-xs font-medium text-paper transition hover:bg-brand-navy-hover"
              >
                Entendido
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
