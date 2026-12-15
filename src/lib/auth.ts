import { betterAuth } from "better-auth";
import { twoFactor } from "better-auth/plugins";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { getSql } from "@/lib/db";

neonConfig.webSocketConstructor = ws;

function authSecret(): string {
  const secret = (process.env.BETTER_AUTH_SECRET || "").trim();
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be set (min 32 chars)");
  }
  return secret;
}

function authBaseURL(): string {
  return (
    (process.env.BETTER_AUTH_URL || "").trim() ||
    (process.env.SITE_URL || "").trim() ||
    (process.env.NEXT_PUBLIC_SITE_URL || "").trim() ||
    "http://localhost:3000"
  );
}

function getAuthPool() {
  return new Pool({ connectionString: process.env.DATABASE_URL || "postgresql://127.0.0.1/neondb" });
}

export const auth = betterAuth({
  database: getAuthPool(),
  secret:
    (process.env.BETTER_AUTH_SECRET || "").trim().length >= 32
      ? authSecret()
      : "ci-build-placeholder-secret-min-32-chars!!",
  baseURL: authBaseURL(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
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
    },
  },
  plugins: [
    twoFactor({
      issuer: "FutureBridge",
    }),
  ],
});

export type Session = typeof auth.$Infer.Session;
