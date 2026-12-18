import { Lock, Scale, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { SUPPORT_EMAIL } from './HelpSupportModal';

interface PrivacyTermsModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyTermsModal({ open, onClose }: PrivacyTermsModalProps) {
  useModalBehavior(open, onClose);
  if (!open) return null;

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
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#15803D]">
              <Scale className="h-3.5 w-3.5" />
              Transparencia y Protección de Datos
            </span>
            <h2
              id="privacy-terms-title"
              className="mt-1 font-editorial text-2xl font-bold text-ink-primary"
            >
              Privacidad y Términos de Uso
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Principios claros sobre qué datos se recopilan, cómo se utilizan y quién puede verlos en MeritGate.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Privacidad y Términos"
            className="rounded-full border border-hairline bg-paper p-2 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5 p-6 text-xs leading-relaxed text-ink-secondary">
          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <UserCheck className="h-4 w-4 text-[#15803D]" />
              <h3>1. Datos recopilados y consentimiento previo</h3>
            </div>
            <p>
              MeritGate aplica el principio de <strong>minimización de datos</strong>. En encuentros reales, solo se registran confirmaciones de asistencia en puerta y métricas objetivas de participación (puntualidad, conducta y aporte), siempre bajo <strong>aviso previo y consentimiento expreso</strong> del invitado al inscribirse.
            </p>
            <p>
              Esta vista de demostración utiliza identificadores pseudonimizados (<em>Invitado #01</em>, <em>Invitado #02</em>, etc.) sin exponer nombres personales reales asociados a puntajes.
            </p>
          </section>

          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              <h3>2. Finalidad y criterios de evaluación</h3>
            </div>
            <p>
              Las evaluaciones se utilizan exclusivamente para gestionar el acceso a encuentros con cupo limitado y sostener estándares claros de convivencia. Los comentarios subjetivos pasan por filtros objetivos que atenúan lenguaje emotivo o sesgos personales antes de actualizar un nivel (<em>Nuevo</em>, <em>Plata</em>, <em>Oro</em> o <em>Restringido</em>).
            </p>
          </section>

          <section className="rounded-2xl border border-hairline bg-paper p-4 space-y-2">
            <div className="flex items-center gap-2 text-ink-primary font-semibold text-sm">
              <Lock className="h-4 w-4 text-[#15803D]" />
              <h3>3. Límites de acceso, confidencialidad y derechos</h3>
            </div>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Separación por rol:</strong> cada invitado accede únicamente a su propio pase y estado de ingreso. Ningún invitado puede visualizar evaluaciones o puntajes de terceros.
              </li>
              <li>
                <strong>Organizadores verificados:</strong> solo los organizadores autorizados gestionan la nómina de su evento activo y registran asistencia en puerta.
              </li>
              <li>
                <strong>Derecho a revisión y rehabilitación:</strong> cualquier asistente con estado <em>Restringido</em> puede solicitar una revisión auditada para restablecer su elegibilidad.
              </li>
              <li>
                <strong>Cero custodia de claves:</strong> MeritGate nunca solicita ni almacena claves privadas, semillas secretas ni contraseñas de billeteras.
              </li>
            </ul>
          </section>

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
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-ink-primary px-5 py-2 text-xs font-medium text-paper transition hover:bg-ink-secondary"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
