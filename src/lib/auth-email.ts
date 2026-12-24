import { sendResendEmail } from "@/lib/resend";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function deliverAuthEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const result = await sendResendEmail(input);
  if (result.error) {
    // Never log tokens, passwords, or provider secrets.
    console.error("[auth-email] delivery failed");
    throw new Error("Email delivery is not configured or failed.");
  }
}

export async function sendVerificationEmailMessage(input: {
  to: string;
  url: string;
}): Promise<void> {
  const safeUrl = escapeHtml(input.url);
  await deliverAuthEmail({
    to: input.to,
    subject: "Verify your FutureBridge email",
    html: `<p>Confirm this email address for your FutureBridge account.</p>
<p><a href="${safeUrl}">Verify email</a></p>
<p>If you did not request this, you can ignore this message. This link does not sign you in and does not replace authenticator MFA.</p>`,
  });
}

export async function sendPasswordResetEmail(input: { to: string; url: string }): Promise<void> {
  const safeUrl = escapeHtml(input.url);
  await deliverAuthEmail({
    to: input.to,
    subject: "Reset your FutureBridge password",
    html: `<p>A password reset was requested for your FutureBridge account.</p>
<p><a href="${safeUrl}">Reset password</a></p>
<p>If you did not request this, you can ignore this message. After a reset, Super Admin can sign in with email and password. Other staff roles still complete MFA.</p>`,
  });
}
