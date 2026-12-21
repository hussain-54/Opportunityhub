# Preview password-only Super Admin login

Temporary Preview policy. Production MFA is unchanged.

## What this does

On Vercel Preview only, when `PREVIEW_ADMIN_PASSWORD_ONLY=true`:

- Super Admin can sign in with email and password.
- The TOTP challenge is not required for that Preview login.
- `mfaVerified` stays false unless a real TOTP/backup verification happens.
- Existing TOTP enrollment and secrets stay in the Preview database.

## Re-enable MFA on Preview

1. In Vercel, open the **Preview** environment only.
2. Remove `PREVIEW_ADMIN_PASSWORD_ONLY`, or set it to `false`.
3. Redeploy Preview. Do not promote that deploy to Production unless you intend a Production release.
4. Sign in at `/admin/login` with the Super Admin email and password.
5. Complete the authenticator challenge. The existing TOTP secret is reused; do not enroll a new secret unless the old one is lost.

## Production

Do not set `PREVIEW_ADMIN_PASSWORD_ONLY` on Production. The policy also refuses to activate unless `VERCEL_ENV=preview`.
