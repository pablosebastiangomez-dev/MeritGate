#![no_std]

pub mod errors;
pub mod types;

use errors::MeritGateError;
use soroban_sdk::{contract, contractevent, contractimpl, token, Address, BytesN, Env};
use types::{
    AttendeeRecord, CheckInReceipt, CoOrganizerAssignmentReceipt, ContractConfig, DataKey,
    EventClosureReceipt, EventRecord, ExclusionReceipt, FeeSettlementReceipt, OrganizerProfile,
    RehabilitationReceipt, ReputationEvaluationReceipt, Tier,
};

pub const EARLY_ADOPTER_FREE_EVENTS: u32 = 5;
pub const STANDARD_FREE_EVENTS: u32 = 3;
pub const DEFAULT_NEW_TRUST_SCORE: u32 = 50;
pub const EXCLUSION_ESCALATION_THRESHOLD: u32 = 3;
pub const ESCALATED_TRUST_SCORE_CAP: u32 = 25;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OrganizerApprovedEvent {
    #[topic]
    pub organizer: Address,
    pub early_adopter: bool,
    pub free_events_granted: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OrganizerRevokedEvent {
    #[topic]
    pub organizer: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EventCreatedEvent {
    #[topic]
    pub event_id: u64,
    pub organizer: Address,
    pub is_free_event: bool,
    pub fee_per_checkin: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TierUpdatedEvent {
    #[topic]
    pub attendee: Address,
    pub new_tier: Tier,
    pub trust_score: u32,
    pub audit_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CheckInValidatedEvent {
    #[topic]
    pub event_id: u64,
    pub attendee: Address,
    pub tier: Tier,
    pub fee_paid: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CheckInExcludedEvent {
    #[topic]
    pub event_id: u64,
    pub attendee: Address,
    pub tier_at_attempt: Tier,
    pub total_excluded_attempts: u32,
    pub escalated_to_restricted: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AttendeeRehabilitatedEvent {
    #[topic]
    pub attendee: Address,
    pub previous_excluded_attempts: u32,
    pub new_tier: Tier,
    pub new_trust_score: u32,
    pub audit_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EventClosedEvent {
    #[topic]
    pub event_id: u64,
    pub organizer: Address,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub fees_collected: i128,
    pub closing_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ValidationFeeSettledEvent {
    #[topic]
    pub event_id: u64,
    pub settlement_id: u64,
    pub organizer: Address,
    pub treasury: Address,
    pub validated_units: u32,
    pub amount_paid: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationTierEvaluatedEvent {
    #[topic]
    pub attendee: Address,
    pub previous_tier: Tier,
    pub new_tier: Tier,
    pub previous_score: u32,
    pub new_score: u32,
    pub validated_checkins: u32,
    pub excluded_attempts: u32,
    pub audit_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CoOrganizerAssignedEvent {
    #[topic]
    pub event_id: u64,
    pub organizer: Address,
    pub co_organizer: Address,
    pub assigned_by: Address,
    pub assignment_hash: BytesN<32>,
}

#[contract]
pub struct MeritGateContract;

#[contractimpl]
impl MeritGateContract {
    /// Atomic constructor executed at contract deployment (Soroban Protocol 22+).
    pub fn __constructor(
        env: Env,
        admin: Address,
        auditor: Address,
        treasury: Address,
        fee_token: Address,
        fee_per_checkin: i128,
    ) -> Result<(), MeritGateError> {
        if fee_per_checkin < 0 {
            return Err(MeritGateError::InvalidInput);
        }

        let config = ContractConfig {
            admin,
            auditor,
            treasury,
            fee_token,
            fee_per_checkin,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        Ok(())
    }

    /// Manually approves an organizer.
    /// Early-adopter organizers receive 5 free events; standard organizers receive 3 free events.
    pub fn approve_organizer(
        env: Env,
        organizer: Address,
        early_adopter: bool,
    ) -> Result<OrganizerProfile, MeritGateError> {
        let config = Self::read_config(&env);
        config.admin.require_auth();

        let granted = if early_adopter {
            EARLY_ADOPTER_FREE_EVENTS
        } else {
            STANDARD_FREE_EVENTS
        };

        let profile = OrganizerProfile {
            approved: true,
            early_adopter,
            free_events_granted: granted,
            free_events_remaining: granted,
            events_created: 0,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Organizer(organizer.clone()), &profile);

        OrganizerApprovedEvent {
            organizer,
            early_adopter,
            free_events_granted: granted,
        }
        .publish(&env);

        Ok(profile)
    }

    /// Revokes an organizer's approval so they can no longer create events or validate check-ins.
    pub fn revoke_organizer(env: Env, organizer: Address) -> Result<OrganizerProfile, MeritGateError> {
        let config = Self::read_config(&env);
        config.admin.require_auth();

        let mut profile: OrganizerProfile = env
            .storage()
            .persistent()
            .get(&DataKey::Organizer(organizer.clone()))
            .ok_or(MeritGateError::OrganizerNotApproved)?;

        profile.approved = false;
        env.storage()
            .persistent()
            .set(&DataKey::Organizer(organizer.clone()), &profile);

        OrganizerRevokedEvent { organizer }.publish(&env);

        Ok(profile)
    }

    /// Creates an event for a manually approved organizer.
    /// Consumes 1 free event when quota > 0 (0 check-in fee).
    /// When quota == 0, `allow_fee_mode` must be true to activate pay-per-validated-attendee fees.
    pub fn create_event(
        env: Env,
        organizer: Address,
        event_id: u64,
        min_tier: Tier,
        allow_fee_mode: bool,
    ) -> Result<EventRecord, MeritGateError> {
        organizer.require_auth();

        if min_tier == Tier::Restricted {
            return Err(MeritGateError::InvalidInput);
        }

        if env.storage().persistent().has(&DataKey::Event(event_id)) {
            return Err(MeritGateError::EventAlreadyExists);
        }

        let mut profile: OrganizerProfile = env
            .storage()
            .persistent()
            .get(&DataKey::Organizer(organizer.clone()))
            .ok_or(MeritGateError::OrganizerNotApproved)?;

        if !profile.approved {
            return Err(MeritGateError::OrganizerNotApproved);
        }

        let config = Self::read_config(&env);
        let (is_free_event, fee_per_checkin) = if profile.free_events_remaining > 0 {
            profile.free_events_remaining -= 1;
            (true, 0)
        } else {
            if !allow_fee_mode {
                return Err(MeritGateError::FeeModeRequired);
            }
            (false, config.fee_per_checkin)
        };

        profile.events_created += 1;
        env.storage()
            .persistent()
            .set(&DataKey::Organizer(organizer.clone()), &profile);

        let record = EventRecord {
            event_id,
            organizer: organizer.clone(),
            min_tier,
            is_free_event,
            fee_per_checkin,
            validated_checkins: 0,
            excluded_attempts: 0,
            settled_validation_units: 0,
            total_fees_collected: 0,
            created_at: env.ledger().timestamp(),
            closed: false,
            closed_at: 0,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Event(event_id), &record);

        EventCreatedEvent {
            event_id,
            organizer,
            is_free_event,
            fee_per_checkin,
        }
        .publish(&env);

        Ok(record)
    }

    /// Updates an attendee's reputation tier and trust score along with the deterministic AI audit hash.
    /// Callable only by the configured `auditor` or `admin`.
    pub fn update_attendee_tier(
        env: Env,
        caller: Address,
        attendee: Address,
        new_tier: Tier,
        trust_score: u32,
        audit_hash: BytesN<32>,
    ) -> Result<AttendeeRecord, MeritGateError> {
        caller.require_auth();

        let config = Self::read_config(&env);
        if caller != config.auditor && caller != config.admin {
            return Err(MeritGateError::Unauthorized);
        }

        if trust_score > 100 {
            return Err(MeritGateError::InvalidInput);
        }

        let existing: Option<AttendeeRecord> = env
            .storage()
            .persistent()
            .get(&DataKey::Attendee(attendee.clone()));

        let validated_checkins = existing.as_ref().map(|r| r.validated_checkins).unwrap_or(0);
        let excluded_attempts = existing.as_ref().map(|r| r.excluded_attempts).unwrap_or(0);

        let updated = AttendeeRecord {
            tier: new_tier,
            trust_score,
            last_audit_hash: audit_hash.clone(),
            validated_checkins,
            excluded_attempts,
            updated_at: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Attendee(attendee.clone()), &updated);

        TierUpdatedEvent {
            attendee,
            new_tier,
            trust_score,
            audit_hash,
        }
        .publish(&env);

        Ok(updated)
    }

    /// Validates an attendee check-in for an event.
    /// Rejects Restricted attendees and attendees below the event's minimum tier.
    /// Settles `event.fee_per_checkin` to the protocol treasury when the event is in fee-active mode.
    pub fn validate_checkin(
        env: Env,
        organizer: Address,
        event_id: u64,
        attendee: Address,
    ) -> Result<CheckInReceipt, MeritGateError> {
        organizer.require_auth();

        let profile: OrganizerProfile = env
            .storage()
            .persistent()
            .get(&DataKey::Organizer(organizer.clone()))
            .ok_or(MeritGateError::OrganizerNotApproved)?;

        if !profile.approved {
            return Err(MeritGateError::OrganizerNotApproved);
        }

        let mut event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        if event.organizer != organizer {
            return Err(MeritGateError::Unauthorized);
        }

        if event.closed {
            return Err(MeritGateError::EventAlreadyClosed);
        }

        let checkin_key = DataKey::CheckIn(event_id, attendee.clone());
        if env.storage().persistent().has(&checkin_key) {
            return Err(MeritGateError::AlreadyCheckedIn);
        }

        let mut attendee_record = Self::load_or_default_attendee(&env, &attendee);

        if attendee_record.tier == Tier::Restricted {
            return Err(MeritGateError::AttendeeRestricted);
        }

        if attendee_record.tier.rank() < event.min_tier.rank() {
            return Err(MeritGateError::TierBelowThreshold);
        }

        let config = Self::read_config(&env);
        let fee_paid = if !event.is_free_event && event.fee_per_checkin > 0 {
            let token_client = token::Client::new(&env, &config.fee_token);
            token_client.transfer(&organizer, &config.treasury, &event.fee_per_checkin);
            event.fee_per_checkin
        } else {
            0
        };

        let timestamp = env.ledger().timestamp();
        let receipt = CheckInReceipt {
            event_id,
            attendee: attendee.clone(),
            organizer: organizer.clone(),
            tier_at_checkin: attendee_record.tier,
            fee_paid,
            timestamp,
        };

        event.validated_checkins += 1;
        event.total_fees_collected += fee_paid;
        attendee_record.validated_checkins += 1;

        env.storage()
            .persistent()
            .set(&DataKey::Event(event_id), &event);
        env.storage()
            .persistent()
            .set(&DataKey::Attendee(attendee.clone()), &attendee_record);
        env.storage().persistent().set(&checkin_key, &receipt);

        CheckInValidatedEvent {
            event_id,
            attendee,
            tier: attendee_record.tier,
            fee_paid,
        }
        .publish(&env);

        Ok(receipt)
    }

    /// Records a verified on-chain check-in exclusion attempt for an ineligible attendee
    /// (either `Restricted` or below the event's `min_tier`).
    /// Rejects calls for eligible attendees (`InvalidInput`) to prevent false exclusion abuse.
    /// Automatically escalates repeat offenders (`excluded_attempts >= 3`) to `Tier::Restricted`
    /// with a capped trust score (`<= 25`).
    pub fn record_exclusion_attempt(
        env: Env,
        organizer: Address,
        event_id: u64,
        attendee: Address,
    ) -> Result<ExclusionReceipt, MeritGateError> {
        organizer.require_auth();

        let profile: OrganizerProfile = env
            .storage()
            .persistent()
            .get(&DataKey::Organizer(organizer.clone()))
            .ok_or(MeritGateError::OrganizerNotApproved)?;

        if !profile.approved {
            return Err(MeritGateError::OrganizerNotApproved);
        }

        let mut event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        if event.organizer != organizer {
            return Err(MeritGateError::Unauthorized);
        }

        if event.closed {
            return Err(MeritGateError::EventAlreadyClosed);
        }

        let mut attendee_record = Self::load_or_default_attendee(&env, &attendee);
        let tier_at_attempt = attendee_record.tier;

        // Enforce invariant: only genuinely ineligible attendees may be recorded as excluded.
        let is_ineligible =
            tier_at_attempt == Tier::Restricted || tier_at_attempt.rank() < event.min_tier.rank();
        if !is_ineligible {
            return Err(MeritGateError::InvalidInput);
        }

        event.excluded_attempts += 1;
        attendee_record.excluded_attempts += 1;

        let timestamp = env.ledger().timestamp();
        let mut escalated_to_restricted = false;
        if attendee_record.excluded_attempts >= EXCLUSION_ESCALATION_THRESHOLD
            && attendee_record.tier != Tier::Restricted
        {
            attendee_record.tier = Tier::Restricted;
            if attendee_record.trust_score > ESCALATED_TRUST_SCORE_CAP {
                attendee_record.trust_score = ESCALATED_TRUST_SCORE_CAP;
            }
            attendee_record.updated_at = timestamp;
            escalated_to_restricted = true;
        }

        env.storage()
            .persistent()
            .set(&DataKey::Event(event_id), &event);
        env.storage()
            .persistent()
            .set(&DataKey::Attendee(attendee.clone()), &attendee_record);

        CheckInExcludedEvent {
            event_id,
            attendee: attendee.clone(),
            tier_at_attempt,
            total_excluded_attempts: attendee_record.excluded_attempts,
            escalated_to_restricted,
        }
        .publish(&env);

        Ok(ExclusionReceipt {
            event_id,
            attendee,
            organizer,
            tier_at_attempt,
            total_excluded_attempts: attendee_record.excluded_attempts,
            escalated_to_restricted,
            timestamp,
        })
    }

    /// Rehabilitates a `Restricted` attendee back to `Tier::New` (`trust_score = 50`)
    /// after an off-chain AI/human audit review, resetting accumulated exclusion strikes
    /// and anchoring the non-zero 32-byte `audit_hash` on-chain.
    /// Callable only by the configured `auditor` or `admin`.
    pub fn rehabilitate_attendee(
        env: Env,
        caller: Address,
        attendee: Address,
        audit_hash: BytesN<32>,
    ) -> Result<RehabilitationReceipt, MeritGateError> {
        caller.require_auth();

        let config = Self::read_config(&env);
        if caller != config.auditor && caller != config.admin {
            return Err(MeritGateError::Unauthorized);
        }

        if audit_hash == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(MeritGateError::InvalidInput);
        }

        let mut attendee_record = Self::load_or_default_attendee(&env, &attendee);
        if attendee_record.tier != Tier::Restricted {
            return Err(MeritGateError::AttendeeNotRestricted);
        }

        let previous_excluded_attempts = attendee_record.excluded_attempts;
        let timestamp = env.ledger().timestamp();

        attendee_record.tier = Tier::New;
        attendee_record.trust_score = DEFAULT_NEW_TRUST_SCORE;
        attendee_record.excluded_attempts = 0;
        attendee_record.last_audit_hash = audit_hash.clone();
        attendee_record.updated_at = timestamp;

        env.storage()
            .persistent()
            .set(&DataKey::Attendee(attendee.clone()), &attendee_record);

        AttendeeRehabilitatedEvent {
            attendee: attendee.clone(),
            previous_excluded_attempts,
            new_tier: Tier::New,
            new_trust_score: DEFAULT_NEW_TRUST_SCORE,
            audit_hash: audit_hash.clone(),
        }
        .publish(&env);

        Ok(RehabilitationReceipt {
            attendee,
            rehabilitated_by: caller,
            previous_excluded_attempts,
            new_tier: Tier::New,
            new_trust_score: DEFAULT_NEW_TRUST_SCORE,
            audit_hash,
            timestamp,
        })
    }

    /// Formally closes an active event, freezing check-ins and exclusion recording,
    /// anchoring a non-zero 32-byte `closing_hash` on-chain, emitting `EventClosedEvent`,
    /// and returning an immutable `EventClosureReceipt`.
    pub fn close_event(
        env: Env,
        organizer: Address,
        event_id: u64,
        closing_hash: BytesN<32>,
    ) -> Result<EventClosureReceipt, MeritGateError> {
        organizer.require_auth();

        if closing_hash == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(MeritGateError::InvalidInput);
        }

        let mut event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        if event.organizer != organizer {
            return Err(MeritGateError::Unauthorized);
        }

        if event.closed {
            return Err(MeritGateError::EventAlreadyClosed);
        }

        let closed_at = env.ledger().timestamp();
        event.closed = true;
        event.closed_at = closed_at;

        env.storage()
            .persistent()
            .set(&DataKey::Event(event_id), &event);

        EventClosedEvent {
            event_id,
            organizer: organizer.clone(),
            validated_checkins: event.validated_checkins,
            excluded_attempts: event.excluded_attempts,
            fees_collected: event.total_fees_collected,
            closing_hash: closing_hash.clone(),
        }
        .publish(&env);

        Ok(EventClosureReceipt {
            event_id,
            organizer,
            validated_checkins: event.validated_checkins,
            excluded_attempts: event.excluded_attempts,
            fees_collected: event.total_fees_collected,
            closing_hash,
            closed_at,
        })
    }

    /// Settles pay-per-validated-attendee fees for a fee-active (post-free-quota) event
    /// toward the protocol treasury via the configured Stellar Asset Contract (`fee_token`).
    /// Prevents duplicate settlement per `(event_id, settlement_id)`, rejects free-quota events
    /// (`NoPendingFees`), closed events (`EventAlreadyClosed`), and zero units (`InvalidInput`).
    pub fn settle_validation_fee(
        env: Env,
        organizer: Address,
        event_id: u64,
        settlement_id: u64,
        validated_units: u32,
    ) -> Result<FeeSettlementReceipt, MeritGateError> {
        organizer.require_auth();

        if validated_units == 0 {
            return Err(MeritGateError::InvalidInput);
        }

        let profile: OrganizerProfile = env
            .storage()
            .persistent()
            .get(&DataKey::Organizer(organizer.clone()))
            .ok_or(MeritGateError::OrganizerNotApproved)?;

        if !profile.approved {
            return Err(MeritGateError::OrganizerNotApproved);
        }

        let mut event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        if event.organizer != organizer {
            return Err(MeritGateError::Unauthorized);
        }

        if event.closed {
            return Err(MeritGateError::EventAlreadyClosed);
        }

        if event.is_free_event || event.fee_per_checkin <= 0 {
            return Err(MeritGateError::NoPendingFees);
        }

        let settlement_key = DataKey::FeeSettlement(event_id, settlement_id);
        if env.storage().persistent().has(&settlement_key) {
            return Err(MeritGateError::AlreadySettled);
        }

        let amount_paid = (validated_units as i128)
            .checked_mul(event.fee_per_checkin)
            .ok_or(MeritGateError::InvalidInput)?;

        let config = Self::read_config(&env);
        let token_client = token::Client::new(&env, &config.fee_token);
        token_client.transfer(&organizer, &config.treasury, &amount_paid);

        let timestamp = env.ledger().timestamp();
        event.settled_validation_units += validated_units;
        event.total_fees_collected += amount_paid;

        let receipt = FeeSettlementReceipt {
            event_id,
            settlement_id,
            organizer: organizer.clone(),
            treasury: config.treasury.clone(),
            validated_units,
            amount_paid,
            timestamp,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Event(event_id), &event);
        env.storage().persistent().set(&settlement_key, &receipt);

        ValidationFeeSettledEvent {
            event_id,
            settlement_id,
            organizer,
            treasury: config.treasury,
            validated_units,
            amount_paid,
        }
        .publish(&env);

        Ok(receipt)
    }

    /// Deterministically evaluates and transitions an attendee's reputation tier (`New`, `Silver`,
    /// `Gold`, or `Restricted`) from stored on-chain state (`trust_score`, `validated_checkins`,
    /// `excluded_attempts`) blended with an audited `review_score` (`0..=100`).
    /// Rejects unauthorized callers, zero `audit_hash`, `review_score > 100`, and `Restricted`
    /// attendees (who must pass `rehabilitate_attendee` first).
    pub fn evaluate_reputation_tier(
        env: Env,
        caller: Address,
        attendee: Address,
        review_score: u32,
        audit_hash: BytesN<32>,
    ) -> Result<ReputationEvaluationReceipt, MeritGateError> {
        caller.require_auth();

        let config = Self::read_config(&env);
        if caller != config.auditor && caller != config.admin {
            return Err(MeritGateError::Unauthorized);
        }

        if review_score > 100 || audit_hash == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(MeritGateError::InvalidInput);
        }

        let mut attendee_record = Self::load_or_default_attendee(&env, &attendee);
        if attendee_record.tier == Tier::Restricted {
            return Err(MeritGateError::AttendeeRestricted);
        }

        let previous_tier = attendee_record.tier;
        let previous_score = attendee_record.trust_score;

        let blended = (previous_score + review_score) / 2;
        let checkin_bonus = attendee_record.validated_checkins.saturating_mul(3).min(15);
        let strike_penalty = attendee_record.excluded_attempts.saturating_mul(15).min(45);
        let new_score = blended
            .saturating_add(checkin_bonus)
            .saturating_sub(strike_penalty)
            .clamp(5, 99);

        let new_tier = if attendee_record.excluded_attempts >= EXCLUSION_ESCALATION_THRESHOLD
            || new_score < 35
        {
            Tier::Restricted
        } else if new_score >= 85
            && attendee_record.validated_checkins >= 2
            && attendee_record.excluded_attempts == 0
        {
            Tier::Gold
        } else if new_score >= 65 && attendee_record.validated_checkins >= 1 {
            Tier::Silver
        } else {
            Tier::New
        };

        let timestamp = env.ledger().timestamp();
        attendee_record.tier = new_tier;
        attendee_record.trust_score = new_score;
        attendee_record.last_audit_hash = audit_hash.clone();
        attendee_record.updated_at = timestamp;

        let receipt = ReputationEvaluationReceipt {
            attendee: attendee.clone(),
            evaluated_by: caller,
            previous_tier,
            new_tier,
            previous_score,
            new_score,
            validated_checkins: attendee_record.validated_checkins,
            excluded_attempts: attendee_record.excluded_attempts,
            audit_hash: audit_hash.clone(),
            timestamp,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Attendee(attendee.clone()), &attendee_record);
        env.storage()
            .persistent()
            .set(&DataKey::ReputationEval(attendee.clone()), &receipt);

        ReputationTierEvaluatedEvent {
            attendee,
            previous_tier,
            new_tier,
            previous_score,
            new_score,
            validated_checkins: attendee_record.validated_checkins,
            excluded_attempts: attendee_record.excluded_attempts,
            audit_hash,
        }
        .publish(&env);

        Ok(receipt)
    }

    /// Assigns a delegated co-organizer to an open event with an auditable assignment hash.
    /// Callable by the platform `admin` or the event's primary `organizer`.
    pub fn assign_event_co_organizer(
        env: Env,
        caller: Address,
        event_id: u64,
        co_organizer: Address,
        assignment_hash: BytesN<32>,
    ) -> Result<CoOrganizerAssignmentReceipt, MeritGateError> {
        caller.require_auth();

        let event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        let config = Self::read_config(&env);
        if caller != config.admin && caller != event.organizer {
            return Err(MeritGateError::Unauthorized);
        }

        if event.closed {
            return Err(MeritGateError::EventAlreadyClosed);
        }

        if co_organizer == event.organizer
            || assignment_hash == BytesN::from_array(&env, &[0u8; 32])
        {
            return Err(MeritGateError::InvalidInput);
        }

        let key = DataKey::EventCoOrganizer(event_id, co_organizer.clone());
        if env.storage().persistent().has(&key) {
            return Err(MeritGateError::AlreadyAssigned);
        }

        let receipt = CoOrganizerAssignmentReceipt {
            event_id,
            organizer: event.organizer.clone(),
            co_organizer: co_organizer.clone(),
            assigned_by: caller.clone(),
            assignment_hash: assignment_hash.clone(),
            assigned_at: env.ledger().timestamp(),
        };

        env.storage().persistent().set(&key, &receipt);

        CoOrganizerAssignedEvent {
            event_id,
            organizer: event.organizer,
            co_organizer,
            assigned_by: caller,
            assignment_hash,
        }
        .publish(&env);

        Ok(receipt)
    }

    /// Updates the micro-fee per validated check-in for newly created fee-active events.
    pub fn set_fee_per_checkin(env: Env, new_fee: i128) -> Result<(), MeritGateError> {
        let mut config = Self::read_config(&env);
        config.admin.require_auth();

        if new_fee < 0 {
            return Err(MeritGateError::InvalidInput);
        }

        config.fee_per_checkin = new_fee;
        env.storage().instance().set(&DataKey::Config, &config);
        Ok(())
    }

    /// Rotates the authorized AI auditor address.
    pub fn set_auditor(env: Env, new_auditor: Address) -> Result<(), MeritGateError> {
        let mut config = Self::read_config(&env);
        config.admin.require_auth();

        config.auditor = new_auditor;
        env.storage().instance().set(&DataKey::Config, &config);
        Ok(())
    }

    /// Read-only eligibility check for UI and off-chain pre-validation.
    pub fn check_eligibility(env: Env, event_id: u64, attendee: Address) -> Result<bool, MeritGateError> {
        let event: EventRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Event(event_id))
            .ok_or(MeritGateError::EventNotFound)?;

        if event.closed {
            return Ok(false);
        }

        let attendee_record = Self::load_or_default_attendee(&env, &attendee);
        if attendee_record.tier == Tier::Restricted {
            return Ok(false);
        }
        Ok(attendee_record.tier.rank() >= event.min_tier.rank())
    }

    pub fn get_config(env: Env) -> ContractConfig {
        Self::read_config(&env)
    }

    pub fn get_organizer(env: Env, organizer: Address) -> Option<OrganizerProfile> {
        env.storage().persistent().get(&DataKey::Organizer(organizer))
    }

    pub fn get_event(env: Env, event_id: u64) -> Option<EventRecord> {
        env.storage().persistent().get(&DataKey::Event(event_id))
    }

    pub fn get_attendee(env: Env, attendee: Address) -> AttendeeRecord {
        Self::load_or_default_attendee(&env, &attendee)
    }

    pub fn get_checkin(env: Env, event_id: u64, attendee: Address) -> Option<CheckInReceipt> {
        env.storage()
            .persistent()
            .get(&DataKey::CheckIn(event_id, attendee))
    }

    pub fn get_event_co_organizer(
        env: Env,
        event_id: u64,
        co_organizer: Address,
    ) -> Option<CoOrganizerAssignmentReceipt> {
        env.storage()
            .persistent()
            .get(&DataKey::EventCoOrganizer(event_id, co_organizer))
    }

    fn read_config(env: &Env) -> ContractConfig {
        env.storage()
            .instance()
            .get(&DataKey::Config)
            .expect("MeritGate contract not initialized")
    }

    fn load_or_default_attendee(env: &Env, attendee: &Address) -> AttendeeRecord {
        env.storage()
            .persistent()
            .get(&DataKey::Attendee(attendee.clone()))
            .unwrap_or(AttendeeRecord {
                tier: Tier::New,
                trust_score: DEFAULT_NEW_TRUST_SCORE,
                last_audit_hash: BytesN::from_array(env, &[0u8; 32]),
                validated_checkins: 0,
                excluded_attempts: 0,
                updated_at: 0,
            })
    }
}

#[cfg(test)]
mod test;
