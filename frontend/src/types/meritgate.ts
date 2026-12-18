export type ReputationTier = 'Gold' | 'Silver' | 'New' | 'Restricted';

export const TIER_RANK: Record<ReputationTier, number> = {
  Restricted: 0,
  New: 1,
  Silver: 2,
  Gold: 3,
};

export interface OrganizerState {
  id: string;
  name: string;
  walletAddress: string;
  approved: boolean;
  approvedDate: string;
  earlyAdopter: boolean;
  freeEventsGranted: number; // 5 for early adopter, 3 for standard
  freeEventsRemaining: number;
  eventsCreated: number;
  feePerCheckinXlm: number; // Applied once freeEventsRemaining === 0
}

export interface AttendeeProfile {
  id: string;
  displayName: string;
  walletAddress: string;
  tier: ReputationTier;
  trustScore: number; // 0..100
  aiSummary: string;
  lastAuditHash: string;
  lastAuditDate: string;
  validatedCheckins: number;
  checkedInCurrentEvent: boolean;
  eventHistory: AttendeeHistoryItem[];
}

export interface AttendeeHistoryItem {
  id: string;
  eventTitle: string;
  organizerName: string;
  date: string;
  tierAtCheckin: ReputationTier;
  txHash: string;
  outcome: 'Validated' | 'Excluded';
}

export type EventSyncStatus = 'pending_anchor' | 'anchored' | 'sync_error';

export interface UpcomingEvent {
  id: string;
  title: string;
  organizerName: string;
  date: string;
  location: string;
  venue?: string;
  neighborhood?: string;
  maxCapacity?: number;
  description?: string;
  minTier: Exclude<ReputationTier, 'Restricted'>;
  createdInSession?: boolean;
  syncStatus?: EventSyncStatus;
  draftCreatedAt?: number;
  sorobanEventId?: number;
  sorobanTxHash?: string;
  ownerId?: string;
}

export interface UserConsentRecord {
  version: string;
  purpose: 'attendance_and_reputation_evaluation';
  granted: boolean;
  grantedAt: string | null;
  withdrawnAt: string | null;
  deletionRequestedAt: string | null;
  deletionTicketRef?: string | null;
}

export type LedgerCategory = 'checkin' | 'tier_update' | 'fee';

export type LedgerStatus = 'Validated' | 'Excluded' | 'Tier Committed' | 'Fee Settled';

export interface LedgerEntry {
  id: string;
  timestamp: string;
  category: LedgerCategory;
  eventTitle: string;
  subjectName: string;
  subjectAddress: string;
  status: LedgerStatus;
  detail: string;
  hash: string;
  feeXlm: number;
  explorerUrl?: string;
  anchorMode?: 'testnet_signed' | 'deterministic_preview';
}

export interface PostEventReviewInput {
  attendeeId: string;
  attendeeName: string;
  attendeeAddress: string;
  eventTitle: string;
  punctualityScore: number; // 1..5
  conductScore: number; // 1..5
  contributionScore: number; // 1..5
  noShowOrDisruption: boolean;
  organizerNotes: string;
}

export interface AiAuditResult {
  recommendedTier: ReputationTier;
  trustScore: number;
  biasFlags: string[];
  summary: string;
  auditHash: string;
  evaluatedAt: string;
}
