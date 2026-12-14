#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events as _},
    token::{Client as TokenClient, StellarAssetClient},
    Address, BytesN, Env,
};

fn setup_test(fee_per_checkin: i128) -> (Env, Address, Address, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let auditor = Address::generate(&env);
    let treasury = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();

    let contract_id = env.register(
        MeritGateContract,
        (
            admin.clone(),
            auditor.clone(),
            treasury.clone(),
            token_id.clone(),
            fee_per_checkin,
        ),
    );

    (env, admin, auditor, treasury, token_id, contract_id)
}

#[test]
fn test_manual_organizer_approval_early_adopter_vs_standard_quota() {
    let (env, _admin, _auditor, _treasury, _token_id, contract_id) = setup_test(500_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let early_org = Address::generate(&env);
    let standard_org = Address::generate(&env);

    let early_profile = client.approve_organizer(&early_org, &true);
    assert!(early_profile.approved);
    assert!(early_profile.early_adopter);
    assert_eq!(early_profile.free_events_granted, 5);
    assert_eq!(early_profile.free_events_remaining, 5);

    let std_profile = client.approve_organizer(&standard_org, &false);
    assert!(std_profile.approved);
    assert!(!std_profile.early_adopter);
    assert_eq!(std_profile.free_events_granted, 3);
    assert_eq!(std_profile.free_events_remaining, 3);
}

#[test]
fn test_event_creation_consumes_free_quota_then_requires_fee_mode() {
    let fee: i128 = 250_000;
    let (env, _admin, _auditor, _treasury, _token_id, contract_id) = setup_test(fee);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    client.approve_organizer(&org, &false); // 3 free events

    for event_id in 1..=3u64 {
        let evt = client.create_event(&org, &event_id, &Tier::New, &false);
        assert!(evt.is_free_event);
        assert_eq!(evt.fee_per_checkin, 0);
    }

    let profile = client.get_organizer(&org).unwrap();
    assert_eq!(profile.free_events_remaining, 0);
    assert_eq!(profile.events_created, 3);

    // Event 4 without allow_fee_mode must fail with FeeModeRequired
    let res = client.try_create_event(&org, &4, &Tier::New, &false);
    assert_eq!(res, Err(Ok(MeritGateError::FeeModeRequired)));

    // Event 4 with allow_fee_mode == true succeeds in fee-active mode
    let paid_evt = client.create_event(&org, &4, &Tier::Silver, &true);
    assert!(!paid_evt.is_free_event);
    assert_eq!(paid_evt.fee_per_checkin, fee);
}

#[test]
fn test_tier_updates_with_audit_hash_and_checkin_gating() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    client.approve_organizer(&org, &true); // 5 free events
    client.create_event(&org, &101, &Tier::Silver, &false);

    let restricted_user = Address::generate(&env);
    let new_user = Address::generate(&env);
    let silver_user = Address::generate(&env);
    let gold_user = Address::generate(&env);

    let hash_restricted = BytesN::from_array(&env, &[0x11; 32]);
    let hash_silver = BytesN::from_array(&env, &[0x22; 32]);
    let hash_gold = BytesN::from_array(&env, &[0x33; 32]);

    let rec_r = client.update_attendee_tier(
        &auditor,
        &restricted_user,
        &Tier::Restricted,
        &18,
        &hash_restricted,
    );
    assert_eq!(rec_r.tier, Tier::Restricted);
    assert_eq!(rec_r.last_audit_hash, hash_restricted);

    client.update_attendee_tier(&auditor, &silver_user, &Tier::Silver, &76, &hash_silver);
    client.update_attendee_tier(&auditor, &gold_user, &Tier::Gold, &94, &hash_gold);

    // Restricted attendee is rejected
    assert!(!client.check_eligibility(&101, &restricted_user));
    let res_restricted = client.try_validate_checkin(&org, &101, &restricted_user);
    assert_eq!(res_restricted, Err(Ok(MeritGateError::AttendeeRestricted)));

    // Default New attendee is below Silver threshold -> rejected
    assert!(!client.check_eligibility(&101, &new_user));
    let res_new = client.try_validate_checkin(&org, &101, &new_user);
    assert_eq!(res_new, Err(Ok(MeritGateError::TierBelowThreshold)));

    // Silver and Gold attendees pass with 0 fee (free event)
    assert!(client.check_eligibility(&101, &silver_user));
    let receipt_s = client.validate_checkin(&org, &101, &silver_user);
    assert_eq!(receipt_s.fee_paid, 0);
    assert_eq!(receipt_s.tier_at_checkin, Tier::Silver);

    let receipt_g = client.validate_checkin(&org, &101, &gold_user);
    assert_eq!(receipt_g.fee_paid, 0);
    assert_eq!(receipt_g.tier_at_checkin, Tier::Gold);

    // Duplicate check-in is rejected
    let dup = client.try_validate_checkin(&org, &101, &gold_user);
    assert_eq!(dup, Err(Ok(MeritGateError::AlreadyCheckedIn)));
}

