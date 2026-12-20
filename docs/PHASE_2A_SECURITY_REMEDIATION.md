# Phase 2A — Critical Security Remediation

**Date:** 2026-12-16  
**Prior audit:** `docs/PHASE_2_MIGRATION_READINESS.md` (NO-GO)  
**Scope:** Authorization / MFA / IDOR fixes only. No production data migration, no Vercel Production changes, no deploy, no Supabase production changes.

## Final verdict: **GO** — Security remediation complete; ready for Phase 2B audit

Critical authorization defects from Phase 2 are remediated in code and covered by automated authorize tests. Live browser MFA lifecycle E2E remains for Phase 2B (called out under remaining items — not an open critical code path).

---

## 1. Original vulnerabilities

| ID | Issue |
|----|--------|
| V-1 | `mfaVerified: twoFactorEnabled` — enrollment treated as session MFA |
| V-2 | Unauthenticated admin `createServerFn` writes (taxonomy, ads, partners, pages, redirects, dashboard) |
| V-3 | Role-only `assertAdmin` without AAL2 / MFA assurance |
| V-4 | `listMediaLibrary` without admin gate |
| V-5 | `getProfileRole` IDOR (any userId) |
| V-6 | Media delete did not delete R2 object |
| V-7 | Client `ImageUploader` called server-only `uploadImage` |

---

## 2. Root causes

1. **Better Auth twoFactor** (installed `better-auth@1.7.x`) gates sign-in with a temporary 2FA cookie and recreates a session after TOTP, but **does not expose a trustworthy per-session “MFA completed” claim** on `session` (confirmed via plugin source: `verify-two-factor.mjs`, `totp/index.mjs`). Using `user.twoFactorEnabled` conflates enrollment with step-up.
2. **RLS removal** without consistently wrapping every server mutation in the former `is_admin()` + AAL2 equivalent.
3. **UI layout guards** were treated as security boundaries.

---

## 3. Files modified (high level)

**New**

- `db/migrations/003_session_mfa_assurance.sql` (applied on linked Neon)
- `src/lib/mfa-assurance.ts` / `mfa-assurance.test.ts`
- `src/lib/authorize.ts` / `authorize.test.ts`
- `src/lib/mfa-actions.ts` (`verifyTotpAndGrantMfa`)
- `src/routes/api.admin.upload-image.ts`
- `docs/RLS_AUTHORIZATION_PARITY.md`
- `docs/PHASE_2A_SECURITY_REMEDIATION.md`

**Updated**

- `src/lib/session.ts`, `auth.ts`, `use-auth.ts`, `auth-actions.ts`, `require-admin-request.ts`
- `src/routes/internal-admin.mfa.tsx` (enroll + challenge; server grant after TOTP)
- All admin route modules with mutations/lists (taxonomy + content + ops)
- `src/lib/public-actions.ts` (`listMediaLibrary`)
- `src/routes/api.admin.mfa-recovery.ts`
- `src/components/admin/ImageUploader.tsx`
- `src/routes/internal-admin.media.tsx` (R2 delete)
- `src/routeTree.gen.ts`

---

## 4. Authorization architecture

```
Browser cookie (HttpOnly) → Better Auth getSession
  → profiles.role (DB)
  → session_mfa_assurance(session_id) → mfaVerified
  → requireSession | requireStaff | requireAdminMfa | requirePermission(action)
  → SQL (parameterized; userId only from session)
```

| Helper | Meaning |
|--------|---------|
| `requireSession` | Authenticated |
| `requireStaff` | Staff role (no MFA by itself) |
| `requireAdminMfa` | Admin/super_admin **and** session MFA assurance |
| `requirePermission(action)` | `can()` with `aal` from `mfaVerified` only |

Clients cannot set `mfaVerified`. Role/userId from the browser are ignored for authz decisions.

---

## 5. MFA verification implementation

**Inspection finding:** Better Auth’s twoFactor plugin does not provide a session field equivalent to Supabase AAL2. Assurance is “session exists after verify” at login, which is insufficient for mid-session enroll, trust-device, and explicit AAL2 gates.

**Server mechanism:**

1. Table `session_mfa_assurance` keyed by Better Auth `session.id` (FK CASCADE on logout/expiry delete).
2. `verifyTotpAndGrantMfa` server fn calls `auth.api.verifyTOTP({ trustDevice: false })`, then inserts/updates assurance for the resulting `session.id` + `user.id`.
3. `getSessionFromRequest` sets `mfaVerified` **only** via `hasSessionMfaAssurance(sessionId, userId)`.
4. `twoFactorEnabled` remains informational (enrollment) and is **never** copied into `mfaVerified`.
5. TTL: min(session `expiresAt`, 12h). Expired rows fail closed.
6. `trustDeviceMaxAge: 0` on the plugin; grant path always passes `trustDevice: false`.
7. MFA page: enroll if not enabled; **challenge** if enabled but not session-verified; redirect only when `mfaVerified`.

---

## 6. RLS parity findings

See `docs/RLS_AUTHORIZATION_PARITY.md`. Former unauthenticated taxonomy writes are closed. Public inserts (contact, reports, submissions, subscribe) remain intentionally public.

---

## 7. Security test results

```
npx tsc --noEmit          → exit 0
npm test                  → 14 files, 56 tests passed
npm run lint -- --quiet   → 0 errors (warnings only)
```

New coverage (`authorize.test.ts`):

- Unauthenticated rejection
- Regular user staff rejection
- Admin with enrollment but **without** assurance → `mfa_required`
- MFA-verified admin allow
- Role escalation (`users.assign_role` as admin) rejected
- Super admin + MFA allow
- `aal` mapping ignores enrollment-only

---

## 8. Remaining vulnerabilities / follow-ups (non-blocking for Phase 2B code audit)

| Item | Severity | Notes |
|------|----------|--------|
| Live browser MFA lifecycle E2E | Medium | Required before staging GO; unit tests mock session layer |
| Canonical media URLs still may store short-lived signed URLs | Medium | Phase 2B / R2 readiness |
| Forced password-change API without MFA | Low | Intentional first-login exception |
| `writeAuditLog` callable patterns | Low | Prefer session-derived actor only on server |
| Data export / R2 creds / cutover | — | Out of Phase 2A scope |

---

## 9. Build and test outputs

| Command | Result |
|---------|--------|
| Apply `003_session_mfa_assurance.sql` | PASS — table present on Neon |
| `tsc --noEmit` | PASS |
| `npm test` | PASS (56) |
| `lint --quiet` | PASS (0 errors) |
| `npm run build` | PASS (exit 0) |

Legacy Supabase JWT Bearer on app APIs: **removed** in Phase 1. Remaining Bearer: `CRON_SECRET` on cron routes only. No replacement end-user API token introduced.

CSRF: session cookies `SameSite=Lax` + `HttpOnly`; state-changing admin ops use same-origin `createServerFn` / `fetch` with `credentials: "include"`.

---

## Production restrictions honored

- No production data migration  
- No Supabase production modification  
- No Vercel Production configuration  
- No deploy / cutover  
