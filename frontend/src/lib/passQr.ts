import type { AttendeeProfile } from '../types/meritgate';

export const PASS_QR_TTL_MS = 120_000; // 120 seconds short-lived QR pass TTL

export interface EphemeralPassQr {
  payload: string;
  attendeeId: string;
  expiresAt: number;
  nonce: string;
  ttlSeconds: number;
}

export interface ParsedPassQr {
  attendeeId: string;
  walletAddress?: string;
  expiresAt?: number;
  nonce?: string;
  isEphemeral: boolean;
  raw: string;
}

export type PassQrVerificationResult =
  | { ok: true }
  | { ok: false; reason: 'expired' | 'replayed'; message: string };

const PASS_URI_V2_PREFIX = 'meritgate://pass/v2';

function generateCryptographicNonce(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates a short-lived, privacy-minimized MeritGate QR pass token (`v2`)
 * with explicit `exp` (TTL) and single-use cryptographic `nonce` to mitigate
 * screenshot replay attacks at door check-in.
 * Intentionally omits real names, behavioral scores, and tier claims.
 */
export function buildEphemeralPassQr(
  attendee: AttendeeProfile,
  ttlMs: number = PASS_QR_TTL_MS,
): EphemeralPassQr {
  const expiresAt = Date.now() + ttlMs;
  const nonce = generateCryptographicNonce();
  const params = new URLSearchParams({
    id: attendee.id,
    exp: String(expiresAt),
    nonce,
  });

  return {
    payload: `${PASS_URI_V2_PREFIX}?${params.toString()}`,
    attendeeId: attendee.id,
    expiresAt,
    nonce,
    ttlSeconds: Math.round(ttlMs / 1000),
  };
}

/**
 * Backwards-compatible wrapper returning the ephemeral QR payload string.
 */
export function buildAttendeePassQrPayload(attendee: AttendeeProfile): string {
  return buildEphemeralPassQr(attendee).payload;
}

/**
 * Short human-readable pass code derived from the attendee ID (e.g. MG-ATT-1).
 */
export function formatShortPassCode(attendeeId: string): string {
  return `MG-${attendeeId.toUpperCase()}`;
}

/**
 * Verifies that an ephemeral QR token has not expired (`exp > now`) and that its
 * single-use `nonce` has not already been consumed in this door session.
 */
export function verifyPassQrFreshness(
  parsed: ParsedPassQr,
  usedNonces: ReadonlySet<string>,
  nowMs: number = Date.now(),
): PassQrVerificationResult {
  if (parsed.isEphemeral) {
    if (!parsed.expiresAt || parsed.expiresAt <= nowMs) {
      return {
        ok: false,
        reason: 'expired',
        message:
          'Este código QR expiró (protección anti-captura). Pedile al asistente que renueve su pase QR en pantalla.',
      };
    }
    if (parsed.nonce && usedNonces.has(parsed.nonce)) {
      return {
        ok: false,
        reason: 'replayed',
        message:
          'Este código QR ya fue utilizado (protección anti-reproducción). Solicitá un nuevo QR dinámico.',
      };
    }
  }
  return { ok: true };
}

/**
 * Parses a scanned QR string or manually pasted pass code.
 * Supports:
 *  - Ephemeral v2 URI: `meritgate://pass/v2?id=att-1&exp=...&nonce=...`
 *  - Legacy v1 URI: `meritgate://pass/v1?id=att-1`
 *  - Short code: `MG-ATT-1`
 *  - Direct attendee ID: `att-1`
 *  - Stellar public key: `G...` (56 chars)
 */
export function parsePassQrPayload(input: string): ParsedPassQr | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.toLowerCase().startsWith('meritgate://')) {
    try {
      const parsed = new URL(trimmed);
      const id = parsed.searchParams.get('id')?.trim();
      const wallet = parsed.searchParams.get('addr')?.trim();
      const expRaw = parsed.searchParams.get('exp')?.trim();
      const nonce = parsed.searchParams.get('nonce')?.trim();
      const isV2 = parsed.pathname.includes('/v2') || Boolean(expRaw && nonce);

      if (id && /^[a-zA-Z0-9_-]{2,40}$/.test(id)) {
        const expiresAt = expRaw && /^\d{10,16}$/.test(expRaw) ? Number(expRaw) : undefined;
        const validNonce = nonce && /^[a-f0-9]{16,64}$/i.test(nonce) ? nonce : undefined;

        if (isV2 && (!expiresAt || !validNonce)) {
          return null;
        }

        return {
          attendeeId: id,
          walletAddress: wallet || undefined,
          expiresAt,
          nonce: validNonce,
          isEphemeral: isV2,
          raw: trimmed,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  const shortMatch = trimmed.match(/^MG-([a-zA-Z0-9_-]{2,40})$/i);
  if (shortMatch) {
    return {
      attendeeId: shortMatch[1].toLowerCase(),
      isEphemeral: false,
      raw: trimmed,
    };
  }

  if (/^att-\d{1,6}$/i.test(trimmed)) {
    return {
      attendeeId: trimmed.toLowerCase(),
      isEphemeral: false,
      raw: trimmed,
    };
  }

  if (/^G[A-Z2-7]{40,56}$/.test(trimmed)) {
    return {
      attendeeId: '',
      walletAddress: trimmed,
      isEphemeral: false,
      raw: trimmed,
    };
  }

  return null;
}

/**
 * Resolves a parsed QR payload against the authoritative attendee roster.
 */
export function resolveAttendeeFromQr(
  parsed: ParsedPassQr,
  attendees: AttendeeProfile[],
): AttendeeProfile | null {
  if (parsed.attendeeId) {
    const byId = attendees.find(
      (a) => a.id.toLowerCase() === parsed.attendeeId.toLowerCase(),
    );
    if (byId) return byId;
  }

  if (parsed.walletAddress) {
    const byWallet = attendees.find(
      (a) => a.walletAddress.toUpperCase() === parsed.walletAddress?.toUpperCase(),
    );
    if (byWallet) return byWallet;
  }

  return null;
}
