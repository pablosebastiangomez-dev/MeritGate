---
name: web3-security
description: OWASP Top 10 security guidelines and implementation strategies for Web3, blockchain, and AI integrations. Use when writing backend code, handling user inputs, configuring authentication, or integrating LLMs and smart contracts.
---

# Web3 & AI Security Guidelines (OWASP Top 10)

This skill provides mandatory security guidelines based on the OWASP Top 10, specifically tailored for Web3, AI, and modern web applications (e.g., Next.js, Supabase). Use this skill to audit, design, and write secure code.

## 1. Access Control & Authorization (A01:2021)

**Broken Access Control** is a critical risk. When writing backend routes, Supabase functions, or AI API endpoints, ensure:
- **Strict Verification:** Verify user sessions and permissions on every request.
- **Data Isolation:** An authenticated user must only access or modify their own data, unless they possess administrative privileges.
- **Row Level Security (RLS):** Ensure RLS policies in Supabase are correctly configured and applied.

## 2. Secure Configuration & Secrets (A05:2021)

**Security Misconfiguration** can lead to complete system compromise.
- **Never expose secrets:** API keys (OpenAI, Anthropic) or blockchain RPC endpoints must NEVER have prefixes that expose them to the frontend (e.g., `NEXT_PUBLIC_`).
- **Server-Side Only:** Execute calls requiring sensitive keys strictly on the server-side.

## 3. Injection Prevention (A03:2021)

Injections include SQL, NoSQL, command injection, and **Prompt Injections**.
- **Input Sanitization:** Validate and sanitize all user input before processing.
- **Parameterized Queries:** Use strict parameterization for database queries.
- **Defensive Prompts:** When passing user input to an LLM, clearly delimit the input and instruct the LLM to treat it as untrusted data to prevent prompt injection.

## 4. Cryptographic Failures & Session Data (A02:2021)

Mishandling cryptographic material or session data exposes sensitive user information.
- **Strong Encryption:** Use established, strong encryption algorithms for handling signatures, hashes, or sensitive data.
- **Secure Cookies:** Configure session cookies with `HttpOnly`, `Secure`, and `SameSite=Strict`.

## 5. Input Validation & Output Encoding

- **Input Validation:** All data originating from the user's browser is untrusted. Use schema validation libraries like Zod or Joi to enforce strict input structures.
- **Output Encoding:** Ensure that data rendered on the screen (especially from AI responses or database queries) is properly escaped to prevent Cross-Site Scripting (XSS). Avoid unsafe practices like `dangerouslySetInnerHTML` unless strictly necessary and combined with rigorous sanitization (e.g., DOMPurify).

## 6. Dependency Auditing (A06:2021)

**Vulnerable and Outdated Components** are common in Web3/AI projects due to heavy reliance on npm packages.
- **Regular Audits:** Routinely run `npm audit` or `yarn audit`.
- **Monitor Sub-dependencies:** Be aware of supply chain attacks. Keep dependencies updated.

## 7. Security Logging & Monitoring (A09:2021)

- **Anomaly Detection:** Log unusual behavior, such as a high volume of requests to AI endpoints (abuse) or unexpected interactions with web functions.
- **Alerting:** Ensure critical errors and security events trigger alerts for prompt response.

## Development Workflow Checks

Whenever generating or reviewing code for this project, implicitly apply the following checklist:
- [ ] Are secrets protected and kept out of the frontend?
- [ ] Is input being validated with Zod/Joi?
- [ ] Are Supabase/DB queries protected by RLS and proper auth checks?
- [ ] Is output encoded to prevent XSS?
- [ ] Are cookies and sessions securely configured?