#[test]
fn test_fee_settlement_after_free_quota_exhaustion() {
    let fee: i128 = 500_000;
    let (env, _admin, auditor, treasury, token_id, contract_id) = setup_test(fee);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    client.approve_organizer(&org, &false); // 3 free events

    let sac_admin = StellarAssetClient::new(&env, &token_id);
    sac_admin.mint(&org, &2_000_000);
    let token_client = TokenClient::new(&env, &token_id);

    client.create_event(&org, &1, &Tier::New, &false);
    client.create_event(&org, &2, &Tier::New, &false);
    client.create_event(&org, &3, &Tier::New, &false);

    let paid_evt = client.create_event(&org, &4, &Tier::New, &true);
    assert!(!paid_evt.is_free_event);
    assert_eq!(paid_evt.fee_per_checkin, fee);

    let attendee_a = Address::generate(&env);
    let attendee_b = Address::generate(&env);
    client.update_attendee_tier(
        &auditor,
        &attendee_a,
        &Tier::Gold,
        &92,
        &BytesN::from_array(&env, &[0xAA; 32]),
    );

    let r1 = client.validate_checkin(&org, &4, &attendee_a);
    let r2 = client.validate_checkin(&org, &4, &attendee_b);

    assert_eq!(r1.fee_paid, fee);
    assert_eq!(r2.fee_paid, fee);
    assert_eq!(token_client.balance(&treasury), fee * 2);
    assert_eq!(token_client.balance(&org), 2_000_000 - fee * 2);

    let evt_state = client.get_event(&4).unwrap();
    assert_eq!(evt_state.validated_checkins, 2);
    assert_eq!(evt_state.total_fees_collected, fee * 2);
}

