use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MeritGateError {
    /// Caller is not authorized to perform this action.
    Unauthorized = 1,
    /// Organizer has not been manually approved by the platform admin.
    OrganizerNotApproved = 2,
    /// An event with this ID already exists.
    EventAlreadyExists = 3,
    /// Requested event was not found.
    EventNotFound = 4,
    /// Organizer exhausted free quota and did not opt into fee-active mode.
    FeeModeRequired = 5,
    /// Attendee is in the Restricted tier and excluded from check-in.
    AttendeeRestricted = 6,
    /// Attendee tier is below the event's minimum required tier.
    TierBelowThreshold = 7,
    /// Attendee has already been validated for this event.
    AlreadyCheckedIn = 8,
    /// Invalid parameter value (e.g., negative fee, trust score > 100, Restricted min_tier).
    InvalidInput = 9,
    /// Attendee is not currently in the Restricted tier and cannot be rehabilitated.
    AttendeeNotRestricted = 10,
    /// Event has already been closed and no longer accepts check-ins or exclusions.
    EventAlreadyClosed = 11,
    /// Event is covered by free quota or has no active validation fee to settle.
    NoPendingFees = 12,
    /// Fee settlement batch ID has already been settled for this event.
    AlreadySettled = 13,
    /// Co-organizer has already been assigned to this event.
    AlreadyAssigned = 14,
}
