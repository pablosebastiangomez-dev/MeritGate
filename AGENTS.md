# MeritGate — Agent & Project Rules

**Verifiable event reputation, curated organizer gating, and AI-audited check-in ledger built on Stellar Soroban.**

Repository: `https://github.com/pablosebastiangomez-dev/MeritGate`

## 1. Core Product & Financial Rules
1. **Reputation Platform Axis:**
   - Attendees build verifiable, portable reputation across curated events.
   - Four canonical reputation tiers: `Gold`, `Silver`, `New`, and `Restricted`.
   - Attendees below an event's minimum tier threshold or marked `Restricted` are automatically excluded at check-in.
2. **Curated Organizers & 5 -> 3 Free Event Quota:**
   - Every organizer must pass manual platform approval before creating events or validating check-ins.
   - Early-adopter organizers receive `5` free events.
   - Standard (subsequent) organizers receive `3` free events.
3. **Pay-Per-Validated-Attendee Fee:**
   - While an organizer's remaining free event quota is `> 0`, creating an event consumes `1` free event and validated check-ins incur `0` fee.
   - Once the free event quota reaches `0`, events run in fee-active mode where each validated check-in settles a configurable micro-fee on Stellar Soroban.
4. **AI Review Auditing & Explainability:**
   - Post-event organizer reviews are evaluated using deterministic checks plus AI scoring to filter bias/noise, detect anomalies, and produce a concise, explainable trust summary and tier recommendation.
   - Tier updates are committed on-chain with a deterministic SHA-256 `audit_hash` linking the off-chain evaluation payload to the Soroban ledger state.

## 2. Visual & UX Direction
- Editorial, precision-ledger aesthetic on a warm cream/paper surface (`#F7F5F0`) with crisp `1px` structural borders, high-contrast typography, clean sans-serif body text, and monospace accents for Stellar addresses, transaction/audit hashes, quotas, and tiers.
- Three primary views (fully responsive for desktop and mobile):
  1. **Organizer Console:** manual approval badge, free event quota counter or fee-active indicator, tier filter & exclusion rules, check-in roster with tier badges and actions, and post-event review + AI audit summary panel.
  2. **Attendee Pass:** current reputation tier (`Gold`, `Silver`, `New`, `Restricted`), trust index, AI-synthesized trust summary, event attendance history, and upcoming events with `Eligible` vs `Restricted` status.
  3. **Verification Ledger:** summary metrics (validated check-ins, excluded attempts, fee settlements), activity filter tabs (`All activity`, `Check-ins`, `Tier updates`, `Fees`), and verifiable ledger table with statuses, hashes, and amounts.

## 3. Tech Stack & Architecture
- **Smart Contract (`contracts/merit_gate`):** Rust + Stellar Soroban (`soroban-sdk`) with comprehensive unit tests covering organizer approval (`5` vs `3` quota), event creation, tier updates with audit hashes, check-in gating, and fee settlement.
- **Frontend (`frontend/`):** React, TypeScript, Vite, Tailwind CSS with modular components and clean typed domain models.
- **AI Review Evaluation Service (`services/ai-review-auditor/`):** TypeScript service combining deterministic anti-bias/anomaly rules with pluggable LLM evaluation and canonical SHA-256 audit hashing.
- **Database (`supabase/`):** PostgreSQL schema and Row-Level Security (RLS) migrations storing off-chain event metadata, organizer applications, review payloads, AI audit summaries, and indexed public ledger events.

## 4. Security & Engineering Standards
- **Zero Private Key Custody:** Never store private keys, secret seeds, or mnemonics in source code, Supabase, or client-side storage. Wallet signing is delegated to Stellar wallets (e.g., Freighter / Stellar Wallets Kit).
- **Secret Isolation (OWASP A05):** Backend API keys (LLM providers, Supabase service role, admin signers) must never be exposed to the frontend or prefixed with `VITE_`. Use explicit `TODO` markers and `.env.example` templates for live Testnet contract IDs, RPC endpoints, and API keys.
- **Input Validation & Prompt Safety (OWASP A03):** Validate all inputs with strict schemas, sanitize review text, and isolate untrusted review content from system instructions in AI evaluation prompts.
- **Supabase RLS (OWASP A01):** Enforce Row-Level Security on all Supabase tables.
- **Verification:** Ensure TypeScript typechecks (`tsc`), frontend builds (`npm run build`), and Soroban contract tests (`cargo test`) pass cleanly.
- **Release Workflow (Mandatory):** After completing and verifying changes, ALWAYS run `git add`, `git commit`, `git push -u origin main`, and deploy the updated frontend to Vercel production (`vercel --cwd frontend --prod --yes`) without waiting to be asked.

## 5. Available Project Skills
Use the skills in `.agents/skills/`, `.cursor/skills/`, and `.gemini/skills/`:
- `stellar-dev` & `stellar-setup` — Stellar Soroban smart contracts, Rust SDK, Stellar RPC, wallet integration, and security.
- `owasp-top-10` & `web3-security` — Security auditing for smart contracts, backend services, Supabase RLS, and AI endpoints.
- `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines` — React architecture, performance, and UI quality.