#[test]
fn test_unauthorized_tier_update_and_unapproved_organizer_rejected() {
    let (env, _admin, _auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let random_caller = Address::generate(&env);
    let attendee = Address::generate(&env);

    let unauth = client.try_update_attendee_tier(
        &random_caller,
        &attendee,
        &Tier::Gold,
        &95,
        &BytesN::from_array(&env, &[0x55; 32]),
    );
    assert_eq!(unauth, Err(Ok(MeritGateError::Unauthorized)));

    let unapproved_evt = client.try_create_event(&random_caller, &999, &Tier::New, &false);
    assert_eq!(unapproved_evt, Err(Ok(MeritGateError::OrganizerNotApproved)));
}

#[test]
fn test_revoked_organizer_and_cross_organizer_hijack_blocked() {
    let (env, _admin, _auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org_a = Address::generate(&env);
    let org_b = Address::generate(&env);
    let attendee = Address::generate(&env);

    client.approve_organizer(&org_a, &true);
    client.approve_organizer(&org_b, &false);
    client.create_event(&org_a, &500, &Tier::New, &false);

    // Organizer B cannot validate check-ins for Organizer A's event
    let hijack = client.try_validate_checkin(&org_b, &500, &attendee);
    assert_eq!(hijack, Err(Ok(MeritGateError::Unauthorized)));

    // Once Organizer A is revoked, they cannot create new events or validate check-ins
    let revoked = client.revoke_organizer(&org_a);
    assert!(!revoked.approved);

    let create_after_revoke = client.try_create_event(&org_a, &501, &Tier::New, &false);
    assert_eq!(
        create_after_revoke,
        Err(Ok(MeritGateError::OrganizerNotApproved))
    );

    let checkin_after_revoke = client.try_validate_checkin(&org_a, &500, &attendee);
    assert_eq!(
        checkin_after_revoke,
        Err(Ok(MeritGateError::OrganizerNotApproved))
    );
}

#[test]
fn test_input_validation_and_duplicate_event_id_rejected() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let attendee = Address::generate(&env);
    client.approve_organizer(&org, &true);

    // Cannot create event with Restricted as min_tier
    let bad_tier = client.try_create_event(&org, &700, &Tier::Restricted, &false);
    assert_eq!(bad_tier, Err(Ok(MeritGateError::InvalidInput)));

    // Duplicate event ID rejected
    client.create_event(&org, &701, &Tier::New, &false);
    let dup_evt = client.try_create_event(&org, &701, &Tier::New, &false);
    assert_eq!(dup_evt, Err(Ok(MeritGateError::EventAlreadyExists)));

    // Trust score > 100 rejected
    let bad_score = client.try_update_attendee_tier(
        &auditor,
        &attendee,
        &Tier::Gold,
        &101,
        &BytesN::from_array(&env, &[0x77; 32]),
    );
    assert_eq!(bad_score, Err(Ok(MeritGateError::InvalidInput)));

    // Negative fee rejected
    let bad_fee = client.try_set_fee_per_checkin(&-1);
    assert_eq!(bad_fee, Err(Ok(MeritGateError::InvalidInput)));
}

#[test]
fn test_auditor_rotation_and_fee_update_isolation() {
    let (env, _admin, old_auditor, _treasury, _token_id, contract_id) = setup_test(200_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let new_auditor = Address::generate(&env);
    let attendee = Address::generate(&env);
    client.set_auditor(&new_auditor);

    // Old auditor can no longer update tiers
    let old_call = client.try_update_attendee_tier(
        &old_auditor,
        &attendee,
        &Tier::Gold,
        &90,
        &BytesN::from_array(&env, &[0x88; 32]),
    );
    assert_eq!(old_call, Err(Ok(MeritGateError::Unauthorized)));

    // New auditor succeeds
    let ok_call = client.update_attendee_tier(
        &new_auditor,
        &attendee,
        &Tier::Gold,
        &90,
        &BytesN::from_array(&env, &[0x88; 32]),
    );
    assert_eq!(ok_call.tier, Tier::Gold);

    // Fee update applies only to newly created fee-active events
    let org = Address::generate(&env);
    client.approve_organizer(&org, &false); // 3 free
    client.create_event(&org, &1, &Tier::New, &false);
    client.create_event(&org, &2, &Tier::New, &false);
    client.create_event(&org, &3, &Tier::New, &false);
    let evt_old_fee = client.create_event(&org, &4, &Tier::New, &true);
    assert_eq!(evt_old_fee.fee_per_checkin, 200_000);

    client.set_fee_per_checkin(&350_000);
    let evt_new_fee = client.create_event(&org, &5, &Tier::New, &true);
    assert_eq!(evt_new_fee.fee_per_checkin, 350_000);
    assert_eq!(client.get_event(&4).unwrap().fee_per_checkin, 200_000);
}

#[test]
fn test_record_exclusion_attempt_and_three_strike_escalation() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let other_org = Address::generate(&env);
    client.approve_organizer(&org, &true);
    client.approve_organizer(&other_org, &false);

    // Event requires Silver+
    client.create_event(&org, &801, &Tier::Silver, &false);

    let eligible_gold = Address::generate(&env);
    let repeat_new_user = Address::generate(&env);
    client.update_attendee_tier(
        &auditor,
        &eligible_gold,
        &Tier::Gold,
        &93,
        &BytesN::from_array(&env, &[0xCC; 32]),
    );

    // Eligible attendee cannot be falsely recorded as excluded
    let false_excl = client.try_record_exclusion_attempt(&org, &801, &eligible_gold);
    assert_eq!(false_excl, Err(Ok(MeritGateError::InvalidInput)));

    // Cross-organizer hijack blocked
    let hijack = client.try_record_exclusion_attempt(&other_org, &801, &repeat_new_user);
    assert_eq!(hijack, Err(Ok(MeritGateError::Unauthorized)));

    // Strike 1 & 2: recorded without escalation yet
    let s1 = client.record_exclusion_attempt(&org, &801, &repeat_new_user);
    assert_eq!(s1.tier_at_attempt, Tier::New);
    assert_eq!(s1.total_excluded_attempts, 1);
    assert!(!s1.escalated_to_restricted);

    let s2 = client.record_exclusion_attempt(&org, &801, &repeat_new_user);
    assert_eq!(s2.total_excluded_attempts, 2);
    assert!(!s2.escalated_to_restricted);
    assert_eq!(client.get_attendee(&repeat_new_user).tier, Tier::New);

    // Strike 3: auto-escalates to Restricted with trust_score capped <= 25
    let s3 = client.record_exclusion_attempt(&org, &801, &repeat_new_user);
    assert_eq!(s3.total_excluded_attempts, 3);
    assert!(s3.escalated_to_restricted);

    let updated_attendee = client.get_attendee(&repeat_new_user);
    assert_eq!(updated_attendee.tier, Tier::Restricted);
    assert!(updated_attendee.trust_score <= ESCALATED_TRUST_SCORE_CAP);

    let evt = client.get_event(&801).unwrap();
    assert_eq!(evt.excluded_attempts, 3);
}

#[test]
fn test_rehabilitate_attendee_resets_strikes_and_restores_eligibility() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let random_caller = Address::generate(&env);
    let attendee = Address::generate(&env);

    client.approve_organizer(&org, &true);
    client.create_event(&org, &901, &Tier::Silver, &false);
    client.create_event(&org, &902, &Tier::New, &false);

    // Trigger 3 strikes to escalate attendee to Restricted
    client.record_exclusion_attempt(&org, &901, &attendee);
    client.record_exclusion_attempt(&org, &901, &attendee);
    let strike3 = client.record_exclusion_attempt(&org, &901, &attendee);
    assert!(strike3.escalated_to_restricted);
    assert!(!client.check_eligibility(&902, &attendee));

    let valid_hash = BytesN::from_array(&env, &[0xAB; 32]);
    let zero_hash = BytesN::from_array(&env, &[0x00; 32]);

    // Unauthorized caller rejected
    let unauth = client.try_rehabilitate_attendee(&random_caller, &attendee, &valid_hash);
    assert_eq!(unauth, Err(Ok(MeritGateError::Unauthorized)));

    // Zero audit hash rejected
    let bad_hash = client.try_rehabilitate_attendee(&auditor, &attendee, &zero_hash);
    assert_eq!(bad_hash, Err(Ok(MeritGateError::InvalidInput)));

    // Rehabilitate Restricted attendee -> Tier::New, trust_score = 50, strikes = 0
    let receipt = client.rehabilitate_attendee(&auditor, &attendee, &valid_hash);
    assert_eq!(receipt.previous_excluded_attempts, 3);
    assert_eq!(receipt.new_tier, Tier::New);
    assert_eq!(receipt.new_trust_score, DEFAULT_NEW_TRUST_SCORE);
    assert_eq!(receipt.audit_hash, valid_hash);

    let restored = client.get_attendee(&attendee);
    assert_eq!(restored.tier, Tier::New);
    assert_eq!(restored.trust_score, DEFAULT_NEW_TRUST_SCORE);
    assert_eq!(restored.excluded_attempts, 0);
    assert_eq!(restored.last_audit_hash, valid_hash);

    // Cannot rehabilitate again while already in Tier::New
    let not_restricted = client.try_rehabilitate_attendee(&auditor, &attendee, &valid_hash);
    assert_eq!(not_restricted, Err(Ok(MeritGateError::AttendeeNotRestricted)));

    // Attendee is now eligible again for New-gated event 902
    assert!(client.check_eligibility(&902, &attendee));
    let checkin = client.validate_checkin(&org, &902, &attendee);
    assert_eq!(checkin.tier_at_checkin, Tier::New);
}

