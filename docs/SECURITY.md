# FutureBridge security

## Principles

- **Fail closed** when unsure.
- A private `ADMIN_BASE_PATH` reduces bot noise; it is **not** a security control. Real protection is authentication, MFA (AAL2), authorization (`can()`), and Supabase RLS.
- Never put `ADMIN_BASE_PATH`, service role keys, or bootstrap emails in client bundles, robots.txt, sitemaps, public emails, or committed env files.

## Admin path

- Internal routes live under `/internal-admin/*` and are **not** reachable directly (identical 404).
- Public entry is only `/${ADMIN_BASE_PATH}/*`, rewritten in `src/server.ts`.
- Admin responses send `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store`.
- Public site has no link to the console. Staff sign in at `/${ADMIN_BASE_PATH}/login`; visitors use `/account/login`.

## Bootstrap

- `BOOTSTRAP_ADMIN_EMAIL` is stored in `site_settings` (synced from env via `scripts/sync-bootstrap-settings.mjs`).
- Exact `lower(trim(email))` match only; **no** Gmail `+tag` or dot folding.
- Super admin is granted only after `email_confirmed_at` is set, and only while `bootstrap_done` is false.
- `ALLOW_FIRST_USER_BOOTSTRAP` defaults to **false**.

## MFA / sessions

- Privileged roles require Supabase TOTP **AAL2** before admin pages load.
- Recovery codes: 10 codes, hashes only in `mfa_recovery_codes`.
- Passkeys / SSO: roadmap (not v1). Document here when adopted.
- Cookie/session note: browser client currently uses the Supabase JS client (local storage). Moving admin fully to HttpOnly cookies (`@supabase/ssr`) remains a follow-up; see `docs/TECH_DEBT.md`.

## Rate limits (Phase B)

- Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).
- Auth routes fail closed when Redis is required and unavailable.
- Dev uses in-memory fallback when `NODE_ENV !== production`.

## Policy matrix (summary)

| Role | Published content read | Draft write | Publish | Role assign | Settings |
|------|------------------------|-------------|---------|-------------|----------|
| anon | yes (RLS) | no | no | no | no |
| user | yes | own submissions | no | no | no |
| author/editor | yes | staff CMS (RLS) | editor+ | no | no |
| admin | yes | yes | yes | no | yes |
| super_admin | yes | yes | yes | yes | yes |

Automated RLS tests and full matrix expansion continue in later hardening phases.

## Known gaps (tracked)

See `docs/TECH_DEBT.md` and `docs/SECURITY_CHECKLIST.md`.
