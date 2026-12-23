import { neon, neonConfig, Pool } from "@neondatabase/serverless";
import ws from "ws";

/** Server-only Neon access. Never import from client components. */

neonConfig.webSocketConstructor = ws;

function requireDatabaseUrl(): string {
  if (typeof window !== "undefined") {
    throw new Error("Database access is server-only");
  }
  const url = (process.env.DATABASE_URL || "").trim();
  if (!url) {
    throw new Error("DATABASE_URL is required (Neon connection string)");
  }
  return url;
}

/** HTTP SQL tagged template — preferred for one-shot queries on Vercel. */
export function getSql() {
  return neon(requireDatabaseUrl());
}

/** WebSocket pool — transactions / multi-statement / Better Auth. */
let pool: Pool | undefined;
export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: requireDatabaseUrl() });
  }
  return pool;
}

export async function dbHealth(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const sql = getSql();
    const rows = await sql`select version() as version`;
    return { ok: true, version: String(rows[0]?.version ?? "") };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
