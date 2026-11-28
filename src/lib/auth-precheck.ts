/** Client helper: fail closed auth precheck (rate limit). */
export async function authPrecheck(email: string, action: "login" | "signup" | "reset" = "login") {
  const res = await fetch("/api/auth/precheck", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, action }),
  });
  if (res.status === 429) {
    throw new Error("Too many attempts. Try again later.");
  }
  if (!res.ok) {
    throw new Error("Unable to continue sign-in right now.");
  }
}
