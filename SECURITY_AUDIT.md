# MeritGate — Security Audit & Hardening Summary

**Date:** 2026-12-18  
**Scope:** Frontend (`frontend/`), Supabase PostgreSQL Schema & RLS (`supabase/migrations/`), Soroban Core Contract (`contracts/merit_gate`), Isolated Hackathon Vault Contract (`contracts/vault`).

---

## 1. Threat Model & Trust Boundaries

| Boundary | Assets Protected | Primary Threats | Controls Enforced |
| :--- | :--- | :--- | :--- |
| **Authentication & RBAC** (`supabaseAuth.ts`, `user_roles`) | Organizer console, event creation/archiving, door check-in, on-chain anchoring | Client-side role spoofing, privilege escalation, unauthenticated organizer actions | Production builds disable client role switching (`IS_DEV_ROLE_SWITCH_ENABLED` strictly requires `import.meta.env.DEV && VITE_ENABLE_DEV_ROLE_SWITCH === 'true'`). Roles (`organizer`, `attendee`, `admin`) are resolved server-side from RLS-protected `user_roles` & `organizers` tables. Fail-closed `assertAuthorizedRole(...)` guards every organizer mutation and anchoring call. |
| **Database & Multi-Tenant Privacy** (`0001` & `0002` migrations, `supabaseRepository.ts`) | Attendee PII, behavioral/trust scores, event ownership, consent records | Cross-attendee data scraping, IDOR on event edits/deletes, `service_role` key leakage | Row-Level Security (RLS) enabled on all tables. Attendees can read only their own profile (`auth.uid() = auth_user_id`), own RSVPs, own check-ins, and own consent records. Organizers can mutate only events they own (`owner_id = auth.uid()`) while `approved = true`. Zero `service_role` keys in `frontend/`. |
| **Zero Private Key Custody & Signing** (`stellarNetwork.ts`, `signerAdapter.ts`) | User XLM funds, Soroban contract authorizations | Private key exfiltration, Testnet/Mainnet cross-signing, malicious browser global spoofing | Zero private keys/seeds in source, storage, or Supabase. `assertNetworkMatch(...)` blocks Testnet/Mainnet mismatches pre-signing. `PollarSignerAdapter` enforces origin allowlist (`VITE_POLLAR_ALLOWED_ORIGINS`), strict capability contract validation, and rejects `PUBLIC` signing without verified session. |
| **Contract Domain Separation** (`stellarNetwork.ts`, `meritGateAnchoring.ts`, `vaultClient.ts`) | Core event/reputation state vs. La Bóveda hackathon demo (`CAQLPG...4YLL`) | Demo contract calls polluting core event ledger or invoking wrong ABI | `CONTRACT_REGISTRY` isolates `meritgate_core` from `hackathon_vault_demo`. `assertContractDomain(...)` throws before RPC simulation or transaction build if domains are crossed. |
| **Door Check-In & QR Replay** (`passQr.ts`, `AttendeeQrModal.tsx`, `OrganizerQrScannerModal.tsx`, `door_checkins`) | Physical venue access integrity | Screenshot sharing / QR replay attacks | Ephemeral `v2` QR tokens include short TTL (`exp`, 120s auto-rotating) and cryptographic single-use `nonce`. Scanner verifies `exp > now` and consumes `nonce` (backed by `nonce_hash unique` in `door_checkins`). |
| **Consent & Data Minimization** (`useUserConsent.ts`, `PrivacyTermsModal.tsx`, `user_consents`) | User privacy rights & audit trail | Undisclosed behavioral scoring, inability to withdraw consent | Persisted `user_consents` records version, purpose, grant timestamp, withdrawal timestamp, and deletion request hook. |
| **State Reconciliation** (`ledgerReconciliation.ts`) | Canonical on-chain/server event & attendance state | Silent overwrite of confirmed state by stale drafts or permanent draft divergence | Unanchored local drafts carry explicit `syncStatus: 'pending_anchor' | 'sync_error'`, promote to `'anchored'` on confirmation, and expire after 24h TTL. |

---

## 2. Verified Invariants

- **Soroban Contracts:**
  - `contracts/merit_gate`: `14/14` unit & security tests passing (`require_auth`, organizer approval/revocation, `5 -> 3` quota, 3-strike restriction, event closure freeze, idempotent fee settlement, co-organizer delegation).
  - `contracts/vault`: `6/6` unit tests passing (Checks-Effects-Interactions, `claimant.require_auth()`, exact code check, double-claim rejection, insufficient balance rejection).
- **Frontend Build & Type Safety:**
  - Strict TypeScript (`tsc --noEmit`) and Vite production build (`tsc -b && vite build`) pass cleanly with zero secrets in client bundle.
- **Repository Hygiene:**
  - `.gitignore` excludes `.env`, `.env.local`, `node_modules/`, `dist/`, `.vercel/`, and `contracts/**/target/`.
  - Public screenshot assets under `frontend/public/screenshots/` follow clean kebab-case naming (`01-role-entry-gate.png`, `02-organizer-dashboard.png`, `03-attendee-pass.png`).

---

## 3. Remaining Manual Pentest / SAST Checks & Residual Risks

1. **Supabase Production Provisioning:** Apply `supabase/migrations/0001_meritgate_schema.sql` and `0002_security_rbac_rls_consent.sql` to the live Supabase project, configure `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings, and run automated RLS policy tests (e.g., `pgTAP` or two-user JWT integration tests) verifying cross-tenant `403`/empty-set behavior.
2. **Server-Side QR Nonce Signature (HMAC/Ed25519):** Current `v2` QR tokens enforce client/scanner TTL + single-use nonce + DB `unique(nonce_hash)`. For high-value Mainnet events, sign `(id, exp, nonce)` server-side (or via attendee passkey) so offline scanners cannot be fed fabricated `exp` timestamps.
3. **Pollar SDK Official Integration:** Replace the verified runtime bridge check in `PollarSignerAdapter` with the official signed Pollar npm SDK + CSP `frame-ancestors` / `script-src` headers once Pollar credentials are provisioned.
4. **External Smart Contract Audit & SAST:** Run `cargo audit`, `npm audit`, Semgrep/CodeQL SAST rules, and an independent third-party Soroban audit (TTL/archival policies, Mainnet USDC SAC allowlist, multisig admin/treasury governance) prior to Mainnet launch.
