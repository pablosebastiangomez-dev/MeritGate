import type { AttendeeProfile, UpcomingEvent } from '../types/meritgate';
import type { LiveSorobanSnapshot } from './sorobanClient';

export type ReconciliationStatus =
  | 'synced'
  | 'local_draft_preserved'
  | 'draft_expired_cleaned'
  | 'preview_only';

export interface ReconciliationReport {
  status: ReconciliationStatus;
  syncedAt: string | null;
  preservedLocalDrafts: number;
  expiredDraftsCleaned: number;
  promotedDraftsCount: number;
  reconciledAttendeeCount: number;
  onChainEventId: number | null;
  onChainValidatedCheckins: number | null;
  onChainExcludedAttempts: number | null;
  notes: string[];
}

const DRAFT_EXPIRATION_MS = 24 * 60 * 60 * 1000; // 24 hours max TTL for unanchored local drafts

/**
 * Reconciles local MVP event drafts against confirmed Soroban Testnet / server state.
 * - Unanchored local drafts (`createdInSession === true`) carry explicit `syncStatus: 'pending_anchor'`
 *   or `'sync_error'` and are NEVER allowed to silently overwrite confirmed canonical records.
 * - When a draft matches a confirmed on-chain event (`sorobanEventId === liveEvent.eventId`), it is
 *   promoted cleanly to `syncStatus: 'anchored'` and `createdInSession: false`.
 * - Unanchored drafts older than 24h are expired/cleaned to prevent permanent divergence.
 */
export function reconcileEventsWithOnChain(
  localEvents: UpcomingEvent[],
  snapshot: LiveSorobanSnapshot,
  nowMs: number = Date.now(),
): {
  events: UpcomingEvent[];
  preservedLocalDrafts: number;
  expiredDraftsCleaned: number;
  promotedDraftsCount: number;
} {
  let expiredDraftsCleaned = 0;
  let promotedDraftsCount = 0;
  const liveEvt = snapshot.dataSource === 'live_rpc' ? snapshot.event : null;

  const reconciled: UpcomingEvent[] = [];

  for (const evt of localEvents) {
    if (evt.createdInSession) {
      // Promote draft cleanly if confirmed on-chain
      if (liveEvt && evt.sorobanEventId === liveEvt.eventId) {
        promotedDraftsCount += 1;
        reconciled.push({
          ...evt,
          createdInSession: false,
          syncStatus: 'anchored',
          minTier: liveEvt.minTier !== 'Restricted' ? liveEvt.minTier : evt.minTier,
        });
        continue;
      }

      // Expire stale unanchored drafts older than 24h so they cannot diverge indefinitely
      if (evt.draftCreatedAt && nowMs - evt.draftCreatedAt > DRAFT_EXPIRATION_MS) {
        expiredDraftsCleaned += 1;
        continue;
      }

      reconciled.push({
        ...evt,
        syncStatus: evt.syncStatus ?? 'pending_anchor',
      });
      continue;
    }

    // Confirmed server/on-chain event: enrich from canonical live Soroban record when matching
    if (
      liveEvt &&
      (evt.sorobanEventId === liveEvt.eventId || evt.id === `evt-onchain-${liveEvt.eventId}`) &&
      liveEvt.minTier !== 'Restricted'
    ) {
      reconciled.push({
        ...evt,
        minTier: liveEvt.minTier,
        syncStatus: 'anchored',
      });
      continue;
    }

    reconciled.push(evt);
  }

  const preservedLocalDrafts = reconciled.filter((evt) => Boolean(evt.createdInSession)).length;
  return {
    events: reconciled,
    preservedLocalDrafts,
    expiredDraftsCleaned,
    promotedDraftsCount,
  };
}

/**
 * Reconciles local attendee profiles against confirmed on-chain Soroban attendee records.
 * Preserves in-session check-ins that have not yet been finalized on-chain while adopting
 * confirmed on-chain tier, score, and audit hashes.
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
  const { preservedLocalDrafts, expiredDraftsCleaned, promotedDraftsCount } =
    reconcileEventsWithOnChain(localEvents, snapshot);
  const { reconciledCount } = reconcileAttendeesWithOnChain(localAttendees, snapshot);

  if (snapshot.dataSource !== 'live_rpc') {
    return {
      status: 'preview_only',
      syncedAt: snapshot.lastSyncedAt,
      preservedLocalDrafts,
      expiredDraftsCleaned,
      promotedDraftsCount,
      reconciledAttendeeCount: 0,
      onChainEventId: null,
      onChainValidatedCheckins: null,
      onChainExcludedAttempts: null,
      notes: [
        'Modo local/preview activo. Los borradores locales se mantienen marcados como pending_anchor.',
      ],
    };
  }

  const notes: string[] = [];
  if (promotedDraftsCount > 0) {
    notes.push(`Se promovieron ${promotedDraftsCount} borrador(es) a estado anclado (anchored).`);
  }
  if (preservedLocalDrafts > 0) {
    notes.push(
      `Se preservaron ${preservedLocalDrafts} borrador(es) con estado pending_anchor (TTL 24h) sin sobrescribir registros confirmados.`,
    );
  }
  if (expiredDraftsCleaned > 0) {
    notes.push(`Se limpiaron ${expiredDraftsCleaned} borrador(es) locales expirados.`);
  }
  if (snapshot.event) {
    notes.push(
      `Sincronizado con Evento #${snapshot.event.eventId} en Stellar Testnet (${snapshot.event.validatedCheckins} acreditados on-chain).`,
    );
  }

  const status: ReconciliationStatus =
    expiredDraftsCleaned > 0
      ? 'draft_expired_cleaned'
      : preservedLocalDrafts > 0
        ? 'local_draft_preserved'
        : 'synced';

  return {
    status,
    syncedAt: snapshot.lastSyncedAt,
    preservedLocalDrafts,
    expiredDraftsCleaned,
    promotedDraftsCount,
    reconciledAttendeeCount: reconciledCount,
    onChainEventId: snapshot.event?.eventId ?? null,
    onChainValidatedCheckins: snapshot.event?.validatedCheckins ?? null,
    onChainExcludedAttempts: snapshot.event?.excludedAttempts ?? null,
    notes,
  };
}
