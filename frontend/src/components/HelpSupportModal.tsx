import { useState } from 'react';
import { Check, ChevronDown, Copy, HelpCircle, Mail, X } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';

export const SUPPORT_EMAIL = 'pablosebastian.gomez@bue.edu.ar';

const QUICK_HELP_ITEMS: Array<{ id: string; title: string; solution: string }> = [
  {
    id: 'checkin-excluded',
    title: 'Un asistente aparece como Excluido o por debajo del nivel mínimo',
    solution:
      'Revisá la política de acceso activa en la Consola de Organizador (Mín: Nuevo, Plata u Oro). Los asistentes en nivel Restringido siempre quedan excluidos on-chain hasta que una auditoría post-evento o rehabilitación actualice su estado.',
  },
  {
    id: 'quota-fee-mode',
    title: 'El cupo gratuito llegó a 0 y se activó el modo con comisión',
    solution:
      'Los organizadores pioneros (Early Adopter) reciben 5 eventos gratuitos y los estándar reciben 3. Cuando el cupo restante llega a 0, cada check-in validado liquida la microcomisión configurada en Stellar Soroban hacia la tesorería del protocolo.',
  },
  {
    id: 'ai-audit-hash',
    title: 'Cómo verificar el resumen de auditoría IA y su hash',
    solution:
      'Cada reseña post-evento pasa por controles deterministas anti-sesgo antes de generar un hash de auditoría SHA-256 de 32 bytes. Podés contrastar el hash del Pase de Asistente con el asiento en el Registro de Verificación.',
  },
  {
    id: 'wallet-network',
    title: 'Problemas de conexión de billetera o sincronización con Stellar Testnet',
    solution:
      'Asegurate de que tu billetera Stellar (por ejemplo, Freighter) esté configurada en Stellar Testnet y recargá la página. Si una transacción no aparece de inmediato, esperá 5–10 segundos al cierre del ledger y revisá el Registro de Verificación.',
  },
];

interface HelpSupportModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpSupportModal({ open, onClose }: HelpSupportModalProps) {
  const [expandedId, setExpandedId] = useState<string>(QUICK_HELP_ITEMS[0].id);
  const [copied, setCopied] = useState<boolean>(false);

  useModalBehavior(open, onClose);

  if (!open) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="ledger-card-elevated w-full max-w-xl max-h-[88vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-hairline px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-ink-primary" />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                Centro de Ayuda · MeritGate
              </span>
            </div>
            <h2 id="help-modal-title" className="mt-1 font-editorial text-2xl font-medium">
              Solución Rápida y Soporte
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de ayuda"
            className="border border-hairline bg-paper p-1.5 text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Common Minor Issues */}
        <div className="divide-y divide-hairline px-5">
          {QUICK_HELP_ITEMS.map((item) => {
            const isOpen = expandedId === item.id;
            return (
              <div key={item.id} className="py-3.5">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? '' : item.id)}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <span className="text-sm font-medium text-ink-primary">{item.title}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${
                      isOpen ? 'rotate-180 text-ink-primary' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                    {item.solution}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Direct Email Support */}
        <div className="border-t border-hairline bg-paper p-5 space-y-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
              ¿Necesitás más ayuda?
            </span>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Si tu consulta no figura arriba, escribinos directamente por correo indicando tu
              dirección pública de Stellar o el hash de la transacción.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border border-hairline bg-surface px-3.5 py-2.5">
            <span className="font-mono text-xs text-ink-primary break-all">{SUPPORT_EMAIL}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition hover:border-ink-primary hover:text-ink-primary"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#1C5542]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Soporte%20MeritGate`}
                className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-paper transition hover:bg-ink-secondary"
              >
                <Mail className="h-3.5 w-3.5" />
                Escribir a Soporte
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
