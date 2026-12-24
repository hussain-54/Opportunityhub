import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import { loadOwnAuthorProfile, saveOwnAuthorProfile } from "@/lib/author-profile-fns";

export const Route = createFileRoute("/blogger/profile")({
  component: BloggerProfilePage,
});

function BloggerProfilePage() {
  const { email, role, twoFactorEnabled, mfaVerified } = useAuth();
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [publicSlug, setPublicSlug] = useState("");
  const [socialTwitter, setSocialTwitter] = useState("");
  const [socialLinkedin, setSocialLinkedin] = useState("");
  const [socialWebsite, setSocialWebsite] = useState("");

  useEffect(() => {
    void loadOwnAuthorProfile().then((row) => {
      if (!row) return;
      setFullName(String(row.full_name ?? ""));
      setBio(String(row.bio ?? ""));
      setPublicSlug(String(row.public_slug ?? ""));
      setSocialTwitter(String(row.social_twitter ?? ""));
      setSocialLinkedin(String(row.social_linkedin ?? ""));
      setSocialWebsite(String(row.social_website ?? ""));
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await saveOwnAuthorProfile({
        data: { fullName, bio, publicSlug, socialTwitter, socialLinkedin, socialWebsite },
      });
      toast.success("Profile saved.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    }
  }

  return (
    <div className="max-w-xl space-y-3">
      <h2 className="font-display text-2xl font-bold text-navy">Profile</h2>
      <p className="text-sm text-ink-muted">Email: {email}</p>
      <p className="text-sm text-ink-muted">Role: {role}</p>
      <p className="text-sm text-ink-muted">MFA enrolled: {twoFactorEnabled ? "yes" : "no"}</p>
      <p className="text-sm text-ink-muted">MFA verified this session: {mfaVerified ? "yes" : "no"}</p>
      <form onSubmit={onSubmit} className="space-y-3 border border-rule p-4">
        <input className="w-full border border-rule px-3 py-2 text-sm" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Public name" />
        <input className="w-full border border-rule px-3 py-2 text-sm" value={publicSlug} onChange={(e) => setPublicSlug(e.target.value)} placeholder="Public slug" />
        <textarea className="w-full border border-rule px-3 py-2 text-sm" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Bio" rows={4} />
        <input className="w-full border border-rule px-3 py-2 text-sm" value={socialTwitter} onChange={(e) => setSocialTwitter(e.target.value)} placeholder="Twitter URL" />
        <input className="w-full border border-rule px-3 py-2 text-sm" value={socialLinkedin} onChange={(e) => setSocialLinkedin(e.target.value)} placeholder="LinkedIn URL" />
        <input className="w-full border border-rule px-3 py-2 text-sm" value={socialWebsite} onChange={(e) => setSocialWebsite(e.target.value)} placeholder="Website URL" />
        <button className="bg-navy px-4 py-2 text-xs uppercase text-white">Save public profile</button>
      </form>
      <a href="/blogger/change-password" className="inline-block text-bridge underline">
        Change password
      </a>
    </div>
  );
}
