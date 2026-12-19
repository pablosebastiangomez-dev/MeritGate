import type { CreateEventInput } from '../data/events';
import { formatEventDateLabel } from '../data/events';
import type { EventSyncStatus, UpcomingEvent, UserConsentRecord } from '../types/meritgate';
import { computeSha256Hex } from './sorobanClient';
import {
  SUPABASE_PUBLIC_CONFIG,
  assertAuthorizedRole,
  isSupabaseConfigured,
  type AuthSession,
} from './supabaseAuth';

export const CURRENT_CONSENT_VERSION = '2026-12-v2';
const CONSENT_PURPOSE = 'attendance_and_reputation_evaluation' as const;

function buildAuthHeaders(session: AuthSession | null): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_PUBLIC_CONFIG.anonKey,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (session && !session.isDevMock && session.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return headers;
}

function validateCreateEventInput(input: CreateEventInput): void {
  if (!input.title || input.title.trim().length < 3 || input.title.trim().length > 140) {
    throw new Error('El título del evento debe tener entre 3 y 140 caracteres.');
  }
  if (!input.venue || input.venue.trim().length < 2 || input.venue.trim().length > 120) {
    throw new Error('La sede del evento es obligatoria (2 a 120 caracteres).');
  }
  if (!input.neighborhood || input.neighborhood.trim().length < 2 || input.neighborhood.trim().length > 80) {
    throw new Error('El barrio o zona es obligatorio (2 a 80 caracteres).');
  }
  if (input.minTier !== 'New' && input.minTier !== 'Silver' && input.minTier !== 'Gold') {
    throw new Error('Nivel mínimo de acceso inválido.');
  }
  if (
    input.maxCapacity !== undefined &&
    (!Number.isFinite(input.maxCapacity) || input.maxCapacity <= 0 || input.maxCapacity > 50_000)
  ) {
    throw new Error('El cupo máximo debe ser un entero positivo válido.');
  }
}

function mapSupabaseEventRow(row: Record<string, unknown>): UpcomingEvent | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const minTier = row.min_tier;
  if (!id || !title || (minTier !== 'New' && minTier !== 'Silver' && minTier !== 'Gold')) {
    return null;
  }

  const syncRaw = row.sync_status;
  const syncStatus: EventSyncStatus =
    syncRaw === 'anchored' || syncRaw === 'sync_error' ? syncRaw : 'pending_anchor';

  return {
    id,
    title,
    organizerName: typeof row.organizer_name === 'string' ? row.organizer_name : 'Organizador verificado',
    date: typeof row.starts_at === 'string' ? row.starts_at.slice(0, 16).replace('T', ' · ') : 'Fecha a confirmar',
    location: typeof row.location === 'string' ? row.location : 'Sede a confirmar',
    venue: typeof row.venue === 'string' ? row.venue : undefined,
    neighborhood: typeof row.neighborhood === 'string' ? row.neighborhood : undefined,
    maxCapacity: typeof row.max_capacity === 'number' ? row.max_capacity : undefined,
    description: typeof row.description === 'string' ? row.description : undefined,
    minTier,
    createdInSession: false,
    syncStatus,
    sorobanEventId: typeof row.soroban_event_id === 'number' ? row.soroban_event_id : undefined,
    sorobanTxHash: typeof row.soroban_tx_hash === 'string' ? row.soroban_tx_hash : undefined,
    ownerId: typeof row.owner_id === 'string' ? row.owner_id : undefined,
  };
}

/**
 * Fetches published events from Supabase (RLS-protected).
 * Returns `null` when Supabase is not configured in the current environment.
 */
