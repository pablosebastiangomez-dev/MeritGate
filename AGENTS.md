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
- **E4C Warm Editorial + Meridian Lisbon Geometry:** Warm off-white canvas (`#F7F6F1`), crisp surfaces (`#FCFBF7` / `#FFFFFF` elevated `rounded-2xl` cards), subtle hairlines (`#E5E2D9`), high-contrast ink (`#111827`), emerald active indicators (`#15803D`), and subtle curved golden linework (`#C89D3C`).
- **Typography & Plain Spanish Copy:** `Plus Jakarta Sans` headings paired with italic underlined `Instrument Serif` accents, `Inter` for everyday Spanish UI copy (zero raw crypto/developer jargon on primary screens), and `JetBrains Mono` for technical drawer metrics.
- **Strict MVP Role Entry Gate (`RoleEntryGate.tsx`):** On initial load (`selectedRole === null`), render ONLY the general, event-agnostic role selector (`Bienvenido a MeritGate.`) with strictly two choices (`Soy organizador` vs. `Soy asistente`), a transparent MVP notice, and `Privacidad y Términos`.
- **Role-Scoped Dashboards & Privacy First:**
  1. **Panel de Organizador (`OrganizerConsole.tsx` + `VerificationLedger.tsx`):** 2-tier layout (uncluttered Hero + live event poster + 3 actionable operational modules: `Cupo de eventos`, inline `Regla de acceso activa`, and `Evaluación post-evento`), plus dedicated `Check-In` (search, filters, attendance vs. review modes, bottom `← Volver al Inicio`) and `Post-Evento` tabs, and `Historial del Evento`.
  2. **Pase de Asistente (`AttendeePass.tsx`):** Strictly confidential personal pass view (2-tier Hero + golden `PASE PERSONAL` card + 3 summary modules + `Próximos Encuentros` & `Mi Historial de Asistencia`) with zero exposure of other attendees' scores or evaluations.
  3. **Data Minimization & Legal Notice (`PrivacyTermsModal.tsx`):** Use pseudonymized demo labels (`Invitado #01 · Pase Verificado`) rather than real personal names paired with behavioral scores, and keep `Privacidad y Términos` reachable from the header and footer.
  4. **Progressive Disclosure (`Opciones técnicas`):** Keep Freighter wallet connection, Stellar Testnet RPC (`v1.20`), `Sincronizar`, `Contrato y RPC`, and `Pagar Testnet` (`TestnetPaymentModal.tsx`, memo `SHIP-S97KF8`) inside the collapsed-by-default footer drawer.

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
- `meritgate-product-ux` — MeritGate E4C + Meridian editorial design system, Spanish plain-copy guidelines, strict MVP role gate, privacy/pseudonymization guardrails, and Freighter Testnet payment patterns.
- `stellar-dev` & `stellar-setup` — Stellar Soroban smart contracts, Rust SDK, Stellar RPC, wallet integration, and security.
- `owasp-top-10` & `web3-security` — Security auditing for smart contracts, backend services, Supabase RLS, and AI endpoints.
- `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines` — React architecture, performance, and UI quality.
