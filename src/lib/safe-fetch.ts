const PRIVATE_V4 = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\./,
];

function isPrivateHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "::1" || h.endsWith(".local")) return true;
  return PRIVATE_V4.some((re) => re.test(h));
}

/**
 * Fetch a user/admin-supplied URL with SSRF protections.
 * Allow only http/https; block private ranges; max 3 redirects; 5s timeout; size cap.
 */
export async function safeFetch(
  inputUrl: string,
  opts?: { maxBytes?: number; timeoutMs?: number },
): Promise<Response> {
  const maxBytes = opts?.maxBytes ?? 2_000_000;
  const timeoutMs = opts?.timeoutMs ?? 5000;

  let current = inputUrl;
  for (let i = 0; i < 4; i++) {
    let parsed: URL;
    try {
      parsed = new URL(current);
    } catch {
      throw new Error("Invalid URL");
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Only http/https allowed");
    }
    if (isPrivateHostname(parsed.hostname)) {
      throw new Error("Private or local addresses are blocked");
    }

    const res = await fetch(parsed.toString(), {
      redirect: "manual",
      credentials: "omit",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": "FutureBridgeSafeFetch/1.0" },
    });

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc || i === 3) throw new Error("Too many redirects");
      current = new URL(loc, parsed).toString();
      continue;
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength > maxBytes) throw new Error("Response too large");
    return new Response(buf, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  }
  throw new Error("Fetch failed");
}
