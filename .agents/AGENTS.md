# MeritGate — Agent Guidelines

This file mirrors the root `AGENTS.md` for **MeritGate** (`https://github.com/pablosebastiangomez-dev/MeritGate`).

## Core Scope
- **Product:** Verifiable event reputation platform, curated organizer gating, and AI-audited check-in ledger built on **Stellar Soroban**.
- **Reputation Tiers:** `Gold`, `Silver`, `New`, `Restricted` (auto-excluded when restricted or below an event's minimum tier).
- **Organizer Quota (`5 -> 3`):** Organizers require manual approval. Early-adopter organizers get `5` free events; standard organizers get `3` free events.
- **Fee Model:** `0` fee per validated check-in while free quota `> 0`. Once exhausted, validated check-ins settle a configurable micro-fee on Stellar Soroban.
- **AI Auditing:** Post-event organizer reviews run through deterministic checks + AI scoring for explainable trust summaries and tier recommendations, committed on-chain via a deterministic `audit_hash`.

## Engineering & Security Mandates
- Never hardcode secrets, private keys, or mnemonics. Keep backend keys server-side only (never `VITE_`-prefixed).
- Enforce Supabase Row-Level Security (RLS) on all tables.
- Isolate untrusted review text from LLM system instructions.
- Maintain clean TypeScript types, modular React components, and passing Soroban unit tests.
- Always run `git commit`, `git push -u origin main`, and deploy frontend updates to Vercel production (`vercel --cwd frontend --prod --yes`) after completing and verifying changes.
