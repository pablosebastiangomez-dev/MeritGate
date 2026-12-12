---
name: owasp-top-10
description: OWASP Top 10 security compliance auditing and implementation guidelines. Automatically triggered when reviewing, designing, or implementing backend routes, database schemas, frontend components, or AI integrations to verify security compliance.
---

# OWASP Top 10 Security Audit Skill

This skill defines instructions and checklists for aligning the application's code and architecture with the **OWASP Top 10** standards. It covers vulnerability checks, mitigation patterns, and a standard auditing workflow to verify that implementations are secure.

---

## 🔒 The OWASP Top 10 Security Checklist

### A01:2021 - Broken Access Control
- **Audit Steps:**
  - Verify that every serverless function or API endpoint validates the user's session and identity (e.g., via auth headers/JWT).
  - Ensure Row-Level Security (RLS) is enabled on all Supabase/PostgreSQL tables.
  - Check that database queries restrict access strictly to the owner (`user_id = auth.uid()`) unless administrative overrides are explicitly audited.
  - Guard against IDOR (Insecure Direct Object References) by using randomized UUIDs instead of sequential IDs.
  - Prevent Directory/Path Traversal when resolving files dynamically.

### A02:2021 - Cryptographic Failures
- **Audit Steps:**
  - Verify that sensitive data (passwords, PII, keys) is never logged, stored in plaintext, or transmitted over unencrypted channels.
  - Check that modern hashing functions (like bcrypt, Argon2) are used for passwords, and standard libraries (like Web Crypto API or sodium) are used for encryption.
  - Verify that encryption keys are stored securely in environment variables (e.g., Vault, Supabase Secrets) and never committed to version control.

### A03:2021 - Injection (SQL, XSS, CRLF, and Prompt Injection)
- **Audit Steps:**
  - **SQL Injection:** Ensure all SQL interactions use parameterized queries (via Prisma, Supabase client, or parameterized pg queries). Never concatenate string inputs directly into SQL.
  - **XSS (Cross-Site Scripting):** Ensure frontend output is escaped. Do not use React's `dangerouslySetInnerHTML` without purifying the input (e.g., using DOMPurify).
  - **CRLF Injection:** Sanitise raw multiline text inputs (e.g., textareas) before sending them to external APIs or logging libraries by replacing `\r\n`, `\r`, or `\n` with simple spaces.
  - **Prompt Injection:** Clearly isolate user-provided prompts from system instructions when interacting with Gemini or other LLMs.

### A04:2021 - Insecure Design
- **Audit Steps:**
  - Assess if features implement a "Security by Design" principle.
  - Verify that fail-safe defaults are implemented (e.g., restrict permissions by default; enable rate-limiting by default).
  - Ensure logic flow cannot be bypassed (e.g., client-side validations must always be replicated and enforced on the server-side).

### A05:2021 - Security Misconfiguration
- **Audit Steps:**
  - Check that API secrets, RPC keys, or private key variables do **not** have public-facing prefixes (e.g., `NEXT_PUBLIC_` or `VITE_` should never prefix actual backend API keys).
  - Ensure verbose error messages and stack traces are disabled in production to prevent information disclosure.
  - Verify CORS (Cross-Origin Resource Sharing) headers are configured to whitelist trusted domains instead of using wildcards (`*`).
  - Deploy Edge Functions/Supabase functions with explicit JWT checks where needed, or document manual authorization policies (e.g., `--no-verify-jwt` must contain manual signature/user verification inside the code).

### A06:2021 - Vulnerable and Outdated Components
- **Audit Steps:**
  - Keep npm dependencies updated. Audit package versions in `package.json` for known vulnerabilities.
  - Ensure third-party APIs/SDKs are pinned to stable versions (e.g., `@google/generative-ai` at `0.24.1` as required by project rules).

### A07:2021 - Identification and Authentication Failures
- **Audit Steps:**
  - Verify password policies enforce complexity and length if custom auth is used.
  - Protect endpoints against brute-force attacks via rate limiting.
  - Ensure session identifiers are rotated upon login and marked with secure flags (`HttpOnly`, `Secure`, `SameSite=Strict`).

### A08:2021 - Software and Data Integrity Failures
- **Audit Steps:**
  - Validate that dependencies are fetched from trusted package registries.
  - Do not deserialize untrusted data or objects (e.g., JavaScript `eval()` or unvalidated JSON parsing of objects with complex prototypes).

### A09:2021 - Security Logging and Monitoring Failures
- **Audit Steps:**
  - Log security-critical events (login failures, high-value transfers, token minting, database modifications).
  - Ensure logs do not contain raw sensitive parameters (PII, credentials).
  - Track high rate requests on AI-related endpoints to detect abuse.

### A10:2021 - Server-Side Request Forgery (SSRF)
- **Audit Steps:**
  - Restrict URL-fetching functionalities (e.g., when pulling media from URLs provided by the user).
  - Validate the domain against a whitelist, and reject inputs containing IP addresses, loopback addresses (`127.0.0.1`, `localhost`), or private subnets (`10.0.0.0/8`, `192.168.0.0/16`).

---

## 🛠️ Auditing Workflow for the AI Agent

Whenever you write, review, or refactor code in this workspace, you must execute these auditing checks:

1. **Static Analysis Check:**
   - Scan the code for direct hardcoded secrets, unsafe string interpolations in SQL or shell commands, and public exposure of credentials.
2. **Authentication & Authorization Audit:**
   - Inspect the database RLS policies.
   - Inspect the endpoint's check for sessions/JWT/API signatures.
3. **Data Sanitization Audit:**
   - Inspect if inputs are validated via schemas (e.g., Zod).
   - Ensure CRLF replacement is applied to textareas.
4. **Compile-Time Validation:**
   - Verify contracts have `#![no_std]` and compile without warnings (`stellar contract build` or `cargo test`).
