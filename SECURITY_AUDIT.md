# MeritGate — Security Audit & Hardening Summary

**Date:** 2026-12-18  
**Scope:** Frontend (`frontend/`), Supabase PostgreSQL Schema & RLS (`supabase/migrations/0001`–`0003`), Soroban Core Contract (`contracts/merit_gate`), Isolated Hackathon Vault Contract (`contracts/vault`).

---

## 1. Threat Model & Trust Boundaries

| Boundary | Assets Protected | Primary Threats | Controls Enforced |
| :--- | :--- | :--- | :--- |
| **Authentication & RBAC** (`supabaseAuth.ts`, `user_roles`, `0002` & `0003`) | Organizer console, event creation/archiving, door check-in, on-chain anchoring | Client-side role spoofing, privilege escalation via direct `INSERT`/`UPDATE` on `user_roles` | Production builds statically tree-shake out the dev role switch (`import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_ROLE_SWITCH === 'true'`). Roles (`organizer`, `attendee`, `admin`) are resolved server-side from `user_roles` & `organizers`. Migration `0003` executes `REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated` as defense-in-depth on top of RLS. |
| **Database & Multi-Tenant Privacy** (`0001`–`0003` migrations, `supabaseRepository.ts`) | Attendee PII, behavioral/trust scores, event ownership, consent records | Cross-attendee data scraping, IDOR on event edits/deletes, `service_role` key leakage | Row-Level Security (RLS) enabled on all tables. Attendees can read only their own profile (`auth.uid() = auth_user_id`), own RSVPs, own check-ins, and own consent/deletion records. Organizers can mutate only events they own (`owner_id = auth.uid()`) while `approved = true`. Zero `service_role` keys in `frontend/`. |
| **Atomic QR Door Anti-Replay** (`passQr.ts`, `door_checkins`, `consume_door_checkin_nonce` in `0003`) | Physical venue access integrity | Screenshot sharing / concurrent QR replay attacks | Ephemeral `v2` QR tokens enforce 120s auto-rotating TTL (`exp`) and cryptographic single-use `nonce`. Authoritative enforcement runs atomically in PostgreSQL via `consume_door_checkin_nonce(...)` (`SELECT ... FOR UPDATE` on `events` + server clock `p_token_expires_at > now()` + `UNIQUE(nonce_hash)` raising `QR_NONCE_REPLAYED`). Client-side `usedNoncesRef` acts only as an immediate UX pre-filter. |
| **Consent & Auditable Deletion** (`useUserConsent.ts`, `PrivacyTermsModal.tsx`, `data_deletion_requests` in `0003`) | User privacy rights & audit trail | Undisclosed scoring, silent local-only deletion without backend audit | `request_user_data_deletion(...)` atomically sets `user_consents.granted = false`, records `withdrawn_at` + `deletion_requested_at`, and inserts an immutable ticket (`DEL-YYYYMMDDHHMMSS-...`) into `data_deletion_requests` (`UPDATE`/`DELETE` revoked from clients). Fails closed when Supabase Auth is not connected rather than clearing only browser state. |
| **Zero Private Key Custody & Pollar Signer** (`stellarNetwork.ts`, `signerAdapter.ts`) | User XLM funds, Soroban contract authorizations | Private key exfiltration, Testnet/Mainnet cross-signing, malicious browser global spoofing | Zero private keys/seeds in source, storage, or Supabase. `assertNetworkMatch(...)` blocks Testnet/Mainnet mismatches pre-signing. `PollarSignerAdapter` enforces origin allowlist (`VITE_POLLAR_ALLOWED_ORIGINS`), strict capability contract validation, and rejects `PUBLIC` signing without verified session. |
| **Contract Domain Separation** (`stellarNetwork.ts`, `meritGateAnchoring.ts`, `vaultClient.ts`) | Core event/reputation state vs. La Bóveda hackathon demo (`CAQLPG...4YLL`) | Demo contract calls polluting core event ledger or invoking wrong ABI | `CONTRACT_REGISTRY` isolates `meritgate_core` from `hackathon_vault_demo`. `assertContractDomain(...)` throws before RPC simulation or transaction build if domains are crossed. |
| **State Reconciliation** (`ledgerReconciliation.ts`) | Canonical on-chain/server event & attendance state | Silent overwrite of confirmed state by stale drafts or permanent draft divergence | Unanchored local drafts carry explicit `syncStatus: 'pending_anchor' | 'sync_error'`, promote to `'anchored'` on confirmation, and expire after 24h TTL. |