export async function fetchPersistedEvents(
  session: AuthSession | null,
): Promise<UpcomingEvent[] | null> {
  if (!isSupabaseConfigured()) return null;

  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/events?status=eq.published&order=created_at.desc&select=id,soroban_event_id,owner_id,title,location,venue,neighborhood,max_capacity,description,starts_at,min_tier,sync_status,soroban_tx_hash`,
    { headers: buildAuthHeaders(session) },
  );

  if (!res.ok) {
    throw new Error(`No pudimos cargar eventos desde Supabase (HTTP ${res.status}).`);
  }

  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows.map(mapSupabaseEventRow).filter((evt): evt is UpcomingEvent => evt !== null);
}

/**
 * Persists a validated event to Supabase `events` under `owner_id = auth.uid()` (RLS enforced).
 * Enforces RBAC fail-closed check before sending any write.
 */
export async function persistEventToSupabase(
  input: CreateEventInput,
  organizerName: string,
  session: AuthSession | null,
): Promise<UpcomingEvent> {
  assertAuthorizedRole(session, ['organizer', 'admin']);
  validateCreateEventInput(input);

  const cleanTitle = input.title.trim();
  const cleanVenue = input.venue.trim();
  const cleanNeighborhood = input.neighborhood.trim();
  const cleanDescription = input.description?.trim() || undefined;
  const startsAtIso =
    input.date && input.time
      ? new Date(`${input.date}T${input.time}:00`).toISOString()
      : new Date().toISOString();

  if (!isSupabaseConfigured() || session.isDevMock) {
    return {
      id: `evt-draft-${Date.now()}`,
      title: cleanTitle,
      organizerName,
      date: formatEventDateLabel(input.date, input.time),
      location: `${cleanNeighborhood} · ${cleanVenue}`,
      venue: cleanVenue,
      neighborhood: cleanNeighborhood,
      maxCapacity: input.maxCapacity ? Math.floor(input.maxCapacity) : undefined,
      description: cleanDescription,
      minTier: input.minTier,
      createdInSession: true,
      syncStatus: 'pending_anchor',
      draftCreatedAt: Date.now(),
      ownerId: session.userId,
    };
  }

  const response = await fetch(`${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/events`, {
    method: 'POST',
    headers: {
      ...buildAuthHeaders(session),
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      soroban_event_id: Math.floor(Date.now() / 1000),
      owner_id: session.userId,
      title: cleanTitle,
      location: `${cleanNeighborhood} · ${cleanVenue}`,
      venue: cleanVenue,
      neighborhood: cleanNeighborhood,
      max_capacity: input.maxCapacity ? Math.floor(input.maxCapacity) : null,
      description: cleanDescription ?? null,
      starts_at: startsAtIso,
      min_tier: input.minTier,
      status: 'published',
      sync_status: 'pending_anchor',
    }),
  });

  if (!response.ok) {
    throw new Error(
      `No se pudo guardar el evento en Supabase (HTTP ${response.status}). Verificá tu aprobación de organizador.`,
    );
  }

  const inserted = (await response.json()) as Array<Record<string, unknown>>;
  const mapped = inserted[0] ? mapSupabaseEventRow(inserted[0]) : null;
  if (!mapped) {
    throw new Error('Supabase no devolvió un registro de evento válido.');
  }

  return {
    ...mapped,
    organizerName,
    date: formatEventDateLabel(input.date, input.time),
  };
}

/**
 * Archives an event owned by the authenticated organizer (`owner_id = auth.uid()`).
 */
export async function archiveEventInSupabase(
  eventId: string,
  session: AuthSession | null,
): Promise<void> {
  assertAuthorizedRole(session, ['organizer', 'admin']);
  if (!isSupabaseConfigured() || session.isDevMock) return;

  const response = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/events?id=eq.${encodeURIComponent(eventId)}&owner_id=eq.${encodeURIComponent(session.userId)}`,
    {
      method: 'PATCH',
      headers: buildAuthHeaders(session),
      body: JSON.stringify({ status: 'archived' }),
    },
  );

  if (!response.ok) {
    throw new Error(`No se pudo archivar el evento (HTTP ${response.status}).`);
  }
}

/**
 * Loads the authenticated user's persisted consent record from `user_consents` (RLS: `user_id = auth.uid()`).
 */
