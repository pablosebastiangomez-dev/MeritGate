import { useState } from 'react';
import { Check, ChevronDown, Copy, HelpCircle, Mail, X } from 'lucide-react';

export const SUPPORT_EMAIL = 'pablosebastian.gomez@bue.edu.ar';

const QUICK_HELP_ITEMS: Array<{ id: string; title: string; solution: string }> = [
  {
    id: 'checkin-excluded',
    title: 'An attendee appears as Excluded or below minimum tier',
    solution:
      'Check the active event gating policy in Organizer Console (Min: New, Silver, or Gold). Attendees in the Restricted tier are always excluded on-chain until a new post-event AI audit updates their standing.',
  },
  {
    id: 'quota-fee-mode',
    title: 'Free event quota reached 0 and fee-active mode started',
    solution:
      'Early-adopter organizers receive 5 free events and standard organizers receive 3. Once remaining free events reach 0, each validated check-in settles the configured Stellar Soroban micro-fee to the protocol treasury.',
  },
  {
    id: 'ai-audit-hash',
    title: 'How to verify an AI review summary and audit hash',
    solution:
      'Every post-event review runs through deterministic anti-bias checks before generating a 32-byte SHA-256 audit hash. You can match the hash shown on the Attendee Pass against the Verification Ledger entry.',
  },
  {
    id: 'wallet-network',
    title: 'Wallet connection or Stellar Testnet sync issue',
    solution:
      'Ensure your Stellar wallet (e.g., Freighter) is switched to Stellar Testnet and refresh the page. If a transaction does not appear immediately, wait 5–10 seconds for ledger close and check the Verification Ledger tab.',
  },
];

interface HelpSupportModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpSupportModal({ open, onClose }: HelpSupportModalProps) {
  const [expandedId, setExpandedId] = useState<string>(QUICK_HELP_ITEMS[0].id);
  const [copied, setCopied] = useState<boolean>(false);

  if (!open) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="ledger-card w-full max-w-xl max-h-[88vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-hairline px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-ink-primary" />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                MeritGate Help Center
              </span>
            </div>
            <h2 id="help-modal-title" className="mt-1 font-editorial text-2xl font-medium">
              Quick Troubleshooting &amp; Support
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help panel"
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
              Need Additional Help?
            </span>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              If your issue is not listed above, contact our support team directly by email with
              your Stellar wallet address or transaction hash.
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
                {copied ? 'Copied' : 'Copy'}
              </button>
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=MeritGate%20Support`}
                className="inline-flex items-center gap-1.5 border border-ink-primary bg-ink-primary px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-paper transition hover:bg-ink-secondary"
              >
                <Mail className="h-3.5 w-3.5" />
                Email Support
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
