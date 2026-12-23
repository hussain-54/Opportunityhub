import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { authClient } from "@/lib/auth-client";
import { pageTitle } from "@/lib/brand";
import { hashRecoveryCode } from "@/lib/mfa";
import { verifyTotpAndGrantMfa } from "@/lib/mfa-actions";
import { useAuth } from "@/lib/use-auth";
import { isBloggerRole } from "@/lib/roles";

export const Route = createFileRoute("/blogger/mfa")({
  head: () => ({
    meta: [
      { title: pageTitle("Blogger MFA") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: BloggerMfaPage,
});

function secretFromTotpUri(uri: string): string | null {
  try {
    const parsed = new URL(uri);
    const secret = parsed.searchParams.get("secret");
    if (secret) return secret;
  } catch {
    /* ignore */
  }
  const match = /[?&]secret=([^&]+)/i.exec(uri);
  return match ? decodeURIComponent(match[1]) : null;
}

function BloggerMfaPage() {
  const { loading, session, role, twoFactorEnabled, mfaVerified, refresh } = useAuth();
  const [password, setPassword] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const isBlogger = isBloggerRole(role);
  const pendingSignInChallenge = !session;
  const needsEnroll = Boolean(session) && isBlogger && !twoFactorEnabled;
  const needsChallenge = pendingSignInChallenge || (Boolean(session) && twoFactorEnabled && !mfaVerified);

  useEffect(() => {
    if (loading) return;
    if (mfaVerified && isBlogger) {
      window.location.assign("/blogger");
      return;
    }
    if (session && !isBlogger) window.location.assign("/blogger/login");
  }, [loading, session, isBlogger, mfaVerified]);

  async function startEnroll() {
    if (!password) {
      toast.error("Enter your password to enable MFA.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await authClient.twoFactor.enable({ password, method: "totp" });
      if (error) throw new Error(error.message || "Could not start MFA enrollment.");
      if (!data || data.method !== "totp" || !("totpURI" in data) || !data.totpURI) {
        throw new Error("Could not start MFA enrollment.");
      }
      setBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : []);
      setSecret(secretFromTotpUri(data.totpURI));
      setQr(await QRCode.toDataURL(data.totpURI, { width: 192, margin: 1 }));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not start MFA enrollment.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const result = await verifyTotpAndGrantMfa({ data: { code: code.trim() } });
      if (!result.ok) throw new Error(result.error || "MFA verification failed.");
      const codes = backupCodes ?? [];
      if (codes.length === 10) {
        const hashes = await Promise.all(codes.map((c) => hashRecoveryCode(c)));
        await fetch("/api/admin/mfa-recovery", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hashes }),
        });
      }
      await refresh();
      window.location.assign("/blogger");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "MFA verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <h1 className="font-serif text-4xl font-bold text-navy">Blogger MFA</h1>
        {needsEnroll && (
          <div className="mt-8 space-y-4 border border-rule bg-white p-6">
            <p className="text-sm text-ink-muted">Enroll an authenticator app before publishing.</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Current password"
              className="w-full border border-rule px-3 py-3 text-sm"
            />
            <button type="button" onClick={startEnroll} disabled={busy} className="bg-navy px-4 py-2 text-xs uppercase text-white">
              Start enrollment
            </button>
            {qr && <img src={qr} alt="MFA QR code" className="h-40 w-40" />}
            {secret && <p className="font-mono text-xs">{secret}</p>}
          </div>
        )}
        {(needsChallenge || qr) && (
          <div className="mt-6 space-y-4 border border-rule bg-white p-6">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code"
              className="w-full border border-rule px-3 py-3 text-sm"
            />
            <button type="button" onClick={verify} disabled={busy} className="bg-navy px-4 py-2 text-xs uppercase text-white">
              Verify
            </button>
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
