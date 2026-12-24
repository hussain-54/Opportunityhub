import { betterAuth } from "better-auth";
import { twoFactor } from "better-auth/plugins";
import { Pool } from "@neondatabase/serverless";
import { getPool, getSql } from "@/lib/db";
import { sendPasswordResetEmail, sendVerificationEmailMessage } from "@/lib/auth-email";
import { revokeUserMfaAssurance } from "@/lib/mfa-assurance";
import { isPreviewPasswordOnlyPolicyEnabled } from "@/lib/preview-auth-policy";

function authSecret(): string {
  const secret = (process.env.BETTER_AUTH_SECRET || "").trim();
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be set (min 32 chars)");
  }
  return secret;
}

const PRODUCTION_ORIGINS = [
  "https://www.futurbridge.online",
  "https://futurbridge.online",
  "https://opportunityhub-iota.vercel.app",
] as const;

function vercelDeploymentOrigin(): string {
  const host = (process.env.VERCEL_URL || "").trim();
  if (!host) return "";
  return host.startsWith("http") ? host.replace(/\/$/, "") : `https://${host}`;
}

function vercelPreviewOrigin(): string {
  // Unique Preview deployment hosts change every deploy; production should keep SITE_URL / BETTER_AUTH_URL.
  if ((process.env.VERCEL_ENV || "").trim() !== "preview") return "";
  return vercelDeploymentOrigin();
}

function envOrigin(value: string | undefined): string {
  return (value || "").trim().replace(/\/$/, "");
}

function authBaseURL(): string {
  // Preview deployment hosts change every deploy; a stale Preview BETTER_AUTH_URL breaks cookies.
  const previewOrigin = vercelPreviewOrigin();
  if (previewOrigin) return previewOrigin;
  const fromEnv =
    envOrigin(process.env.BETTER_AUTH_URL) ||
    envOrigin(process.env.SITE_URL) ||
    envOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (fromEnv) return fromEnv;
  if ((process.env.VERCEL_ENV || "").trim() === "production") {
    return PRODUCTION_ORIGINS[0];
  }
  return "http://localhost:3000";
}

function localDevOrigins(): string[] {
  if ((process.env.NODE_ENV || "").trim() === "production") return [];
  const ports = ["3000", "3001", "3002", "3010", "3011", "3012", "4173", "5173"];
  return ports.flatMap((port) => [`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
}

function trustedOrigins(): string[] {
  return [
    authBaseURL(),
    ...localDevOrigins(),
    vercelPreviewOrigin(),
    vercelDeploymentOrigin(),
    envOrigin(process.env.BETTER_AUTH_URL),
    envOrigin(process.env.SITE_URL),
    envOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    ...PRODUCTION_ORIGINS,
  ].filter(Boolean);
}

/** Prefer shared singleton; placeholder Pool only so the module can load at build time. */
function authDatabase() {
  if ((process.env.DATABASE_URL || "").trim()) return getPool();
  return new Pool({ connectionString: "postgresql://127.0.0.1/neondb" });
}

export const auth = betterAuth({
  database: authDatabase(),
  secret:
    (process.env.BETTER_AUTH_SECRET || "").trim().length >= 32
      ? authSecret()
      : "ci-build-placeholder-secret-min-32-chars!!",
  baseURL: authBaseURL(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    // Super Admin password-only policy, when enabled, skips the TOTP challenge without marking MFA verified.
    // Other staff roles still complete MFA. Email verification is a separate control.
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({ to: user.email, url });
    },
    onPasswordReset: async ({ user }) => {
      const sql = getSql();
      await sql`delete from session where "userId" = ${user.id}`;
      await revokeUserMfaAssurance(user.id);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmailMessage({ to: user.email, url });
    },
  },
  trustedOrigins: trustedOrigins(),
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  advanced: {
    // Secure cookies only on HTTPS origins (Vercel Preview/Production). Local HTTP must not use __Secure-.
    useSecureCookies: authBaseURL().startsWith("https://"),
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: authBaseURL().startsWith("https://"),
      path: "/",
    },
    // Schema already managed via db/migrations; skip runtime introspection that can hang.
    database: {
      validateSchema: false,
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const sql = getSql();
          await sql`
            insert into profiles (id, email, role, full_name)
            values (${user.id}, ${user.email}, 'user', ${user.name})
            on conflict (id) do nothing
          `;
        },
      },
      update: {
        after: async (user) => {
          const sql = getSql();
          await sql`
            update profiles
            set email = ${user.email}, updated_at = now()
            where id = ${user.id}
          `;
        },
      },
    },
    session: {
      delete: {
        // session_mfa_assurance CASCADE on session_id; no extra work required.
        after: async () => {},
      },
    },
  },
  plugins: [
    // Preview password-only policy omits the challenge plugin at runtime.
    // TOTP rows and secrets stay in the database so MFA can be re-enabled later.
    ...(isPreviewPasswordOnlyPolicyEnabled()
      ? []
      : [
          twoFactor({
            issuer: "FutureBridge",
            // Prefer short-lived 2FA challenge cookie; AAL2 is our session_mfa_assurance table.
            // trustDevice must not grant admin AAL2 — verifyTotpAndGrantMfa always passes trustDevice: false.
            trustDeviceMaxAge: 0,
          }),
        ]),
  ],
});

export type Session = typeof auth.$Infer.Session;
