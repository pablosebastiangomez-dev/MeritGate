import { useCallback, useEffect, useState } from 'react';
import type { UserConsentRecord } from '../types/meritgate';
import type { AuthSession } from '../lib/supabaseAuth';
import {
  CURRENT_CONSENT_VERSION,
  fetchUserConsentRecord,
  requestUserDataDeletionInSupabase,
  upsertUserConsentRecord,
} from '../lib/supabaseRepository';

export const POLICY_VERSION = CURRENT_CONSENT_VERSION;

const CONSENT_STORAGE_KEY = 'meritgate:user-consent:v2';
const ACCEPTED_BY_EMAIL_KEY = 'meritgate:policy-accepted-by-email:v1';

interface LocalPolicyAcceptance {
  version: string;
  grantedAt: string;
}

const DEFAULT_CONSENT: UserConsentRecord = {
  version: POLICY_VERSION,
  purpose: 'attendance_and_reputation_evaluation',
  granted: false,
  grantedAt: null,
  withdrawnAt: null,
  deletionRequestedAt: null,
};

function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase();
}

function loadAcceptedByEmail(): Record<string, LocalPolicyAcceptance> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ACCEPTED_BY_EMAIL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalPolicyAcceptance>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveAcceptedByEmail(map: Record<string, LocalPolicyAcceptance>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCEPTED_BY_EMAIL_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage access errors
  }
}

function recordLocalEmailAcceptance(email: string, grantedAt: string): void {
  const key = normalizeEmailKey(email);
  if (!key) return;
  const map = loadAcceptedByEmail();
  map[key] = { version: POLICY_VERSION, grantedAt };
  saveAcceptedByEmail(map);
}

function clearLocalEmailAcceptance(email?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (email && email.trim()) {
      const key = normalizeEmailKey(email);
      const map = loadAcceptedByEmail();
      delete map[key];
      saveAcceptedByEmail(map);
    } else {
      window.localStorage.removeItem(ACCEPTED_BY_EMAIL_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

function loadLocalConsent(): UserConsentRecord {
  if (typeof window === 'undefined') return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<UserConsentRecord>;
    if (typeof parsed.granted !== 'boolean') return DEFAULT_CONSENT;
    return {
      version: typeof parsed.version === 'string' ? parsed.version : POLICY_VERSION,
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
    if (!session || session.isDevMock) return;

    void (async () => {
      const persisted = await fetchUserConsentRecord(session);
      if (cancelled) return;

      const local = loadLocalConsent();
      const emailKey = normalizeEmailKey(session.email);
      const localEmailEntry = emailKey ? loadAcceptedByEmail()[emailKey] : undefined;
      const acceptedLocallyForVersion =
        (localEmailEntry?.version === POLICY_VERSION) ||
        (local.granted && local.version === POLICY_VERSION);

      if (persisted && persisted.granted && persisted.version === POLICY_VERSION) {
        // Server already has current policy consent — cache locally for frictionless re-entry
        setConsent(persisted);
        saveLocalConsent(persisted);
        if (session.email) {
          recordLocalEmailAcceptance(
            session.email,
            persisted.grantedAt ?? new Date().toISOString(),
          );
        }
        return;
      }

      if (acceptedLocallyForVersion) {
        // User just accepted the mandatory gate prior to authentication — sync timestamp + version to user_consents
        const grantedAt =
          localEmailEntry?.grantedAt ?? local.grantedAt ?? new Date().toISOString();
        const syncedRecord: UserConsentRecord = {
          version: POLICY_VERSION,
          purpose: 'attendance_and_reputation_evaluation',
          granted: true,
          grantedAt,
          withdrawnAt: null,
          deletionRequestedAt: null,
        };
        setConsent(syncedRecord);
        saveLocalConsent(syncedRecord);
        try {
          await upsertUserConsentRecord(session, syncedRecord);
        } catch {
          // Keep local record; error will surface if user manages consent manually
        }
        return;
      }

      if (persisted) {
        setConsent(persisted);
        saveLocalConsent(persisted);
        if (!persisted.granted || persisted.version !== POLICY_VERSION) {
          clearLocalEmailAcceptance(session.email);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const hasAcceptedCurrentPolicy = useCallback((email: string): boolean => {
    const key = normalizeEmailKey(email);
    if (!key) return false;
    const entry = loadAcceptedByEmail()[key];
    return Boolean(entry && entry.version === POLICY_VERSION);
  }, []);

  const acceptPolicyForLogin = useCallback(
    async (email: string) => {
      setConsentError(null);
      const now = new Date().toISOString();
      const next: UserConsentRecord = {
        version: POLICY_VERSION,
        purpose: 'attendance_and_reputation_evaluation',
        granted: true,
        grantedAt: now,
        withdrawnAt: null,
        deletionRequestedAt: null,
      };
      setConsent(next);
      saveLocalConsent(next);
      recordLocalEmailAcceptance(email, now);

      if (session && !session.isDevMock) {
        setSaving(true);
        try {
          await upsertUserConsentRecord(session, next);
        } finally {
          setSaving(false);
        }
      }
    },
    [session],
  );

  const grantConsent = useCallback(async () => {
    setConsentError(null);
    const now = new Date().toISOString();
    const next: UserConsentRecord = {
      version: POLICY_VERSION,
      purpose: 'attendance_and_reputation_evaluation',
      granted: true,
      grantedAt: now,
      withdrawnAt: null,
      deletionRequestedAt: null,
    };
    setConsent(next);
    saveLocalConsent(next);
    if (session?.email) {
      recordLocalEmailAcceptance(session.email, now);
    }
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
        // Clear per-email local acceptance so the mandatory gate triggers again on next sign-in
        clearLocalEmailAcceptance(session?.email ?? null);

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
    policyVersion: POLICY_VERSION,
    saving,
    consentError,
    hasAcceptedCurrentPolicy,
    acceptPolicyForLogin,
    grantConsent,
    withdrawConsent,
  };
}
