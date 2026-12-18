import type { AttendeeProfile, UpcomingEvent } from '../types/meritgate';
import type { LiveSorobanSnapshot } from './sorobanClient';

export type ReconciliationStatus =
  | 'synced'
  | 'local_draft_preserved'
  | 'preview_only';

export interface ReconciliationReport {
  status: ReconciliationStatus;
  syncedAt: string | null;
  preservedLocalDrafts: number;
  reconciledAttendeeCount: number;
  onChainEventId: number | null;
  onChainValidatedCheckins: number | null;
  onChainExcludedAttempts: number | null;
  notes: string[];
}

/**
 * Reconciles local MVP event drafts against confirmed Soroban Testnet state.
 * Strictly non-destructive: user-created session drafts (`createdInSession === true`)
 * are NEVER overwritten or removed during on-chain sync.
 */
export function reconcileEventsWithOnChain(
  localEvents: UpcomingEvent[],
  snapshot: LiveSorobanSnapshot,
): { events: UpcomingEvent[]; preservedLocalDrafts: number } {
  const preservedLocalDrafts = localEvents.filter((evt) => Boolean(evt.createdInSession)).length;

  if (snapshot.dataSource !== 'live_rpc' || !snapshot.event) {
    return { events: localEvents, preservedLocalDrafts };
  }

  const liveEvt = snapshot.event;
  const reconciled = localEvents.map((evt) => {
    // Never overwrite user-created local drafts
    if (evt.createdInSession) {
      return evt;
    }

    // Only enrich matching non-draft event if an explicit on-chain event ID matches
    if (evt.id === `evt-onchain-${liveEvt.eventId}` && liveEvt.minTier !== 'Restricted') {
      return {
        ...evt,
        minTier: liveEvt.minTier,
      };
    }

    return evt;
  });

  return { events: reconciled, preservedLocalDrafts };
}

/**
 * Reconciles local attendee profiles against confirmed on-chain Soroban attendee records.
 * Preserves in-session check-ins that have not yet been finalized on-chain while adopting
 * confirmed on-chain check-in counts and audit hashes when higher/newer.
 */
export function reconcileAttendeesWithOnChain(
  localAttendees: AttendeeProfile[],
  snapshot: LiveSorobanSnapshot,
): { attendees: AttendeeProfile[]; reconciledCount: number } {
  if (snapshot.dataSource !== 'live_rpc' || !snapshot.attendee) {
    return { attendees: localAttendees, reconciledCount: 0 };
  }

  const liveAtt = snapshot.attendee;
  let reconciledCount = 0;

  const attendees = localAttendees.map((att) => {
    if (att.walletAddress.trim() !== liveAtt.address.trim()) {
      return att;
    }

    reconciledCount += 1;
    return {
      ...att,
      tier: liveAtt.tier,
      trustScore: liveAtt.trustScore,
      lastAuditHash: liveAtt.lastAuditHash || att.lastAuditHash,
      // Keep the higher check-in count so local in-session validations are not silently discarded
      validatedCheckins: Math.max(att.validatedCheckins, liveAtt.validatedCheckins),
    };
  });

  return { attendees, reconciledCount };
}

/**
 * Produces a concise reconciliation summary for Organizer/Ledger views.
 */
export function buildReconciliationReport(
  localEvents: UpcomingEvent[],
  localAttendees: AttendeeProfile[],
  snapshot: LiveSorobanSnapshot,
): ReconciliationReport {
  const { preservedLocalDrafts } = reconcileEventsWithOnChain(localEvents, snapshot);
  const { reconciledCount } = reconcileAttendeesWithOnChain(localAttendees, snapshot);

  if (snapshot.dataSource !== 'live_rpc') {
    return {
      status: 'preview_only',
      syncedAt: snapshot.lastSyncedAt,
      preservedLocalDrafts,
      reconciledAttendeeCount: 0,
      onChainEventId: null,
      onChainValidatedCheckins: null,
      onChainExcludedAttempts: null,
      notes: ['Modo local/preview activo. Tus borradores locales permanecen intactos.'],
    };
  }

  const notes: string[] = [];
  if (preservedLocalDrafts > 0) {
    notes.push(
      `Se preservaron ${preservedLocalDrafts} borrador(es) de evento creados localmente sin sobrescribirlos.`,
    );
  }
  if (snapshot.event) {
    notes.push(
      `Sincronizado con Evento #${snapshot.event.eventId} en Stellar Testnet (${snapshot.event.validatedCheckins} acreditados on-chain).`,
    );
  }

  return {
    status: preservedLocalDrafts > 0 ? 'local_draft_preserved' : 'synced',
    syncedAt: snapshot.lastSyncedAt,
    preservedLocalDrafts,
    reconciledAttendeeCount: reconciledCount,
    onChainEventId: snapshot.event?.eventId ?? null,
    onChainValidatedCheckins: snapshot.event?.validatedCheckins ?? null,
    onChainExcludedAttempts: snapshot.event?.excludedAttempts ?? null,
    notes,
  };
}