#[test]
fn test_close_event_blocks_checkin_and_emits_receipt() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let other_org = Address::generate(&env);
    let silver_attendee = Address::generate(&env);
    let new_attendee = Address::generate(&env);
    let late_silver_attendee = Address::generate(&env);

    client.approve_organizer(&org, &true);
    client.approve_organizer(&other_org, &false);
    client.create_event(&org, &1001, &Tier::Silver, &false);

    client.update_attendee_tier(
        &auditor,
        &silver_attendee,
        &Tier::Silver,
        &80,
        &BytesN::from_array(&env, &[0x21; 32]),
    );
    client.update_attendee_tier(
        &auditor,
        &late_silver_attendee,
        &Tier::Silver,
        &82,
        &BytesN::from_array(&env, &[0x22; 32]),
    );

    // Record 1 validated check-in and 1 excluded attempt before closing
    client.validate_checkin(&org, &1001, &silver_attendee);
    client.record_exclusion_attempt(&org, &1001, &new_attendee);

    let zero_hash = BytesN::from_array(&env, &[0x00; 32]);
    let closing_hash = BytesN::from_array(&env, &[0xFE; 32]);

    // Zero closing hash rejected
    let bad_hash = client.try_close_event(&org, &1001, &zero_hash);
    assert_eq!(bad_hash, Err(Ok(MeritGateError::InvalidInput)));

    // Non-owner organizer rejected
    let hijack = client.try_close_event(&other_org, &1001, &closing_hash);
    assert_eq!(hijack, Err(Ok(MeritGateError::Unauthorized)));

    // Owner closes the event cleanly
    let receipt = client.close_event(&org, &1001, &closing_hash);
    assert_eq!(receipt.event_id, 1001);
    assert_eq!(receipt.organizer, org);
    assert_eq!(receipt.validated_checkins, 1);
    assert_eq!(receipt.excluded_attempts, 1);
    assert_eq!(receipt.fees_collected, 0);
    assert_eq!(receipt.closing_hash, closing_hash);

    let evt_state = client.get_event(&1001).unwrap();
    assert!(evt_state.closed);

    // Duplicate closure rejected
    let dup_close = client.try_close_event(&org, &1001, &closing_hash);
    assert_eq!(dup_close, Err(Ok(MeritGateError::EventAlreadyClosed)));

    // Subsequent check-ins and exclusion recordings rejected after closure
    assert!(!client.check_eligibility(&1001, &late_silver_attendee));
    let late_checkin = client.try_validate_checkin(&org, &1001, &late_silver_attendee);
    assert_eq!(late_checkin, Err(Ok(MeritGateError::EventAlreadyClosed)));

    let late_excl = client.try_record_exclusion_attempt(&org, &1001, &new_attendee);
    assert_eq!(late_excl, Err(Ok(MeritGateError::EventAlreadyClosed)));
}

