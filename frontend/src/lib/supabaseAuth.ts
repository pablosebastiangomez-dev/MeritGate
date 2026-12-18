export type UserRole = 'organizer' | 'attendee' | 'admin';

export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number; // Unix timestamp in ms
  userId: string;
  email: string;
  role: UserRole;
  organizerApproved: boolean;
  isDevMock: boolean;
}

const STORAGE_AUTH_KEY = 'meritgate:auth:session:v1';

/**
 * Dev-only mock role switcher flag.
 * Strictly disabled in all production builds (`import.meta.env.PROD === true`).
 */
export const IS_DEV_ROLE_SWITCH_ENABLED: boolean =
  Boolean(import.meta.env.DEV) &&
  String(import.meta.env.VITE_ENABLE_DEV_ROLE_SWITCH ?? '').toLowerCase() === 'true';

export const SUPABASE_PUBLIC_CONFIG = {
  url: ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim().replace(/\/+$/, ''),
  anonKey: ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '').trim(),
} as const;

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_PUBLIC_CONFIG.url.startsWith('https://') &&
    !SUPABASE_PUBLIC_CONFIG.url.includes('TODO_') &&
    SUPABASE_PUBLIC_CONFIG.anonKey.length > 20 &&
    !SUPABASE_PUBLIC_CONFIG.anonKey.includes('TODO_')
  );
}

export class AuthorizationError extends Error {
  readonly statusCode: 401 | 403;

  constructor(statusCode: 401 | 403, message: string) {
    super(message);
    this.name = 'AuthorizationError';
    this.statusCode = statusCode;
  }
}

/**
 * Fail-closed RBAC guard enforced before organizer mutations, event creation/archiving,
 * and Soroban anchoring calls.
 */
export function assertAuthorizedRole(
  session: AuthSession | null | undefined,
  allowedRoles: readonly UserRole[],
): asserts session is AuthSession {
  if (!session) {
    throw new AuthorizationError(
      401,
      'Sesión requerida: iniciá sesión con una cuenta verificada para ejecutar esta operación.',
    );
  }
  if (session.expiresAt <= Date.now()) {
    throw new AuthorizationError(
      401,
      'Tu sesión expiró. Volvé a iniciar sesión para continuar.',
    );
  }
  if (!allowedRoles.includes(session.role)) {
    throw new AuthorizationError(
      403,
      `Acceso denegado: tu rol actual (${session.role}) no tiene permisos para esta acción.`,
    );
  }
  if (session.role === 'organizer' && !session.organizerApproved) {
    throw new AuthorizationError(
      403,
      'Tu cuenta de organizador todavía requiere aprobación manual antes de gestionar eventos.',
    );
  }
}

/**
 * Resolves the authoritative user role from Supabase RLS-protected tables (`user_roles` & `organizers`).
 * Never trusts client-provided role claims. Fails closed to 'attendee' when no elevated role exists.
 */
async function resolveServerRole(
  accessToken: string,
  userId: string,
): Promise<{ role: UserRole; organizerApproved: boolean }> {
  const headers = {
    apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  };

  try {
    const roleRes = await fetch(
      `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role`,
      { headers },
    );

    if (roleRes.ok) {
      const rows = (await roleRes.json()) as Array<{ role?: string }>;
      const serverRole = rows[0]?.role;
      if (serverRole === 'admin') {
        return { role: 'admin', organizerApproved: true };
      }
      if (serverRole === 'organizer') {
        const orgRes = await fetch(
          `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/organizers?auth_user_id=eq.${encodeURIComponent(userId)}&select=approved`,
          { headers },
        );
        const orgRows = orgRes.ok ? ((await orgRes.json()) as Array<{ approved?: boolean }>) : [];
        return { role: 'organizer', organizerApproved: Boolean(orgRows[0]?.approved) };
      }
    }
  } catch {
    // Fall through to fail-closed attendee role
  }

  return { role: 'attendee', organizerApproved: false };
}

function persistSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session || session.isDevMock) {
      window.sessionStorage.removeItem(STORAGE_AUTH_KEY);
      return;
    }
    window.sessionStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage access errors
  }
}

function readPersistedSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= Date.now()
    ) {
      window.sessionStorage.removeItem(STORAGE_AUTH_KEY);
      return null;
    }
    return parsed as AuthSession;
  } catch {
    return null;
  }
}

export async function signInWithPassword(email: string, password: string): Promise<AuthSession> {
  if (!isSupabaseConfigured()) {
    throw new AuthorizationError(
      401,
      'Supabase Auth no está configurado en este entorno (definí VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).',
    );
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('Ingresá tu correo y contraseña para iniciar sesión.');
  }

  const response = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: cleanEmail, password }),
    },
  );

  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: { id?: string; email?: string };
    error_description?: string;
    msg?: string;
  };

  if (!response.ok || !payload.access_token || !payload.user?.id) {
    throw new AuthorizationError(
      401,
      payload.error_description || payload.msg || 'Credenciales inválidas. Verificá tu correo y contraseña.',
    );
  }

  const { role, organizerApproved } = await resolveServerRole(
    payload.access_token,
    payload.user.id,
  );

  const session: AuthSession = {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? null,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
    userId: payload.user.id,
    email: payload.user.email ?? cleanEmail,
    role,
    organizerApproved,
    isDevMock: false,
  };

  persistSession(session);
  return session;
}

export async function sendMagicLinkOtp(email: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new AuthorizationError(
      401,
      'Supabase Auth no está configurado en este entorno (definí VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).',
    );
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Ingresá un correo electrónico válido.');
  }

  const response = await fetch(`${SUPABASE_PUBLIC_CONFIG.url}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: cleanEmail,
      create_user: true,
    }),
  });

  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { msg?: string; error_description?: string };
    throw new Error(
      err.error_description || err.msg || 'No pudimos enviar el enlace de acceso. Intentá nuevamente.',
    );
  }
}

/**
 * Validates any stored session against Supabase `/auth/v1/user` and re-resolves server RBAC role.
 * Fails closed (`null`) if the token is missing, expired, or rejected by the server.
 */
export async function restoreVerifiedAuthSession(): Promise<AuthSession | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const stored = readPersistedSession();
  if (!stored) return null;

  try {
    const userRes = await fetch(`${SUPABASE_PUBLIC_CONFIG.url}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
        Authorization: `Bearer ${stored.accessToken}`,
      },
    });
    if (!userRes.ok) {
      persistSession(null);
      return null;
    }

    const user = (await userRes.json()) as { id?: string; email?: string };
    if (!user.id) {
      persistSession(null);
      return null;
    }

    const { role, organizerApproved } = await resolveServerRole(stored.accessToken, user.id);
    const verified: AuthSession = {
      ...stored,
      userId: user.id,
      email: user.email ?? stored.email,
      role,
      organizerApproved,
      isDevMock: false,
    };
    persistSession(verified);
    return verified;
  } catch {
    return null;
  }
}

export async function signOutAuthSession(session: AuthSession | null): Promise<void> {
  persistSession(null);
  if (!session || session.isDevMock || !isSupabaseConfigured()) return;

  try {
    await fetch(`${SUPABASE_PUBLIC_CONFIG.url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  } catch {
    // Best-effort remote revoke; local session already cleared
  }
}

/**
 * Strictly dev-only mock session factory. Throws in any production build.
 */
export function createDevMockSession(role: 'organizer' | 'attendee'): AuthSession {
  if (!IS_DEV_ROLE_SWITCH_ENABLED) {
    throw new AuthorizationError(
      403,
      'El selector de rol simulado está deshabilitado en producción. Iniciá sesión con una cuenta real.',
    );
  }

  return {
    accessToken: 'dev-mock-token',
    refreshToken: null,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    userId: role === 'organizer' ? 'dev-organizer-001' : 'dev-attendee-001',
    email: role === 'organizer' ? 'dev-organizer@meritgate.local' : 'dev-attendee@meritgate.local',
    role,
    organizerApproved: role === 'organizer',
    isDevMock: true,
  };
}
