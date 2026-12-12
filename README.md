# MeritGate

**Verifiable event reputation, curated organizer gating, and AI-audited check-in ledger built on Stellar Soroban.**

Repository: `https://github.com/pablosebastiangomez-dev/MeritGate`

---

## Core Product & Financial Rules

1. **Verifiable Reputation Tiers:** Attendees accumulate portable reputation across curated events and are assigned one of four canonical tiers: `Gold`, `Silver`, `New`, or `Restricted`. Attendees marked `Restricted` or below an event's minimum tier threshold are automatically excluded at check-in.
2. **Curated Organizers (`5 -> 3` Free Event Quota):** Every organizer passes manual platform approval before hosting events. Early-adopter organizers receive **5 free events**; subsequent standard organizers receive **3 free events**.
3. **Pay-Per-Validated-Attendee Fee:** While an organizer's free event quota is `> 0`, creating an event consumes `1` free event and validated check-ins incur `0` fee. Once free quota reaches `0`, events run in fee-active mode where each validated check-in settles a configurable micro-fee on Stellar Soroban.
4. **AI Review Auditing & Explainability:** Post-event organizer reviews run through deterministic anti-bias checks + AI scoring to filter emotive or affinity noise, synthesize an explainable trust summary, and commit tier updates on-chain with a deterministic 32-byte SHA-256 `audit_hash`.

---

## Version History & Feature Releases

MeritGate increments the minor version (`1.1`, `1.2`, `1.3`, ...) for each new feature shipped:

### `v1.1` — Curated Organizer Approval & `5 -> 3` Free Event Quota
- Implemented Stellar Soroban contract (`contracts/merit_gate`) with atomic `__constructor` initialization.
- Added admin-gated `approve_organizer` and `revoke_organizer` granting **5 free events** to early-adopter organizers and **3 free events** to standard organizers.
- Added `create_event` consuming `1` free event while quota `> 0` (`0` check-in fee) and enforcing `allow_fee_mode` (`FeeModeRequired`) once quota reaches `0`.

### `v1.2` — Reputation Tiers, Check-In Gating & Pay-Per-Validated-Attendee Fees
- Added on-chain attendee reputation tiers (`Restricted`, `New`, `Silver`, `Gold`) and `update_attendee_tier` anchored with a 32-byte `audit_hash`.
- Implemented `validate_checkin` rejecting `Restricted` (`AttendeeRestricted`) and under-threshold (`TierBelowThreshold`) attendees, blocking duplicate check-ins, and settling micro-fees via Stellar Asset Contract (`token::Client`) to treasury in fee-active mode.
- Verified all core flows with 5 Soroban unit tests (`cargo test --lib`).

### `v1.3` — AI Review Auditor Service & Anti-Bias Guardrails
- Built server-side TypeScript evaluation service (`services/ai-review-auditor`) with Zod input validation, emotive/affinity bias dampening, prompt-injection detection (`<untrusted_review>` isolation), and deterministic 64-char SHA-256 `auditHashHex` generation.
- Added lightweight HTTP API (`/api/reviews/evaluate`, `/health`) and Node test suite (`npm test`).

### `v1.4` — Editorial Ledger Frontend & Supabase RLS Schema
- Built responsive React + Vite + TypeScript + Tailwind CSS frontend on a warm paper (`#F7F5F0`) precision-ledger aesthetic with three views:
  1. **Organizer Console** — manual approval badge, `5 -> 3` quota / fee-active mode indicator, tier gating selector, interactive check-in roster, and post-event AI audit panel.
  2. **Attendee Pass** — tier badge, trust index, AI-synthesized trust summary, upcoming event `Eligible` vs `Restricted` checks, and verified event history.
  3. **Verification Ledger** — KPI metrics, activity filter tabs (`All activity`, `Check-ins`, `Tier updates`, `Fees`), and desktop/mobile ledger views.
- Added PostgreSQL schema and Row-Level Security (RLS) migration (`supabase/migrations/0001_meritgate_schema.sql`).

### `v1.5` — GitHub Pages Automated Deployment
- Added GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) to build and deploy `frontend/` to GitHub Pages on every push to `main`.

---

## Repository Structure

```text
MeritGate/
├── AGENTS.md                         # Canonical MeritGate agent & engineering rules
├── .github/workflows/
│   └── deploy-pages.yml              # Automated GitHub Pages build & deploy
├── contracts/
│   └── merit_gate/                   # Rust + Stellar Soroban smart contract & unit tests
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs                # Approval (5/3), event creation, tier updates, check-in & fees
│           ├── types.rs              # Tier enum, OrganizerProfile, EventRecord, AttendeeRecord
│           ├── errors.rs             # Typed Soroban contract errors
│           └── test.rs               # Unit tests covering all quota, gating, and fee flows
├── frontend/                         # React + Vite + TypeScript + Tailwind editorial ledger UI
│   ├── .env.example                  # Public Testnet RPC, Contract ID, Supabase & Auditor URLs
│   └── src/
│       ├── components/
│       │   ├── OrganizerConsole.tsx  # Approval badge, 5->3 quota, tier filter, check-in, AI review
│       │   ├── AttendeePass.tsx      # Tier, trust index, AI summary, eligibility & history
│       │   ├── VerificationLedger.tsx# Metrics, activity filters, verifiable hash/fee ledger
│       │   └── TierBadge.tsx
│       ├── lib/
│       │   ├── sorobanClient.ts      # Stellar Soroban Testnet adapter (with TODO markers)
│       │   └── reviewAuditor.ts      # Deterministic + AI review evaluation preview
│       └── types/meritgate.ts
├── services/
│   └── ai-review-auditor/            # Server-side TypeScript AI review evaluation service
│       ├── .env.example              # Server-side LLM & Supabase service-role config
│       └── src/
│           ├── evaluator.ts          # Zod validation, bias/prompt-injection guardrails, SHA-256 hash
│           ├── server.ts             # Lightweight HTTP API (/api/reviews/evaluate, /health)
│           └── evaluator.test.ts     # Node test suite
└── supabase/
    └── migrations/
        └── 0001_meritgate_schema.sql # PostgreSQL schema + Row-Level Security (RLS) policies
```

---

## Quick Start

### 1. Frontend (React + Vite + TypeScript)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 2. AI Review Auditor Service
```bash
cd services/ai-review-auditor
cp .env.example .env
npm install
npm test
npm run start
```

### 3. Stellar Soroban Smart Contract
```bash
cd contracts/merit_gate
cargo test --lib
```

To build for Stellar Testnet deployment:
```bash
stellar contract build
# TODO: Deploy with __constructor(admin, auditor, treasury, fee_token, fee_per_checkin)
# and copy the resulting contract ID into frontend/.env and services/ai-review-auditor/.env
```

---

## Security Posture

- **Zero Private Key Custody:** No private keys, secret seeds, or mnemonics are stored in source code, browser storage, or Supabase.
- **Secret Isolation:** LLM API keys and Supabase service-role credentials live exclusively in `services/ai-review-auditor/.env` (never prefixed with `VITE_`).
- **Prompt Injection & Bias Guardrails:** Organizer review text is validated with Zod, sanitized, and isolated inside `<untrusted_review>` delimiters before LLM synthesis.
- **Row-Level Security:** All Supabase tables enforce RLS policies in `supabase/migrations/0001_meritgate_schema.sql`.