#[test]
fn test_settle_validation_fee_post_quota_and_guards() {
    let fee: i128 = 500_000;
    let (env, _admin, _auditor, treasury, token_id, contract_id) = setup_test(fee);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let other_org = Address::generate(&env);
    client.approve_organizer(&org, &false); // 3 free events
    client.approve_organizer(&other_org, &false);

    let sac_admin = StellarAssetClient::new(&env, &token_id);
    sac_admin.mint(&org, &5_000_000);
    let token_client = TokenClient::new(&env, &token_id);

    // Exhaust 3 free events
    client.create_event(&org, &1, &Tier::New, &false);
    client.create_event(&org, &2, &Tier::New, &false);
    client.create_event(&org, &3, &Tier::New, &false);

    // Free event #1 has no active fee to settle
    let free_err = client.try_settle_validation_fee(&org, &1, &10, &2);
    assert_eq!(free_err, Err(Ok(MeritGateError::NoPendingFees)));

    // Create fee-active event #4 after free quota exhaustion
    client.create_event(&org, &4, &Tier::New, &true);

    // Zero units rejected
    let zero_err = client.try_settle_validation_fee(&org, &4, &1, &0);
    assert_eq!(zero_err, Err(Ok(MeritGateError::InvalidInput)));

    // Unauthorized organizer rejected
    let unauth = client.try_settle_validation_fee(&other_org, &4, &1, &2);
    assert_eq!(unauth, Err(Ok(MeritGateError::Unauthorized)));

    // Settle 3 validation units (3 * 500_000 = 1_500_000 stroops)
    let receipt = client.settle_validation_fee(&org, &4, &1, &3);
    assert_eq!(receipt.event_id, 4);
    assert_eq!(receipt.settlement_id, 1);
    assert_eq!(receipt.validated_units, 3);
    assert_eq!(receipt.amount_paid, 1_500_000);
    assert_eq!(receipt.treasury, treasury);
    assert_eq!(token_client.balance(&treasury), 1_500_000);
    assert_eq!(token_client.balance(&org), 3_500_000);

    let evt_state = client.get_event(&4).unwrap();
    assert_eq!(evt_state.settled_validation_units, 3);
    assert_eq!(evt_state.total_fees_collected, 1_500_000);

    // Duplicate settlement_id rejected
    let dup = client.try_settle_validation_fee(&org, &4, &1, &1);
    assert_eq!(dup, Err(Ok(MeritGateError::AlreadySettled)));

    // Closing event blocks any further fee settlement
    client.close_event(&org, &4, &BytesN::from_array(&env, &[0xDD; 32]));
    let closed_err = client.try_settle_validation_fee(&org, &4, &2, &1);
    assert_eq!(closed_err, Err(Ok(MeritGateError::EventAlreadyClosed)));
}

