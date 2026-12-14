use soroban_sdk::{contracttype, Address, BytesN};

/// Canonical attendee reputation tiers ordered from lowest to highest privilege.
#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Tier {
    Restricted = 0,
    New = 1,
    Silver = 2,
    Gold = 3,
}

impl Tier {
    pub fn rank(self) -> u32 {
        match self {
            Tier::Restricted => 0,
            Tier::New => 1,
            Tier::Silver => 2,
            Tier::Gold => 3,
        }
    }
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ContractConfig {
    pub admin: Address,
    pub auditor: Address,
    pub treasury: Address,
    pub fee_token: Address,
    pub fee_per_checkin: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OrganizerProfile {
    pub approved: bool,
    pub early_adopter: bool,
    pub free_events_granted: u32,
    pub free_events_remaining: u32,
    pub events_created: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EventRecord {
    pub event_id: u64,
    pub organizer: Address,
    pub min_tier: Tier,
    pub is_free_event: bool,
    pub fee_per_checkin: i128,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub settled_validation_units: u32,
    pub total_fees_collected: i128,
    pub created_at: u64,
    pub closed: bool,
    pub closed_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AttendeeRecord {
    pub tier: Tier,
    pub trust_score: u32,
    pub last_audit_hash: BytesN<32>,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub updated_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ExclusionReceipt {
    pub event_id: u64,
    pub attendee: Address,
    pub organizer: Address,
    pub tier_at_attempt: Tier,
    pub total_excluded_attempts: u32,
    pub escalated_to_restricted: bool,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RehabilitationReceipt {
    pub attendee: Address,
    pub rehabilitated_by: Address,
    pub previous_excluded_attempts: u32,
    pub new_tier: Tier,
    pub new_trust_score: u32,
    pub audit_hash: BytesN<32>,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EventClosureReceipt {
    pub event_id: u64,
    pub organizer: Address,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub fees_collected: i128,
    pub closing_hash: BytesN<32>,
    pub closed_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CheckInReceipt {
    pub event_id: u64,
    pub attendee: Address,
    pub organizer: Address,
    pub tier_at_checkin: Tier,
    pub fee_paid: i128,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeeSettlementReceipt {
    pub event_id: u64,
    pub settlement_id: u64,
    pub organizer: Address,
    pub treasury: Address,
    pub validated_units: u32,
    pub amount_paid: i128,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationEvaluationReceipt {
    pub attendee: Address,
    pub evaluated_by: Address,
    pub previous_tier: Tier,
    pub new_tier: Tier,
    pub previous_score: u32,
    pub new_score: u32,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub audit_hash: BytesN<32>,
    pub timestamp: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CoOrganizerAssignmentReceipt {
    pub event_id: u64,
    pub organizer: Address,
    pub co_organizer: Address,
    pub assigned_by: Address,
    pub assignment_hash: BytesN<32>,
    pub assigned_at: u64,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Config,
    Organizer(Address),
    Event(u64),
    Attendee(Address),
    CheckIn(u64, Address),
    FeeSettlement(u64, u64),
    ReputationEval(Address),
    EventCoOrganizer(u64, Address),
}
