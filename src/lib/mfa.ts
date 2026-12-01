/** Browser + server safe recovery code helpers (Web Crypto / Node crypto). */

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  // Web Crypto only — avoids bundling node:crypto into the client graph (Vercel/Vite).
  if (typeof globalThis.crypto?.subtle?.digest !== "function") {
    throw new Error("Web Crypto SubtleCrypto is required for recovery-code hashing");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}

export async function hashRecoveryCode(code: string): Promise<string> {
  return sha256Hex(code.trim().toUpperCase());
}

/** Generate 10 one-time recovery codes (show once). */
export function generateRecoveryCodes(count = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(5);
    globalThis.crypto.getRandomValues(bytes);
    const raw = toHex(bytes).toUpperCase();
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return codes;
}

export function getAuthenticatorAssuranceLevel(
  aal: string | null | undefined,
): "aal1" | "aal2" | "unknown" {
  if (aal === "aal2") return "aal2";
  if (aal === "aal1") return "aal1";
  return "unknown";
}
