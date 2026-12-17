# MeritGate

**Verifiable Event Reputation Protocol, Curated Organizer Gating & AI-Audited Check-In Ledger on Stellar Soroban**

[![MeritGate CI](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/deploy-pages.yml)

- **Repository:** `https://github.com/pablosebastiangomez-dev/MeritGate`
- **Production App (Vercel):** `https://frontend-roan-one-69.vercel.app`
- **Active Testnet Contract (`v1.20`):** `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` ([Stellar Lab](https://lab.stellar.org/r/testnet/contract/CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK))
- **Support Contact:** `pablosebastian.gomez@bue.edu.ar`

---

## 1. What is MeritGate?

**MeritGate** is a Stellar Soroban protocol and warm editorial verification app that lets curated event organizers enforce portable, verifiable attendee reputation (`Oro`, `Plata`, `Nuevo`, `Restringido`) at check-in, run AI-audited post-event reviews anchored by SHA-256 hashes, and settle pay-per-validated-attendee micro-fees on **Stellar Testnet** after an organizer's free event quota (`5 → 3`) is used.

- **Zero crypto jargon on primary screens:** Everyday Spanish UX (`Bienvenido a MeritGate.`), strict role separation (`Soy organizador` vs. `Soy asistente`), pseudonymized demo guests, and `Opciones técnicas` collapsed by default in the footer.
- **Zero private key custody:** Read-only Soroban RPC simulations run with zero fees and zero keys; wallet connections and Testnet XLM payments (`memo: SHIP-S97KF8`) delegate signing strictly to **Freighter**.

---

## 2. Product Showcase

All screenshots are served directly from [`./frontend/public/screenshots/`](./frontend/public/screenshots/):

### MVP Role Entry Gate (`Bienvenido a MeritGate.`)
![MeritGate MVP Role Entry Gate showing Soy organizador and Soy asistente choices](./frontend/public/screenshots/Captura%20de%20pantalla%202026-12-17%20044520.png)
*Clean, event-agnostic entry screen with strictly two role choices (`Soy organizador` vs. `Soy asistente`), a transparent MVP role-selector notice, and direct access to `Privacidad y Términos`.*

### Organizer Dashboard (`Panel de Organizador`)
![MeritGate Organizer Dashboard with live Meridian Builders BA check-in card and operational modules](./frontend/public/screenshots/Captura%20de%20pantalla%202026-12-17%20044545.png)
*2-tier organizer console featuring live door accreditation progress (`Meridian Builders · BA`), pseudonymized guest badges, free event quota (`4 de 5 disponibles`), inline minimum access tier selector (`Nuevo / Plata / Oro`), post-event review trigger, and the collapsed `Opciones técnicas` Stellar drawer in the footer.*

### Attendee Personal Pass (`Mi Pase de Asistente`)
![MeritGate Attendee Personal Pass displaying golden PASE PERSONAL card, upcoming events, and attendance history](./frontend/public/screenshots/Captura%20de%20pantalla%202026-12-17%20044621.png)
*Strictly confidential personal pass view showing the attendee's own tier (`Nivel Oro`, `94/100`, `9` confirmed attendances), eligible upcoming events (`Próximos Encuentros`), and personal attendance history (`Mi Historial de Asistencia`) with zero exposure of other attendees' evaluations.*

---

## 3. Run Locally in ~5 Minutes

### Prerequisites
- **Node.js `20+`** and **`npm`** (tested with Node 22)
- **Git**
- *(Optional)* **[Freighter Wallet](https://www.freighter.app/)** browser extension switched to **Stellar Testnet** to test live wallet connection and Testnet XLM payments
- *(Optional, for contract work only)* Rust toolchain + `stellar-cli` (`contracts/merit_gate`)

### Step-by-Step Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/pablosebastiangomez-dev/MeritGate.git
   cd MeritGate
   ```

2. **Install frontend dependencies:**
   ```bash
   npm --prefix frontend install
   ```

3. **Configure environment variables safely (optional — `v1.20` Testnet defaults work out of the box):**
   The frontend automatically loads the active `v1.20` Stellar Testnet contract ID and event ID from [`frontend/src/config/testnetDeployments.json`](./frontend/src/config/testnetDeployments.json). To override RPC endpoints or addresses locally, copy the template into a gitignored `.env.local` file:
   ```bash
   # macOS / Linux
   cp frontend/.env.example frontend/.env.local

   # Windows PowerShell
   Copy-Item frontend/.env.example frontend/.env.local
   ```
   > **Security rule:** Never commit `.env` or `.env.local` (both are ignored in `.gitignore`), and never put private keys, secret seeds, LLM API keys, or Supabase service-role keys in `VITE_*` variables.

4. **Verify TypeScript types and production build:**
   ```bash
   npm --prefix frontend run lint
   npm --prefix frontend run build
   ```

5. **Start the local development server:**
   ```bash
   npm --prefix frontend run dev
   ```
   Open **`http://localhost:5173`** in your browser. Expand **`Opciones técnicas`** in the footer to inspect live Soroban Testnet RPC reads, connect **Freighter**, or send a Testnet payment (`SHIP-S97KF8`).

---

## 4. How MeritGate Connects to Stellar (Zero Private Key Custody)

```mermaid
flowchart LR
    UI["React + Vite Frontend\n(meritgate-frontend)"]
    FR["@stellar/freighter-api\n(Freighter Browser Wallet\nZero Private Key Custody)"]
    RPC["Soroban Testnet RPC\n(soroban-testnet.stellar.org)\nContract v1.20 · CDQXXK...FSVK"]
    HOR["Horizon Testnet API\n(horizon-testnet.stellar.org)"]
    EXP["Stellar Expert\n(stellar.expert/explorer/testnet)"]

    UI -->|"1. Read-only contract simulations\n(@stellar/stellar-sdk, 0 fees, 0 keys)"| RPC
    UI -->|"2. Request address, network & TX signature\n(never exposes secret keys)"| FR
    FR -->|"3. Signed XDR (TESTNET)"| UI
    UI -->|"4. Fetch XLM balance & submit signed payment\n(memo: SHIP-S97KF8)"| HOR
    HOR -->|"5. Confirmed txHash & ledger"| UI
    UI -.->|"6. Public TX & contract audit link"| EXP
```

- **Read-Only On-Chain State:** `sorobanClient.ts` simulates `get_config`, `get_organizer`, `get_event`, `get_attendee`, and `check_eligibility` against Soroban Testnet RPC using unfunded simulation accounts (`Account(pubKey, '0')`).
- **Wallet Signing via Freighter:** `stellarWallet.ts` uses `@stellar/freighter-api` (`isConnected`, `isAllowed`, `getAddress`, `getNetwork`, `signTransaction`) so private keys never leave the user's Freighter extension.
- **Horizon & Stellar Expert Verification:** Live Testnet XLM balances and `Operation.payment` submissions run through Horizon Testnet, returning a verifiable `txHash` linked directly to **Stellar Expert**.

---

## 5. Core Protocol & Financial Invariants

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

## 6. Full System Architecture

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

## 7. End-to-End Testnet Walkthrough (3-Minute Verification)

Reviewers and developers can verify MeritGate live on Stellar Testnet in under three minutes using the production app (`https://frontend-roan-one-69.vercel.app`):

### Step 1: Role-Scoped Entry Gate & Technical Drawer (Zero Wallet Required)
1. Open `https://frontend-roan-one-69.vercel.app`. On initial load, MeritGate presents the clean, event-agnostic MVP entry screen (**`Bienvenido a MeritGate.`**) with strictly two choices (**`Soy organizador`** vs. **`Soy asistente`**) plus **`Privacidad y Términos`** in the header.
2. Select **`Soy organizador`** (or **`Soy asistente`**) to enter the strictly scoped dashboard; use **`Cambiar rol (MVP)`** in the header anytime to switch perspectives.
3. Expand **`Opciones técnicas`** in the footer to inspect live Soroban Testnet RPC reads (`get_config`, `get_organizer`, `get_event`, `get_attendee`, `check_eligibility` against `https://soroban-testnet.stellar.org`), confirm **`Testnet RPC en vivo`** is active on **`v1.20`** (`CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK`, **`Evento #3001`**), or open **`Contrato y RPC`** to switch presets (`v1.20` → `v1.10`) or custom `C...`/`G...` addresses.

### Step 2: Connect Freighter on `TESTNET` & Send a Live Testnet Payment (`SHIP-S97KF8`)
1. Inside **`Opciones técnicas`**, click **`Conectar billetera`** (or click **`Pagar Testnet`** directly) and approve the site connection in **Freighter** (`@stellar/freighter-api`). If Freighter is on `PUBLIC`/`MAINNET`, use **`Cambiar a Testnet`** + **`Re-verificar`** after switching Freighter's network dropdown to `Testnet`.
2. Verify your truncated `G...` address and live **Testnet XLM balance** from Horizon (`https://horizon-testnet.stellar.org/accounts/<G...>` — unfunded `404` accounts display `0.00 XLM · Sin fondos Testnet` with a direct Friendbot link).
3. In **`Pagar Testnet`** (`TestnetPaymentModal.tsx`), verify destination (`Usar Tesorería` / `Enviarme a mí`), amount, and default plain-text memo **`SHIP-S97KF8`**, click **`Firmar y Enviar Pago Testnet`**, sign in Freighter, and copy/open the confirmed `txHash` and **`https://stellar.expert/explorer/testnet/tx/<txHash>`** link.

### Step 3: Walk Through Organizer & Attendee Dashboards
1. **Panel de Organizador (`Soy organizador`):** Review the 2-tier dashboard (Hero + live `Meridian Builders · BA` poster with pseudonymized demo guests + 3 actionable operational modules: `Cupo de eventos`, inline `Regla de acceso activa`, and `Evaluación post-evento`), open **`Abrir control de ingreso`** (search, filters, `Marcar asistencia` vs. `Evaluar invitado`, prominent bottom `← Volver al Inicio`) and **`Evaluar participación`**, plus **`Historial del Evento`**.
2. **Pase de Asistente (`Soy asistente`):** Review the strictly confidential personal pass (`PASE PERSONAL` with golden Meridian linework, 3 summary cards, `Próximos Encuentros`, and `Mi Historial de Asistencia`) with zero exposure of other attendees' evaluations.
3. **Privacidad y Términos:** Open **`Privacidad`** (header) or **`Privacidad y Términos`** (footer) to review data minimization, pseudonymization, access boundaries, and prior consent principles.

---

## 8. Soroban Smart Contract Specification (`contracts/merit_gate`)

- **SDK & Toolchain:** `soroban-sdk = "25.0.1"`, `#![no_std]`, Rust Edition 2021, compiled to `wasm32v1-none` with `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `overflow-checks = true`, `strip = "symbols"`, and `panic = "abort"`.
- **Latest Compiled Artifact (`v1.20`):** `29,555 bytes` optimized WASM (`0c6007601d0dd6a14ba0348e411ec7c85f8d99cd3db3a933445a20839b7cd531`), **21 exported functions**, **0 Clippy warnings**, **14/14 unit tests passing**.
- **Atomic Initialization:** Uses Soroban Protocol 22+ `__constructor(admin, auditor, treasury, fee_token, fee_per_checkin)` to prevent front-running between deployment and initialization.

### 8.1 Storage Layout (`DataKey`)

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

### 8.2 Authorization & Access Control Matrix (All 21 Exported Functions)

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

### 8.3 Canonical Error Codes (`MeritGateError`)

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

### 8.4 Typed Contract Events (`#[contractevent]`)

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

### 8.5 Deterministic On-Chain Scoring Formula (`evaluate_reputation_tier`)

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

## 9. Security Architecture & Threat Model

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

## 10. Current Scope, Security Boundaries & Roadmap to Mainnet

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

## 11. Frontend Architecture, Soroban RPC & Bundle Optimization (`frontend/`)

- **E4C-Inspired Warm Editorial UI, Spanish Localization & Meridian Lisbon Geometry:**
  - **Color & Surface Discipline:** Warm off-white editorial canvas (`#F7F6F1` paper, `#FCFBF7` surface, `#FFFFFF` elevated rounded-2xl cards with soft shadows), subtle `#E5E2D9` hairlines, high-contrast charcoal ink (`#111827`), emerald `#15803D` active indicators, and sweeping Meridian Lisbon-inspired golden curved linework (`#C89D3C`).
  - **Typography & Iconography:** **Plus Jakarta Sans** (`500/600/700`) for display headings paired with italic underlined **Instrument Serif** accents, **Inter** for everyday Spanish UI copy (zero intimidating crypto jargon on primary screens), **JetBrains Mono** (`tabular-nums`) for technical controls/metrics, and uniform `1.75` Lucide stroke weights.
  - **Strict MVP Role Entry Gate & Role-Scoped Views:**
    1. **MVP Role Entry Gate (`RoleEntryGate.tsx`):** Clean, event-agnostic welcome screen (`Bienvenido a MeritGate.`) showing exclusively **`Soy organizador`** and **`Soy asistente`** on initial load, with a transparent MVP selector notice and `Privacidad y Términos` access.
    2. **Organizer Dashboard (`OrganizerConsole.tsx`):** 2-tier layout with an uncluttered Hero + live `Meridian Builders · BA` poster and 3 actionable operational modules (`Cupo de eventos`, inline `Regla de acceso activa` selector `Nuevo / Plata / Oro`, and `Evaluación post-evento`), plus dedicated `Check-In` (attendance point strip, search, quick filters, `Marcar asistencia` vs. `Evaluar invitado` switcher, per-row eligibility reasons, 40px score micro-bars) and `Post-Evento` tabs with a prominent bottom **`← Volver al Inicio`** button.
    3. **Attendee Dashboard (`AttendeePass.tsx`):** Strictly confidential personal pass view (matching 2-tier Hero + golden `PASE PERSONAL` card + 3 summary modules + `Próximos Encuentros` & `Mi Historial de Asistencia`) with zero exposure of other attendees' scores or evaluations.
    4. **Event History (`VerificationLedger.tsx`), Privacy & Terms (`PrivacyTermsModal.tsx`), & Help Center (`HelpSupportModal.tsx`):** Activity KPIs and filterable ledger (`Historial del Evento`), plain-Spanish data minimization/consent/access-boundary modal (`Privacidad y Términos`), and troubleshooting modal with direct email support (`pablosebastian.gomez@bue.edu.ar`).
    5. **Privacy-First Demo Data (`mockLedger.ts`):** All demo cards use pseudonymized identifiers (`Invitado #01 · Pase Verificado`, etc.) rather than real personal names paired with behavioral scores.
- **Progressive Disclosure Technical Drawer (`Opciones técnicas` in `App.tsx` + `TestnetStatusBar.tsx`):**
  - Keeps all technical controls (`Testnet RPC en vivo`, `v1.20` default auto-migrated via `meritgate:defaultVersion`, `Contrato y RPC` preset/custom inspector, `Sincronizar`, `Conectar billetera`, and `Pagar Testnet`) collapsed by default in the footer so non-technical testers get a distraction-free experience while reviewers have full Soroban/Freighter access in one click.
- **Stellar Wallet Connection (Freighter) & Live Testnet Payment (`stellarWallet.ts`, `useStellarWallet.ts`, `TestnetPaymentModal.tsx`):**
  - Integrates `@stellar/freighter-api` (`v6.0.1`) with strictly passive mount restore (`isConnected`, `isAllowed`, `getAddress`, `readFreighterNetwork` with `getNetworkDetails` fallback — never triggering interactive prompts on load), scoped rejection notices (`errorScope`), single-instance `WatchWalletChanges` cleanup, and Horizon Testnet XLM balance (`0.00 XLM · Sin fondos Testnet` + Friendbot link).
  - Robust Testnet detection (`isTestnetNetwork` matching `'TESTNET'`, `'testnet'`, and `'Test SDF Network ; September 2015'`) with **`Cambiar a Testnet`** + **`Re-verificar`** guidance when Freighter is on `PUBLIC`.
  - **In-App Testnet Payment (`TestnetPaymentModal.tsx`):** Builds native XLM payments via `@stellar/stellar-sdk` (`Horizon.Server` + `Operation.payment` + plain-text `Memo.text('SHIP-S97KF8')`), delegates signing strictly to Freighter (`signTransaction`, zero private key custody), waits for Horizon ledger confirmation, displays the plain-text memo, full copyable `txHash`, and direct **`https://stellar.expert/explorer/testnet/tx/<txHash>`** link, and logs confirmed payments in `Historial del Evento`.
- **Vite Code-Splitting (`frontend/vite.config.ts`):**
  - `manualChunks` splits `@stellar/stellar-sdk` + `@stellar/freighter-api`, `@stellar/stellar-base`, `react-vendor`, and `icons-vendor` into dedicated cacheable chunks, keeping the main entry bundle at **`131.04 kB`** (`31.00 kB` gzip) with **0 build warnings**.

---

## 12. Technology Stack & Repository Topology

| Layer | Technologies | Path |
| :--- | :--- | :--- |
| **Smart Contract** | Rust (`no_std`), `soroban-sdk 25.0.1`, `wasm32v1-none` | `contracts/merit_gate/` |
| **Frontend** | React 18, TypeScript 5.7 (strict), Vite 6, Tailwind CSS 3, `@stellar/stellar-sdk`, `@stellar/freighter-api`, Lucide | `frontend/` |
| **Deployment Manifest** | Versioned JSON manifest driving default Contract ID & Event ID | `frontend/src/config/testnetDeployments.json` |
| **AI Review Auditor** | Node.js 22, TypeScript (`NodeNext`), Zod 3, `node:crypto` SHA-256, `node:test` | `services/ai-review-auditor/` |
| **Database** | PostgreSQL / Supabase Migrations with Row-Level Security (RLS) | `supabase/migrations/0001_meritgate_schema.sql` |
| **CI / CD** | GitHub Actions (`ci.yml`, `deploy-pages.yml`) + Vercel (`frontend/vercel.json`) | `.github/workflows/`, `frontend/vercel.json` |

---

## 13. Continuous Integration & Verification Suite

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

## 14. Complete Version History (`v1.1` → `v1.20`)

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
- **`v1.18` — Vite Bundle Code-Splitting (`manualChunks`):** Split `@stellar/*`, `react-vendor`, and `icons-vendor` into dedicated chunks, reducing the main app bundle from `812.54 kB` to `62.10 kB` (`16.57 kB` gzip) at `v1.18` (currently **`131.04 kB`** / `31.00 kB` gzip after wallet payment, Spanish localization, role gate, and editorial redesign) with zero build warnings.
- **`v1.19` — Stellar Wallet (Freighter) Connection & Live Testnet XLM Balance:** Added zero-custody Freighter wallet detection, persistent session restore, live Horizon Testnet XLM balance (with graceful `404` unfunded handling), network mismatch warnings, and one-click `Use Connected Wallet` inspector integration across all three views.
- **`v1.20` — New On-Chain Function `assign_event_co_organizer` (Delegated Event Co-Organizers):** Added `assign_event_co_organizer` + `get_event_co_organizer` with `CoOrganizerAssignmentReceipt`, `CoOrganizerAssignedEvent`, `DataKey::EventCoOrganizer`, `AlreadyAssigned = 14`, unit test (`14/14`), and dedicated multi-actor Testnet TX (`0ea821d4…4abcb5`).
- **Post-`v1.20` UX, Payment, Privacy & Editorial Redesign (on `main`, active contract `v1.20`):**
  - **In-App Freighter Testnet Payment ("Pago al toque" `SHIP-S97KF8`):** Added `sendTestnetXlmPayment` (`Horizon.Server` + `Memo.text('SHIP-S97KF8')` + Freighter `signTransaction`), `TestnetPaymentModal.tsx` with plain-text memo, full copyable `txHash`, Stellar Expert link, robust `isTestnetNetwork` + `getNetworkDetails` fallback, `Cambiar a Testnet` / `Re-verificar` UX, and passive-only mount restore with scoped rejection notices (`errorScope`).
  - **Full Spanish Localization & E4C + Meridian Lisbon Redesign:** Localized 100% of the UI to plain, everyday Spanish (`index.html` `lang="es"`, `Oro`/`Plata`/`Nuevo`/`Restringido` labels), introduced warm `#F7F6F1` editorial styling with `Instrument Serif` accents and `#C89D3C` curved Meridian linework, and tucked all technical RPC/wallet controls inside a collapsed-by-default `Opciones técnicas` footer drawer.
  - **Strict MVP Role Gate & Mission 06 Privacy Guardrails:** Added `RoleEntryGate.tsx` (`Bienvenido a MeritGate.` with strictly `Soy organizador` vs. `Soy asistente`), isolated Organizer and Attendee dashboards (with `Cambiar rol (MVP)`), pseudonymized demo guests (`Invitado #01 · Pase Verificado`), added `PrivacyTermsModal.tsx` (`Privacidad y Términos`), and refined both dashboards into balanced 2-tier layouts with zero duplicate actions.

---

## 15. Live Deployments & Stellar Testnet Verification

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
| **App Payment** | In-app Freighter `Operation.payment` (`1 XLM`, memo `SHIP-S97KF8`, Ledger `#6271178`) | Native XLM (Horizon Testnet) | — | [b042424e…e2789f](https://stellar.expert/explorer/testnet/tx/b042424e36b15224032f5519c38419f3d1367cc195e49dd3d0f70bb305e2789f) |

---

## 16. Full-Stack Verification & Vercel Configuration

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
