import { createHash } from "node:crypto";

const MIN_LEN = 12;

export function validatePasswordShape(password: string): { ok: true } | { ok: false; error: string } {
  if (typeof password !== "string" || password.length < MIN_LEN) {
    return { ok: false, error: `Password must be at least ${MIN_LEN} characters.` };
  }
  if (password.length > 256) {
    return { ok: false, error: "Password is too long." };
  }
  return { ok: true };
}

/** Have I Been Pwned k-anonymity range check (send only first 5 of SHA-1). */
export async function isPasswordPwned(password: string): Promise<boolean> {
  const sha1 = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: { "Add-Padding": "true" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    // Fail closed for privileged password changes
    throw new Error("Could not verify password against breach list.");
  }
  const text = await res.text();
  return text.split(/\r?\n/).some((line) => line.startsWith(suffix));
}
