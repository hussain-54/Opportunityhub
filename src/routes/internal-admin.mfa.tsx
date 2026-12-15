import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { authClient } from "@/lib/auth-client";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";
import { publicAdminHref } from "@/lib/admin-href";
import { hashRecoveryCode } from "@/lib/mfa";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/internal-admin/mfa")({
  loader: async () => ({ adminBase: await fetchAdminBasePath() }),
  head: () => ({
    meta: [
      { title: pageTitle("MFA enrollment") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: MfaEnrollPage,
});

function secretFromTotpUri(uri: string): string | null {
  try {
    return new URL(uri).searchParams.get("secret");
  } catch {
    const match = /[?&]secret=([^&]+)/i.exec(uri);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

function MfaEnrollPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await authClient.getSession();
      if (cancelled) return;
      const enabled = Boolean(
        (data?.user as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled,
      );
      if (enabled) {
        window.location.assign(publicAdminHref(adminBase));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adminBase]);

  async function startEnroll() {
    if (!password) {
      toast.error("Enter your password to enable MFA.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await authClient.twoFactor.enable({
        password,
        method: "totp",
      });
      if (error) throw new Error(error.message || "Could not start MFA enrollment.");
      if (!data || data.method !== "totp" || !("totpURI" in data) || !data.totpURI) {
        throw new Error("Could not start MFA enrollment.");
      }

      const totpURI = data.totpURI;
      const codes = Array.isArray(data.backupCodes) ? data.backupCodes : [];
      setBackupCodes(codes);
      setSecret(secretFromTotpUri(totpURI));
      setQr(await QRCode.toDataURL(totpURI, { width: 192, margin: 1 }));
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
      const { error } = await authClient.twoFactor.verifyTotp({ code: code.trim() });
      if (error) throw new Error(error.message || "MFA verification failed.");

      const codes = backupCodes ?? [];
      try {
        if (codes.length === 10) {
          const hashes = await Promise.all(codes.map((c) => hashRecoveryCode(c)));
          await fetch("/api/admin/mfa-recovery", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ hashes }),
          });
        }
      } catch {
        /* codes still shown once even if persist fails */
      }

      if (user?.id) {
        await writeAuditLog({
          actorId: user.id,
          action: "mfa.enrolled",
          entity: "auth",
          entityId: user.id,
        });
      }

      setRecovery(codes);
      toast.success("MFA enabled. Save your recovery codes.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "MFA verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-lg py-16">
        <span className="eyebrow text-bridge">Security</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Enroll authenticator</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Admin access requires TOTP (AAL2). Scan the QR code with your authenticator app, then enter
          a 6-digit code.
        </p>

        {!qr && !recovery && (
          <div className="mt-8 border border-rule bg-white p-6">
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              Confirm password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              minLength={12}
              placeholder="Account password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
            <button
              type="button"
              disabled={busy || password.length < 12}
              onClick={() => void startEnroll()}
              className="mt-4 w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
            >
              {busy ? "Starting…" : "Show QR code"}
            </button>
          </div>
        )}

        {qr && (
          <div className="mt-8 border border-rule bg-white p-6">
            <img src={qr} alt="TOTP QR code" className="mx-auto h-48 w-48" />
            {secret && (
              <p className="mt-4 break-all text-center font-mono text-xs text-ink-muted">
                Manual key: {secret}
              </p>
            )}
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-6 w-full border border-rule px-3 py-3 text-center text-lg tracking-widest outline-none focus:border-navy"
            />
            <button
              type="button"
              disabled={busy || code.trim().length < 6}
              onClick={() => void verify()}
              className="mt-4 w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
            >
              {busy ? "Verifying…" : "Verify and continue"}
            </button>
          </div>
        )}

        {recovery && (
          <div className="mt-8 border border-amber-300 bg-amber-50 p-6">
            <h2 className="font-display text-xl font-bold text-navy">Recovery codes (show once)</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Store these offline. Each code works once. They will not be shown again.
            </p>
            <ul className="mt-4 grid gap-2 font-mono text-sm">
              {recovery.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <a
              href={publicAdminHref(adminBase)}
              className="mt-6 inline-flex bg-navy px-5 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge"
            >
              Continue to admin
            </a>
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
