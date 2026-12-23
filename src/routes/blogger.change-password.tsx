import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/blogger/change-password")({
  head: () => ({
    meta: [
      { title: pageTitle("Change password") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: BloggerChangePasswordPage,
});

function BloggerChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(json?.error || "Password change failed.");
      toast.success("Password updated.");
      window.location.assign("/blogger/mfa");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Password change failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <h1 className="font-serif text-4xl font-bold text-navy">Change password</h1>
        <form onSubmit={onSubmit} className="mt-8 space-y-4 border border-rule bg-white p-6">
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full border border-rule px-3 py-3 text-sm" />
          <input type="password" required minLength={12} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" className="w-full border border-rule px-3 py-3 text-sm" />
          <input type="password" required minLength={12} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" className="w-full border border-rule px-3 py-3 text-sm" />
          <button type="submit" disabled={busy} className="w-full bg-navy px-6 py-3 text-xs uppercase text-white">
            Update password
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