#[test]
fn test_evaluate_reputation_tier_promotions_demotions_and_guards() {
    let (env, _admin, auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let random_caller = Address::generate(&env);
    let attendee = Address::generate(&env);
    let restricted_user = Address::generate(&env);

    client.approve_organizer(&org, &true);
    client.create_event(&org, &2001, &Tier::New, &false);
    client.create_event(&org, &2002, &Tier::New, &false);
    client.create_event(&org, &2003, &Tier::Gold, &false);

    let hash1 = BytesN::from_array(&env, &[0xA1; 32]);
    let hash2 = BytesN::from_array(&env, &[0xA2; 32]);
    let hash3 = BytesN::from_array(&env, &[0xA3; 32]);
    let zero_hash = BytesN::from_array(&env, &[0x00; 32]);

    // Guards: unauthorized caller, zero hash, score > 100
    assert_eq!(
        client.try_evaluate_reputation_tier(&random_caller, &attendee, &90, &hash1),
        Err(Ok(MeritGateError::Unauthorized))
    );
    assert_eq!(
        client.try_evaluate_reputation_tier(&auditor, &attendee, &90, &zero_hash),
        Err(Ok(MeritGateError::InvalidInput))
    );
    assert_eq!(
        client.try_evaluate_reputation_tier(&auditor, &attendee, &101, &hash1),
        Err(Ok(MeritGateError::InvalidInput))
    );

    // Restricted attendee cannot be evaluated until rehabilitated
    client.update_attendee_tier(&auditor, &restricted_user, &Tier::Restricted, &15, &hash1);
    assert_eq!(
        client.try_evaluate_reputation_tier(&auditor, &restricted_user, &95, &hash2),
        Err(Ok(MeritGateError::AttendeeRestricted))
    );

    // 1st validated check-in + review_score 90 => (50+90)/2 + 3 = 73 => promotes New -> Silver
    client.validate_checkin(&org, &2001, &attendee);
    let eval1 = client.evaluate_reputation_tier(&auditor, &attendee, &90, &hash1);
    assert_eq!(eval1.previous_tier, Tier::New);
    assert_eq!(eval1.new_tier, Tier::Silver);
    assert_eq!(eval1.new_score, 73);
    assert_eq!(eval1.validated_checkins, 1);

    // 2nd validated check-in + review_score 96 => (73+96)/2 + 6 = 90 => promotes Silver -> Gold
    client.validate_checkin(&org, &2002, &attendee);
    let eval2 = client.evaluate_reputation_tier(&auditor, &attendee, &96, &hash2);
    assert_eq!(eval2.previous_tier, Tier::Silver);
    assert_eq!(eval2.new_tier, Tier::Gold);
    assert_eq!(eval2.new_score, 90);
    assert_eq!(eval2.validated_checkins, 2);

    // Demotion on low review_score (10): (90+10)/2 + 6 = 56 => downgrades Gold -> New
    let eval3 = client.evaluate_reputation_tier(&auditor, &attendee, &10, &hash3);
    assert_eq!(eval3.previous_tier, Tier::Gold);
    assert_eq!(eval3.new_tier, Tier::New);
    assert_eq!(eval3.new_score, 56);
    assert_eq!(client.get_attendee(&attendee).tier, Tier::New);
}

#[test]
fn test_assign_event_co_organizer_and_guards() {
    let (env, admin, _auditor, _treasury, _token_id, contract_id) = setup_test(100_000);
    let client = MeritGateContractClient::new(&env, &contract_id);

    let org = Address::generate(&env);
    let co_org_1 = Address::generate(&env);
    let co_org_2 = Address::generate(&env);
    let co_org_3 = Address::generate(&env);
    let stranger = Address::generate(&env);

    client.approve_organizer(&org, &true);
    client.create_event(&org, &3001, &Tier::New, &false);

    let hash_1 = BytesN::from_array(&env, &[0xC1; 32]);
    let hash_2 = BytesN::from_array(&env, &[0xC2; 32]);
    let hash_3 = BytesN::from_array(&env, &[0xC3; 32]);
    let zero_hash = BytesN::from_array(&env, &[0x00; 32]);

    // Non-existent event rejected
    assert_eq!(
        client.try_assign_event_co_organizer(&org, &9999, &co_org_1, &hash_1),
        Err(Ok(MeritGateError::EventNotFound))
    );

    // Unauthorized caller rejected
    assert_eq!(
        client.try_assign_event_co_organizer(&stranger, &3001, &co_org_1, &hash_1),
        Err(Ok(MeritGateError::Unauthorized))
    );

    // Invalid inputs: self-assignment as co-organizer or zero assignment hash
    assert_eq!(
        client.try_assign_event_co_organizer(&org, &3001, &org, &hash_1),
        Err(Ok(MeritGateError::InvalidInput))
    );
    assert_eq!(
        client.try_assign_event_co_organizer(&org, &3001, &co_org_1, &zero_hash),
        Err(Ok(MeritGateError::InvalidInput))
    );

    // Primary organizer assigns co_org_1 on open event
    let receipt = client.assign_event_co_organizer(&org, &3001, &co_org_1, &hash_1);
    assert_eq!(env.events().all().events().len(), 1);
    assert_eq!(receipt.event_id, 3001);
    assert_eq!(receipt.organizer, org);
    assert_eq!(receipt.co_organizer, co_org_1);
    assert_eq!(receipt.assigned_by, org);
    assert_eq!(receipt.assignment_hash, hash_1);

    // Verify persisted state
    let stored = client.get_event_co_organizer(&3001, &co_org_1).unwrap();
    assert_eq!(stored, receipt);

    // Duplicate assignment rejected
    assert_eq!(
        client.try_assign_event_co_organizer(&org, &3001, &co_org_1, &hash_2),
        Err(Ok(MeritGateError::AlreadyAssigned))
    );

    // Platform admin can also assign a co-organizer on an open event
    let admin_receipt = client.assign_event_co_organizer(&admin, &3001, &co_org_2, &hash_2);
    assert_eq!(admin_receipt.assigned_by, admin);
    assert_eq!(admin_receipt.co_organizer, co_org_2);
    assert_eq!(
        client.get_event_co_organizer(&3001, &co_org_2),
        Some(admin_receipt)
    );

    // Closing event blocks subsequent co-organizer assignments
    client.close_event(&org, &3001, &BytesN::from_array(&env, &[0xEE; 32]));
    assert_eq!(
        client.try_assign_event_co_organizer(&org, &3001, &co_org_3, &hash_3),
        Err(Ok(MeritGateError::EventAlreadyClosed))
    );
}
