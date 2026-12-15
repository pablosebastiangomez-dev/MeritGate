# MeritGate

**Verifiable Event Reputation Protocol, Curated Organizer Gating & AI-Audited Check-In Ledger on Stellar Soroban**

[![MeritGate CI](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml)

- **Repository:** `https://github.com/pablosebastiangomez-dev/MeritGate`
- **Production App (Vercel):** `https://frontend-roan-one-69.vercel.app`
- **Active Testnet Contract (`v1.20`):** `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` ([Stellar Lab](https://lab.stellar.org/r/testnet/contract/CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK))
- **Support Contact:** `pablosebastian.gomez@bue.edu.ar`

---

## 1. Executive Summary

**MeritGate** is a Stellar Soroban protocol and editorial verification platform that enables curated event organizers to enforce portable, on-chain attendee reputation gating while settling pay-per-validated-attendee micro-fees via Stellar Asset Contracts (SAC).

This document is structured as a **complete technical and Stellar security audit reference** covering every on-chain invariant, storage key, entrypoint, error code, typed contract event, deterministic scoring formula, off-chain AI review guardrail, Supabase Row-Level Security (RLS) policy, frontend Soroban RPC & Freighter wallet architecture, editorial 60-30-10 UI design system, Vite bundle optimization, CI verification pipeline, and live Stellar Testnet transaction history (`v1.1` through `v1.20`, plus post-`v1.20` UI/UX and wallet lifecycle hardening).

---

## 2. Core Protocol & Financial Invariants

| Invariant | Specification | Enforcement Layer |
| :--- | :--- | :--- |
| **Canonical Reputation Tiers** | Four ordered states: `Restricted (0) < New (1) < Silver (2) < Gold (3)`. Unregistered addresses default to `New` (`trust_score = 50`). | Soroban (`Tier` enum) |
| **Automatic Check-In Exclusion & 3-Strike Escalation** | Attendees marked `Restricted` or with `tier.rank() < event.min_tier.rank()` are rejected on-chain. Repeated exclusion attempts (`>= 3`) recorded via `record_exclusion_attempt` automatically escalate the attendee to `Tier::Restricted` with `trust_score <= 25`. | Soroban (`validate_checkin`, `record_exclusion_attempt`) |
| **Audited Rehabilitation** | `Restricted` attendees cannot be re-evaluated until rehabilitated via `rehabilitate_attendee`, which requires a non-zero 32-byte `audit_hash`, restores `Tier::New` (`trust_score = 50`), and resets `excluded_attempts = 0`. | Soroban (`rehabilitate_attendee`) |
| **Curated Organizer Lifecycle & `5 → 3` Free Quota** | Organizers require admin approval before hosting events or validating check-ins. Early adopters receive `5` free events; standard organizers receive `3`. Revocation immediately halts event creation and check-in validation. | Soroban (`approve_organizer`, `revoke_organizer`, `create_event`) |
| **Event Lifecycle Freeze** | Organizers close finished events via `close_event` with a non-zero 32-byte `closing_hash`, freezing subsequent check-ins, exclusion recording, fee settlements, and co-organizer assignments (`EventAlreadyClosed`). | Soroban (`close_event`) |
| **Delegated Event Co-Organizers (`v1.20`)** | Platform `admin` or the event's primary `organizer` can assign delegated co-organizers to an open event via `assign_event_co_organizer` with a non-zero 32-byte `assignment_hash`. Rejects closed events (`EventAlreadyClosed`), self-assignment (`InvalidInput`), and duplicates (`AlreadyAssigned = 14`); persisted under `DataKey::EventCoOrganizer(event_id, co_organizer)` and queryable via `get_event_co_organizer`. | Soroban (`assign_event_co_organizer`, `get_event_co_organizer`) |
| **Pay-Per-Validated-Attendee SAC Fees** | While `free_events_remaining > 0`, events run at `0` fee. Once quota reaches `0`, events require `allow_fee_mode = true` and lock `fee_per_checkin`. Fees settle atomically to `treasury` via `token::Client::transfer` both per check-in (`validate_checkin`) and in idempotent batches (`settle_validation_fee`). | Soroban (`token::Client::transfer`, `settle_validation_fee`) |
| **Deterministic AI Audit Anchoring** | Post-event organizer reviews pass through Zod schema validation, emotive/affinity bias dampening, and `<untrusted_review>` prompt-injection isolation before anchoring a 32-byte SHA-256 `audit_hash` on-chain (`update_attendee_tier` / `evaluate_reputation_tier`). | AI Review Auditor + Soroban |

---

## 3. System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 18 + TypeScript + Vite 6 + Tailwind CSS)"]
        OC["Organizer Console"]
        AP["Attendee Pass"]
        VL["Verification Ledger"]
        TSB["TestnetStatusBar (Runtime C... / G... / Event Selector + Freighter Wallet Strip)"]
        RPC["Soroban Read Client (@stellar/stellar-sdk) + Horizon XLM Client"]
    end

    subgraph Soroban["Stellar Soroban Testnet"]
        MG["MeritGateContract (Rust no_std, 21 Exported Functions)"]
        SAC["Stellar Asset Contract (Native XLM SAC)"]
        TR["Protocol Treasury"]
    end

    subgraph OffChain["Off-Chain Services & Persistence"]
        AI["AI Review Auditor Service (Node 22 + Zod + Bias/Prompt Guardrails + SHA-256)"]
        SB["Supabase PostgreSQL (Strict RLS Policies)"]
    end

    TSB --> RPC
    RPC -->|"Read-Only Simulation (0 fees, 0 private keys)"| MG
    OC -->|"Wallet-Signed TXs"| MG
    MG -->|"SAC transfer (validate_checkin / settle_validation_fee)"| SAC
    SAC --> TR
    OC -->|"Post-Event Review"| AI
    AI -->|"BytesN<32> audit_hash + Tier Transition"| MG
    AI -->|"Sanitized Audit Payload"| SB
    MG -.->|"Typed #[contractevent] Logs"| SB
    SB --> AP
    SB --> VL
```

---

## 4. End-to-End Testnet Walkthrough (3-Minute Verification)

Reviewers and developers can verify MeritGate live on Stellar Testnet in under three minutes using the production app (`https://frontend-roan-one-69.vercel.app`):

### Step 1: Read-Only Soroban RPC Inspection (No Wallet Required)
1. Open `https://frontend-roan-one-69.vercel.app`. On load, `sorobanClient.ts` executes zero-fee, simulation-only Soroban RPC reads (`get_config`, `get_organizer`, `get_event`, `get_attendee`, `check_eligibility`) against `https://soroban-testnet.stellar.org`.
2. In `TestnetStatusBar` at the top of the workspace, confirm the **`Live Testnet RPC`** status badge is active (distinct from `Preview / Fallback`), the contract selector is pinned to **`v1.20`** (`CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK`), and the default inspected event is **`#3001`**.
3. Optionally expand the runtime inspector in `TestnetStatusBar` to switch between verified deployment presets (`v1.20` → `v1.10`) or paste any custom `C...` contract ID, `G...` organizer/attendee address, or Event ID (persisted locally in `localStorage` with one-click **Reset v1.20**).

### Step 2: Connect Freighter on `TESTNET` & Verify Live Horizon Balance
1. Click **Connect Wallet** in the top navigation bar and approve the site connection in the **Freighter** browser extension (`@stellar/freighter-api`). Ensure Freighter is switched to **`TESTNET`** (if set to Mainnet or Futurenet, `TestnetStatusBar` displays a clear network mismatch warning).
2. Inspect the connected wallet strip in `TestnetStatusBar`: it displays your truncated `G...` public key (with one-click copy + `Copied` feedback) and live XLM balance queried from Stellar Testnet Horizon (`https://horizon-testnet.stellar.org/accounts/<G...>`).
3. If your Testnet keypair has not been funded yet (`404` from Horizon), MeritGate handles it gracefully as **`0.00 XLM · Unfunded Testnet`** and provides a direct **Friendbot** funding link (`https://friendbot.stellar.org`). Once funded, click refresh to see the updated balance and use **Use Connected Wallet** to inspect your own `G...` address as Organizer, Attendee, or both.

### Step 3: Walk Through All Three Verification Views
1. **Organizer Console:** Verify the `Verified Organizer` badge, `5 → 3` free event quota progress bar (or fee-active micro-fee indicator), minimum reputation tier gating policy, interactive check-in roster (eligible vs automatically excluded attempts), and the **Post-Event AI Review Auditor** panel with live bias/anomaly evaluation and copyable 64-char SHA-256 `AUDIT HASH`.
2. **Attendee Pass:** Review the live on-chain Testnet state banner, switch across all four canonical tiers (`Gold`, `Silver`, `New`, `Restricted`) to inspect the Trust Index gauge bar, copyable `G...` address & latest `audit_hash`, AI-synthesized trust summary, and upcoming event `Eligible` vs `Restricted` gating decisions.
3. **Verification Ledger:** Confirm the live on-chain Event KPI metrics (validated check-ins, excluded attempts, settled fees), toggle activity filter tabs (`All activity`, `Check-ins`, `Tier updates`, `Fees`), and copy transaction/audit hashes directly from the ledger rows.

---

## 5. Soroban Smart Contract Specification (`contracts/merit_gate`)

- **SDK & Toolchain:** `soroban-sdk = "25.0.1"`, `#![no_std]`, Rust Edition 2021, compiled to `wasm32v1-none` with `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `overflow-checks = true`, `strip = "symbols"`, and `panic = "abort"`.
- **Latest Compiled Artifact (`v1.20`):** `29,555 bytes` optimized WASM (`0c6007601d0dd6a14ba0348e411ec7c85f8d99cd3db3a933445a20839b7cd531`), **21 exported functions**, **0 Clippy warnings**, **14/14 unit tests passing**.
- **Atomic Initialization:** Uses Soroban Protocol 22+ `__constructor(admin, auditor, treasury, fee_token, fee_per_checkin)` to prevent front-running between deployment and initialization.

### 5.1 Storage Layout (`DataKey`)

| Key (`DataKey`) | Storage Tier | Value Type | Purpose |
| :--- | :--- | :--- | :--- |
| `DataKey::Config` | `Instance` | `ContractConfig` | Protocol `admin`, `auditor`, `treasury`, `fee_token` SAC address, and `fee_per_checkin`. |
| `DataKey::Organizer(Address)` | `Persistent` | `OrganizerProfile` | `approved`, `early_adopter`, `free_events_granted` (`5` or `3`), `free_events_remaining`, `events_created`. |
| `DataKey::Event(u64)` | `Persistent` | `EventRecord` | `organizer`, `min_tier`, `is_free_event`, locked `fee_per_checkin`, `validated_checkins`, `excluded_attempts`, `settled_validation_units`, `total_fees_collected`, `created_at`, `closed`, `closed_at`. |
| `DataKey::Attendee(Address)` | `Persistent` | `AttendeeRecord` | `tier`, `trust_score` (`0..=100`), `last_audit_hash: BytesN<32>`, `validated_checkins`, `excluded_attempts`, `updated_at`. |
| `DataKey::CheckIn(u64, Address)` | `Persistent` | `CheckInReceipt` | Immutable receipt preventing duplicate check-ins and proving fee settlement. |
| `DataKey::FeeSettlement(u64, u64)` | `Persistent` | `FeeSettlementReceipt` | Idempotency record keyed by `(event_id, settlement_id)` preventing duplicate batch settlement. |
| `DataKey::ReputationEval(Address)` | `Persistent` | `ReputationEvaluationReceipt` | Latest deterministic reputation evaluation audit trail for an attendee. |
| `DataKey::EventCoOrganizer(u64, Address)` | `Persistent` | `CoOrganizerAssignmentReceipt` | Delegated co-organizer assignment record keyed by `(event_id, co_organizer)` with audit hash and timestamp. |

### 5.2 Authorization & Access Control Matrix (All 21 Exported Functions)

| Entrypoint | Required Signer (`require_auth`) | State Transitions & Guards |
| :--- | :--- | :--- |
| `__constructor` | Deployer (atomic) | Validates `fee_per_checkin >= 0`; persists `ContractConfig`. |
| `approve_organizer` | `config.admin` | Grants `5` (early adopter) or `3` (standard) free events; emits `OrganizerApprovedEvent`. |
| `revoke_organizer` | `config.admin` | Sets `approved = false`; blocks future event creation & check-ins; emits `OrganizerRevokedEvent`. |
| `set_fee_per_checkin` | `config.admin` | Validates `new_fee >= 0`; affects only future fee-active events (existing event fees remain locked). |
| `set_auditor` | `config.admin` | Rotates authorized AI auditor address immediately revoking the previous auditor. |
| `create_event` | `organizer` | Requires `approved == true`, `min_tier != Restricted`, unique `event_id`; consumes `1` free event if quota `> 0`, otherwise requires `allow_fee_mode == true`. |
| `update_attendee_tier` | `caller` (`auditor` or `admin`) | Validates `trust_score <= 100`; persists tier & `BytesN<32>` `audit_hash`; emits `TierUpdatedEvent`. |
| `validate_checkin` | `organizer` | Requires `approved`, `event.organizer == organizer`, `!event.closed`, no duplicate check-in, attendee not `Restricted` and `tier >= min_tier`; transfers SAC fee if fee-active. |
| `record_exclusion_attempt` | `organizer` | Requires `approved`, ownership, `!event.closed`, and genuine ineligibility (`InvalidInput` if eligible); increments `excluded_attempts`; auto-escalates to `Tier::Restricted` (`trust_score <= 25`) at `>= 3` strikes. |
| `rehabilitate_attendee` | `caller` (`auditor` or `admin`) | Requires non-zero `audit_hash` and `tier == Tier::Restricted` (`AttendeeNotRestricted` otherwise); resets to `Tier::New`, `trust_score = 50`, `excluded_attempts = 0`. |
| `close_event` | `organizer` | Requires ownership, `!event.closed`, non-zero `closing_hash`; sets `closed = true`, `closed_at`; freezes check-ins, exclusions, and settlements; returns `EventClosureReceipt`. |
| `settle_validation_fee` | `organizer` | Requires `approved`, ownership, `!event.closed`, `!event.is_free_event` (`NoPendingFees`), `validated_units > 0`, unique `(event_id, settlement_id)` (`AlreadySettled`); overflow-safe `checked_mul`; transfers SAC tokens to `treasury`. |
| `evaluate_reputation_tier` | `caller` (`auditor` or `admin`) | Requires `review_score <= 100`, non-zero `audit_hash`, attendee not `Restricted`; deterministically computes new score & tier from on-chain state; persists `ReputationEvaluationReceipt`. |
| `assign_event_co_organizer` | `caller` (`admin` or `event.organizer`) | Requires open event (`EventNotFound` / `EventAlreadyClosed`), `co_organizer != event.organizer`, non-zero `assignment_hash` (`InvalidInput`), and no duplicate assignment (`AlreadyAssigned`); persists `CoOrganizerAssignmentReceipt` and emits `CoOrganizerAssignedEvent`. |
| `check_eligibility` | Read-only | Returns `false` if `event.closed` or attendee is `Restricted` / below `min_tier`; `true` otherwise. |
| `get_config`, `get_organizer`, `get_event`, `get_attendee`, `get_checkin`, `get_event_co_organizer` | Read-only | Pure persistent/instance state queries consumed by the frontend Soroban RPC read client. |

### 5.3 Canonical Error Codes (`MeritGateError`)

| Code | Variant | Trigger Condition |
| :---: | :--- | :--- |
| `1` | `Unauthorized` | Caller lacks `admin`/`auditor` role or attempts cross-organizer event hijacking |
| `2` | `OrganizerNotApproved` | Unregistered or revoked organizer calls `create_event`, `validate_checkin`, `record_exclusion_attempt`, or `settle_validation_fee` |
| `3` | `EventAlreadyExists` | Duplicate `event_id` submitted to `create_event` |
| `4` | `EventNotFound` | Unknown `event_id` queried or mutated |
| `5` | `FeeModeRequired` | Free quota exhausted (`0`) and `allow_fee_mode` is `false` |
| `6` | `AttendeeRestricted` | Attendee holds `Tier::Restricted` during `validate_checkin` or `evaluate_reputation_tier` |
| `7` | `TierBelowThreshold` | Attendee tier rank is strictly below `event.min_tier` |
| `8` | `AlreadyCheckedIn` | Duplicate `(event_id, attendee)` check-in attempt |
| `9` | `InvalidInput` | Negative fee, `trust_score > 100`, `review_score > 100`, `min_tier == Restricted`, zero 32-byte hash, `validated_units == 0`, self-assignment as co-organizer, or false exclusion of eligible attendee |
| `10` | `AttendeeNotRestricted` | `rehabilitate_attendee` called on an attendee not currently in `Tier::Restricted` |
| `11` | `EventAlreadyClosed` | Check-in, exclusion recording, fee settlement, co-organizer assignment, or duplicate closure attempted on a closed event |
| `12` | `NoPendingFees` | `settle_validation_fee` called on a free-quota event or event with `fee_per_checkin <= 0` |
| `13` | `AlreadySettled` | Duplicate `(event_id, settlement_id)` submitted to `settle_validation_fee` |
| `14` | `AlreadyAssigned` | Duplicate `(event_id, co_organizer)` submitted to `assign_event_co_organizer` |

### 5.4 Typed Contract Events (`#[contractevent]`)

All 11 state-changing events use Soroban SDK v25 `#[contractevent]` structs (zero deprecated `events().publish` warnings):
1. `OrganizerApprovedEvent { organizer, early_adopter, free_events_granted }`
2. `OrganizerRevokedEvent { organizer }`
3. `EventCreatedEvent { event_id, organizer, is_free_event, fee_per_checkin }`
4. `TierUpdatedEvent { attendee, new_tier, trust_score, audit_hash }`
5. `CheckInValidatedEvent { event_id, attendee, tier, fee_paid }`
6. `CheckInExcludedEvent { event_id, attendee, tier_at_attempt, total_excluded_attempts, escalated_to_restricted }`
7. `AttendeeRehabilitatedEvent { attendee, previous_excluded_attempts, new_tier, new_trust_score, audit_hash }`
8. `EventClosedEvent { event_id, organizer, validated_checkins, excluded_attempts, fees_collected, closing_hash }`
9. `ValidationFeeSettledEvent { event_id, settlement_id, organizer, treasury, validated_units, amount_paid }`
10. `ReputationTierEvaluatedEvent { attendee, previous_tier, new_tier, previous_score, new_score, validated_checkins, excluded_attempts, audit_hash }`
11. `CoOrganizerAssignedEvent { event_id, organizer, co_organizer, assigned_by, assignment_hash }`

### 5.5 Deterministic On-Chain Scoring Formula (`evaluate_reputation_tier`)

```text
blended        = (previous_score + review_score) / 2
checkin_bonus  = min(validated_checkins * 3, 15)
strike_penalty = min(excluded_attempts * 15, 45)
new_score      = clamp(blended + checkin_bonus - strike_penalty, 5, 99)

if excluded_attempts >= 3 || new_score < 35                        -> Restricted
else if new_score >= 85 && validated_checkins >= 2 && strikes == 0 -> Gold
else if new_score >= 65 && validated_checkins >= 1                 -> Silver
else                                                               -> New
```

---

## 6. Security Architecture & Threat Model

| Risk Vector | Mitigation Implemented |
| :--- | :--- |
| **Private Key Custody (OWASP A02/A05)** | Zero private keys, secret seeds, or mnemonics exist in source code, browser storage, or Supabase. Read-only RPC queries use unfunded simulation accounts (`Account(pubKey, '0')`); writes delegate to Stellar wallets (Freighter / Stellar Wallets Kit). |
| **Frontend Secret Exposure (OWASP A05)** | LLM API keys and Supabase service-role credentials live strictly server-side (`services/ai-review-auditor/.env`) and are never prefixed with `VITE_`. |
| **Cross-Organizer Hijacking** | `validate_checkin`, `record_exclusion_attempt`, `close_event`, `settle_validation_fee`, and `assign_event_co_organizer` enforce `require_auth()` and strict `event.organizer` ownership (or `admin` for delegated co-organizer assignment). |
| **False Exclusion Abuse** | `record_exclusion_attempt` verifies on-chain ineligibility before incrementing strike counters and rejects attempts against eligible attendees with `InvalidInput`. |
| **Fee Manipulation & Replay** | `event.fee_per_checkin` is locked at event creation; `settle_validation_fee` uses `checked_mul` and idempotent `DataKey::FeeSettlement(event_id, settlement_id)` keys (`AlreadySettled`). |
| **Arithmetic Overflow** | Release Cargo profile enforces `overflow-checks = true` and `panic = "abort"`. |
| **Prompt Injection & Review Bias (OWASP A03)** | `services/ai-review-auditor` validates inputs via Zod (`^G[A-Z2-7]{55}$`), strips control characters, detects injection patterns (`ignore previous instructions`, `system prompt`), isolates untrusted text in `<untrusted_review>` tags, and dampens emotive/affinity phrasing deterministically. |
| **Broken Access Control in DB (OWASP A01)** | Every table in `supabase/migrations/0001_meritgate_schema.sql` (`organizers`, `events`, `attendees`, `event_reviews`, `verification_ledger`) enforces strict Row-Level Security (RLS) policies. |

---

## 7. Current Scope, Security Boundaries & Roadmap to Mainnet

### On-Chain Enforcement vs. Off-Chain Execution Boundaries

| Capability | Enforced Strictly On-Chain (Stellar Soroban) | Executed Off-Chain (AI Review Auditor / Frontend / Supabase) |
| :--- | :--- | :--- |
| **Access Control & Gating** | `require_auth()` on all mutations, manual organizer approval/revocation, `5 → 3` free quota accounting, `Restricted` & `min_tier` check-in exclusion, 3-strike auto-escalation, and `EventAlreadyClosed` freezes. | UI tier previews, persona inspection, and form validation prior to wallet submission. |
| **Financial Fee Settlement** | Immutable `fee_per_checkin` lock at event creation, overflow-safe `checked_mul`, idempotent `DataKey::FeeSettlement` keys, and atomic SAC `token::Client::transfer` to `treasury`. | Horizon Testnet XLM balance display and fee previews (`0` private keys in browser). |
| **AI Review Auditing & Integrity** | Deterministic `evaluate_reputation_tier` scoring formula and immutable `BytesN<32>` `audit_hash` anchoring (`update_attendee_tier`, `rehabilitate_attendee`, `evaluate_reputation_tier`). | Zod schema validation, emotive/affinity bias dampening, `<untrusted_review>` prompt-injection isolation, optional LLM synthesis, and canonical SHA-256 `audit_hash` computation in `services/ai-review-auditor`. |
| **State Queries & Custody** | Authoritative persistent/instance storage (`DataKey`) and typed `#[contractevent]` emissions. | Simulation-only Soroban RPC reads (`Account(pubKey, '0')`), Freighter zero-custody wallet connection, and off-chain metadata/review storage in RLS-protected Supabase tables. |

### Current Testnet Scope
- **Live Testnet Protocol (`v1.20`):** All 21 Soroban contract functions, 14 unit/security tests, and 7 historical Testnet contract deployments (`v1.7` → `v1.20`) are deployed and verified on Stellar Testnet using the Native XLM SAC.
- **Read-Only Live RPC + Interactive Preview UI:** The deployed Vercel frontend reads live on-chain state directly from Soroban Testnet RPC and Horizon while gracefully falling back to deterministic preview fixtures when inspecting unindexed historical feeds or offline environments.
- **Co-Organizer Registry (`v1.20`):** `assign_event_co_organizer` and `get_event_co_organizer` anchor and verify delegated co-organizer assignments on-chain with non-zero `assignment_hash` audit trails; operational check-in and closure mutations currently remain restricted to the primary `event.organizer`.

### Concrete Engineering Milestones Required Before Mainnet
1. **Production Historical Event Indexer:** Replace preview/RPC-snapshot ledger feeds with a dedicated Stellar Soroban event indexer (e.g., Mercury / Galexie / RPC `getEvents` worker) streaming all 11 `#[contractevent]` types into the RLS-protected Supabase `verification_ledger` tables with cursor-based pagination and reorg safety.
2. **Scoped Co-Organizer Operational Delegation & Revocation:** Extend `validate_checkin` and `record_exclusion_attempt` with opt-in role-scoped checks against `DataKey::EventCoOrganizer(event_id, caller)`, plus a `revoke_event_co_organizer` entrypoint for primary organizers and admins.
3. **End-to-End Wallet-Signed Mutation Flows & Server-Side Auditor Deployment:** Wire Freighter transaction signing (`signTransaction` + Soroban `prepareTransaction` / `sendTransaction`) for organizer check-ins/closures and host `services/ai-review-auditor` behind authenticated server-side HTTPS endpoints with rate limiting and HSM/multisig auditor key custody.
4. **External Smart Contract & SAC Security Audit:** Complete an independent third-party Soroban Rust audit covering storage TTL/archival extension policies (`extend_ttl` on `Instance` and `Persistent` entries), SAC fee-token allowlisting (e.g., USDC SAC on Mainnet), admin/treasury multisig governance, and contract upgradeability (`update_current_contract_wasm`) governance controls.

---

## 8. Frontend Architecture, Soroban RPC & Bundle Optimization (`frontend/`)

- **Editorial Precision-Ledger UI & 60-30-10 Design System:**
  - **Color Discipline:** Calm dominant warm-cream neutral surfaces (`#F7F5F0` paper, `#FAF8F4` surface — avoiding pure `#FFFFFF`/`#000000` glare), soft secondary containers/borders (`#EFECE4` muted, `#DDD8CE` `1px` hairline, `#1C1B18` charcoal ink), and single primary CTA focus per active zone (demoting nav tabs, filter tabs, and preset chips to soft-selected states so primary actions stand out clearly).
  - **Typography & Iconography:** **Plus Jakarta Sans** (`500/600/700`, `-0.02em` tracking) for headings, **Inter** for UI copy, **JetBrains Mono** (`tabular-nums`) for Stellar `G...`/`C...` addresses, SHA-256 hashes, quotas, and scores, plus uniform `1.75` Lucide stroke weights and high-contrast `:focus-visible` outlines.
  - **Three Responsive Desktop/Mobile Views + Help Center:**
    1. **Organizer Console (`OrganizerConsole.tsx`):** Verified Organizer badge, `5 → 3` cohort & visual quota progress bar, tier gating policy selector, interactive check-in roster with empty states, and Post-Event AI Review Auditor with copyable `AUDIT HASH` and output preview.
    2. **Attendee Pass (`AttendeePass.tsx`):** Live Testnet on-chain state banner, persona switcher across all 4 tiers, tier-colored Trust Index gauge bar, copyable wallet address & latest audit hash, AI-synthesized trust summary, upcoming event `Eligible` vs `Restricted` status, and verified event history with empty state.
    3. **Verification Ledger (`VerificationLedger.tsx`):** Live on-chain Event KPI summary, validated/excluded/fee metrics, activity filter tabs with live counts (`All activity`, `Check-ins`, `Tier updates`, `Fees`), contextual empty states, and desktop table + mobile card list with one-click copyable hashes.
    4. **Built-In Help & Support Center (`HelpSupportModal.tsx`):** Quick troubleshooting accordion for minor issues plus direct email support (`pablosebastian.gomez@bue.edu.ar`) with one-click copy and `mailto:` action.
- **Versioned Deployment Manifest & Runtime Selector:**
  - `frontend/src/config/testnetDeployments.json` lists all verified Testnet deployments (`v1.20` → `v1.10`) with their Contract IDs, `defaultEventId`, and TX hashes.
  - `sorobanClient.ts` (`@stellar/stellar-sdk` `rpc.Server` + `simulateTransaction`) queries `get_config`, `get_organizer`, `get_event`, `get_attendee`, and `check_eligibility` in parallel with automatic fallback to preview state, `Connecting RPC…` initial state, and explicit **`Live Testnet RPC`** vs **`Preview / Fallback`** badging.
  - `useSorobanState.ts` + `TestnetStatusBar.tsx` provide preset switching and custom `C...` / `G...` / Event ID inspection persisted in `localStorage` (`meritgate:contractId`), with dynamic one-click **Reset v1.20** (`LATEST_TESTNET_DEPLOYMENT.version`) and zero need to edit Vercel env vars when testing deployments.
- **Stellar Wallet Connection (Freighter) & Live Testnet XLM Balance (`stellarWallet.ts`, `useStellarWallet.ts`):**
  - Integrates `@stellar/freighter-api` (`v6.0.1`) with clean extension detection (`isConnected`, `isAllowed`, `requestAccess`, `getAddress`, `getNetwork`, `WatchWalletChanges`) and actionable install guidance if Freighter is not detected.
  - Single-instance `WatchWalletChanges` lifecycle (using refs + `disposed` cleanup guard) prevents duplicate listeners across view switches/reconnects, automatically exits to read-only mode if Freighter locks or revokes site permissions, and uses a request-sequence guard (`balanceRequestIdRef`) to prevent Horizon race conditions.
  - Prominent **Connect Wallet** button in the top navigation bar (desktop & mobile) and connected wallet strip in `TestnetStatusBar` displaying the truncated `G...` public key (with `Copied` confirmation and full tooltip), live **Testnet XLM balance** from Stellar Testnet Horizon (`https://horizon-testnet.stellar.org/accounts/<G...>` — handling unfunded `404` accounts gracefully as `0.00 XLM · Unfunded Testnet` with a Friendbot link), and a **network mismatch warning** if Freighter is not set to `TESTNET`.
  - One-click **Use Connected Wallet** actions (as Organizer, Attendee, or both) pipe the connected `G...` address straight into the live Soroban RPC inspector, while **Disconnect** cleanly returns to read-only mode. Session persistence across reloads uses an opt-in `localStorage` flag (`meritgate:walletConnected`) and re-verifies Freighter authorization silently without ever storing private keys.
- **Vite Code-Splitting (`frontend/vite.config.ts`):**
  - `manualChunks` splits `@stellar/stellar-sdk` + `@stellar/freighter-api`, `@stellar/stellar-base`, `react-vendor`, and `icons-vendor` into dedicated cacheable chunks, keeping the main entry bundle lean (**`80.19 kB`** / `20.75 kB` gzip) with **0 build warnings**.

---

## 9. Technology Stack & Repository Topology

| Layer | Technologies | Path |
| :--- | :--- | :--- |
| **Smart Contract** | Rust (`no_std`), `soroban-sdk 25.0.1`, `wasm32v1-none` | `contracts/merit_gate/` |
| **Frontend** | React 18, TypeScript 5.7 (strict), Vite 6, Tailwind CSS 3, `@stellar/stellar-sdk`, `@stellar/freighter-api`, Lucide | `frontend/` |
| **Deployment Manifest** | Versioned JSON manifest driving default Contract ID & Event ID | `frontend/src/config/testnetDeployments.json` |
| **AI Review Auditor** | Node.js 22, TypeScript (`NodeNext`), Zod 3, `node:crypto` SHA-256, `node:test` | `services/ai-review-auditor/` |
| **Database** | PostgreSQL / Supabase Migrations with Row-Level Security (RLS) | `supabase/migrations/0001_meritgate_schema.sql` |
| **CI / CD** | GitHub Actions (`ci.yml`, `deploy-pages.yml`) + Vercel (`frontend/vercel.json`) | `.github/workflows/`, `frontend/vercel.json` |

---

## 10. Continuous Integration & Verification Suite

### CI / GitHub Actions

- **Workflow:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (runs automatically on every `push` and `pull_request` to `main`, plus `workflow_dispatch`).
- **Actions Dashboard:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions`
- **Verified Green CI Run Example:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions/runs/49209821121`
- **Verification Run URL Format:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions/runs/<RUN_ID>`

Every push and pull request to `main` executes **three independent CI jobs** on `ubuntu-latest`:

1. **`soroban-contract`** (Cargo cache via `actions/cache@v4` for `~/.cargo/registry`, `~/.cargo/git`, `contracts/merit_gate/target`):
   - `cargo test --manifest-path contracts/merit_gate/Cargo.toml --lib --locked` — executes all **14 Soroban unit & security tests**:
     1. `test_manual_organizer_approval_early_adopter_vs_standard_quota`
     2. `test_event_creation_consumes_free_quota_then_requires_fee_mode`
     3. `test_tier_updates_with_audit_hash_and_checkin_gating`
     4. `test_fee_settlement_after_free_quota_exhaustion`
     5. `test_unauthorized_tier_update_and_unapproved_organizer_rejected`
     6. `test_revoked_organizer_and_cross_organizer_hijack_blocked`
     7. `test_input_validation_and_duplicate_event_id_rejected`
     8. `test_auditor_rotation_and_fee_update_isolation`
     9. `test_record_exclusion_attempt_and_three_strike_escalation`
     10. `test_rehabilitate_attendee_resets_strikes_and_restores_eligibility`
     11. `test_close_event_blocks_checkin_and_emits_receipt`
     12. `test_settle_validation_fee_post_quota_and_guards`
     13. `test_evaluate_reputation_tier_promotions_demotions_and_guards`
     14. `test_assign_event_co_organizer_and_guards`
   - `cargo clippy --manifest-path contracts/merit_gate/Cargo.toml --lib --tests -- -D warnings` — enforces zero compiler/lint warnings (1:1 parity with local verification).
   - `cargo build --manifest-path contracts/merit_gate/Cargo.toml --target wasm32v1-none --release` — verifies production Soroban WASM compilation.
2. **`ai-review-auditor`**:
   - `npm ci && npm test` (`tsc && node --test dist/evaluator.test.js`) — verifies strict TypeScript compilation, Zod Stellar key validation, deterministic 64-char SHA-256 `auditHashHex`, emotive bias dampening, prompt-injection detection, and `Restricted` incident caps (**2/2 passing**).
3. **`frontend-verification`**:
   - `npm ci && npm run lint && npm run build` (`tsc --noEmit`, `tsc -b && vite build`) — verifies zero TypeScript errors and zero-warning split bundle output.

---

## 11. Complete Version History (`v1.1` → `v1.20`)

MeritGate increments the minor version (`1.x`) for each feature and engineering milestone:

- **`v1.1` — Curated Organizer Approval & `5 → 3` Free Event Quota:** Implemented `MeritGateContract` atomic `__constructor`, `approve_organizer` (`5` free events for early adopters, `3` for standard), `revoke_organizer`, and quota-aware `create_event`.
- **`v1.2` — Reputation Tiers, Check-In Gating & Pay-Per-Validated-Attendee Fees:** Added `Tier` (`Restricted`, `New`, `Silver`, `Gold`), `update_attendee_tier` with `BytesN<32>` `audit_hash`, and `validate_checkin` with threshold enforcement, duplicate protection, and SAC token fee settlement.
- **`v1.3` — AI Review Auditor Service & Anti-Bias Guardrails:** Added server-side TypeScript evaluation service (`services/ai-review-auditor`) with Zod validation, emotive/affinity bias dampening, `<untrusted_review>` prompt-injection isolation, deterministic SHA-256 audit hashing, HTTP API, and unit tests.
- **`v1.4` — Editorial Precision-Ledger Frontend & Supabase RLS Schema:** Built responsive 3-view UI (`Organizer Console`, `Attendee Pass`, `Verification Ledger`) on `#F7F5F0` editorial palette and PostgreSQL schema (`0001_meritgate_schema.sql`) with strict RLS policies.
- **`v1.5` — GitHub Pages Automated Deployment:** Added `.github/workflows/deploy-pages.yml` and conditional Vite `base` path.
- **`v1.6` — Audit Hardening, Typed Contract Events & Multi-Stack CI:** Upgraded contract events to `#[contractevent]` (zero warnings), expanded Soroban security tests to 8, and added `.github/workflows/ci.yml`.
- **`v1.7` — First Live Stellar Testnet Deployment & On-Chain Verification:** Compiled optimized Soroban WASM (`15,679 bytes`), deployed `CD25...NFTZ` on Stellar Testnet, and executed a verified live `approve_organizer` transaction.
- **`v1.8` — Vercel Production Frontend Deployment:** Added `frontend/vercel.json` and deployed the MeritGate frontend to Vercel production (`https://frontend-roan-one-69.vercel.app`).
- **`v1.9` — Organizer UI Cleanup & Built-In Help Center:** Replaced provisional "Manually Approved" UI badge copy with `Verified Organizer` and added `HelpSupportModal.tsx` with quick troubleshooting + direct email support (`pablosebastian.gomez@bue.edu.ar`).
- **`v1.10` — New On-Chain Function `record_exclusion_attempt` & 3-Strike Escalation:** Added `record_exclusion_attempt` with false-exclusion protection, strike tracking, auto-escalation to `Tier::Restricted` (`trust_score <= 25`), unit test (9/9), and live Testnet TX.
- **`v1.11` — New On-Chain Function `rehabilitate_attendee` (Multi-Actor Testnet):** Added auditor/admin rehabilitation (`Restricted → New`, `trust_score = 50`, `excluded_attempts = 0`, non-zero `audit_hash`), unit test (10/10), and live multi-actor Testnet TX.
- **`v1.12` — New On-Chain Function `close_event` & Event Lifecycle Freeze:** Added `close_event` with non-zero `closing_hash`, `EventAlreadyClosed` freeze guards, `EventClosureReceipt`, unit test (11/11), and live multi-actor Testnet TX.
- **`v1.13` — Live Soroban Testnet RPC Read Integration:** Added `@stellar/stellar-sdk` read-only simulation client (`sorobanClient.ts`), `useSorobanState`, and `TestnetStatusBar` across all three views with `Live Testnet RPC` vs `Preview / Fallback` badging.
- **`v1.14` — New On-Chain Function `settle_validation_fee` (Live SAC XLM Transfer):** Added post-free-quota batch settlement via Native XLM SAC (`NoPendingFees`, `AlreadySettled`, `checked_mul`), unit test (12/12), and live `0.10 XLM` Testnet transfer TX.
- **`v1.15` — New On-Chain Function `evaluate_reputation_tier` (Deterministic Promotion/Demotion):** Added on-chain deterministic trust-score & tier evaluation from stored check-ins/strikes + audited review score, unit test (13/13), and live Testnet promotion (`New → Silver`) TX.
- **`v1.16` — Runtime Contract Selector (`localStorage`) & `v1.15` Default:** Added deployment preset buttons, custom `C...` input persisted in `localStorage`, and one-click `Reset v1.15` in `TestnetStatusBar`.
- **`v1.17` — Versioned Deployment Manifest (`testnetDeployments.json`) & Vercel Build Hardening:** Centralized Testnet deployments + per-deployment `defaultEventId` in `frontend/src/config/testnetDeployments.json` and pinned `installCommand`/`buildCommand`/`outputDirectory` in `frontend/vercel.json`.
- **`v1.18` — Vite Bundle Code-Splitting (`manualChunks`):** Split `@stellar/*`, `react-vendor`, and `icons-vendor` into dedicated chunks, reducing the main app bundle from `812.54 kB` to `62.10 kB` (`16.57 kB` gzip) at `v1.18` (currently **`80.19 kB`** / `20.75 kB` gzip after `v1.19`–`v1.20` wallet and UI features) with zero build warnings.
- **`v1.19` — Stellar Wallet (Freighter) Connection & Live Testnet XLM Balance:** Added zero-custody Freighter wallet detection, persistent session restore, live Horizon Testnet XLM balance (with graceful `404` unfunded handling), network mismatch warnings, and one-click `Use Connected Wallet` inspector integration across all three views.
- **`v1.20` — New On-Chain Function `assign_event_co_organizer` (Delegated Event Co-Organizers):** Added `assign_event_co_organizer` + `get_event_co_organizer` with `CoOrganizerAssignmentReceipt`, `CoOrganizerAssignedEvent`, `DataKey::EventCoOrganizer`, `AlreadyAssigned = 14`, unit test (`14/14`), and dedicated multi-actor Testnet TX (`0ea821d4…4abcb5`).
- **Post-`v1.20` UI/UX & Wallet Hardening (on `main`, active contract `v1.20`):** Applied 60-30-10 neutral color discipline (`#F7F5F0`/`#FAF8F4`/`#EFECE4`/`#DDD8CE`/`#1C1B18`), `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` typography, uniform `1.75` Lucide stroke weights, single primary CTA focus per zone, visual quota & Trust Index progress gauges, one-click copyable hashes/addresses with `Copied` feedback, contextual empty states, and hardened `WatchWalletChanges` revoked-session cleanup.

---

## 12. Live Deployments & Stellar Testnet Verification

### Multi-Actor Testnet Identities Used
- **`meritgate-admin` (Admin / Auditor / Treasury):** `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO`
- **`meritgate-organizer` (Curated Organizer):** `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW`
- **`meritgate-attendee` (Attendee):** `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR`
- **Fee Token (Native XLM SAC on Testnet):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`

### Consolidated Testnet Verification Matrix

| Release | New Public Function | Contract ID | WASM Size | Live Invocation TX (Stellar Expert) |
| :--- | :--- | :--- | :---: | :--- |
| **`v1.7`** | `approve_organizer` (initial deploy) | `CD25DDXJCYBF72GGIKAE55R6OGIRQ77RGJKUBYU6N3TEYMJYZI7LNFTZ` | 15,679 B | [ddb32c66…71ea04](https://stellar.expert/explorer/testnet/tx/ddb32c665256374737fc2ce6b4ab3c6d3beb3332d4c587c2073a7687fa71ea04) |
| **`v1.10`** | `record_exclusion_attempt` | `CDEMD2LGRAGBEY35CBPS6ILPMDTLNAFC2MUPFFV5HTQ6DMDDJBAYX6A6` | 17,724 B | [147d0c5d…28e396](https://stellar.expert/explorer/testnet/tx/147d0c5dad6aa339c7cfeec974066137e0bf9660ebb7e7e77508466ece28e396) |
| **`v1.11`** | `rehabilitate_attendee` | `CAYNXF2G42XABEF6NUQNICUGL6X3ORTSJWEKAK5OOCNEEY72TMQ2BH3Y` | 19,378 B | [80194782…a37272](https://stellar.expert/explorer/testnet/tx/801947825c62ca8de5463473a754436e0ec1050e953f50ee764ffcfa46a37272) |
| **`v1.12`** | `close_event` | `CCU4CROZUQEJS4CUGMCOOH5EFH5W6URSGYYJ7UBFVHB6HIG5RSLXRCWO` | 21,261 B | [d2d5e422…77ba9a](https://stellar.expert/explorer/testnet/tx/d2d5e422827afca05c8395d4f46fd7fc2f66f841e89b595582a75a24b977ba9a) |
| **`v1.14`** | `settle_validation_fee` (`0.10 XLM` SAC) | `CAPHTYZJT2J2YYDX6FJ2S5XQRH2LSBHCYLX5HVHMYKCEFO66RQXYC2Y2` | 24,523 B | [b8caa175…064a4f](https://stellar.expert/explorer/testnet/tx/b8caa175934c404612ec0bc0eddee57a51c7f8e83243ac6b9088ba69f8064a4f) |
| **`v1.15`** | `evaluate_reputation_tier` (`New → Silver`) | `CAAV6WTQ3R66NFTUSARSAWCTRCLYMOIWYX63IXQHPR2S43CX2FGJO4P3` | 27,168 B | [10ad8b4c…bc6f1b](https://stellar.expert/explorer/testnet/tx/10ad8b4c79b5d0bb4ae19ef75032fa240531784aafbc88b9640eb06b3bbc6f1b) |
| **`v1.20`** | `assign_event_co_organizer` (Event `#3001`) | `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` | 29,555 B | [0ea821d4…4abcb5](https://stellar.expert/explorer/testnet/tx/0ea821d48eb526e41f1c052c525fe3f0661ad695cd7b5745588fd2e5434abcb5) |

---

## 13. Local Verification & Vercel Configuration

### Local Commands
```bash
# 1. Soroban Smart Contract Unit & Security Tests (14/14) + Clippy (0 warnings)
cargo test --manifest-path contracts/merit_gate/Cargo.toml --lib --locked
cargo clippy --manifest-path contracts/merit_gate/Cargo.toml --lib --tests -- -D warnings

# 2. Build Optimized Soroban WASM
stellar contract build --manifest-path contracts/merit_gate/Cargo.toml --optimize

# 3. AI Review Auditor Service Tests (2/2)
npm --prefix services/ai-review-auditor ci
npm --prefix services/ai-review-auditor test

# 4. Frontend Strict Typecheck & Split Production Build
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run build
```

### Vercel Build Settings & Environment Variables (`frontend/`)

Pinned in `frontend/vercel.json` (and configurable under **Vercel → Project Settings → Build & Development Settings**):
- **Root Directory:** `frontend`
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

Default Contract ID and Event ID load automatically from `frontend/src/config/testnetDeployments.json` (`v1.20`). Optional `VITE_*` overrides:

| Variable | Recommended Testnet Value |
| :--- | :--- |
| `VITE_STELLAR_NETWORK` | `TESTNET` *(default)* |
| `VITE_SOROBAN_RPC_URL` | `https://soroban-testnet.stellar.org` *(fallback alias: `VITE_STELLAR_RPC_URL`)* |
| `VITE_HORIZON_TESTNET_URL` | `https://horizon-testnet.stellar.org` |
| `VITE_STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` |
| `VITE_SOROBAN_CONTRACT_ID` | `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` *(v1.20 default — fallback alias: `VITE_MERITGATE_CONTRACT_ID`; switchable at runtime via `localStorage`)* |
| `VITE_DEFAULT_ADMIN_ADDRESS` | `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO` |
| `VITE_DEFAULT_ORGANIZER_ADDRESS` | `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW` |
| `VITE_DEFAULT_ATTENDEE_ADDRESS` | `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR` |
| `VITE_DEFAULT_EVENT_ID` | `3001` |