---

## 2. Verified Deployment & Build State (2026-12-18)

- **Vercel Production Env Audit (`vercel env ls --cwd frontend`):**
  - 10 public `VITE_*` variables configured on Production: `VITE_SUPABASE_URL` (`https://nckendfehquiongcdbor.supabase.co`), `VITE_SUPABASE_ANON_KEY` (publishable key `sb_publishable_...`), `VITE_POLLAR_ALLOWED_ORIGINS` (`https://frontend-roan-one-69.vercel.app`), plus the 7 public Stellar Testnet Soroban variables.
  - Confirmed **0 `service_role` keys**, **0 `VITE_ENABLE_DEV_ROLE_SWITCH` flags**, and **0 Mainnet (`PUBLIC`) configs**.
  - Production redeploy `dpl_9P3TDYWEoNfGy1Qqz1iQiAHoPajk` (`READY`) live at `https://frontend-roan-one-69.vercel.app` (and `/boveda` pointing to `CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL`).
- **Live Supabase Production Verification (`nckendfehquiongcdbor.supabase.co`):**
  - `GET /auth/v1/settings` → `HTTP 200 OK` (Auth active).
  - Migrations `0001`–`0003` verified live (`user_roles`, `events`, `attendees`, `door_checkins`, `consume_door_checkin_nonce`, `request_user_data_deletion` present).
  - **5/5 Anon Negative Tests Confirmed (`HTTP 401` / PostgreSQL `42501`):**
    1. `POST /rest/v1/user_roles` → `42501 permission denied for table user_roles`
    2. `GET /rest/v1/attendees` → `42501 permission denied for table attendees`
    3. `GET /rest/v1/door_checkins` → `42501 permission denied for table door_checkins`
    4. `POST /rest/v1/rpc/consume_door_checkin_nonce` → `42501 permission denied for function consume_door_checkin_nonce`
    5. `POST /rest/v1/rpc/request_user_data_deletion` → `42501 permission denied for function request_user_data_deletion`
- **Soroban Contracts:**
  - `contracts/merit_gate`: `14/14` unit & security tests passing.
  - `contracts/vault`: `6/6` unit tests passing (`4,980 B` optimized WASM deployed & funded with `5,555 XLM` on Testnet).
- **Frontend Build & Repo Hygiene:**
  - `npm --prefix frontend run lint` (`tsc --noEmit`) and `npm --prefix frontend run build` (`tsc -b && vite build`) pass with 0 errors.
  - Screenshots under `frontend/public/screenshots/` renamed to kebab-case (`01-role-entry-gate.png`, `02-organizer-dashboard.png`, `03-attendee-pass.png`) and linked cleanly in `README.md`.

---

## 3. Final Authenticated-JWT Verification & Pre-Mainnet Residual Risks

1. **Authenticated Attendee-JWT Negative Spot-Check (using a real signed-in `attendee` JWT):**
   - `POST /rest/v1/user_roles` with attendee JWT → must fail (`401`/`403` / `42501`).
   - `GET /rest/v1/attendees` and `GET /rest/v1/door_checkins` with attendee JWT → must return ONLY caller's own rows (0 third-party rows).
   - Two sequential calls to `POST /rest/v1/rpc/consume_door_checkin_nonce` with organizer JWT and identical `p_nonce_hash` → second call must fail with `QR_NONCE_REPLAYED` (`23505`).
2. **Remaining Residual Risks (Pre-Mainnet):**
   - Server-side cryptographic signature (HMAC/Ed25519) over QR `(id, exp, nonce)` to prevent offline `exp` tampering.
   - Official Pollar SDK swap + CSP headers (`frame-ancestors`, `script-src`).
   - Third-party Soroban smart contract audit, `cargo audit`, `npm audit`, and Semgrep/CodeQL SAST.
