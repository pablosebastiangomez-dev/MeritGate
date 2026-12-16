---
name: meritgate-product-ux
description: MeritGate's E4C-inspired warm editorial design system, plain-Spanish UX copy rules, strict MVP role-entry architecture (Soy organizador vs. Soy asistente), privacy/pseudonymization guardrails (Mission 06), and zero-custody Freighter Testnet payment patterns. Use whenever designing, auditing, or modifying MeritGate frontend views.
---

# MeritGate — Product, UX & Privacy Skill

## 1. Visual System (E4C Warm Editorial + Meridian Golden Geometry)
- **Canvas & Surfaces:**
  - `paper`: `#F7F6F1` (dominant warm off-white canvas)
  - `surface`: `#FCFBF7` (soft secondary cards)
  - Elevated cards (`.ledger-card-elevated`): `#FFFFFF`, `rounded-2xl`, `border-hairline/80` (`#E5E2D9`), subtle shadow `0 4px 16px rgba(15,23,42,0.045)`
  - Ink: `#111827` (primary), `#4B5563` (secondary), `#6B7280` (muted)
  - Accents: Emerald `#15803D` for active/verified states; Meridian Gold `#C89D3C` for sweeping curved SVG linework and italic headline underlines.
- **Typography:**
  - Headings: `Plus Jakarta Sans` (`font-editorial`, bold, tight tracking) paired with italic underlined `Instrument Serif` (`font-accent`) on key headline accent words.
  - Body: `Inter` for clean Spanish UI copy.
  - Technical data: `JetBrains Mono` (`tabular-nums`) for quotas, scores, Stellar addresses, and hashes inside `Opciones técnicas`.

## 2. Role Architecture & Zero Duplication
- **Strict MVP Entry Gate (`RoleEntryGate.tsx`):**
  - Initial load (`selectedRole === null`) renders ONLY the general, event-agnostic welcome screen (`Bienvenido a MeritGate.`) with strictly two choices: **`Soy organizador`** and **`Soy asistente`**, plus a temporary MVP selector note and `Privacidad y Términos`.
  - Never render organizer rosters, quota cards, or RPC telemetry bars before a role is selected.
- **Scoped Dashboards After Selection:**
  - **`Soy organizador`** renders ONLY `OrganizerConsole` (`Inicio`, `Check-In`, `Post-Evento`) and `Historial del Evento` (`VerificationLedger`). Never duplicate guest role cards inside the Organizer dashboard or repeat the same primary actions above and below the fold.
  - **`Soy asistente`** renders ONLY `AttendeePass` (`PASE PERSONAL`, 3 summary modules, `Próximos Encuentros`, `Mi Historial de Asistencia`). Never expose other attendees' scores or organizer controls.
  - Both dashboards share a clean **`Cambiar rol (MVP)`** action in the top header and a prominent bottom **`← Volver al Inicio`** button inside nested sub-views (`Check-In` / `Post-Evento`).

## 3. Plain-Spanish Copy & Privacy Guardrails (Mission 06)
- **Zero Technical Jargon on Primary Screens:** Keep `Soroban`, `Testnet RPC`, `XLM`, `on-chain`, `SHA-256`, `Cohorte 5 → 3`, and raw `G...`/`C...` addresses out of primary headlines and cards; use everyday Spanish (`Oro`, `Plata`, `Nuevo`, `Restringido`, `Eventos disponibles`, `Control de ingreso en puerta`).
- **Data Minimization & Pseudonymization:** Never pair identifiable real personal names with behavioral/reputation scores in demo/sample cards; use pseudonymized labels (`Invitado #01 · Pase Verificado`, etc.) and explain prior notice/consent in real events.
- **Visible Legal Notice:** Keep **`Privacidad y Términos`** (`PrivacyTermsModal.tsx`) accessible from the header and footer across all views.

## 4. Progressive Disclosure & Freighter Testnet Payments (`Opciones técnicas`)
- Tuck `TestnetStatusBar` (live Soroban RPC `v1.20` badge, `Contrato y RPC` inspector, `Sincronizar`, `Conectar billetera`, and `Pagar Testnet`) inside a collapsed-by-default **`Opciones técnicas`** drawer in the footer.
- **Freighter Safety Rules:**
  - Mount restore (`restoreFreighterSession`) must be strictly passive (`isConnected` / `isAllowed` / `getAddress` / `readFreighterNetwork` with `getNetworkDetails` fallback) — NEVER call `requestAccess` or `signTransaction` on page load.
  - Scope wallet rejection notices (`errorScope`: `'header' | 'modal'`) and clear them on modal close or view navigation.
  - `@stellar/freighter-api@6.0.1` has no programmatic network switch; always re-read the real active network via `readFreighterNetwork()` (never fake `isTestnet` locally) and guide users to switch Freighter's popup dropdown to `Testnet` + click `Re-verificar`.
  - In-app Testnet payments (`TestnetPaymentModal.tsx`) default to plain-text `Memo.text('SHIP-S97KF8')`, delegate signing strictly to Freighter (zero private key custody), and display the plain-text memo, full copyable `txHash`, and direct `https://stellar.expert/explorer/testnet/tx/<txHash>` link.