export async function fetchUserConsentRecord(
  session: AuthSession | null,
): Promise<UserConsentRecord | null> {
  if (!session || session.isDevMock || !isSupabaseConfigured()) return null;

  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/user_consents?user_id=eq.${encodeURIComponent(session.userId)}&purpose=eq.${CONSENT_PURPOSE}&select=consent_version,purpose,granted,granted_at,withdrawn_at,deletion_requested_at`,
    { headers: buildAuthHeaders(session) },
  );

  if (!res.ok) return null;
  const rows = (await res.json()) as Array<Record<string, unknown>>;
  const row = rows[0];
  if (!row) return null;

  return {
    version: typeof row.consent_version === 'string' ? row.consent_version : CURRENT_CONSENT_VERSION,
    purpose: CONSENT_PURPOSE,
    granted: Boolean(row.granted),
    grantedAt: typeof row.granted_at === 'string' ? row.granted_at : null,
    withdrawnAt: typeof row.withdrawn_at === 'string' ? row.withdrawn_at : null,
    deletionRequestedAt:
      typeof row.deletion_requested_at === 'string' ? row.deletion_requested_at : null,
  };
}

/**
 * Upserts a user's explicit consent grant or withdrawal/deletion request in `user_consents`.
 */
export async function upsertUserConsentRecord(
  session: AuthSession | null,
  record: UserConsentRecord,
): Promise<void> {
  if (!session || session.isDevMock || !isSupabaseConfigured()) return;

  const res = await fetch(`${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/user_consents`, {
    method: 'POST',
    headers: {
      ...buildAuthHeaders(session),
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({
      user_id: session.userId,
      consent_version: record.version,
      purpose: record.purpose,
      granted: record.granted,
      granted_at: record.grantedAt ?? new Date().toISOString(),
      withdrawn_at: record.withdrawnAt,
      deletion_requested_at: record.deletionRequestedAt,
    }),
  });

  if (!res.ok) {
    throw new Error(`No pudimos guardar tu preferencia de consentimiento (HTTP ${res.status}).`);
  }
}

/**
 * Calls the atomic PostgreSQL RPC `consume_door_checkin_nonce` to enforce
 * single-use QR nonce anti-replay + server-side TTL (`FOR UPDATE` + `UNIQUE(nonce_hash)`).
 */
export async function consumeDoorCheckinNonceInSupabase(params: {
  session: AuthSession | null;
  eventId: string;
  attendeeUserId: string;
  nonce: string;
  expiresAtMs: number;
  sorobanTxHash?: string;
}): Promise<{ checkinId: string | null; enforcedOnServer: boolean }> {
  assertAuthorizedRole(params.session, ['organizer', 'admin']);
  if (!isSupabaseConfigured() || params.session.isDevMock) {
    return { checkinId: null, enforcedOnServer: false };
  }

  const nonceHash = await computeSha256Hex(`meritgate:door-nonce:${params.nonce}`);
  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/rpc/consume_door_checkin_nonce`,
    {
      method: 'POST',
      headers: buildAuthHeaders(params.session),
      body: JSON.stringify({
        p_event_id: params.eventId,
        p_attendee_user_id: params.attendeeUserId,
        p_nonce_hash: nonceHash,
        p_token_expires_at: new Date(params.expiresAtMs).toISOString(),
        p_soroban_tx_hash: params.sorobanTxHash ?? null,
      }),
    },
  );

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as { message?: string };
    const msg = errPayload.message || '';
    if (msg.includes('QR_NONCE_REPLAYED')) {
      throw new Error(
        'Este código QR ya fue consumido en base de datos (protección atómica anti-reproducción).',
      );
    }
    if (msg.includes('QR_TOKEN_EXPIRED')) {
      throw new Error('El código QR expiró según el reloj del servidor. Solicitá un QR nuevo.');
    }
    if (msg.includes('FORBIDDEN_EVENT_OWNER')) {
      throw new Error('No tenés permisos de propietario sobre este evento para validar ingresos.');
    }
    throw new Error(`Error al consumir el nonce de check-in en servidor (HTTP ${res.status}).`);
  }

  const checkinId = (await res.json()) as string;
  return { checkinId, enforcedOnServer: true };
}

/**
 * Calls the atomic PostgreSQL RPC `request_user_data_deletion` to withdraw consent AND
 * create an immutable, auditable deletion ticket (`data_deletion_requests.ticket_ref`).
 */
