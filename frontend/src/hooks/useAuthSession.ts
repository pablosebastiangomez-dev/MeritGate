import { useCallback, useEffect, useState } from 'react';
import {
  IS_DEV_ROLE_SWITCH_ENABLED,
  createDevMockSession,
  isSupabaseConfigured,
  restoreVerifiedAuthSession,
  sendMagicLinkOtp,
  signInWithPassword,
  signOutAuthSession,
  type AuthSession,
} from '../lib/supabaseAuth';

export interface AuthState {
  session: AuthSession | null;
  loading: boolean;
  authError: string | null;
  magicLinkSent: boolean;
  supabaseConfigured: boolean;
  devRoleSwitchEnabled: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  requestMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  selectDevRole: (role: 'organizer' | 'attendee') => void;
  clearError: () => void;
}

export function useAuthSession(): AuthState {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);

  const supabaseConfigured = isSupabaseConfigured();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const verified = await restoreVerifiedAuthSession();
        if (!cancelled) {
          setSession(verified);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    setMagicLinkSent(false);
    setLoading(true);
    try {
      const next = await signInWithPassword(email, password);
      setSession(next);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No pudimos iniciar sesión. Intentá nuevamente.',
      );
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const requestMagicLink = useCallback(async (email: string) => {
    setAuthError(null);
    setMagicLinkSent(false);
    setLoading(true);
    try {
      await sendMagicLinkOtp(email);
      setMagicLinkSent(true);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No pudimos enviar el enlace de acceso.',
      );
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const current = session;
    setSession(null);
    setAuthError(null);
    setMagicLinkSent(false);
    await signOutAuthSession(current);
  }, [session]);

  const selectDevRole = useCallback((role: 'organizer' | 'attendee') => {
    setAuthError(null);
    const mock = createDevMockSession(role);
    setSession(mock);
  }, []);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    session,
    loading,
    authError,
    magicLinkSent,
    supabaseConfigured,
    devRoleSwitchEnabled: IS_DEV_ROLE_SWITCH_ENABLED,
    signIn,
    requestMagicLink,
    signOut,
    selectDevRole,
    clearError,
  };
}
