/** Server-enforced first-login password change flag (app_metadata only). */

export function mustChangePasswordFromUser(
  user: { app_metadata?: Record<string, unknown> | null } | null | undefined,
): boolean {
  return user?.app_metadata?.must_change_password === true;
}
