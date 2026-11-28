import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base.server";
import { publicAdminHref } from "@/lib/admin-base-context";
import { generateRecoveryCodes, hashRecoveryCode } from "@/lib/mfa";
import { writeAuditLog } from "@/lib/ops";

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

function MfaEnrollPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verified = factors?.totp?.some((f) => f.status === "verified");
      if (verified) {
        window.location.assign(publicAdminHref(adminBase));
        return;
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "FutureBridge Admin",
      });
      if (cancelled) return;
      if (error) {
        toast.error(error.message);
        return;
      }
      setFactorId(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
    })();
    return () => {
      cancelled = true;
    };
  }, [adminBase]);

  async function verify() {
    if (!factorId || !code.trim()) return;
    setBusy(true);
    try {
      const challenge = await supabase.auth.mfa.challenge({ factorId });
      if (challenge.error) throw challenge.error;
      const verified = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.data.id,
        code: code.trim(),
      });
      if (verified.error) throw verified.error;

      const codes = generateRecoveryCodes(10);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.id) {
        // Store hashes via edge-safe upsert using service is not available on client —
        // store hashes through a privileged RPC later; for now keep codes client-shown once
        // and persist hashes via admin API if present.
        try {
          const hashes = await Promise.all(codes.map((c) => hashRecoveryCode(c)));
          const { data: sess } = await supabase.auth.getSession();
          const accessToken = sess.session?.access_token;
          if (accessToken) {
            await fetch("/api/admin/mfa-recovery", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({ hashes }),
            });
          }
        } catch {
          /* Phase A: codes still shown once even if persist fails */
        }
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
