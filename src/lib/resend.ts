type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
};

export async function sendResendEmail(input: SendEmailInput): Promise<{ id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { error: "RESEND_API_KEY is not configured" };
  }

  const from =
    input.from ||
    process.env.RESEND_FROM_EMAIL ||
    "FutureBridge <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      html: input.html,
    }),
  });

  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; error?: { message?: string } };
  if (!res.ok) {
    return { error: body.error?.message || body.message || `Resend HTTP ${res.status}` };
  }
  return { id: body.id };
}

export function buildUnsubscribeUrl(email: string): string {
  const base = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  return `${base}/unsubscribe?email=${encodeURIComponent(email)}`;
}
