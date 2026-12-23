import {
  isPreviewPasswordOnlyPolicyEnabled,
  previewPasswordOnlyAccess,
} from "@/lib/preview-auth-policy";

/**
 * Temporary Production Super Admin password-only policy.
 *
 * Active only when BOTH are true:
 * - VERCEL_ENV=production
 * - PRODUCTION_ADMIN_PASSWORD_ONLY=true
 *
 * Other staff roles stay on MFA. This never writes session_mfa_assurance
 * and never sets mfaVerified. MFA code remains available for reactivation.
 */
export function isProductionPasswordOnlyPolicyEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if ((env.VERCEL_ENV || "").trim() !== "production") return false;
  return (env.PRODUCTION_ADMIN_PASSWORD_ONLY || "").trim().toLowerCase() === "true";
}

/** Super Admin password session may use the console without a TOTP challenge. */
export function superAdminPasswordOnlyAccess(input: {
  role: string | null | undefined;
  env?: NodeJS.ProcessEnv;
}): boolean {
  if (input.role !== "super_admin") return false;
  const env = input.env ?? process.env;
  return (
    previewPasswordOnlyAccess({ role: input.role, env }) ||
    (isProductionPasswordOnlyPolicyEnabled(env) && input.role === "super_admin")
  );
}

export { isPreviewPasswordOnlyPolicyEnabled, previewPasswordOnlyAccess };
