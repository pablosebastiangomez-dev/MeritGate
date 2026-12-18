import { useCallback, useEffect, useState } from 'react';
import type { UserConsentRecord } from '../types/meritgate';
import type { AuthSession } from '../lib/supabaseAuth';
import {
  CURRENT_CONSENT_VERSION,
  fetchUserConsentRecord,
  requestUserDataDeletionInSupabase,
  upsertUserConsentRecord,
} from '../lib/supabaseRepository';

const CONSENT_STORAGE_KEY = 'meritgate:user-consent:v2';

const DEFAULT_CONSENT: UserConsentRecord = {
  version: CURRENT_CONSENT_VERSION,
  purpose: 'attendance_and_reputation_evaluation',
  granted: false,
  grantedAt: null,
  withdrawnAt: null,
  deletionRequestedAt: null,
};

function loadLocalConsent(): UserConsentRecord {
  if (typeof window === 'undefined') return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<UserConsentRecord>;
    if (typeof parsed.granted !== 'boolean') return DEFAULT_CONSENT;
    return {
      version: typeof parsed.version === 'string' ? parsed.version : CURRENT_CONSENT_VERSION,
      purpose: 'attendance_and_reputation_evaluation',
      granted: parsed.granted,
      grantedAt: typeof parsed.grantedAt === 'string' ? parsed.grantedAt : null,
      withdrawnAt: typeof parsed.withdrawnAt === 'string' ? parsed.withdrawnAt : null,
      deletionRequestedAt:
        typeof parsed.deletionRequestedAt === 'string' ? parsed.deletionRequestedAt : null,
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

function saveLocalConsent(record: UserConsentRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage access errors
  }
}

export function useUserConsent(session: AuthSession | null) {
  const [consent, setConsent] = useState<UserConsentRecord>(() => loadLocalConsent());
  const [saving, setSaving] = useState<boolean>(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const persisted = await fetchUserConsentRecord(session);
      if (!cancelled && persisted) {
        setConsent(persisted);
        saveLocalConsent(persisted);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const grantConsent = useCallback(async () => {
    const next: UserConsentRecord = {
      version: CURRENT_CONSENT_VERSION,
      purpose: 'attendance_and_reputation_evaluation',
      granted: true,
      grantedAt: new Date().toISOString(),
      withdrawnAt: null,
      deletionRequestedAt: null,
    };
    setConsent(next);
    saveLocalConsent(next);
    setSaving(true);
    try {
      await upsertUserConsentRecord(session, next);
    } finally {
      setSaving(false);
    }
  }, [session]);

  const withdrawConsent = useCallback(
    async (requestDeletion: boolean = false) => {
      setConsentError(null);
      setSaving(true);
      try {
        const now = new Date().toISOString();
        let ticketRef = consent.deletionTicketRef ?? null;

        if (requestDeletion) {
          const res = await requestUserDataDeletionInSupabase(
            session,
            consent.version,
            'user_withdrawal',
          );
          ticketRef = res.ticketRef;
        }

        const next: UserConsentRecord = {
          ...consent,
          granted: false,
          withdrawnAt: now,
          deletionRequestedAt: requestDeletion ? now : consent.deletionRequestedAt,
          deletionTicketRef: ticketRef,
        };
        setConsent(next);
        saveLocalConsent(next);

        if (!requestDeletion) {
          await upsertUserConsentRecord(session, next);
        }
      } catch (err) {
        setConsentError(
          err instanceof Error
            ? err.message
            : 'No se pudo completar la revocación o solicitud de borrado.',
        );
      } finally {
        setSaving(false);
      }
    },
    [consent, session],
  );

  return {
    consent,
    saving,
    consentError,
    grantConsent,
    withdrawConsent,
  };
}
