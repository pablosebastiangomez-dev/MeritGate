# MeritGate — Gemini Agent Context

Repository: `https://github.com/pablosebastiangomez-dev/MeritGate`

Follow `AGENTS.md` at the repository root. All architecture, Soroban smart contract logic, AI review auditing, Supabase schema, and React UI must strictly serve **MeritGate**:
- Verifiable attendee reputation tiers: `Gold`, `Silver`, `New`, `Restricted`.
- Curated organizers with manual approval and `5` (early adopter) -> `3` (standard) free events.
- `0` fee per validated check-in during free events; configurable Stellar Soroban micro-fee per validated check-in once free quota is exhausted.
- Deterministic + AI-evaluated post-event reviews with explainable trust summaries and SHA-256 `audit_hash` tier commits.
- **Release Workflow:** After verifying builds/tests, ALWAYS run `git commit`, `git push -u origin main`, and deploy `frontend/` to Vercel production (`vercel --cwd frontend --prod --yes`).
