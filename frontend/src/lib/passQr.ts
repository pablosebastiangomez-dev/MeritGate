import type { AttendeeProfile } from '../types/meritgate';

export interface ParsedPassQr {
  attendeeId: string;
  walletAddress?: string;
  raw: string;
}

const PASS_URI_PREFIX = 'meritgate://pass/v1';

/**
 * Generates a privacy-minimized MeritGate QR payload.
 * Intentionally omits real names, behavioral scores, and tier claims so
 * door verification always resolves against authoritative organizer/on-chain state.
 */
export function buildAttendeePassQrPayload(attendee: AttendeeProfile): string {
  const params = new URLSearchParams({
    id: attendee.id,
  });
  return `${PASS_URI_PREFIX}?${params.toString()}`;
}

/**
 * Short human-readable pass code derived from the attendee ID (e.g. MG-ATT-1).
 */
export function formatShortPassCode(attendeeId: string): string {
  return `MG-${attendeeId.toUpperCase()}`;
}

/**
 * Parses a scanned QR string or manually pasted pass code.
 * Supports:
 *  - Canonical URI: `meritgate://pass/v1?id=att-1`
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
      if (id && /^[a-zA-Z0-9_-]{2,40}$/.test(id)) {
        return {
          attendeeId: id,
          walletAddress: wallet || undefined,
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
      raw: trimmed,
    };
  }

  if (/^att-\d{1,6}$/i.test(trimmed)) {
    return {
      attendeeId: trimmed.toLowerCase(),
      raw: trimmed,
    };
  }

  if (/^G[A-Z2-7]{40,56}$/.test(trimmed)) {
    return {
      attendeeId: '',
      walletAddress: trimmed,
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
