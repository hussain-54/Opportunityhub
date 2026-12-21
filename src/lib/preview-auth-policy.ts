/**
 * Isolated Preview-only admin login policy.
 *
 * Active only when BOTH are true:
 * - VERCEL_ENV=preview
 * - PREVIEW_ADMIN_PASSWORD_ONLY=true
 *
 * Production, local, and any other environment stay on MFA.
 * This policy never writes session_mfa_assurance and never sets mfaVerified.
 */
export function isPreviewPasswordOnlyPolicyEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if ((env.VERCEL_ENV || "").trim() !== "preview") return false;
  return (env.PREVIEW_ADMIN_PASSWORD_ONLY || "").trim().toLowerCase() === "true";
}

/** Super Admin password session may use Preview admin without a TOTP challenge. */
export function previewPasswordOnlyAccess(input: {
  role: string | null | undefined;
  env?: NodeJS.ProcessEnv;
}): boolean {
  if (!isPreviewPasswordOnlyPolicyEnabled(input.env ?? process.env)) return false;
  return input.role === "super_admin";
}
