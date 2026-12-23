import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/blogger/profile")({
  component: BloggerProfilePage,
});

function BloggerProfilePage() {
  const { email, role, twoFactorEnabled, mfaVerified } = useAuth();
  return (
    <div className="max-w-xl space-y-3">
      <h2 className="font-display text-2xl font-bold text-navy">Profile</h2>
      <p className="text-sm text-ink-muted">Email: {email}</p>
      <p className="text-sm text-ink-muted">Role: {role}</p>
      <p className="text-sm text-ink-muted">MFA enrolled: {twoFactorEnabled ? "yes" : "no"}</p>
      <p className="text-sm text-ink-muted">MFA verified this session: {mfaVerified ? "yes" : "no"}</p>
      <a href="/blogger/change-password" className="inline-block text-bridge underline">
        Change password
      </a>
    </div>
  );
}
