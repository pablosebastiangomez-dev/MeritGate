# MeritGate

**Verifiable Event Reputation Protocol, Curated Organizer Gating & AI-Audited Check-In Ledger on Stellar Soroban**

[![MeritGate CI](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml)

Repository: `https://github.com/pablosebastiangomez-dev/MeritGate`

---

## 1. Executive Summary

**MeritGate** is a Stellar Soroban protocol and editorial verification suite that enables curated event organizers to enforce portable, on-chain attendee reputation gating while monetizing validated attendance through a transparent pay-per-validated-attendee fee model.

This document is structured as a **technical and security audit specification** covering protocol invariants, Soroban smart contract architecture, authorization boundaries, threat modeling, off-chain AI review guardrails, database Row-Level Security (RLS), and Continuous Integration (CI) verification.

---

## 2. Core Protocol & Financial Invariants

| Invariant | Specification | Enforcement Layer |
| :--- | :--- | :--- |
| **Canonical Reputation Tiers** | Four ordered states: `Restricted (0) < New (1) < Silver (2) < Gold (3)`. Unregistered addresses default to `New` (`trust_score = 50`). | Soroban (`Tier` enum) |
| **Automatic Check-In Exclusion** | Any attendee marked `Restricted` or with `tier.rank() < event.min_tier.rank()` is deterministically rejected on-chain. | Soroban (`validate_checkin`) |
| **Manual Organizer Curation** | Organizers cannot create events or validate check-ins without explicit admin approval. Revocation immediately halts both capabilities. | Soroban (`approve_organizer`, `revoke_organizer`) |
| **5 → 3 Free Event Quota** | Early-adopter organizers receive `5` free events; standard organizers receive `3` free events. Creating an event decrements remaining quota by `1` with `0` check-in fee. | Soroban (`create_event`) |
| **Pay-Per-Validated-Attendee Fee** | Once `free_events_remaining == 0`, event creation requires explicit `allow_fee_mode = true`. Each validated check-in atomically transfers `event.fee_per_checkin` via Stellar Asset Contract (SAC) to the protocol treasury. | Soroban (`token::Client::transfer`) |
| **Deterministic AI Audit Anchoring** | Post-event organizer reviews pass through Zod validation, anti-bias dampening, and prompt-injection isolation before committing a 32-byte SHA-256 `audit_hash` alongside the updated tier. | AI Review Auditor + Soroban (`update_attendee_tier`) |

---

## 3. System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React + TypeScript + Vite)"]
        OC["Organizer Console"]
        AP["Attendee Pass"]
        VL["Verification Ledger"]
        WK["Stellar Wallet (Freighter / Wallets Kit)"]
    end

    subgraph Soroban["Stellar Soroban Network"]
        MG["MeritGateContract (Rust / no_std)"]
        SAC["Stellar Asset Contract (Fee Token)"]
        TR["Protocol Treasury"]
    end

    subgraph OffChain["Off-Chain Services & Persistence"]
        AI["AI Review Auditor Service (Zod + Bias/Prompt Guardrails + SHA-256)"]
        SB["Supabase PostgreSQL (Strict RLS Policies)"]
    end

    OC --> WK
    WK -->|"Signed TX: create_event / validate_checkin"| MG
    MG -->|"Fee-Active Settlement (transfer)"| SAC
    SAC --> TR
    OC -->|"Post-Event Review"| AI
    AI -->|"audit_hash (BytesN<32>) + Tier Update"| MG
    AI -->|"Sanitized Audit Payload"| SB
    MG -.->|"Indexed Events & Receipts"| SB
    SB --> AP
    SB --> VL
```

---

## 4. Soroban Smart Contract Specification (`contracts/merit_gate`)

- **SDK & Runtime:** `soroban-sdk = "25.0.1"`, `#![no_std]`, Rust Edition 2021, compiled to `wasm32v1-none` with `opt-level = "z"`, `lto = true`, `overflow-checks = true`, and `panic = "abort"`.
- **Atomic Initialization:** Uses Soroban Protocol 22+ `__constructor(admin, auditor, treasury, fee_token, fee_per_checkin)` to eliminate front-running between deployment and initialization.

### 4.1 Storage Layout

| Key (`DataKey`) | Storage Tier | Value Type | Purpose |
| :--- | :--- | :--- | :--- |
| `DataKey::Config` | `Instance` | `ContractConfig` | Protocol `admin`, `auditor`, `treasury`, `fee_token` SAC address, and `fee_per_checkin`. |
| `DataKey::Organizer(Address)` | `Persistent` | `OrganizerProfile` | Approval status, `early_adopter` flag, `free_events_granted` (`5` or `3`), `free_events_remaining`, `events_created`. |
| `DataKey::Event(u64)` | `Persistent` | `EventRecord` | Event owner, `min_tier`, `is_free_event`, locked `fee_per_checkin`, `validated_checkins`, `total_fees_collected`. |
| `DataKey::Attendee(Address)` | `Persistent` | `AttendeeRecord` | Canonical `tier`, `trust_score` (`0..=100`), `last_audit_hash: BytesN<32>`, `validated_checkins`, `updated_at`. |
| `DataKey::CheckIn(u64, Address)` | `Persistent` | `CheckInReceipt` | Immutable receipt preventing duplicate check-ins and proving fee settlement. |

### 4.2 Authorization & Access Control Matrix

| Entrypoint | Required Signer (`require_auth`) | Additional Guards |
| :--- | :--- | :--- |
| `__constructor` | Deployer (atomic) | `fee_per_checkin >= 0` |
| `approve_organizer` | `config.admin` | Sets `5` (early adopter) or `3` (standard) free events |
| `revoke_organizer` | `config.admin` | Organizer must exist; sets `approved = false` |
| `set_fee_per_checkin` | `config.admin` | `new_fee >= 0`; applies only to future fee-active events |
| `set_auditor` | `config.admin` | Rotates authorized AI auditor address |
| `create_event` | `organizer` | Organizer `approved == true`; `min_tier != Restricted`; unique `event_id`; requires `allow_fee_mode == true` when quota `== 0` |
| `update_attendee_tier` | `caller` (`auditor` or `admin`) | `trust_score <= 100`; commits `BytesN<32>` `audit_hash` |
| `validate_checkin` | `organizer` | Organizer `approved == true`; `event.organizer == organizer`; no duplicate check-in; attendee not `Restricted` and `tier >= min_tier`; transfers SAC fee if fee-active |
| `check_eligibility` / getters | Read-only (none) | Pure state queries |

### 4.3 Canonical Error Codes (`MeritGateError`)

| Code | Variant | Trigger Condition |
| :---: | :--- | :--- |
| `1` | `Unauthorized` | Caller lacks `admin`/`auditor` role or attempts cross-organizer check-in hijacking |
| `2` | `OrganizerNotApproved` | Unregistered or revoked organizer attempts `create_event` or `validate_checkin` |
| `3` | `EventAlreadyExists` | Duplicate `event_id` submitted to `create_event` |
| `4` | `EventNotFound` | Unknown `event_id` queried or validated |
| `5` | `FeeModeRequired` | Free quota exhausted (`0`) and `allow_fee_mode` is `false` |
| `6` | `AttendeeRestricted` | Attendee holds `Tier::Restricted` |
| `7` | `TierBelowThreshold` | Attendee tier rank is strictly below `event.min_tier` |
| `8` | `AlreadyCheckedIn` | Duplicate `(event_id, attendee)` check-in attempt |
| `9` | `InvalidInput` | Negative fee, `trust_score > 100`, or `min_tier == Tier::Restricted` |

### 4.4 Typed Contract Events (`#[contractevent]`)

All state mutations emit typed Soroban contract events (zero deprecated `events().publish` warnings):
- `OrganizerApprovedEvent { organizer, early_adopter, free_events_granted }`
- `OrganizerRevokedEvent { organizer }`
- `EventCreatedEvent { event_id, organizer, is_free_event, fee_per_checkin }`
- `TierUpdatedEvent { attendee, new_tier, trust_score, audit_hash }`
- `CheckInValidatedEvent { event_id, attendee, tier, fee_paid }`

---

## 5. Security Architecture & Threat Model

| Risk Vector | Mitigation Implemented |
| :--- | :--- |
| **Private Key Custody (OWASP A02/A05)** | Zero private keys, secret seeds, or mnemonics exist in source code, browser storage, or Supabase. Client signing is delegated to Stellar wallets (Freighter / Stellar Wallets Kit). |
| **Frontend Secret Exposure (OWASP A05)** | LLM API keys and Supabase service-role keys are strictly server-side (`services/ai-review-auditor/.env`) and never prefixed with `VITE_`. |
| **Cross-Organizer Hijacking** | `validate_checkin` enforces both `organizer.require_auth()` and `event.organizer == organizer` plus active approval status. |
| **Fee Manipulation Mid-Event** | `event.fee_per_checkin` is locked at event creation; `set_fee_per_checkin` affects only subsequent fee-active events. |
| **Arithmetic Overflow** | Release Cargo profile enforces `overflow-checks = true` alongside `panic = "abort"`. |
| **Prompt Injection & Review Bias (OWASP A03)** | `services/ai-review-auditor` validates payloads with Zod (`^G[A-Z2-7]{55}$` Stellar key check), strips control characters, detects injection patterns (`ignore previous instructions`, `system prompt`), isolates untrusted review text in `<untrusted_review>` tags, and dampens emotive/affinity bias deterministically. |
| **Broken Access Control in DB (OWASP A01)** | Every table in `supabase/migrations/0001_meritgate_schema.sql` enforces Row-Level Security (RLS) with least-privilege `SELECT`/`INSERT` policies. |

---

## 6. Technology Stack & Repository Topology

| Layer | Technologies | Path |
| :--- | :--- | :--- |
| **Smart Contract** | Rust (`no_std`), `soroban-sdk 25.0.1`, `wasm32v1-none` | `contracts/merit_gate/` |
| **Frontend** | React 18, TypeScript 5.7 (strict), Vite 6, Tailwind CSS 3, Lucide | `frontend/` |
| **AI Review Auditor** | Node.js 22, TypeScript (`NodeNext`), Zod 3, `node:crypto` SHA-256, `node:test` | `services/ai-review-auditor/` |
| **Database** | PostgreSQL / Supabase Migrations with Row-Level Security (RLS) | `supabase/migrations/` |
| **CI / CD** | GitHub Actions (`ci.yml` + `deploy-pages.yml`) | `.github/workflows/` |

---

## 7. Continuous Integration & Verification Suite

## CI / GitHub Actions

- **Workflow:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (runs automatically on every `push` and `pull_request` to `main`, plus manual `workflow_dispatch`).
- **Actions Dashboard:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions`
- **Verification Run URL Format:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions/runs/<RUN_ID>`

Every push and pull request to `main` executes **three independent CI jobs** on `ubuntu-latest`:

1. **`soroban-contract`**:
   - `cargo test --manifest-path contracts/merit_gate/Cargo.toml --lib --locked` — executes all **13 Soroban unit & security tests**:
     - `test_manual_organizer_approval_early_adopter_vs_standard_quota`
     - `test_event_creation_consumes_free_quota_then_requires_fee_mode`
     - `test_tier_updates_with_audit_hash_and_checkin_gating`
     - `test_fee_settlement_after_free_quota_exhaustion`
     - `test_unauthorized_tier_update_and_unapproved_organizer_rejected`
     - `test_revoked_organizer_and_cross_organizer_hijack_blocked`
     - `test_input_validation_and_duplicate_event_id_rejected`
     - `test_auditor_rotation_and_fee_update_isolation`
     - `test_record_exclusion_attempt_and_three_strike_escalation`
     - `test_rehabilitate_attendee_resets_strikes_and_restores_eligibility`
     - `test_close_event_blocks_checkin_and_emits_receipt`
     - `test_settle_validation_fee_post_quota_and_guards`
     - `test_evaluate_reputation_tier_promotions_demotions_and_guards`
   - `cargo clippy --manifest-path contracts/merit_gate/Cargo.toml --lib --tests -- -D warnings` — enforces zero compiler/lint warnings.
   - `cargo build --manifest-path contracts/merit_gate/Cargo.toml --target wasm32v1-none --release` — verifies production Soroban WASM compilation.
2. **`ai-review-auditor`**:
   - `npm test` (`tsc && node --test dist/evaluator.test.js`) — verifies strict TypeScript compilation, Zod Stellar key validation, deterministic 64-char SHA-256 `auditHashHex`, emotive bias dampening, prompt-injection detection, and `Restricted` incident caps.
3. **`frontend-verification`**:
   - `npm run lint` (`tsc --noEmit`) & `npm run build` (`tsc -b && vite build`) — verifies zero TypeScript errors and clean production bundle output.

---

## 8. Version History & Release Log

MeritGate increments the minor version (`1.1`, `1.2`, `1.3`, ...) for each feature milestone:

- **`v1.1` — Curated Organizer Approval & `5 -> 3` Free Event Quota:** Implemented `MeritGateContract` atomic `__constructor`, `approve_organizer` (`5` free events for early adopters, `3` for standard), `revoke_organizer`, and quota-aware `create_event`.
- **`v1.2` — Reputation Tiers, Check-In Gating & Pay-Per-Validated-Attendee Fees:** Added `Tier` (`Restricted`, `New`, `Silver`, `Gold`), `update_attendee_tier` with `BytesN<32>` `audit_hash`, and `validate_checkin` with threshold enforcement, duplicate protection, and SAC token fee settlement.
- **`v1.3` — AI Review Auditor Service & Anti-Bias Guardrails:** Added server-side TypeScript evaluation service (`services/ai-review-auditor`) with Zod validation, bias/prompt-injection filters, deterministic SHA-256 audit hashing, HTTP API, and unit tests.
- **`v1.4` — Editorial Precision-Ledger Frontend & Supabase RLS Schema:** Built responsive 3-view UI (`Organizer Console`, `Attendee Pass`, `Verification Ledger`) on `#F7F5F0` editorial palette and PostgreSQL schema (`0001_meritgate_schema.sql`) with strict RLS policies.
- **`v1.5` — GitHub Pages Automated Deployment:** Added `.github/workflows/deploy-pages.yml` and conditional Vite `base` path for automated Pages publication.
- **`v1.6` — Audit Hardening, Typed Contract Events & Full Multi-Stack CI:** Upgraded contract events to `#[contractevent]` (zero warnings), expanded Soroban security test suite to 8 tests (revocation, cross-organizer hijack, input bounds, auditor rotation, fee isolation), and added `.github/workflows/ci.yml` covering Rust/WASM, Clippy, AI Auditor, and Frontend builds.
- **`v1.7` — Live Stellar Testnet Deployment & On-Chain Verification:** Compiled optimized Soroban WASM (`15,679 bytes`), deployed `MeritGateContract` atomically on Stellar Testnet, and executed a verified on-chain `approve_organizer` transaction emitting `OrganizerApprovedEvent`.
- **`v1.8` — Vercel Production Frontend Deployment:** Added `frontend/vercel.json` with SPA routing and deployed the MeritGate editorial frontend to Vercel production wired to the live Stellar Testnet `Contract ID`.
- **`v1.9` — Organizer UI Cleanup & Built-In Help Center:** Removed provisional "Manually Approved" UI badge wording in favor of a clean `Verified Organizer` indicator, and added an interactive Help & Troubleshooting modal plus direct email support (`pablosebastian.gomez@bue.edu.ar`).
- **`v1.10` — New On-Chain Function `record_exclusion_attempt` & 3-Strike Escalation:** Added `pub fn record_exclusion_attempt` in `contracts/merit_gate` (verifying attendee ineligibility, incrementing `EventRecord.excluded_attempts` and `AttendeeRecord.excluded_attempts`, automatically escalating repeat offenders `>= 3` to `Tier::Restricted` with `trust_score <= 25`, and emitting `CheckInExcludedEvent`), covered by unit test `test_record_exclusion_attempt_and_three_strike_escalation` (9/9 tests passing) and deployed + invoked live on Stellar Testnet.
- **`v1.11` — New On-Chain Function `rehabilitate_attendee` (Multi-Actor Testnet Flow):** Added `pub fn rehabilitate_attendee` in `contracts/merit_gate` (auditor/admin-only rehabilitation of `Tier::Restricted` attendees back to `Tier::New` with `trust_score = 50`, strike counter reset, non-zero `audit_hash` enforcement, `AttendeeNotRestricted` error guard, and `AttendeeRehabilitatedEvent`), covered by unit test `test_rehabilitate_attendee_resets_strikes_and_restores_eligibility` (10/10 tests passing) and verified live on Stellar Testnet with separate `meritgate-admin`, `meritgate-organizer`, and `meritgate-attendee` accounts.
- **`v1.12` — New On-Chain Function `close_event` & Event Lifecycle Freeze (Live on Stellar Testnet):** Added `pub fn close_event` in `contracts/merit_gate` (organizer-authenticated closure anchoring a non-zero `closing_hash`, marking `EventRecord.closed = true`, blocking subsequent `validate_checkin` and `record_exclusion_attempt` calls with `EventAlreadyClosed`, emitting `EventClosedEvent`, and returning `EventClosureReceipt`), covered by unit test `test_close_event_blocks_checkin_and_emits_receipt` (11/11 tests passing, 0 warnings) and verified live on Stellar Testnet with separate `meritgate-admin` and `meritgate-organizer` accounts.
- **`v1.13` — Live Soroban Testnet RPC Read Integration (Vercel-Ready):** Added `@stellar/stellar-sdk` read-only simulation client (`frontend/src/lib/sorobanClient.ts`), `useSorobanState` hook, and `TestnetStatusBar` across all three views (`Organizer Console`, `Attendee Pass`, `Verification Ledger`) with explicit `Live Testnet RPC` vs `Preview / Fallback` badging, copy/explorer contract links, manual refresh, and custom `G...` / Event ID inspection.
- **`v1.14` — New On-Chain Function `settle_validation_fee` (Live SAC XLM Transfer on Testnet):** Added `pub fn settle_validation_fee(env, organizer, event_id, settlement_id, validated_units)` in `contracts/merit_gate` (post-free-quota SAC token transfer to treasury, `NoPendingFees` / `AlreadySettled` / `EventAlreadyClosed` guards, `FeeSettlementReceipt`, and `ValidationFeeSettledEvent`), covered by `test_settle_validation_fee_post_quota_and_guards` (12/12 tests passing, 0 Clippy warnings) and verified live on Stellar Testnet with real XLM transfer.
- **`v1.15` — New On-Chain Function `evaluate_reputation_tier` (Deterministic Tier Promotion/Demotion on Testnet):** Added `pub fn evaluate_reputation_tier(env, caller, attendee, review_score, audit_hash)` in `contracts/merit_gate` (deterministic trust-score blending with validated check-in bonus and exclusion-strike penalty, rejecting unauthorized callers, zero `audit_hash`, and `Restricted` attendees, persisting `ReputationEvaluationReceipt` and emitting `ReputationTierEvaluatedEvent`), covered by `test_evaluate_reputation_tier_promotions_demotions_and_guards` (13/13 tests passing, 0 Clippy warnings) and verified live on Stellar Testnet promoting `meritgate-attendee` `New → Silver`.
- **`v1.16` — Runtime Contract Selector (`localStorage`) & `v1.15` Default Contract:** Set `CAAV6WTQ3R66NFTUSARSAWCTRCLYMOIWYX63IXQHPR2S43CX2FGJO4P3` (`v1.15`) as the default Testnet contract fallback and added a runtime deployment preset switcher + custom `C...` Contract ID input persisted in `localStorage` (with one-click reset to `v1.15`) inside `TestnetStatusBar`, eliminating the need to edit Vercel env vars or redeploy when testing contract versions.
- **`v1.17` — Versioned Deployment Manifest (`testnetDeployments.json`) & Vercel Build Hardening:** Added `frontend/src/config/testnetDeployments.json` driving the default Testnet Contract ID and per-deployment `defaultEventId` automatically (latest `v1.15` selected by default), and pinned `installCommand: "npm ci"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"` in `frontend/vercel.json`.
- **`v1.18` — Vite Bundle Code-Splitting (`manualChunks`):** Split `@stellar/*`, `react-vendor`, and `icons-vendor` into dedicated cacheable chunks in `frontend/vite.config.ts`, reducing the main application bundle from `812 kB` to `62 kB` (`16.6 kB` gzip) with zero build warnings.

---

## Live Deployments & Stellar Testnet Verification

- **Vercel Production App:** https://frontend-roan-one-69.vercel.app
- **GitHub Repository:** https://github.com/pablosebastiangomez-dev/MeritGate

The `MeritGateContract` WASM (`15,679 bytes` optimized, `wasm32v1-none`) is deployed and verified live on **Stellar Testnet (`Test SDF Network ; September 2015`)**:

| Artifact / Action | Value | Explorer Verification |
| :--- | :--- | :--- |
| **Contract ID** | `CD25DDXJCYBF72GGIKAE55R6OGIRQ77RGJKUBYU6N3TEYMJYZI7LNFTZ` | [Stellar Lab Contract](https://lab.stellar.org/r/testnet/contract/CD25DDXJCYBF72GGIKAE55R6OGIRQ77RGJKUBYU6N3TEYMJYZI7LNFTZ) |
| **WASM Hash** | `3cc983edfe385ecd9d2650736c4332b0f2e79a35bbee5fb6e2dd513ca2d2035e` | — |
| **Fee Token (Native XLM SAC)** | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | — |
| **Contract Deploy TX Hash** | `e7c6ad0614443c6f2c655f264b1f0f72f68ad4985814b428cba9be06c7e462ed` | https://stellar.expert/explorer/testnet/tx/e7c6ad0614443c6f2c655f264b1f0f72f68ad4985814b428cba9be06c7e462ed |
| **Live `approve_organizer` TX Hash** | `ddb32c665256374737fc2ce6b4ab3c6d3beb3332d4c587c2073a7687fa71ea04` | https://stellar.expert/explorer/testnet/tx/ddb32c665256374737fc2ce6b4ab3c6d3beb3332d4c587c2073a7687fa71ea04 |

Verified on-chain output of `approve_organizer` (`early_adopter: true`):
```json
{"approved":true,"early_adopter":true,"events_created":0,"free_events_granted":5,"free_events_remaining":5}
```

### Stellar Testnet Verification — New Functions

- **New Public Function:** `pub fn record_exclusion_attempt(env, organizer, event_id, attendee) -> Result<ExclusionReceipt, MeritGateError>`
- **Contract ID (`v1.10` WASM `f0b2f0be...7a2b4be`, 17,724 bytes):** `CDEMD2LGRAGBEY35CBPS6ILPMDTLNAFC2MUPFFV5HTQ6DMDDJBAYX6A6`
- **Deploy TX Hash:** `9193ccbb13a40f9089a1dc7e38772ed37cb47351387076c20146803b3ba8e491` ([Stellar Expert](https://stellar.expert/explorer/testnet/tx/9193ccbb13a40f9089a1dc7e38772ed37cb47351387076c20146803b3ba8e491))
- **Live `record_exclusion_attempt` TX Hash:** `147d0c5dad6aa339c7cfeec974066137e0bf9660ebb7e7e77508466ece28e396`
- **Stellar Expert Verification URL:** https://stellar.expert/explorer/testnet/tx/147d0c5dad6aa339c7cfeec974066137e0bf9660ebb7e7e77508466ece28e396
- **Verified On-Chain Event & Receipt:**
  ```json
  {"attendee":"GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO","escalated_to_restricted":false,"event_id":1,"organizer":"GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO","tier_at_attempt":1,"timestamp":1797074227,"total_excluded_attempts":1}
  ```

#### 2. `rehabilitate_attendee` (`v1.11` — Multi-Actor Testnet Verification)
- **New Public Function:** `pub fn rehabilitate_attendee(env, caller, attendee, audit_hash) -> Result<RehabilitationReceipt, MeritGateError>`
- **Contract ID (`v1.11` WASM `c8da7a3b...22143f`, 19,378 bytes):** `CAYNXF2G42XABEF6NUQNICUGL6X3ORTSJWEKAK5OOCNEEY72TMQ2BH3Y`
- **Deploy TX Hash:** `a913616c6bf21cf91aded3f583ad59c32c880a0f73b4989e941a183131e8343b` ([Stellar Expert](https://stellar.expert/explorer/testnet/tx/a913616c6bf21cf91aded3f583ad59c32c880a0f73b4989e941a183131e8343b))
- **Separate Testnet Accounts Used:**
  - `meritgate-admin`: `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO`
  - `meritgate-organizer`: `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW`
  - `meritgate-attendee`: `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR`
- **Live `rehabilitate_attendee` TX Hash:** `801947825c62ca8de5463473a754436e0ec1050e953f50ee764ffcfa46a37272`
- **Stellar Expert Verification URL:** https://stellar.expert/explorer/testnet/tx/801947825c62ca8de5463473a754436e0ec1050e953f50ee764ffcfa46a37272
- **Verified On-Chain Event & Receipt:**
  ```json
  {"attendee":"GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR","audit_hash":"abababababababababababababababababababababababababababababababab","new_tier":1,"new_trust_score":50,"previous_excluded_attempts":0,"rehabilitated_by":"GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO","timestamp":1797074862}
  ```

#### 3. `close_event` (`v1.12` — Multi-Actor Testnet Verification)
- **New Public Function:** `pub fn close_event(env, organizer, event_id, closing_hash) -> Result<EventClosureReceipt, MeritGateError>`
- **Contract ID (`v1.12` WASM `3125c745...702aa`, 21,261 bytes):** `CCU4CROZUQEJS4CUGMCOOH5EFH5W6URSGYYJ7UBFVHB6HIG5RSLXRCWO`
- **Deploy TX Hash:** `ba2a4504f9ab30732cfea28418162a5d3a5db422631f1789a34969d6e2779fc8` ([Stellar Expert](https://stellar.expert/explorer/testnet/tx/ba2a4504f9ab30732cfea28418162a5d3a5db422631f1789a34969d6e2779fc8))
- **Live `close_event` TX Hash:** `d2d5e422827afca05c8395d4f46fd7fc2f66f841e89b595582a75a24b977ba9a`
- **Stellar Expert Verification URL:** https://stellar.expert/explorer/testnet/tx/d2d5e422827afca05c8395d4f46fd7fc2f66f841e89b595582a75a24b977ba9a
- **Verified On-Chain Event & Receipt:**
  ```json
  {"closed_at":1797076432,"closing_hash":"fefefefefefefefefefefefefefefefefefefefefefefefefefefefefefefefe","event_id":1,"excluded_attempts":0,"fees_collected":"0","organizer":"GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW","validated_checkins":0}
  ```

#### 4. `settle_validation_fee` (`v1.14` — Multi-Actor Testnet SAC Transfer Verification)
- **New Public Function:** `pub fn settle_validation_fee(env, organizer, event_id, settlement_id, validated_units) -> Result<FeeSettlementReceipt, MeritGateError>`
- **Contract ID (`v1.14` WASM `11f12d26...4bf19c2a`, 24,523 bytes):** `CAPHTYZJT2J2YYDX6FJ2S5XQRH2LSBHCYLX5HVHMYKCEFO66RQXYC2Y2`
- **Deploy TX Hash:** `63120251eb501a5677e7f421062282690ec7b4519365eb01a26c8af5fb914878` ([Stellar Expert](https://stellar.expert/explorer/testnet/tx/63120251eb501a5677e7f421062282690ec7b4519365eb01a26c8af5fb914878))
- **Live `settle_validation_fee` TX Hash:** `b8caa175934c404612ec0bc0eddee57a51c7f8e83243ac6b9088ba69f8064a4f`
- **Stellar Expert Verification URL:** https://stellar.expert/explorer/testnet/tx/b8caa175934c404612ec0bc0eddee57a51c7f8e83243ac6b9088ba69f8064a4f
- **Verified On-Chain SAC Transfer & Receipt (`1,000,000 stroops` = `0.10 XLM`):**
  ```json
  {"amount_paid":"1000000","event_id":4,"organizer":"GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW","settlement_id":1,"timestamp":1797167152,"treasury":"GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO","validated_units":2}
  ```

#### 5. `evaluate_reputation_tier` (`v1.15` — Multi-Actor Testnet Verification)
- **New Public Function:** `pub fn evaluate_reputation_tier(env, caller, attendee, review_score, audit_hash) -> Result<ReputationEvaluationReceipt, MeritGateError>`
- **Contract ID (`v1.15` WASM `40fc1084...331313`, 27,168 bytes):** `CAAV6WTQ3R66NFTUSARSAWCTRCLYMOIWYX63IXQHPR2S43CX2FGJO4P3`
- **Deploy TX Hash:** `62cfde8e49a837dd02ac69a9e629508ac9bb82fbb1052dac83a0bc3be277ae15` ([Stellar Expert](https://stellar.expert/explorer/testnet/tx/62cfde8e49a837dd02ac69a9e629508ac9bb82fbb1052dac83a0bc3be277ae15))
- **Live `evaluate_reputation_tier` TX Hash:** `10ad8b4c79b5d0bb4ae19ef75032fa240531784aafbc88b9640eb06b3bbc6f1b`
- **Stellar Expert Verification URL:** https://stellar.expert/explorer/testnet/tx/10ad8b4c79b5d0bb4ae19ef75032fa240531784aafbc88b9640eb06b3bbc6f1b
- **Verified On-Chain Event & Receipt (`New (1) → Silver (2)`, `trust_score: 50 → 73`):**
  ```json
  {"attendee":"GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR","audit_hash":"a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1","evaluated_by":"GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO","excluded_attempts":0,"new_score":73,"new_tier":2,"previous_score":50,"previous_tier":1,"timestamp":1797167822,"validated_checkins":1}
  ```

---

## 9. Local Verification & Stellar Testnet Deployment

### Local Commands
```bash
# 1. Soroban Smart Contract Unit & Security Tests
cd contracts/merit_gate
cargo test --lib

# 2. AI Review Auditor Service Tests
cd services/ai-review-auditor
cp .env.example .env
npm ci && npm test

# 3. Frontend Typecheck & Production Build
cd frontend
cp .env.example .env
npm ci && npm run lint && npm run build
```

### Vercel Build Settings & Environment Variables (`frontend/`)

Configure **Vercel → Project Settings → Build & Development Settings** (also pinned in `frontend/vercel.json` so `vite build` never fails with exit code `127`):
- **Root Directory:** `frontend`
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

Default Contract ID and Event ID are loaded automatically from `frontend/src/config/testnetDeployments.json` (latest entry `v1.15`). Optional `VITE_*` overrides in **Vercel → Project Settings → Environment Variables** (never expose private keys or LLM secrets with `VITE_`):

| Variable | Recommended Testnet Value |
| :--- | :--- |
| `VITE_SOROBAN_RPC_URL` | `https://soroban-testnet.stellar.org` |
| `VITE_STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` |
| `VITE_SOROBAN_CONTRACT_ID` | `CAAV6WTQ3R66NFTUSARSAWCTRCLYMOIWYX63IXQHPR2S43CX2FGJO4P3` *(v1.15 default — can also be switched at runtime in the UI via `localStorage` without redeploying)* |
| `VITE_DEFAULT_ADMIN_ADDRESS` | `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO` |
| `VITE_DEFAULT_ORGANIZER_ADDRESS` | `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW` |
| `VITE_DEFAULT_ATTENDEE_ADDRESS` | `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR` |
| `VITE_DEFAULT_EVENT_ID` | `1` |

### Stellar Testnet Deployment Checklist
```bash
# Build optimized WASM contract
cd contracts/merit_gate
stellar contract build

# TODO: Deploy to Stellar Testnet with atomic __constructor arguments:
#   --admin <ADMIN_PUBLIC_KEY>
#   --auditor <AI_AUDITOR_PUBLIC_KEY>
#   --treasury <TREASURY_PUBLIC_KEY>
#   --fee_token <SAC_TOKEN_CONTRACT_ID>
#   --fee_per_checkin <FEE_IN_STROOPS>
# Then populate VITE_MERITGATE_CONTRACT_ID in frontend/.env
# and MERITGATE_CONTRACT_ID in services/ai-review-auditor/.env
```
