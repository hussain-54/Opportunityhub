# Production password-only Super Admin login

Temporary Production policy. MFA code remains in the application.

## What this does

On Vercel Production only, when `PRODUCTION_ADMIN_PASSWORD_ONLY=true`:

- Super Admin can sign in with email and password.
- TOTP enrollment and challenge are not required for that Super Admin session.
- `mfaVerified` stays false unless a real TOTP/backup verification happens.
- Other staff roles, including Blogger, still require MFA.
- Existing TOTP enrollment and secrets stay in the Production database.

## Re-enable MFA on Production

1. In Vercel, open the **Production** environment only.
2. Remove `PRODUCTION_ADMIN_PASSWORD_ONLY`, or set it to `false`.
3. Redeploy Production.
4. Sign in at `/admin/login` with the Super Admin email and password.
5. Complete authenticator enrollment or challenge. Session assurance still comes from `session_mfa_assurance`.

## Isolation

Do not set `PREVIEW_ADMIN_PASSWORD_ONLY` on Production. Each policy refuses to activate unless its matching `VERCEL_ENV` is present.
