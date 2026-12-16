---
name: meritgate-product-ux
description: MeritGate's E4C-inspired warm editorial design system, plain-Spanish UX copy rules, strict MVP role-entry architecture (Soy organizador vs. Soy asistente), privacy/pseudonymization guardrails (Mission 06), and zero-custody Freighter Testnet payment patterns. Use whenever designing, auditing, or modifying MeritGate frontend views.
---

# MeritGate — Product, UX & Privacy Skill

Mirror of `.agents/skills/meritgate-product-ux/SKILL.md`.

- **Visual System:** E4C warm editorial (`#F7F6F1` paper, `#FCFBF7` surface, `#FFFFFF` elevated `rounded-2xl` cards, `#E5E2D9` hairlines, `#111827` ink, `#15803D` emerald, `#C89D3C` Meridian golden curves, `Plus Jakarta Sans` + italic `Instrument Serif` + `Inter`).
- **Role Architecture:** Strict MVP entry gate (`RoleEntryGate.tsx`: `Soy organizador` vs. `Soy asistente`), isolated dashboards, `Cambiar rol (MVP)` in header, prominent bottom `← Volver al Inicio` in nested organizer tabs, and zero duplicated actions.
- **Privacy & Copy:** Plain everyday Spanish on primary screens (zero raw crypto jargon), pseudonymized demo guests (`Invitado #01 · Pase Verificado`), confidential `AttendeePass`, and visible `Privacidad y Términos` modal (`PrivacyTermsModal.tsx`).
- **Technical Drawer (`Opciones técnicas`):** Collapsed by default in the footer; houses `TestnetStatusBar` (`v1.20` default, passive-only Freighter restore, `readFreighterNetwork` with `getNetworkDetails` fallback, `Cambiar a Testnet` / `Re-verificar`) and `TestnetPaymentModal` (`Memo.text('SHIP-S97KF8')`, zero private key custody, full `txHash` + Stellar Expert link).
