/** Public site key (safe to expose). Empty = Turnstile disabled. */
export function getTurnstileSiteKey(): string {
  return (
    (typeof import.meta !== "undefined" &&
      (import.meta.env?.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
        import.meta.env?.VITE_TURNSTILE_SITE_KEY)) ||
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
    process.env.VITE_TURNSTILE_SITE_KEY ||
    ""
  ).trim();
}

export function isTurnstileEnabled(): boolean {
  return getTurnstileSiteKey().length > 0;
}

export async function verifyTurnstileToken(token: string | null | undefined): Promise<boolean> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  // If secret not configured, treat as pass-through (local/dev).
  if (!secret) return true;
  if (!token) return false;

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
  return !!data?.success;
}

/** Browser helper: require a token when Turnstile is enabled. */
export async function assertTurnstileClient(token: string | null | undefined): Promise<string | null> {
  if (!isTurnstileEnabled()) return null;
  if (!token) return "Please complete the human verification.";
  const res = await fetch("/api/turnstile/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
  if (!data.ok) return "Verification failed. Please try again.";
  return null;
}