export async function requestUserDataDeletionInSupabase(
  session: AuthSession | null,
  consentVersion: string = CURRENT_CONSENT_VERSION,
  reason: string = 'user_withdrawal',
): Promise<{ ticketRef: string; persistedOnServer: boolean }> {
  if (!session || session.isDevMock || !isSupabaseConfigured()) {
    throw new Error(
      'Para emitir un ticket auditable de eliminación de datos debés iniciar sesión con una cuenta verificada de Supabase.',
    );
  }

  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/rpc/request_user_data_deletion`,
    {
      method: 'POST',
      headers: buildAuthHeaders(session),
      body: JSON.stringify({
        p_consent_version: consentVersion,
        p_reason: reason,
      }),
    },
  );

  if (!res.ok) {
    throw new Error(
      `No pudimos registrar el ticket auditable de eliminación (HTTP ${res.status}).`,
    );
  }

  const ticketRef = (await res.json()) as string;
  return { ticketRef, persistedOnServer: true };
}

export type RsvpStatus = 'confirmed' | 'pending' | 'rejected' | 'cancelled';

export interface RsvpEventSnapshot {
  title: string;
  date: string;
  location: string;
  venue?: string;
}

export interface EventRsvpRecord {
  eventId: string;
  status: RsvpStatus;
  persistedOnServer: boolean;
  updatedAt: string;
  eventSnapshot?: RsvpEventSnapshot;
}

function normalizeRsvpStatus(raw: unknown): RsvpStatus | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'confirmed' || normalized === 'approved') return 'confirmed';
  if (normalized === 'pending') return 'pending';
  if (normalized === 'rejected') return 'rejected';
  if (normalized === 'cancelled' || normalized === 'canceled') return 'cancelled';
  return null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSupabaseUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

async function formatSupabaseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      code?: string;
      message?: string;
      details?: string;
      hint?: string;
    };
    const parts: string[] = [];
    if (body.code) parts.push(`[${body.code}]`);
    if (body.message) parts.push(body.message);
    if (body.hint) parts.push(`(${body.hint})`);
    if (parts.length > 0) {
      return `${fallback} — HTTP ${res.status} ${parts.join(' ')}`;
    }
  } catch {
    // Ignore non-JSON body
  }
  return `${fallback} (HTTP ${res.status})`;
}

/**
 * Fetches the authenticated attendee's own RSVPs (`attendee_user_id = auth.uid()`).
 */
export async function fetchMyRsvpsFromSupabase(
  session: AuthSession | null,
): Promise<EventRsvpRecord[]> {
  if (!session || session.isDevMock || !isSupabaseConfigured()) return [];

  const res = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/event_rsvps?attendee_user_id=eq.${encodeURIComponent(session.userId)}&select=event_id,status,created_at,events(title,starts_at,location,venue)`,
    { headers: buildAuthHeaders(session) },
  );

  if (!res.ok) {
    throw new Error(await formatSupabaseError(res, 'No pudimos cargar tus inscripciones'));
  }

  const rows = (await res.json()) as Array<{
    event_id?: string;
    status?: string;
    created_at?: string;
    events?: {
      title?: string;
      starts_at?: string;
      location?: string;
      venue?: string;
    } | null;
  }>;

  const records: EventRsvpRecord[] = [];
  for (const r of rows) {
    if (typeof r.event_id !== 'string') continue;
    const status = normalizeRsvpStatus(r.status);
    if (!status) continue;

    const evt = r.events;
    const eventSnapshot: RsvpEventSnapshot | undefined =
      evt && typeof evt.title === 'string'
        ? {
            title: evt.title,
            date:
              typeof evt.starts_at === 'string'
                ? evt.starts_at.slice(0, 16).replace('T', ' · ')
                : 'Fecha a confirmar',
            location: typeof evt.location === 'string' ? evt.location : 'Sede a confirmar',
            venue: typeof evt.venue === 'string' ? evt.venue : undefined,
          }
        : undefined;

    records.push({
      eventId: r.event_id,
      status,
      persistedOnServer: true,
      updatedAt: r.created_at ?? new Date().toISOString(),
      eventSnapshot,
    });
  }

  return records;
}

/**
 * Confirms or cancels an attendee RSVP in Supabase (`public.event_rsvps`).
 * - Uses atomic RPC `confirm_event_rsvp` when available, with automatic fallback to
 *   RLS-scoped UPSERT on `public.event_rsvps` if migration `0004` is pending.
 * - Surfaces exact Supabase/PostgreSQL error codes so the UI never fails silently.
 */
export async function upsertEventRsvpInSupabase(
  session: AuthSession | null,
  eventId: string,
  status: RsvpStatus = 'confirmed',
): Promise<EventRsvpRecord> {
  if (!session) {
    throw new Error('Iniciá sesión con tu cuenta verificada para confirmar tu asistencia.');
  }

  // Non-UUID local seeded demo events (e.g. evt-204) cannot be stored in UUID FK `event_rsvps.event_id`
  if (!isSupabaseUuid(eventId) || session.isDevMock || !isSupabaseConfigured()) {
    return {
      eventId,
      status,
      persistedOnServer: false,
      updatedAt: new Date().toISOString(),
    };
  }

  // 1) Try atomic RPC `confirm_event_rsvp` (migration 0004)
  const rpcRes = await fetch(
    `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/rpc/confirm_event_rsvp`,
    {
      method: 'POST',
      headers: buildAuthHeaders(session),
      body: JSON.stringify({
        p_event_id: eventId,
        p_status: status,
      }),
    },
  );

  if (rpcRes.ok) {
    return {
      eventId,
      status,
      persistedOnServer: true,
      updatedAt: new Date().toISOString(),
    };
  }

  // If RPC does not exist yet (404 / PGRST202), fall back to direct RLS-enforced UPSERT on `event_rsvps`
  if (rpcRes.status === 404) {
    const upsertRes = await fetch(
      `${SUPABASE_PUBLIC_CONFIG.url}/rest/v1/event_rsvps?on_conflict=event_id,attendee_user_id`,
      {
        method: 'POST',
        headers: {
          ...buildAuthHeaders(session),
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          event_id: eventId,
          attendee_user_id: session.userId,
          status,
        }),
      },
    );

    if (!upsertRes.ok) {
      throw new Error(
        await formatSupabaseError(upsertRes, 'No pudimos confirmar tu asistencia en Supabase'),
      );
    }

    return {
      eventId,
      status,
      persistedOnServer: true,
      updatedAt: new Date().toISOString(),
    };
  }

  throw new Error(
    await formatSupabaseError(rpcRes, 'No pudimos confirmar tu asistencia en Supabase'),
  );
}
